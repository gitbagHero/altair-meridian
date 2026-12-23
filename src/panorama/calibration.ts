import { dot, radians, type Vector } from "./camera";
import type { Light, Model } from "./sky-model";
import { blocked, type Landscape } from "./terrain";

export type Answer = "yes" | "no" | "unknown" | "blocked";
export type Trial = { magnitude: number; answer: Answer };
export function estimate(trials: Trial[], checks: Trial[]) {
  const yes = trials.filter(t=>t.answer==="yes").map(t=>t.magnitude);
  const no = trials.filter(t=>t.answer==="no").map(t=>t.magnitude);
  const low = Math.max(...yes), high = Math.min(...no);
  if (low >= high) return { message: "看到了更暗的星，却漏掉较亮的星。请复核方向、薄云或附近灯光后重测。" };
  if (!yes.length && !no.length) return { message: "没有有效回答。请换个时间或方向再试。" };
  if (!no.length) return { message: `至少能看到 ${low.toFixed(1)} 等，缺少上界。暂不调整画面。` };
  if (!yes.length) return { message: `极限可能亮于 ${high.toFixed(1)} 等。请先确认两颗参照星。` };
  const range = `约 ${low.toFixed(1)}–${high.toFixed(1)} 等`;
  if (yes.length+no.length < 4 || high-low > 2) return { message: range + "，可用答案不足或区间过宽，暂不应用。" };
  const usable = checks.filter(t=>t.answer==="yes" || t.answer==="no");
  const conflict = usable.some(t=>t.answer==="yes" ? t.magnitude > high : t.magnitude < low);
  if (conflict) return { message: range + "，与另一组星不一致，请检查方向或重测。" };
  const confidence = usable.length === 2 && high-low <= 1.2 ? "两颗复核星相符" : "复核有限，可信度较低";
  return { value:(low+high)/2, message:range + " · " + confidence };
}

const cos = (deg: number) => Math.cos(deg * radians);
function group(stars: Light[], magnitudes: number[], exclude: Light[]) {
  const anchors = stars.filter(s=>s.magnitude < 2.8 && !exclude.includes(s));
  for (const a of anchors) for (const b of anchors) {
    const distance = dot(a.vector,b.vector);
    if (distance > cos(7) || distance < cos(35)) continue;
    const v = a.vector.map((n,i)=>n+b.vector[i]);
    const length = Math.hypot(...v);
    const ray = v.map(n=>n/length) as Vector;
    const center = { azimuth:(Math.atan2(ray[0],ray[1])/radians+360)%360, altitude: Math.asin(ray[2])/radians };
    const refs = [a,b];
    const candidates = stars.filter(s=>!exclude.includes(s) && dot(s.vector,ray) > cos(19));
    const tests:Light[] = [];
    for (const mag of magnitudes) {
      let best: Light | undefined;
      let error = .6;
      for (const star of candidates) {
        const delta = Math.abs(star.magnitude-mag);
        if (delta >= error || [...refs,...tests].some(s=>dot(s.vector,star.vector)>cos(1.8))) continue;
        if (tests.some(s=>Math.abs(s.magnitude-star.magnitude)<.28)) continue;
        best = star; error = delta;
      }
      if (best) tests.push(best);
    }
    if (tests.length === magnitudes.length) return { center, ray, refs, tests };
  }
}
export function groups(model: Model, scene: Landscape) {
  if (model.sun.altitude > -12) return;
  const pool = model.points.filter(s=>s.target.kind === "star" && s.altitude >= 35 &&
    !blocked(scene,s) && (model.moon.altitude <= 0 || dot(model.moon.vector,s.vector) < cos(35)));
  const first = group(pool, [3.8,2.4,5.4,3.1,4.6,6.1], []);
  if (!first) return;
  const second = group(pool,[3.3,5.1],[...first.refs,...first.tests]);
  if (second) return {first,second};
}

// The two independent checks never enter the fitted magnitude bracket.
export function discrepancies(checks: Trial[], limits: number[]) {
  let missed = 0, unexpected = 0, skipped = 0;
  for (const [i,trial] of checks.entries()) {
    if (trial.answer !== "yes" && trial.answer !== "no") { skipped++; continue; }
    if (trial.magnitude <= limits[i]) {
      if (trial.answer === "no") missed++;
    } else if (trial.answer === "yes") unexpected++;
  }
  return {missed,unexpected,skipped};
}
