import { LocalizedElement, msg } from "../../i18n";
import { html, css } from "lit";
import { Trash2 } from "lucide";
import { icon } from "../../components/icon";
import type { ColumnAction } from "./actions";
class ColumnTools extends LocalizedElement {
  static properties = { index: { type: Number } };
  declare index: number;
  static styles = css`
    button {
      display: flex;
      align-items: center;
      gap: 6px;
      background: none;
      cursor: pointer;
      border: none;
      padding: 8px;
      color: var(--muted);
      font: inherit;
    }
    button:hover {
      background: var(--highlight);
    }
    strong {
      padding: 0 10px;
    }
    .column-tools {
      position: fixed;
      bottom: 22px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      white-space: nowrap;
      background: var(--background);
      box-shadow: 0 6px 28px #25185024;
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 6px;
      z-index: 5;
    }
    .column-tools strong {
      font-size: 14px;
      color: var(--accent);
    }
    .column-tools button:last-child {
      color: var(--danger);
    }
  `;
  columnAction(detail: ColumnAction) {
    this.dispatchEvent(new CustomEvent("action", { detail }));
  }
  render() {
    return html`<div
      class="column-tools"
      role="toolbar"
      aria-label=${msg("Column actions")}
    >
      <strong>${msg("Column {number}", { number: this.index + 1 })}</strong>
      <button
        title=${msg("Rotate left")}
        @click=${() => this.columnAction("left")}
      >
        ←
      </button>
      <button
        title=${msg("Rotate right")}
        @click=${() => this.columnAction("right")}
      >
        →
      </button>
      <button @click=${() => this.columnAction("detach")}>
        ${msg("Detach")}
      </button>
      <button @click=${() => this.columnAction("delete")}>
        ${icon(Trash2)} ${msg("Delete")}
      </button>
    </div>`;
  }
}
customElements.define("ax-column-tools", ColumnTools);
