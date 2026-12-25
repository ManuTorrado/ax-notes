import { msg } from "../i18n";
import { invoke, isTauri } from "@tauri-apps/api/core";
const key = "ax-plugins-v1";
export async function loadPlugins(): Promise<unknown> {
  return isTauri()
    ? invoke("load_plugins")
    : JSON.parse(localStorage.getItem(key) ?? "[]");
}
export async function savePlugins(plugins: unknown[]) {
  if (isTauri()) await invoke("save_plugins", { plugins });
  else localStorage.setItem(key, JSON.stringify(plugins));
}
export async function readManifest(file: File): Promise<unknown> {
  if (file.size > 65536) throw Error(msg("File exceeds 64 KB."));
  try {
    return JSON.parse(await file.text());
  } catch {
    throw Error(msg("File must contain valid JSON."));
  }
}
