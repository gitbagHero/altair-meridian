// Compare fixed views of the same buildings at noon, dusk and night.
import { chromium } from "playwright";
import { preview } from "vite";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const output = process.argv[2] || "/tmp/altair-residences";
mkdirSync(output,{recursive:true});
const server=await preview({build:{outDir:process.argv[3] || "dist"},preview:{port:0,host:"127.0.0.1"}});
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome"});
try {
  const page=await browser.newPage({viewport:{width:1280,height:720},timezoneId:"UTC"});
  await page.goto(server.resolvedUrls.local[0]+"panorama/");
  const el=id=>page.locator("#"+id);
  await el("date").fill("2026-01-15");
  await el("landscape").selectOption("city");
  await el("names").click();
  await el("sky").press("Shift+ArrowDown");
  await el("sky").press("Shift+ArrowLeft");
  for(let n=0;n<4;n++) await el("sky").press("+");
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const capture=async label=>{
    await settle();
    await page.screenshot({path:output+"/"+label+".jpg",quality:94});
  };
  for (const [time,label] of [["12:00","noon"],["17:25","dusk"],["21:00","night"]]) {
    await el("time").fill(time);
    await el("immerse").click();
    await capture(label);
    await el("leave-immersive").click();
  }
  await el("immerse").click();
  const facade=async()=>{
    await settle();
    return el("overlay").evaluate(c=>{
      const canvas=document.createElement("canvas");
      canvas.width=840; canvas.height=220;
      const copy=canvas.getContext("2d");
      copy.drawImage(c,-220,-320);
      return canvas.toDataURL();
    });
  };
  const first=await facade();
  await el("sky").press("Shift+ArrowRight");
  await settle();
  await el("sky").press("Shift+ArrowLeft");
  assert.ok(await facade()===first,"window lighting changed on return");
  await el("sky").press("Home");
  await capture("wide");
  console.log("Residential views and return check passed");
} finally {
  await browser.close();
  await server.close();
}
