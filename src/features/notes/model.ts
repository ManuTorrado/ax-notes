import { msg } from "../../i18n";
const block = (text = "", kind = 0, col = 0) => ({
  text,
  kind,
  col,
  id: crypto.randomUUID(),
  done: false,
});
type Block = ReturnType<typeof block>;
const row = (cols = 1, ...items: Block[]) => ({
  cols,
  items: items.length ? items : [block()],
  id: crypto.randomUUID(),
});
type Row = ReturnType<typeof row>;
const page = (title = "", rows = [row()]) => ({
  title,
  emoji: "",
  rows,
  id: crypto.randomUUID(),
});
const initial = [
  page(msg("Linear algebra"), [
    row(
      1,
      block(msg("Class notes on vectors, matrices and their applications.")),
    ),
    row(
      2,
      block(msg("Vectors"), 1),
      block(msg("A vector has a magnitude and a direction.")),
      block(msg("Matrices"), 1, 1),
      block(msg("A matrix arranges numbers in rows and columns."), 0, 1),
    ),
    row(
      1,
      block(msg("Dot product"), 1),
      block(
        String.raw`\vec{u}\cdot\vec{v}=\sum_{i=1}^{n} u_i v_i=\|\vec{u}\|\,\|\vec{v}\|\cos\theta`,
        3,
      ),
    ),
    row(
      1,
      block(msg("Review"), 1),
      { ...block(msg("Read the chapter on vectors"), 2), done: true },
      block(msg("Complete the practice exercises"), 2),
    ),
  ]),
];

export { block, row, page, initial, type Row, type Block };
export type Page = ReturnType<typeof page> & { fullWidth?: boolean };
