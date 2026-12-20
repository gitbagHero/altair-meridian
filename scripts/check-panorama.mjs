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
  await page.addInitScript(() => {
    const proto = CanvasRenderingContext2D.prototype;
    const write = proto.fillText;
    proto.fillText = function(text, x, y, ...args) {
      if (this.canvas.id === "overlay") {
        this.canvas.labels ??= {};
        this.canvas.labels[text] = { x, y };
      }
      return write.call(this, text, x, y, ...args);
    };
  });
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
  const overlay = el("#overlay");
  assert.ok(await overlay.evaluate(c => c.labels?.["天狼"]));
  await el("#names").click();
  await el("#time").fill("12:00");
  await settle();
  const sunPixels = await overlay.evaluate(c => {
    const data = c.getContext("2d").getImageData(0,0,c.width,c.height).data;
    let pixels = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 255 && data[i + 2] === 191 && data[i + 3] === 255) pixels++;
    }
    return pixels;
  });
  assert.ok(sunPixels >= 10 && sunPixels <= 40, "angular solar disc " + sunPixels);
  await el("#time").fill("21:00");
  await el("#names").click();
  await settle();
  const sirius = await overlay.evaluate(c => c.labels["天狼"]);
  await page.mouse.click(sirius.x - 9, sirius.y + 7);
  assert.equal(await el("#target-name").innerText(), "天狼");
  const search = async name => {
    await el("#search").fill(name);
    await el("#search").press("Enter");
    await settle();
  };
  await search("牛郎星");
  assert.equal(await el("#target-name").innerText(), "河鼓二");
  assert.match(await el("#status").innerText(), /地平线以下/);
  assert.ok(await el("#center").isDisabled());
  const track = el("#track");
  await track.click();
  await settle();
  assert.match(await el("#status").innerText(), /升起后恢复/);
  await el("#date").fill("2026-08-15");
  await settle();
  assert.match(await el("#angles").innerText(), /140.7°.*53.0°/);
  await el("#closer").click();
  assert.equal(await track.getAttribute("aria-pressed"), "true");
  await el("#time").fill("22:00");
  await settle();
  assert.doesNotMatch(await el("#angles").innerText(), /140.7°/);
  const tracked = await overlay.evaluate(c => c.labels["河鼓二"]);
  assert.equal(Math.round(tracked.y - 5), 360);
  assert.equal(Math.round(tracked.x - 20), 512);
  await page.mouse.move(500, 330);
  await page.mouse.down();
  await page.mouse.move(620, 250, { steps: 3 });
  await page.mouse.up();
  assert.equal(await track.getAttribute("aria-pressed"), "false");
  await el("#date").fill("2026-01-15");
  await el("#time").fill("23:59");
  await search("参宿四");
  const fixed = await el("#angles").innerText();
  const play = el("#play");
  await play.click();
  await page.waitForFunction(() => document.querySelector("#date").value === "2026-01-16");
  await play.click();
  await settle();
  assert.equal(await play.getAttribute("aria-pressed"), "false");
  assert.equal(await el("#angles").innerText(), fixed);
  const paused = await el("#time").inputValue();
  await page.waitForTimeout(220);
  assert.equal(await el("#time").inputValue(), paused);
  await track.click();
  await play.click();
  await page.waitForFunction(last => document.querySelector("#time").value !== last, paused);
  await play.click();
  await settle();
  assert.notEqual(await el("#angles").innerText(), fixed);
  await search("M42");
  assert.match(await el("#facts").innerText(), /目录位置/);
  assert.equal(await track.getAttribute("aria-pressed"), "false");
  await sky.press("Escape");
  assert.ok(await el("#details").isHidden());
  await el("#date").fill("2100-12-31");
  await el("#time").fill("23:58");
  await el("#speed").selectOption("60");
  await play.click();
  await page.waitForFunction(() => document.querySelector("#play").disabled);
  assert.equal(await el("#time").inputValue(), "23:59");
  assert.equal(await play.getAttribute("aria-pressed"), "false");
  await el("#date").fill("");
  assert.ok(await el("#notice").isVisible());
  assert.ok(await play.isDisabled());
  await el(".go-now").click();
  assert.ok(await play.isEnabled());
  const fallback = await browser.newPage();
  await fallback.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(mode, ...args) {
      return mode === "webgl2" ? null : get.call(this, mode, ...args);
    };
  });
  await fallback.goto(panorama, { timeout: 60000 });
  await fallback.waitForFunction(() => document.querySelector("#lights")?.dataset.renderer === "canvas");
  await fallback.waitForFunction(() => {
    const c = document.querySelector("#overlay");
    return c.getContext("2d").getImageData(0,0,c.width,c.height).data.some(v => v);
  });
  await fallback.close();
  assert.deepEqual(errors, []);
  console.log("Panorama checks passed", panorama);
} finally {
  await browser.close();
  await server?.close();
}
