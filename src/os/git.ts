import { msg } from "../i18n";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { flush, openNotes } from "./notes";

const key = "ax-git-remote";
export const desktop = isTauri();
export function lastRemote() {
  return localStorage.getItem(key) ?? "";
}
export async function syncGit(remote: string) {
  if (!desktop) throw Error(msg("Git requires the desktop app."));
  await flush();
  const conflicts = await invoke<number>("sync_git", { remote });
  const pages = await openNotes();
  localStorage.setItem(key, remote);
  return { pages, conflicts };
}
