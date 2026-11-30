import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import SimpleContract from "@/components/SimpleContract";
import BaladnaContract from "@/components/BaladnaContract";
import type { Worker } from "@/lib/supabase-helpers";

const worker = {
  id: "w1",
  full_name: "Test Worker",
  matricule: "001",
  position: "Agent",
  department: "PRODUCTION",
} as unknown as Worker;

const baseData: Record<string, string> = {
  num_contrat: "001/2026",
  date_debut: "2026-01-01",
  date_fin: "2026-12-31",
  duree_mois: "12",
  date_sign: "2026-01-01",
  lieu_sign: "أولاد موسى",
  periode_essai: "true",
  periode_essai_duree: "3",
  sal_base: "45000",
  sal_net: "40000",
  cni: "414003017",
  date_cni: "2025-01-10",
  commune_cni: "دالي ابراهيم",
  wilaya_cni: "الجزائر",
};

describe("SimpleContract — numéro de sécurité sociale employeur", () => {
  it("affiche la valeur historique par défaut pour un ancien contrat sans champ", () => {
    const { container } = render(<SimpleContract worker={worker} data={baseData} />);
    expect(container.textContent).toContain("3537638638");
  });

  it("affiche le numéro saisi et peut remplacer la valeur par défaut", () => {
    const { container } = render(
      <SimpleContract worker={worker} data={{ ...baseData, num_ss_employeur: "0150997443" }} />,
    );
    expect(container.textContent).toContain("0150997443");
    expect(container.textContent).not.toContain("3537638638");
  });

  it("affiche un numéro modifié manuellement", () => {
    const { container } = render(
      <SimpleContract worker={worker} data={{ ...baseData, num_ss_employeur: "123456789" }} />,
    );
    expect(container.textContent).toContain("123456789");
  });
});

describe("SimpleContract — type de pièce d'identité", () => {
  it("utilise la carte nationale d'identité par défaut (anciens contrats)", () => {
    const { container } = render(<SimpleContract worker={worker} data={baseData} />);
    expect(container.textContent).toContain("الحامل لبطاقة التعريف البيومترية رقم");
  });

  it("affiche la mention passeport", () => {
    const { container } = render(
      <SimpleContract worker={worker} data={{ ...baseData, type_piece_identite: "passport" }} />,
    );
    expect(container.textContent).toContain("الحامل لجواز السفر رقم");
  });

  it("affiche la mention permis de conduire biométrique", () => {
    const { container } = render(
      <SimpleContract
        worker={worker}
        data={{ ...baseData, type_piece_identite: "permis_biometrique" }}
      />,
    );
    expect(container.textContent).toContain("الحامل لرخصة السياقة البيومترية رقم");
  });
});

describe("SimpleContract / BaladnaContract — article Baladna", () => {
  it("n'ajoute pas l'article 07 au contrat simple", () => {
    const { container } = render(<SimpleContract worker={worker} data={baseData} />);
    expect(container.textContent).not.toContain("يمكن ذلك");
    expect(container.textContent).toContain("المادة 15: دخول العقد حيز التنفيذ");
    expect(container.textContent).toContain("(15) خمسة عشرة مادة");
  });

  it("ajoute l'article 07 et renumérote les articles pour le contrat Baladna", () => {
    const { container } = render(
      <BaladnaContract worker={worker} data={baseData} />,
    );
    expect(container.textContent).toContain("المادة 07: يمكن ذلك");
    // Ancien article 07 -> 08, ancien article 15 -> 16.
    expect(container.textContent).toContain("المادة 08: تعويض العطلة السنوية");
    expect(container.textContent).toContain("المادة 16: دخول العقد حيز التنفيذ");
    expect(container.textContent).toContain("(16) ستة عشرة مادة");
    expect(container.textContent).not.toContain("(15) خمسة عشرة مادة");
  });
});
