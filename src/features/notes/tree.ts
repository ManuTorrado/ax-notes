import { block, type Page } from "./model";
export const PAGE_LINK = 14;
export function pageTree(pages: Page[]) {
  const byId = new Map<string, Page>(pages.map((p) => [p.id, p]));
  const parent = new Map<Page, Page>();
  const children = new Map<Page, Page[]>();
  for (const page of pages) {
    const list: Page[] = [];
    children.set(page, list);
    for (const row of page.rows)
      for (const link of row.items.toSorted((a, b) => a.col - b.col)) {
        if (link.kind !== PAGE_LINK) continue;
        const child = byId.get(link.text);
        if (!child || parent.has(child)) continue;
        // Avoid cycles and duplicate links when importing from Git.
        let ancestor: Page | undefined = page;
        while (ancestor && ancestor !== child) ancestor = parent.get(ancestor);
        if (ancestor) continue;
        parent.set(child, page);
        list.push(child);
      }
  }
  return { roots: pages.filter((p) => !parent.has(p)), children, parent };
}
export function unlink(p: Page, id: string) {
  const matches = (b: { kind: number; text: string }) =>
    b.kind === PAGE_LINK && b.text === id;
  if (!p.rows.some((r) => r.items.some(matches))) return p;
  return {
    ...p,
    rows: p.rows.map((r) => ({
      ...r,
      items: r.items.map((b) =>
        matches(b) ? { ...block("", 0, b.col), frame: b.frame } : b,
      ),
    })),
  };
}
