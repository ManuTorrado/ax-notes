import { test, expect } from "@playwright/test";
import { mockDesktop } from "../../testing/mock-desktop";
test("install Git and update the editor from Tauri", async ({ page }) => {
  await mockDesktop(page);
  await page.goto("http://localhost:5173");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Plugins" }).click();
  await page.getByRole("button", { name: "Install Git" }).click();
  await page.getByLabel("Git repository").fill("/tmp/test.git");
  await page.getByRole("button", { name: "Sync now" }).click();
  await expect(page.getByText(/Sync complete/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".title")).toHaveValue("From Git");
  await page.reload();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Plugins" }).click();
  await expect(page.getByLabel("Git repository")).toHaveValue("/tmp/test.git");
});
