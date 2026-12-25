import { LitElement, css, html } from "lit";
import { formats, matches } from "../features/markdown/commands";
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
} from "lucide";
import { icon } from "./icon";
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
];
class FormatMenu extends LitElement {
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
      color: #696976;
      font: inherit;
      cursor: pointer;
      width: 100%;
      border-radius: 7px;
    }
    button:hover {
      background: #edeafa;
      color: #654cca;
    }
  `;
  render() {
    return html`${formats.map(([name], i) => (matches(i, this.query) ? html`<button @click=${() => this.dispatchEvent(new CustomEvent("format", { detail: i }))}>${icon(icons[i])}${name}</button>` : ""))}`;
  }
}
customElements.define("ax-format-menu", FormatMenu);
