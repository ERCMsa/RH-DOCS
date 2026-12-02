export const DUREE_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24];

// ===== Types de contrats =====
// Le contrat Baladna est un vrai type de document (permission dédiée), mais il
// partage la structure, le formulaire et la numérotation du contrat simple.
export const CONTRACT_DOCUMENT_TYPES = ["contract", "baladna_contract"] as const;
export type ContractDocumentType = (typeof CONTRACT_DOCUMENT_TYPES)[number];

export function isContractDocType(type?: string | null): boolean {
  return (CONTRACT_DOCUMENT_TYPES as readonly string[]).includes(type ?? "");
}

/** Les deux types partagent le même compteur de références (001/2026, 002/2026…). */
export function referenceKindForDocumentType(type: string): string {
  return type === "baladna_contract" ? "contract" : type;
}

// ===== Champs du contrat =====
export const SS_NUMBER_OPTIONS = ["3537638638", "0150997443"] as const;
export const DEFAULT_SS_NUMBER = SS_NUMBER_OPTIONS[0];
/** N° de sécurité sociale employeur figé pour le contrat Baladna (non modifiable, non affiché). */
export const BALADNA_SS_NUMBER = "0150997443";
export const SS_NUMBER_PATTERN = /^[0-9]{8,20}$/;

export const IDENTITY_DOC_OPTIONS = [
  { value: "cni", ar: "بطاقة التعريف الوطنية", fr: "Carte nationale d'identité" },
  { value: "passport", ar: "جواز السفر", fr: "Passeport" },
  {
    value: "permis_biometrique",
    ar: "رخصة السياقة البيومترية",
    fr: "Permis de conduire biométrique",
  },
] as const;

export type IdentityDocType = (typeof IDENTITY_DOC_OPTIONS)[number]["value"];
export const DEFAULT_IDENTITY_DOC_TYPE: IdentityDocType = "cni";

export function isIdentityDocType(value?: string | null): value is IdentityDocType {
  return IDENTITY_DOC_OPTIONS.some((option) => option.value === value);
}

/** Libellé court de la pièce d'identité sélectionnée. */
export function identityDocLabel(
  value: string | null | undefined,
  lang: "ar" | "fr" = "ar",
): string {
  const type = isIdentityDocType(value) ? value : DEFAULT_IDENTITY_DOC_TYPE;
  return IDENTITY_DOC_OPTIONS.find((option) => option.value === type)?.[lang] ?? "";
}

/**
 * Début de la phrase « titulaire de … n° » utilisée dans le contrat.
 * La valeur par défaut (CNI) conserve exactement la formulation historique.
 */
export function identityDocIntro(
  value: string | null | undefined,
  lang: "ar" | "fr" = "ar",
): string {
  const type = isIdentityDocType(value) ? value : DEFAULT_IDENTITY_DOC_TYPE;
  if (lang === "ar") {
    switch (type) {
      case "passport":
        return "الحامل لجواز السفر رقم";
      case "permis_biometrique":
        return "الحامل لرخصة السياقة البيومترية رقم";
      default:
        return "الحامل لبطاقة التعريف البيومترية رقم";
    }
  }
  switch (type) {
    case "passport":
      return "Titulaire du passeport n°";
    case "permis_biometrique":
      return "Titulaire du permis de conduire biométrique n°";
    default:
      return "Titulaire de la carte d'identité biométrique n°";
  }
}

export function dureeArabic(mois: number): string {
  const map: Record<number, string> = {
    1: "(01) شهر واحد",
    2: "(02) شهران",
    3: "(03) ثلاثة أشهر",
    4: "(04) أربعة أشهر",
    5: "(05) خمسة أشهر",
    6: "(06) ستة أشهر",
    7: "(07) سبعة أشهر",
    8: "(08) ثمانية أشهر",
    9: "(09) تسعة أشهر",
    10: "(10) عشرة أشهر",
    11: "(11) أحد عشر شهرا",
    12: "(12) اثنا عشر شهرا",
    18: "(18) ثمانية عشر شهرا",
    24: "(24) أربعة وعشرون شهرا",
  };
  return map[mois] ?? `(${mois}) شهرا`;
}

export function dureeArabicLabel(m: number): string {
  if (m === 1) return "شهر واحد";
  if (m === 2) return "شهران";
  if (m < 11) return `${m} أشهر`;
  if (m === 12) return "12 شهرا (سنة)";
  if (m === 24) return "24 شهرا (سنتين)";
  return `${m} شهرا`;
}

export function dureeFr(m: number): string {
  const map: Record<number, string> = {
    1: "un (01) mois",
    2: "deux (02) mois",
    3: "trois (03) mois",
    4: "quatre (04) mois",
    5: "cinq (05) mois",
    6: "six (06) mois",
    7: "sept (07) mois",
    8: "huit (08) mois",
    9: "neuf (09) mois",
    10: "dix (10) mois",
    11: "onze (11) mois",
    12: "douze (12) mois",
    18: "dix-huit (18) mois",
    24: "vingt-quatre (24) mois",
  };
  return map[m] ?? `(${m}) mois`;
}

export function computeContractEnd(start: string, mois: number): string {
  if (!start || !mois) return "";
  const d = new Date(start);
  d.setMonth(d.getMonth() + mois);
  d.setDate(d.getDate() - 1);
  return d.toISOString().split("T")[0];
}
