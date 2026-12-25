import { css, html } from "lit";
import { LocalizedElement, msg } from "../../i18n";
import type { Page } from "./model";
import { PAGE_LINK } from "./tree";

function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export class NoteSearch extends LocalizedElement {
  static properties = { pages: { attribute: false } };
  declare pages: Page[];
  private query = "";
  private index = 0;
  private results: { page: Page; title: string; preview: string }[] = [];

  private get dialog() {
    return this.renderRoot.querySelector("dialog")!;
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener("keydown", this.shortcut, true);
  }

  disconnectedCallback() {
    window.removeEventListener("keydown", this.shortcut, true);
    super.disconnectedCallback();
  }

  private shortcut = (e: KeyboardEvent) => {
    if (
      !(e.ctrlKey || e.metaKey) ||
      e.altKey ||
      e.shiftKey ||
      e.key.toLowerCase() !== "p"
    )
      return;
    e.preventDefault();
    e.stopPropagation();
    this.open();
  };

  open() {
    if (!this.dialog.open) {
      this.search("");
      this.dialog.showModal();
    }
    this.renderRoot.querySelector("input")!.select();
  }

  private search(query: string) {
    this.query = query;
    this.index = 0;
    const needle = normalize(query.trim());
    const titles: typeof this.results = [],
      matches: typeof this.results = [];
    for (const page of this.pages) {
      const title = page.title || msg("Untitled");
      const byTitle = normalize(title).includes(needle);
      let preview = "";
      for (const row of page.rows) {
        for (const block of row.items) {
          if (block.kind === PAGE_LINK || !block.text.trim()) continue;
          const at = byTitle ? 0 : normalize(block.text).indexOf(needle);
          if (at < 0) continue;
          const start = Math.max(0, at - 32);
          preview =
            (start ? "…" : "") +
            block.text.slice(start, at + needle.length + 100);
          break;
        }
        if (preview) break;
      }
      if (byTitle || preview)
        (byTitle ? titles : matches).push({ page, title, preview });
    }
    this.results = titles.concat(matches);
    this.requestUpdate();
    this.updateComplete.then(() =>
      this.renderRoot.querySelector("ul")?.scrollTo(0, 0),
    );
  }

  private choose(page: Page) {
    this.dialog.close();
    this.dispatchEvent(new CustomEvent("navigate", { detail: page }));
  }

  private key(e: KeyboardEvent) {
    const count = this.results.length;
    if (!count || e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      this.choose(this.results[this.index].page);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      this.index =
        (this.index + (e.key === "ArrowDown" ? 1 : -1) + count) % count;
      this.requestUpdate();
      this.updateComplete.then(() =>
        this.renderRoot
          .querySelector('[aria-selected="true"]')
          ?.scrollIntoView({ block: "nearest" }),
      );
    }
  }

  render() {
    return html`<dialog aria-label=${msg("Search notes")}>
      <div>
        <strong>${msg("Search notes")}</strong>
        <button aria-label=${msg("Close")} @click=${() => this.dialog.close()}>
          Esc
        </button>
      </div>
      <input
        autofocus
        role="combobox"
        aria-label=${msg("Search notes")}
        aria-expanded="true"
        aria-controls="notes"
        aria-activedescendant=${this.results.length ? "note-" + this.index : ""}
        placeholder=${msg("Search by title or content")}
        .value=${this.query}
        @keydown=${this.key}
        @input=${(e: InputEvent) => this.search((e.target as HTMLInputElement).value)}
      />
      <ul role="listbox" id="notes">
        ${this.results.map(
          ({ page, title, preview }, i) =>
            html` <li
              role="option"
              id="note-${i}"
              aria-selected=${i === this.index}
              @click=${() => this.choose(page)}
            >
              <strong>${page.emoji} ${title}</strong>
              <small>${preview}</small>
            </li>`,
        )}
      </ul>
      ${this.results.length ? "" : html`<p role="status">${msg("No matching notes")}</p>`}
    </dialog>`;
  }

  static styles = css`
    dialog {
      width: min(540px, 85vw);
      margin: 12vh auto auto;
      background: var(--surface);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 16px;
      box-shadow: 0 16px 56px #0003;
    }
    dialog::backdrop {
      background: #10182855;
    }
    div {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
    }
    button,
    input {
      border: 1px solid var(--border);
      border-radius: 7px;
      background: var(--background);
      color: inherit;
      padding: 5px 9px;
    }
    input {
      width: 100%;
      box-sizing: border-box;
      padding: 10px;
      font: inherit;
      outline-color: var(--accent);
    }
    ul {
      margin: 10px 0 0;
      padding: 0;
      max-height: 50vh;
      overflow: auto;
      list-style: none;
    }
    li,
    button {
      cursor: pointer;
    }
    li {
      padding: 10px;
      border-radius: 8px;
    }
    li:hover,
    li[aria-selected="true"] {
      background: var(--highlight);
    }
    li[aria-selected="true"] {
      color: var(--accent);
    }
    li strong,
    small {
      display: block;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    small,
    p {
      color: var(--muted);
      margin-top: 4px;
    }
  `;
}
customElements.define("ax-note-search", NoteSearch);
