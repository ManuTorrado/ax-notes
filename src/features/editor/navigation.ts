// Medir la línea visual del cursor, incluso cuando el texto se ajusta al ancho.
export function atEdge(field: HTMLTextAreaElement, down: boolean) {
  const style = getComputedStyle(field);
  const height = parseFloat(style.lineHeight);
  if (field.scrollHeight <= Math.ceil(height)) return true;
  const mirror = document.createElement("div");
  Object.assign(mirror.style, {
    position: "fixed",
    visibility: "hidden",
    top: "0",
    left: "0",
    width: style.width,
    font: style.font,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing,
    whiteSpace: "pre-wrap",
    overflowWrap: "break-word",
    tabSize: style.tabSize,
  });
  const text = document.createTextNode(field.value + "\u200b");
  mirror.append(text);
  document.body.append(mirror);
  const range = document.createRange();
  const y = (offset: number) => {
    range.setStart(text, offset);
    range.collapse(true);
    return range.getBoundingClientRect().top;
  };
  const edge =
    Math.abs(y(field.selectionStart) - y(down ? field.value.length : 0)) <
    height / 2;
  mirror.remove();
  return edge;
}
