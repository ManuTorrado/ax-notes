import { test, expect } from "@playwright/test";
test("edit, move and save a block", async ({ page }) => {
  await page.goto("http://localhost:5173");
  await page.getByText("New page").click();
  await page.locator(".title").fill("Test");
  await page.locator("textarea").fill("/latex");
  await page.keyboard.press("Enter");
  await page.locator("textarea").fill("x^2");
  await page.locator(".layout").click();
  await page.getByText("2 columns").click();
  await page.locator(".handle").dragTo(page.locator(".empty"));
  await page.reload();
  await page.getByText("Test").click();
  await expect(page.locator(".col").last().locator(".katex")).toHaveCount(1, {
    timeout: 3000,
  });
});
test("select and move two blocks", async ({ page }) => {
  await page.goto("http://localhost:5173");
  const first = page.locator(".row").nth(1).locator(".col").first();
  const rect = await first.boundingBox();
  const { x, y } = rect!;
  await page.mouse.move(x - 36, y + 5);
  await page.mouse.down();
  await page.mouse.move(x + 90, y + 56, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(".selected")).toHaveCount(2);
  await page
    .locator(".selected .handle")
    .first()
    .dragTo(page.locator(".row").first().locator(".block"));
  await expect(page.locator(".row").first().locator(".block")).toHaveCount(3);
  await page.keyboard.press("Escape");
  await expect(page.locator(".selected")).toHaveCount(0);
});
test("navigate between lines and blocks after creating a Markdown heading", async ({
  page,
}) => {
  await page.goto("http://localhost:5173");
  await page.getByText("New page").click();
  await page.locator(".title").fill("Navigation");
  const first = page.locator("textarea").first();
  await first.click();
  await page.keyboard.type("# hello");
  await expect(page.locator(".k4 textarea")).toHaveValue("hello");
  await page.keyboard.press("Enter");
  const second = page.locator("textarea").nth(1);
  await second.fill("one\ntwo");
  await page.keyboard.press("ArrowUp");
  await expect(second).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(first).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(second).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("textarea").nth(2)).toBeFocused();
  await page.reload();
  await page.getByText("Navigation").click();
  await expect(page.locator(".k4 textarea")).toHaveValue("hello");
});
