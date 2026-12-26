// Production build. Pass a P50 dist directory to compare, or a published URL.
import {chromium} from "playwright";
import {preview} from "vite";
import {mkdirSync} from "node:fs";
import assert from "node:assert/strict";

const output=process.argv[2] || "/tmp/altair-style";
const source=process.argv[3], live=source?.startsWith("https://");
mkdirSync(output,{recursive:true});
const serve=outDir=>preview({build:{outDir},preview:{port:0,host:"127.0.0.1"}});
const server=live ? undefined : await serve("dist");
const baseline=source && !live ? await serve(source) : undefined;
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome"});
const errors=[];
const frames=page=>page.evaluate(async()=>{
  for(let i=0;i<3;i++) await new Promise(r=>requestAnimationFrame(r));
});
async function start(base,canvas=false) {
  const page=await browser.newPage({viewport:{width:1280,height:800},timezoneId:"UTC"});
  page.setDefaultTimeout(10000);
  page.on("pageerror",e=>errors.push(e.message));
  if(canvas) {
    await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args) {
        return type==="webgl2" ? null : get.call(this,type,...args);
      };
    });
    await page.route("**/*eso0932a*.jpg",route=>route.abort());
  }
  await page.goto(base+"panorama/",{timeout:60000});
  await page.locator("#date").fill("2026-01-15");
  if(canvas) await page.waitForFunction(()=>document.querySelector("#galaxy").disabled);
  else await page.locator("#credit").waitFor();
  await page.locator("#quick-dark").click();
  await page.locator("#names").click();
  await page.locator("#sky").press("Home");
  await frames(page);
  return page;
}
const skyShot=page=>page.screenshot({clip:{x:320,y:165,width:650,height:450}});
const state=page=>page.evaluate(()=>["limit","quality","quality-value","site","phase","sun-height","angles","field","utc"]
  .map(id=>document.getElementById(id).textContent));
async function select(page,style) {
  const toggle=page.locator("#environment summary");
  await toggle.click();
  await page.locator('#render-style input[value="'+style+'"]').check();
  await toggle.click();
  await frames(page);
}
async function save(page,name) {
  await page.mouse.move(0,0);
  await frames(page);
  await page.screenshot({path:output+"/"+name+".jpg",quality:96});
}
try {
  const summerView=async page=>{
    await page.locator("#date").fill("2026-08-15");
    for(let n=0;n<3;n++) await page.locator("#sky").press("Shift+ArrowRight");
    await frames(page);
  };
  let reference, summerReference;
  if(baseline) {
    const old=await start(baseline.resolvedUrls.local[0]);
    reference=await skyShot(old);
    await summerView(old);
    summerReference=await skyShot(old);
    await old.close();
  }
  for (const canvas of [false,true]) {
    const page=await start(live?source:server.resolvedUrls.local[0],canvas);
    const el=id=>page.locator("#"+id);
    const renderer=await el("lights").getAttribute("data-renderer");
    if(canvas) assert.equal(renderer,"canvas");
    assert.ok(await el("restore-style").isHidden());
    const initial=await state(page);
    const natural=await skyShot(page);
    if(reference && !canvas) assert.ok(reference.equals(natural),"natural sky changed from P50");
    if(!canvas) await save(page,"natural");
    await select(page,"glow");
    assert.deepEqual(await state(page),initial);
    assert.ok(await el("restore-style").isVisible());
    assert.ok(!natural.equals(await skyShot(page)),"no glow on "+renderer);
    if(!canvas) await save(page,"glow");
    await el("immerse").click();
    await el("restore-style").click();
    await el("leave-immersive").click();
    await frames(page);
    assert.ok(natural.equals(await skyShot(page)),"restoring natural did not restore pixels");
    await select(page,"vivid");
    assert.match(await el("restore-style").innerText(),/星河模拟/);
    assert.deepEqual(await state(page),initial);
    assert.ok(!natural.equals(await skyShot(page)));
    if(!canvas) await save(page,"vivid");
    await el("split").click();
    await el("restore-style").waitFor();
    await frames(page);
    const left=()=>el("copy").evaluate(c=>c.toDataURL());
    const before=await left();
    await select(page,"natural");
    assert.ok(before===await left(),"style changed the chart");
    await select(page,"vivid");
    await el("join").click();
    await el("learn").click();
    await el("restore-style").waitFor({state:"hidden"});
    await el("exit-lessons").click();
    await el("restore-style").waitFor();
    await el("restore-style").click();
    await frames(page);
    assert.ok(natural.equals(await skyShot(page)));
    if(!canvas) {
      await summerView(page);
      if(summerReference) assert.ok(summerReference.equals(await skyShot(page)),"natural galaxy changed from P50");
      await save(page,"summer-natural");
      const summer=await state(page);
      await select(page,"vivid");
      assert.deepEqual(await state(page),summer);
      await save(page,"summer-vivid");
      const band=await skyShot(page);
      const toggle=page.locator("#environment summary");
      await toggle.click();
      await el("galaxy").uncheck();
      await toggle.click();
      await frames(page);
      assert.ok(!band.equals(await skyShot(page)));
      assert.ok(await el("credit").isHidden());
      await toggle.click();
      await el("galaxy").check();
      await toggle.click();
      await frames(page);
      assert.ok(band.equals(await skyShot(page)));
      await el("quick-dark").click();
      await el("landscape").selectOption("city");
      await save(page,"city");
      await el("date").fill("2026-01-15");
      await el("time").fill("17:30");
      for(let n=0;n<3;n++) await el("sky").press("Shift+ArrowRight");
      await save(page,"dusk");
      await el("time").fill("12:00");
      await frames(page);
      const noon=await skyShot(page);
      await select(page,"natural");
      assert.ok(noon.equals(await skyShot(page)),"noon changed");
      await el("time").fill("21:00");
      await el("sky").press("Home");
      for (const [width,height] of [[1280,800],[320,568],[390,844],[667,375],[960,580]]) {
        await page.setViewportSize({width,height});
        await frames(page);
        await toggle.click();
        const panel=page.locator("#environment > div");
        assert.ok(await panel.evaluate(e=>{
          const r=e.getBoundingClientRect();
          return r.left>=0 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1 && e.scrollWidth<=e.clientWidth+1;
        }),"panel overflow at "+width);
        const radios=page.locator("#render-style input");
        await radios.first().focus();
        await radios.first().press("ArrowRight");
        await page.keyboard.press("ArrowRight");
        assert.ok(await radios.last().isChecked(),"keyboard preset");
        if(width===390 || width===1280) await save(page,"picker-"+width);
        await toggle.click();
        await frames(page);
        await el("restore-style").click({trial:true});
        if(width===320) await save(page,"small");
        if(await el("tools-toggle").isVisible()) await el("tools-toggle").click();
        await el("immerse").click();
        await frames(page);
        await el("restore-style").click();
        await el("leave-immersive").click();
        await frames(page);
        assert.ok(await radios.first().isChecked());
      }
    }
    await page.close();
    console.log(renderer,"glow, vivid, restore, readings, split and immersive passed");
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await server?.close();
  await baseline?.close();
}
