import { Channel, invoke } from "@tauri-apps/api/core";
import { html, render } from "lit";
import { msg } from "../../../i18n";
import type { Page } from "../../notes/model";
import { PAGE_LINK } from "../../notes/tree";
import { isEnabled } from "../api";
import type { Agent } from "./history";

export function pageText(page: Page) {
  return [
    page.title,
    ...page.rows.flatMap((r) =>
      r.items.filter((b) => b.kind !== PAGE_LINK).map((b) => b.text),
    ),
  ]
    .filter(Boolean)
    .join("\n");
}

type Access = { id: string; tool: "read_page" | "append_page"; text: string };

export function pageAccess(
  agent: Agent,
  root: ShadowRoot,
  current: () => Page,
  append: (text: string) => void,
) {
  const page = current();
  const channel = new Channel<Access>();
  let active = true;
  let cancel: (() => void) | undefined;
  const valid = () =>
    active &&
    root.host.isConnected &&
    isEnabled("agents") &&
    current() === page;
  channel.onmessage = ({ id, tool, text }) => {
    const respond = (result: string | null) =>
      invoke<boolean>("resolve_page_access", { id, result });
    const read = tool === "read_page";
    if (!valid() || cancel || (!read && tool !== "append_page")) {
      void respond(null);
      return;
    }
    const preview = read ? pageText(page) : text;
    const dialog = document.createElement("dialog");
    dialog.setAttribute("aria-labelledby", "access-title");
    const deadline = Date.now() + 40000;
    const finish = (allow: boolean) => {
      if (!cancel) return;
      clearTimeout(timer);
      cancel = undefined;
      dialog.close();
      dialog.remove();
      if (!allow || !valid() || Date.now() >= deadline) {
        void respond(null);
        return;
      }
      if (!read) append(preview);
      void respond(read ? preview : "Block appended.");
    };
    cancel = () => finish(false);
    const timer = setTimeout(cancel, 40000);
    dialog.oncancel = cancel;
    render(
      html` <strong id="access-title"
          >${agent === "codex" ? "Codex" : "Claude"} ·
          ${msg("Page access")}</strong
        >
        <p>
          ${read ? msg("Send this page text to the agent?") : msg("Append this block to the page?")}
        </p>
        <bdi>${page.title || msg("Untitled")}</bdi>
        <pre>${preview}</pre>
        <footer>
          <button autofocus @click=${cancel}>${msg("Deny")}</button>
          <button class="primary" @click=${() => finish(true)}>
            ${msg("Allow once")}
          </button>
        </footer>`,
      dialog,
    );
    root.append(dialog);
    dialog.showModal();
  };
  return {
    channel,
    close() {
      active = false;
      cancel?.();
    },
  };
}
