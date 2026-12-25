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

test("delete blocks and columns and undo consecutive deletions", async ({
  page,
}) => {
  await page.goto("http://localhost:5173");
  const blocks = page.locator(".block");
  const ids = () =>
    blocks.evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-id")));
  await expect(blocks.first()).toBeVisible();
  const original = await ids();
  await page.locator("textarea").first().focus();
  for (const index of [0, 2]) {
    await blocks
      .nth(index)
      .locator(".handle")
      .click({ modifiers: ["Control"] });
  }
  await expect(page.locator(".selected")).toHaveCount(2);
  await page.keyboard.press("Delete");
  expect(await ids()).toEqual(original.filter((_, i) => i !== 0 && i !== 2));
  const cols = page.locator(".row").first().locator(".col");
  await cols.first().locator(".pick").click();
  await page.keyboard.press("Delete");
  await expect(cols).toHaveCount(1);
  await page.keyboard.press("Control+z");
  await expect(cols).toHaveCount(2);
  await page.keyboard.press("Control+z");
  expect(await ids()).toEqual(original);
  await page.reload();
  await expect(blocks).toHaveCount(original.length);
  expect(await ids()).toEqual(original);
});

test("show column and drag controls on hover", async ({ page }) => {
  await page.goto("http://localhost:5173");
  await page.getByText("New page").click();
  const input = page.locator("textarea").first();
  await expect(input).not.toHaveAttribute("placeholder");
  await page.locator(".layout").click();
  await page.getByText("2 columns").click();
  await page.locator(".title").hover();
  const controls = [".layout", ".pick", ".handle"].map((selector) =>
    page.locator(selector).first(),
  );
  for (const control of controls) await expect(control).toHaveCSS("opacity", "0");
  await input.hover();
  for (const control of controls) await expect(control).toHaveCSS("opacity", "1");
  await expect(page.locator(".pick").last()).toHaveCSS("opacity", "0");
});

test("remember full width independently for each page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("http://localhost:5173");
  await page.getByText("New page").click();
  await page.locator(".title").fill("Wide notes");
  const toggle = page.getByRole("button", { name: "Full width" });
  const article = page.locator(".workspace > article");
  await expect(article).toHaveCSS("width", "780px");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => article.evaluate(el => el.clientWidth)).toBeGreaterThan(780);
  await page.getByText("New page").click();
  await expect(article).toHaveCSS("width", "780px");
  await page.reload();
  await page.locator("aside").getByText("Wide notes").click();
  await expect(article).toHaveCSS("max-width", "none");
  await toggle.click();
  await expect(article).toHaveCSS("width", "780px");
});

test("color a multiline block from the handle, move, reload and clear", async ({page}) => {
  await page.goto("http://localhost:5173");
  await page.getByText("New page").click();
  await page.locator(".title").fill("Highlights");
  const blocks = page.locator(".block");
  await page.locator("textarea").fill("One\nTwo");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Other");
  const palette = page.getByRole("group", { name: "Block color" });
  await blocks.first().locator(".handle").click();
  await expect(blocks.first()).toHaveCSS("outline-style","solid");
  await palette.getByTitle("Yellow").click();
  const background = (index:number)=>blocks.nth(index).evaluate(el=>getComputedStyle(el).backgroundColor);
  const yellow = await background(0);
  expect(yellow).not.toBe(await background(1));
  await blocks.first().locator(".handle").click();
  await page.getByText("Move down").click();
  await expect(blocks.last()).toHaveCSS("background-color",yellow);
  await page.reload();
  await page.locator("aside").getByText("Highlights").click();
  await expect(blocks.last()).toHaveCSS("background-color",yellow);
  await blocks.last().locator(".handle").click();
  await expect(palette.getByTitle("Yellow")).toHaveAttribute("aria-pressed","true");
  await palette.getByTitle("Remove color").click();
  await expect(blocks.last()).toHaveCSS("background-color",await background(0));
  await page.getByText("New board").click();
  await page.locator(".handle").click();
  await expect(palette).toHaveCount(0);
});
