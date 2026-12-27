// Етап 7 — «Налаштування»: точка, робочі місця, платники, обладнання, бекап, сповіщення, журнал дій.
module.exports = async (b, { open, h }) => {
  const x = h(await open(b));
  const { p, step } = x;
  const text = async (l) => console.log(`   [${l}]`, (await x.card().innerText()).replace(/\s*\n+\s*/g, " | ").slice(0, 900));
  const page = async (l) => console.log(`   {${l}}`, (await p.locator(".ant-layout-content").last().innerText()).replace(/\s*\n+\s*/g, " | ").slice(0, 900));
  const tab = async (name) => { await p.getByRole("tab", { name, exact: true }).last().click(); await x.wait(900); };
  const set = async (name) => { await x.go("/settings"); await p.getByRole("tab", { name, exact: true }).first().click(); await x.wait(900); };
  const add = async () => { await p.getByRole("button", { name: "Створити" }).first().click(); await x.wait(900); };
  const close = async () => { await p.keyboard.press("Escape"); await x.wait(500); };
  await x.go("/"); await x.login("admin", "demo-docs");
  await step("location", async () => {
    await set("Точки"); await page("точки"); await x.row("Ранок").dblclick(); await x.wait(900); await text("точка"); await x.shot("location", x.card()); await close();
    await x.row("Ранок").click(); await x.wait(300); await p.getByRole("button", { name: "Дії" }).or(p.locator(".ant-layout-content button:has(.anticon-qrcode), .ant-layout-content button:has(.anticon-more)")).first().click(); await x.wait(700);
    const it = p.locator(".ant-dropdown-menu-item:visible").filter({ hasText: "QR-меню" }); if (await it.count()) { await it.click(); await x.wait(900); }
    await text("qr"); await x.shot("qr-menu", x.card()); await close();
  });
  await step("register", async () => {
    await set("Робочі місця"); await page("робочі місця"); await x.shot("registers");
    await x.row("Каса 1").dblclick(); await x.wait(1000); await text("місце"); await x.shot("register-main", x.card());
    await tab("Обладнання"); await text("прро"); await x.shot("register-prro", x.card());
    await tab("Термінал"); await x.shot("register-terminal", x.card());
    await tab("Принтер"); await text("принтер"); await x.shot("register-printer", x.card());
    await tab("Дисплей покупця"); await x.shot("register-display", x.card()); await close();
  });
  await step("register-new", async () => {
    await set("Робочі місця"); await add(); await p.getByRole("tab", { name: "Основні" }).last().click(); await x.wait(500); await text("нове місце"); await x.field(/^Назва/).locator("input").first().fill("Каса 2"); await x.shot("register-new", x.card()); await close();
  });
  await step("taxpayer", async () => { await set("Платники (ФОП)"); await page("платники"); await add(); await text("платник"); await x.shot("taxpayer", x.card()); await close(); });
  await step("tax", async () => { await set("Податкові групи"); await page("групи"); await x.shot("tax-groups"); });
  await step("general", async () => {
    await set("Загальні"); await page("точка"); await x.shot("general");
    for (const t of ["Каса", "Товари й склад"]) { await tab(t); await page(t); await x.shot(t === "Каса" ? "general-pos" : "general-stock"); }
  });
  await step("backup", async () => { await set("Бекап"); await page("бекап"); await x.shot("backup"); await tab("Копії"); await page("копії"); await x.shot("backup-list"); });
  // Бот вигаданий (подвійне «_» Telegram не дозволяє, тож QR нікуди не веде): рядки пишемо просто в базу демо, назовні нічого не йде (токен не розшифрується).
  const sql = (q) => require("child_process").execFileSync("docker", ["exec", `coffee-docs${process.env.DEMO_PORT.slice(3)}-db`, "psql", "-qU", "coffee", "-v", "ON_ERROR_STOP=1", "-c", q]);
  await step("telegram", async () => {
    sql("update app_settings set telegram_bot='ranok__bot', telegram_token_enc='demo', telegram_last_error=null");
    sql(`insert into telegram_recipient (employee_id, chat_id, chat_name, events) select id, 1, 'Олена (@olena_ranok)', '["daily","negative","fiscal","return","low_stock","backup_error"]' from employee where username='admin'`);
    await set("Сповіщення"); await page("сповіщення"); await x.shot("telegram");
    await p.getByRole("button", { name: "Прив'язати інший чат" }).click(); await x.wait(1200); await x.shot("telegram-link", p.locator(".ant-modal:visible").last()); await close();
  });
  await step("scanner", async () => { await set("Сканер"); await page("сканер"); await x.shot("scanner"); });
  await step("license", async () => { await set("Ліцензія"); await page("ліцензія"); });
  await step("audit", async () => { await x.go("/audit"); await page("журнал"); await x.shot("audit"); await p.locator("tbody tr.ant-table-row:visible").nth(1).dblclick(); await x.wait(800); await text("запис"); await x.shot("audit-item", x.card()); });
};
