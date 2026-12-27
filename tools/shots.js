// Скріншоти інструкції: проходить сценарії в демо-екземплярі (demo.sh, порт 8013).
// Запуск: node tools/shots.js [етап…]   — потрібен playwright-core і Chromium.
const path = require("path");
const { chromium } = require(process.env.PLAYWRIGHT || "playwright-core");
const URL = `http://localhost:${process.env.DEMO_PORT || 8013}`;
const OUT = path.join(__dirname, "..", "screenshots");
// Знімаємо лише те, на що посилаються тексти.
const fs = require("fs");
const CONTENT = path.join(__dirname, "..", "content");
const used = new Set(fs.readdirSync(CONTENT).filter((f) => f.endsWith(".txt"))
  .flatMap((f) => [...fs.readFileSync(path.join(CONTENT, f), "utf8").matchAll(/^\[\[(.+?)\|/gm)].map((m) => m[1])));
const DESK = { viewport: { width: 1280, height: 800 } };
const PHONE = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

async function open(b, opt = DESK) {
  const ctx = await b.newContext({ ...opt, locale: "uk-UA", timezoneId: "Europe/Kyiv", colorScheme: "light" });
  const p = await ctx.newPage();
  p.setDefaultTimeout(3000);
  p.on("pageerror", (e) => console.log("PAGEERROR", e.message));
  p.on("response", (r) => r.status() >= 400 && r.text().then((t) => console.log("   HTTP", r.status(), r.url().replace(URL, ""), t.slice(0, 200))).catch(() => {}));
  return p;
}

const only = (process.env.STEPS || "").split(",").filter(Boolean); // STEPS=sale,bar — лише ці кроки
const h = (p) => {
  const x = {
    p,
    // Збій одного кроку не зупиняє решту: знімок екрана — у .demo/.
    step: async (name, fn) => {
      if (only.length && !only.includes(name)) return;
      try { await fn(); } catch (e) {
        console.log("✗", name, String(e.stack).split("\n").filter((l) => /Error|exceeded|waiting|stage/.test(l)).join(" ").slice(0, 400));
        await p.screenshot({ path: path.join(OUT, "..", ".demo", `fail-${name}.png`) });
        process.exitCode = 1;
        for (let i = 0; i < 3; i++) { await p.keyboard.press("Escape"); await p.waitForTimeout(300); }
      }
    },
    wait: (ms = 700) => p.waitForTimeout(ms),
    go: async (url) => { await p.goto(`${URL}/#${url}`); await p.waitForLoadState("networkidle").catch(() => {}); await p.waitForTimeout(600); },
    login: async (user, password) => {
      await p.locator("input").nth(0).fill(user);
      await p.locator("input[type=password]").fill(password);
      await p.keyboard.press("Enter");
      await p.waitForSelector("input[type=password]", { state: "detached" });
      await p.waitForTimeout(1200);
    },
    pin: async (name, code) => {
      await p.getByRole("button", { name }).click(); await p.waitForTimeout(400);
      for (const d of code) await p.getByRole("button", { name: d, exact: true }).click();
      await p.waitForTimeout(1500);
    },
    shot: async (name, target) => {
      if (!used.has(name)) return;
      await p.mouse.move(0, 0);
      await p.waitForTimeout(500);
      // Без спливних повідомлень і рамки фокуса поверх знімка.
      const css = await p.addStyleTag({ content: ".ant-message,.ant-tooltip{opacity:0!important}" });
      await p.waitForTimeout(80);
      await (target ?? p).screenshot({ path: path.join(OUT, `${name}.png`) });
      await css.evaluate((e) => e.remove());
      console.log("✓", name);
    },
    card: () => p.locator(".ant-modal-container:visible, .ant-modal-content:visible, .ant-drawer-section:visible, .ant-drawer-content:visible").last(),
    btn: (name) => p.getByRole("button", { name, exact: true }).last(),
    inCard: (name) => x.card().getByRole("button", { name }).last(),
    say: async () => {
      const t = await p.locator(".ant-message-notice:visible, .ant-message-notice-content:visible").allInnerTexts();
      console.log("   повідомлення:", [...new Set(t)].join(" | "));
    },
    row: (text) => p.locator("tbody tr.ant-table-row:visible").filter({ hasText: text }).first(),
    field: (label) => p.locator(".ant-form-item:visible").filter({ hasText: label }).first(),
    choose: async (box, text) => {
      await box.click(); await p.keyboard.type(text, { delay: 12 }); await p.waitForTimeout(700);
      await p.locator(".ant-select-item-option:visible").filter({ hasText: text }).first().click();
      await p.waitForTimeout(300);
    },
    create: async (kind) => {
      await p.getByRole("button", { name: "Створити" }).first().click(); await p.waitForTimeout(400);
      await p.getByRole("menuitem", { name: kind, exact: true }).last().click(); await p.waitForTimeout(700);
    },
  };
  return x;
};

(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    // Вигадана адреса закладу: за localhost вікно з QR для гостя показує попередження.
    args: ["--host-resolver-rules=MAP ranok.example.com 127.0.0.1"],
  });
  const stages = process.argv.slice(2);
  for (const k of ["1", "2", "3", "4", "5", "6", "7", "8"]) if (!stages.length || stages.includes(k)) await require(`./stage${k}.js`)(b, { open, h, PHONE, DESK });
  await b.close();
})().catch((e) => { console.error(String(e.stack).slice(0, 1200)); process.exit(1); });
