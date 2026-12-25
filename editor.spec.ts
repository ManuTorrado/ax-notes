import { test, expect } from "@playwright/test";
test("editar, mover y guardar", async ({ page }) => {
  await page.goto("http://localhost:5173");
  await page.getByText("Nueva página").click();
  await page.locator(".title").fill("Prueba");
  await page.locator("textarea").fill("/latex");
  await page.keyboard.press("Enter");
  await page.locator("textarea").fill("x^2");
  await page.locator(".layout").click();
  await page.getByText("2 columnas").click();
  await page.locator(".handle").dragTo(page.locator(".empty"));
  await page.reload();
  await page.getByText("Prueba").click();
  await expect(page.locator(".col").last().locator(".katex")).toHaveCount(1, {
    timeout: 3000,
  });
});
test("seleccionar y mover dos bloques", async ({ page }) => {
  await page.goto("http://localhost:5173");
  const first = page.locator(".row").nth(1).locator(".col").first();
  const rect = await first.boundingBox();
  const { x, y } = rect!;
  await page.mouse.move(x - 36, y + 5);
  await page.mouse.down();
  await page.mouse.move(x + 90, y + 56, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(".selected")).toHaveCount(2);
  await page
    .locator(".selected .handle")
    .first()
    .dragTo(page.locator(".row").first().locator(".block"));
  await expect(page.locator(".row").first().locator(".block")).toHaveCount(3);
  await page.keyboard.press("Escape");
  await expect(page.locator(".selected")).toHaveCount(0);
});
test("rotar, separar y eliminar columnas vacías", async ({ page }) => {
  await page.goto("http://localhost:5173");
  const r = page.locator(".row").first();
  await r.locator(".layout").click();
  await page.getByText("3 columnas").click();
  const { x, y } = (await r.locator(".empty").first().boundingBox())!;
  await page.mouse.move(x + 8, y + 6);
  await page.mouse.down();
  await page.mouse.move(x + 70, y + 30, { steps: 4 });
  await page.mouse.up();
  await expect(r.locator(".chosen .empty")).toHaveCount(1);
  await page.getByTitle("Rotar a la izquierda").click();
  await expect(r.locator(".col").first()).toHaveClass(/chosen/);
  await page.getByText("Separar", { exact: true }).click();
  await expect(page.locator(".row").nth(1).locator("textarea")).toHaveValue("");
  await r.locator(".pick").last().click();
  await page.getByText("Eliminar", { exact: true }).click();
  await page.reload();
  await expect(r.locator(".col")).toHaveCount(1);
  await expect(r.locator("textarea")).toHaveValue(/Apuntes/);
});
test("Markdown H1 y navegación entre líneas y bloques", async ({ page }) => {
  await page.goto("http://localhost:5173");
  await page.getByText("Nueva página").click();
  await page.locator(".title").fill("Navegación");
  const first = page.locator("textarea").first();
  await first.click();
  await page.keyboard.type("# hola");
  await expect(page.locator(".k4 textarea")).toHaveValue("hola");
  await page.keyboard.press("Enter");
  const second = page.locator("textarea").nth(1);
  await second.fill("uno\ndos");
  await page.keyboard.press("ArrowUp");
  await expect(second).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(first).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(second).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("textarea").nth(2)).toBeFocused();
  await page.reload();
  await page.getByText("Navegación").click();
  await expect(page.locator(".k4 textarea")).toHaveValue("hola");
});
test("atajos Markdown por bloque y formato en línea", async ({ page }) => {
  await page.goto("http://localhost:5173");
  await page.getByText("Nueva página").click();
  const input = page.locator("textarea").first();
  await input.click();
  for (const [prefix, kind] of [
    ["##", 1],
    ["###", 5],
    ["####", 6],
    ["#####", 7],
    ["######", 8],
    [">", 9],
    ["-", 10],
    ["1.", 11],
    ["- [x]", 2],
    ["```", 12],
  ] as const) {
    await page.keyboard.type(prefix + " hola");
    await expect(page.locator(".k" + kind + " textarea")).toHaveValue("hola", {
      timeout: 1500,
    });
    await input.fill("");
    await page.keyboard.press("Backspace");
  }
  await input.fill("/h2");
  await page.keyboard.press("Enter");
  await expect(page.locator(".k1 textarea")).toHaveCount(1);
  await page.keyboard.press("Backspace");
  await input.fill("**hola** y *mundo* con ~~tachado~~");
  await page.keyboard.press("Enter");
  await expect(page.locator("ax-markdown strong")).toHaveText("hola");
  await expect(page.locator("ax-markdown em")).toHaveText("mundo");
  await expect(page.locator("ax-markdown s")).toHaveText("tachado");
  await page.keyboard.type("---");
  await page.keyboard.press("Enter");
  await expect(page.locator("hr")).toHaveCount(1);
});
test("código, tabla y menú de formatos", async ({ page }) => {
  await page.goto("http://localhost:5173");
  await page.getByText("Nueva página").click();
  const first = page.locator("textarea").first();
  await first.fill("```ts");
  await page.keyboard.press("Enter");
  await page.keyboard.type("# literal");
  await expect(page.locator(".k12 textarea")).toHaveValue("# literal");
  await page.keyboard.press("Enter");
  await page.locator("textarea").last().fill("| A | B |\n|---|---|\n| 1 | 2 |");
  await page.keyboard.press("Enter");
  await expect(page.locator("ax-markdown td")).toHaveCount(2);
  await page.locator("textarea").last().fill("/h3");
  await page.getByRole("button", { name: "Título H3" }).click();
  await expect(page.locator(".k5 textarea")).toBeFocused();
});
test("LaTeX inline, delimitadores y bloque independiente", async ({ page }) => {
  await page.goto("http://localhost:5173");
  await page.getByText("Nueva página").click();
  const input = page.locator("textarea").first();
  await input.click();
  await page.keyboard.type("$$ x^2 $$ y **otra** $$\\frac{a}{b}$$");
  const preview = page.locator("ax-markdown");
  await expect(preview).toBeVisible();
  await expect(preview.locator(".katex")).toHaveCount(2);
  await expect(preview.locator(".katex-display")).toHaveCount(0);
  await input.fill("Antes $$a+b$$ después `$$literal$$` y $$sin cerrar");
  await page.keyboard.press("Enter");
  await expect(preview.locator(".katex")).toHaveCount(1);
  await expect(preview.locator("code")).toHaveText("$$literal$$");
  await page.keyboard.type("$$");
  await page.keyboard.press("Enter");
  await expect(page.locator(".math textarea")).toBeFocused();
});
test("importación inicial y escrituras ordenadas por la interfaz Tauri", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.isTauri = true;
    if (!localStorage.getItem("ax-v1"))
      localStorage.setItem(
        "ax-v1",
        JSON.stringify([
          {
            id: "p",
            title: "Original",
            rows: [
              {
                id: "r",
                cols: 1,
                items: [
                  { id: "b", text: "Texto", kind: 0, col: 0, done: false },
                ],
              },
            ],
          },
        ]),
      );
    w.__TAURI_INTERNALS__ = {
      metadata: {
        currentWindow: { label: "main" },
        currentWebview: { label: "main" },
      },
      transformCallback: () => 1,
      invoke: async (cmd: string, args: any) => {
        if (cmd === "plugin:event|listen") return 1;
        if (cmd === "load_pages")
          return JSON.parse(sessionStorage.getItem("db") || "[]");
        if (cmd === "save_pages") {
          await new Promise((resolve) => setTimeout(resolve, 30));
          const docs = JSON.parse(sessionStorage.getItem("db") || "[]");
          for (const p of args.pages) {
            const index = docs.findIndex((d: any) => d.id === p.id);
            if (index === -1) docs.push(p);
            else docs[index] = p;
          }
          sessionStorage.setItem("db", JSON.stringify(docs));
          return;
        }
        throw Error(cmd);
      },
    };
  });
  await page.goto("http://localhost:5173");
  await expect(page.locator(".title")).toHaveValue("Original");
  await page.locator(".title").fill("Migrada");
  await page.locator("textarea").pressSequentially(" cambiado");
  await expect(page.getByText("Guardado en SQLite")).toBeVisible();
  await page.reload();
  await expect(page.locator(".title")).toHaveValue("Migrada");
  await expect(page.locator("textarea")).toHaveValue(/cambiado/);
  expect(await page.evaluate(() => localStorage.getItem("ax-v1"))).toContain(
    "Original",
  );
});
