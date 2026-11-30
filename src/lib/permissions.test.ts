import { describe, expect, it } from "vitest";
import { canValidateAsResponsible, canDocumentType, type PermissionRow } from "@/lib/permissions";

describe("canValidateAsResponsible", () => {
  it("autorise toujours un administrateur", () => {
    expect(
      canValidateAsResponsible({ isAdmin: true, role: "ADMIN", workerDepartment: "MAINTENANCE" }),
    ).toBe(true);
  });

  it("conserve la règle historique : rôle = département", () => {
    expect(
      canValidateAsResponsible({ isAdmin: false, role: "MONTAGE", workerDepartment: "MONTAGE" }),
    ).toBe(true);
    expect(
      canValidateAsResponsible({ isAdmin: false, role: "MONTAGE", workerDepartment: "CNC" }),
    ).toBe(false);
  });

  it("autorise un DIRECTEUR sur CNC, MONTAGE et PRODUCTION", () => {
    for (const dept of ["CNC", "MONTAGE", "PRODUCTION"]) {
      expect(
        canValidateAsResponsible({ isAdmin: false, role: "DIRECTEUR", workerDepartment: dept }),
      ).toBe(true);
    }
  });

  it("normalise la casse et les espaces", () => {
    expect(
      canValidateAsResponsible({ isAdmin: false, role: "directeur", workerDepartment: " montage " }),
    ).toBe(true);
  });

  it("refuse un DIRECTEUR hors CNC / MONTAGE / PRODUCTION", () => {
    expect(
      canValidateAsResponsible({ isAdmin: false, role: "DIRECTEUR", workerDepartment: "MAINTENANCE" }),
    ).toBe(false);
    expect(
      canValidateAsResponsible({ isAdmin: false, role: "DIRECTEUR", workerDepartment: null }),
    ).toBe(false);
  });

  it("refuse les autres rôles", () => {
    expect(
      canValidateAsResponsible({ isAdmin: false, role: "RH", workerDepartment: "PRODUCTION" }),
    ).toBe(false);
  });
});

const perm = (
  module: string,
  actions: Partial<Pick<PermissionRow, "can_view" | "can_create" | "can_edit" | "can_delete">> = {},
): PermissionRow => ({
  module,
  can_view: actions.can_view ?? false,
  can_create: actions.can_create ?? false,
  can_edit: actions.can_edit ?? false,
  can_delete: actions.can_delete ?? false,
});

describe("canDocumentType — contrat simple / Baladna", () => {
  it("autorise toujours un administrateur", () => {
    expect(canDocumentType([], "contract", "create", true)).toBe(true);
    expect(canDocumentType([], "baladna_contract", "create", true)).toBe(true);
  });

  it("autorise la création du contrat simple via doc_contract", () => {
    const perms = [perm("doc_contract", { can_create: true })];
    expect(canDocumentType(perms, "contract", "create", false)).toBe(true);
    expect(canDocumentType(perms, "baladna_contract", "create", false)).toBe(false);
  });

  it("autorise la création Baladna uniquement avec doc_baladna_contract", () => {
    const perms = [perm("doc_baladna_contract", { can_create: true })];
    expect(canDocumentType(perms, "baladna_contract", "create", false)).toBe(true);
    expect(canDocumentType(perms, "contract", "create", false)).toBe(false);
  });

  it("refuse Baladna quand seule la permission contrat simple existe", () => {
    const perms = [
      perm("documents", { can_view: true, can_create: true }),
      perm("doc_contract", { can_view: true, can_create: true, can_edit: true, can_delete: true }),
    ];
    expect(canDocumentType(perms, "contract", "create", false)).toBe(true);
    expect(canDocumentType(perms, "baladna_contract", "create", false)).toBe(false);
  });

  it("conserve le repli « documents » pour les comptes hérités, sauf Baladna", () => {
    const perms = [perm("documents", { can_view: true, can_create: true })];
    expect(canDocumentType(perms, "contract", "create", false)).toBe(true);
    expect(canDocumentType(perms, "baladna_contract", "create", false)).toBe(false);
  });

  it("respecte les actions view / edit / delete", () => {
    const perms = [perm("doc_baladna_contract", { can_view: true, can_edit: true })];
    expect(canDocumentType(perms, "baladna_contract", "view", false)).toBe(true);
    expect(canDocumentType(perms, "baladna_contract", "edit", false)).toBe(true);
    expect(canDocumentType(perms, "baladna_contract", "delete", false)).toBe(false);
  });
});
