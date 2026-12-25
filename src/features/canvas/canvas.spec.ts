import { test, expect } from "@playwright/test";

test("write with pressure, erase, undo and reopen a canvas", async ({
  page,
}) => {
  await page.goto("http://localhost:5173");
  await page.getByText("New page").click();
  await page.locator(".title").fill("Sketch");
  await page.locator("textarea").fill("/lienzo");
  await page.keyboard.press("Enter");
  const canvas = page.locator("ax-canvas canvas");
  await expect(canvas).toBeVisible();
  const { x, y, width, height } = (await canvas.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  for (const [type, offset, force] of [
    ["mousePressed", -60, 0.1],
    ["mouseMoved", 60, 0.9],
    ["mouseReleased", 60, 0],
  ] as const) {
    await client.send("Input.dispatchMouseEvent", {
      type,
      x: x + width / 2 + offset,
      y: y + height / 2,
      pointerType: "pen",
      force,
      button: "left",
      buttons: force ? 1 : 0,
    });
  }
  const pixel = () =>
    canvas.evaluate(
      (c) =>
        (c as HTMLCanvasElement).getContext("2d")!.getImageData(1000, 600, 1, 1)
          .data[3],
    );
  await expect.poll(pixel).toBeGreaterThan(0);
  const points = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("ax-v1")!).at(-1).rows[0].items[0]
        .strokes[0].points,
  );
  expect(points[0][2]).toBeLessThan(points.at(-1)[2]);
  await page.getByTitle("Eraser", { exact: true }).click();
  await page.mouse.click(x + width / 2, y + height / 2);
  await expect.poll(pixel).toBe(0);
  await page.getByTitle("Undo", { exact: true }).click();
  await expect.poll(pixel).toBeGreaterThan(0);
  await page.getByTitle("Redo", { exact: true }).click();
  await expect.poll(pixel).toBe(0);
  await page.getByTitle("Undo", { exact: true }).click();
  await page.getByTitle("Continue below").click();
  await expect(page.locator("textarea")).toBeFocused();
  await page.reload();
  await page.getByText("Sketch").click();
  await expect.poll(pixel).toBeGreaterThan(0);
});

test("canvas shortcuts undo ink, paste, movement and copy the selected image", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("http://localhost:5173");
  await page.getByText("New page").click();
  await page.locator(".title").fill("Pictures");
  await page.locator("textarea").fill("/canvas");
  await page.keyboard.press("Enter");
  const canvas = page.locator("ax-canvas canvas");
  const images = page.locator("ax-canvas img");
  await canvas.click({ position: { x: 30, y: 30 } });
  const undo = page.getByTitle("Undo", { exact: true });
  await expect(undo).toBeEnabled();
  await page.keyboard.press("Control+z");
  await expect(undo).toBeDisabled();
  await page.keyboard.press("Control+y");
  await expect(undo).toBeEnabled();
  await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 140;
    c.height = 80;
    c.getContext("2d")!.fillRect(0, 0, 140, 80);
    const blob = await new Promise<Blob>((resolve) =>
      c.toBlob((blob) => resolve(blob!)),
    );
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
  });
  await page.keyboard.press("Control+v");
  await expect(images).toBeVisible();
  const original = (await images.boundingBox())!;
  const left = () =>
    images.first().evaluate((el) => el.getBoundingClientRect().left);
  await page.mouse.move(original.x + 10, original.y + 10);
  await page.mouse.down();
  await page.mouse.move(original.x + 150, original.y + 20, { steps: 6 });
  await page.mouse.up();
  await expect.poll(left).toBeCloseTo(original.x + 140, 0);
  await page.keyboard.press("Control+z");
  await expect.poll(left).toBeCloseTo(original.x, 0);
  await page.keyboard.press("Control+z");
  await expect(images).toHaveCount(0);
  await page.keyboard.press("Control+y");
  await page.keyboard.press("Control+y");
  await expect.poll(left).toBeCloseTo(original.x + 140, 0);
  await page.evaluate(() => navigator.clipboard.writeText("reset"));
  await page.keyboard.press("Control+c");
  await expect
    .poll(() =>
      page.evaluate(async () => (await navigator.clipboard.read())[0]?.types),
    )
    .toContain("image/png");
  await page.keyboard.press("Control+v");
  await expect(images).toHaveCount(2);
  await page.keyboard.press("Control+z");
  await expect(images).toHaveCount(1);
  await page.reload();
  await page.locator("aside").getByText("Pictures").click();
  await expect(images).toBeVisible();
  await expect.poll(left).toBeCloseTo(original.x + 140, 0);
});
