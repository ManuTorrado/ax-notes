import { LocalizedElement, msg } from "../../i18n";
import { html, css } from "lit";
import { Trash2 } from "lucide";
import { icon } from "../../components/icon";

export class PageMenu extends LocalizedElement {
  static styles = css`
    dialog {
      position: fixed;
      inset: auto;
      margin: 0;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--background);
      box-shadow: 0 6px 22px #29223a22;
      padding: 5px;
    }
    dialog::backdrop {
      background: transparent;
    }
    button {
      display: flex;
      gap: 10px;
      align-items: center;
      border: 0;
      border-radius: 6px;
      width: 165px;
      background: var(--background);
      color: var(--danger);
      font: 14px system-ui;
      padding: 9px 12px;
      cursor: pointer;
    }
    button:hover,
    button:focus-visible {
      background: color-mix(in srgb, var(--danger) 12%, var(--background));
    }
    p {
      max-width: 180px;
      margin: 8px;
      color: var(--danger);
    }
  `;
  private action?: () => Promise<void>;
  private busy = false;
  private error = false;
  open(event: MouseEvent, action: () => Promise<void>) {
    event.preventDefault();
    this.error = false;
    this.action = action;
    const dialog = this.renderRoot.querySelector("dialog")!;
    dialog.showModal();
    dialog.style.left =
      Math.max(
        4,
        Math.min(event.clientX, innerWidth - dialog.offsetWidth - 6),
      ) + "px";
    dialog.style.top =
      Math.max(
        4,
        Math.min(event.clientY, innerHeight - dialog.offsetHeight - 6),
      ) + "px";
    this.requestUpdate();
  }
  render() {
    return html`<dialog
      aria-label=${msg("Page actions")}
      @cancel=${(e: Event) => {
        if (this.busy) e.preventDefault();
      }}
      @click=${(e: MouseEvent) => {
        if (!this.busy && e.target === e.currentTarget)
          (e.target as HTMLDialogElement).close();
      }}
    >
      <button
        ?disabled=${this.busy}
        @click=${async () => {
          this.busy = true;
          this.requestUpdate();
          try {
            await this.action?.();
            this.renderRoot.querySelector("dialog")!.close();
          } catch {
            this.error = true;
          } finally {
            this.busy = false;
            this.requestUpdate();
          }
        }}
      >
        ${icon(Trash2)}${msg("Delete")}
      </button>
      ${this.error ? html`<p role="alert">${msg("Could not delete this page. Try again.")}</p>` : ""}
    </dialog>`;
  }
}
customElements.define("ax-page-menu", PageMenu);
