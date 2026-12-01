-- Corrige l'erreur 400 « Database error creating new user » au POST create-user.
--
-- Cause : le rôle « ADRAR » est proposé dans l'interface (src/lib/permissions.ts)
-- mais n'existe pas dans l'enum public.user_role. Le trigger on_auth_user_created
-- faisait un cast (raw_user_meta_data->>'role')::public.user_role qui échouait,
-- ce qui annulait l'INSERT dans auth.users (GoTrue renvoie alors son message
-- générique « Database error creating new user »).
--
-- Ce fichier :
--   1. ajoute la valeur d'enum manquante ;
--   2. rend le trigger non bloquant (retour à CLIENT si le rôle est inconnu) ;
--   3. expose la liste des rôles valides pour que l'edge function la valide.

ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'ADRAR';

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.user_role;
  v_username text;
BEGIN
  v_username := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'username'), ''),
    split_part(NEW.email, '@', 1)
  );

  BEGIN
    v_role := COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data->>'role'), '')::public.user_role,
      'CLIENT'
    );
  EXCEPTION WHEN others THEN
    -- Rôle inconnu dans l'enum : on ne bloque pas la création du compte.
    RAISE WARNING 'handle_new_user: rôle invalide "%" pour %, repli sur CLIENT',
      NEW.raw_user_meta_data->>'role', NEW.id;
    v_role := 'CLIENT';
  END;

  INSERT INTO public.profiles (id, username, full_name, role)
  VALUES (
    NEW.id,
    v_username,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    v_role
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
EXCEPTION WHEN others THEN
  -- Garantie : une erreur de profil ne doit jamais faire échouer la création
  -- de l'utilisateur auth. L'edge function create-user crée/repare ensuite la
  -- ligne profiles avec la service role.
  RAISE WARNING 'handle_new_user: % (utilisateur %)', SQLERRM, NEW.id;
  RETURN NEW;
END;
$$;

-- Source de vérité pour l'API : valeurs acceptées par l'enum.
CREATE OR REPLACE FUNCTION public.list_user_roles()
RETURNS text[]
LANGUAGE sql
STABLE
AS $$
  SELECT enum_range(NULL::public.user_role)::text[];
$$;

REVOKE EXECUTE ON FUNCTION public.list_user_roles() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_user_roles() TO service_role;
