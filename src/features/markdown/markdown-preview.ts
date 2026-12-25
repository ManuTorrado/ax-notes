import { inlineMath } from "../latex/inline-math";
import katexCss from "katex/dist/katex.min.css?inline";
import { unsafeCSS, LitElement, html, css } from "lit";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import MarkdownIt from "markdown-it";
const md = new MarkdownIt({ html: false, breaks: true }).use(inlineMath);
// Avoid fetching external images when opening a note.
md.renderer.rules.image = (tokens, i) => md.utils.escapeHtml(tokens[i].content);
export class MarkdownPreview extends LitElement {
  static properties = { source: { type: String }, inline: { type: Boolean } };
  declare source: string;
  declare inline: boolean;
  static styles = css`
    ${unsafeCSS(katexCss)}
    :host {
      display: block;
      overflow: auto;
      overflow-wrap: anywhere;
      font: inherit;
    }
    :host > :first-child {
      margin-top: 0;
    }
    :host > :last-child {
      margin-bottom: 0;
    }
    code,
    pre {
      background: var(--surface);
      border-radius: 4px;
      padding: 2px 4px;
    }
    pre {
      overflow: auto;
      padding: 10px;
    }
    blockquote {
      border-left: 3px solid var(--accent);
      padding-left: 12px;
    }
    table {
      border-collapse: collapse;
    }
    td,
    th {
      border: 1px solid var(--border);
      padding: 5px 10px;
    }
    a {
      color: var(--accent);
    }
  `;
  updated() {
    this.toggleAttribute(
      "has-math",
      !!this.renderRoot.querySelector(".katex,.katex-error"),
    );
  }
  render() {
    return html`${unsafeHTML(this.inline ? md.renderInline(this.source) : md.render(this.source))}`;
  }
}
customElements.define("ax-markdown", MarkdownPreview);
