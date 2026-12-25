import { unsafeHTML } from "lit/directives/unsafe-html.js";
import katex from "katex";
import "katex/dist/katex.min.css";

export function renderFormula(text: string) {
  return unsafeHTML(
    katex.renderToString(text || "…", {
      displayMode: true,
      throwOnError: false,
      trust: false,
    }),
  );
}
