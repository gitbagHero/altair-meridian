import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";

const url = process.argv[2];
const server = url ? undefined : await preview({ preview: { host: "127.0.0.1", port: 0 } });
const root = url || server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, timezoneId: "UTC" });
  const errors = [], requests = [];
  page.on("pageerror", err => errors.push(err.message));
  page.on("request", request => requests.push(request.url()));
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(60000);
  const el = query => page.locator(query);
  await page.goto(root);
  await el("#planisphere").waitFor();
  assert.ok(!requests.some(src => src.includes("/panorama/")));
  const panorama = new URL("panorama/", root).href;
  await page.goto(panorama);
  await el("#date").fill("2026-01-15");
  assert.match(await el("#utc").innerText(), /13:00 UTC/);
  async function chooseCity(name) {
    await el("#city").fill(name);
    await el("#city").press("Enter");
  }
  await chooseCity("Sydney");
  assert.match(await el("#utc").innerText(), /10:00 UTC/);
  await chooseCity("北京");
  await el("#time").fill("00:01");
  assert.match(await el("#utc").innerText(), /2026-01-14 16:01/);
  await el("#time").fill("21:00");
  const sky = el("#sky");
  const settle = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  await sky.press("ArrowRight");
  await settle();
  assert.match(await el("#angles").innerText(), /154.2°/);
  await page.mouse.move(500, 330);
  await page.mouse.down();
  await page.mouse.move(620, 250, { steps: 5 });
  await page.mouse.up();
  await settle();
  assert.match(await el("#angles").innerText(), /17.4°/);
  await sky.dispatchEvent("wheel", { deltaY: -200 });
  await settle();
  assert.ok(!/76.0°/.test(await el("#field").innerText()));
  await el("#grid").click();
  assert.equal(await el("#grid").getAttribute("aria-pressed"), "true");
  await page.setViewportSize({ width: 1024, height: 720 });
  await settle();
  assert.equal(await sky.evaluate(c => c.width), 1024);
  await sky.press("Home");
  await settle();
  assert.match(await el("#field").innerText(), /76.0°/);
  assert.deepEqual(errors, []);
  console.log("Panorama checks passed", panorama);
} finally {
  await browser.close();
  await server?.close();
}
