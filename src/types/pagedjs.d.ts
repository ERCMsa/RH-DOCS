declare module "pagedjs" {
  export interface PagedFlow {
    total: number;
    pages: unknown[];
  }

  export class Previewer {
    constructor(options?: Record<string, unknown>);
    polisher: { destroy(): void };
    preview(
      content: string | Node,
      stylesheets?: Array<string | Node | Record<string, string>>,
      renderTo?: HTMLElement,
    ): Promise<PagedFlow>;
  }
}
