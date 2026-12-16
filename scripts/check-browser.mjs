// Run against dist by default, or pass the published Pages URL.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";

const url = process.argv[2];
const server = url ? undefined : await preview({ preview: { host: "127.0.0.1", port: 0, open: false } });
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, timezoneId: "Asia/Shanghai" });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  // Capture painted locations in CSS pixels so clicks test the real hit areas.
  await page.addInitScript(() => {
    const proto = CanvasRenderingContext2D.prototype;
    for (const method of ["clearRect", "arc", "fillText"]) {
      const original = proto[method];
      proto[method] = function (...args) {
        const canvas = this.canvas;
        if (method === "clearRect") canvas.paint = [];
        else if (canvas.paint) {
          const [x, y] = method === "arc" ? args : args.slice(1);
          const point = this.getTransform().transformPoint({ x, y });
          canvas.paint.push({ key: method === "arc" ? args[2] : args[0],
            x: point.x / canvas.width, y: point.y / canvas.height, stroke: this.strokeStyle });
        }
        return original.apply(this, args);
      };
    }
  });
  await page.goto(url || server.resolvedUrls.local[0]);
  const home = page.locator("#planisphere");
  const chart = page.locator("#expanded-chart");
  const name = page.locator("#star-name");
  const detail = page.locator("#star-detail");
  const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const marks = canvas => canvas.evaluate(el => el.paint);
  async function clickMark(canvas, mark) {
    assert.ok(mark, "missing painted marker");
    const box = await canvas.boundingBox();
    await page.mouse.click(box.x + mark.x * box.width, box.y + mark.y * box.height);
  }
  async function closeChart() {
    await page.locator("#expanded-tools-toggle").click();
    await page.locator("#close-sky").click();
    await home.waitFor();
    await settle();
  }
  async function openChart() {
    await page.locator("#expand-sky").click();
    await chart.waitFor();
    await settle();
  }
  assert.equal(await page.locator("#location-name").innerText(), "北京");
  assert.equal(await page.locator("#time").inputValue(), "21:00");
  await page.locator("#date").fill("2026-01-15");
  const disc = await home.boundingBox();
  const cx = disc.x + disc.width / 2, cy = disc.y + disc.height / 2;
  const radius = disc.width * 340 / 800;
  await page.mouse.move(cx + radius, cy);
  await page.mouse.down();
  await page.mouse.move(cx + radius * Math.cos(0.1), cy - radius * Math.sin(0.1), { steps: 3 });
  await page.mouse.up();
  assert.equal(await page.locator("#date").inputValue(), "2026-01-21");
  assert.equal(await page.locator("#time").inputValue(), "21:00");
  await page.locator("#date").fill("2026-01-15");
  await page.locator("#time").fill("21:00");
  await home.press("ArrowRight");
  assert.equal(await name.textContent(), "天狼");
  await home.press("Escape");
  assert.ok(await detail.isHidden());
  const winter = await marks(home);
  const jupiter = winter.findIndex(mark => mark.key === "木星");
  assert.equal(winter[jupiter - 1]?.key, 3.25);
  await clickMark(home, winter[jupiter - 1]);
  assert.equal(await name.textContent(), "木星");
  await openChart();
  assert.equal(await name.innerText(), "木星");
  const sirius = (await marks(chart)).find(mark => mark.key > 9 && mark.key < 9.3);
  await clickMark(chart, { ...sirius, x: sirius.x + 8 / 1280 });
  assert.equal(await name.textContent(), "天狼");
  await page.locator("#clear-target").click();
  for (let i = 0; i < 4; i++) await chart.press("Equal");
  await settle();
  const cluster = (await marks(chart)).find(mark => mark.key === 7 && mark.stroke === "#cfb7f6");
  await clickMark(chart, cluster);
  assert.equal(await page.locator("#star-group").textContent(), "星团");
  await closeChart();
  await page.locator("#clear-target").click();
  const search = page.locator("#target-search");
  async function find(query) {
    await search.fill(query);
    await search.press("Enter");
    await settle();
  }
  await search.fill("不存在的天体");
  assert.match(await page.locator("#target-results").innerText(), /未找到/);
  await search.press("Escape");
  await find("牛郎星");
  assert.equal(await name.innerText(), "河鼓二");
  await openChart();
  await search.fill("Alnair");
  await search.press("ArrowDown");
  await search.press("Enter");
  assert.equal(await name.innerText(), "鹤一");
  await find("M 45");
  assert.equal(await name.innerText(), "昴星团");
  await closeChart();
  async function assertCentered() {
    const ring = (await marks(chart)).find(mark => mark.stroke === "#e6b87e" && typeof mark.key === "number");
    assert.ok(ring && Math.abs(ring.x - 0.5) < 0.001 && Math.abs(ring.y - 0.5) < 0.001, JSON.stringify(ring));
  }
  const center = page.locator("#center-target");
  await center.click();
  await settle();
  await assertCentered();
  assert.equal(await page.locator("#sky-zoom").textContent(), "200%");
  await find("牛郎星");
  assert.match(await detail.innerText(), /地平线以下/);
  assert.ok(await center.isDisabled());
  assert.ok(!(await marks(chart)).some(mark => mark.stroke === "#e6b87e"));
  await find("Jupiter");
  await assertCentered();
  await page.mouse.move(600, 400);
  await page.mouse.down();
  await page.mouse.move(760, 450, { steps: 4 });
  await page.mouse.up();
  await settle();
  assert.equal(await name.innerText(), "木星");
  await center.click();
  await assertCentered();
  await closeChart();
  await page.locator("#date").fill("2026-08-15");
  await page.locator('main [name="backgroundStars"]').uncheck();
  await find("河鼓二");
  assert.ok(await center.isEnabled());
  await center.click();
  await settle();
  await assertCentered();
  await closeChart();
  const card = await detail.boundingBox();
  assert.ok(card.y + card.height <= 800, "details should fit the desktop viewport");
  assert.match(await detail.innerText(), /天鹰座 · 视星等 0.76/);
  assert.match(await detail.innerText(), /高度 53.0° · 方位 140.7° 东南/);
  await page.locator("#time").fill("23:59");
  await openChart();
  await page.locator("#time-strip").press("ArrowRight");
  await settle();
  assert.match(await detail.innerText(), /2026-08-16 00:00/);
  await closeChart();
  const track = page.locator("#track-target");
  async function setExpanded(id, value) {
    await page.locator("#expanded-tools-toggle").click();
    await page.locator("#expanded-" + id).fill(value);
    await page.mouse.move(500, 350);
    await settle();
  }
  await track.click();
  await settle();
  await assertCentered();
  await chart.press("Equal");
  await settle();
  assert.equal(await page.locator("#sky-zoom").textContent(), "250%");
  await assertCentered();
  await setExpanded("time", "21:00");
  await setExpanded("date", "2026-01-15");
  assert.match(await detail.innerText(), /升起后恢复追踪/);
  await setExpanded("date", "2026-08-15");
  await assertCentered();
  await track.click();
  assert.equal(await track.getAttribute("aria-pressed"), "false");
  await setExpanded("date", "2026-01-15");
  await find("木星");
  await track.click();
  await setExpanded("time", "22:30");
  await assertCentered();
  await find("M45");
  assert.equal(await track.getAttribute("aria-pressed"), "false");
  await track.click();
  await setExpanded("date", "2026-01-16");
  await assertCentered();
  await page.mouse.move(600, 400);
  await page.mouse.down();
  await page.mouse.move(690, 430, { steps: 3 });
  await page.mouse.up();
  await settle();
  assert.equal(await track.getAttribute("aria-pressed"), "false");
  await track.click();
  await closeChart();
  assert.equal(await track.getAttribute("aria-pressed"), "false");
  const city = page.locator("#city-search");
  async function changeCity(query) {
    await page.locator("#expanded-tools-toggle").click();
    await city.fill(query);
    await city.press("Enter");
    await page.mouse.move(500, 350);
    await settle();
  }
  await find("天狼星");
  await track.click();
  await settle();
  await page.locator("#expanded-tools-toggle").click();
  await city.fill("Santiago");
  assert.ok(await page.locator("#city-results [role=option]").count() > 1);
  await city.fill("Sydney");
  await page.locator("#city-results [role=option]").first().click();
  await settle();
  assert.match(await detail.innerText(), /悉尼 · 2026-01-16 22:30/);
  assert.equal(await track.getAttribute("aria-pressed"), "true");
  await assertCentered();
  await page.mouse.move(500, 350);
  await page.locator("#reset-view").click();
  assert.equal(await page.locator("#sky-zoom").textContent(), "100%");
  assert.equal(await track.getAttribute("aria-pressed"), "false");
  assert.equal(await page.locator('#expanded-options [name="backgroundStars"]').isChecked(), false);
  assert.match(await detail.innerText(), /悉尼 · 2026-01-16 22:30/);
  await changeCity("北京");
  await closeChart();
  assert.equal(await page.locator("#location-name").innerText(), "北京");
  assert.equal(await page.locator("#time").inputValue(), "22:30");
  await page.locator("#clear-target").click();
  await page.locator('main [name="constellationLines"]').uncheck();
  await openChart();
  const lines = page.locator('#expanded-options [name="constellationLines"]');
  assert.equal(await lines.isChecked(), false);
  await page.locator("#expanded-tools-toggle").click();
  await lines.check();
  await page.mouse.move(640, 400);
  await page.mouse.wheel(0, -180);
  await page.waitForFunction(() => parseInt(document.querySelector("#sky-zoom").value) > 100);
  await chart.dispatchEvent("wheel", { deltaY: -60, ctrlKey: true, clientX: 640, clientY: 400 });
  await settle();
  assert.ok(parseInt(await page.locator("#sky-zoom").textContent()) >= 200);
  assert.ok((await marks(chart)).some(m => String(m.key).includes("M45")));
  await closeChart();
  assert.equal(await page.locator('main [name="constellationLines"]').isChecked(), true);
  // Exercise both location outcomes without requesting the machine's real position.
  await page.evaluate(() => {
    navigator.geolocation.getCurrentPosition = (_, denied) => denied({ code: 1 });
  });
  await page.locator("#locate").click();
  assert.match(await page.locator("#location-status").innerText(), /无法获取位置/);
  await page.context().setGeolocation({ latitude: -33.8688, longitude: 151.2093 });
  await page.context().grantPermissions(["geolocation"]);
  await page.reload();
  await page.locator("#locate").click();
  await page.locator("#time-zone").waitFor();
  await page.locator("#time-zone").selectOption("Australia/Sydney");
  assert.match(await page.locator("#location-status").innerText(), /-33.87°, 151.21°/);
  await city.fill("Beijing");
  await city.press("Enter");
  assert.equal(await page.locator("#location-name").innerText(), "北京");
  assert.ok(await page.locator("#time-zone").isHidden());
  await page.locator("#date").fill("2026-01-03");
  await page.locator("#time").fill("21:00");
  await find("月球");
  assert.match(await detail.innerText(), /满月 · 照明 99/);
  await track.click();
  await settle();
  await assertCentered();
  await find("Sun");
  assert.ok(await center.isDisabled());
  await setExpanded("time", "12:00");
  await center.click();
  await assertCentered();
  await closeChart();
  await find("Moon");
  assert.equal(await name.innerText(), "月亮");
  await page.locator("#date").fill("2026-01-15");
  await page.locator("main .show-events").click();
  assert.match(await page.locator("#events-rows").innerText(), /07:3[34]/);
  await page.keyboard.press("Escape");
  await find("北极星");
  assert.match(await detail.innerText(), /升 — · 中天 .* · 落 —/);
  await openChart();
  await page.locator("#expanded-sky .show-events").click();
  assert.match(await page.locator("#events-date").innerText(), /2026-01-15/);
  await page.locator("#events button").click();
  await closeChart();
  assert.deepEqual(errors, []);
  console.log("Browser checks passed", page.url());
} finally {
  await browser.close();
  await server?.close();
}
