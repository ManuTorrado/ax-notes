import { test, expect } from "@playwright/test";

test("search notes from the editor by title and content", async ({ page }) => {
  await page.goto("http://localhost:5173");
  const create = page.getByText("New page");
  const title = page.locator(".title");
  await create.click();
  await title.fill("Apuntes");
  await page.locator("textarea").fill("Introducción a la mecánica");
  await create.click();
  await title.fill("Mecánica clásica");
  await page.keyboard.press("Control+p");
  const search = page.getByRole("combobox", { name: "Search notes" });
  await expect(search).toBeFocused();
  await search.fill("MECANICA");
  const results = page.getByRole("option");
  await expect(results).toHaveCount(2);
  await expect(results.first()).toContainText("Mecánica clásica");
  await search.press("ArrowDown");
  await search.press("Enter");
  await expect(title).toHaveValue("Apuntes");
  await page.locator("textarea").press("Control+p");
  await expect(search).toHaveValue("");
  await search.fill("no-match-xyz");
  await expect(page.getByText("No matching notes")).toBeVisible();
  await search.press("Escape");
  await expect(search).toBeHidden();
  await expect(page.locator("textarea")).toBeFocused();
});

test("sidebar opens the same search dialog as Ctrl+P", async ({ page }) => {
  await page.goto("http://localhost:5173");
  const trigger = page.getByRole("button", { name: "Search notes" });
  await trigger.click();
  const search = page.getByRole("combobox", { name: "Search notes" });
  await expect(search).toBeFocused();
  await search.fill("algebra");
  await expect(page.getByRole("option")).toHaveCount(1);
  await search.press("Escape");
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Control+p");
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("");
});
