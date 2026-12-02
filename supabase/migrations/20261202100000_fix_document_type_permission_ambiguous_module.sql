-- Correctif : « column reference "module" is ambiguous » (SQLSTATE 42702)
-- =============================================================================
-- La création d'un document échouait avec une erreur 400 côté PostgREST :
--
--   {"code":"42702","message":"column reference \"module\" is ambiguous"}
--
-- Cause : dans public.can_create_document_type() (migration
-- 20261130120000_baladna_contract.sql), la variable PL/pgSQL `module` portait
-- le même nom que la colonne `permissions.module`. La requête finale
-- `... WHERE p.module = module` est donc ambiguë : PL/pgSQL ne sait pas si le
-- terme de droite désigne la variable ou la colonne, et lève 42702 à
-- l'exécution (donc à chaque INSERT dans public.documents via le trigger
-- documents_enforce_rules).
--
-- Correctif : variable renommée en `v_module`. Aucun changement de logique,
-- aucune donnée touchée.

CREATE OR REPLACE FUNCTION public.can_create_document_type(_type text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  v_module text;
  has_doc_rows boolean;
  allowed boolean;
BEGIN
  IF uid IS NULL THEN
    RETURN true;
  END IF;

  IF public.is_admin(uid) THEN
    RETURN true;
  END IF;

  IF _type = 'baladna_contract' THEN
    SELECT p.can_create INTO allowed
    FROM public.permissions p
    WHERE p.user_id = uid AND p.module = 'doc_baladna_contract';
    RETURN COALESCE(allowed, false);
  END IF;

  v_module := CASE _type
    WHEN 'contract'               THEN 'doc_contract'
    WHEN 'bon_sortie'             THEN 'doc_bon_sortie'
    WHEN 'bon_entree'             THEN 'doc_bon_entree'
    WHEN 'autorisation_absence'   THEN 'doc_autorisation_absence'
    WHEN 'avertissement'          THEN 'doc_avertissement'
    ELSE NULL
  END;

  SELECT EXISTS (
    SELECT 1 FROM public.permissions p
    WHERE p.user_id = uid
      AND p.module IN (
        'doc_contract', 'doc_baladna_contract', 'doc_bon_sortie',
        'doc_bon_entree', 'doc_autorisation_absence', 'doc_avertissement'
      )
  ) INTO has_doc_rows;

  IF NOT has_doc_rows THEN
    SELECT p.can_create INTO allowed
    FROM public.permissions p
    WHERE p.user_id = uid AND p.module = 'documents';
    RETURN COALESCE(allowed, false);
  END IF;

  IF v_module IS NULL THEN
    RETURN false;
  END IF;

  SELECT p.can_create INTO allowed
  FROM public.permissions p
  WHERE p.user_id = uid AND p.module = v_module;
  RETURN COALESCE(allowed, false);
END;
$$;

-- Le trigger documents_enforce_rules appelle déjà cette fonction : rien d'autre
-- à recréer.
