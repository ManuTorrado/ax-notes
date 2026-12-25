import { LocalizedElement, msg } from "../../i18n";
import { html, css, type TemplateResult } from "lit";
import { ChevronRight, FileText, LayoutDashboard } from "lucide";
import { icon } from "../../components/icon";
import type { pageTree } from "./tree";
import type { Page } from "./model";

export class PageTreeView extends LocalizedElement {
  static properties = {
    tree: { attribute: false },
    active: { attribute: false },
  };
  declare tree: ReturnType<typeof pageTree>;
  declare active: Page;
  private collapsed = new Set<string>();
  static styles = css`
    :host {
      display: block;
    }
    div {
      display: flex;
      align-items: center;
      border-radius: 7px;
      color: var(--muted);
    }
    div:hover,
    div.current {
      background: var(--highlight);
      color: var(--accent);
    }
    button {
      background: none;
      color: inherit;
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 8px 6px;
      font: inherit;
      min-width: 0;
      flex: 1;
      border-radius: 6px;
    }
    button.toggle {
      flex: none;
      padding: 6px 3px;
    }
    .toggle:hover {
      background: var(--highlight);
    }
    [aria-expanded="true"] svg {
      transform: rotate(90deg);
    }
    svg {
      pointer-events: none;
      flex: none;
    }
    span {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    ul ul {
      margin-left: 11px;
      padding-left: 5px;
      border-left: 1px solid var(--border);
    }
  `;
  private branch(pages: Page[]): TemplateResult {
    return html`<ul>
      ${pages.map((p) => {
        const label = p.title || msg("Untitled");
        const children = this.tree.children.get(p) ?? [];
        const expanded = !this.collapsed.has(p.id);
        return html`<li>
          <div
            class=${p === this.active ? "current" : ""}
            @contextmenu=${(event: MouseEvent) => {
              event.preventDefault();
              this.dispatchEvent(
                new CustomEvent("page-menu", { detail: { event, page: p } }),
              );
            }}
          >
            ${
              children.length
                ? html`<button
                    class="toggle"
                    aria-label=${msg(expanded ? "Collapse {title}" : "Expand {title}", { title: label })}
                    aria-expanded=${expanded}
                    @click=${() => {
                      if (expanded) this.collapsed.add(p.id);
                      else this.collapsed.delete(p.id);
                      this.requestUpdate();
                    }}
                  >
                    ${icon(ChevronRight, 14)}
                  </button>`
                : ""
            }
            <button
              title=${label}
              aria-current=${p === this.active ? "page" : "false"}
              @click=${() => this.dispatchEvent(new CustomEvent("navigate", { detail: p }))}
            >
              ${p.emoji || icon(p.board ? LayoutDashboard : FileText)}<span>${label}</span>
            </button>
          </div>
          ${children.length && expanded ? this.branch(children) : ""}
        </li>`;
      })}
    </ul>`;
  }
  reveal(page: Page, tree: ReturnType<typeof pageTree>) {
    for (let p = tree.parent.get(page); p; p = tree.parent.get(p))
      this.collapsed.delete(p.id);
    this.requestUpdate();
  }
  render() {
    return this.branch(this.tree.roots);
  }
}
customElements.define("ax-page-tree", PageTreeView);
