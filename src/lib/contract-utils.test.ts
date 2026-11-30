import { describe, expect, it } from "vitest";
import { latestContractsByWorker } from "@/lib/contract-utils";

describe("latestContractsByWorker — contrats Baladna", () => {
  it("considère le contrat Baladna comme un contrat", () => {
    const docs = [
      { id: "d1", worker_id: "w1", document_type: "baladna_contract", created_at: "2026-02-01" },
    ];
    const latest = latestContractsByWorker(docs);
    expect(latest.get("w1")?.id).toBe("d1");
  });

  it("retient le plus récent entre contrat simple et Baladna", () => {
    const docs = [
      { id: "simple", worker_id: "w1", document_type: "contract", created_at: "2026-01-01" },
      { id: "baladna", worker_id: "w1", document_type: "baladna_contract", created_at: "2026-06-01" },
    ];
    const latest = latestContractsByWorker(docs);
    expect(latest.get("w1")?.id).toBe("baladna");
  });

  it("ignore les documents qui ne sont pas des contrats", () => {
    const docs = [
      { id: "bon", worker_id: "w1", document_type: "bon_sortie", created_at: "2026-06-01" },
      { id: "simple", worker_id: "w1", document_type: "contract", created_at: "2026-01-01" },
    ];
    const latest = latestContractsByWorker(docs);
    expect(latest.get("w1")?.id).toBe("simple");
  });
});
