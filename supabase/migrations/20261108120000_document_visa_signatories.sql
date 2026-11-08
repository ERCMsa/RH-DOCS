-- Signataires des visas « Chef de service » et « RH » sur les bons
-- (sortie / entrée / autorisation d'absence).
--
-- Le prénom/nom du validateur est lu dans public.profiles, table protégée par
-- RLS (un utilisateur ne voit que son propre profil, sauf ADMIN). Un chef de
-- service ou un RH qui imprime un bon ne peut donc pas lire le nom de l'autre
-- validateur côté navigateur. Cette fonction SECURITY DEFINER renvoie
-- uniquement les deux noms nécessaires à l'impression, jamais plus.
--
-- Le « poste » du chef de service n'existe pas dans profiles : il est résolu
-- dans workers à partir du nom du validateur (même département). Si aucun
-- employé ne correspond, on retombe sur le rôle du compte validateur
-- (profiles.role, ex. DIRECTEUR / PRODUCTION) plutôt que sur le chef de
-- département, qui afficherait le poste d'une autre personne.

CREATE OR REPLACE FUNCTION public.get_document_visa_signatories(p_document_id uuid)
RETURNS TABLE (
  chef_full_name text,
  chef_position text,
  rh_full_name text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_department text;
  v_chef_name text;
  v_chef_role text;
  v_chef_position text;
  v_rh_name text;
BEGIN
  -- Même portée que le document : un compte restreint ne peut pas lire les
  -- noms d'un bon qui ne relève pas de ses départements.
  IF NOT public.can_access_document_worker(
    (SELECT d.worker_id FROM public.documents d WHERE d.id = p_document_id)
  ) THEN
    RETURN;
  END IF;

  SELECT w.department
    INTO v_department
    FROM public.documents d
    JOIN public.workers w ON w.id = d.worker_id
   WHERE d.id = p_document_id;

  -- Nom + rôle du validateur « chef de service » (uniquement si le visa est validé).
  SELECT COALESCE(NULLIF(btrim(p.full_name), ''), p.username),
         replace(p.role::text, '_', ' ')
    INTO v_chef_name, v_chef_role
    FROM public.documents d
    JOIN public.profiles p ON p.id = d.responsible_validator_id
   WHERE d.id = p_document_id
     AND d.validated_by_responsible;

  IF v_chef_name IS NOT NULL THEN
    -- Poste réel : employé du même département portant le même nom.
    SELECT w.position
      INTO v_chef_position
      FROM public.workers w
     WHERE public.normalize_department(w.department) = public.normalize_department(v_department)
       AND public.normalize_department(w.full_name) = public.normalize_department(v_chef_name)
       AND NULLIF(btrim(w.position), '') IS NOT NULL
     ORDER BY w.updated_at DESC
     LIMIT 1;

    -- Repli : rôle du compte validateur (ex. DIRECTEUR, PRODUCTION).
    IF v_chef_position IS NULL THEN
      v_chef_position := v_chef_role;
    END IF;
  END IF;

  -- Nom du validateur « RH » (uniquement si le visa est validé).
  SELECT COALESCE(NULLIF(btrim(p.full_name), ''), p.username)
    INTO v_rh_name
    FROM public.documents d
    JOIN public.profiles p ON p.id = d.rh_validator_id
   WHERE d.id = p_document_id
     AND d.validated_by_rh;

  chef_full_name := v_chef_name;
  chef_position := v_chef_position;
  rh_full_name := v_rh_name;

  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.get_document_visa_signatories(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_document_visa_signatories(uuid) TO authenticated, service_role;
