import {
  LocalizedElement,
  msg,
  language,
  setLanguage,
  type Language,
} from "../../i18n";
import "../plugins/plugin-manager";
import "../themes/theme-manager";
import { html, css } from "lit";
import {
  Settings,
  X,
  PanelLeft,
  Database,
  Palette,
  Puzzle,
  SlidersHorizontal,
} from "lucide";
import { icon } from "../../components/icon";

class SettingsDialog extends LocalizedElement {
  static properties = {
    tab: { state: true },
    sidebar: { type: Boolean },
    storage: { type: String },
  };
  declare tab: "general" | "plugins" | "themes";
  private syncing = false;
  constructor() {
    super();
    this.tab = "general";
  }
  declare sidebar: boolean;
  declare storage: string;
  static styles = css`
    select {
      font: inherit;
      background: var(--background);
      color: inherit;
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 7px 12px;
    }
    :host {
      display: block;
      flex: none;
    }
    button {
      display: grid;
      place-items: center;
      background: transparent;
      border: 0;
      color: var(--muted);
      border-radius: 8px;
      cursor: pointer;
      padding: 8px;
    }
    nav {
      flex-wrap: wrap;
      display: flex;
      gap: 6px;
      margin-bottom: 16px;
    }
    nav button {
      display: flex;
      gap: 8px;
      font: inherit;
      font-weight: 500;
      padding: 10px 16px;
    }
    button[aria-pressed="true"],
    button:hover {
      background: var(--highlight);
      color: var(--accent);
    }
    dialog {
      background: var(--background);
      padding: 0;
      border: 1px solid var(--border);
      border-radius: 16px;
      width: 78vw;
      height: 74vh;
      box-sizing: border-box;
      overflow: auto;
      color: var(--text);
      box-shadow: 0 20px 70px #19163130;
      font: 14px system-ui;
    }
    @media (max-width: 800px) {
      dialog {
        background: var(--background);
        width: 92vw;
        height: 86vh;
      }
    }
    dialog::backdrop {
      background: #1d192e55;
    }
    section {
      box-sizing: border-box;
      min-height: 100%;
      padding: clamp(20px, 3vw, 52px);
    }
    h2,
    label,
    p {
      margin: 0;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    h2 {
      font-size: 24px;
      letter-spacing: -0.4px;
      padding-bottom: 26px;
    }
    label,
    p {
      padding: 24px 0;
      font-size: 16px;
      border-top: 1px solid var(--border);
    }
    label,
    input {
      cursor: pointer;
    }
    input {
      width: 18px;
      height: 18px;
      accent-color: var(--accent);
    }
    svg,
    span {
      color: var(--accent);
    }
    button svg {
      color: inherit;
    }
    input,
    span,
    select,
    h2 button {
      margin-left: auto;
    }
  `;
  render() {
    const dialog = () => this.renderRoot.querySelector("dialog")!;
    return html` <button
        title=${msg("Settings")}
        aria-label=${msg("Settings")}
        aria-haspopup="dialog"
        @click=${() => dialog().showModal()}
      >
        ${icon(Settings, 19)}
      </button>
      <dialog
        @git-busy=${(e: CustomEvent<boolean>) => {
          this.syncing = e.detail;
          this.requestUpdate();
        }}
        @cancel=${(e: Event) => {
          if (this.syncing) e.preventDefault();
        }}
        aria-labelledby="settings-title"
        @click=${(e: MouseEvent) => {
          if (!this.syncing && e.target === dialog()) dialog().close();
        }}
      >
        <section>
          <h2 id="settings-title">
            ${icon(Settings, 21)}${msg("Settings")}<button
              aria-label=${msg("Close")}
              ?disabled=${this.syncing}
              @click=${() => dialog().close()}
            >
              ${icon(X, 18)}
            </button>
          </h2>
          <nav ?inert=${this.syncing} aria-label=${msg("Settings sections")}>
            <button
              aria-pressed=${this.tab === "general"}
              @click=${() => (this.tab = "general")}
            >
              ${icon(SlidersHorizontal)}${msg("General")}
            </button>
            <button
              aria-pressed=${this.tab === "plugins"}
              @click=${() => (this.tab = "plugins")}
            >
              ${icon(Puzzle)}${msg("Plugins")}
            </button>
            <button
              aria-pressed=${this.tab === "themes"}
              @click=${() => (this.tab = "themes")}
            >
              ${icon(Palette)}${msg("Themes")}
            </button>
          </nav>
          ${
            this.tab === "plugins"
              ? html`<ax-plugin-manager
                  ?inert=${this.syncing}
                ></ax-plugin-manager>`
              : this.tab === "themes"
                ? html`<ax-theme-manager></ax-theme-manager>`
                : html`<label
                      >${msg("Language")}
                      <select
                        .value=${language}
                        @change=${(e: Event) => setLanguage((e.target as HTMLSelectElement).value as Language)}
                      >
                        <option value="en" lang="en">English</option>
                        <option value="es" lang="es">Español</option>
                      </select></label
                    ><label
                      >${icon(PanelLeft)}${msg("Show sidebar")}<input
                        type="checkbox"
                        .checked=${this.sidebar}
                        @change=${(e: Event) => this.dispatchEvent(new CustomEvent("sidebar-change", { detail: (e.target as HTMLInputElement).checked }))}
                    /></label>
                    <p>
                      ${icon(Database)}${msg("Storage")}<span
                        >${this.storage}</span
                      >
                    </p>`
          }
        </section>
      </dialog>`;
  }
}
customElements.define("ax-settings", SettingsDialog);
