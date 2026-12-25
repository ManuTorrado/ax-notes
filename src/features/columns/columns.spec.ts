import { test, expect } from "@playwright/test";
test("rotate, detach and delete empty columns", async ({ page }) => {
  await page.goto("http://localhost:5173");
  const r = page.locator(".row").first();
  await r.locator(".layout").click();
  await page.getByText("3 columns").click();
  const { x, y } = (await r.locator(".empty").first().boundingBox())!;
  await page.mouse.move(x + 8, y + 6);
  await page.mouse.down();
  await page.mouse.move(x + 70, y + 30, { steps: 4 });
  await page.mouse.up();
  await expect(r.locator(".chosen .empty")).toHaveCount(1);
  await page.getByTitle("Rotate left").click();
  await expect(r.locator(".col").first()).toHaveClass(/chosen/);
  await page.getByText("Detach", { exact: true }).click();
  await expect(page.locator(".row").nth(1).locator("textarea")).toHaveValue("");
  await r.locator(".pick").last().click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.reload();
  await expect(r.locator(".col")).toHaveCount(1);
  await expect(r.locator("textarea")).toHaveValue(/Class notes/);
});

test("add block stays inline on the right of the last block", async ({
  page,
}) => {
  await page.goto("http://localhost:5173");
  const column = page.locator(".row").nth(1).locator(".col").first();
  const add = column.locator(".add");
  await column.hover();
  const last = column.locator(".block").last();
  const checkPosition = async () => {
    const block = (await last.boundingBox())!;
    const button = (await add.boundingBox())!;
    const col = (await column.boundingBox())!;
    expect(button.x).toBeGreaterThanOrEqual(block.x + block.width - 1);
    expect(button.x + button.width).toBeLessThanOrEqual(col.x + col.width + 1);
    expect(button.y).toBeGreaterThanOrEqual(block.y);
    expect(button.y + button.height).toBeLessThanOrEqual(
      block.y + block.height,
    );
  };
  await checkPosition();
  await add.click();
  await expect(column.locator(".block")).toHaveCount(3);
  await page.setViewportSize({ width: 800, height: 720 });
  await checkPosition();
});
