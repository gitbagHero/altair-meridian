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
    for (const method of ["clearRect","fillText"]) {
      const original = proto[method];
      proto[method] = function(...args) {
        const canvas = this.canvas;
        if (["copy","cone"].includes(canvas.id)) {
          if (method==="clearRect") canvas.words=[];
          else canvas.words.push(args[0]);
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
      assert.equal(await el("angles").innerText(),view);
      if (mode==="modern") await save(density);
    }
  }
  await search("木星");
  assert.deepEqual((await words()).sort(),["东","北","南","西"].sort());
  await el("map-labels").selectOption("compact");
  await settle();
  assert.ok((await words()).includes("木星"));
  await page.setViewportSize({width:960,height:580});
  await settle();
  for (const id of ["chart-mode","map-labels","join"]) {
    assert.ok(await el(id).evaluate(e=>{
      const r=e.getBoundingClientRect();
      return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===e;
    }),id);
  }
  await save("minimum");
  await el("join").click();
  assert.deepEqual(errors,[]);
  console.log("Split map, three cultures, label density, solar targets and minimum viewport passed.");
} finally {
  await browser.close();
  await server?.close();
}
