import { useLayoutEffect, useRef, useState } from "react";

const MM_TO_PX = 96 / 25.4;
/** Hauteur utile d'une page A4 : 297 mm moins la marge basse de 5 mm. */
const PAGE_CONTENT_HEIGHT = 292 * MM_TO_PX;
/** Marge de sécurité pour éviter qu'un bloc ne déborde sur la page suivante. */
const SAFETY_MARGIN = 10;

function samePages(a: number[][], b: number[][]) {
  if (a.length !== b.length) return false;
  return a.every((page, i) => page.length === b[i].length && page.every((v, j) => v === b[i][j]));
}

/**
 * Répartit automatiquement une liste de blocs sur autant de pages A4 que nécessaire.
 *
 * Les blocs sont rendus une première fois dans un conteneur de mesure masqué
 * (même largeur, mêmes polices), puis regroupés par page selon leur hauteur.
 * Le nombre de pages s'adapte donc au contenu : 3 pages, 4 pages, etc.
 */
export function usePaginatedBlocks(versionKey: string) {
  const measureRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<number[][] | null>(null);

  useLayoutEffect(() => {
    const root = measureRef.current;
    if (!root) return;
    let cancelled = false;

    const compute = () => {
      if (cancelled) return;
      const nodes = Array.from(root.querySelectorAll<HTMLElement>("[data-contract-block]"));
      if (nodes.length === 0) return;

      const usable = PAGE_CONTENT_HEIGHT - SAFETY_MARGIN;
      const heights = nodes.map((node) => node.getBoundingClientRect().height);

      const result: number[][] = [];
      let current: number[] = [];
      let used = 0;

      heights.forEach((height, index) => {
        // Un bloc plus haut qu'une page reste seul sur sa page (sécurité).
        if (current.length > 0 && used + height > usable) {
          result.push(current);
          current = [];
          used = 0;
        }
        current.push(index);
        used += height;
      });

      if (current.length > 0) result.push(current);
      setPages((previous) => (previous && samePages(previous, result) ? previous : result));
    };

    compute();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(compute);
      observer.observe(root);
    }

    window.addEventListener("resize", compute);
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(compute).catch(() => undefined);
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      window.removeEventListener("resize", compute);
    };
  }, [versionKey]);

  return { measureRef, pages };
}
