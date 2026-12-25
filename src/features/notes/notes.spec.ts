import { test, expect } from "@playwright/test";
import { mockDesktop } from "../../testing/mock-desktop";
test("migrate existing notes and serialize Tauri writes", async ({ page }) => {
  await mockDesktop(page);
  await page.goto("http://localhost:5173");
  await expect(page.locator(".title")).toHaveValue("Original");
  await page.locator(".title").fill("Migrated");
  await page.locator("textarea").pressSequentially(" changed");
  await expect(page.getByText("Saved to SQLite")).toBeVisible();
  await page.reload();
  await expect(page.locator(".title")).toHaveValue("Migrated");
  await expect(page.locator("textarea")).toHaveValue(/changed/);
  expect(await page.evaluate(() => localStorage.getItem("ax-v1"))).toContain(
    "Original",
  );
});
test("delete a sidebar page and keep the active page", async ({ page }) => {
  await page.goto("http://localhost:5173");
  const sidebar = page.locator("aside");
  await sidebar.getByText("New page").click();
  await page.locator(".title").fill("Second");
  const first = sidebar.getByText("Linear algebra");
  await first.click({ button: "right" });
  await page.keyboard.press("Escape");
  await expect(first).toBeVisible();
  await first.click({ button: "right" });
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(first).toHaveCount(0);
  await expect(page.locator(".title")).toHaveValue("Second");
  await page.reload();
  await sidebar.getByText("Second").click({ button: "right" });
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.locator(".title")).toHaveValue("");
  await page.reload();
  await expect(sidebar.getByText("Untitled")).toBeVisible();
  await expect(sidebar.locator("ax-page-tree").getByRole("button")).toHaveCount(1);
});
test("navigate the page tree and delete a page without losing descendants", async ({
  page,
}) => {
  await page.goto("http://localhost:5173");
  const side = page.locator("aside");
  const title = page.locator(".title");
  await side.getByText("New page").click();
  await title.fill("Course");
  await title.press("Enter");
  await page.keyboard.type("/Page");
  await expect(page.locator("textarea")).toHaveValue("/Page", {
    timeout: 1000,
  });
  await page.keyboard.press("Enter");
  await expect(title).toHaveValue("");
  await title.fill("Class");
  await title.press("Enter");
  await page.keyboard.type("/page");
  await page.getByRole("button", { name: "Page", exact: true }).click();
  await title.fill("Exercise");
  await expect(side.locator("ul ul ul").getByText("Exercise")).toBeVisible();
  await page.locator("header .parent").click();
  await expect(title).toHaveValue("Class");
  await title.fill("Unit");
  await page.reload();
  await side.getByLabel("Collapse Course").click();
  await expect(side.getByText("Unit")).toBeHidden();
  await side.getByLabel("Expand Course").click();
  await side.getByText("Course").click();
  await page.locator(".page-link").getByText("Unit").click();
  await expect(title).toHaveValue("Unit");
  await side.getByText("Unit").click({ button: "right" });
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(title).toHaveValue("Course");
  await expect(page.locator(".page-link")).toHaveCount(0);
  await page.reload();
  await side.getByText("Exercise").click();
  await expect(title).toHaveValue("Exercise");
  await expect(side.locator("ul ul")).toHaveCount(0);
});
test("persist and remove subpage emoji", async ({ page }) => {
  await page.goto("http://localhost:5173");
  await page.getByText("New page").click();
  await page.locator("textarea").fill("/page");
  await page.keyboard.press("Enter");
  await page.locator(".title").fill("Ideas");
  const picker = page.getByRole("button", { name: "Change page emoji" });
  await picker.click();
  await page.getByRole("button", { name: "💡" }).click();
  await expect(page.locator("aside")).toContainText("💡");
  await page.reload();
  await page.locator("aside").getByText("Untitled").click();
  await expect(page.locator(".page-link")).toContainText("💡");
  await page.locator(".page-link").click();
  await picker.click();
  await page.getByLabel("Other emoji").fill("👩🏽‍💻");
  await page.getByText("Use emoji").click();
  await expect(picker).toHaveText("👩🏽‍💻");
  await picker.click();
  await page.getByText("Remove emoji").click();
  await expect(picker.locator("svg")).toHaveCount(1);
});
