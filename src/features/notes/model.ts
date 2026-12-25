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
  rows,
  id: crypto.randomUUID(),
});
const initial = [
  page("Álgebra lineal", [
    row(
      1,
      block("Apuntes de clase sobre vectores, matrices y sus aplicaciones."),
    ),
    row(
      2,
      block("Vectores", 1),
      block("Un vector tiene magnitud, dirección y sentido."),
      block("Matrices", 1, 1),
      block("Una matriz organiza números en filas y columnas.", 0, 1),
    ),
    row(
      1,
      block("Producto escalar", 1),
      block(
        String.raw`\vec{u}\cdot\vec{v}=\sum_{i=1}^{n} u_i v_i=\|\vec{u}\|\,\|\vec{v}\|\cos\theta`,
        3,
      ),
    ),
    row(
      1,
      block("Para repasar", 1),
      { ...block("Leer el capítulo de vectores", 2), done: true },
      block("Resolver los ejercicios de la guía", 2),
    ),
  ]),
];

export { block, row, page, initial, type Row, type Block };
export type Page = ReturnType<typeof page>;
