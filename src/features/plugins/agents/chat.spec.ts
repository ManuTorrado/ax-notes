import { test, expect } from "@playwright/test";
import { mockDesktop } from "../../../testing/mock-desktop";
test("Agents floats above the editor and keeps separate resumable chats", async ({
  page,
}) => {
  await mockDesktop(page);
  await page.goto("http://localhost:5173");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Settings").click();
  await button("Plugins").click();
  await button("Install Agents").click();
  await page.getByLabel("Enable Agents").waitFor();
  await page.keyboard.press("Escape");
  const position = await button("Ask agent").boundingBox();
  const viewport = page.viewportSize()!;
  expect(position!.x + position!.width).toBeCloseTo(viewport.width - 20);
  expect(position!.y + position!.height).toBeCloseTo(viewport.height - 20);
  await button("Ask agent").click();
  await page.getByLabel("Prompt").fill("Hello");
  await button("Send").click();
  await expect(page.locator("output")).toHaveText("codex received Hello");
  await page.getByRole("combobox").selectOption("claude");
  await page.getByLabel("Prompt").fill("Hello");
  await button("Add page text").click();
  await button("Send").click();
  await expect(page.locator("output")).toHaveText(
    "claude received Hello Original Text",
  );
  await expect(page.locator(".block")).toHaveCount(1);
  await button("Append answer").click();
  await expect(page.locator(".block")).toHaveCount(2);
  await button("Close").click();
  await button("Ask agent").click();
  await expect(page.locator("output")).toHaveCount(1);
  await button("New chat").click();
  await expect(page.locator("output")).toHaveCount(0);
  await page.getByLabel("Prompt").fill("Second");
  await page.getByLabel("Prompt").press("Enter");
  await expect(page.locator("output")).toHaveText("claude received Second");
  await page.reload();
  await button("Ask agent").click();
  await button("History").click();
  await page.getByRole("button", { name: /Hello Original Text/ }).click();
  await page.getByLabel("Prompt").fill("Next");
  await button("Send").click();
  await expect(page.locator("output")).toHaveCount(2);
  await expect(page.locator("output").last()).toContainText(
    "Assistant: claude received Hello",
  );
  await button("History").click();
  page.once("dialog", (d) => d.accept());
  await button("Delete chat").first().click();
  await expect(button("Delete chat")).toHaveCount(1);
  await button("Close").click();
  await button("Settings").click();
  await button("Plugins").click();
  await page.getByLabel("Enable Agents").click();
  await page.keyboard.press("Escape");
  await expect(button("Ask agent")).toHaveCount(0);
});

test("MCP requests one decision per read or append", async ({ page }) => {
  await mockDesktop(page);
  await page.goto("http://localhost:5173");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Settings").click();
  await button("Plugins").click();
  await button("Install Agents").click();
  await page.getByLabel("Enable Agents").waitFor();
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    const w = window as any;
    const original = w.__TAURI_INTERNALS__.invoke;
    const results: any[] = [];
    let next: () => void;
    w.__TAURI_INTERNALS__.invoke = async (cmd: string, args: any) => {
      if (cmd === "ask_agent") {
        for (const tool of [
          "read_page",
          "read_page",
          "append_page",
          "append_page",
        ]) {
          await new Promise<void>((resolve) => {
            next = resolve;
            args.access.onmessage({
              id: String(results.length),
              tool,
              text: tool === "append_page" ? "Proposed block" : "",
            });
          });
        }
        return JSON.stringify(results);
      }
      if (cmd === "resolve_page_access") {
        results.push(args.result);
        next();
        return true;
      }
      return original(cmd, args);
    };
  });
  await button("Ask agent").click();
  await page.getByLabel("Prompt").fill("Use tools");
  await button("Send").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("pre")).toHaveText("Original Text");
  await button("Deny").click();
  await button("Allow once").click();
  await expect(dialog.locator("pre")).toHaveText("Proposed block");
  await page.keyboard.press("Escape");
  await expect(page.locator(".block")).toHaveCount(1);
  await button("Allow once").click();
  await expect(page.locator(".block")).toHaveCount(2);
  await expect(page.locator("output")).toHaveText(
    JSON.stringify([null, "Original\nText", null, "Block appended."]),
  );
});
