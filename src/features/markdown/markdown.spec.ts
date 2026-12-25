import { test, expect } from "@playwright/test";
test("apply Markdown block shortcuts and inline formatting", async ({
  page,
}) => {
  await page.goto("http://localhost:5173");
  await page.getByText("New page").click();
  const input = page.locator("textarea").first();
  await input.click();
  for (const [prefix, kind] of [
    ["##", 1],
    ["###", 5],
    ["####", 6],
    ["#####", 7],
    ["######", 8],
    [">", 9],
    ["-", 10],
    ["1.", 11],
    ["- [x]", 2],
    ["```", 12],
  ] as const) {
    await page.keyboard.type(prefix + " hello");
    await expect(page.locator(".k" + kind + " textarea")).toHaveValue("hello", {
      timeout: 1500,
    });
    await input.fill("");
    await page.keyboard.press("Backspace");
  }
  await input.fill("/h2");
  await page.keyboard.press("Enter");
  await expect(page.locator(".k1 textarea")).toHaveCount(1);
  await page.keyboard.press("Backspace");
  await input.fill("**hello** and *world* with ~~strikethrough~~");
  await page.keyboard.press("Enter");
  await expect(page.locator("ax-markdown strong")).toHaveText("hello");
  await expect(page.locator("ax-markdown em")).toHaveText("world");
  await expect(page.locator("ax-markdown s")).toHaveText("strikethrough");
  await page.keyboard.type("---");
  await page.keyboard.press("Enter");
  await expect(page.locator("hr")).toHaveCount(1);
});
test("render code and tables and use the formatting menu", async ({ page }) => {
  await page.goto("http://localhost:5173");
  await page.getByText("New page").click();
  const first = page.locator("textarea").first();
  await first.fill("```ts");
  await page.keyboard.press("Enter");
  await page.keyboard.type("# literal");
  await expect(page.locator(".k12 textarea")).toHaveValue("# literal");
  await page.keyboard.press("Enter");
  await page.locator("textarea").last().fill("| A | B |\n|---|---|\n| 1 | 2 |");
  await page.keyboard.press("Enter");
  await expect(page.locator("ax-markdown td")).toHaveCount(2);
  await page.locator("textarea").last().fill("/h3");
  await page.getByRole("button", { name: "Heading 3" }).click();
  await expect(page.locator(".k5 textarea")).toBeFocused();
});

test("choose and persist code syntax without changing source", async ({
  page,
}) => {
  await page.goto("http://localhost:5173");
  await page.getByText("New page").click();
  await page.locator(".title").fill("Snippets");
  const input = page.locator("textarea").first();
  await input.fill("/codigo");
  await input.press("Enter");
  const language = page.getByLabel("Code language");
  await expect(language).toHaveValue("");
  await language.selectOption("python");
  await input.fill("def greet():");
  await input.press("Shift+Enter");
  await page.keyboard.insertText('    return "<img src=x>"');
  const text = 'def greet():\n    return "<img src=x>"';
  const preview = page.locator(".k12 pre");
  await expect(preview.locator(".hljs-keyword").first()).toBeVisible();
  await expect(preview).toHaveJSProperty("textContent", text);
  await expect(preview.locator("img")).toHaveCount(0);
  await page.reload();
  await page.locator("aside").getByText("Snippets").click();
  await expect(language).toHaveValue("python");
  await expect(input).toHaveValue(text);
  await language.selectOption("");
  await expect(preview).toHaveCount(0);
  await expect(input).toHaveValue(text);
});

test("recognize Markdown code fences when typed or pasted", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("http://localhost:5173");
  await page.getByText("New board").click();
  const input = page.locator("textarea").first();
  await input.fill("```ts");
  await input.press("Enter");
  await expect(page.getByLabel("Code language")).toHaveValue("typescript");
  await input.fill("const value = 5;");
  await expect(page.locator(".hljs-keyword")).toHaveText("const");
  await input.press("Enter");
  await page.evaluate(() =>
    navigator.clipboard.writeText("```py\nprint(42)\n```"),
  );
  await page.keyboard.press("Control+v");
  await expect(page.getByLabel("Code language").last()).toHaveValue("python");
  await expect(page.locator("textarea").last()).toHaveValue("print(42)");
});
