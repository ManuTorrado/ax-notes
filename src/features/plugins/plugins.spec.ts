import { test, expect } from "@playwright/test";
test("install, use, disable and remove a plugin", async ({ page }) => {
  await page.goto("http://localhost:5173");
  const settings = page.getByRole("button", { name: "Settings" });
  const dialog = page.getByRole("dialog");
  await settings.click();
  await dialog.getByRole("button", { name: "Plugins" }).click();
  const file = dialog.locator("input[type=file]");
  await file.setInputFiles("examples/meeting.json");
  await expect(dialog.getByText("Meetings", { exact: true })).toBeVisible();
  await file.setInputFiles("examples/meeting.json");
  await expect(dialog.getByRole("alert")).toContainText("identifier");
  await page.reload();
  await page.getByText("New page").click();
  const input = page.locator("textarea").first();
  await input.fill("/follow-up");
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue("Review decisions");
  await page.keyboard.press("Enter");
  await page.locator("textarea").last().fill("/mee");
  await page.getByRole("button", { name: "/meeting" }).click();
  await expect(page.locator("textarea").last()).toHaveValue(/Participants/);
  await settings.click();
  await dialog.getByRole("button", { name: "Plugins" }).click();
  await dialog.getByRole("checkbox").click();
  await expect(dialog.getByText("Inactive")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Tab");
  await page.locator("textarea").last().fill("/mee");
  await expect(page.getByRole("button", { name: "/meeting" })).toHaveCount(0);
  await settings.click();
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await dialog.getByText("Confirm removal").click();
  await expect(dialog.getByText("No plugins installed")).toBeVisible();
  await expect(input).toHaveValue("Review decisions");
});

test("a legacy plugin with an English command name survives localization", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "ax-plugins-v1",
      JSON.stringify([
        {
          apiVersion: 1,
          id: "legacy",
          version: "1",
          name: "Legacy",
          enabled: true,
          commands: [{ name: "task", template: "Legacy template" }],
        },
      ]),
    ),
  );
  await page.goto("http://localhost:5173");
  await page.getByText("New page").click();
  const input = page.locator("textarea").first();
  await input.fill("/task");
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue("Legacy template");
});
