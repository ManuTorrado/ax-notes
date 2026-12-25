const key = "ax-language";
export function readLanguage() {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function storeLanguage(value: string) {
  localStorage.setItem(key, value);
}
