import type { ChartVisit } from "../chart-visit";
import { direction, radians, type Aim, type Camera, type Projection } from "./camera";
import type { SkyLight } from "./daylight";
import { separation } from "./lessons";
import { observationLog, type Entry } from "./log";
import type { Light, Model } from "./sky-model";
import { blocked, type Landscape } from "./terrain";
import { transmission } from "./visibility";

export function starHop(model: Model, sky: SkyLight, scene: Landscape, goal: Light, diameter: number) {
  if (model.sun.altitude > -6 || goal.target.id === model.sun.target.id || blocked(scene,goal) ||
      !sky.known || !sky.atmosphere || !sky.twilight || !sky.moonlight ||
      !Number.isFinite(diameter) || diameter < .5 || diameter > 30) return;
  const candidates = model.points.filter(light => light.target.kind === "star" && light.target.id !== goal.target.id &&
    light.magnitude <= 3.5 && light.altitude >= 5 && !blocked(scene,light) && transmission(sky,light) >= .72)
    .map(star => ({star, angle:separation(star,goal)}))
    .filter(item => item.angle > .01 && item.angle <= 20)
    .sort((a,b) => a.angle - b.angle || a.star.magnitude - b.star.magnitude);
  for (const {star,angle} of candidates) {
    // Equal great-circle increments keep consecutive fields overlapping, even across north.
    const count = Math.ceil(angle / (.65 * diameter));
    const steps: Aim[] = [star];
    for (let i=1; i<count; i++) {
      const from = Math.sin(angle*radians*(1-i/count));
      const to = Math.sin(angle*radians*i/count);
      const [x,y,z] = star.vector.map((v,j) => v*from + goal.vector[j]*to);
      steps.push({azimuth:(Math.atan2(x,y)/radians+360)%360, altitude:Math.atan2(z,Math.hypot(x,y))/radians});
    }
    steps.push(goal);
    if (steps.every(step => !blocked(scene,step))) return {star,angle,steps,goal};
  }
}

type State = {
  visit: ChartVisit; model: Model; sky: SkyLight; light?: Light; scene: Landscape; view: Camera;
};
export function equipment(current: () => State | undefined, pause: () => void, schedule: () => void,
                          move: (aim: Aim, fov: number) => void, restore: (entry: Entry) => void) {
  const get = <T extends HTMLElement = HTMLElement>(id: string) => document.querySelector<T>("#"+id)!;
  const dialog = get<HTMLDialogElement>("kit-dialog");
  const input = get<HTMLInputElement>("diameter");
  const bar = get("hop-bar");
  const next = get<HTMLButtonElement>("hop-next");
  const back = get<HTMLButtonElement>("hop-back");
  const guide = get<HTMLButtonElement>("hop-start");
  let diameter = 6, enabled = false;
  let route: ReturnType<typeof starHop>;
  let index = 0;
  function stop() {
    route = undefined;
    bar.hidden = true;
  }
  function focus(aim: Aim) {
    enabled = true;
    move(aim,Math.max(3,diameter*1.85));
  }
  function step(i: number) {
    if (!route) return;
    index = i;
    const {steps,star,goal,angle} = route;
    back.disabled = i === 0;
    next.disabled = i === steps.length-1;
    bar.hidden = false;
    get("hop-title").textContent = star.target.name+" → "+goal.target.name+" · "+angle.toFixed(1)+"° · "+
      (i+1)+"/"+steps.length+(next.disabled ? " 已到达" : "");
    focus(steps[i]);
  }
  next.onclick = () => step(index+1);
  back.onclick = () => step(index-1);
  get("hop-end").onclick = () => { stop(); schedule(); };
  get("kit").onclick = () => {
    pause();
    input.value = String(diameter);
    const state = current();
    const light = state?.light;
    get("kit-target").textContent = state ? [state.visit.site.name, state.visit.date+" "+state.visit.time,
      light?.target.name ?? "未选择天体",enabled ? "视场圈 "+diameter+"°" : ""].filter(Boolean).join(" · ") : "请先校正观测时间";
    get<HTMLButtonElement>("log-save").disabled = !state;
    get<HTMLButtonElement>("field-show").disabled = !state;
    get<HTMLButtonElement>("field-hide").disabled = !enabled;
    function plan() {
      const path = state && light && starHop(state.model,state.sky,state.scene,light,input.valueAsNumber);
      guide.disabled = !path;
      get("hop-info").textContent = !input.validity.valid ? "请输入 0.5° 至 30° 的实际视场直径。" :
        !light ? "请先搜索或点选目标，再开始寻星。" :
        path ? "从 "+path.star.target.name+" 出发，移动 "+(path.steps.length-1)+" 步到目标位置。" :
        blocked(state!.scene,light) ? "目标在地平线下或被地景遮挡。" :
        state!.model.sun.altitude > -6 ? "天色尚亮，请选择夜间。" :
        "请检查天光与亮度设置。需要在目标 20° 内找到可辨认的亮星。";
      guide.onclick = () => {
        if (!path) return;
        diameter = input.valueAsNumber;
        dialog.close();
        route = path;
        step(0);
      };
    }
    input.oninput = plan;
    plan();
    dialog.showModal();
  };
  get("field-show").onclick = () => {
    if (!input.reportValidity()) return;
    stop();
    diameter = input.valueAsNumber;
    dialog.close();
    focus(current()!.view);
  };
  get("field-hide").onclick = () => {
    stop();
    enabled = false;
    dialog.close();
    schedule();
  };
  observationLog(() => {
    const {visit,view,sky} = current()!;
    const conditions = [get<HTMLSelectElement>("landscape").selectedOptions[0].text,
      ...["quality-value","limit","personal"].map(id=>get(id).textContent),
      sky.glow && "分方向估计 "+Array.from(get("limits").children,item=>item.textContent).join(" / ")].filter(Boolean).join(" · ");
    return {visit,view,diameter,enabled,conditions};
  },entry=>{
    stop();
    diameter = entry.diameter;
    enabled = entry.enabled;
    dialog.close();
    restore(entry);
  });
  return {
    stop,
    draw(ctx: CanvasRenderingContext2D, p: Projection) {
      if (!get("lessons").hidden) { stop(); return; }
      if (!enabled) return;
      const radius = p.focal*Math.tan(diameter*radians/2);
      ctx.save();
      ctx.strokeStyle = ctx.fillStyle = "#96e5d5";
      ctx.setLineDash([6,5]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.width/2,p.height/2,radius,0,Math.PI*2);
      ctx.stroke();
      ctx.font = "13px system-ui";
      ctx.textAlign = "center";
      ctx.fillText("视场 "+diameter+"°",p.width/2,Math.max(24,p.height/2-radius-10));
      const nextAim = route?.steps[index+1];
      const pos = nextAim && p.project(direction(nextAim));
      if (pos && route) {
        const heading = Math.atan2(pos.y-p.height/2,pos.x-p.width/2);
        const reach = Math.min(radius*.78,p.width*.35,p.height*.23);
        const x = p.width/2+reach*Math.cos(heading), y = p.height/2+reach*Math.sin(heading);
        ctx.fillText("移 "+(route.angle/(route.steps.length-1)).toFixed(2)+"°",x,y-13);
        ctx.translate(x,y);
        ctx.rotate(heading);
        ctx.beginPath();
        ctx.moveTo(10,0);
        ctx.lineTo(-8,6);
        ctx.lineTo(-4,0);
        ctx.lineTo(-8,-6);
        ctx.fill();
      }
      ctx.restore();
    },
  };
}
