import { LocalizedElement, msg } from "../../i18n";
import "../git/git-settings";
import { agentsPlugin, gitPlugin } from "./api";
import { html, css } from "lit";
import { Puzzle, Plus } from "lucide";
import { icon } from "../../components/icon";
import { plugins, loadError } from "./api";
import { readManifest } from "../../os/plugins";

class PluginManager extends LocalizedElement {
  private busy = false;
  private error = "";
  private removing = "";
  static styles = css`
    :host {
      display: block;
      border-top: 1px solid var(--border);
      padding-top: 18px;
    }
    header,
    article,
    button,
    label {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    header,
    article {
      justify-content: space-between;
      flex-wrap: wrap;
    }
    article {
      padding: 16px 0;
      border-bottom: 1px solid var(--border);
    }
    article div {
      margin-right: auto;
      overflow-wrap: anywhere;
    }
    button {
      border: 0;
      border-radius: 8px;
      padding: 9px 12px;
      background: var(--highlight);
      color: var(--accent);
      font: inherit;
      cursor: pointer;
    }
    header button {
      background: var(--accent);
      color: var(--background);
    }
    button.danger,
    [role="alert"] {
      color: var(--danger);
    }
    input {
      accent-color: var(--accent);
    }
    small,
    p {
      color: var(--muted);
    }
    h3,
    p {
      margin: 5px 0;
    }
    .empty {
      text-align: center;
      padding: 9vh 10px;
      color: var(--accent);
    }
  `;
  async run(action: () => Promise<void>) {
    if (this.busy) return;
    this.busy = true;
    this.error = "";
    this.requestUpdate();
    try {
      await action();
      this.dispatchEvent(new Event("plugins-changed", {bubbles:true, composed:true}));
      this.removing = "";
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e);
    } finally {
      this.busy = false;
      this.requestUpdate();
    }
  }
  render() {
    const list = plugins.list();
    return html`<header>
        <strong
          >${msg("Installed plugins ({count})", { count: list.length })}</strong
        >
        <button
          ?disabled=${this.busy || !!loadError}
          @click=${() => this.renderRoot.querySelector<HTMLInputElement>("input[type=file]")!.click()}
        >
          ${icon(Plus)}${msg("Install plugin")}
        </button>
        <input
          hidden
          type="file"
          accept=".json,application/json"
          @change=${(e: Event) => {
            const input = e.target as HTMLInputElement;
            const file = input.files?.[0];
            input.value = "";
            if (file)
              this.run(async () => plugins.install(await readManifest(file)));
          }}
        />
      </header>
      ${loadError || this.error ? html`<p role="alert">${loadError || this.error}</p>` : ""}
      ${
        !list.length && !loadError
          ? html`<div class="empty">
              ${icon(Puzzle, 36)}
              <h3>${msg("No plugins installed")}</h3>
              <p>${msg("Import a JSON file to add commands to the editor.")}</p>
            </div>`
          : ""
      }
      ${
        !loadError && !list.some((p) => p.id === gitPlugin.id)
          ? html`<article>
              <div>
                <strong>Git</strong>
                <p>${msg("Desktop note sync")}</p>
              </div>
              <button
                ?disabled=${this.busy}
                @click=${() => this.run(() => plugins.install(gitPlugin))}
              >
                ${msg("Install Git")}
              </button>
            </article>`
          : ""
      }
      ${!loadError && !list.some(p=>p.id===agentsPlugin.id) ? html`<article>
        <div><strong>Agents</strong><p>${msg("Ask Codex or Claude from the desktop editor.")}</p></div>
        <button ?disabled=${this.busy} @click=${()=>this.run(()=>plugins.install(agentsPlugin))}>${msg("Install Agents")}</button>
      </article>` : ""}
      ${list.map(
        (p) =>
          html`<article>
              <div>
                <strong>${p.name}</strong> <small>v${p.version}</small>
                <p>${p.native==="agents" ? msg("Ask Codex or Claude from the desktop editor.") : p.commands.map((c) => "/" + c.name).join(" · ")}</p>
              </div>
              <label
                ><input
                  type="checkbox"
                  aria-label=${msg("Enable {name}", { name: p.name })}
                  .checked=${p.enabled}
                  ?disabled=${this.busy}
                  @click=${(e: Event) => {
                    e.preventDefault();
                    this.run(() => plugins.enable(p.id, !p.enabled));
                  }}
                />
                ${p.enabled ? msg("Active") : msg("Inactive")}</label
              >
              ${
                this.removing === p.id
                  ? html`<button
                        @click=${() => {
                          this.removing = "";
                          this.requestUpdate();
                        }}
                      >
                        ${msg("Cancel")}
                      </button>
                      <button
                        class="danger"
                        @click=${() => this.run(() => plugins.remove(p.id))}
                      >
                        ${msg("Confirm removal")}
                      </button>`
                  : html`<button
                      @click=${() => {
                        this.removing = p.id;
                        this.requestUpdate();
                      }}
                    >
                      ${msg("Delete")}
                    </button>`
              }
            </article>
            ${p.native === "git" && p.enabled ? html`<ax-git-settings></ax-git-settings>` : ""}`,
      )}`;
  }
}
customElements.define("ax-plugin-manager", PluginManager);
