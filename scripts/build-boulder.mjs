// Mapzen Terrarium / USGS. Decode elevation samples only, never publish source tiles.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

const latitude=40.015, longitude=-105.27, rad=Math.PI/180;
const tiles=[
  ["10/212/387","44c5c9b5328ba30e8fb51e147bfc5a947bd7b1a2ba85aac304eec9d2e1ce44c5"],
  ["9/106/193","2a5b916fca8d091d2f157e3b3a902455239c1ac858346b7ae5cb820e5666cd5a"],
];
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome"});
try {
  const page=await browser.newPage();
  const profiles=[];
  for (const [id,hash] of tiles) {
    const bytes=execFileSync("curl",["--fail","--silent","--show-error","--retry","2","--max-time","35",
      "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/"+id+".png"]);
    if (createHash("sha256").update(bytes).digest("hex")!==hash) throw Error("Terrain source changed: "+id);
    const pixels=await page.evaluate(async encoded=>{
      const png=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
      const img=await createImageBitmap(new Blob([png]),{colorSpaceConversion:"none"});
      const c=document.createElement("canvas"); c.width=c.height=256;
      const ctx=c.getContext("2d"); ctx.drawImage(img,0,0);
      const rgb=ctx.getImageData(0,0,256,256).data;
      return Array.from({length:256*256},(_,i)=>rgb[4*i]*256+rgb[4*i+1]+rgb[4*i+2]/256-32768);
    },bytes.toString("base64"));
    const [z,tx,ty]=id.split("/").map(Number), n=2**z;
    const radius=6371000, phi=latitude*rad;
    function height(az,distance) {
      const a=az*rad, d=distance/radius;
      const lat=Math.asin(Math.sin(phi)*Math.cos(d)+Math.cos(phi)*Math.sin(d)*Math.cos(a));
      const lon=longitude*rad+Math.atan2(Math.sin(a)*Math.sin(d)*Math.cos(phi),Math.cos(d)-Math.sin(phi)*Math.sin(lat));
      const x=256*((lon/Math.PI+1)*n/2-tx)-.5;
      const y=256*((1-Math.asinh(Math.tan(lat))/Math.PI)*n/2-ty)-.5;
      if (Math.min(x,y)<0 || Math.max(x,y)>=255) throw Error("Outside source tile");
      const i=Math.floor(x), j=Math.floor(y), u=x-i, v=y-j;
      const row=k=>pixels[k*256+i]*(1-u)+pixels[k*256+i+1]*u;
      return row(j)*(1-v)+row(j+1)*v;
    }
    const ground=height(0,0);
    const angles=Array.from({length:720},(_,i)=>{
      let angle=0;
      for (let d=500;d<=10000;d+=50) {
        const rise=height(i/2,d)-ground-1.6-d*d/(2*radius);
        angle=Math.max(angle,Math.atan2(rise,d)/rad);
      }
      return Math.round(angle*100)/100;
    });
    profiles.push(angles);
    console.log(id,ground,Math.max(...angles),angles.indexOf(Math.max(...angles))/2,angles[180],angles[540]);
  }
  const [angles,low]=profiles;
  const delta=angles.map((value,i)=>Math.abs(value-low[i])).sort((a,b)=>a-b);
  console.log("median / P95 / largest difference (degrees)",delta[360],delta[683],delta[719]);
  writeFileSync("src/panorama/boulder.json",JSON.stringify({latitude,longitude,angles})+"\n");
} finally { await browser.close(); }
