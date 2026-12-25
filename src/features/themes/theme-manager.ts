import { live } from "lit/directives/live.js";
import { css, html } from "lit";
import { LocalizedElement, msg, type Message } from "../../i18n";
import { active, builtins, install, select, themes } from "./themes";

class ThemeManager extends LocalizedElement {
  private error?: Message;

  static styles = css`
    div,
    label,
    button {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    div {
      border-top: 1px solid var(--border);
      padding: 16px 0;
    }
    label {
      flex: 1;
      overflow-wrap: anywhere;
      min-width: 0;
    }
    label,
    input,
    button {
      cursor: pointer;
    }
    input {
      accent-color: var(--accent);
    }
    button {
      font: inherit;
      border: 0;
      padding: 9px 14px;
      border-radius: 8px;
      background: var(--highlight);
      color: var(--accent);
    }
    button:hover {
      outline: 1px solid currentColor;
    }
    i {
      width: 48px;
      height: 28px;
      flex: none;
      border: 1px solid var(--border);
      border-radius: 6px;
    }
    p {
      color: var(--muted);
    }
    [role="alert"] {
      color: var(--danger);
    }
  `;

  private async change(action: () => void | Promise<Message | undefined>) {
    try {
      this.error = (await action()) || undefined;
    } catch {
      this.error = "Could not save themes.";
    }
    this.requestUpdate();
  }

  render() {
    return html`${themes.map((theme) => {
        const { background, surface, accent } = theme.colors;
        const name =
          theme === builtins[0]
            ? msg("Light")
            : theme === builtins[1]
              ? msg("Dark")
              : theme.name;
        return html`<div>
          <label>
            <input
              type="radio"
              name="theme"
              .checked=${live(theme === active)}
              @change=${() => {
                this.change(() => select(theme));
              }}
            />
            <i
              style="background:linear-gradient(90deg,${surface} 30%,${background} 30% 80%,${accent} 80%)"
            ></i>
            ${name}
          </label>
          ${
            builtins.includes(theme)
              ? ""
              : html`<button
                  aria-label=${msg("Uninstall {name}", { name })}
                  @click=${() =>
                    this.change(() =>
                      select(
                        active === theme ? builtins[0] : active,
                        themes.filter((t) => t !== theme),
                      ),
                    )}
                >
                  ${msg("Uninstall")}
                </button>`
          }
        </div>`;
      })}
      <p>${msg("Install a JSON theme to apply it immediately.")}</p>
      <input
        hidden
        type="file"
        accept=".json,application/json"
        @change=${(e: Event) => {
          const input = e.target as HTMLInputElement;
          const file = input.files?.[0];
          input.value = "";
          if (file) this.change(() => install(file));
        }}
      />
      <button
        @click=${() => this.renderRoot.querySelector<HTMLInputElement>("input[type=file]")!.click()}
      >
        ${msg("Install theme")}
      </button>
      ${this.error ? html`<p role="alert">${msg(this.error)}</p>` : ""}`;
  }
}
customElements.define("ax-theme-manager", ThemeManager);
