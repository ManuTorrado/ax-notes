import { invoke, isTauri } from "@tauri-apps/api/core";
import { html } from "lit";
import {
  History,
  MessageCircle,
  Plus,
  Trash2,
  X,
  ArrowUp,
  FileText,
} from "lucide";
import { icon } from "../../../components/icon";
import { LocalizedElement, localizeError, msg } from "../../../i18n";
import type { Page } from "../../notes/model";
import { pageAccess, pageText } from "./access";
import {
  context,
  loadChats,
  saveChats,
  type Agent,
  type Chat,
} from "./history";
import { styles } from "./styles";

class AgentChat extends LocalizedElement {
  static styles = styles;
  declare page: Page;
  declare appendText: (text: string) => void;
  private open = false;
  private history = false;
  private busy = false;
  private draft = "";
  private error = "";
  private storageError = false;
  private chats: Chat[] = [];
  private chat: Chat = { agent: "codex", turns: [] };

  constructor() {
    super();
    try {
      this.chats = loadChats();
      this.chat = this.chats[0] ?? this.chat;
    } catch {
      this.storageError = true;
    }
  }
  private save() {
    try {
      saveChats(this.chats);
      this.storageError = false;
    } catch {
      this.storageError = true;
    }
  }
  private async refresh() {
    this.requestUpdate();
    await this.updateComplete;
    const log = this.renderRoot.querySelector("main");
    if (log) log.scrollTop = this.history ? 0 : log.scrollHeight;
    if (!this.busy) this.renderRoot.querySelector("textarea")?.focus();
  }
  private select(chat: Chat) {
    this.chat = chat;
    this.history = false;
    this.draft = this.error = "";
    this.refresh();
  }
  private access?: ReturnType<typeof pageAccess>;
  disconnectedCallback() {
    this.access?.close();
    super.disconnectedCallback();
  }
  private async send(e: SubmitEvent) {
    e.preventDefault();
    const prompt = this.draft.trim();
    if (this.busy || !prompt) return;
    this.busy = true;
    this.error = "";
    this.refresh();
    this.access = pageAccess(
      this.chat.agent,
      this.shadowRoot!,
      () => this.page,
      this.appendText,
    );
    try {
      const answer = await invoke<string>("ask_agent", {
        access: this.access.channel,
        agent: this.chat.agent,
        prompt: context(this.chat, prompt),
      });
      if (!this.isConnected) return;
      this.chat.turns.push({ prompt, answer });
      this.chats = [this.chat, ...this.chats.filter((c) => c !== this.chat)];
      this.save();
      this.draft = "";
    } catch (error) {
      this.error = localizeError(error);
    } finally {
      this.access.close();
      this.busy = false;
      this.refresh();
    }
  }
  private list() {
    const chats = this.chats.filter((c) => c.agent === this.chat.agent);
    return html`<main>
      <strong>${msg("History")}</strong>
      ${
        chats.length
          ? chats.map(
              (c) =>
                html`<div class="row">
                  <button @click=${() => this.select(c)}>
                    ${c.turns[0].prompt.slice(0, 100)}
                  </button>
                  <button
                    aria-label=${msg("Delete chat")}
                    @click=${() => {
                      if (!confirm(msg("Delete this chat?"))) return;
                      this.chats = this.chats.filter((x) => x !== c);
                      if (this.chat === c)
                        this.chat = { agent: c.agent, turns: [] };
                      this.save();
                      this.requestUpdate();
                    }}
                  >
                    ${icon(Trash2)}
                  </button>
                </div>`,
            )
          : html`<small>${msg("No conversations yet.")}</small>`
      }
    </main>`;
  }
  private conversation() {
    return html`<main role="log">
        ${!this.chat.turns.length && !this.busy ? html`<small>${msg("Start a conversation or open History.")}</small>` : ""}
        ${this.chat.turns.map(
          (t) =>
            html`<div class="question">${t.prompt}</div>
              <strong
                >${this.chat.agent === "codex" ? "Codex" : "Claude"}</strong
              >
              <output>${t.answer}</output>
              <button @click=${() => this.appendText(t.answer)}>
                ${icon(Plus, 14)}${msg("Append answer")}
              </button>`,
        )}
        ${
          this.busy
            ? html`<div class="question">${this.draft}</div>
                <small>${msg("Waiting for agent…")}</small>`
            : ""
        }
        ${this.error ? html`<div role="alert">${this.error}</div>` : ""}
      </main>
      <form @submit=${this.send}>
        <textarea
          aria-label=${msg("Prompt")}
          placeholder=${msg("Prompt")}
          rows="3"
          ?disabled=${this.busy}
          .value=${this.busy ? "" : this.draft}
          @input=${(e: Event) => {
            this.draft = (e.target as HTMLTextAreaElement).value;
            this.requestUpdate();
          }}
          @keydown=${(e: KeyboardEvent) => {
            if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
              e.preventDefault();
              (e.target as HTMLTextAreaElement).form?.requestSubmit();
            }
          }}
        ></textarea>
        <footer>
          <button
            type="button"
            ?disabled=${this.busy}
            @click=${() => {
              this.draft = [this.draft, pageText(this.page)]
                .filter(Boolean)
                .join("\n");
              this.refresh();
            }}
          >
            ${icon(FileText)}${msg("Add page text")}
          </button>
          <button class="primary" ?disabled=${this.busy || !this.draft.trim()}>
            ${msg("Send")}${icon(ArrowUp)}
          </button>
        </footer>
        <small
          >${msg("Your prompt and recent messages go to the provider. History stays on this device.")}</small
        >
      </form>`;
  }
  render() {
    const toggle = () => {
      this.open = !this.open;
      this.refresh();
    };
    return html`${
        this.open
          ? html`<section
              aria-label=${msg("Ask agent")}
              @keydown=${(e: KeyboardEvent) => {
                if (e.key === "Escape") toggle();
              }}
            >
              <header>
                <select
                  aria-label=${msg("Agent")}
                  ?disabled=${this.busy}
                  @change=${(e: Event) => {
                    const agent = (e.target as HTMLSelectElement)
                      .value as Agent;
                    this.select(
                      this.chats.find((c) => c.agent === agent) ?? {
                        agent,
                        turns: [],
                      },
                    );
                  }}
                >
                  <option
                    value="codex"
                    .selected=${this.chat.agent === "codex"}
                  >
                    Codex
                  </option>
                  <option
                    value="claude"
                    .selected=${this.chat.agent === "claude"}
                  >
                    Claude
                  </option>
                </select>
                <button
                  ?disabled=${this.busy}
                  aria-pressed=${this.history}
                  @click=${() => {
                    this.history = !this.history;
                    this.refresh();
                  }}
                >
                  ${icon(History)}${msg("History")}
                </button>
                <button
                  ?disabled=${this.busy}
                  title=${msg("New chat")}
                  aria-label=${msg("New chat")}
                  @click=${() => this.select({ agent: this.chat.agent, turns: [] })}
                >
                  ${icon(Plus)}
                </button>
              </header>
              ${this.storageError ? html`<div role="alert">${msg("Chat history unavailable.")}</div>` : ""}
              ${this.history ? this.list() : isTauri() ? this.conversation() : html`<small>${msg("Agents requires the desktop app.")}</small>`}
            </section>`
          : ""
      }
      <button
        class="bubble primary"
        aria-expanded=${this.open}
        aria-label=${this.open ? msg("Close") : msg("Ask agent")}
        @click=${toggle}
      >
        ${icon(this.open ? X : MessageCircle, 24)}
      </button>`;
  }
}
customElements.define("ax-agent-chat", AgentChat);
