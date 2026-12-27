// Етап 8 — «Передзамовлення»: прийом на точці, телефон гостя, каса, чорний список.
module.exports = async (b, { open, h, PHONE, DESK }) => {
  const port = process.env.DEMO_PORT;
  const x = h(await open(b, DESK));
  const { p, step } = x;
  const phone = h(await open(b, PHONE));
  const g = phone.p;
  const orders = () => p.getByRole("button", { name: /передзамовлення/i }).last();

  await x.go("/"); await x.login("admin", "demo-docs");
  await step("settings", async () => {
    await x.go("/settings"); await p.getByRole("tab", { name: "Точки", exact: true }).first().click(); await x.wait(900);
    await x.row("Ранок").dblclick(); await x.wait(900);
    await x.field("Замовлення наперед").getByRole("switch").click(); await x.wait(400);
    await x.shot("preorder-settings", x.card());
    // Знімати можна будь-коли: видача цілодобово.
    await p.locator("input[type=time]").nth(0).fill("00:00"); await p.locator("input[type=time]").nth(1).fill("23:59");
    await x.btn("Зберегти").click(); await x.wait(700); await x.say();
  });
  await step("guest-qr", async () => {
    const q = h(await open(b, DESK)); // за «справжньою» адресою, щоб не було попередження про localhost
    await q.p.goto(`http://ranok.example.com:${port}/#/loyalty`); await q.wait(1200);
    await q.login("admin", "demo-docs");
    await q.p.evaluate(() => localStorage.setItem("location_id", "1")); await q.p.reload();
    await q.p.goto(`http://ranok.example.com:${port}/#/loyalty`); await q.wait(1200);
    await q.row("Ірина").click(); await q.p.locator(".ant-layout-content button:has(.anticon-qrcode)").first().click(); await q.wait();
    const [link] = await Promise.all([
      q.p.waitForResponse((r) => /guests\/\d+\/link/.test(r.url())), q.btn("Показати QR").click(),
    ]);
    const { code } = await link.json(); await q.wait(700);
    await q.shot("guest-qr", q.card());
    await phone.go(`/m/1?g=${code}`); await q.wait(3500); await q.say();
    await q.p.context().close();
  });
  await step("guest", async () => {
    for (const name of ["Капучино", "Печиво вівсяне"]) {
      await g.getByRole("button", { name: `Додати: ${name}` }).click(); await phone.wait(300);
      if (await g.locator("dialog input[type=radio]").count()) await g.locator("dialog input[type=radio]").last().check();
      await g.locator("dialog button", { hasText: /^Додати/ }).click(); await phone.wait(300);
    }
    await g.locator("button", { hasText: "Кошик" }).click(); await phone.wait(700);
    await phone.shot("guest-cart");
    await g.getByRole("button", { name: "Замовити" }).click(); await phone.wait(1200);
  });
  await step("accept", async () => {
    await x.go("/");
    if (await p.getByPlaceholder("Напр. Ноутбук бар").count()) {
      await p.getByPlaceholder("Напр. Ноутбук бар").fill("Ноутбук бар");
      await x.btn("Прив'язати цей комп'ютер").click(); await x.wait(1800);
    }
    await orders().click(); await x.wait(900); await x.shot("preorder-new");
    await x.btn("Прийняти").click(); await x.wait(900); await x.say();
    await g.reload(); await phone.wait(1200); await phone.shot("guest-order");
    await x.btn("Гість").click(); await x.wait(700);
    await x.btn("Додати в чорний список").click(); await x.wait(500); await x.shot("guest-block", x.card());
    for (let i = 0; i < 2; i++) { await p.keyboard.press("Escape"); await x.wait(500); }
    await x.btn("Відкрити в чек").click(); await x.wait(1300); await x.say();
    await x.shot("preorder-cart");
  });
};
