import { useMemo, type ReactNode } from "react";
import type { Worker } from "@/lib/supabase-helpers";
import { buildArticleBlocks, type ContractKind } from "@/components/contracts/contract-articles";
import { D } from "@/components/contracts/contract-primitives";
import { usePaginatedBlocks } from "@/components/contracts/use-paginated-blocks";
import ContractPageOne from "@/components/contracts/ContractPageOne";

export interface ContractViewProps {
  worker: Worker;
  data: Record<string, string>;
  logoDataUrl?: string;
}

interface Block {
  key: string;
  content: ReactNode;
}

interface Props extends ContractViewProps {
  kind: ContractKind;
}

function ContractHeading() {
  return (
    <div style={{ textAlign: "center", margin: "8px 0 12px", fontWeight: "bold", fontSize: "16pt", textDecoration: "underline" }}>
      تم الاتفــــــــــــــــــــــــــــــــاق على ما يلي
    </div>
  );
}

function ContractSignatures({ data }: { data: Record<string, string> }) {
  return (
    <>
      <div style={{ marginTop: 12, fontSize: "12pt", fontWeight: "bold" }}>
        حرر ب : <D value={data.lieu_sign || "أولاد موسى"} /> في <D value={data.date_sign} />
      </div>
      <div style={{ marginTop: 30, display: "flex", justifyContent: "space-between", padding: "0 20px", pageBreakInside: "avoid" }}>
        <div style={{ textAlign: "center", width: "40%" }}>
          <div style={{ fontWeight: "bold", fontSize: "14pt", marginBottom: 60, textDecoration: "underline" }}>
            المستخدم ( الطرف الأول)
          </div>
        </div>
        <div style={{ textAlign: "center", width: "40%" }}>
          <div style={{ fontWeight: "bold", fontSize: "14pt", marginBottom: 10, textDecoration: "underline" }}>
            العامل (الطرف الثاني)
          </div>
          <div>قرأ و صودق عليه</div>
        </div>
      </div>
    </>
  );
}

/**
 * Contrat complet, toujours en arabe.
 *
 * La première page est fixe (en-tête + parties). Les articles suivants sont
 * répartis automatiquement sur autant de pages A4 que nécessaire :
 * le contrat simple tient généralement sur 3 pages, le contrat Baladna peut en
 * occuper 4 sans qu'aucun texte ne soit coupé.
 */
export default function ContractDocument({ kind, worker, data, logoDataUrl }: Props) {
  const blocks = useMemo<Block[]>(() => {
    return [
      { key: "heading", content: <ContractHeading /> },
      ...buildArticleBlocks(kind, { worker, data }),
      { key: "signatures", content: <ContractSignatures data={data} /> },
    ];
  }, [kind, worker, data]);

  // Tout changement de contenu doit relancer la pagination. Le logo (base64)
  // est exclu de la clé pour éviter de sérialiser une longue chaîne.
  const versionKey = useMemo(() => {
    const rest = { ...data };
    delete rest.logoDataUrl;
    return JSON.stringify([kind, worker.id, worker.full_name, worker.position, rest]);
  }, [kind, worker, data]);

  const { measureRef, pages } = usePaginatedBlocks(versionKey);

  const pageStyle: React.CSSProperties = {
    width: "210mm",
    minHeight: "297mm",
    background: "white",
    padding: "5mm",
    paddingTop: "0mm",
    fontFamily: "'Amiri', 'Times New Roman', serif",
    color: "black",
    lineHeight: 1.6,
    direction: "rtl",
    textAlign: "justify",
    fontSize: "12pt",
    boxShadow: "0 0 15px rgba(0,0,0,0.15)",
    margin: "0 auto",
    position: "relative",
  };

  const pageNumberStyle: React.CSSProperties = {
    position: "absolute",
    bottom: "1mm",
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: "9pt",
    lineHeight: 1,
  };

  return (
    <>
      {/* Conteneur de mesure masqué : mêmes largeur et styles que les pages. */}
      <div
        ref={measureRef}
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "-10000px",
          top: 0,
          width: "210mm",
          padding: "0 5mm 5mm",
          boxSizing: "border-box",
          visibility: "hidden",
          pointerEvents: "none",
          fontFamily: "'Amiri', 'Times New Roman', serif",
          direction: "rtl",
          textAlign: "justify",
          fontSize: "12pt",
          lineHeight: 1.6,
        }}
      >
        {blocks.map((block) => (
          <div key={block.key} data-contract-block style={{ display: "flow-root" }}>
            {block.content}
          </div>
        ))}
      </div>

      <ContractPageOne worker={worker} data={data} logoDataUrl={logoDataUrl} />

      {(pages ?? []).map((group, pageIndex) => (
        <div className="a4-sheet" style={pageStyle} key={`page-${pageIndex}`}>
          {group.map((blockIndex) => {
            const block = blocks[blockIndex];
            if (!block) return null;
            return (
              <div key={block.key} data-contract-block style={{ display: "flow-root" }}>
                {block.content}
              </div>
            );
          })}
          <div style={pageNumberStyle}>{pageIndex + 2}</div>
        </div>
      ))}
    </>
  );
}
