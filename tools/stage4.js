// Етап 4 — «Гроші»: рахунки, рух грошей, борги, бюджет, банківська виписка. Потрібна історія (HISTORY=1).
const path = require("path");
module.exports = async (b, { open, h }) => {
  const x = h(await open(b));
  const { p, step } = x;
  const text = async (l) => console.log(`   [${l}]`, (await x.card().innerText()).replace(/\s*\n+\s*/g, " | ").slice(0, 700));
  const page = async (l) => console.log(`   {${l}}`, (await p.locator("main, .ant-layout-content").last().innerText()).replace(/\s*\n+\s*/g, " | ").slice(0, 900));
  const save = async (name = /^(Зберегти|Провести|Оплатити)$/) => { await x.card().getByRole("button", { name }).last().click(); await x.wait(1300); await x.say(); };
  const pick = async (label, value) => { await x.choose(x.field(label).locator(".ant-select").first(), value); };
  const add = async () => { await p.getByRole("button", { name: "Створити" }).first().click(); await x.wait(800); };

  const make = async (kind) => { // пункти меню тут з піктограмами
    await p.getByRole("button", { name: "Створити" }).first().click(); await x.wait(400);
    await p.locator(".ant-dropdown-menu-item:visible").filter({ hasText: kind }).first().click(); await x.wait(800);
  };
  await x.go("/"); await x.login("admin", "demo-docs");
  await step("accounts", async () => {
    await x.go("/finance/accounts"); await page("рахунки"); await add(); await text("рахунок");
    await x.field("Назва").locator("input").fill("Рахунок ФОП"); await pick("Тип", "Банк");
    await x.field("Початковий залишок").locator("input").fill("12500"); await x.shot("account-new", x.card()); await save();
    await x.go("/finance/accounts"); await x.shot("accounts");
  });
  await step("expense", async () => {
    await x.go("/finance/cash-flow"); await make("Витрата"); await text("витрата");
    await pick("Стаття", "Комунальні"); await x.field("Сума").locator("input").fill("1850"); await pick("Рахунок", "Банківський");
    await x.field("Коментар").locator("input,textarea").first().fill("Світло й вода за листопад"); await x.shot("expense-new", x.card()); await save();
    await make("Витрата"); await pick("Стаття", "Господарські"); await x.field("Сума").locator("input").fill("420");
    await x.field("Коментар").locator("input,textarea").first().fill("Мийний засіб, губки"); await save();
  });
  await step("transfer", async () => {
    await x.go("/finance/cash-flow"); await make("Переказ"); await text("переказ");
    await pick("На рахунок", "Сейф"); await x.field("Сума").locator("input").fill("5000");
    await x.shot("transfer-new", x.card()); await save();
    await make("Виємка власника"); await text("виємка"); await x.field("Сума").locator("input").fill("3000"); await save();
    await x.go("/finance/cash-flow"); await page("рух"); await x.shot("cash-flow");
  });
  await step("debts", async () => {
    await x.go("/finance/supplier-debts"); await page("борги"); await x.shot("debts");
    await p.locator("tbody tr.ant-table-row:visible").filter({ hasText: "Коваленко" }).last().click(); await x.wait(500);
    await p.getByRole("button", { name: "Оплатити" }).first().click(); await x.wait(900); await text("оплата");
    await x.shot("debt-pay", x.card()); await save();
    await x.go("/finance/supplier-debts"); await x.row("Зерно").dblclick(); await x.wait(1000); await text("рух боргу");
  });
  await step("import", async () => {
    await x.go("/finance/cash-flow"); await p.getByRole("button", { name: /Імпорт банк/ }).click(); await x.wait(800);
    await x.choose(x.card().locator(".ant-select").first(), "Банківський"); await x.wait(300);
    await x.card().locator("input[type=file]").setInputFiles(path.join(__dirname, "bank.csv")); await x.wait(2000); await x.say(); await text("виписка");
    await x.shot("bank-import", x.card()); await p.keyboard.press("Escape"); await x.wait(500);
  });
  await step("budget", async () => {
    await x.go("/finance/budget"); await page("бюджет");
    await p.getByRole("button", { name: /Змінити план/ }).click(); await x.wait(800); await text("план");
    for (const [n, a] of [["Оренда", 9000], ["Зарплата", 24000], ["Господарські", 1500], ["Комунальні", 1800], ["Податки", 4000]]) {
      await x.field(n).locator("input").first().fill(String(a));
    }
    await x.shot("budget-plan", x.card()); await save(); await x.wait(600); await x.shot("budget");
  });
  await step("recurring", async () => {
    await x.go("/finance/budget"); await p.getByRole("tab", { name: "Регулярні витрати" }).click(); await x.wait(800); await add(); await text("регулярна");
    await pick("Стаття", "Оренда"); await x.field("Сума").locator("input").fill("9000"); await x.field("День").locator("input").fill("5");
    await x.shot("recurring-new", x.card()); await save();
    await p.getByRole("button", { name: "Дії" }).or(p.locator(".anticon-ellipsis,.anticon-more")).first().click({ timeout: 1500 }).catch(() => {}); await x.wait(400);
    console.log("   кнопки:", (await p.locator("button:visible").evaluateAll((e) => e.map((b) => b.innerText || b.title || b.ariaLabel).filter(Boolean))).join(", ").slice(0, 600));
    await x.shot("recurring");
  });
  await step("categories", async () => { await x.go("/finance/categories"); await page("статті"); await add(); await text("стаття"); });
};
