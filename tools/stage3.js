// Етап 3 — «Меню й акції»: позиції, модифікатори, ціни, акції, лояльність.
const path = require("path");
module.exports = async (b, { open, h }) => {
  const x = h(await open(b));
  const { p, step } = x;
  const text = async (l) => console.log(`   [${l}]`, (await x.card().innerText()).replace(/\s*\n+\s*/g, " | ").slice(0, 900));
  const save = async () => { await x.card().getByRole("button", { name: "Зберегти", exact: true }).click(); await x.wait(1300); await x.say(); };
  const add = async () => { await p.getByRole("button", { name: "Створити" }).first().click(); await x.wait(800); };
  const tab = async (name) => { await p.getByRole("tab", { name, exact: true }).last().click(); await x.wait(900); };
  const close = async () => { for (let i = 0; i < 3 && (await p.locator(".ant-modal:visible").count()); i++) { await p.locator(".ant-modal-close:visible").last().click(); await x.wait(500); } };
  const pick = async (label, value) => { await x.choose(x.field(label).locator(".ant-select").first(), value); };

  await x.go("/"); await x.login("admin", "demo-docs");
  await step("category", async () => {
    await x.go("/menu");
    await p.getByTitle("Додати категорію").click(); await x.wait(700);
    await x.field("Назва").locator("input").fill("Сезонне"); await text("категорія");
    await x.shot("category-new", x.card()); await save();
  });
  await step("product", async () => {
    await x.go("/menu"); await add();
    await x.field("Назва").locator("input").fill("Гарбузовий лате");
    await pick("Категорія", "Сезонне");
    await pick("Групи модифікаторів", "Молоко"); await p.keyboard.press("Escape");
    await x.wait(300); await text("позиція");
    await tab("Ціни");
    for (const [i, [c, n, ml, a]] of [["S", "250 мл", 250, 85], ["M", "350 мл", 350, 98]].entries()) {
      await p.getByRole("button", { name: "Додати розмір" }).click(); await x.wait(250);
      await p.getByPlaceholder("Код (S/M/L)").nth(i).fill(c); await x.card().getByPlaceholder("Назва", { exact: true }).nth(i).fill(n);
      await p.getByPlaceholder("мл", { exact: true }).nth(i).fill(String(ml)); await p.getByPlaceholder("ціна", { exact: true }).nth(i).fill(String(a));
    }
    await x.shot("product-prices", x.card());
    await tab("Техкарта"); await text("техкарта");
    const rows = [["Кава в зернах", 0.018], ["Молоко 3,2%", 0.16], ["Стакан 250", 1]];
    for (const [i, [n, q]] of rows.entries()) {
      await p.getByRole("button", { name: "Додати сировину" }).first().click(); await x.wait(300);
      await x.choose(x.card().locator(".ant-select:visible").nth(i), n);
      await x.card().getByPlaceholder("К-сть").nth(i).fill(String(q));
    }
    await x.wait(300); await x.shot("product-recipe", x.card()); await save();
  });
  await step("photo", async () => {
    await x.go("/menu"); await x.row("Гарбузовий лате").dblclick(); await x.wait(1200);
    await x.card().locator("input[type=file]").setInputFiles(path.join(__dirname, "photo.jpg")); await x.wait(1500); await x.say();
    await p.waitForTimeout(3500);
    await x.shot("product-main", x.card()); await close();
  });
  await step("list", async () => { await x.go("/menu"); await x.shot("menu"); });
  await step("modifiers", async () => {
    await x.go("/menu?tab=modifiers"); await p.getByRole("tab", { name: "Модифікатори" }).click(); await x.wait(800);
    await x.row("Молоко").dblclick(); await x.wait(1500); await text("група");
    await x.shot("modifier-group", x.card()); await tab("Техкарти"); await text("техкарти"); await x.shot("modifier-recipe", x.card()); await close();
  });
  await step("comments", async () => {
    await p.getByRole("tab", { name: "Коментарі" }).click(); await x.wait(800);
    console.log("   коментарі:", (await p.locator("tbody:visible").last().innerText()).replace(/\s*\n+\s*/g, " | ").slice(0, 300));
    await add(); await text("коментар"); await p.keyboard.press("Escape"); await x.wait(400);
  });
  await step("scheduled", async () => {
    await x.go("/menu"); await p.getByRole("tab", { name: "Заплановані ціни" }).click(); await x.wait(800);
    await add(); await text("ціна з дати");
    await pick("Позиція", "Капучино"); await x.wait(700);
    await x.field("Розмір").locator(".ant-select").click(); await x.wait(300);
    await p.locator(".ant-select-item-option:visible").first().click();
    await x.field("Нова ціна").locator("input").fill("66");
    await x.field("Діє з").locator("input").click(); await x.wait(400);
    await p.locator(".ant-picker-header-next-btn:visible").click(); await x.wait(300);
    await p.locator(".ant-picker-cell-in-view:visible").first().click(); await x.wait(400);
    await x.shot("price-scheduled", x.card()); await save();
  });
  await step("import", async () => {
    await x.go("/menu"); await p.getByRole("button", { name: /Імпорт/ }).first().click(); await x.wait(800); await text("імпорт");
    await x.shot("menu-import", x.card()); await close();
  });
  await step("promo", async () => {
    await x.go("/promotions"); await add(); await text("акція");
    await x.field("Назва").locator("input").fill("Щасливі години: кава −20 %");
    await x.field("Знижка, %").locator("input").fill("20");
    await pick("Категорії", "Кава"); await p.keyboard.press("Escape");
    for (const d of ["Пн", "Вт", "Ср", "Чт", "Пт"]) await x.card().getByText(d, { exact: true }).click();
    const t = x.field("Години дії").locator("input");
    await t.nth(0).click(); await t.nth(0).fill("15:00"); await p.keyboard.press("Enter"); await x.wait(300);
    await t.nth(1).fill("17:00"); await p.keyboard.press("Enter"); await x.wait(500);
    await x.shot("promo-new", x.card()); await save();
  });
  await step("promo2", async () => {
    await x.go("/promotions"); await add();
    await x.field("Назва").locator("input").fill("Кава + печиво за 89 ₴");
    await x.card().getByText("Комбо (набір за ціною)").click(); await x.wait(500);
    await x.field("Ціна набору").locator("input").fill("89");
    await x.choose(x.card().locator(".ant-card").nth(0).locator(".ant-select").first(), "Кава"); await p.keyboard.press("Escape");
    await x.choose(x.card().locator(".ant-card").nth(1).locator(".ant-select").nth(1), "Печиво"); await p.keyboard.press("Escape");
    await x.wait(400); await x.shot("promo-combo", x.card()); await save();
    await add(); await x.field("Назва").locator("input").fill("Промокод для друзів");
    await x.field("Знижка, %").locator("input").fill("10"); await x.field("Промокод").locator("input").fill("ranok10"); await save();
    await x.shot("promos");
  });
  await step("loyalty-settings", async () => {
    await x.go("/settings"); console.log("   налаштування:", (await p.getByRole("tab").allInnerTexts()).join(", "));
    await p.getByRole("tab", { name: "Лояльність" }).first().click(); await x.wait(900);
    await x.field("Кожен N-й").locator("input").fill("7"); await x.field("Нарахування").locator("input").fill("3");
    await x.field("Максимум оплати").locator("input").fill("50"); await x.shot("loyalty-settings");
    await p.getByRole("button", { name: "Зберегти" }).last().click(); await x.wait(1000); await x.say();
  });
  await step("customer", async () => {
    await x.go("/loyalty"); await add(); await text("учасник");
    await x.field("Телефон").locator("input").fill("0000000102"); await x.field("Ім'я").locator("input").fill("Андрій");
    await x.field("Номер картки").locator("input").fill("1002"); await x.card().getByRole("switch").click(); await x.wait(300);
    await x.shot("customer-new", x.card()); await save();
    await x.go("/loyalty"); await x.row("Ірина").click(); await x.wait(300);
    await p.getByRole("button", { name: /Коригувати бонуси/ }).click(); await x.wait(600);
    await x.field("Сума").locator("input").fill("50"); await x.field("Причина").locator("input").fill("Перенесення зі старої картки");
    await x.shot("bonus-adjust", x.card()); await save();
    await x.row("Ірина").click(); await x.wait(300);
    await p.getByRole("button", { name: /Картка та історія/ }).click(); await x.wait(1200); await text("картка учасника");
    await x.shot("customer-card", x.card()); await close(); await x.go("/loyalty"); await x.shot("loyalty");
  });
};
