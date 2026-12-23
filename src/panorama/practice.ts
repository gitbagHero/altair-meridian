import { perspective } from "./camera";
import { estimate, groups, type Answer, type Trial } from "./calibration";
import type { Model } from "./sky-model";
import type { Landscape } from "./terrain";
import { compassDirection } from "../target-position";
import { threshold } from "./visibility";
import type { SkyLight } from "./daylight";

const get = <T extends HTMLElement = HTMLElement>(id:string) => document.querySelector<T>("#"+id)!;
export function practice(model: Model, scene: Landscape, sky: SkyLight, stamp: string,
  apply: (offset:number, text:string)=>void) {
  const dialog = get<HTMLDialogElement>("practice");
  const report = get("report");
  const accept = get("accept"), again = get("again");
  const fields = groups(model,scene);
  const exercise = get("exercise");
  const finder = get<HTMLCanvasElement>("finder");
  const ctx = finder.getContext("2d")!;
  get("practice-when").textContent = stamp;
  dialog.showModal();
  if (!fields) {
    exercise.hidden = accept.hidden = again.hidden = true;
    report.textContent = model.sun.altitude > -12 ? "天色尚亮，请在深暮光结束后再试。" :
      "高空缺少两组远离月亮的合适参照星。请换个时段，或手动输入。";
    return;
  }
  const trials: Trial[] = [];
  function next() {
    const i = trials.length;
    const check = i >= 6;
    const group = check ? fields!.second : fields!.first;
    const target = group.tests[check ? i-6 : i];
    report.textContent = "";
    accept.hidden = again.hidden = true;
    exercise.hidden = false;
    const {azimuth,altitude} = group.center;
    get("bearing").textContent = `${compassDirection(azimuth)} ${Math.round(azimuth)%360}° · 仰角 ${Math.round(altitude)}° · 上方朝天顶`;
    get("question").textContent = (check ? "换组复核 " : "现场辨认 ") + (i+1) + " / 8";
    const p = perspective({...group.center,fov:48}, 640,640);
    const [a,b] = group.refs.map(s=>p.project(s.vector)!);
    ctx.fillStyle = "#090203";
    ctx.fillRect(0,0,640,640);
    ctx.strokeStyle = "#542120";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke();
    ctx.fillStyle = "#dc7668";
    ctx.font = "24px system-ui";
    for (const star of group.refs) {
      const pos = p.project(star.vector)!;
      ctx.beginPath(); ctx.arc(pos.x,pos.y,8,0,2*Math.PI); ctx.fill();
      ctx.textAlign = pos.x < 320 ? "left" : "right";
      ctx.fillText(star.target.name,pos.x+ (pos.x < 320 ? 13 : -13),pos.y-12);
    }
    const pos = p.project(target.vector)!;
    ctx.strokeStyle = "#ed8273"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(pos.x,pos.y,17,0,2*Math.PI); ctx.stroke();
    for (const button of document.querySelectorAll<HTMLButtonElement>("[data-answer]")) {
      button.onclick = () => {
        trials.push({answer:button.dataset.answer as Answer, magnitude:target.magnitude});
        if (trials.length < 8) return next();
        exercise.hidden = true;
        const {value,message} = estimate(trials.slice(0,6),trials.slice(6));
        report.textContent = message;
        again.hidden = false;
        if (value !== undefined) {
          accept.hidden = false;
          accept.onclick = () => {
            const delta = value - threshold(sky,fields!.first.ray);
            apply(delta,message);
            dialog.close();
          };
        }
        (accept.hidden ? again : accept).focus();
      };
    }
  }
  again.onclick = () => { trials.length = 0; next(); };
  next();
}
