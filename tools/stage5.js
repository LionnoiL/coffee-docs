// Етап 5 — «Звіти й бухгалтерія». Потрібна історія (HISTORY=1).
module.exports = async (b, { open, h }) => {
  const x = h(await open(b));
  const { p, step } = x;
  const page = async (l) => console.log(`   {${l}}`, (await p.locator(".ant-layout-content").last().innerText()).replace(/\s*\n+\s*/g, " | ").slice(0, 650));
  const tab = async (name) => { await p.getByRole("tab", { name, exact: true }).first().click(); await x.wait(1300); };
  await x.go("/"); await x.login("admin", "demo-docs");
  await step("dashboard", async () => {
    await x.go("/dashboard"); await p.locator(".ant-segmented-item").filter({ hasText: "7 днів" }).click(); await x.wait(1200);
    await page("дашборд"); await x.shot("dashboard");
  });
  for (const [name, img] of [["Виручка", "report-revenue"], ["Продажі по товарах", "report-products"], ["Години", "report-hours"],
    ["Скасування", "report-voids"], ["Склад", "report-stock"], ["Втрати", "report-losses"], ["Зміни", "report-shifts"],
    ["Лояльність", "report-loyalty"], ["Утримання", "report-retention"]]) {
    await step(img, async () => { await x.go("/reports"); await tab(name); await page(name); await x.shot(img); });
  }
  await step("export", async () => {
    await x.go("/reports"); await p.getByRole("button", { name: /Експорт/ }).first().click(); await x.wait(500);
    console.log("   експорт:", (await p.locator(".ant-dropdown:visible").allInnerTexts()).join(" | "));
  });
  for (const [name, img] of [["Прибутки та збитки", "acc-pnl"], ["ПРРО і податки", "acc-fiscal"], ["ФОП і ліміти", "acc-fop"],
    ["Оборотна відомість", "acc-turnover"], ["Касова книга", "acc-cashbook"], ["Акт звірки", "acc-act"], ["Еквайринг", "acc-acquiring"],
    ["Бонуси", "acc-bonus"], ["Вивантаження", "acc-export"]]) {
    await step(img, async () => { await x.go("/accounting"); await tab(name); await page(name); await x.shot(img); });
  }
};
