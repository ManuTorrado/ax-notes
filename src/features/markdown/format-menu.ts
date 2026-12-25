import { LocalizedElement, msg } from "../../i18n";
import { plugins } from "../plugins/api";
import { Puzzle } from "lucide";
import { css, html } from "lit";
import { formats, matches } from "./commands";
import {
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  Type,
  SquareCheck,
  Sigma,
  Quote,
  List,
  ListOrdered,
  Code,
  Minus,
  FileText,
  PenTool,
} from "lucide";
import { icon } from "../../components/icon";
const icons = [
  Type,
  Heading2,
  SquareCheck,
  Sigma,
  Heading1,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  Quote,
  List,
  ListOrdered,
  Code,
  Minus,
  FileText,
  PenTool,
];
class FormatMenu extends LocalizedElement {
  static properties = { query: { type: String } };
  declare query: string;
  static styles = css`
    button {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 8px 10px;
      border: none;
      background: none;
      color: var(--muted);
      font: inherit;
      cursor: pointer;
      width: 100%;
      border-radius: 7px;
    }
    button:hover {
      background: var(--highlight);
      color: var(--accent);
    }
  `;
  render() {
    return html`${formats.map(([name], i) => (matches(i, this.query) ? html`<button @click=${() => this.dispatchEvent(new CustomEvent("format", { detail: i }))}>${icon(icons[i])}${msg(name)}</button>` : ""))}
    ${plugins.commands(this.query).map((c) => html`<button @click=${() => this.dispatchEvent(new CustomEvent("template", { detail: c }))}>${icon(Puzzle)}/${c.name}</button>`)}`;
  }
}
customElements.define("ax-format-menu", FormatMenu);
