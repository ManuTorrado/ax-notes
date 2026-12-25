import { test, expect } from "@playwright/test";

test("switch, install, persist and uninstall themes", async ({ page }) => {
  const open = async () => {
    await page.getByRole("button", { name: "Settings" }).click();
    await page.getByRole("button", { name: "Themes" }).click();
  };
  await page.goto("http://localhost:5173");
  await open();
  const radio = (name: string) => page.getByRole("radio", { name });
  await expect(radio("Light")).toBeChecked();
  await radio("Dark").check();
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(24, 24, 32)",
  );
  const input = page.locator("ax-theme-manager input[type=file]");
  await input.setInputFiles("examples/meeting.json");
  await expect(page.getByRole("alert")).toHaveText("Invalid theme file.");
  await expect(radio("Dark")).toBeChecked();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Install theme" }).click();
  await (await chooser).setFiles("examples/ocean.theme.json");
  await expect(radio("Océano")).toBeChecked();
  await input.setInputFiles("examples/ocean.theme.json");
  await expect(page.getByRole("alert")).toHaveText("Theme already installed.");
  await page.reload();
  await open();
  await expect(radio("Océano")).toBeChecked();
  await expect(page.getByRole("dialog")).toHaveCSS(
    "background-color",
    "rgb(16, 37, 48)",
  );
  await page.getByRole("button", { name: "Uninstall Océano" }).click();
  await expect(radio("Light")).toBeChecked();
  await expect(radio("Océano")).toHaveCount(0);
});
