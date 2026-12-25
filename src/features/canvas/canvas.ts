import { css, html } from "lit";
import { Move, PenTool, Eraser, Undo2, Redo2, CornerDownLeft } from "lucide";
import { icon } from "../../components/icon";
import { LocalizedElement, msg } from "../../i18n";
import { imagesFor, readImage, copyImage } from "./images";
import type { CanvasAction, CanvasImage, Point, Stroke } from "../notes/model";

class DrawingCanvas extends LocalizedElement {
  static properties = { strokes: { attribute: false } };
  declare strokes?: CanvasAction[];
  private redo: CanvasAction[] = [];
  private active?: { id: number; stroke: Stroke; size: number };
  private moving = false;
  private selected?: string;
  private drag?: {
    pointer: number;
    image: CanvasImage;
    dx: number;
    dy: number;
    x: number;
    y: number;
  };
  private error?: "Could not paste image" | "Could not copy image";
  constructor() {
    super();
    this.addEventListener("keydown", this.key);
    // Clipboard events can target the document body for non-editable elements.
    this.addEventListener("focusin", () => {
      document.addEventListener("paste", this.paste);
      document.addEventListener("copy", this.copy);
    });
    this.addEventListener("focusout", this.releaseClipboard);
  }
  private releaseClipboard = () => {
    document.removeEventListener("paste", this.paste);
    document.removeEventListener("copy", this.copy);
  };
  disconnectedCallback() {
    this.releaseClipboard();
    super.disconnectedCallback();
  }
  private key = (e: KeyboardEvent) => {
    if (e.isComposing || e.altKey || !(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key !== "z" && key !== "y") return;
    e.preventDefault();
    e.stopPropagation();
    this.history(key === "y" || e.shiftKey);
  };
  private paste = async (e: ClipboardEvent) => {
    const file = Array.from(e.clipboardData?.files ?? []).find((file) =>
      file.type.startsWith("image/"),
    );
    if (!file || this.active || this.drag) return;
    e.preventDefault();
    try {
      const image = await readImage(file);
      if (!this.isConnected || this.active || this.drag) return;
      this.error = undefined;
      this.moving = true;
      this.selected = image.id;
      this.recordAction({ image });
    } catch {
      this.error = "Could not paste image";
      this.requestUpdate();
    }
  };
  private copy = async (e: ClipboardEvent) => {
    if (!this.moving) return;
    const image = imagesFor(this.strokes ?? []).find(
      (img) => img.id === this.selected,
    );
    if (!image) return;
    e.preventDefault();
    try {
      await copyImage(image);
      this.error = undefined;
    } catch {
      this.error = "Could not copy image";
    }
    this.requestUpdate();
  };
  private locationOf(e: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * 1000) / rect.width,
      y: ((e.clientY - rect.top) * 600) / rect.height,
    };
  }
  private startMove(e: PointerEvent) {
    const { x, y } = this.locationOf(e);
    const image = imagesFor(this.strokes ?? []).findLast(
      (img) =>
        x >= img.x &&
        x <= img.x + img.width &&
        y >= img.y &&
        y <= img.y + img.height,
    );
    this.selected = image?.id;
    if (image) {
      this.canvas.setPointerCapture(e.pointerId);
      this.drag = {
        pointer: e.pointerId,
        image,
        dx: x - image.x,
        dy: y - image.y,
        x: image.x,
        y: image.y,
      };
    }
    this.requestUpdate();
  }
  private recordAction(action: CanvasAction) {
    this.redo = [];
    const actions = [...(this.strokes ?? []), action];
    this.painted = actions;
    this.commit(actions);
  }
  private ink = "#315aca";
  private erase = false;
  private size = 4;
  private get canvas() {
    return this.shadowRoot!.querySelector("canvas")!;
  }
  static styles = css`
    :host {
      display: block;
      flex: 1;
      min-width: 0;
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow: hidden;
      margin: 6px 0;
    }
    .paper {
      position: relative;
    }
    img {
      position: absolute;
      pointer-events: none;
      user-select: none;
    }
    img.selected {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    .paper canvas {
      position: relative;
    }
    .moving canvas {
      cursor: move;
    }
    .toolbar {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 5px;
      padding: 6px;
      border-bottom: 1px solid var(--border);
    }
    button,
    input {
      cursor: pointer;
      accent-color: var(--accent);
    }
    button {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      border: 0;
      background: none;
      color: var(--muted);
      border-radius: 7px;
    }
    button[aria-pressed="true"],
    button:hover {
      background: var(--highlight);
      color: var(--accent);
    }
    button:disabled {
      opacity: 0.35;
      cursor: default;
    }
    button:last-child {
      margin-left: auto;
    }
    input[type="color"] {
      width: 30px;
      height: 28px;
      border: none;
      background: none;
    }
    input[type="range"] {
      width: 80px;
    }
    canvas {
      display: block;
      width: 100%;
      height: auto;
      background: radial-gradient(var(--border) 1px, transparent 1px) 0 0/20px
        20px;
      touch-action: none;
      cursor: crosshair;
    }
  `;
  private painted?: CanvasAction[];
  protected firstUpdated() {
    this.canvas.getContext("2d")!.setTransform(2, 0, 0, 2, 0, 0);
  }
  protected updated() {
    if (this.painted !== this.strokes) this.repaint();
  }
  // Diameters are stored in logical canvas units, including pressure.
  private segment(ink: string, from: Point, to: Point) {
    const ctx = this.canvas.getContext("2d")!;
    ctx.globalCompositeOperation = ink ? "source-over" : "destination-out";
    ctx.strokeStyle = ink || "#000";
    ctx.lineCap = "round";
    ctx.lineWidth = (from[2] + to[2]) / 2;
    ctx.beginPath();
    if (from === to) {
      ctx.fillStyle = ctx.strokeStyle;
      ctx.arc(to[0], to[1], to[2] / 2, 0, 2 * Math.PI);
      ctx.fill();
      return;
    }
    ctx.moveTo(from[0], from[1]);
    ctx.lineTo(to[0], to[1]);
    ctx.stroke();
  }
  private repaint() {
    const ctx = this.canvas.getContext("2d")!;
    this.painted = this.strokes;
    ctx.clearRect(0, 0, 1000, 600);
    for (const action of this.strokes ?? []) {
      if (!("points" in action)) continue;
      const { ink, points } = action;
      points.forEach((p, i) => this.segment(ink, points[i - 1] ?? p, p));
    }
  }
  private start(e: PointerEvent) {
    if (
      this.active ||
      this.drag ||
      (!this.moving && e.pointerType === "touch") ||
      (e.button !== 0 && e.button !== 5)
    )
      return;
    e.preventDefault();
    this.focus({ preventScroll: true });
    if (this.moving) return this.startMove(e);
    this.canvas.setPointerCapture(e.pointerId);
    const erase = this.erase || e.button === 5;
    this.active = {
      id: e.pointerId,
      stroke: { ink: erase ? "" : this.ink, points: [] },
      size: erase ? Math.max(24, this.size * 3) : this.size,
    };
    this.sample(e);
  }
  private sample(e: PointerEvent) {
    if (this.drag?.pointer === e.pointerId) {
      const { x, y } = this.locationOf(e);
      const d = this.drag;
      d.x = Math.max(0, Math.min(1000 - d.image.width, x - d.dx));
      d.y = Math.max(0, Math.min(600 - d.image.height, y - d.dy));
      this.requestUpdate();
      return;
    }
    if (this.active?.id !== e.pointerId) return;
    const { stroke, size } = this.active;
    const rect = this.canvas.getBoundingClientRect();
    const events = e.getCoalescedEvents?.();
    for (const sample of events?.length ? events : [e]) {
      const pressure =
        stroke.ink && sample.pointerType === "pen"
          ? 0.25 + 1.5 * sample.pressure
          : 1;
      const p: Point = [
        Math.round(((sample.clientX - rect.left) * 1000) / rect.width),
        Math.round(((sample.clientY - rect.top) * 600) / rect.height),
        Math.round(size * pressure * 10) / 10,
      ];
      this.segment(stroke.ink, stroke.points.at(-1) ?? p, p);
      stroke.points.push(p);
    }
  }
  private end(e: PointerEvent) {
    if (this.drag?.pointer === e.pointerId) {
      const { x, y, image } = this.drag;
      this.drag = undefined;
      if (e.type === "pointerup" && (x !== image.x || y !== image.y))
        this.recordAction({ move: { id: image.id, x, y } });
      else this.requestUpdate();
      return;
    }
    if (this.active?.id !== e.pointerId) return;
    const { stroke } = this.active;
    this.active = undefined;
    if (e.type === "pointercancel") {
      this.repaint();
      return;
    }
    this.recordAction(stroke);
  }
  private commit(strokes: CanvasAction[]) {
    this.strokes = strokes;
    this.dispatchEvent(new CustomEvent("drawing-change", { detail: strokes }));
  }
  private history(forward: boolean) {
    if (this.active || this.drag) return;
    const actions = [...(this.strokes ?? [])];
    const action = (forward ? this.redo : actions).pop();
    if (!action) return;
    (forward ? actions : this.redo).push(action);
    if (!("points" in action)) this.painted = actions;
    this.focus({ preventScroll: true });
    this.commit(actions);
  }
  private tool(erase: boolean) {
    this.moving = false;
    this.selected = undefined;
    this.erase = erase;
    this.requestUpdate();
  }
  render() {
    const images = imagesFor(this.strokes ?? []);
    return html`<div class="toolbar">
        <button
          title=${msg("Move images")}
          aria-pressed=${this.moving}
          @click=${() => {
            this.moving = true;
            this.requestUpdate();
          }}
        >
          ${icon(Move)}
        </button>
        <button
          title=${msg("Pen")}
          aria-pressed=${!this.moving && !this.erase}
          @click=${() => this.tool(false)}
        >
          ${icon(PenTool)}
        </button>
        <button
          title=${msg("Eraser")}
          aria-pressed=${!this.moving && this.erase}
          @click=${() => this.tool(true)}
        >
          ${icon(Eraser)}
        </button>
        <input
          type="color"
          title=${msg("Ink color")}
          .value=${this.ink}
          @input=${(e: Event) => {
            this.ink = (e.target as HTMLInputElement).value;
            this.tool(false);
          }}
        />
        <input
          type="range"
          title=${msg("Stroke width")}
          min="1"
          max="18"
          .value=${String(this.size)}
          @input=${(e: Event) => (this.size = (e.target as HTMLInputElement).valueAsNumber)}
        />
        <button
          title=${msg("Undo")}
          ?disabled=${!this.strokes?.length}
          @click=${() => this.history(false)}
        >
          ${icon(Undo2)}
        </button>
        <button
          title=${msg("Redo")}
          ?disabled=${!this.redo.length}
          @click=${() => this.history(true)}
        >
          ${icon(Redo2)}
        </button>
        <button
          title=${msg("Continue below")}
          @click=${() => this.dispatchEvent(new Event("continue"))}
        >
          ${icon(CornerDownLeft)}
        </button>
      </div>
      ${this.error ? html`<small role="alert">${msg(this.error)}</small>` : ""}
      <div class="paper ${this.moving ? "moving" : ""}">
        ${images.map((img) => {
          const pos = this.drag?.image.id === img.id ? this.drag : img;
          return html`<img
            alt=""
            draggable="false"
            src=${img.src}
            class=${this.moving && this.selected === img.id ? "selected" : ""}
            style="left:${pos.x / 10}%;top:${pos.y / 6}%;width:${img.width / 10}%;height:${img.height / 6}%"
          />`;
        })}
        <canvas
          width="2000"
          height="1200"
          aria-label=${msg("Canvas")}
          @pointerdown=${this.start}
          @pointermove=${this.sample}
          @pointerup=${this.end}
          @pointercancel=${this.end}
          @lostpointercapture=${this.end}
          @contextmenu=${(e: Event) => e.preventDefault()}
        ></canvas>
      </div>`;
  }
}
customElements.define("ax-canvas", DrawingCanvas);
