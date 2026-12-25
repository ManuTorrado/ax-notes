const light = {
  background: "#ffffff",
  surface: "#f7f7fa",
  text: "#282832",
  muted: "#696976",
  accent: "#6850cc",
  highlight: "#edeafa",
  border: "#dedde8",
  danger: "#ac284b",
};
type Theme = {
  name: string;
  scheme: "light" | "dark";
  colors: typeof light;
};
export const builtins: Theme[] = [
  { name: "Light", scheme: "light", colors: light },
  {
    name: "Dark",
    scheme: "dark",
    colors: {
      background: "#181820",
      surface: "#21212d",
      text: "#efedf8",
      muted: "#b6b4c9",
      accent: "#bba6ff",
      highlight: "#393052",
      border: "#414152",
      danger: "#ff92a5",
    },
  },
];

function validate(theme: Theme): Theme {
  if (
    typeof theme?.name !== "string" ||
    !theme.name.trim() ||
    theme.name.length > 60 ||
    !["light", "dark"].includes(theme.scheme)
  )
    throw new Error();
  const colors = { ...light };
  for (const key of Object.keys(colors) as (keyof typeof light)[]) {
    const value = theme.colors?.[key];
    if (typeof value !== "string" || !/^#[a-f0-9]{6}$/i.test(value))
      throw new Error();
    colors[key] = value;
  }
  return { name: theme.name.trim(), scheme: theme.scheme, colors };
}

const key = "ax-themes";
export let themes = [...builtins];
export let active = builtins[0];
try {
  const saved = JSON.parse(localStorage.getItem(key) ?? "null");
  if (saved) {
    const custom: Theme[] = saved.custom.map(validate);
    themes = builtins.concat(custom);
    active = themes.find((t) => t.name === saved.active) ?? active;
  }
} catch {
  // Keep the built-in themes available if preferences cannot be read.
}

function apply(theme: Theme) {
  const style = document.documentElement.style;
  style.colorScheme = theme.scheme;
  for (const [name, color] of Object.entries(theme.colors)) {
    style.setProperty("--" + name, color);
  }
}
apply(active);

export function select(theme: Theme, list = themes) {
  localStorage.setItem(
    key,
    JSON.stringify({ active: theme.name, custom: list.slice(builtins.length) }),
  );
  themes = list;
  active = theme;
  apply(active);
}

export async function install(file: File) {
  if (file.size > 16384) return "Invalid theme file.";
  let theme: Theme;
  try {
    theme = validate(JSON.parse(await file.text()));
  } catch {
    return "Invalid theme file.";
  }
  if (themes.some((t) => t.name.toLowerCase() === theme.name.toLowerCase()))
    return "Theme already installed.";
  select(theme, [...themes, theme]);
}
