import { lessonResults } from "./lesson-results";
import type { Aim, Projection } from "./camera";
import { bearing, separation, type Lesson } from "./lessons";
import type { Light, Model } from "./sky-model";
import { memberships, type Target } from "../targets";
import { targetFacts } from "../target-position";

const el = (id:string)=>document.getElementById(id)!;
type Phase = "orient" | "figure" | "lines" | "quiz" | "review";
export function lessonRun(move:(aim:Aim,fov:number)=>void, schedule:()=>void) {
  let lesson: Lesson | undefined;
  let phase: Phase = "orient";
  let hints = 0, round = 0, guided = false;
  let results = lessonResults();
  let started = 0, map = false, switched = false;
  const toggle = el("mini-toggle");
  toggle.addEventListener("click",()=>{ if (phase==="quiz") switched = true; });
  const attempts = el("attempts") as HTMLDetailsElement;
  function compare() {
    el("alternate").textContent = map ? "收起星盘再试" : "展开星盘再试";
    el("attempt-rows").replaceChildren(...[true,false].map(on=>{
      const stats = results.summary(on);
      const row = document.createElement("tr");
      for (const value of [on ? "展开" : "收起",stats.count,stats.time,stats.hints,stats.errors])
        row.insertCell().textContent = String(value);
      return row;
    }));
  }
  function showFigure(course:Lesson) {
    const goal = course.target.light;
    const extent = Math.max(...course.references.map(m=>separation(m.light,goal)));
    move(goal,Math.min(100,Math.max(22,extent*2.6)));
  }
  const search = el("search") as HTMLInputElement;
  const culture = el("lesson-culture") as HTMLSelectElement;
  function refresh() {
    if (!lesson) return;
    const target = lesson.target.light;
    const blind = phase === "quiz";
    const naming = phase === "figure" || phase === "review" || phase === "orient";
    el("lesson-phase").textContent = {orient:"01 · 定向",figure:"02 · 认形",lines:"03 · 撤去星名",quiz:"04 · 独立辨认",review:"05 · 复盘"}[phase];
    el("lesson-cue").textContent = blind ? "在全景中点出" + target.target.name + "。可转动视角或缩放。" :
      phase === "lines" ? "记住连线的形状和目标在其中的位置。下一步会转动视角并去掉连线。" : lesson.cue;
    el("lesson-goal").hidden = !naming;
    el("roster").hidden = !naming;
    el("guide").hidden = phase !== "orient";
    el("fade").hidden = phase !== "figure";
    el("test-me").hidden = phase !== "lines" && phase !== "review" && phase !== "orient";
    el("test-me").textContent = phase === "review" ? "再试一次" : phase === "orient" ? "直接辨认" : "开始辨认";
    el("hint").hidden = !blind;
    el("hint-note").hidden = !blind;
    el("lesson-summary").hidden = phase !== "review";
    el("alternate").hidden = phase !== "review";
    el("comparison").hidden = phase !== "review";
    el("field-check").hidden = phase !== "review";
    el("lesson-key").hidden = !naming;
    search.disabled = phase !== "orient";
    el("lessons").scrollTop = 0;
    schedule();
  }
  el("guide").onclick = () => {
    if (!lesson) return;
    guided = true;
    showFigure(lesson);
    phase = "figure";
    refresh();
  };
  el("fade").onclick = () => { phase = "lines"; refresh(); };
  el("test-me").onclick = () => { round++; begin(); };
  el("alternate").onclick = () => {
    // Repeat from the same initial view, even if the map was toggled during review.
    if (map === !el("mini").hidden) toggle.click();
    begin();
  };
  function begin() {
    if (!lesson) return;
    phase = "quiz";
    map = !el("mini").hidden;
    switched = false;
    started = performance.now();
    hints = 0;
    el("hint-note").textContent = "";
    el("field-result").textContent = "";
    // Offset both axes so the old centre is never the answer.
    const {azimuth,altitude} = lesson.target.light;
    const delta = 12 + (round % 3)*3;
    move({azimuth:azimuth+delta,altitude:altitude>32 ? altitude-9 : altitude+11},76);
    refresh();
    el("sky").focus({preventScroll:true});
  }
  el("hint").onclick = () => {
    if (!lesson) return;
    const reference = lesson.references[0].light, goal = lesson.target.light;
    hints++;
    el("hint-note").textContent = hints === 1 ?
      `先找${reference.target.name}（${bearing(reference)}），目标与它相距约 ${Math.round(separation(reference,goal))}°。` :
      "目标方向 · " + bearing(goal);
  };
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-field]")) {
    button.onclick = () => {
      const value = button.dataset.field as Parameters<typeof results.field>[0];
      results.field(value);
      el("field-totals").textContent = `本组 · 见 ${results.reports("seen")} · 未见 ${results.reports("missed")} · 遮挡 ${results.reports("blocked")} · 不定 ${results.reports("unknown")}`;
      el("field-result").textContent = "实地 · " + button.textContent + "。" + ({
        seen:"可再找旁边较暗的星。", missed:"检查薄云和附近灯光，可用现场读数重新校准。",
        unknown:"等薄云散开或眼睛适应黑暗后再试。",
        blocked:"实地遮挡与示意地景可能不同，可移动位置或换时段。",
      })[value];
    };
  }

  function answer(picked: Target | undefined, modelLights:Light[]) {
    if (!lesson || phase === "orient") return false;
    if (phase !== "quiz") return true;
    const goal = lesson.target.light;
    const star = picked && modelLights.find(s=>s.target.id===picked.id);
    const correct = star?.target.id === goal.target.id;
    let result = correct ? "认对了 · " + goal.target.name :
      star ? `选到了${star.target.name}，相距 ${separation(star,goal).toFixed(1)}°。` : "这里没有点到可见星点。";
    if (!correct && star) {
      const az = (goal.azimuth-star.azimuth+540)%360-180;
      const alt = goal.altitude-star.altitude;
      result += `目标方位角${az>=0?"增加":"减小"} ${Math.abs(az).toFixed(1)}°，${alt>=0?"抬高":"降低"} ${Math.abs(alt).toFixed(1)}°。`;
    }
    const elapsed = performance.now()-started;
    results.record({map,switched,elapsed,correct,hints});
    compare();
    const mode = switched ? "中途切换星盘，不计入对比" : map ? "星盘展开" : "星盘收起";
    el("lesson-summary").textContent = `屏幕 · ${result} · ${(elapsed/1000).toFixed(1)} 秒 · ${mode} · ${guided ? "已辅助定位" : "自主定位"} · 提示 ${hints} 次`;
    phase = "review";
    showFigure(lesson);
    refresh();
    return true;
  }

  let modern = new Map<number,string>();
  function roster() {
    if (!lesson) return;
    const lines = lesson.members.map(({hip,light,reason})=>{
      const line = document.createElement("div");
      const traditional = memberships.get(light.target.id)?.[0]?.name ?? "未归组";
      const group = culture.value === "traditional" ? traditional : modern.get(hip);
      line.textContent = light.target.name + " · " + group + " · " + (reason || bearing(light));
      if (reason) line.className = "unavailable";
      return line;
    });
    el("members").replaceChildren(...lines);
    schedule();
  }
  culture.onchange = roster;
  function draw(ctx: CanvasRenderingContext2D,p:Projection) {
    if (!lesson || phase==="orient" || phase==="quiz") return;
    const available = lesson.complete ? lesson.available : [lesson.references[0],lesson.target];
    const positions = new Map(available.map(m=>[m.hip,p.project(m.light.vector)]));
    const traditional = culture.value === "traditional";
    const color = traditional ? "#ffc78e" : "#75e0ed";
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.3;
    ctx.globalAlpha = .75;
    ctx.setLineDash([5,4]);
    for (const [a,b] of lesson.complete ? lesson.route.pattern : [[available[0].hip,available[1].hip]]) {
      const from = positions.get(a), to = positions.get(b);
      if (!from || !to) continue;
      ctx.beginPath();
      ctx.moveTo(from.x,from.y); ctx.lineTo(to.x,to.y); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.shadowColor = "#020813"; ctx.shadowBlur = 4;
    ctx.font = "14px system-ui";
    ctx.textBaseline = "middle";
    // Keep names off the stars and previously placed labels, prioritising the goal.
    const occupied = [...positions.values()].flatMap(pos=>pos ? [{x:pos.x-10,y:pos.y,w:20}] : []);
    const maxX = el("lessons").getBoundingClientRect().left - 6;
    for (const m of [lesson.target,...available.filter(m=>m!==lesson!.target)]) {
      const pos = positions.get(m.hip);
      if (!pos) continue;
      const goal = m === lesson.target && phase !== "lines";
      ctx.strokeStyle = ctx.fillStyle = goal ? "#ffda90" : color;
      ctx.beginPath(); ctx.arc(pos.x,pos.y,goal ? 13 : 7,0,2*Math.PI); ctx.stroke();
      if (phase === "lines") continue;
      const name = m.light.target.name;
      const text = traditional ? name : name + " · " + modern.get(m.hip);
      const w = ctx.measureText(text).width;
      const sides = [pos.x+17,pos.x-17-w];
      if (pos.x < p.width/2) sides.reverse();
      place: for (const dy of [0,-21,21,-42,42]) {
        const y = pos.y + dy;
        if (y < 86 || y > p.height-95) continue;
        for (const x of sides) {
          if (x < 8 || x+w > maxX || occupied.some(a=>Math.abs(a.y-y)<20 && x<a.x+a.w+4 && a.x<x+w+4)) continue;
          ctx.fillText(text,x,y);
          occupied.push({x,y,w});
          break place;
        }
      }
    }
    ctx.restore();
  }
  return {
    start(next:Lesson, {instant,site}:Model) {
      lesson = next;
      results = lessonResults();
      attempts.open = false;
      el("field-totals").textContent = "";
      guided = false;
      round = 0;
      phase = "orient";
      modern = new Map(lesson.members.map(m=>[m.hip,targetFacts(m.light.target,instant,site).constellation]));
      el("lesson-goal").textContent = lesson.target.light.target.name + " · " + bearing(lesson.target.light);
      (el("roster") as HTMLDetailsElement).open = false;
      roster(); refresh();
    },
    cancel() { lesson = undefined; phase = "orient"; search.disabled = false; },
    direction:()=>phase==="orient" ? lesson?.target.light : undefined,
    active:()=>!!lesson && phase!=="orient",
    answer,draw,
  };
}
