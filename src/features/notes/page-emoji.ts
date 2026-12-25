import { LocalizedElement, msg } from "../../i18n";
import { css, html } from "lit";
import { Orbit, X } from "lucide";
import { icon } from "../../components/icon";

const groups = [
  ["Notes", "📚 📝 📌 📅 💡 🎯 💻 📊"],
  ["Faces", "😀 😎 🤓 🥳 🤔 🤩 🥰 🤖"],
  ["Nature", "🌱 🌻 🍀 🌙 🌎 🐱 🐶 🦊"],
  ["Objects", "🚀 🧠 🎨 🎵 🎮 ⚽ 🧪 ☕"],
  ["Symbols", "⭐ ❤️ 🔥 ✅ ⚡ 💎 🧩 🏳️‍🌈"],
] as const;
class PageEmoji extends LocalizedElement {
  static properties = { emoji: { type: String } };
  declare emoji: string;
  static styles = css`
    :host {
      display: block;
      width: fit-content;
    }
    button {
      display: grid;
      place-items: center;
      color: var(--accent);
      cursor: pointer;
      border: 0;
      background: none;
      border-radius: 8px;
      font: inherit;
      padding: 6px;
    }
    .badge {
      width: 56px;
      height: 56px;
      background: var(--highlight);
      border-radius: 16px;
      font-size: 34px;
    }
    button:hover,
    .badge:hover {
      background: var(--highlight);
    }
    dialog {
      background: var(--background);
      width: min(340px, 85vw);
      border: 1px solid var(--border);
      border-radius: 18px;
      color: var(--text);
      padding: 0;
      box-shadow: 0 12px 44px #28213926;
    }
    dialog::backdrop {
      background: #211b392e;
    }
    section {
      padding: 16px;
    }
    header,
    footer,
    form {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    strong {
      font-size: 16px;
    }
    small {
      display: block;
      margin: 10px 0 3px;
      color: var(--muted);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(8, 1fr);
    }
    .grid button {
      font-size: 21px;
      padding: 4px 0;
    }
    [aria-pressed="true"] {
      background: var(--highlight);
    }
    form {
      margin-top: 16px;
    }
    input {
      flex: 1;
      min-width: 0;
      border-radius: 7px;
      border: 1px solid var(--border);
      padding: 8px;
      font: inherit;
    }
    footer {
      margin-top: 8px;
    }
  `;
  private choose(value: string) {
    this.dispatchEvent(new CustomEvent("emoji-change", { detail: value }));
    this.renderRoot.querySelector("dialog")!.close();
  }
  render() {
    const dialog = () => this.renderRoot.querySelector("dialog")!;
    return html`<button
        class="badge"
        aria-haspopup="dialog"
        aria-label=${msg("Change page emoji")}
        title=${msg("Change page emoji")}
        @click=${() => {
          this.renderRoot.querySelector("form")!.reset();
          dialog().showModal();
        }}
      >
        ${this.emoji || icon(Orbit, 33)}
      </button>
      <dialog
        aria-label=${msg("Page emoji")}
        @click=${(e: MouseEvent) => {
          if (e.target === dialog()) dialog().close();
        }}
      >
        <section>
          <header>
            <strong>${msg("Page emoji")}</strong
            ><button
              aria-label=${msg("Close")}
              @click=${() => dialog().close()}
            >
              ${icon(X)}
            </button>
          </header>
          ${groups.map(
            ([name, items]) =>
              html`<small>${msg(name)}</small>
                <div class="grid">
                  ${items.split(" ").map((item) => html`<button aria-pressed=${item === this.emoji} @click=${() => this.choose(item)}>${item}</button>`)}
                </div>`,
          )}
          <form
            @submit=${(e: SubmitEvent) => {
              e.preventDefault();
              const input = this.renderRoot.querySelector("input")!;
              const value = input.value.trim();
              if (
                [...new Intl.Segmenter().segment(value)].length !== 1 ||
                !/[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(
                  value,
                )
              ) {
                input.setCustomValidity(msg("Enter a single emoji."));
                input.reportValidity();
                return;
              }
              this.choose(value);
            }}
          >
            <input
              required
              maxlength="64"
              placeholder=${msg("Paste another emoji")}
              aria-label=${msg("Other emoji")}
              @input=${(e: Event) => (e.target as HTMLInputElement).setCustomValidity("")}
            />
            <button>${msg("Use emoji")}</button>
          </form>
          ${this.emoji ? html`<footer><button @click=${() => this.choose("")}>${msg("Remove emoji")}</button></footer>` : ""}
        </section>
      </dialog>`;
  }
}
customElements.define("ax-page-emoji", PageEmoji);
