// Етап 6 — «Персонал»: ролі, співробітники, графік, табель, зарплата. Потрібна історія (HISTORY=1).
module.exports = async (b, { open, h }) => {
  const x = h(await open(b));
  const { p, step } = x;
  const text = async (l) => console.log(`   [${l}]`, (await x.card().innerText()).replace(/\s*\n+\s*/g, " | ").slice(0, 1100));
  const page = async (l) => console.log(`   {${l}}`, (await p.locator(".ant-layout-content").last().innerText()).replace(/\s*\n+\s*/g, " | ").slice(0, 900));
  const save = async () => { await x.card().getByRole("button", { name: "Зберегти", exact: true }).click(); await x.wait(1300); await x.say(); };
  const add = async () => { await p.getByRole("button", { name: "Створити" }).first().click(); await x.wait(900); };
  const pick = async (label, value) => { await x.choose(x.field(label).locator(".ant-select").first(), value); };
  const fill = async (label, v) => { await x.field(label).locator("input").first().fill(v); };
  const act = async (name) => { // пункт меню «Створити» або «Дії»
    for (const btn of await p.locator(".ant-layout-content button.ant-dropdown-trigger:visible").all()) {
      await btn.click(); await x.wait(400);
      const it = p.locator(".ant-dropdown-menu-item:visible").filter({ hasText: name }).first();
      if (await it.count()) { await it.click(); await x.wait(900); return; }
      await p.keyboard.press("Escape"); await x.wait(300);
    }
    await p.locator(".ant-layout-content").getByRole("button", { name }).first().click(); await x.wait(900);
  };
  await x.go("/"); await x.login("admin", "demo-docs");
  await step("role", async () => {
    await x.go("/roles"); await page("ролі"); await add(); await text("роль");
    await fill("Назва", "Старший бариста");
    await x.shot("role-new", x.card()); await p.keyboard.press("Escape"); await x.wait(500);
  });
  await step("role-barista", async () => {
    await x.go("/roles"); await x.row("Бариста").dblclick(); await x.wait(1200); await x.shot("role-barista", x.card());
    await p.keyboard.press("Escape"); await x.wait(500);
  });
  await step("employee", async () => {
    await x.go("/employees"); await add(); await text("співробітник");
    await fill("Логін", "sofia"); await fill("Ім'я", "Литвин Софія"); await x.card().locator("input[type=password]").first().fill("demo-docs-3");
    await pick("Ролі", "Бариста"); await p.keyboard.press("Escape"); await pick("Точки", "Ранок"); await p.keyboard.press("Escape"); await x.wait(300);
    await x.shot("employee-new", x.card()); await save(); await x.go("/employees"); await page("співробітники"); await x.shot("employees");
  });
  await step("schedule", async () => {
    await x.go("/timesheet"); await p.getByRole("tab", { name: "Графік" }).click(); await x.wait(900);
    for (const [i, who] of ["Литвин"].entries()) {
      await p.getByRole("button", { name: "Нова зміна" }).click(); await x.wait(700);
      await pick("Співробітник", who);
      for (const [l, v] of [["Початок", "08:00"], ["Кінець", "20:00"]]) {
        await x.field(l).locator("input").click(); await x.field(l).locator("input").fill(v); await p.keyboard.press("Enter"); await x.wait(300);
      }
      if (!i) { await text("зміна графіка"); await x.shot("schedule-new", x.card()); }
      await save();
    }
    await page("графік"); await x.shot("schedule");
  });
  await step("timesheet", async () => {
    await x.go("/timesheet"); await p.getByRole("tab", { name: /^Зміни/ }).click(); await x.wait(800); await page("табель"); await x.shot("timesheet");
    await x.row("Мельник").dblclick(); await x.wait(900); await text("зміна"); await x.shot("timesheet-edit", x.card()); await p.keyboard.press("Escape"); await x.wait(500);
    await p.getByRole("tab", { name: "За співробітниками" }).click(); await x.wait(700); await page("за співробітниками");
  });
  await step("payroll", async () => {
    await x.go("/payroll"); await page("зарплата");
    for (const who of ["Мельник", "Бондар"]) {
      await x.row(who).dblclick(); await x.wait(1000); if (who === "Мельник") await text("схема");
      await fill("Ставка за зміну", "700"); await fill("% від продажів", "3");
      if (who === "Мельник") await x.shot("payroll-scheme", x.card()); await save();
    }
    await x.row("Мельник").click(); await x.wait(400);
    await act("Премія або штраф"); await text("премія"); await fill("Сума", "500"); await fill("Коментар", "Навчання новачка"); await x.shot("payroll-bonus", x.card()); await save();
    await x.row("Мельник").click(); await x.wait(400);
    await act("Виплатити"); await text("виплата"); await x.card().getByText("Аванс", { exact: true }).click(); await fill("Сума", "4000"); await x.shot("payroll-pay", x.card()); await save();
    await x.go("/payroll"); await page("після"); await x.shot("payroll");
  });
};
