import { test, expect } from "@playwright/test";
test("boards save independent block frames and optional snapping", async ({
  page,
}) => {
  await page.goto("http://localhost:5173");
  await page.getByText("New board").click();
  await page.locator(".title").fill("Ideas");
  const cards = page.locator(".card");
  await cards.first().locator("textarea").fill("One");
  await page.getByRole("button", { name: "Add block", exact: true }).click();
  await cards.nth(1).locator("textarea").fill("Two");
  const drag = async (selector: string, x: number, y: number) => {
    const box = (await cards.first().locator(selector).boundingBox())!;
    const a = box.x + box.width / 2,
      b = box.y + box.height / 2;
    await page.mouse.move(a, b);
    await page.mouse.down();
    await page.mouse.move(a + x, b + y, { steps: 5 });
    await page.mouse.up();
  };
  await drag(".move-card", 367, 43);
  await expect(cards.first()).toHaveCSS("left", "380px");
  await expect(cards.first()).toHaveCSS("top", "60px");
  await drag(".resize-card", 53, 34);
  await expect(cards.first()).toHaveCSS("width", "380px");
  await expect(cards.first()).toHaveCSS("height", "220px");
  await expect(cards.nth(1)).toHaveCSS("width", "320px");
  const toggle = page.getByText("Snap to grid");
  await toggle.click();
  await drag(".move-card", 13, 7);
  await page.locator(".board-space").dblclick({ position: { x: 100, y: 100 } });
  await expect(cards).toHaveCount(3);
  await page.keyboard.type("/canvas");
  await page.keyboard.press("Enter");
  await expect(cards.last().locator("canvas")).toBeVisible();
  await page.reload();
  await expect(page.locator(".row").first()).toBeVisible();
  await page.getByText("Ideas").click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(cards.first()).toHaveCSS("left", "393px");
  await expect(cards.first()).toHaveCSS("top", "67px");
  await expect(cards.first()).toHaveCSS("width", "380px");
  await expect(cards.nth(1).locator("textarea")).toHaveValue("Two");
});

test("Delete edits text or removes the focused board card, including the last one", async ({
  page,
}) => {
  await page.goto("http://localhost:5173");
  await page.getByText("New board").click();
  await page.locator(".title").fill("Delete test");
  const cards = page.locator(".card");
  const field = cards.first().locator("textarea");
  await field.fill("ABC");
  await field.press("Home");
  await field.press("Delete");
  await expect(field).toHaveValue("BC");
  await page.getByRole("button", { name: "Add block", exact: true }).click();
  await cards.first().locator(".move-card").click();
  await page.keyboard.press("Delete");
  await expect(cards).toHaveCount(1);
  await page.keyboard.press("Control+z");
  await expect(cards).toHaveCount(2);
  await expect(field).toHaveValue("BC");
  for (const count of [1, 0]) {
    await cards.first().click();
    await page.keyboard.press("Delete");
    await expect(cards).toHaveCount(count);
  }
  await page.reload();
  await page.getByText("Delete test").click();
  await expect(page.locator(".board")).toBeVisible();
  await expect(cards).toHaveCount(0);
});
