import { languageId } from "../markdown/code";
import { plugins, type PluginCommand } from "../plugins/api";
import { fenceKind, formats, matches, shortcut } from "../markdown/commands";
import { atEdge } from "./navigation";
import type { Notes } from "./editor";
import type { Block, Row } from "../notes/model";
type Editor = Pick<
  Notes,
  | "p"
  | "menu"
  | "menuFromHandle"
  | "editing"
  | "focusBlock"
  | "save"
  | "requestUpdate"
  | "command"
  | "add"
  | "removeBlock"
>;
export function onInput(editor: Editor, b: Block, e: InputEvent) {
  const field = e.target as HTMLTextAreaElement;
  b.text = field.value;
  if (b.kind === 0 && e.inputType === "insertFromPaste") {
    const fenced = /^(```|~~~)([\w+#.-]*)[ \t]*\n([\s\S]*?)\n\1[ \t]*\n?$/.exec(
      b.text,
    );
    if (fenced) {
      b.kind = 12;
      b.codeLanguage = languageId(fenced[2]);
      field.value = b.text = fenced[3];
    }
  }
  if (b.kind === 13 && b.text) b.kind = 0;
  const prefix = (e as InputEvent).isComposing ? 0 : shortcut(b);
  if (prefix) {
    const cursor = Math.max(0, field.selectionStart - prefix);
    b.text = b.text.slice(prefix);
    field.value = b.text;
    field.setSelectionRange(cursor, cursor);
    if (b.kind === 13 && b.text) b.kind = 0;
  }
  editor.menuFromHandle = false;
  editor.menu =
    b.kind !== 12 && b.kind !== 3 && b.text.startsWith("/") ? b.id : undefined;
  editor.save();
}
export function onKey(editor: Editor, b: Block, r: Row, e: KeyboardEvent) {
  if (e.isComposing) return;
  if (
    (e.key === "ArrowDown" || e.key === "ArrowUp") &&
    !e.shiftKey &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey
  ) {
    const field = e.target as HTMLTextAreaElement;
    const down = e.key === "ArrowDown";
    if (field.selectionStart !== field.selectionEnd || !atEdge(field, down))
      return;
    const blocks = editor.p.rows.flatMap((row) =>
      row.items.toSorted((a, b) => a.col - b.col),
    );
    const next = blocks[blocks.indexOf(b) + (down ? 1 : -1)];
    if (next) {
      e.preventDefault();
      editor.focusBlock(next, down ? 0 : next.text.length);
    }
    return;
  }
  if (e.key === "Escape") {
    editor.menu = undefined;
    editor.editing = undefined;
    editor.requestUpdate();
  }
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    if (editor.menu === b.id && b.text.startsWith("/")) {
      const commands = plugins.commands(b.text);
      const exact = commands.find(
        (c) => c.name === b.text.slice(1).toLowerCase(),
      );
      if (exact) {
        applyTemplate(editor, b, exact);
        return;
      }
      const i = formats.findIndex((_, i) => matches(i, b.text));
      if (i >= 0) {
        editor.command(b, i);
        return;
      }
      if (commands.length) {
        applyTemplate(editor, b, commands[0]);
        return;
      }
    }
    if (b.kind === 0) {
      const kind = fenceKind(b.text);
      if (kind !== undefined) {
        if (kind === 12) b.codeLanguage = languageId(b.text.slice(3));
        b.kind = kind;
        b.text = "";
        if (kind !== 13) {
          editor.focusBlock(b);
          return;
        }
      }
    }
    if (!b.text && [2, 10, 11].includes(b.kind)) {
      b.kind = 0;
      b.done = false;
      editor.save();
      return;
    }
    editor.add(r, b.col, b);
  }
  if (e.key === "Backspace" && !b.text && b.kind !== 0) {
    e.preventDefault();
    b.kind = 0;
    editor.focusBlock(b);
    return;
  }
  if (e.key === "Backspace" && !b.text) {
    const all = editor.p.rows.flatMap((a) =>
      a.items.toSorted((x, y) => x.col - y.col),
    );
    const prev = all[all.indexOf(b) - 1];
    if (prev) {
      e.preventDefault();
      editor.removeBlock(b);
      editor.focusBlock(prev);
    }
  }
}

export function applyTemplate(
  editor: Editor,
  b: Block,
  command: PluginCommand,
) {
  b.text = command.template;
  b.kind = 0;
  b.done = false;
  const offset = shortcut(b);
  b.text = b.text.slice(offset);
  editor.focusBlock(b);
}
