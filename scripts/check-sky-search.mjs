// Run against the production build or a published site. No inventory data is fetched at runtime.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { preview } from "vite";

const data = file => JSON.parse(readFileSync(new URL("../src/data/" + file, import.meta.url), "utf8"));
const entries = [
  ...data("sky.json").constellations.map(({name}) => [name,"星座"]),
  ...data("traditional.json").groups.map(({name}) => [name,"星官"]),
  ...["夏季大三角","冬季大三角","冬季六边形"].map(name => [name,"星群"]),
];
assert.equal(entries.length,403);
const server = process.argv[2] ? undefined : await preview({preview:{host:"127.0.0.1",port:0}});
const root = process.argv[2] || server.resolvedUrls.local[0];
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome"});
try {
  const page = await browser.newPage({viewport:{width:1280,height:800},timezoneId:"UTC"});
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  for (const mode of ["home","fullscreen","panorama"]) {
    const panorama = mode === "panorama";
    if (mode !== "fullscreen") {
      await page.goto(root + (panorama ? "panorama/" : ""),{timeout:60000});
      await page.locator("#date").fill("2026-08-15");
    } else {
      await page.locator("#expand-sky").click();
      await page.locator("#expanded-chart").waitFor();
    }
    const field = page.locator(panorama ? "#search" : "#target-search");
    await field.waitFor();
    const failures = await field.evaluate((input, entries) => {
      const list = document.getElementById(input.getAttribute("aria-controls"));
      return entries.filter(([name, type]) => {
        input.value = name;
        input.dispatchEvent(new Event("input", {bubbles:true}));
        const options = [...list.querySelectorAll('[role="option"]')].map(item => item.textContent);
        const index = options.findIndex(text => text.startsWith(name + " · " + type));
        return list.hidden || index < 0 || (type !== "星官" && index !== 0) || options.length > 8;
      });
    }, entries);
    assert.deepEqual(failures, [], mode + " " + JSON.stringify(failures));
    for (const [term, expected] of [["HIP 09884","娄宿三"],["参宿","参宿"],["参宿四","参宿四"],
      ["北斗七星","北斗"],["夏季大三角","夏季大三角"]]) {
      await field.fill(term);
      await field.press("Enter");
      const single = expected === "娄宿三" || expected === "参宿四";
      const title = page.locator(panorama ? (single ? "#target-name" : "#figure-name") : "#star-name");
      assert.equal(await title.innerText(), expected);
    }
    console.log(mode, entries.length, "catalogue queries and five selections passed");
    if (mode === "fullscreen") await page.keyboard.press("Escape");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server?.close();
}
