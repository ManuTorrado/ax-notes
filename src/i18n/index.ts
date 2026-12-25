import { LitElement } from "lit";
import { readLanguage, storeLanguage } from "../os/preferences";
import { es } from "./es";

export type Language = "en" | "es";
export type Message = keyof typeof es;
export let language: Language = readLanguage() === "es" ? "es" : "en";
document.documentElement.lang = language;
const changes = new EventTarget();

export function setLanguage(next: Language) {
  storeLanguage(next);
  language = next;
  document.documentElement.lang = next;
  changes.dispatchEvent(new Event("change"));
}

// English source strings double as fallback keys.
export function msg(
  key: Message,
  values: Record<string, string | number> = {},
) {
  const text = language === "es" ? es[key] : key;
  return text.replace(/\{(\w+)\}/g, (match, k) => String(values[k] ?? match));
}

export function localizeError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return Object.hasOwn(es, message) ? msg(message as Message) : message;
}

export class LocalizedElement extends LitElement {
  private refreshLocale = () => this.requestUpdate();
  connectedCallback() {
    super.connectedCallback();
    changes.addEventListener("change", this.refreshLocale);
  }
  disconnectedCallback() {
    changes.removeEventListener("change", this.refreshLocale);
    super.disconnectedCallback();
  }
}
