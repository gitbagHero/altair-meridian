import {chromium} from "playwright";
import {preview} from "vite";
import {mkdirSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";

const output = process.argv[2] || "/tmp/altair-panorama";
mkdirSync(output,{recursive:true});
const server=await preview({preview:{port:0,host:"127.0.0.1"}});
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome"});
const samples=[];
try {
  const page=await browser.newPage({timezoneId:"UTC"});
  await page.goto(server.resolvedUrls.local[0]+"panorama/");
  await page.locator("#date").fill("2026-08-15");
  await page.locator("#credit").waitFor();
  page.setDefaultTimeout(3500);
  const el=id=>page.locator("#"+id);
  const click=id=>page.evaluate(id=>document.getElementById(id).click(),id);
  async function inspect(name,save) {
    const row=await page.evaluate(async name=>{
      for(let i=0;i<2;i++) await new Promise(r=>requestAnimationFrame(r));
      const issues=[];
      const controls=document.querySelectorAll(
        "#tools-toggle,#back-chart,#carry,#search,#landscape,#city,#environment summary,#learn,#preview-night,#kit,#quality,#quick-dark,#immerse,nav button,#mini-toggle,#split,.dock :is(input,select,button),#figure-name,#figure-close,#figure-highlight,#figure-fit,#dismiss,#target-name,#center,#track,#more-info,#mini");
      for(const el of controls) {
        const {x,y,width,height}=el.getBoundingClientRect();
        if(!width || !height || getComputedStyle(el).visibility==="hidden") continue;
        const label=el.id||el.className||el.tagName;
        if(x<-.5||y<-.5||x+width>innerWidth+.5||y+height>innerHeight+.5) issues.push(label+" outside");
        const hit=document.elementFromPoint(x+width/2,y+height/2);
        if(!el.contains(hit) && !hit?.closest(".picker ul")) issues.push(label+" under "+(hit?.id||hit?.tagName||"edge"));
      }
      const list=document.querySelector(".picker ul:not([hidden])");
      if(list){
        const {x,y,right,bottom}=list.getBoundingClientRect();
        if(x<0||y<0||right>innerWidth||bottom>innerHeight) issues.push(list.id+" outside");
      }
      return {width:innerWidth,height:innerHeight,name,issues};
    },name);
    samples.push(row);
    if(save) await page.screenshot({path:output+"/"+row.width+"x"+row.height+"-"+name+".jpg",quality:88});
  }
  async function panels(width,height) {
    const state=()=>page.evaluate(()=>["target-name","angles","field","utc","site"].map(id=>document.getElementById(id).textContent));
    const initial=await state();
    const compact=await el("tools-toggle").isVisible();
    if (await el("more-info").isVisible()) {
      await el("more-info").click();
      assert.ok(await el("target-info").isVisible());
      await page.keyboard.press("Escape");
      assert.ok(await el("target-info").isHidden());
    }
    for(const [button,dialog] of [["kit","kit-dialog"],["preview-night","overnight"]]) {
      if(compact) await el("tools-toggle").click();
      await el(button).click();
      await el(dialog).waitFor();
      assert.ok(await el(dialog).evaluate(d=>d.scrollWidth<=d.clientWidth+1),dialog+" "+width);
      await page.keyboard.press("Escape");
      await el(dialog).waitFor({state:"hidden"});
      await page.waitForFunction(id=>document.activeElement.id===id,compact?"tools-toggle":button);
    }
    await el("quality").click();
    await el("close-conditions").click();
    assert.ok(await el("quality").evaluate(el=>el===document.activeElement));
    if(width>=960 && height>=580) {
      await el("split").click();
      await el("join").waitFor();
      assert.ok(await el("split-tools").evaluate(e=>e.getBoundingClientRect().right<=e.parentElement.getBoundingClientRect().right));
      await el("join").click();
    }
    assert.deepEqual(await state(),initial);
  }
  for(const [width,height] of [[1440,900],[1024,720],[960,580],[768,600],[390,844],[844,390],[720,450],[320,568],
    [959,579],[961,581],[755,620],[621,535],[620,535],[801,760],[911,621],[1121,685],[681,768]]) {
    await page.setViewportSize({width,height});
    await inspect("sky",true);
    await page.locator("#search").fill("牛");
    await inspect("suggest",width===390);
    await page.locator("#search").fill("牛郎星");
    await page.locator("#search").press("Enter");
    assert.equal(await page.locator("#target-name").textContent(),"河鼓二");
    await inspect("selected",true);
    if([1440,1024,960,768,390,844,720,320].includes(width)) await panels(width,height);
    await click("dismiss");
    await el("search").fill("夏季大三角");
    await el("search").press("Enter");
    assert.equal(await el("figure-name").innerText(),"夏季大三角");
    await inspect("pattern",true);
    await el("figure-close").click();
    await click("reset");
  }
  await page.setViewportSize({width:1280,height:800});
  await page.evaluate(()=>{
    const canvas=document.querySelector("#overlay"), ctx=canvas.getContext("2d");
    const original=ctx.fillText;
    window.ticks=[];
    ctx.fillText=function(text,x,y,...args) {
      if (/^\d+°$/.test(text)) window.ticks.push({text,x,y});
      original.call(this,text,x,y,...args);
    };
  });
  await el("reset").click();
  await page.waitForFunction(()=>window.ticks.length);
  assert.ok(await el("disc").evaluate(disc=>{
    const b=disc.getBoundingClientRect();
    return window.ticks.every(t=>t.x<b.left-16 || t.x>b.right+16 || t.y<b.top || t.y>b.bottom+12);
  }),"compass text under mini map controls");
  // Move the tick from the buttons to the map itself before collapsing it.
  await el("sky").press("ArrowDown");
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert.ok(!await page.evaluate(()=>window.ticks.some(t=>t.text==="105°")));
  await el("mini-toggle").click();
  await page.waitForFunction(()=>window.ticks.some(t=>t.text==="105°"));
  await el("mini-toggle").click();
  await page.evaluate(()=>{delete document.querySelector("#overlay").getContext("2d").fillText; delete window.ticks;});
  // Hit-test the actual option and the sky, not only panel bounding boxes.
  const clearCentre = async () => {
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert.ok(await el("sky").evaluate(sky=>{
      const b=sky.getBoundingClientRect();
      return [-16,0,16].every(y=>[-16,0,16,52].every(x=>
        document.elementFromPoint(b.x+b.width/2+x,b.y+b.height/2+y)===sky));
    }),"target and name must be unobstructed");
  };
  await el("date").fill("2026-01-15");
  await el("time").fill("21:00");
  await el("search").fill("天狼");
  await el("search").press("Enter");
  await el("track").click();
  for (const [width,height] of [[390,844],[320,568],[430,932],[667,375],[844,390],[720,450],[568,320]]) {
    await page.setViewportSize({width,height});
    await el("layers-toggle").click();
    await clearCentre();
    const misses=await page.locator("#layers button,#quality,#play,#layers-toggle").evaluateAll(buttons=>
      buttons.filter(button=>{
        const b=button.getBoundingClientRect();
        return [6,b.width/2,b.width-6].some(x=>[6,b.height/2,b.height-6].some(y=>
          !button.contains(document.elementFromPoint(b.x+x,b.y+y))));
      }).map(button=>button.id));
    assert.deepEqual(misses,[],width+"px layer hit areas: "+misses);
    await el("constellation-names").click();
    await page.screenshot({path:output+"/"+width+"x"+height+"-layers.jpg"});
    await el("constellation-names").click();
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate(()=>document.activeElement.id),"layers-toggle");
    assert.equal(await el("track").getAttribute("aria-pressed"),"true");
  }
  await page.setViewportSize({width:390,height:844});
  await el("landscape").selectOption("city");
  for(const [time,reason] of [["18:50","地景遮挡"],["12:00","等待升起 · 将恢复追踪"],["21:00",""]]) {
    await el("time").fill(time);
    await page.waitForFunction(reason=>document.querySelector("#target-alert").textContent===reason,reason);
    if(reason) assert.ok(await el("target-alert").isVisible());
    await page.screenshot({path:output+"/card-"+time.replace(":","")+".jpg"});
  }
  await el("tools-toggle").click();
  await el("preview-night").click();
  await el("night-plot").waitFor();
  for(const [width,height] of [[844,390],[667,375],[568,320]]) {
    await page.setViewportSize({width,height});
    await el("night-plot").waitFor({state:"hidden"});
    assert.ok(await el("overnight").evaluate(d=>d.getBoundingClientRect().top>innerHeight/2+18));
    await page.screenshot({path:output+"/"+width+"-preview.jpg"});
    await el("night-curve").click();
    await el("night-plot").waitFor();
    await el("night-curve").click();
  }
  await el("night-time").fill("360");
  await el("night-restore").click();
  assert.equal(await el("time").inputValue(),"21:00");
  assert.equal(await el("track").getAttribute("aria-pressed"),"true");
  await el("landscape").selectOption("hills");
  await click("constellation-lines");
  await click("constellation-art");
  await page.waitForFunction(()=>document.querySelector("#artwork img")?.naturalWidth);
  for(const [width,height] of [[1280,800],[390,844],[320,568],[667,375]]) {
    await page.setViewportSize({width,height});
    const compact=await el("tools-toggle").isVisible();
    const view=()=>page.evaluate(()=>["angles","utc","field","site","target-name"].map(id=>document.getElementById(id).textContent));
    await clearCentre();
    const before=await view();
    if(compact) await el("tools-toggle").click();
    await el("immerse").click();
    await el("leave-immersive").click({trial:true});
    assert.ok(await el("details").isHidden() && await el("play").isVisible());
    assert.equal(await page.evaluate(()=>document.activeElement.id),"sky");
    await el("quick-dark").click();
    await clearCentre();
    assert.equal(await el("sky-source").innerText(),"暗夜模拟");
    await page.screenshot({path:output+"/"+width+"-immersive.jpg"});
    await el("quick-dark").click();
    if(width===390) await el("leave-immersive").click();
    else await page.keyboard.press("Escape");
    assert.equal(await page.evaluate(()=>document.activeElement.id),compact?"tools-toggle":"immerse");
    assert.ok(await el("details").isVisible());
    assert.equal(await el("track").getAttribute("aria-pressed"),"true");
    assert.equal(await el("constellation-art").getAttribute("aria-pressed"),"true");
    assert.deepEqual(await view(),before);
  }
  await el("search").fill("猎户座");
  await el("search").press("Enter");
  await el("quick-dark").click();
  for (const [width,height] of [[1280,800],[390,844],[320,568],[667,375],[960,580]]) {
    await page.setViewportSize({width,height});
    await clearCentre();
    await el("figure-highlight").click({trial:true});
    await el("figure-fit").click({trial:true});
    await page.screenshot({path:output+"/"+width+"-orion.jpg"});
  }
  await el("split").click();
  await clearCentre();
  await el("figure-close").click({trial:true});
  await el("join").click();
  await el("quick-dark").click();
  await el("search").fill("南十字座");
  await el("search").press("Enter");
  assert.ok(await el("figure-fit").isDisabled());
  await el("city").fill("悉尼");
  await el("city").press("Enter");
  await el("date").fill("2026-04-15");
  await page.waitForFunction(()=>!document.querySelector("#figure-fit").disabled);
  await el("city").fill("北京");
  await el("city").press("Enter");
  await el("date").fill("2026-01-15");
  await page.waitForFunction(()=>document.querySelector("#figure-fit").disabled);
  await el("figure-close").click();
  assert.equal(await el("track").getAttribute("aria-pressed"),"true");
  await click("constellation-art");
  await click("constellation-lines");
  await el("dismiss").click();
  for (const [width,height] of [[1280,800],[390,844],[375,667],[320,568],[1024,640],[960,580]]) {
    await page.setViewportSize({width,height});
    await el("quality").click();
    await el("city").fill("悉尼");
    await el("cities").getByRole("option").first().click();
    assert.equal(await el("site").innerText(),"悉尼");
    await el("city").fill("北京");
    await el("city").press("Enter");
    assert.ok(await el("conditions").isVisible());
    await el("search").fill("天狼");
    await el("search").press("Escape");
    assert.ok(await el("conditions").isVisible());
    await el("search").fill("天狼星");
    const option=el("targets").getByRole("option").first();
    await option.click({trial:true});
    if(width===390) await el("search").press("Enter");
    else await option.click();
    assert.ok(await el("conditions").isHidden() && await el("details").isVisible());
    assert.equal(await el("target-name").innerText(),"天狼");
    await clearCentre();
    if (await el("more-info").isVisible()) {
      await el("more-info").click();
      await clearCentre();
      await el("center").click();
      await clearCentre();
    }
    if(width>=960){
      await el("split").click();
      await el("quality").click();
      await el("manual summary").click();
      assert.ok(await el("conditions").evaluate(p=>p.scrollWidth<=p.clientWidth+1));
      await clearCentre();
      await el("manual summary").click();
      await el("close-conditions").click();
      await el("join").click();
    }
    await el("dismiss").click();
  }
  await el("date").fill("2026-08-15");
  await el("city").fill("Santa Cruz de la Sierra");
  await el("city").press("Enter");
  assert.equal(await el("site").innerText(),"Santa Cruz de la Sierra");
  await el("search").fill("天狼星");
  await el("search").press("Enter");
  await click("constellation-lines");
  const state=()=>page.evaluate(()=>[...["target-name","angles","field","utc","site"].map(id=>document.getElementById(id).textContent),
    document.getElementById("constellation-lines").getAttribute("aria-pressed")]);
  await page.waitForFunction(()=>document.querySelector("#figure-lines").hidden===false);
  const original=await state();
  const cdp=await page.context().newCDPSession(page);
  for (const [width,height,deviceScaleFactor] of [[390,844,1],[844,390,1],[720,450,2],[1440,900,1]]) {
    await cdp.send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor,mobile:false});
    await page.waitForFunction(([w,d])=>innerWidth===w && document.querySelector("#sky").width===w*d,[width,deviceScaleFactor]);
    await inspect("resize",false);
    assert.deepEqual(await state(),original);
    assert.equal(await el("sky").evaluate(c=>c.width),width*deviceScaleFactor);
    const {data}=await cdp.send("Page.captureScreenshot",{format:"jpeg",quality:85});
    writeFileSync(output+"/"+width+"x"+height+"-resize.jpg",Buffer.from(data,"base64"));
  }
  writeFileSync(output+"/layout.json",JSON.stringify(samples,null,2));
  const failures=samples.filter(s=>s.issues.length);
  assert.deepEqual(failures,[]);
  console.log("Layout checks passed",samples.length);
} finally {await browser.close();await server.close();}
