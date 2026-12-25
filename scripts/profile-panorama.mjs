import {chromium} from "playwright";
import {preview} from "vite";
import {mkdirSync,writeFileSync} from "node:fs";
import {cpus} from "node:os";
import assert from "node:assert/strict";

const output = process.argv[2] || "/tmp/altair-panorama";
mkdirSync(output,{recursive:true});
const server = await preview({preview:{port:0,host:"127.0.0.1"}});
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome"});
const results = {cpu:cpus()[0].model,browser:browser.version(),viewport:"1280×800 @1",runs:[]};

// Use an entirely local, repeatable panorama fixture. No uploading, GPS or real user data.
async function photo(page) {
  await page.locator("#landscape").selectOption("edit");
  const data = await page.evaluate(()=>{
    const c=document.createElement("canvas");
    c.width=1024; c.height=512;
    const ctx=c.getContext("2d");
    ctx.fillStyle="#364035"; ctx.fillRect(0,0,1024,512);
    return c.toDataURL().split(",")[1];
  });
  await page.locator("#photo-file").setInputFiles({name:"local.png",mimeType:"image/png",buffer:Buffer.from(data,"base64")});
  await page.locator("#trace").waitFor();
  const box=await page.locator("#trace").boundingBox();
  await page.mouse.move(box.x+1,box.y+.46*box.height);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width-1,box.y+.46*box.height,{steps:8});
  await page.mouse.up();
  await page.locator("#use-photo").click();
  assert.equal(await page.locator("#landscape").inputValue(),"photo");
}
async function run(round,mode) {
  const page = await browser.newPage({viewport:{width:1280,height:800},timezoneId:"UTC",deviceScaleFactor:1});
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  if(mode==="slow") await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
  await page.addInitScript(fallback=>{
    if(fallback) {
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args) {
        return type==="webgl2"?null:get.call(this,type,...args);
      };
    }
    window.longTasks=[];
    new PerformanceObserver(list=>longTasks.push(...list.getEntries().map(x=>Math.round(x.duration))))
      .observe({type:"longtask",buffered:true});
    window.nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    new MutationObserver((_,observer)=>{
      if(document.querySelector("main")&&!document.querySelector("#boot")){
        observer.disconnect();
        window.ready=performance.now();
        nextFrame().then(()=>window.drawn=performance.now());
      }
    }).observe(document,{subtree:true,childList:true});
  },mode==="canvas");
  const row={round,mode};
  const snap = async name=>{
    if(round===1 && mode==="normal") await page.screenshot({path:output+"/"+name+".jpg",quality:85});
  };
  const click = id=>page.evaluate(id=>document.getElementById(id).click(),id);
  const metrics = async()=>Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(m=>[m.name,m.value]));
  const heap = async()=>Math.round((await cdp.send("Runtime.getHeapUsage")).usedSize/1024);
  const collect = async()=>{await cdp.send("HeapProfiler.collectGarbage");return heap();};
  async function cycle(key,count=60) {
    const before=await metrics();
    const frame=await page.evaluate(async({key,count})=>{
      const get=id=>document.getElementById(id);
      const input=(id,v)=>{get(id).value=v;get(id).dispatchEvent(new Event("input",{bubbles:true}));};
      const times=[];
      await nextFrame();
      for(let i=0;i<count;i++){
        const start=performance.now();
        if(key==="time"||key==="preview") {
          for(let j=0;j<6;j++){
            const m=(i*6+j)%60;
            if(key==="time") input("time","21:"+String(m).padStart(2,"0"));
            else input("night-time",480+m);
          }
        } else if(key==="search") input("search",["牛","牛郎","牛郎星"][i%3]);
        else if(key!=="play") get("sky").dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight"}));
        await nextFrame();
        times.push(performance.now()-start);
      }
      times.sort((a,b)=>a-b);
      const pct=q=>+times[Math.ceil(q*times.length)-1].toFixed(1);
      return {p50:pct(.5),p95:pct(.95),max:pct(1)};
    },{key,count});
    const after=await metrics();
    row[key]={...frame,taskMs:+((after.TaskDuration-before.TaskDuration)*1000/count).toFixed(2),
      layouts:after.LayoutCount-before.LayoutCount};
  }
  try {
    for(const stage of ["cold","warm"]) {
      if(stage==="cold") await page.goto(server.resolvedUrls.local[0]+"panorama/");
      else await page.reload();
      await page.waitForFunction(()=>window.drawn);
      await page.locator("#date").fill("2026-08-15");
      await page.locator("#credit").waitFor();
      row[stage]=await page.evaluate(()=>{
        const resources=performance.getEntriesByType("resource");
        return {ready:Math.round(ready),drawn:Math.round(drawn),resources:resources.length,
          bytes:resources.reduce((sum,r)=>sum+r.transferSize,0),png:resources.filter(r=>r.name.endsWith(".png")).length,
          renderer:document.querySelector("#lights").dataset.renderer};
      });
      assert.equal(row[stage].png,0);
    }
    await snap("first");
    await cycle("turn");
    await click("reset");
    await cycle("search",24);
    await snap("search");
    await page.locator("#search").press("Enter");
    await cycle("time",20);
    await click("preview-night");
    await cycle("preview",20);
    await snap("preview");
    await click("night-restore");
    await click("dismiss");
    await click("reset");
    await page.locator("#time").fill("21:00");
    await page.locator("#speed").selectOption("60");
    await click("play");
    await cycle("play",90);
    await snap("play");
    await click("play");
    await page.locator("#time").fill("21:00");
    await click("quality");
    await snap("brightness");
    await click("close-conditions");
    await click("split");
    await cycle("split");
    await snap("split");
    await click("join");
    await click("reset");
    await photo(page);
    await cycle("photo",36);
    await page.locator("#landscape").selectOption("edit");
    await click("forget-photo");
    await page.locator("#landscape").selectOption("hills");
    await page.locator("#city").fill("Sydney");
    await page.locator("#city").press("Enter");
    await click("reset");
    row.heapBeforeKiB=await collect();
    row.heapSamplesKiB=[];
    for(let i=0;i<20;i++){
      const start=Date.now();
      await click("constellation-art");
      await page.waitForFunction(()=>[...document.querySelectorAll("#artwork img")].some(img=>img.naturalWidth));
      if(i===0) row.artMs=Date.now()-start;
      row.heapSamplesKiB.push(await heap());
      await click("constellation-art");
      await page.waitForFunction(()=>!document.querySelector("#artwork img"));
    }
    row.heapAfterKiB=await collect();
    Object.assign(row,await page.evaluate(()=>({longTasks:longTasks.length, longest:Math.max(0,...longTasks),
      images:performance.getEntriesByType("resource").filter(r=>r.name.endsWith(".png")).length})));
    results.runs.push(row);
    console.log(JSON.stringify(row));
    writeFileSync(output+"/profile.json",JSON.stringify(results,null,2));
  } finally {await page.close();}
}

async function stress() {
  const page=await browser.newPage({viewport:{width:1280,height:800},timezoneId:"UTC"});
  await page.goto(server.resolvedUrls.local[0]+"panorama/");
  await page.locator("#date").fill("2026-08-15");
  await page.locator("#credit").waitFor();
  const cdp=await page.context().newCDPSession(page);
  const samples=[];
  for(let round=1; round<=20; round++) {
    await photo(page);
    const scene=page.locator("#landscape");
    await scene.selectOption("city");
    await scene.selectOption("photo");
    await scene.selectOption("edit");
    await page.locator("#forget-photo").click();
    assert.equal(await scene.inputValue(),"hills");
    if(round===1 || round%5===0){
      await cdp.send("HeapProfiler.collectGarbage");
      samples.push({round,...await cdp.send("Runtime.getHeapUsage")});
    }
  }
  await page.locator("#constellation-art").click();
  const images=await page.evaluate(async()=>{
    const sky=document.querySelector("#sky");
    for(let i=0;i<112;i++) {
      sky.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight"}));
      await new Promise(requestAnimationFrame);
    }
    const all=[...document.querySelectorAll("#artwork img")];
    return {total:all.length,hidden:all.filter(img=>img.hidden && img.naturalWidth).length};
  });
  assert.ok(images.total>0 && images.hidden<=8);
  writeFileSync(output+"/stress.json",JSON.stringify({samples,images},null,2));
  await page.close();
}
// Repeat a short, reversible motion. Drop four warm-up frames and report
// event-to-next-animation-frame timings, not display latency.
async function motion() {
  const page=await browser.newPage({viewport:{width:1280,height:800},timezoneId:"UTC",deviceScaleFactor:1});
  const cdp=await page.context().newCDPSession(page);
  await page.goto(server.resolvedUrls.local[0]+"panorama/");
  await page.locator("#date").fill("2026-08-15");
  await page.locator("#credit").waitFor();
  for(const scene of ["hills","photo"]){
   if(scene==="photo") await photo(page);
   for(const slowdown of [1,4]) {
     await cdp.send("Emulation.setCPUThrottlingRate",{rate:slowdown});
     for(let round=1;round<=3;round++) for(const axis of (round===2?["tilt","turn","zoom"]:["turn","tilt","zoom"])){
      await page.locator("#reset").click();
      const sample=await page.evaluate(async axis=>{
        const sky=document.getElementById('sky'),angles=()=>document.getElementById(axis==='zoom'?'field':'angles').innerText;
        const frame=()=>new Promise(r=>requestAnimationFrame(r));
        const keys=axis==='zoom'?['+','-']:axis==='tilt'?['ArrowDown','ArrowUp']:['ArrowRight','ArrowLeft'];
        const t=[],seen=[];
        await frame();await frame();
        for(let i=0;i<44;i++){
         let start=performance.now();
         sky.dispatchEvent(new KeyboardEvent('keydown',{key:keys[i%2]}));
         await frame();if(i>3)t.push(performance.now()-start);
         if(i<2) seen.push(angles());
        }
        t.sort((a,b)=>a-b);
        return {seen,median:+t[19].toFixed(1),p95:+t[37].toFixed(1),above100:t.filter(x=>x>100).length};
      },axis);
      assert.notEqual(sample.seen[0],sample.seen[1]);
      const row={scene,slowdown,axis,round,...sample};
      results.runs.push(row);
      writeFileSync(output+"/motion.json",JSON.stringify(results,null,2));
     }
   }
  }
  await page.close();
}
try {
  if (process.argv.includes("--stress")) await stress();
  else if (process.argv.includes("--motion")) await motion();
  else for(let i=1;i<=3;i++) for(const mode of ["normal","canvas","slow"]) await run(i,mode);
} finally {await browser.close();await server.close();}
