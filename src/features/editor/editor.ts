import { openNotes, persist, storage, guardClose } from "../../os/notes";
import { selectRectangle } from "./selection";
import { LitElement, html } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import katex from "katex";
import "katex/dist/katex.min.css";
import { icon } from "../../components/icon";
import {
  block,
  row,
  page,
  type Page,
  type Block,
  type Row,
} from "../notes/model";
import { onInput, onKey } from "./input";
import { changeColumn, type ColumnAction } from "../columns/actions";
import {
  Layers,
  PanelLeft,
  Plus,
  FileText,
  GripVertical,
  Trash2,
  Columns2,
  ChevronRight,
  CloudCheck,
  Check,
  Orbit,
  ArrowUp,
  ArrowDown,
} from "lucide";
export class Notes extends LitElement {
  protected createRenderRoot() {
    return this;
  }
  pages: Page[] = [];
  p!: Page;
  side = true;
  menu?: string;
  drag?: Block;
  editing?: Block;
  status = "Cargando notas…";
  revision = 0;
  async initializeNotes() {
    try {
      this.pages = await openNotes();
      await guardClose((err) => this.failed(err));
      this.p = this.pages[0];
      this.status = "Guardado en " + storage.name;
    } catch (err) {
      this.status = "No se pudieron abrir las notas. " + String(err);
    }
    this.requestUpdate();
    await this.updateComplete;
    const article = this.querySelector("article");
    if (article) this.observer.observe(article);
  }
  failed(err: unknown) {
    console.error(err);
    this.status = "Error al guardar";
    this.requestUpdate();
  }
  save() {
    const revision = ++this.revision;
    this.status = "Guardando…";
    this.requestUpdate();
    persist(this.p, this.pages).then(
      () => {
        if (this.revision !== revision) return;
        this.status = "Guardado en " + storage.name;
        this.requestUpdate();
      },
      (err) => this.failed(err),
    );
  }
  async focusBlock(b: Block, position = b.text.length) {
    this.menu = undefined;
    this.editing = b;
    this.save();
    await this.updateComplete;
    const el = this.querySelector<HTMLTextAreaElement>("#b" + b.id);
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
    const rows = this.p.rows;
    for (const r of rows) r.items = r.items.filter((x) => x !== b);
    this.p.rows = rows.filter((r) => r.items.length || r.cols > 1);
    if (!this.p.rows.length) this.p.rows.push(row());
    this.menu = undefined;
    this.save();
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
    b.kind = i;
    if (b.text.startsWith("/")) b.text = "";
    this.focusBlock(b);
  }

  field(b: Block, r: Row) {
    return html`<textarea
      rows="1"
      id="b${b.id}"
      placeholder="${b.kind === 3 ? "Escribí LaTeX" : "Escribí o usá / para comandos"}"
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
    if (target.closest(".column-tools")) return;
    this.emptyButton = target.closest<HTMLButtonElement>(".empty") ?? undefined;
    const id = target.closest<HTMLElement>(".block")?.dataset.id;
    if (
      id &&
      !target.closest("section") &&
      (e.ctrlKey || e.metaKey || (e.shiftKey && target.closest(".handle")))
    ) {
      e.preventDefault();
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
        "header,ax-format-menu,button:not(.empty),ax-markdown,hr,textarea,input,.math,section",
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
  item(b: Block, r: Row) {
    const all = this.p.rows.flatMap((a) =>
      a.items.toSorted((x, y) => x.col - y.col),
    );
    const index = all.indexOf(b);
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
        title="Mover o editar bloque"
        draggable="true"
        @dragstart=${(e: DragEvent) => {
          this.drag = b;
          e.dataTransfer?.setData("text/plain", b.id);
        }}
        @dragend=${() => (this.drag = undefined)}
        @click=${(e: MouseEvent) => {
          if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
            this.clearSelection();
            this.toggle(b.id);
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
        b.kind === 3
          ? html`<div
              class="math"
              @click=${() => this.editing !== b && this.focusBlock(b)}
            >
              ${unsafeHTML(katex.renderToString(b.text || "…", { displayMode: true, throwOnError: false }))}${this.editing === b ? this.field(b, r) : ""}
            </div>`
          : html`<div class="content">
              ${this.field(b, r)}${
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
              <ax-format-menu
                .query=${b.text}
                @format=${(e: CustomEvent<number>) => this.command(b, e.detail)}
              ></ax-format-menu>
              <button
                @click=${() => {
                  const a = row(2);
                  this.p.rows.splice(this.p.rows.indexOf(r) + 1, 0, a);
                  if (b.text.startsWith("/")) this.removeBlock(b);
                  this.focusBlock(a.items[0]);
                }}
              >
                ${icon(Columns2)}Nueva fila doble
              </button>
              <button ?disabled=${!index} @click=${() => shift(-1)}>
                ${icon(ArrowUp)}Subir
              </button>
              <button
                ?disabled=${index === all.length - 1}
                @click=${() => shift(1)}
              >
                ${icon(ArrowDown)}Bajar
              </button>
              <button @click=${() => this.removeBlock(b)}>
                ${icon(Trash2)}Eliminar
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
    if (!this.p) return html`<p role="status">${this.status}</p>`;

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
      @keydown=${(e: KeyboardEvent) => {
        if (
          e.key === "Delete" &&
          this.column &&
          !(e.target as Element).closest("textarea,input")
        )
          this.columnAction("delete");
        if (e.key === "Escape") this.clearSelection();
      }}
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
              <strong>${icon(Layers, 23)} Ax Notes</strong>
              <small>PÁGINAS</small>
              ${this.pages.map(
                (p) =>
                  html`<button
                    class="${p === this.p ? "active" : ""}"
                    @click=${() => {
                      this.p = p;
                      this.menu = undefined;
                      this.requestUpdate();
                    }}
                  >
                    ${icon(FileText)}<span>${p.title || "Sin título"}</span>
                  </button>`,
              )}
              <button
                @click=${async () => {
                  this.pages.push((this.p = page()));
                  this.save();
                  await this.updateComplete;
                  this.querySelector<HTMLInputElement>("input.title")?.focus();
                }}
              >
                ${icon(Plus)}Nueva página
              </button>
            </aside>`
          : ""
      }
      <div class="workspace">
        <header>
          <button
            title="Panel lateral"
            @click=${() => {
              this.side = !this.side;
              this.requestUpdate();
            }}
          >
            ${icon(PanelLeft)}</button
          >Páginas ${icon(ChevronRight, 14)}<span
            >${this.p.title || "Sin título"}</span
          ><label
            >${icon(CloudCheck)}${this.status}${this.status === "Error al guardar" ? html`<button @click=${() => this.save()}>Reintentar</button>` : ""}</label
          >
        </header>
        <article>
          <div class="badge">${icon(Orbit, 33)}</div>
          <input
            class="title"
            placeholder="Sin título"
            .value=${this.p.title}
            @input=${(e: Event) => {
              this.p.title = (e.target as HTMLInputElement).value;
              this.save();
            }}
          />
          ${repeat(
            this.p.rows,
            (r) => r.id,
            (r) =>
              html`<div
                class="row"
                style="grid-template-columns:repeat(${r.cols},minmax(0,1fr))"
              >
                <button
                  class="layout"
                  title="Columnas"
                  @click=${() => this.toggle(r.id)}
                >
                  ${icon(Columns2)}
                </button>
                ${this.menu === r.id ? html`<section class="layouts">${[1, 2, 3, 4].map((n) => html`<button @click=${() => this.resize(r, n)}>${n} columna${n === 1 ? "" : "s"} ${r.cols === n ? icon(Check) : ""}</button>`)}</section>` : ""}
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
                      ${r.cols > 1 ? html`<button class="pick" title="Seleccionar columna" @click=${() => this.chooseColumn(r, i)}>${icon(Columns2, 13)}</button>` : ""}
                      ${repeat(
                        r.items.filter((b) => b.col === i),
                        (b) => b.id,
                        (b) => this.item(b, r),
                      )}
                      <button
                        class="add ${r.items.some((b) => b.col === i) ? "" : "empty"}"
                        title="Agregar bloque"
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
            ${icon(Plus)}Nueva fila
          </button>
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
    </main>`;
  }
}
customElements.define("ax-notes", Notes);
