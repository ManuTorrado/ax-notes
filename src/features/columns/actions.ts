import { block, row, type Row } from "../notes/model";
export type ColumnAction = "left" | "right" | "detach" | "delete";
export function changeColumn(
  rows: Row[],
  column: { row: Row; index: number },
  action: ColumnAction,
) {
  const { row: r, index } = column;
  const pos = rows.indexOf(r);
  if (pos < 0 || r.cols < 2) return;
  if (action === "left" || action === "right") {
    const dest = (index + r.cols + (action === "left" ? -1 : 1)) % r.cols;
    for (const b of r.items) {
      if (b.col === index) b.col = dest;
      else if (b.col === dest) b.col = index;
    }
    column.index = dest;
  } else {
    const items = r.items.filter((b) => b.col === index);
    r.items = r.items.filter((b) => b.col !== index);
    for (const b of r.items) if (b.col > index) b.col--;
    r.cols--;
    if (action === "detach") {
      for (const b of items) b.col = 0;
      rows.splice(pos + 1, 0, row(1, ...items));
    }
    if (!r.items.length && r.cols === 1) r.items.push(block());
    return false;
  }
  return true;
}
