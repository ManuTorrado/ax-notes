import type { Block } from "../notes/model";
// The index is persisted in ax-v1. Append new formats to preserve existing IDs.
export const formats = [
  ["Text", "Texto", "texto"],
  ["Heading 2", "Subtítulo", "h2"],
  ["Task", "Tarea", "tarea"],
  ["LaTeX", "latex"],
  ["Heading 1", "Título H1", "h1"],
  ["Heading 3", "Título H3", "h3"],
  ["Heading 4", "Título H4", "h4"],
  ["Heading 5", "Título H5", "h5"],
  ["Heading 6", "Título H6", "h6"],
  ["Quote", "Cita", "cita"],
  ["Bulleted list", "list", "Lista", "lista"],
  ["Numbered list", "number", "Lista numerada", "numero"],
  ["Code", "Código", "codigo"],
  ["Divider", "Separador", "separador"],
  ["Page", "Página", "página", "pagina"],
  ["Canvas", "Lienzo", "dibujo", "draw"],
] as const;
export function matches(i: number, text: string) {
  if (!text.startsWith("/")) return true;
  const q = text.slice(1).toLowerCase();
  return formats[i].some((s) => s.toLowerCase().startsWith(q));
}
const headings = [0, 4, 1, 5, 6, 7, 8];
export function shortcut(b: Block) {
  if (b.kind !== 0 && b.kind !== 10) return 0;
  const task = /^(?:[-*+] )?\[([ xX]?)\] /.exec(b.text);
  if (task) {
    b.done = task[1].toLowerCase() === "x";
    b.kind = 2;
    return task[0].length;
  }
  if (b.kind !== 0) return 0;
  const token = /^(#{1,6}|>|[-+*]|\d+[.)]|```|~~~|---|___|\*\*\*) /.exec(
    b.text,
  );
  if (!token) return 0;
  const key = token[1];
  b.kind = key.startsWith("#")
    ? headings[key.length]
    : key === ">"
      ? 9
      : key.length === 1
        ? 10
        : /^\d/.test(key)
          ? 11
          : key === "~~~" || key === "```"
            ? 12
            : 13;
  return token[0].length;
}

export function fenceKind(text: string) {
  if (/^(---|___|\*\*\*)$/.test(text)) return 13;
  if (/^(?:```|~~~)[\w+#.-]*$/.test(text)) return 12;
  if (text === "$$") return 3;
}
