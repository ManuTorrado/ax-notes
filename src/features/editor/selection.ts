import type { Row } from "../notes/model";
export function selectRectangle(
  root: HTMLElement,
  rows: Row[],
  start: { x: number; y: number },
  e: PointerEvent,
) {
  const left = Math.min(start.x, e.clientX),
    top = Math.min(start.y, e.clientY);
  const right = Math.max(start.x, e.clientX),
    bottom = Math.max(start.y, e.clientY);
  const box = root.querySelector<HTMLElement>(".marquee")!;
  box.style.cssText =
    "display:block;left:" +
    left +
    "px;top:" +
    top +
    "px;width:" +
    (right - left) +
    "px;height:" +
    (bottom - top) +
    "px";
  const selected = new Set<string>();
  for (const el of root.querySelectorAll<HTMLElement>(".block")) {
    const r = el.getBoundingClientRect();
    if (
      r.left <= right &&
      r.right >= left &&
      r.top <= bottom &&
      r.bottom >= top
    )
      selected.add(el.dataset.id!);
  }
  let column;
  const hits = Array.from(root.querySelectorAll<HTMLElement>(".col")).filter(
    (el) => {
      const r = el.getBoundingClientRect();
      return (
        r.left <= right && r.right >= left && r.top <= bottom && r.bottom >= top
      );
    },
  );
  if (hits.length === 1) {
    const el = hits[0],
      r = rows.find((a) => a.id === el.dataset.row)!;
    const index = Number(el.dataset.index);
    if (
      r.cols > 1 &&
      r.items.every((b) => b.col !== index || selected.has(b.id))
    ) {
      column = { row: r, index };
    }
  }
  return { selected, column };
}
