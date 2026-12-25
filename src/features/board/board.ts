import { html } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { styleMap } from "lit/directives/style-map.js";
import { GripHorizontal, Scaling } from "lucide";
import { icon } from "../../components/icon";
import { msg } from "../../i18n";
import { CANVAS, row, type Frame, type Block, type Page } from "../notes/model";
import type { Notes } from "../editor/editor";
import "./board.css";

const step = 20;
const snap = (n: number, grid: boolean) =>
  Math.max(0, grid ? Math.round(n / step) * step : Math.round(n));

export function placeBlocks(page: Page) {
  const blocks = page.rows.flatMap((r) => r.items);
  const frames = blocks.flatMap((b) => (b.frame ? [b.frame] : []));
  for (const b of blocks) {
    if (b.frame) continue;
    const frame = {
      x: 20,
      y: 20,
      width: 320,
      height: b.kind === CANVAS ? 320 : 180,
    };
    for (;;) {
      const hit = frames.find(
        (f) =>
          f.x < frame.x + frame.width &&
          f.x + f.width > frame.x &&
          f.y < frame.y + frame.height &&
          f.y + f.height > frame.y,
      );
      if (!hit) break;
      frame.y = Math.ceil((hit.y + hit.height + step) / step) * step;
    }
    b.frame = frame;
    frames.push(frame);
  }
}

export function addCard(editor: Notes, event?: MouseEvent) {
  const r = row();
  if (event) {
    if (event.target !== event.currentTarget) return;
    const grid = editor.p.board!.grid;
    r.items[0].frame = {
      x: snap(event.offsetX, grid),
      y: snap(event.offsetY, grid),
      width: 320,
      height: 180,
    };
  }
  editor.p.rows.push(r);
  void editor.focusBlock(r.items[0]);
}

function position(f: Frame) {
  return {
    left: f.x + "px",
    top: f.y + "px",
    width: f.width + "px",
    height: f.height + "px",
  };
}

function gesture(editor: Notes, b: Block, e: PointerEvent, resize: boolean) {
  if (e.button !== 0 || !e.isPrimary) return;
  e.stopPropagation();
  const handle = e.currentTarget as HTMLElement;
  const card = handle.closest<HTMLElement>(".card")!;
  const board = card.closest<HTMLElement>(".board")!;
  const grid = editor.p.board!.grid;
  const start = b.frame!;
  const x = e.clientX + board.scrollLeft,
    y = e.clientY + board.scrollTop;
  let next = start;
  handle.setPointerCapture(e.pointerId);
  handle.focus({ preventScroll: true });
  const controller = new AbortController();
  const options = { signal: controller.signal };
  handle.addEventListener(
    "pointermove",
    (move) => {
      if (move.pointerId !== e.pointerId) return;
      const dx = move.clientX + board.scrollLeft - x,
        dy = move.clientY + board.scrollTop - y;
      next = resize
        ? {
            ...start,
            width: Math.max(180, snap(start.width + dx, grid)),
            height: Math.max(100, snap(start.height + dy, grid)),
          }
        : {
            ...start,
            x: snap(start.x + dx, grid),
            y: snap(start.y + dy, grid),
          };
      Object.assign(card.style, position(next));
    },
    options,
  );
  const finish = (end: PointerEvent) => {
    if (end.pointerId !== e.pointerId) return;
    controller.abort();
    if (end.type === "pointerup" && next !== start) {
      b.frame = next;
      editor.save();
    } else Object.assign(card.style, position(start));
  };
  handle.addEventListener("pointerup", finish, options);
  handle.addEventListener("lostpointercapture", finish, options);
  handle.addEventListener("pointercancel", finish, options);
}

export function renderBoard(editor: Notes) {
  const page = editor.p;
  const cards = page.rows.flatMap((r) => r.items.map((b) => ({ r, b })));
  let width = 0,
    height = 0;
  for (const { b } of cards) {
    const f = b.frame!;
    width = Math.max(width, f.x + f.width + 320);
    height = Math.max(height, f.y + f.height + 200);
  }
  return html`<div class="board">
    <div
      class="board-space ${page.board!.grid ? "grid" : ""}"
      style=${styleMap({ width: width + "px", height: height + "px", "--step": step + "px" })}
      @dblclick=${(e: MouseEvent) => addCard(editor, e)}
    >
      ${repeat(
        cards,
        ({ b }) => b.id,
        ({ r, b }) =>
          html` <div class="card" tabindex="0" style=${styleMap(position(b.frame!))}>
            <button
              class="move-card"
              title=${msg("Move block")}
              @pointerdown=${(e: PointerEvent) => gesture(editor, b, e, false)}
            >
              ${icon(GripHorizontal)}
            </button>
            ${editor.item(b, r)}
            <button
              class="resize-card"
              title=${msg("Resize block")}
              @pointerdown=${(e: PointerEvent) => gesture(editor, b, e, true)}
            >
              ${icon(Scaling, 14)}
            </button>
          </div>`,
      )}
    </div>
  </div>`;
}
