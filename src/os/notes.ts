import { msg } from "../i18n";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { initial, type Page } from "../features/notes/model";

export interface NotesStorage {
  readonly name: string;
  load(): Promise<Page[]>;
  save(pages: Page[]): Promise<void>;
}
const key = "ax-v1";
function legacy(): Page[] {
  const raw = localStorage.getItem(key);
  return raw === null ? [] : JSON.parse(raw);
}
const sqlite: NotesStorage = {
  name: "SQLite",
  load: () => invoke<Page[]>("load_pages"),
  save: (pages) => invoke<void>("save_pages", { pages }),
};
const browser: NotesStorage = {
  get name() {
    return msg("browser");
  },
  async load() {
    return legacy();
  },
  async save(pages) {
    localStorage.setItem(key, JSON.stringify(pages));
  },
};
export const storage = isTauri() ? sqlite : browser;

function validate(pages: Page[]) {
  if (
    !Array.isArray(pages) ||
    new Set(pages.map((p) => p.id)).size !== pages.length ||
    pages.some(
      (p) =>
        !p.id ||
        typeof p.title !== "string" ||
        !Array.isArray(p.rows) ||
        p.rows.some((r) => !Array.isArray(r.items)),
    )
  )
    throw new Error(msg("Invalid notes format"));
}

export async function openNotes() {
  const stored = await storage.load();
  validate(stored);
  if (stored.length) return stored;
  const old = storage === sqlite ? legacy() : [];
  validate(old);
  const pages = old.length ? old : initial;
  await storage.save(pages);
  return pages;
}

// Serialize writes and retain changes made during an active transaction.
const pending = new Map<string, Page>();
let writing: Promise<void> | undefined;
async function drain() {
  while (pending.size) {
    const batch = Array.from(pending.values());
    await storage.save(batch);
    for (const p of batch) if (pending.get(p.id) === p) pending.delete(p.id);
  }
}
export function persist(page: Page, all: Page[], parent?: Page) {
  if (storage === browser) return storage.save(all);
  if (parent) pending.set(parent.id, structuredClone(parent));
  pending.set(page.id, structuredClone(page));
  return flush();
}
export function flush(): Promise<void> {
  if (!writing)
    writing = drain().finally(() => {
      writing = undefined;
    });
  return writing;
}

export async function guardClose(onError: (err: unknown) => void) {
  if (storage !== sqlite) return;
  await getCurrentWindow().onCloseRequested(async (event) => {
    try {
      await flush();
    } catch (err) {
      event.preventDefault();
      onError(err);
    }
  });
}

export async function deletePage(
  id: string,
  remaining: Page[],
  updates: Page[],
) {
  await flush();
  if (storage === browser) return browser.save(remaining);
  await invoke<void>("delete_page", { id, updates });
}
