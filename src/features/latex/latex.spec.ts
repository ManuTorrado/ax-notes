import { test, expect } from "@playwright/test";
test("render inline LaTeX and standalone equations", async ({ page }) => {
  await page.goto("http://localhost:5173");
  await page.getByText("New page").click();
  const input = page.locator("textarea").first();
  await input.click();
  await page.keyboard.type("$$ x^2 $$ and **another** $$\\frac{a}{b}$$");
  const preview = page.locator("ax-markdown");
  await expect(preview).toBeVisible();
  await expect(preview.locator(".katex")).toHaveCount(2);
  await expect(preview.locator(".katex-display")).toHaveCount(0);
  await input.fill("Before $$a+b$$ after `$$literal$$` and $$unclosed");
  await page.keyboard.press("Enter");
  await expect(preview.locator(".katex")).toHaveCount(1);
  await expect(preview.locator("code")).toHaveText("$$literal$$");
  await page.keyboard.type("$$");
  await page.keyboard.press("Enter");
  await expect(page.locator(".math textarea")).toBeFocused();
});
