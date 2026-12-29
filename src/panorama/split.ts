import { drawPlanisphere, fitHorizon } from "../planisphere";
import { createLayers, type Culture } from "../sky-layers";
import { nearestTarget, starId, stars, targetById, type Marker, type Target } from "../targets";
import { horizontalPosition, projectStar, type Point, type SkyFrame } from "../sky";
import { lunarPhase } from "../moon";
import { solarPositions } from "../planets";
import data from "../data/sky.json";
import { direction, radians, type Projection, type Aim } from "./camera";
import type { groups } from "./constellations";
import { targetRing } from "./selection";
import { drawBodies, drawFocus, splitLabels } from "./split-labels";
import { footprint } from "./disc-map";
import type { Model } from "./sky-model";


// Convert the observer's east/north/up basis to the chart's celestial pole projection.
export function chartPoint(frame:SkyFrame, aim:Aim) {
  const [east,north,up] = direction(aim);
  const lat = frame.latitude*radians;
  const meridian = up*Math.cos(lat)-north*Math.sin(lat);
  return projectStar({
    raHours:frame.siderealHours-Math.atan2(-east,meridian)/(15*radians),
    decDegrees:Math.atan2(up*Math.sin(lat)+north*Math.cos(lat),Math.hypot(east,meridian))/radians,
  },frame);
}

export function chartAim(frame:SkyFrame,{x,y}:Point) {
  const sign = frame.latitude<0 ? -1 : 1;
  const r = Math.hypot(x,y);
  if (r>180) return;
  const aim = horizontalPosition({
    raHours:frame.siderealHours-Math.atan2(x,sign*y)/(15*radians),
    decDegrees:sign*(90-r),
  },frame);
  if (aim.altitude>=-1e-7) return aim;
}

const catalog = {
  stars, constellations:data.constellations,
  names:new Map(data.details.map(star=>[star.hip,star.name])),
  lineStars:new Set(data.constellations.flatMap(c=>c.paths.flat())),
};

export function splitView(schedule:()=>void, turn:(aim:Aim)=>void, choose:(target:Target)=>void) {
  const el = (id:string)=>document.getElementById(id)!;
  const panel = el("split-panel"), toggle = el("split");
  const chart = el("copy") as HTMLCanvasElement, lens = el("cone") as HTMLCanvasElement;
  const ctx = lens.getContext("2d")!;
  const mode = el("chart-mode") as HTMLSelectElement;
  const density = el("map-labels") as HTMLSelectElement;
  const layers = createLayers();
  const base = chart.getContext("2d")!;
  let labels:ReturnType<typeof splitLabels>|undefined;
  let model:Model|undefined, selection:string|undefined, scale=1;
  let chartState:ReturnType<typeof drawPlanisphere>|undefined;
  let size = "";
  let target:Marker|undefined, focus:typeof groups[number]|undefined;
  const wide = matchMedia("(min-width: 960px) and (min-height: 580px)");
  function open(on:boolean) {
    if (!on && !panel.hidden && document.fullscreenElement===document.documentElement)
      void document.exitFullscreen().catch(()=>{});
    panel.hidden = !on;
    document.body.classList.toggle("split",on);
    toggle.setAttribute("aria-expanded",String(on));
    chartState = undefined;
    schedule();
  }
  toggle.onclick = ()=>open(true);
  el("join").onclick = ()=>open(false);
  el("learn").addEventListener("click",()=>open(false));
  wide.onchange = ()=>{ if (!wide.matches) open(false); };
  density.onchange = mode.onchange = ()=>{ chartState=undefined; schedule(); };
  const show = el("present") as HTMLButtonElement;
  show.hidden = !document.fullscreenEnabled;
  show.onclick = async()=>{
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { show.textContent = "全屏不可用"; }
  };
  document.addEventListener("fullscreenchange",()=>{ show.textContent = document.fullscreenElement ? "退出全屏" : "全屏演示"; });

  let drag: Point|undefined, moved = false;
  function steer(e:PointerEvent, pick:boolean) {
    if (!chartState || !model) return;
    const x = e.offsetX-chartState.center.x, y = e.offsetY-chartState.center.y;
    const id = pick && nearestTarget(chartState.visible,x,y);
    const aim = chartAim(model.frame,{x:x/scale,y:y/scale});
    if (id) choose(targetById.get(id)!);
    else if (aim) turn(aim);
  }
  lens.onpointerdown = e=>{
    if (!e.isPrimary || e.button!==0) return;
    lens.setPointerCapture(e.pointerId);
    drag = {x:e.offsetX,y:e.offsetY}; moved = false;
  };
  lens.onpointermove = e=>{
    if (!drag || !lens.hasPointerCapture(e.pointerId)) return;
    moved ||= Math.hypot(e.offsetX-drag.x,e.offsetY-drag.y)>4;
    if (moved) steer(e,false);
  };
  lens.onpointerup = e=>{
    if (drag && lens.hasPointerCapture(e.pointerId)) steer(e,!moved);
    drag=undefined;
  };
  lens.onlostpointercapture = ()=>{ drag=undefined; };
  new ResizeObserver(schedule).observe(chart);
  return (p:Projection,next?:Model,id?:string,accent?:typeof groups[number])=>{
    if (panel.hidden) return;
    chart.hidden = lens.hidden = !next;
    if (!next) { chartState = undefined; el("copy-stamp").textContent = "请检查观测时刻"; return; }
    const bounds = chart.getBoundingClientRect();
    const shape = [bounds.width,bounds.height,devicePixelRatio].join("/");
    if (!bounds.width || !bounds.height) return;
    if (!chartState || model!==next || selection!==id || shape!==size || focus!==accent) {
      model = next; selection = id; size = shape; focus = accent;
      layers.mode = mode.value as Culture;
      layers.color = true;
      const all = density.value==="all";
      layers.starNames = layers.constellationNames = layers.asterismNames = all;
      const phase = lunarPhase(next.instant);
      // Only request the chart's own selection when needed to include an
      // otherwise hidden object, or to retain a traditional member name.
      const object = id ? targetById.get(id) : undefined;
      const reveal = object && ("category" in object || object.kind==="star" &&
        (object.faint || object.supplementary || all && layers.mode!=="modern"));
      const temporary = focus?.type !== "星座" ? focus : undefined;
      chartState = drawPlanisphere(chart,next.frame,{...catalog,
        bodies:all ? solarPositions(next.instant,next.site) : [],phase},
        "", "", {selection:reveal ? id : undefined,figure:temporary,figureLabel:all,horizonOnly:true,layers});
      scale = fitHorizon(next.frame.latitude,bounds.width,bounds.height).scale;
      if (!all) drawBodies(base,next,chartState.visible,light=>{
        const {x,y} = chartPoint(next.frame,light);
        return {x:x*scale,y:y*scale};
      },phase);
      const markers = new Map(chartState.visible.map(m=>[m.id,m]));
      target = id ? markers.get(id) : undefined;
      const anchor = temporary?.members.map(hip => markers.get(starId(hip))).find(Boolean);
      const figure = temporary && anchor ? {...anchor, name:temporary.name} :
        focus?.type === "星座" && layers.mode !== "traditional" ? drawFocus(base,markers,focus) : undefined;
      labels = density.value==="compact" ? splitLabels(next,markers,target,figure) : undefined;
      el("copy-stamp").textContent = next.site.name+" · "+(el("date") as HTMLInputElement).value+" "+(el("time") as HTMLInputElement).value;
    }
    if (lens.width!==chart.width || lens.height!==chart.height) {
      lens.width=chart.width; lens.height=chart.height;
    }
    const ratio = lens.width/bounds.width;
    ctx.setTransform(ratio,0,0,lens.height/bounds.height,0,0);
    ctx.clearRect(0,0,lens.width,lens.height);
    ctx.translate(chartState.center.x,chartState.center.y);
    ctx.beginPath();
    for (const aim of footprint(p)) {
      const pt = chartPoint(next.frame,aim);
      ctx.lineTo(pt.x*scale,pt.y*scale);
    }
    ctx.closePath();
    ctx.fillStyle="#4edbfc22"; ctx.fill();
    ctx.strokeStyle="#78deff"; ctx.lineWidth=1.5; ctx.stroke();
    const center = chartPoint(next.frame,p.view);
    const x = center.x*scale, y = center.y*scale;
    const radius = target ? Math.max(10,target.radius+4) : 0;
    const aligned = target && Math.hypot(x-target.x,y-target.y)<radius+5;
    if (target) {
      ctx.save();
      targetRing(ctx,target.x,target.y,radius);
      ctx.restore();
    }
    labels?.(ctx,p,chartState.center,bounds.width,bounds.height,
      (x,y)=>!!chartAim(next.frame,{x:x/scale,y:y/scale}),aligned ? undefined : {x,y});
    ctx.translate(x,y);
    if (!aligned) {
      ctx.beginPath();
      for (const d of [-1,1]) {
        ctx.moveTo(d*3,0); ctx.lineTo(d*9,0);
        ctx.moveTo(0,d*3); ctx.lineTo(0,d*9);
      }
      ctx.strokeStyle="#07182c"; ctx.lineWidth=3; ctx.stroke();
      ctx.strokeStyle="#88e4ff"; ctx.lineWidth=1.5; ctx.stroke();
    }
  };
}
