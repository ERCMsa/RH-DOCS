-- Contrat Baladna
-- =============================================================================
-- Nouveau type de document `baladna_contract` :
--   * il réutilise strictement le formulaire et la structure du contrat simple ;
--   * seule différence dans le document généré : un article 07 « يمكن ذلك » ;
--   * il possède sa propre permission `doc_baladna_contract` (création séparée).
--
-- Migration strictement additive : aucune donnée historique n'est supprimée ni
-- réécrite. Les contrats existants conservent leur type `contract` et leur
-- contenu. Le nouveau type partage le compteur de références du contrat simple.

-- =============================================================================
-- 1. Autoriser le nouveau type dans documents.document_type
-- =============================================================================
DO $$
DECLARE
  c record;
BEGIN
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.documents'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%document_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.documents DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE public.documents
  ADD CONSTRAINT documents_document_type_check
  CHECK (document_type IN (
    'contract',
    'baladna_contract',
    'bon_sortie',
    'bon_entree',
    'avertissement',
    'autorisation_absence'
  ));

-- =============================================================================
-- 2. Référence : le contrat Baladna partage le compteur du contrat simple
-- =============================================================================
CREATE OR REPLACE FUNCTION public.set_document_reference()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  y int := EXTRACT(YEAR FROM COALESCE(NEW.created_at, now()))::int;
  kind text := CASE
    WHEN NEW.document_type = 'baladna_contract' THEN 'contract'
    ELSE NEW.document_type
  END;
BEGIN
  IF NEW.reference IS NULL OR btrim(NEW.reference) = '' THEN
    NEW.reference := public.next_reference(kind, y);
  END IF;
  RETURN NEW;
END;
$$;

-- =============================================================================
-- 3. Permission de création par type de document (miroir de canDocumentType)
-- =============================================================================
-- Règles :
--   * service role / migrations (auth.uid() NULL) : autorisé ;
--   * ADMIN : autorisé ;
--   * baladna_contract : exige explicitement doc_baladna_contract.can_create
--     (aucun héritage automatique : aucune autorisation nouvelle accordée) ;
--   * autres types : comportement historique, avec repli « documents » pour
--     les comptes n'ayant encore aucune ligne doc_* (anti-blocage).
CREATE OR REPLACE FUNCTION public.can_create_document_type(_type text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  module text;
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

  module := CASE _type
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

  IF module IS NULL THEN
    RETURN false;
  END IF;

  SELECT p.can_create INTO allowed
  FROM public.permissions p
  WHERE p.user_id = uid AND p.module = module;
  RETURN COALESCE(allowed, false);
END;
$$;

-- =============================================================================
-- 4. Validation du contenu des contrats (champs optionnels pour rétro-compat)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.validate_contract_content(_content jsonb)
RETURNS void
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  ss text;
  piece text;
BEGIN
  IF _content IS NULL THEN
    RETURN;
  END IF;

  IF _content ? 'num_ss_employeur'
     AND NULLIF(btrim(_content->>'num_ss_employeur'), '') IS NOT NULL THEN
    ss := btrim(_content->>'num_ss_employeur');
    IF ss !~ '^[0-9]{8,20}$' THEN
      RAISE EXCEPTION 'Numéro de sécurité sociale employeur invalide (8 à 20 chiffres)'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  IF _content ? 'type_piece_identite'
     AND NULLIF(btrim(_content->>'type_piece_identite'), '') IS NOT NULL THEN
    piece := btrim(_content->>'type_piece_identite');
    IF piece NOT IN ('cni', 'passport', 'permis_biometrique') THEN
      RAISE EXCEPTION 'Type de pièce d''identité invalide : %', piece
        USING ERRCODE = '22023';
    END IF;
  END IF;
END;
$$;

-- =============================================================================
-- 5. Trigger : contrôle de permission à la création + validation du contenu
-- =============================================================================
CREATE OR REPLACE FUNCTION public.enforce_document_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT public.can_create_document_type(NEW.document_type) THEN
      RAISE EXCEPTION 'Permission refusée : création de documents de type %', NEW.document_type
        USING ERRCODE = '42501';
    END IF;
  ELSIF TG_OP = 'UPDATE' AND NEW.document_type IS DISTINCT FROM OLD.document_type THEN
    IF NOT public.can_create_document_type(NEW.document_type) THEN
      RAISE EXCEPTION 'Permission refusée : changement vers le type %', NEW.document_type
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NEW.document_type IN ('contract', 'baladna_contract')
     AND (TG_OP = 'INSERT' OR NEW.content IS DISTINCT FROM OLD.content) THEN
    PERFORM public.validate_contract_content(NEW.content);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS documents_enforce_rules ON public.documents;
CREATE TRIGGER documents_enforce_rules
  BEFORE INSERT OR UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.enforce_document_rules();

-- =============================================================================
-- 6. Reprendre les droits contrat existants (voir / modifier / supprimer)
--    La CRÉATION reste explicitement refusée : un admin doit l'accorder.
-- =============================================================================
INSERT INTO public.permissions (user_id, module, can_view, can_create, can_edit, can_delete)
SELECT user_id, 'doc_baladna_contract', can_view, false, can_edit, can_delete
FROM public.permissions
WHERE module = 'doc_contract'
ON CONFLICT (user_id, module) DO NOTHING;

-- =============================================================================
-- 7. Anti-blocage : garantir l'accès à l'écran « documents » aux comptes qui
--    ne possèdent que des permissions par type de document.
-- =============================================================================
INSERT INTO public.permissions (user_id, module, can_view, can_create, can_edit, can_delete)
SELECT DISTINCT p.user_id, 'documents', true, false, false, false
FROM public.permissions p
WHERE p.module = 'doc_baladna_contract'
  AND p.can_view = true
  AND NOT EXISTS (
    SELECT 1 FROM public.permissions x
    WHERE x.user_id = p.user_id AND x.module = 'documents'
  );
