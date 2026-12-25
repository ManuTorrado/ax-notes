import { LitElement, html, css } from "lit";
import { Trash2 } from "lucide";
import { icon } from "./icon";
import type { ColumnAction } from "../features/columns/actions";
class ColumnTools extends LitElement {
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
      color: #696976;
      font: inherit;
    }
    button:hover {
      background: #edeafa;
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
      background: white;
      box-shadow: 0 6px 28px #25185024;
      border: 1px solid #ded8f3;
      border-radius: 12px;
      padding: 6px;
      z-index: 5;
    }
    .column-tools strong {
      font-size: 14px;
      color: #654cca;
    }
    .column-tools button:last-child {
      color: #ae3050;
    }
  `;
  columnAction(detail: ColumnAction) {
    this.dispatchEvent(new CustomEvent("action", { detail }));
  }
  render() {
    return html`<div
      class="column-tools"
      role="toolbar"
      aria-label="Acciones de columna"
    >
      <strong>Columna ${this.index + 1}</strong>
      <button
        title="Rotar a la izquierda"
        @click=${() => this.columnAction("left")}
      >
        ←
      </button>
      <button
        title="Rotar a la derecha"
        @click=${() => this.columnAction("right")}
      >
        →
      </button>
      <button @click=${() => this.columnAction("detach")}>Separar</button>
      <button @click=${() => this.columnAction("delete")}>
        ${icon(Trash2)} Eliminar
      </button>
    </div>`;
  }
}
customElements.define("ax-column-tools", ColumnTools);
