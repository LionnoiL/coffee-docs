// Етап 2 — «Склад»: приходи, списання, інвентаризація, замовлення, переміщення.
const API = `http://localhost:${process.env.DEMO_PORT || 8013}/api`;
module.exports = async (b, { open, h, PHONE }) => {
  const x = h(await open(b));
  const { p, step } = x;
  const text = async (label) => console.log(`   [${label}]`, (await x.card().innerText()).replace(/\s*\n+\s*/g, " | ").slice(0, 700));
  const tab = async (name) => { await p.getByRole("tab", { name, exact: true }).first().click(); await x.wait(900); };
  const line = async (name, qty, price) => {
    await x.card().locator(".ant-select").filter({ hasText: /Додати/ }).first().click();
    await p.keyboard.type(name, { delay: 12 }); await x.wait(900);
    await p.locator(".ant-select-item-option:visible").filter({ hasText: name }).first().click(); await x.wait(400);
    // Курсор сам стає в кількість нового рядка.
    if (qty != null) await p.keyboard.type(String(qty));
    if (price != null) await x.card().getByLabel("Ціна", { exact: true }).last().fill(String(price));
    await x.wait(200);
  };
  const save = async (post) => {
    await x.card().getByRole("button", { name: post ? "Зберегти й провести" : "Зберегти", exact: true }).click();
    await x.wait(1400); await x.say();
  };
  const closeAll = async () => {
    for (let i = 0; i < 3 && (await p.locator(".ant-modal:visible").count()); i++) {
      await p.locator(".ant-modal-close:visible").last().click(); await x.wait(500);
    }
  };
  const docs = async () => { await x.go("/stock?tab=documents"); await p.reload(); await x.wait(1300); };

  await x.go("/"); await x.login("admin", "demo-docs");
  await step("balances", async () => {
    await x.go("/stock"); await x.shot("stock-balances");
    console.log("   вкладки:", (await p.getByRole("tab").allInnerTexts()).join(", "));
  });
  await step("ingredient", async () => {
    await tab("Сировина"); await x.shot("ingredients");
    await p.getByRole("button", { name: "Створити" }).first().click(); await x.wait(700); await text("сировина");
    await x.field("Назва").locator("input").fill("Кориця мелена"); await x.shot("ingredient-new", x.card()); await closeAll();
  });
  await step("supplier", async () => {
    await tab("Постачальники"); await p.getByRole("button", { name: "Створити" }).first().click(); await x.wait(700); await text("постачальник");
    await x.field("Назва").locator("input").fill("ФОП Савчук О. М."); await x.field("Відстрочка").locator("input").fill("7");
    await x.shot("supplier-new", x.card()); await closeAll();
  });
  await step("receipt", async () => {
    await docs(); await p.getByRole("button", { name: "Створити" }).first().click(); await x.wait(500);
    await x.shot("doc-kinds"); await p.keyboard.press("Escape"); await x.wait(300);
    await x.create("Надходження");
    await x.choose(x.field("Постачальник").locator(".ant-select").first(), "Коваленко");
    await x.field("№ накладної").locator("input").fill("318");
    await line("Молоко 3,2%", 12, 47); await line("Лимон", 2, 82);
    await x.wait(500); await text("прихід"); await x.shot("receipt", x.card());
    await save(true); await x.shot("receipt-posted", x.card()); await text("проведено"); await closeAll();
    await x.shot("documents");
  });
  await step("writeoff", async () => {
    await docs(); await x.create("Списання");
    await x.field("Причина списання").locator(".ant-select").first().click(); await x.wait(500);
    console.log("   причини:", (await p.locator(".ant-select-item-option:visible").allInnerTexts()).join(", "));
    await p.locator(".ant-select-item-option:visible").filter({ hasText: "Прострочка" }).click(); await x.wait(300);
    await line("Молоко 3,2%", 1); await line("Капучино", 1);
    await x.card().locator("tbody .ant-select").last().click(); await x.wait(400);
    await p.locator(".ant-select-item-option:visible").first().click();
    await x.wait(700); await text("списання"); await x.shot("writeoff", x.card()); await save(true); await text("списано"); await closeAll();
  });
  await step("inventory", async () => {
    await docs(); await x.create("Інвентаризація");
    await line("Кава в зернах", "5.9"); await line("Серветки", 510); await x.wait(1200);
    await text("інвентаризація"); await x.shot("inventory", x.card()); await save(true); await text("після"); await closeAll();
  });
  await step("production", async () => {
    await docs(); await x.create("Виробництво");
    await x.choose(x.field("Напівфабрикат").locator(".ant-select").first(), "Лимонна");
    await x.field("Кількість").locator("input").fill("2"); await text("виробництво"); await x.shot("production", x.card());
    await save(true); await text("після"); await closeAll();
  });
  await step("unpost", async () => {
    await docs(); await p.locator("tbody tr.ant-table-row:visible").first().dblclick(); await x.wait(900);
    await x.card().getByRole("button", { name: "Скасувати проведення" }).click(); await x.wait(600);
    await x.shot("unpost"); await p.keyboard.press("Escape"); await closeAll();
  });
  await step("expiry", async () => {
    await x.go("/stock?tab=expiry"); await x.shot("expiry");
    console.log("   ", (await p.locator(".ant-layout-content").innerText()).replace(/\s*\n+\s*/g, " | ").slice(0, 500));
  });
  await step("reorder", async () => {
    await x.go("/stock?tab=reorder"); await x.wait(500);
    await p.locator("thead .ant-checkbox-input:visible, .ant-checkbox-input:visible").first().check(); await x.wait(400);
    await x.shot("reorder");
    await p.locator(".ant-card").filter({ hasText: "Мінімальні залишки точки" }).getByRole("button", { name: "Створити" }).first().click(); await x.wait(700);
    await text("мінімум"); await x.shot("min-level", x.card()); await closeAll();
    await p.getByRole("button", { name: /^Створити замовлення/ }).click(); await x.wait(500);
    await p.locator(".ant-popover:visible, .ant-popconfirm:visible, .ant-modal:visible").getByRole("button", { name: "Так" }).click(); await x.wait(1300); await x.say();
  });
  await step("order", async () => {
    await docs(); await x.row("Замовлення постачальнику").dblclick(); await x.wait(900); await text("замовлення"); await x.shot("supplier-order", x.card());
    await closeAll(); // чернетка відкривається на редагування; проводимо кнопкою над списком
    await x.row("Замовлення постачальнику").click(); await x.wait(400);
    await p.locator(".ant-layout-content").getByRole("button", { name: "Провести" }).first().click(); await x.wait(500);
    await p.getByRole("button", { name: "Так", exact: true }).last().click(); await x.wait(1300); await x.say();
    await x.row("Замовлення постачальнику").dblclick(); await x.wait(900); await text("проведене");
    await x.card().getByRole("button", { name: "Створити прихід" }).click(); await x.wait(1500); await x.say(); await text("прихід із замовлення");
    await x.shot("order-receipt", x.card()); await closeAll();
  });
  await step("import", async () => {
    await docs(); console.log("   кнопки:", (await p.locator(".ant-layout-content button:visible").evaluateAll((e) => e.map((b) => b.title || b.getAttribute("aria-label") || b.innerText))).join(", "));
  });
  await step("count", async () => {
    const y = h(await open(b, PHONE));
    await y.go("/"); await y.login("admin", "demo-docs"); await y.wait(600);
    if (await y.p.getByText("оберіть точку вгорі").count()) { await y.p.locator(".app-header .ant-select").click(); await y.wait(400); await y.p.locator(".ant-select-item-option:visible").first().click(); await y.wait(600); }
    await y.shot("phone-home"); await y.p.getByRole("button", { name: /Підрахунок/ }).click(); await y.wait(1200);
    await y.shot("count-phone"); console.log("   ", (await y.p.locator("body").innerText()).replace(/\s*\n+\s*/g, " | ").slice(0, 400));
    await y.p.context().close();
  });
  await step("transfer", async () => {
    const t = await (await fetch(API + "/auth/login", { method: "POST", body: new URLSearchParams({ username: "admin", password: "demo-docs" }) })).json();
    const r = await fetch(API + "/locations", { method: "POST", body: JSON.stringify({ name: "Кав'ярня на Садовій" }),
      headers: { Authorization: `Bearer ${t.access_token}`, "Content-Type": "application/json" } });
    console.log("   друга точка:", r.status);
    await p.reload(); await x.wait(1200); await docs(); await x.create("Переміщення");
    await x.choose(x.field("Куди").locator(".ant-select").first(), "Садовій");
    await line("Стакан 250 мл", 50); await line("Кришка", 50); await text("переміщення");
    await x.shot("transfer", x.card()); await save(true); await text("після"); await closeAll();
  });
};
