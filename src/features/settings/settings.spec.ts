import { test, expect } from "@playwright/test";
test("change settings and close the dialog", async ({ page }) => {
  await page.goto("http://localhost:5173");
  const button = page.getByRole("button", { name: "Settings" });
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await button.click();
  const bounds = await dialog.boundingBox();
  expect(bounds!.width).toBeGreaterThan(page.viewportSize()!.width * 0.7);
  expect(bounds!.height).toBeGreaterThan(page.viewportSize()!.height * 0.7);
  await page.mouse.click(bounds!.x + 30, bounds!.y + bounds!.height - 25);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Plugins" }).click();
  await expect(dialog.getByText("No plugins installed")).toBeVisible();
  await expect(dialog.getByRole("checkbox")).toHaveCount(0);
  await dialog.getByRole("button", { name: "General" }).click();
  await dialog.getByRole("checkbox").uncheck();
  await expect(page.locator("aside")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
  await button.click();
  await dialog.getByRole("button", { name: "Close" }).click();
  await button.click();
  await page.mouse.click(10, 10);
  await expect(dialog).toBeHidden();
});

test("English defaults, live Spanish UI and persistent language preference", async ({
  page,
}) => {
  await page.goto("http://localhost:5173");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByText("New page").click();
  await page.locator(".title").fill("Mi nota");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("combobox", { name: "Language" }).selectOption("es");
  await expect(
    page.getByRole("dialog", { name: "Configuración" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Nueva página")).toBeVisible();
  await expect(page.locator(".title")).toHaveValue("Mi nota");
  await expect(page.getByText("Guardado en navegador")).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await page.getByText("Mi nota").click();
  const input = page.locator("textarea").first();
  await input.fill("/task");
  await expect(page.getByRole("button", { name: "Tarea" })).toBeVisible();
  await page.getByRole("button", { name: "Configuración" }).click();
  await expect(page.getByRole("combobox")).toHaveValue("es");
  await page.getByRole("combobox").selectOption("en");
  await page.keyboard.press("Escape");
  await expect(input).toHaveValue("/task");
  await input.fill("/tarea");
  await expect(page.getByRole("button", { name: "Task" })).toBeVisible();
});
