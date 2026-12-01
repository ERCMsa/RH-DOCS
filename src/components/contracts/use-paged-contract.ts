import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * Stylesheet given to Paged.js. It defines the A4 page box and the contract
 * typography. For print, the page margin is removed because the generated
 * `.pagedjs_page` elements already contain their own margins.
 */
const CONTRACT_PAGE_CSS = `
@page {
  size: 210mm 297mm;
  margin: 0 5mm 5mm 5mm;
}

.pagedjs_pages {
  display: block;
  width: 210mm;
  margin: 0 auto;
}

.pagedjs_page {
  margin: 0 auto 16px !important;
  background: #ffffff !important;
  box-shadow: 0 0 15px rgba(0, 0, 0, 0.15);
}

.pagedjs_page:last-child {
  margin-bottom: 0 !important;
}

.pagedjs_sheet {
  background: #ffffff;
}

.pagedjs_page_content {
  font-family: 'Amiri', 'Times New Roman', serif;
  direction: rtl;
  text-align: justify;
  font-size: 12pt;
  line-height: 1.6;
  color: #000000;
}

/* Margin boxes (headers/footers) are not used. */
.pagedjs_margin-top,
.pagedjs_margin-bottom,
.pagedjs_margin-left,
.pagedjs_margin-right,
.pagedjs_margin-top-left-corner,
.pagedjs_margin-top-right-corner,
.pagedjs_margin-bottom-left-corner,
.pagedjs_margin-bottom-right-corner,
.pagedjs_margin-top-left,
.pagedjs_margin-top-center,
.pagedjs_margin-top-right,
.pagedjs_margin-bottom-left,
.pagedjs_margin-bottom-center,
.pagedjs_margin-bottom-right,
.pagedjs_margin-left-top,
.pagedjs_margin-left-middle,
.pagedjs_margin-left-bottom,
.pagedjs_margin-right-top,
.pagedjs_margin-right-middle,
.pagedjs_margin-right-bottom {
  display: none !important;
}

@media print {
  @page {
    size: 210mm 297mm;
    margin: 0;
  }

  /* Paged.js' base print styles force html/body/pages to 100% height, which
     breaks multi-page output when the pages are embedded in the app shell.
     Restore real A4 dimensions for every generated page. */
  html,
  body {
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
  }

  .pagedjs_pages {
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
    overflow: visible !important;
  }

  .pagedjs_page,
  .pagedjs_page.pagedjs_left_page,
  .pagedjs_page.pagedjs_right_page {
    width: 210mm !important;
    height: 297mm !important;
    min-height: 297mm !important;
    max-height: 297mm !important;
    margin: 0 !important;
    padding: 0 !important;
    box-shadow: none !important;
    break-after: page;
    page-break-after: always;
  }

  .pagedjs_sheet {
    width: 210mm !important;
    height: 297mm !important;
    min-height: 297mm !important;
    max-height: 297mm !important;
    margin: 0 !important;
    padding: 0 !important;
  }

  .pagedjs_page:last-child {
    break-after: auto;
    page-break-after: auto;
  }
}
`;

export interface UsePagedContractResult {
  /** Hidden container holding the full contract flow (source for Paged.js). */
  sourceRef: RefObject<HTMLDivElement>;
  /** Visible container where Paged.js renders the A4 pages. */
  targetRef: RefObject<HTMLDivElement>;
  /** True when pagination has finished (or has been skipped in tests). */
  ready: boolean;
}

/** Minimal shape of the Paged.js instance we need. */
interface PreviewerInstance {
  polisher: { destroy: () => void };
  preview: (
    content: string,
    stylesheets?: Array<Record<string, string>>,
    renderTo?: HTMLElement,
  ) => Promise<unknown>;
}

/**
 * Paginates the contract flow at line level with Paged.js.
 *
 * The flow is not assigned to pages manually: Paged.js breaks it wherever the
 * page ends, so intermediate pages are full and only the last page can be
 * partially empty.
 */
export function usePagedContract(versionKey: string): UsePagedContractResult {
  const sourceRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const runRef = useRef(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const source = sourceRef.current;
    const target = targetRef.current;
    if (!source || !target) return;

    // Tests and SSR do not run the browser layout engine. The hidden source
    // still contains the whole contract, so text assertions keep working.
    if (import.meta.env.MODE === "test" || typeof window === "undefined") {
      setReady(true);
      return;
    }

    const runId = runRef.current + 1;
    runRef.current = runId;
    setReady(false);

    // Each run gets its own container so a stale async run cannot overwrite
    // the pages of a newer run.
    const container = document.createElement("div");
    container.className = "contract-paged-pages";
    target.replaceChildren(container);

    // Paged.js appends its base stylesheet and ours to <head> for every
    // preview. Only this run's instance may remove its own styles, otherwise a
    // stale run would strip the styles of the current one.
    let previewer: PreviewerInstance | null = null;
    const destroyPreviewer = () => {
      try {
        previewer?.polisher.destroy();
      } catch {
        // The preview may already be gone.
      }
      previewer = null;
    };

    (async () => {
      try {
        const { Previewer } = await import("pagedjs");
        if (runRef.current !== runId) return;

        // Arabic fonts change line heights: paginating before they are ready
        // would produce wrong page breaks.
        if (document.fonts?.ready) {
          try {
            await document.fonts.ready;
          } catch {
            // Keep the fallback font if font loading is unavailable.
          }
          if (runRef.current !== runId) return;
        }

        previewer = new Previewer();
        await previewer.preview(
          source.innerHTML,
          [{ "contract-page.css": CONTRACT_PAGE_CSS }],
          container,
        );

        if (runRef.current !== runId) {
          container.remove();
          destroyPreviewer();
          return;
        }

        setReady(true);
      } catch (error) {
        console.error("Contract pagination failed", error);
        destroyPreviewer();
        if (runRef.current === runId) setReady(true);
      }
    })();

    return () => {
      if (runRef.current === runId) runRef.current = runId + 1;
      destroyPreviewer();
    };
  }, [versionKey]);

  return { sourceRef, targetRef, ready };
}
