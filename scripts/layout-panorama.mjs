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
  const click=id=>page.evaluate(id=>document.getElementById(id).click(),id);
  async function inspect(name,save) {
    const row=await page.evaluate(async name=>{
      for(let i=0;i<2;i++) await new Promise(r=>requestAnimationFrame(r));
      const issues=[];
      const controls=document.querySelectorAll(
        "#back-chart,#carry,#search,#landscape,#city,#environment summary,#learn,#preview-night,#kit,#quality,nav button,#mini-toggle,#split,.dock :is(input,select,button),#dismiss,#target-name,#mini");
      for(const el of controls) {
        const {x,y,width,height}=el.getBoundingClientRect();
        if(!width || !height || getComputedStyle(el).visibility==="hidden") continue;
        const label=el.id||el.className||el.tagName;
        if(x<-.5||y<-.5||x+width>innerWidth+.5||y+height>innerHeight+.5) issues.push(label+" outside");
        const hit=document.elementFromPoint(x+width/2,y+height/2);
        if(!el.contains(hit)) issues.push(label+" under "+(hit?.id||hit?.tagName||"edge"));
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
  for(const [width,height] of [[1440,900],[1024,720],[960,580],[768,600],[390,844],[844,390],[720,450],[320,568],
    [959,579],[961,581],[755,620],[621,535],[620,535],[911,621],[1121,685],[681,768]]) {
    await page.setViewportSize({width,height});
    await inspect("sky",true);
    await page.locator("#search").fill("牛");
    await inspect("suggest",width===390);
    await page.locator("#search").fill("牛郎星");
    await page.locator("#search").press("Enter");
    assert.equal(await page.locator("#target-name").textContent(),"河鼓二");
    await inspect("selected",true);
    await click("dismiss");
    await click("reset");
  }
  writeFileSync(output+"/layout.json",JSON.stringify(samples,null,2));
  console.log(samples.filter(s=>s.issues.length));
} finally {await browser.close();await server.close();}
