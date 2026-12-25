export async function mockDesktop(page: import("@playwright/test").Page) {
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
                  { id: "b", text: "Text", kind: 0, col: 0, done: false },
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
        if (cmd === "load_plugins")
          return JSON.parse(sessionStorage.getItem("plugins") || "[]");
        if (cmd === "save_plugins") {
          sessionStorage.setItem("plugins", JSON.stringify(args.plugins));
          return;
        }
        if (cmd === "ask_agent") return args.agent + " received " + args.prompt;
        if (cmd === "sync_git") {
          if (args.remote !== "/tmp/test.git") throw Error("Wrong destination");
          const docs = JSON.parse(sessionStorage.getItem("db")!);
          docs[0].title = "From Git";
          sessionStorage.setItem("db", JSON.stringify(docs));
          return 0;
        }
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
}
