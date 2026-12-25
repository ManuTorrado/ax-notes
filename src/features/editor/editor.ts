import { codeToolbar, codePreview } from "../markdown/code";
import { addCard, placeBlocks, renderBoard } from "../board/board";
import "../canvas/canvas";
import "../notes/note-search";
import type { NoteSearch } from "../notes/note-search";
import "../latex/symbols";
import { editorPlugins } from "../plugins/editor-plugins";
import { LocalizedElement, msg } from "../../i18n";
import "../settings/settings";
import "../columns/column-tools";
import "../markdown/format-menu";
import "../markdown/markdown-preview";
import "./editor.css";
import "../notes/notes.css";
import "../columns/columns.css";
import "../markdown/markdown.css";
import "../latex/latex.css";
import "../notes/page-emoji";
import "../notes/page-tree";
import type { PageTreeView } from "../notes/page-tree";
import { pageTree, unlink, PAGE_LINK } from "../notes/tree";
import "../notes/page-menu";
import type { PageMenu } from "../notes/page-menu";
import { deletePage } from "../../os/notes";
import { initPlugins, type PluginCommand } from "../plugins/api";
import { applyTemplate } from "./input";
import { openNotes, persist, storage, guardClose } from "../../os/notes";
import { selectRectangle } from "./selection";
import { html, nothing } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { renderFormula } from "../latex/formula";
import { icon } from "../../components/icon";
import {
  block,
  row,
  page,
  CANVAS,
  highlights,
  type Page,
  type CanvasAction,
  type Block,
  type Row,
} from "../notes/model";
import { onInput, onKey } from "./input";
import { changeColumn, type ColumnAction } from "../columns/actions";
import {
  LayoutDashboard,
  Grid2X2,
  StretchHorizontal,
  PanelLeft,
  Search,
  Plus,
  FileText,
  GripVertical,
  Ban,
  Trash2,
  Columns2,
  ChevronRight,
  CloudCheck,
  Check,
  ArrowUp,
  ArrowDown,
} from "lucide";
export class Notes extends LocalizedElement {
  protected createRenderRoot() {
    return this;
  }
  pages: Page[] = [];
  p!: Page;
  side = true;
  menu?: string;
  menuFromHandle = false;
  drag?: Block;
  editing?: Block;
  status: "loading" | "saved" | "saving" | "failed" | "unavailable" = "loading";
  get statusText() {
    return {
      loading: msg("Loading notes…"),
      saved: msg("Saved to {storage}", { storage: storage.name }),
      saving: msg("Saving…"),
      failed: msg("Save failed"),
      unavailable: msg("Could not open notes."),
    }[this.status];
  }
  revision = 0;
  async initializeNotes() {
    try {
      [this.pages] = await Promise.all([openNotes(), initPlugins()]);
      await guardClose((err) => this.failed(err));
      this.p = this.pages[0];
      if (this.p.board) placeBlocks(this.p);
      this.status = "saved";
    } catch (err) {
      console.error(err);
      this.status = "unavailable";
    }
    this.requestUpdate();
    await this.updateComplete;
    const article = this.querySelector("article");
    if (article) this.observer.observe(article);
  }
  failed(err: unknown) {
    console.error(err);
    this.status = "failed";
    this.requestUpdate();
  }
  private deletions: Row[][] = [];
  save(parent?: Page) {
    // A later edit must never be overwritten by an older page snapshot.
    this.deletions.length = 0;
    this.persistPage(parent);
  }
  private persistPage(parent?: Page) {
    if (this.p.board) placeBlocks(this.p);
    const revision = ++this.revision;
    this.status = "saving";
    this.requestUpdate();
    persist(this.p, this.pages, parent).then(
      () => {
        if (this.revision !== revision) return;
        this.status = "saved";
        this.requestUpdate();
      },
      (err) => this.failed(err),
    );
  }
  async removePage(target: Page) {
    const index = this.pages.indexOf(target);
    if (index < 0) return;
    const parent = pageTree(this.pages).parent.get(target);
    const remaining = this.pages
      .filter((p) => p !== target)
      .map((p) => unlink(p, target.id));
    if (!remaining.length) remaining.push(page());
    await deletePage(
      target.id,
      remaining,
      remaining.filter((p) => !this.pages.includes(p)),
    );
    this.pages = remaining;
    this.navigate(
      remaining.find(
        (p) => p.id === (this.p === target ? parent?.id : this.p.id),
      ) ?? remaining[Math.min(index, remaining.length - 1)],
    );
  }
  navigate(next: Page) {
    this.deletions.length = 0;
    this.p = next;
    if (next.board) placeBlocks(next);
    this.querySelector(".board")?.scrollTo(0, 0);
    this.editing = undefined;
    this.menu = undefined;
    this.clearSelection();
    this.querySelector<PageTreeView>("ax-page-tree")?.reveal(
      next,
      pageTree(this.pages),
    );
    this.querySelector(".workspace")?.scrollTo(0, 0);
  }
  async createPage(link?: Block, board = false) {
    const parent = this.p;
    const child: Page = page(
      link && link.kind !== PAGE_LINK && !link.text.startsWith("/")
        ? link.text
        : "",
    );
    if (link) {
      link.kind = PAGE_LINK;
      link.text = child.id;
      link.done = false;
    }
    if (board) child.board = { grid: true };
    this.pages.push(child);
    this.navigate(child);
    this.save(link ? parent : undefined);
    await this.updateComplete;
    this.querySelector<HTMLInputElement>("input.title")?.focus();
  }
  async focusBlock(b: Block, position = b.text.length) {
    this.menu = undefined;
    this.editing = b;
    this.save();
    await this.updateComplete;
    const el = this.querySelector<HTMLTextAreaElement>("#b" + b.id);
    if (b.kind === PAGE_LINK)
      this.querySelector<HTMLButtonElement>("#link" + b.id)?.focus();
    if (b.kind === CANVAS)
      this.querySelector<HTMLElement>("#canvas" + b.id)?.focus();
    el?.focus();
    el?.setSelectionRange(position, position);
    el?.scrollIntoView({ block: "nearest" });
  }
  resize(r: Row, n: number) {
    r.cols = n;
    for (const b of r.items) b.col = Math.min(b.col, n - 1);
    this.menu = undefined;
    this.save();
  }
  removeBlock(b: Block) {
    this.deleteSelection(new Set([b.id]));
  }
  private deleteSelection(
    ids: Set<string>,
    column?: { row: Row; index: number },
  ) {
    this.deletions.push(structuredClone(this.p.rows));
    if (this.deletions.length > 30) this.deletions.shift();
    if (column) {
      changeColumn(this.p.rows, column, "delete");
    } else {
      for (const r of this.p.rows)
        r.items = r.items.filter((b) => !ids.has(b.id));
      this.p.rows = this.p.rows.filter((r) => r.items.length || r.cols > 1);
      if (!this.p.board && !this.p.rows.length) this.p.rows.push(row());
    }
    this.finishDeletion();
  }
  private finishDeletion() {
    this.menu = undefined;
    this.editing = undefined;
    this.clearSelection();
    this.querySelector("main")?.focus({ preventScroll: true });
    this.persistPage();
  }
  private selectionKey(e: KeyboardEvent) {
    if (e.key === "Escape") this.clearSelection();
    if (
      e.defaultPrevented ||
      e.isComposing ||
      e.altKey ||
      e.shiftKey ||
      e
        .composedPath()
        .some(
          (el) =>
            el instanceof HTMLElement &&
            (el.matches("input,textarea,select,dialog") ||
              el.isContentEditable),
        )
    )
      return;
    if (e.key === "Delete" && !e.ctrlKey && !e.metaKey) {
      const target = e.target as HTMLElement;
      if (this.p.board && target.matches(".card, .move-card, .resize-card, .handle")) {
        const block = target.closest(".card")?.querySelector<HTMLElement>(".block");
        if (!block?.dataset.id) return;
        e.preventDefault();
        this.deleteSelection(new Set([block.dataset.id]));
      } else if (this.column || this.selected.size) {
        e.preventDefault();
        this.deleteSelection(this.selected, this.column);
      }
    } else if (
      (e.ctrlKey || e.metaKey) &&
      e.key.toLowerCase() === "z" &&
      this.deletions.length
    ) {
      e.preventDefault();
      this.p.rows = this.deletions.pop()!;
      this.finishDeletion();
    }
  }
  move(b: Block, r: Row, col: number, before?: Block) {
    const group = this.selected.has(b.id)
      ? this.p.rows
          .flatMap((row) => row.items.toSorted((x, y) => x.col - y.col))
          .filter((x) => this.selected.has(x.id))
      : [b];
    this.column = undefined;
    this.drag = undefined;
    this.querySelector("main")?.focus({ preventScroll: true });
    if (before && group.includes(before)) return;
    for (const a of this.p.rows)
      a.items = a.items.filter((x) => !group.includes(x));
    for (const x of group) x.col = col;
    r.items.splice(
      before ? r.items.indexOf(before) : r.items.length,
      0,
      ...group,
    );
    this.p.rows = this.p.rows.filter((a) => a.items.length || a.cols > 1);
    this.menu = undefined;
    this.save();
  }
  add(r: Row, col: number, after?: Block) {
    const b = block(
      "",
      after && [2, 10, 11].includes(after.kind) ? after.kind : 0,
      col,
    );
    r.items.splice(after ? r.items.indexOf(after) + 1 : r.items.length, 0, b);
    this.focusBlock(b);
  }
  command(b: Block, i: number) {
    if (i === CANVAS && b.text && !b.text.startsWith("/")) {
      const r = this.p.rows.find((row) => row.items.includes(b))!;
      const drawing = block("", CANVAS, b.col);
      r.items.splice(r.items.indexOf(b) + 1, 0, drawing);
      void this.focusBlock(drawing);
      return;
    }
    if (i === PAGE_LINK) {
      void this.createPage(b);
      return;
    }
    if (b.kind === PAGE_LINK) b.text = "";
    if (i === CANVAS && b.frame)
      b.frame.height = Math.max(b.frame.height, 120 + Math.ceil(b.frame.width * 0.6 / 20) * 20);
    b.kind = i;
    if (b.text.startsWith("/")) b.text = "";
    this.focusBlock(b);
  }

  field(b: Block, r: Row) {
    return html`<textarea
      rows="1"
      spellcheck=${b.kind === 12 ? "false" : nothing}
      id="b${b.id}"
      placeholder=${b.kind === 3 ? msg("Write LaTeX") : nothing}
      .value=${b.text}
      @input=${(e: InputEvent) => onInput(this, b, e)}
      @keydown=${(e: KeyboardEvent) => onKey(this, b, r, e)}
    ></textarea>`;
  }
  updated() {
    this.querySelectorAll("textarea").forEach((t) => {
      t.style.height = "auto";
      t.style.height = t.scrollHeight + "px";
    });
  }
  observer = new ResizeObserver(() => this.updated());
  firstUpdated() {
    this.addEventListener(
      "click",
      (e) => {
        const t = e.target as HTMLElement;
        if (
          t.closest(".block") &&
          !t.closest("section") &&
          (e.ctrlKey || e.metaKey || (e.shiftKey && t.closest(".handle")))
        ) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true,
    );
    void this.initializeNotes();
  }

  selected = new Set<string>();
  anchor?: string;
  start?: { x: number; y: number; id: number };

  column?: { row: Row; index: number };
  emptyButton?: HTMLButtonElement;
  chooseColumn(r: Row, index: number) {
    this.clearSelection();
    this.column = { row: r, index };
    this.selected = new Set(
      r.items.filter((b) => b.col === index).map((b) => b.id),
    );
    this.menu = undefined;
    this.querySelector("main")?.focus({ preventScroll: true });
  }
  columnAction(action: ColumnAction) {
    if (!this.column) return;
    if (action === "delete")
      return this.deleteSelection(this.selected, this.column);
    if (!changeColumn(this.p.rows, this.column, action)) this.clearSelection();
    this.save();
  }
  clearSelection() {
    this.column = undefined;
    this.selected.clear();
    this.anchor = undefined;
    this.requestUpdate();
  }
  selectStart(e: PointerEvent) {
    if (e.button !== 0 || e.pointerType !== "mouse") return;
    const target = e.target as HTMLElement;
    if (target.closest(".column-tools,.board")) return;
    this.emptyButton = target.closest<HTMLButtonElement>(".empty") ?? undefined;
    const id = target.closest<HTMLElement>(".block")?.dataset.id;
    if (
      id &&
      !target.closest("section") &&
      (e.ctrlKey || e.metaKey || (e.shiftKey && target.closest(".handle")))
    ) {
      e.preventDefault();
      this.querySelector("main")?.focus({ preventScroll: true });
      this.column = undefined;
      const ids = Array.from(
        this.querySelectorAll<HTMLElement>(".block"),
        (el) => el.dataset.id!,
      );
      const a = ids.indexOf(this.anchor || ""),
        b = ids.indexOf(id);
      if (e.shiftKey && a >= 0)
        this.selected = new Set(ids.slice(Math.min(a, b), Math.max(a, b) + 1));
      else {
        if (this.selected.has(id)) this.selected.delete(id);
        else this.selected.add(id);
        this.anchor = id;
      }
      this.menu = undefined;
      this.requestUpdate();
      return;
    }
    if (target.closest(".handle") && id && this.selected.has(id)) return;
    this.clearSelection();
    if (
      !target.closest(".workspace") ||
      target.closest(
        "header,select,ax-canvas,ax-page-emoji,ax-format-menu,button:not(.empty),ax-markdown,hr,textarea,input,.math,section",
      )
    )
      return;
    e.preventDefault();
    this.start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    const main = e.currentTarget as HTMLElement;
    main.focus({ preventScroll: true });
    main.setPointerCapture(e.pointerId);
  }
  selectMove(e: PointerEvent) {
    const start = this.start;
    if (!start || e.pointerId !== start.id) return;
    if (Math.hypot(start.x - e.clientX, start.y - e.clientY) < 4) return;
    this.emptyButton = undefined;
    const hit = selectRectangle(this, this.p.rows, start, e);
    this.selected = hit.selected;
    this.column = hit.column;
    this.anchor = this.selected.values().next().value;
    this.requestUpdate();
  }
  private colorPicker(b: Block) {
    const colors = Object.keys(highlights) as (keyof typeof highlights)[];
    const paint = (color?: Block["highlight"]) => {
      if (color) b.highlight = color;
      else delete b.highlight;
      this.menu = undefined;
      this.save();
    };
    return html`<div class="block-colors" role="group" aria-label=${msg("Block color")}>
      <div>${msg("Block color")}</div>
      <button title=${msg("Remove color")} @click=${() => paint()}>
        ${icon(Ban, 15)}
      </button>
      ${colors.map((color) => html`
        <button
          title=${msg(color)}
          style="background-color:${highlights[color]}"
          aria-pressed=${b.highlight === color}
          @click=${() => paint(color)}
        >${b.highlight === color ? icon(Check, 15) : nothing}</button>
      `)}
    </div>`;
  }
  item(b: Block, r: Row) {
    const all = this.p.rows.flatMap((a) =>
      a.items.toSorted((x, y) => x.col - y.col),
    );
    const index = all.indexOf(b);
    const color = !this.p.board && b.highlight && Object.hasOwn(highlights, b.highlight)
      ? highlights[b.highlight]
      : undefined;
    const child =
      b.kind === PAGE_LINK
        ? this.pages.find((p) => p.id === b.text)
        : undefined;
    const shift = (d: number) => {
      const target = all[index + d],
        a = this.p.rows.find((x) => x.items.includes(target))!;
      const list = a.items.filter((x) => x.col === target.col);
      this.move(
        b,
        a,
        target.col,
        d < 0 ? target : list[list.indexOf(target) + 1],
      );
    };
    return html`<div
      data-id=${b.id}
      ?data-colored=${!!color}
      style=${color ? `--block-color:${color}` : nothing}
      class="block ${this.selected.has(b.id) ? "selected" : ""} k${b.kind} ${b.done && b.kind === 2 ? "done" : ""}"
      @dragover=${(e: DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        (e.currentTarget as HTMLElement).classList.add("over");
      }}
      @dragleave=${(e: Event) => (e.currentTarget as HTMLElement).classList.remove("over")}
      @drop=${(e: DragEvent) => {
        e.stopPropagation();
        e.preventDefault();
        (e.currentTarget as HTMLElement).classList.remove("over");
        if (this.drag) this.move(this.drag, r, b.col, b);
      }}
    >
      <button
        class="handle"
        title=${msg("Move or edit block")}
        draggable=${this.p.board ? "false" : "true"}
        @dragstart=${(e: DragEvent) => {
          this.drag = b;
          e.dataTransfer?.setData("text/plain", b.id);
        }}
        @dragend=${() => (this.drag = undefined)}
        @click=${(e: MouseEvent) => {
          if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
            this.clearSelection();
            this.menu = this.menuFromHandle && this.menu === b.id ? undefined : b.id;
            this.menuFromHandle = true;
          }
        }}
      >
        ${icon(GripVertical)}
      </button>
      ${
        b.kind === 2
          ? html`<input
              type="checkbox"
              .checked=${b.done}
              @change=${() => {
                b.done = !b.done;
                this.save();
              }}
            />`
          : ""
      }
      ${
        b.kind === CANVAS
          ? html`<ax-canvas
              id="canvas${b.id}"
              tabindex="0"
              .strokes=${b.strokes}
              @drawing-change=${(e: CustomEvent<CanvasAction[]>) => {
                b.strokes = e.detail;
                this.save();
              }}
              @continue=${() => this.add(r, b.col, b)}
            ></ax-canvas>`
          : b.kind === PAGE_LINK
            ? html`<button
                id="link${b.id}"
                class="page-link"
                @keydown=${(e: KeyboardEvent) => {
                  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                  e.preventDefault();
                  const next = all[index + (e.key === "ArrowUp" ? -1 : 1)];
                  if (next) this.focusBlock(next);
                }}
                @click=${() => (child ? this.navigate(child) : this.command(b, 0))}
              >
                ${child?.emoji || icon(FileText, 19)}<span
                  >${child ? child.title || msg("Untitled") : msg("Deleted page")}</span
                >
              </button>`
            : b.kind === 3
              ? html`<div
                  class="math"
                  @click=${() => this.editing !== b && this.focusBlock(b)}
                >
                  ${renderFormula(b.text)}${this.editing === b ? this.field(b, r) : ""}
                </div>`
              : html`<div class="content">
                  ${b.kind === 12 ? codeToolbar(b.codeLanguage ?? "", (id) => {
                    b.codeLanguage = id;
                    this.save();
                  }) : nothing}
                  ${this.field(b, r)}
                  ${b.kind === 12 ? codePreview(b.text, b.codeLanguage ?? "") : nothing}
                  ${
                    b.kind === 13
                      ? html`<hr @click=${() => this.focusBlock(b)} />`
                      : b.kind !== 12 && /[$*_~\x60\[<>|\n#\\!]/.test(b.text)
                        ? html`<ax-markdown
                            .source=${b.text}
                            .inline=${b.kind !== 0}
                            @click=${(e: MouseEvent) => {
                              e.preventDefault();
                              this.focusBlock(b);
                            }}
                          ></ax-markdown>`
                        : ""
                  }
                </div>`
      }
      ${
        this.menu === b.id
          ? html`<section @mousedown=${(e: Event) => e.preventDefault()}>
              ${this.p.board || !this.menuFromHandle ? nothing : this.colorPicker(b)}
              ${
                b.kind === CANVAS
                  ? nothing
                  : html`<ax-format-menu
                      .query=${b.text}
                      @template=${(e: CustomEvent<PluginCommand>) => applyTemplate(this, b, e.detail)}
                      @format=${(e: CustomEvent<number>) => this.command(b, e.detail)}
                    ></ax-format-menu>`
              }
              ${this.p.board ? nothing : html`<button
                @click=${() => {
                  const a = row(2);
                  this.p.rows.splice(this.p.rows.indexOf(r) + 1, 0, a);
                  if (b.text.startsWith("/")) this.removeBlock(b);
                  this.focusBlock(a.items[0]);
                }}
              >
                ${icon(Columns2)}${msg("New two-column row")}
              </button>
              <button ?disabled=${!index} @click=${() => shift(-1)}>
                ${icon(ArrowUp)}${msg("Move up")}
              </button>
              <button
                ?disabled=${index === all.length - 1}
                @click=${() => shift(1)}
              >
                ${icon(ArrowDown)}${msg("Move down")}
              </button>`}
              <button @click=${() => this.removeBlock(b)}>
                ${icon(Trash2)}${msg("Delete")}
              </button>
            </section>`
          : ""
      }
    </div>`;
  }
  toggle(id: string) {
    this.menu = this.menu === id ? undefined : id;
    this.requestUpdate();
  }
  render() {
    if (!this.p) return html`<p role="status">${this.statusText}</p>`;

    const tree = pageTree(this.pages);
    const parent = tree.parent.get(this.p);
    return html`<main
      tabindex="-1"
      @pointerdown=${this.selectStart}
      @pointermove=${this.selectMove}
      @pointerup=${(e: PointerEvent) => {
        if (this.start?.id === e.pointerId && this.emptyButton) {
          const btn = this.emptyButton;
          this.emptyButton = undefined;
          btn.click();
        }
      }}
      @lostpointercapture=${(e: PointerEvent) => {
        if (this.start?.id === e.pointerId) {
          this.start = undefined;
          this.querySelector<HTMLElement>(".marquee")!.style.display = "none";
        }
      }}
      @keydown=${this.selectionKey}
      @click=${(e: MouseEvent) => {
        const t = e.target as HTMLElement;
        if (!t.closest("section,button,ax-column-tools")) this.menu = undefined;
        if (!t.closest(".math,section,button,ax-column-tools"))
          this.editing = undefined;
        this.requestUpdate();
      }}
    >
      ${
        this.side
          ? html`<aside>
              <button
                class="sidebar-search"
                aria-haspopup="dialog"
                @click=${() => this.querySelector<NoteSearch>("ax-note-search")?.open()}
              >
                ${icon(Search, 16)}<span>${msg("Search notes")}</span>
                <kbd aria-hidden="true">Ctrl P</kbd>
              </button>
              <small>${msg("PAGES")}</small>
              <ax-page-tree
                .tree=${tree}
                .active=${this.p}
                @navigate=${(e: CustomEvent<Page>) => this.navigate(e.detail)}
                @page-menu=${(e: CustomEvent<{ event: MouseEvent; page: Page }>) => this.querySelector<PageMenu>("ax-page-menu")!.open(e.detail.event, () => this.removePage(e.detail.page))}
              ></ax-page-tree>
              <button @click=${() => this.createPage()}>
                ${icon(Plus)}${msg("New page")}
              </button>
              <button @click=${() => this.createPage(undefined, true)}>
                ${icon(LayoutDashboard)}${msg("New board")}
              </button>
              <ax-page-menu></ax-page-menu>
            </aside>`
          : ""
      }
      <div class="workspace">
        <header>
          <button
            title=${msg("Sidebar")}
            @click=${() => {
              this.side = !this.side;
              this.requestUpdate();
            }}
          >
            ${icon(PanelLeft)}</button
          >${parent ? html`<button class="parent" title=${msg("Go to parent page")} @click=${() => this.navigate(parent)}>${parent.emoji}<span>${parent.title || msg("Untitled")}</span></button>` : msg("Pages")}
          ${icon(ChevronRight, 14)}${this.p.emoji}<span
            >${this.p.title || msg("Untitled")}</span
          ><label
            >${icon(CloudCheck)}${this.statusText}${this.status === "failed" ? html`<button @click=${() => this.save()}>${msg("Retry")}</button>` : ""}</label
          >
          ${this.p.board ? html`
            <button title=${msg("Double-click to add a block")} @click=${() => addCard(this)}>${icon(Plus)}${msg("Add block")}</button>
            <button aria-pressed=${this.p.board.grid} class=${this.p.board.grid ? "active" : ""}
              @click=${() => { this.p.board!.grid = !this.p.board!.grid; this.save(); }}>
              ${icon(Grid2X2)}${msg("Snap to grid")}
            </button>` : html`<button
            title=${msg("Full width")}
            aria-label=${msg("Full width")}
            aria-pressed=${!!this.p.fullWidth}
            class=${this.p.fullWidth ? "active" : ""}
            @click=${() => {
              this.p.fullWidth = !this.p.fullWidth;
              this.save();
            }}
          >
            ${icon(StretchHorizontal)}
          </button>`}
          <ax-symbols></ax-symbols>
          <ax-settings
            @plugins-changed=${()=>this.requestUpdate()}
            @notes-synced=${(e: CustomEvent<Page[]>) => {
              this.pages = e.detail;
              this.p =
                this.pages.find((p) => p.id === this.p.id) ?? this.pages[0];
              if (this.p.board) placeBlocks(this.p);
              this.editing = undefined;
              this.menu = undefined;
              this.clearSelection();
            }}
            .sidebar=${this.side}
            .storage=${storage.name}
            @sidebar-change=${(event: CustomEvent<boolean>) => {
              this.side = event.detail;
              this.requestUpdate();
            }}
          ></ax-settings>
        </header>
        <article class=${this.p.board ? "board-page" : this.p.fullWidth ? "full-width" : ""}>
          <ax-page-emoji
            .emoji=${this.p.emoji || ""}
            @emoji-change=${(e: CustomEvent<string>) => {
              this.p.emoji = e.detail;
              this.save();
            }}
          ></ax-page-emoji>
          <input
            class="title"
            @keydown=${(e: KeyboardEvent) => {
              if (e.key === "Enter" && !e.isComposing) {
                e.preventDefault();
                const first = this.p.rows[0]?.items[0];
                if (first) this.focusBlock(first);
              }
            }}
            placeholder=${msg("Untitled")}
            .value=${this.p.title}
            @input=${(e: Event) => {
              this.p.title = (e.target as HTMLInputElement).value;
              this.save();
            }}
          />
          ${this.p.board ? renderBoard(this) : html`${repeat(
            this.p.rows,
            (r) => r.id,
            (r) =>
              html`<div
                class="row"
                style="grid-template-columns:repeat(${r.cols},minmax(0,1fr))"
              >
                <button
                  class="layout"
                  title=${msg("Columns")}
                  @click=${() => this.toggle(r.id)}
                >
                  ${icon(Columns2)}
                </button>
                ${this.menu === r.id ? html`<section class="layouts">${[1, 2, 3, 4].map((n) => html`<button @click=${() => this.resize(r, n)}>${n === 1 ? msg("1 column") : msg("{count} columns", { count: n })} ${r.cols === n ? icon(Check) : ""}</button>`)}</section>` : ""}
                ${Array.from(
                  { length: r.cols },
                  (_, i) =>
                    html`<div
                      data-row=${r.id}
                      data-index=${i}
                      class="col ${this.column?.row === r && this.column.index === i ? "chosen" : ""}"
                      @dragover=${(e: Event) => e.preventDefault()}
                      @drop=${(e: Event) => {
                        e.preventDefault();
                        if (this.drag) this.move(this.drag, r, i);
                      }}
                    >
                      ${r.cols > 1 ? html`<button class="pick" title=${msg("Select column")} @click=${() => this.chooseColumn(r, i)}>${icon(Columns2, 13)}</button>` : ""}
                      ${repeat(
                        r.items.filter((b) => b.col === i),
                        (b) => b.id,
                        (b) => this.item(b, r),
                      )}
                      <button
                        class="add ${r.items.some((b) => b.col === i) ? "" : "empty"}"
                        title=${msg("Add block")}
                        @click=${() => this.add(r, i)}
                      >
                        ${icon(Plus, 15)}
                      </button>
                    </div>`,
                )}
              </div>`,
          )}
          <button
            class="new"
            @click=${() => {
              const a = row();
              this.p.rows.push(a);
              this.focusBlock(a.items[0]);
            }}
          >
            ${icon(Plus)}${msg("New row")}
          </button>`}
        </article>
      </div>
      ${
        this.column
          ? html`<ax-column-tools
              class="column-tools"
              .index=${this.column.index}
              @action=${(e: CustomEvent<ColumnAction>) => this.columnAction(e.detail)}
            ></ax-column-tools>`
          : ""
      }
      <div class="marquee"></div>
    </main>
    <ax-note-search
      .pages=${this.pages}
      @navigate=${(e: CustomEvent<Page>) => this.navigate(e.detail)}
    ></ax-note-search>
    ${editorPlugins(this.p, (text) => {
      this.p.rows.push(row(1, block(text)));
      this.save();
    })}`;
  }
}
customElements.define("ax-notes", Notes);
