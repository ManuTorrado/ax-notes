# Ax Notes plugins

In **Settings → Plugins → Install plugin**, select [meeting.json](examples/meeting.json). Type `/follow-up` in an empty block and press Enter. You can also pick a command from the menu. Inserted content stays in the note when you disable or remove the plugin.

## Create a plugin

Save a UTF-8 JSON file of up to 64 KiB.

```json
{
  "apiVersion": 1,
  "id": "math",
  "name": "Math",
  "version": "1.0.0",
  "commands": [
    {"name": "pythagoras", "template": "Pythagorean theorem $$a^2+b^2=c^2$$"}
  ]
}
```

- Use lowercase ASCII letters, digits and hyphens for plugin IDs and command names. Start with a letter, omit the slash and use at most 48 characters.
- Choose unique names. Built-in commands in both languages and disabled plugins reserve their names.
- Include 1–30 commands. Each template inserts up to 10,000 characters into the current block. Use `\n` for line breaks and `\\` for a literal backslash in LaTeX.
- Version 1 supports declarative templates. Imported manifests cannot run scripts or access files and notes.
- To replace a plugin, remove the previous version and import the new file.
- Interface language changes preserve plugin names, commands and template content. [reunion.json](examples/reunion.json) is the Spanish meetings example.

## TypeScript integration

[api.ts](src/features/plugins/api.ts) defines PluginAPI, PluginManifest, PluginCommand and InstalledPlugin. The editor calls initPlugins on startup. Application code can then use the shared registry.

```ts
import { plugins } from "./features/plugins/api"

await plugins.install(manifest)
const installed = plugins.list()
const suggestions = plugins.commands("/py")
await plugins.enable("math", false)
await plugins.remove("math")
```

The [storage adapter](src/os/plugins.ts) uses SQLite through Tauri on desktop and local storage in the browser.

## Git on desktop

Git is a built-in native integration. Its manifest enables the Rust implementation shipped with the application.

1. Install Git and configure access to a trusted private repository. Use an SSH agent with a verified host or a noninteractive HTTPS credential manager. You can also use an absolute path to a local bare repository.
2. In **Settings → Plugins**, choose **Install Git** or import [git.json](plugins/git.json).
3. Enter a destination such as `git@github.com:user/notes.git`. Keep passwords and tokens out of the URL.
4. Click **Sync now** on each device. Sync is manual. The app remembers the last successful destination.

Git reserves the `ax-notes` branch for a single file, `notes.json`. It includes all pages, identifiers, rows, columns and blocks. SQLite, language preferences and plugin settings stay on the device. **Git history contains plain text. Changing the destination sends all notes to the new repository.**

The plugin merges pages by ID using the last revision synchronized with each destination. Concurrent edits preserve the local page and create a copy of the remote version. Deletions propagate unless the other copy changed. If another device pushes first, sync again. The plugin never force-pushes.

Disabling or removing the plugin preserves repository history, local notes and the Git cache in the application data directory.

## Agents on desktop

1. Install and sign in to Codex CLI or Claude Code. Make sure the desktop app can find `codex` or `claude` on its PATH.
2. In **Settings → Plugins**, select **Install Agents** or import [agents.json](plugins/agents.json).
3. Click the floating **Ask agent** icon in the bottom-right corner, choose a provider and type your prompt. **Add page text** copies the current title and block text into the editable prompt. Review it before selecting **Send**.
4. Read the reply and choose **Append answer** to add it as a new block at the end of the page.

Use **History** to reopen or delete conversations with the selected agent. **New chat** starts with no previous messages. The plugin keeps chats locally across pages and restarts, including after disabling or removing the plugin. Delete sensitive chats before removing it. History is separate from Git sync and from the CLI's own sessions.

Each follow-up includes recent complete exchanges from the current chat that fit within the input limit. Each request runs a fresh CLI process using your account. Provider charges may apply. Ax Notes passes the prompt via standard input. Codex runs in read-only mode with user configuration ignored. Claude runs without built-in tools. Requests have a 128 KiB input limit and a two-minute timeout. Closing the panel does not cancel a running request.

### Page permissions

When you send a message, Agents starts a temporary MCP server on the loopback interface for that request. No global CLI configuration is changed. You can ask the agent to read the open page or add a block.

- `read_page` previews the page title and text before sending them to the agent. It skips child page links.
- `append_page` previews one proposed block of up to 10,000 characters. It cannot overwrite or delete existing blocks.

Choose **Allow once** for each operation. **Deny**, Escape or 40 seconds without a decision rejects the request. Access is bound to the page where you sent the message. The agent may include approved content in its replies and subsequent chat context. **Add page text** still lets you include text manually in the prompt.
