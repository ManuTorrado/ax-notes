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
