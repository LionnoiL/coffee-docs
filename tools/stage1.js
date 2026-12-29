// Етап 1 — «Каса й бар»: день касира від входу до перерахунку.
module.exports = async (b, { open, h }) => {
  const x = h(await open(b));
  const { p } = x;
  const tile = async (name) => { await p.getByText(name, { exact: true }).first().click(); await x.wait(700); };
  const add = async (name, ...opts) => {
    await tile(name);
    for (const o of opts) { await x.card().getByText(o, { exact: false }).first().click(); await x.wait(150); }
    if (opts.length || await p.locator(".ant-modal:visible").count()) await x.card().getByRole("button", { name: /^Додати · / }).click();
    await x.wait(600);
  };
  const pay = async () => { await x.wait(500); await p.getByRole("button", { name: "Оплата", exact: true }).last().click(); await x.wait(900); };
  const text = async (label) => console.log(`   [${label}]`, (await x.card().innerText()).replace(/\n+/g, " | ").slice(0, 700));
  const close = async () => { await p.keyboard.press("Escape"); await x.wait(600); };
  // Рідкісні операції каси — у меню «Операції».
  const op = async (name) => { await p.getByRole("button", { name: /Операції/ }).click(); await x.wait(500); await p.getByRole("menuitem", { name }).click(); };
  const { step } = x;
  const clear = async () => { // порожній кошик на початку кроку
    if (await p.getByRole("button", { name: "Очистити" }).isEnabled()) {
      await p.getByRole("button", { name: "Очистити" }).click(); await x.wait(400);
      await x.card().getByRole("button", { name: "Інше" }).click(); await x.wait(500);
    }
  };

  await x.go("/");
  await x.shot("login", p.locator(".ant-card").first());
  await x.login("admin", "demo-docs");
  await x.go("/");
  if (await p.getByPlaceholder("Напр. Ноутбук бар").count()) {
    await p.getByPlaceholder("Напр. Ноутбук бар").fill("Ноутбук бар");
    await x.shot("bind-device");
    await x.btn("Прив'язати цей комп'ютер").click(); await x.wait(900);
    // Повторний прогін: місце вже зайняте попереднім браузером.
    if (await p.locator(".ant-modal:visible").count()) await x.btn("Прив'язати цей комп'ютер").click();
    await x.wait(900); await x.say();
  }
  await p.locator("button[title='Змінити касира']").click(); await x.wait(1000);
  await x.shot("lock-screen", p.locator(".ant-card").first());
  await p.getByRole("button", { name: "Мельник Олена" }).click(); await x.wait(400);
  await x.shot("lock-pin", p.locator(".ant-card").first());
  for (const d of "1470") await p.getByRole("button", { name: d, exact: true }).click();
  await x.wait(1800);
  await x.go("/");
  await p.locator(".ant-layout-sider-trigger").click(); await x.wait(500);
  await x.shot("sidebar", p.locator(".ant-layout-sider"));
  await p.getByRole("button", { name: /Прихід \(табель\)/ }).click(); await x.wait(800); await x.say();
  await p.locator(".ant-layout-sider-trigger").click(); await x.wait(500);

  await step("shift", async () => {
    await op("Відкрити зміну ПРРО"); await x.wait(1300); await x.say();
    await x.shot("pos-shift");
    await p.getByRole("button", { name: /Операції/ }).click(); await x.wait(500); await x.shot("operations");
    await p.keyboard.press("Escape"); await x.wait(400);
  });
  await step("sale", async () => {
    await tile("Капучино"); await text("розмір");
    await x.card().getByText("350 мл").click(); await x.card().getByText("Вівсяне").click();
    await x.shot("size-modal", x.card());
    await x.card().getByRole("button", { name: /^Додати · / }).click(); await x.wait(500);
    await add("Еспресо"); await add("Печиво вівсяне");
    await x.wait(900); await x.shot("cart");
    await pay(); await text("оплата");
    await p.getByRole("button", { name: "2", exact: true }).last().click();
    await p.getByRole("button", { name: "0", exact: true }).last().click();
    await p.getByRole("button", { name: "0", exact: true }).last().click(); await x.wait(400);
    await x.shot("pay-cash", x.card());
    await x.btn("Фіскально").click(); await x.wait(2500); await text("успіх");
    await x.shot("pay-done", x.card());
    await x.btn("Новий продаж").click(); await x.wait(700);
  });
  await step("card", async () => {
    await add("Лате"); await pay();
    await x.card().getByText("Картка", { exact: true }).click(); await x.wait(500);
    await x.shot("pay-card", x.card());
    await x.btn("Фіскально").click(); await x.wait(700); await x.shot("card-wait", x.card()); await x.wait(2200); await text("картка");
    await x.btn("Новий продаж").click(); await x.wait(700);
  });
  await step("mixed", async () => {
    await clear(); await add("Раф карамельний"); await add("Вода мінеральна 0,5 л"); await pay();
    await x.card().getByText("Змішана", { exact: true }).click(); await x.wait(500);
    for (const d of "100") await x.card().getByRole("button", { name: d, exact: true }).click();
    await x.wait(300); await text("змішана");
    await x.shot("pay-mixed", x.card()); await close();
  });
  await step("comment", async () => {
    await p.locator(".ant-col .ant-card button:has(.anticon-message)").first().click(); await x.wait(600); await text("коментар");
    await p.getByPlaceholder("Коментар до позиції").fill("менше сиропу"); await x.shot("line-comment");
    await x.btn("Зберегти").click(); await x.wait(500);
    await p.getByRole("button", { name: /Гість$/ }).click(); await x.wait(500);
    await p.getByPlaceholder("Імʼя гостя (на чеку й бірці)").fill("Ірина"); await x.shot("guest-note", x.card());
    await x.card().getByRole("button", { name: "Зберегти" }).click(); await x.wait(500);
  });
  await step("discount", async () => {
    await p.getByRole("button", { name: /Знижка/ }).last().click(); await x.wait(600); await text("знижка");
    await x.card().locator("input").filter({ visible: true }).nth(-2).fill("10");
    await p.getByPlaceholder("Причина (видно в чеку)").fill("Постійний гість");
    await x.shot("discount", x.card());
    await x.card().getByRole("button", { name: "Застосувати" }).click(); await x.wait(1000);
    await x.shot("cart-discount", p.locator(".ant-col .ant-card").last());
  });
  await step("park", async () => {
    await p.getByRole("button", { name: "Відкласти" }).click(); await x.wait(700); await x.say();
    await add("Американо");
    await p.getByRole("button", { name: "Відкладені" }).click(); await x.wait(600); await text("відкладені");
    await x.shot("parked", x.card()); await close();
  });
  await step("split", async () => {
    await add("Лимонад");
    await p.getByRole("button", { name: "Розділити" }).click(); await x.wait(600); await text("розділити");
    await x.card().locator("button").filter({ hasText: /^\+$|^$/ }).filter({ has: p.locator(".anticon-plus") }).or(x.card().getByRole("button", { name: "+" })).first().click(); await x.wait(400);
    await x.shot("split", x.card());
    await x.card().getByRole("button", { name: /^Оплатити/ }).click(); await x.wait(900); await x.shot("split-rest", p.locator(".ant-col .ant-card").last());
    await p.getByRole("button", { name: "Повернути в чек" }).click(); await x.wait(500);
  });
  await step("clear", async () => {
    await p.getByRole("button", { name: "Очистити" }).click(); await x.wait(500);
    await x.shot("clear", x.card());
    await x.card().getByRole("button", { name: "Гість передумав" }).click(); await x.wait(600);
  });
  await step("loyalty", async () => {
    await p.getByRole("button", { name: "Учасник" }).click(); await x.wait(900); await text("учасники");
    await x.shot("loyalty-pick", x.card());
    await x.card().getByRole("button", { name: "Новий учасник" }).click(); await x.wait(500);
    await x.shot("loyalty-new", x.card()); await close(); await close();
  });
  await step("stoplist", async () => {
    await p.getByRole("button", { name: /^Стоп-лист/ }).click(); await x.wait(900);
    await x.choose(p.locator(".ant-drawer .ant-select").first(), "Какао");
    await p.getByPlaceholder("Причина (необовʼязково)").fill("Закінчилось какао");
    await x.card().getByRole("button", { name: "У стоп" }).click(); await x.wait(900); await x.say(); await text("стоп");
    await x.shot("stop-list"); await close(); await x.shot("stop-tile");
  });
  await step("tips", async () => {
    await p.getByRole("button", { name: "Чайові" }).click(); await x.wait(700); await text("чайові");
    await x.shot("tips", x.card()); await close();
  });
  await step("cashin", async () => {
    for (const [name, sum, img] of [["Внесення", "300", "cash-in"], ["Вилучення", "200", "cash-out"]]) {
      await op(name); await x.wait(700);
      for (const d of sum) await x.card().getByRole("button", { name: d, exact: true }).click();
      await text(name); await x.shot(img, x.card());
      await x.btn("Провести").click(); await x.wait(1300); await x.say();
      if (await x.btn("Готово").count()) await x.btn("Готово").click();
      await x.wait(500);
    }
  });
  await step("bar", async () => {
    await x.go("/kitchen"); await x.shot("bar");
    await x.btn("Готово").click(); await x.wait(900); await x.shot("bar-ready"); await x.go("/");
  });
  await step("return", async () => {
    await p.getByRole("button", { name: "Повернення", exact: true }).click(); await x.wait(1000);
    await x.shot("return-list", x.card());
    await p.locator(".ant-modal tbody tr.ant-table-row").last().click(); await x.wait(1000); await text("повернення");
    await x.shot("return-items", x.card());
  });
  await step("return2", async () => {
    for (const i of [0, 1]) { // лишаємо тільки печиво
      await x.card().locator("button").filter({ hasText: /^[−-]$/ }).or(x.card().locator("button:has(.anticon-minus)")).nth(i).click(); await x.wait(200);
    }
    await x.wait(900); await text("вибір"); await x.shot("return-ready", x.card());
    await x.card().getByRole("button", { name: /^Повернути / }).click(); await x.wait(2000); await text("повернуто");
    await x.shot("return-done", x.card()); await x.btn("Готово").click(); await x.wait(600);
  });
  await step("zshift", async () => {
    await op("X-звіт"); await x.wait(900); await x.say(); await text("X");
    if (await p.locator(".ant-modal:visible").count()) { await x.shot("x-report", x.card()); await close(); }
    await op("Закрити зміну ПРРО (Z)"); await x.wait(1200); await text("Z?");
    await x.shot("z-confirm", x.card());
    await x.btn("Закрити зміну ПРРО").click(); await x.wait(2000); await x.say(); await text("Z");
    await x.shot("z-report", x.card()); await x.card().getByRole("button", { name: /Закрити|Close/ }).last().click(); await x.wait(500);
  });
  await step("count", async () => {
    await op("Перерахунок готівки"); await x.wait(1200); await text("перерахунок");
    await x.shot("cash-count", x.card()); await close();
  });
  await step("history", async () => {
    await x.go("/sales"); await x.shot("orders"); await x.go("/finance/shifts"); await x.shot("shifts");
    console.log("   ", (await p.locator("body").innerText()).replace(/\n+/g, " | ").slice(0, 600));
  });
};
