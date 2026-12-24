import { direction, type Aim } from "./camera";
import { moonHaze, type SkyLight } from "./daylight";
import { relative, threshold } from "./visibility";
import { keyOf } from "./reading";
import { wallTime } from "../observation";
import type { Site } from "../favorites";

export function measureGlow(sky:SkyLight,altitude:number,values:(number|undefined)[]) {
  if (!Number.isFinite(altitude) || altitude<10 || altitude>45) throw Error("仰角应为 10° 至 45°。");
  if (values.length!==4 || values.filter(v=>v!==undefined).length<2) throw Error("请至少输入两个方向。");
  const samples = values.map((v,i)=>{
    if (v===undefined) return;
    if (!Number.isFinite(v) || v<10 || v>24) throw Error("请输入 10 至 24 范围内的 SQM 读数。");
    const ray=direction({azimuth:i*90,altitude});
    // A meter reads total light, including the Sun and Moon at this instant.
    const extra=relative(v)-1-sky.solar-26*moonHaze(sky,ray);
    if (extra<-.01) throw Error("读数暗于当前自然背景估计，请核对时刻、方向和月光。");
    return Math.max(0,extra);
  });
  const levels=samples.map((sample,i)=>{
    if (sample!==undefined) return sample;
    let left=1,right=1;
    while (samples[(i-left+4)%4]===undefined) left++;
    while (samples[(i+right)%4]===undefined) right++;
    return (samples[(i-left+4)%4]!*right+samples[(i+right)%4]!*left)/(left+right);
  });
  return {levels,up:direction({azimuth:0,altitude})[2]};
}

export function glowPanel(refresh:()=>void, turn:(aim:Aim)=>void) {
  const el=(id:string)=>document.getElementById(id)!;
  const inputs=[0,1,2,3].map(i=>el("glow-"+i) as HTMLInputElement);
  const alt=el("glow-alt") as HTMLInputElement;
  const error=el("glow-error"), clear=el("clear-glow"), apply=el("apply-glow") as HTMLButtonElement;
  let saved:{glow:ReturnType<typeof measureGlow>;altitude:number;stamp:number;label:string;values:(number|undefined)[]}|undefined;
  let key="";
  function reset() {
    saved=undefined; clear.hidden=el("glow-results").hidden=true;
    error.textContent="";
    for (const input of inputs) input.value="";
    alt.value="20";
  }
  clear.onclick=()=>{reset(); refresh();};
  return {
    invalid() { apply.disabled=true; el("glow-results").hidden=true; },
    update(sky:SkyLight,site:Site,instant:Date,suspended:boolean) {
      if (key!==keyOf(site)) { reset(); key=keyOf(site); }
      const stamp=+instant;
      apply.disabled=suspended;
      error.textContent=suspended ? "请先恢复自然光效并退出暗夜对照。" : "";
      apply.onclick=()=>{
        const altitude=alt.valueAsNumber;
        const values=inputs.map(input=>input.value==="" ? undefined : input.valueAsNumber);
        try {
          const glow=measureGlow(sky,altitude,values);
          saved={glow,altitude,values,stamp,label:wallTime(instant,site.timeZone).slice(0,16).replace("T"," ")};
          refresh();
        } catch (e) { error.textContent=(e as Error).message; }
      };
      clear.hidden=el("glow-results").hidden=!saved;
      if (!saved) return;
      const {glow,altitude,values,label}=saved;
      const active=!suspended && Math.abs(stamp-saved.stamp)<=3600000;
      const limits=el("limits");
      limits.replaceChildren();
      el("glow-state").textContent=label+" · "+altitude+"° · "+(suspended ? "暂停" : active ? "前后 1 小时有效，点方向转向" : "已超时停用");
      if (!active) return;
      sky.glow=glow;
      const unknown=!sky.known;
      if (unknown) sky.artificial=glow.levels.reduce((a,b)=>a+b)/4;
      sky.known=true;
      for (const [i,name] of ["北","东","南","西"].entries()) {
        const button=document.createElement("button");
        const aim={azimuth:i*90,altitude};
        const limit=threshold(sky,direction(aim));
        button.textContent=name+" · "+limit.toFixed(1)+" 等"+(values[i]===undefined?"（估）":"");
        button.onclick=()=>turn(aim);
        limits.append(button);
      }
    },
  };
}
