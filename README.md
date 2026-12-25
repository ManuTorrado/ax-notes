# Ax Notes

Ax Notes is a block editor built with Rust, Tauri, Lit and TypeScript. Run `npm run tauri dev` for desktop or `npm run dev` for the browser. Desktop uses SQLite. Browser storage is independent.

See the [quick guide](docs/README.md) for features and shortcuts.

## Language and translations

English is the project language and the default interface language. Change it in **Settings → General → Language**. The choice is saved per device and is independent of the language used in notes or plugin templates.

- Use English for source code, documentation, tests and Gherkin scenarios.
- Use [msg](src/i18n/index.ts) for interface text, including accessible names. The English source string is the lookup key and fallback. Add the corresponding translation to [es.ts](src/i18n/es.ts).
- Use named placeholders for interpolated values. For example, `msg("Column {number}", { number: 2 })` preserves word order in each translation.
- Extend LocalizedElement for Lit components that render messages. It requests a new render when the language changes.
- Keep persisted format IDs and plugin commands stable. Both English and Spanish shortcut names are accepted.

## Themes

Open **Settings → Themes** to switch between Light (default) and Dark. Choose **Install theme** to apply a local JSON file. The app saves installed themes and your selection on this device. Uninstalling the active theme restores Light.

To create a theme, copy [Ocean](examples/ocean.theme.json), give it a unique name (up to 60 characters) and set `scheme` to `light` or `dark` for native controls. Keep all eight colors in `#RRGGBB` format and the file under 16 KiB. Check text contrast against both the background and sidebar surface.

## Development

Each folder in [features](src/features) contains a Gherkin description and Playwright tests. Shared operating system adapters live in [src/os](src/os). See the [plugin guide](PLUGINS.md) for templates and Git sync.

Run `npm run build` for TypeScript and Vite, `npm test` for Playwright and `cargo test --manifest-path src-tauri/Cargo.toml` for the Rust suite.
