// Run against the built preview, or pass the published site as the second argument.
import {chromium} from "playwright";
import {preview} from "vite";
import {mkdirSync} from "node:fs";
import assert from "node:assert/strict";

const output = process.argv[2] || "/tmp/altair-split";
mkdirSync(output,{recursive:true});
const server = process.argv[3] ? null : await preview({preview:{port:0,host:"127.0.0.1"}});
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome"});
try {
  const page = await browser.newPage({timezoneId:"UTC",viewport:{width:1280,height:800}});
  const errors = [];
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const proto = CanvasRenderingContext2D.prototype;
    for (const method of ["clearRect","fillText","stroke"]) {
      const original = proto[method];
      proto[method] = function(...args) {
        const canvas = this.canvas;
        if (["copy","cone","overlay"].includes(canvas.id)) {
          if (method==="clearRect") { canvas.words=[]; canvas.strokes=[]; }
          else if (method==="fillText") canvas.words.push(args[0]);
          else canvas.strokes.push(this.strokeStyle);
        }
        return original.apply(this,args);
      };
    }
  });
  await page.goto((process.argv[3] || server.resolvedUrls.local[0])+"panorama/");
  const el = id=>page.locator("#"+id);
  const settle = ()=>page.evaluate(async()=>{
    for (let i=0;i<3;i++) await new Promise(resolve=>requestAnimationFrame(resolve));
  });
  const words = ()=>page.evaluate(()=>["copy","cone"].flatMap(id=>document.getElementById(id).words));
  const search = async name=>{
    await el("search").fill(name);
    await el("search").press("Enter");
    await settle();
  };
  const save = name=>page.screenshot({path:output+"/"+name+".jpg",quality:92});
  await el("date").fill("2026-01-15");
  await el("time").fill("21:00");
  await search("天狼");
  await el("split").click();
  await settle();
  assert.equal(await el("map-labels").inputValue(),"compact");
  const strokes = id=>el(id).evaluate(canvas=>canvas.strokes);
  const ring = async id=>(await strokes(id)).filter(color=>color==="#ffda9d").length;
  const view = await el("angles").innerText();
  for (const mode of ["modern","traditional","compare"]) {
    await el("chart-mode").selectOption(mode);
    for (const density of ["compact","all","off"]) {
      await el("map-labels").selectOption(density);
      await settle();
      const labels = await words();
      const compass = ["北","东","南","西"];
      for (const name of compass) assert.ok(labels.includes(name));
      const names = labels.filter(text=>!compass.includes(text));
      if (density==="compact") {
        assert.ok(names.includes("天狼") && names.length<=4,names.join());
        assert.equal(new Set(names).size,names.length);
      } else if (density==="off") assert.deepEqual(names,[]);
      else assert.ok(names.length>4 && names.some(name=>/^[木土火金水]星$/.test(name)),names.join());
      assert.equal(await ring("cone"),4);
      assert.equal(await ring("overlay"),4);
      assert.ok(!(await strokes("cone")).includes("#88e4ff"));
      assert.equal(await el("angles").innerText(),view);
      if (mode==="modern") await save(density);
    }
  }
  await el("sky").press("ArrowRight");
  await el("sky").press("ArrowRight");
  await el("sky").press("ArrowRight");
  await settle();
  assert.equal(await ring("cone"),4);
  assert.ok((await strokes("cone")).includes("#88e4ff"));
  await el("center").click();
  await settle();
  assert.equal(await el("angles").innerText(),view);
  await search("木星");
  assert.deepEqual((await words()).sort(),["东","北","南","西"].sort());
  const jupiter = await el("cone").evaluate(c=>{
    const t=c.getContext("2d").getTransform();
    const r=c.getBoundingClientRect();
    return [r.left+t.e*r.width/c.width,r.top+t.f*r.height/c.height];
  });
  await el("dismiss").click();
  await settle();
  await page.mouse.click(...jupiter);
  await settle();
  assert.equal(await el("target-name").innerText(),"木星");
  await el("map-labels").selectOption("compact");
  await settle();
  assert.ok((await words()).includes("木星"));
  await search("M42");
  assert.match(await el("target-name").innerText(),/星云/);
  assert.ok((await words()).some(w=>w.includes("星云")));
  assert.equal(await ring("cone"),4);
  await search("木星");
  await search("猎户座");
  assert.equal(await ring("cone"),0);
  for (const mode of ["compare","traditional","modern"]) {
    await el("chart-mode").selectOption(mode);
    await settle();
    assert.equal((await words()).includes("猎户座"),mode!=="traditional");
    assert.equal((await strokes("copy")).includes("#ffd892"),mode!=="traditional");
  }
  await save("orion");
  await el("figure-highlight").click();
  await settle();
  assert.ok(!(await strokes("copy")).includes("#ffd892"));
  await el("figure-highlight").click();
  await el("map-labels").selectOption("off");
  await settle();
  assert.equal((await words()).length,4);
  assert.ok((await strokes("copy")).includes("#ffd892"));
  await search("参宿");
  assert.equal((await words()).length,4);
  assert.ok((await strokes("copy")).includes("#ffce85"));
  await el("map-labels").selectOption("compact");
  for (const mode of ["compare","traditional","modern"]) {
    await el("chart-mode").selectOption(mode);
    await settle();
    assert.ok((await words()).includes("参宿"));
    assert.ok((await strokes("copy")).includes("#ffce85"));
  }
  await el("figure-highlight").click();
  await settle();
  assert.ok(!(await strokes("copy")).includes("#ffce85"));
  await el("figure-highlight").click();
  await search("冬季大三角");
  assert.ok((await words()).includes("冬季大三角"));
  await save("winter-triangle");
  await el("map-labels").selectOption("off");
  await search("南十字座");
  assert.match(await el("figure-state").innerText(),/地平线以下/);
  assert.ok(!(await strokes("copy")).includes("#ffd892"));
  await el("figure-close").click();
  await el("map-labels").selectOption("compact");
  await settle();
  assert.equal(await ring("cone"),4);
  assert.ok((await words()).includes("木星"));
  await search("天狼");
  await el("time").fill("12:00");
  await settle();
  assert.equal(await ring("cone"),0);
  assert.ok(!(await words()).includes("天狼"));
  await search("太阳");
  assert.ok((await words()).includes("太阳"));
  assert.equal(await ring("cone"),4);
  await el("time").fill("21:00");
  await el("date").fill("2026-01-03");
  await search("月亮");
  assert.ok((await words()).includes("月亮"));
  assert.equal(await ring("cone"),4);
  await el("date").fill("2026-01-15");
  await search("天狼");
  await el("chart-mode").selectOption("compare");
  await page.setViewportSize({width:960,height:580});
  await settle();
  for (const id of ["chart-mode","map-labels","join"]) {
    assert.ok(await el(id).evaluate(e=>{
      const r=e.getBoundingClientRect();
      return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===e;
    }),id);
  }
  await save("minimum");
  await page.setViewportSize({width:959,height:580});
  await el("split-panel").waitFor({state:"hidden"});
  await page.setViewportSize({width:960,height:580});
  await el("split").click();
  await settle();
  assert.equal(await el("target-name").innerText(),"天狼");
  assert.equal(await ring("cone"),4);
  await el("join").click();
  assert.deepEqual(errors,[]);
  console.log("Split map, three cultures, label density, target rings, solar bodies, M42, figure focus and viewport boundary passed.");
} finally {
  await browser.close();
  await server?.close();
}
