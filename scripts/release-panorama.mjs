// Run after building both pages. Optionally supply a chart-only dist directory
// to exercise the same P26c bookmark during maintenance, or a published URL.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {preview} from "vite";

const arg=process.argv[2];
const live=arg?.startsWith("https://");
const serve=outDir=>preview({build:{outDir},preview:{host:"127.0.0.1",port:0}});
const site={name:"北京",latitude:39.9,longitude:116.41,timeZone:"Asia/Shanghai"};
const visit={site,date:"2026-08-15",time:"21:00",utc:"2026-08-15T13:00:00.000Z",target:"star:97649"};
const settings={galaxy:false,color:false,faint:true,mode:"modern",deep:"自动",constellationLines:true,
  constellationNames:true,asterismLines:true,asterismNames:true,backgroundStars:true,starNames:true};
const hash="#sky="+encodeURIComponent(JSON.stringify({version:1,site,date:visit.date,time:visit.time,
  instant:visit.utc,target:visit.target,settings,trail:false,night:false}));
const entry={visit,view:{azimuth:140.7433119069501,altitude:53.03622383890634,fov:76},
  diameter:6,enabled:false,conditions:"低丘旷野 · 无可用区间 · 可手动输入 · 条件未知 · 以假设暗夜演示",
  notes:"P26c 兼容性检查",outcome:"未记录"};
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome"});
let server,maintenance;
try {
  const page=await browser.newPage({timezoneId:"UTC"});
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(60000);
  const el=id=>page.locator("#"+id);
  if (arg && !live) {
    maintenance=await serve(arg);
    await page.goto(maintenance.resolvedUrls.local[0]+"panorama/"+hash);
    await page.getByText("全景星空维护中").waitFor();
    await page.getByRole("link",{name:"打开二维星图"}).click();
    await el("planisphere").waitFor();
    assert.equal(await page.locator(".open-panorama").count(),0);
  }
  if (!live) server=await serve("dist");
  const root=live?arg:server.resolvedUrls.local[0];
  await page.goto(root+"panorama/"+hash);
  await el("target-name").waitFor();
  assert.equal(await el("target-name").innerText(),"河鼓二");
  await el("city").fill("Sydney");
  await el("city").press("Enter");
  assert.equal(await el("site").innerText(),"悉尼");
  await el("kit").click();
  const buffer=Buffer.from(JSON.stringify({format:"altair-panorama/1",entries:[entry]}));
  await el("log-file").setInputFiles({name:"P26c.json",mimeType:"application/json",buffer});
  await page.locator("#log-list summary").click();
  await page.locator("#log-list button").first().click();
  assert.equal(await el("site").innerText(),"北京");
  assert.match(await el("utc").textContent(),/2026-08-15 13:00/);
  await page.context().setOffline(true);
  await el("search").fill("织女星");
  await el("search").press("Enter");
  assert.match(await el("target-name").innerText(),/织女/);
  await el("track").click();
  await el("play").click();
  await el("quick-dark").click();
  assert.equal(await el("play").getAttribute("aria-pressed"),"false");
  await el("immerse").click();
  await el("leave-immersive").waitFor();
  await el("sky").press("+");
  await page.waitForFunction(()=>document.querySelector("#field").textContent.includes("60.8"));
  await page.keyboard.press("Escape");
  assert.equal(await el("track").getAttribute("aria-pressed"),"true");
  await el("sky").press("ArrowLeft");
  await page.waitForFunction(()=>document.querySelector("#track").getAttribute("aria-pressed")==="false");
  await el("back-chart").waitFor();
  console.log("Legacy link, log replay and offline controls passed",root);
} finally {
  await browser.close();
  await maintenance?.close();
  await server?.close();
}
