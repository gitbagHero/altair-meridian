import { chromium } from "playwright";
import { preview } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus, platform } from "node:os";

// Run against a production build. Keep the output outside dist and the repository.
const output = process.argv[2] || "/tmp/altair-panorama";
mkdirSync(output, {recursive:true});
const server = await preview({preview:{port:0,host:"127.0.0.1"}});
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome"});
const report = {browser:browser.version(), cpu:cpus()[0].model, platform:platform(), dpr:1, runs:[]};
const save = () => writeFileSync(output+"/turns.json",JSON.stringify(report,null,2));
try {
  const demo=process.argv.includes("--demo");
  const vivid=process.argv.includes("--vivid");
  for (const [width,height] of (demo ? [[1920,1080]] : [[1920,1080],[1280,800]])) {
    const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:1,timezoneId:"UTC"});
    await page.goto(server.resolvedUrls.local[0]+"panorama/");
    await page.locator("#date").fill("2026-08-15");
    await page.locator("#credit").waitFor();
    if (vivid) {
      const toggle=page.locator("#environment summary");
      await toggle.click();
      await page.locator('#render-style input[value="vivid"]').check();
      await toggle.click();
      await page.locator("#restore-style").waitFor();
    }
    for (const scene of ["hills","city"]) {
      await page.locator("#landscape").selectOption(scene);
      const splitDemo = demo && process.argv.includes("--split") && scene==="city";
      for (const mode of (splitDemo ? ["plain","guides","split"] : ["plain","guides"])) {
        const guides = mode!=="plain";
        const split = mode==="split";
        if (split) {
          await page.locator("#split").click();
          await page.locator("#map-labels").selectOption("compact");
          await page.locator("#search").fill("牛郎星");
          await page.locator("#search").press("Enter");
          await page.locator("#target-name").waitFor();
        }
        await page.evaluate(on=>{
          for (const b of document.querySelectorAll("button[id^='constellation-']"))
            if (b.getAttribute("aria-pressed")!==String(on)) b.click();
        },guides);
        for (const seconds of (demo ? [30] : [3,3,30])) {
          const result = await page.evaluate(async duration=>{
            const next = () => new Promise(resolve=>requestAnimationFrame(resolve));
            document.querySelector("#reset").click();
            const sky = document.querySelector("#sky");
            const turn = () => sky.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight"}));
            const warm = await next();
            while (await next()-warm < 1000) turn();
            const times = [], start=await next();
            let previous=start;
            while (previous-start<duration*1000) {
              turn();
              const now=await next();
              times.push(now-previous);
              previous=now;
            }
            times.sort((a,b)=>a-b);
            const pct = q => +times[Math.ceil(times.length*q)-1].toFixed(1);
            return {renderer:document.querySelector("#lights").dataset.renderer, count:times.length,
              p50:pct(.5),p95:pct(.95),p99:pct(.99),max:pct(1),
              within33:+(100*times.filter(t=>t<=33).length/times.length).toFixed(2)};
          },seconds);
          const row={width,height,scene,guides,split,vivid,seconds,...result};
          report.runs.push(row);
          console.log(JSON.stringify(row));
          save();
          if (demo && row.within33<95) process.exitCode=1;
        }
        await page.screenshot({path:output+"/turn-"+width+"-"+scene+"-"+(split ? mode : guides)+".jpg"});
      }
    }
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
