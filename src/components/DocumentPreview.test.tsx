import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import DocumentPreview from "@/components/DocumentPreview";
import type { Worker } from "@/lib/supabase-helpers";

const worker = {
  id: "w1",
  full_name: "Test Worker",
  matricule: "001",
  position: "Agent",
  department: "PRODUCTION",
} as unknown as Worker;

describe("DocumentPreview autorisation_absence", () => {
  it("renders the absence template", () => {
    const { container } = render(
      <DocumentPreview
        type="autorisation_absence"
        worker={worker}
        data={{
          reference: "AA-001/2026",
          absence_mode: "single",
          absence_date: "2026-10-26",
          absence_end_date: "",
          reason: "Raisons familiales",
        }}
      />,
    );
    expect(screen.getByText("AUTORISATION D'ABSENCE")).toBeTruthy();
    expect(screen.getByText("Test Worker")).toBeTruthy();
    expect(container.innerHTML.length).toBeGreaterThan(500);
  });

  it("renders a range", () => {
    render(
      <DocumentPreview
        type="autorisation_absence"
        worker={worker}
        data={{
          reference: "AA-002/2026",
          absence_mode: "range",
          absence_date: "2026-10-26",
          absence_end_date: "2026-11-02",
          reason: "Congé",
        }}
      />,
    );
    expect(screen.getByText(/26\/10\/2026 → 02\/11\/2026/)).toBeTruthy();
  });
});

describe("DocumentPreview visas", () => {
  it("affiche le nom du chef de service, son poste et le nom du RH une fois les visas validés", () => {
    render(
      <DocumentPreview
        type="bon_sortie"
        worker={worker}
        data={{ reference: "BS-001/2026", sortie_date: "2026-11-08", reason: "Course" }}
        validationStatus={{ validated_by_responsible: true, validated_by_rh: true }}
        signatories={{
          chef_full_name: "Karim Benali",
          chef_position: "Chef de production",
          rh_full_name: "Samia Haddad",
        }}
      />,
    );
    expect(screen.getByText("Karim Benali")).toBeTruthy();
    expect(screen.getByText("Chef de production")).toBeTruthy();
    expect(screen.getByText("Samia Haddad")).toBeTruthy();
  });

  it("affiche seulement le nom du RH quand seul le visa RH est validé", () => {
    render(
      <DocumentPreview
        type="autorisation_absence"
        worker={worker}
        data={{
          reference: "AA-004/2026",
          absence_mode: "single",
          absence_date: "2026-11-08",
          reason: "Raisons personnelles",
        }}
        validationStatus={{ validated_by_rh: true }}
        signatories={{
          chef_full_name: "Karim Benali",
          chef_position: "Chef de production",
          rh_full_name: "Samia Haddad",
        }}
      />,
    );
    expect(screen.getByText("Samia Haddad")).toBeTruthy();
    // Le visa « chef de service » n'est pas validé : ni nom ni poste.
    expect(screen.queryByText("Karim Benali")).toBeNull();
    expect(screen.queryByText("Chef de production")).toBeNull();
  });

  it("affiche le rôle du validateur comme poste quand aucun employé ne correspond", () => {
    render(
      <DocumentPreview
        type="bon_sortie"
        worker={worker}
        data={{ reference: "BS-002/2026", sortie_date: "2026-11-08", reason: "Course" }}
        validationStatus={{ validated_by_responsible: true }}
        signatories={{
          chef_full_name: "Nadia Cherif",
          chef_position: "DIRECTEUR",
          rh_full_name: null,
        }}
      />,
    );
    expect(screen.getByText("Nadia Cherif")).toBeTruthy();
    expect(screen.getByText("DIRECTEUR")).toBeTruthy();
    expect(screen.queryByText("Samia Haddad")).toBeNull();
  });

  it("n'affiche aucun nom tant que les visas ne sont pas validés", () => {
    render(
      <DocumentPreview
        type="bon_entree"
        worker={worker}
        data={{ reference: "BE-001/2026", entree_date: "2026-11-08", reason: "Retour" }}
        signatories={{
          chef_full_name: "Karim Benali",
          chef_position: "Chef de production",
          rh_full_name: "Samia Haddad",
        }}
      />,
    );
    expect(screen.queryByText("Karim Benali")).toBeNull();
    expect(screen.queryByText("Samia Haddad")).toBeNull();
  });

  it("masque la ligne de nom quand aucun signataire n'est enregistré", () => {
    render(
      <DocumentPreview
        type="autorisation_absence"
        worker={worker}
        data={{
          reference: "AA-003/2026",
          absence_mode: "single",
          absence_date: "2026-11-08",
          reason: "Raisons personnelles",
        }}
        validationStatus={{ validated_by_responsible: true, validated_by_rh: true }}
      />,
    );
    expect(screen.getAllByText("Signature et Cachet")).toHaveLength(2);
  });
});
