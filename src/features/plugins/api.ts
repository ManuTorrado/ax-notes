import agentsManifest from "../../../plugins/agents.json";
export const agentsPlugin = agentsManifest;
import { msg } from "../../i18n";
import gitManifest from "../../../plugins/git.json";
export const gitPlugin = gitManifest;
import { loadPlugins, savePlugins } from "../../os/plugins";
import { formats } from "../markdown/commands";
export interface PluginCommand {
  name: string;
  template: string;
}
export interface PluginManifest {
  apiVersion: 1;
  native?: "git" | "agents";
  id: string;
  name: string;
  version: string;
  commands: PluginCommand[];
}
export type InstalledPlugin = PluginManifest & { enabled: boolean };
export interface PluginAPI {
  list(): InstalledPlugin[];
  install(manifest: unknown): Promise<void>;
  enable(id: string, enabled: boolean): Promise<void>;
  remove(id: string): Promise<void>;
  commands(query: string): PluginCommand[];
}
function validText(value: unknown, max: number): value is string {
  return (
    typeof value === "string" && value.trim().length > 0 && value.length <= max
  );
}
function identifier(value: unknown): value is string {
  return validText(value, 48) && /^[a-z][a-z0-9-]*$/.test(value);
}
function parse(
  value: unknown,
  installed: InstalledPlugin[],
  restoring = false,
): PluginManifest {
  const p = value as Partial<PluginManifest> | null;
  if (p?.native !== undefined) {
    const manifest =
      p.native === "git"
        ? gitManifest
        : p.native === "agents"
          ? agentsManifest
          : undefined;
    if (p.apiVersion !== 1 || !manifest || p.id !== manifest.id)
      throw Error(msg("Unknown native plugin."));
    if (installed.some((x) => x.id === manifest.id))
      throw Error(msg("A plugin with this identifier already exists."));
    return { ...manifest, native: p.native, apiVersion: 1, commands: [] };
  }
  if (
    p?.apiVersion !== 1 ||
    !identifier(p.id) ||
    !validText(p.name, 80) ||
    !validText(p.version, 32) ||
    !Array.isArray(p.commands) ||
    !p.commands.length ||
    p.commands.length > 30
  )
    throw Error(
      msg(
        "Invalid manifest. Check apiVersion, id, name, version and commands.",
      ),
    );
  if (installed.some((x) => x.id === p.id))
    throw Error(msg("A plugin with this identifier already exists."));
  const taken = new Set([
    // New translations must not invalidate commands installed by earlier versions.
    ...(restoring ? [] : formats.flat().map((s) => s.toLowerCase())),
    ...installed.flatMap((x) => x.commands.map((c) => c.name)),
  ]);
  const commands = p.commands.map((c) => {
    if (!identifier(c?.name) || !validText(c.template, 10000))
      throw Error(
        msg("Each command needs a lowercase name without / and a template."),
      );
    if (taken.has(c.name))
      throw Error(msg("Command /{name} already exists.", { name: c.name }));
    taken.add(c.name);
    return { name: c.name, template: c.template };
  });
  return {
    apiVersion: 1,
    id: p.id,
    name: p.name,
    version: p.version,
    commands,
  };
}
let installed: InstalledPlugin[] = [];
export let loadError = "";
export async function initPlugins() {
  try {
    const raw = await loadPlugins();
    if (!Array.isArray(raw)) throw Error();
    const next: InstalledPlugin[] = [];
    for (const item of raw)
      next.push({ ...parse(item, next, true), enabled: item.enabled === true });
    installed = next;
    loadError = "";
  } catch {
    loadError = msg("Could not load plugins. Restart the app to retry.");
  }
}
let saving = false;
async function commit(next: InstalledPlugin[]) {
  if (saving || loadError)
    throw Error(loadError || msg("An operation is already in progress."));
  saving = true;
  try {
    await savePlugins(next);
    installed = next;
  } finally {
    saving = false;
  }
}
export function isEnabled(native: NonNullable<PluginManifest["native"]>) {
  return installed.some((p) => p.native === native && p.enabled);
}
export const plugins: PluginAPI = {
  list: () => structuredClone(installed),
  async install(value) {
    await commit([...installed, { ...parse(value, installed), enabled: true }]);
  },
  enable: (id, enabled) =>
    commit(installed.map((p) => (p.id === id ? { ...p, enabled } : p))),
  remove: (id) => commit(installed.filter((p) => p.id !== id)),
  commands(query) {
    if (!query.startsWith("/")) return [];
    const q = query.slice(1).toLowerCase();
    return installed
      .filter((p) => p.enabled)
      .flatMap((p) => p.commands)
      .filter((c) => c.name.startsWith(q))
      .map((c) => ({ ...c }));
  },
};
