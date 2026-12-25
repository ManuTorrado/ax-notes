import { html, nothing } from "lit";
import type { Page } from "../notes/model";
import { isEnabled } from "./api";

// Native extensions receive the current page and an explicit insertion action.
export function editorPlugins(page: Page, append: (text: string) => void) {
  if (!isEnabled("agents")) return nothing;
  if (!customElements.get("ax-agent-chat")) void import("./agents/chat");
  return html`<ax-agent-chat
    .page=${page}
    .appendText=${append}
  ></ax-agent-chat>`;
}
