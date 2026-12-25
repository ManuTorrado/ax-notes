import { html, nothing } from "lit";
import { guard } from "lit/directives/guard.js";
import { until } from "lit/directives/until.js";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import { msg } from "../../i18n";

const languages = {
  bash: "Bash",
  c: "C",
  cpp: "C++",
  csharp: "C#",
  css: "CSS",
  diff: "Diff",
  go: "Go",
  graphql: "GraphQL",
  xml: "HTML / XML",
  ini: "INI",
  java: "Java",
  javascript: "JavaScript",
  json: "JSON",
  kotlin: "Kotlin",
  less: "Less",
  lua: "Lua",
  makefile: "Makefile",
  markdown: "Markdown",
  objectivec: "Objective-C",
  perl: "Perl",
  php: "PHP",
  python: "Python",
  r: "R",
  ruby: "Ruby",
  rust: "Rust",
  scss: "SCSS",
  shell: "Shell",
  sql: "SQL",
  swift: "Swift",
  typescript: "TypeScript",
  vbnet: "VB.NET",
  wasm: "WebAssembly",
  yaml: "YAML",
};
const aliases = new Map(
  Object.entries({
    js: "javascript",
    jsx: "javascript",
    ts: "typescript",
    tsx: "typescript",
    py: "python",
    rb: "ruby",
    rs: "rust",
    html: "xml",
    sh: "bash",
    yml: "yaml",
    md: "markdown",
    "c++": "cpp",
    "c#": "csharp",
    cs: "csharp",
    "objective-c": "objectivec",
    golang: "go",
  }),
);

export function languageId(name: string) {
  const key = name.trim().toLowerCase();
  const id = aliases.get(key) ?? key;
  return Object.hasOwn(languages, id) ? id : "";
}

export function codeToolbar(language: string, change: (id: string) => void) {
  return html`<div class="code-tools">
    <select
      aria-label=${msg("Code language")}
      @change=${(e: Event) => change((e.target as HTMLSelectElement).value)}
    >
      <option value="" .selected=${!language}>${msg("Plain text")}</option>
      ${Object.entries(languages).map(([id, label]) => html`<option value=${id} .selected=${language === id}>${label}</option>`)}
    </select>
    <span>${msg("Shift+Enter for a new line")}</span>
  </div>`;
}

// Keep native textarea editing and load grammars only for highlighted code.
export function codePreview(text: string, language: string) {
  if (!text || !Object.hasOwn(languages, language)) return nothing;
  return guard([text, language], () =>
    until(
      import("highlight.js/lib/common")
        .then(({ default: hljs }) => {
          const result = hljs.highlight(text, {
            language,
            ignoreIllegals: true,
          });
          const markup = unsafeHTML(result.value);
          return html`<pre aria-hidden="true">${markup}</pre>`;
        })
        .catch(() => nothing),
      nothing,
    ),
  );
}
