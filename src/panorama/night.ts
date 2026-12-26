import { Body, Equator, Observer } from "astronomy-engine";
import { instantAt, shiftDate, wallTime } from "../observation";
import { createSkyFrame,horizontalPosition } from "../sky";
import type { Target } from "../targets";
import type { Site } from "../favorites";
import { obstruction,type Landscape } from "./terrain";

export function nightRange(site:Site,instant:Date) {
  const local=wallTime(instant,site.timeZone), date=local.slice(0,10);
  const evening=local.slice(11,16)<"08:00" ? shiftDate(date,-1) : date;
  const morning=shiftDate(evening,1);
  const start=evening<"1900-01-01" ? instantAt("1900-01-01","00:00",site.timeZone) : instantAt(evening,"16:00",site.timeZone);
  const end=morning>"2100-12-31" ? instantAt("2100-12-31","23:59",site.timeZone) : instantAt(morning,"08:00",site.timeZone);
  if (!start || !end || end<=start) return;
  return {start:+start,minutes:(+end-+start)/60000};
}

export function nightSample(site:Site,instant:Date,target:Target,scene:Landscape) {
  const observer=new Observer(site.latitude,site.longitude,0);
  const frame=createSkyFrame(instant,site);
  function planet(body:Body) {
    const {ra,dec}=Equator(body,instant,observer,true,true);
    return horizontalPosition({raHours:ra,decDegrees:dec},frame);
  }
  const sun=planet(Body.Sun).altitude;
  const aim="body" in target ? planet(target.body) : horizontalPosition(frame.fromJ2000(target),frame);
  return {...aim,sun,edge:obstruction(scene,aim.azimuth)};
}

type Sample = ReturnType<typeof nightSample>;
function plot(canvas:HTMLCanvasElement,samples:Sample[],fraction:number) {
  const ctx=canvas.getContext("2d")!, w=canvas.width,h=canvas.height;
  const step=w/(samples.length-1), y=(angle:number)=>h*(.88-angle/110);
  ctx.clearRect(0,0,w,h);
  for (const [i,s] of samples.entries()) {
    ctx.fillStyle=s.sun>=0?"#688da4":s.sun>=-6?"#946854":s.sun>=-18?"#343556":"#060e20";
    ctx.fillRect(i*step,0,step+1,h);
    ctx.fillStyle="#715746";
    ctx.fillRect(i*step,y(s.edge),step+1,h);
  }
  ctx.fillStyle="#bfd4df80"; ctx.fillRect(0,y(0),w,1);
  ctx.lineWidth=4;
  for (let i=1;i<samples.length;i++) {
    const a=samples[i-1],b=samples[i];
    ctx.strokeStyle=b.altitude<b.edge?"#e68c77":"#ffdc91";
    ctx.beginPath(); ctx.moveTo((i-1)*step,y(a.altitude)); ctx.lineTo(i*step,y(b.altitude)); ctx.stroke();
  }
  ctx.fillStyle="#9ee8ff"; ctx.fillRect(Math.min(w-4,fraction*w),0,4,h);
}

export function previewNight(site:Site,instant:Date,target:Target,scene:Landscape,
  jump:(date:Date)=>string,finish:(keep:boolean)=>void) {
  const el=(id:string)=>document.getElementById(id)!;
  const dialog=el("overnight") as HTMLDialogElement;
  const range=nightRange(site,instant);
  const slider=el("night-time") as HTMLInputElement;
  const play=el("night-run");
  if (!range) return false;
  const curve=el("night-curve");
  const short=matchMedia("(max-height:540px)");
  function expand(value:boolean) {
    el("night-plot").hidden=el("night-key").hidden=!value;
    curve.setAttribute("aria-expanded",String(value));
    curve.textContent=value?"收起曲线":"展开曲线";
  }
  const adapt=()=>expand(!short.matches);
  adapt();
  short.addEventListener("change",adapt);
  curve.onclick=()=>expand(!!el("night-plot").hidden);
  const {start,minutes}=range;
  const at=(minute:number)=>new Date(start+minute*60000);
  const stamp=(minute:number)=>wallTime(at(minute),site.timeZone).slice(5,16).replace("T"," ");
  const count=Math.ceil(minutes/5);
  const samples=Array.from({length:count+1},(_,i)=>nightSample(site,at(i*minutes/count),target,scene));
  slider.max=String(minutes);
  slider.value=String(Math.max(0,Math.round((+instant-start)/60000)));
  el("night-title").textContent=target.name+" · 固定机位";
  el("night-start").textContent=stamp(0);
  el("night-end").textContent=stamp(minutes);
  let timer:number|undefined;
  function pause() {
    clearInterval(timer); timer=undefined;
    play.textContent="播放";
  }
  let pending = 0;
  function draw() {
    cancelAnimationFrame(pending);
    pending = 0;
    const minute=Number(slider.value), date=at(minute);
    const {altitude,azimuth,edge}=nightSample(site,date,target,scene);
    const phase=jump(date);
    const state=altitude<0?"地平线以下":altitude<edge?"受遮挡":"无遮挡";
    el("night-value").textContent=stamp(minute)+" · "+phase+" · "+state;
    el("night-info").textContent=`方位 ${azimuth.toFixed(1)}° · 高度 ${altitude.toFixed(1)}° · 地景 ${edge.toFixed(1)}°`;
    slider.setAttribute("aria-valuetext",stamp(minute)+" "+state);
    plot(el("night-plot") as HTMLCanvasElement,samples,minute/minutes);
  }
  slider.oninput=()=>{
    pause();
    if (!pending) pending=requestAnimationFrame(draw);
  };
  el("night-plot").onclick=e=>{
    pause(); slider.value=String(minutes*e.offsetX/el("night-plot").clientWidth); draw();
  };
  play.onclick=()=>{
    if (timer!==undefined) { pause(); return; }
    if (Number(slider.value)===minutes) { slider.value="0"; draw(); }
    play.textContent="暂停";
    timer=window.setInterval(()=>{
      slider.value=String(Number(slider.value)+5); draw();
      if (+slider.value>=minutes) pause();
    },140);
  };
  function close(keep:boolean) {
    pause();
    if (keep && pending) draw();
    cancelAnimationFrame(pending);
    if (!keep) jump(instant);
    short.removeEventListener("change",adapt);
    finish(keep);
    dialog.close();
  }
  el("night-restore").onclick=()=>close(false);
  el("night-keep").onclick=()=>close(true);
  dialog.oncancel=e=>{e.preventDefault();close(false);};
  dialog.showModal(); draw();
  return true;
}
