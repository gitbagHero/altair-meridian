import "./style.css";
import sky from "./data/sky.json";
import { createSkyFrame } from "./sky";
import { drawPlanisphere, dateRing, pointerOnDisc } from "./planisphere";
import { dateAt, dayOfYear, instantAt, shiftDate } from "./observation";

const canvas = document.querySelector<HTMLCanvasElement>("#planisphere")!;
const date = document.querySelector<HTMLInputElement>("#date")!;
const time = document.querySelector<HTMLInputElement>("#time")!;
const status = document.querySelector("#chart-status")!;
const detail = document.querySelector<HTMLElement>("#star-detail")!;
const starName = document.querySelector("#star-name")!;
const starAliases = document.querySelector("#star-aliases")!;
const starGroup = document.querySelector("#star-group")!;
const location = { latitude: 39.9042, longitude: 116.4074, timeZone: "Asia/Shanghai" };
const catalog = {
  stars: sky.stars.map(([hip, raHours, decDegrees, magnitude]) => ({ hip, raHours, decDegrees, magnitude })),
  constellations: sky.constellations,
  names: new Map(sky.details.map(star => [star.hip, star.name])),
};
const details = new Map(sky.details.map(star => [star.hip, star]));
let visible: ReturnType<typeof drawPlanisphere> = [];
let selection: number | undefined;

date.value = dateAt(new Date(), location.timeZone);
time.value = "21:00";

function render() {
  const instant = date.validity.valid && time.validity.valid
    ? instantAt(date.value, time.value, location.timeZone)
    : null;
  if (!instant) {
    status.textContent = "请选择有效的当地日期和时间。";
    return;
  }
  status.textContent = "";
  visible = drawPlanisphere(canvas, createSkyFrame(instant, location), catalog, date.value, time.value, selection);
  if (!visible.some(point => point.hip === selection)) selection = undefined;
  const star = selection === undefined ? undefined : details.get(selection);
  detail.hidden = !star;
  if (star) {
    starName.textContent = star.name;
    starAliases.textContent = [star.alias, star.english].filter(Boolean).join(" · ");
    const kind = star.region.endsWith("宿") ? "二十八宿" : star.region.endsWith("垣") ? "三垣" : "星区";
    starGroup.textContent = [
      star.asterism && `${star.asterism}（星官）`,
      star.region && `${star.region}（${kind}）`,
    ].filter(Boolean).join(" · ");
  }
}

date.addEventListener("input", render);
time.addEventListener("input", render);
window.addEventListener("resize", render);

let drag: { pointer: number; date: string; angle: number; rotation: number } | undefined;
canvas.addEventListener("pointerdown", event => {
  if (event.button !== 0 || !date.validity.valid || drag) return;
  const { angle, radius } = pointerOnDisc(canvas, event);
  if (radius < dateRing.inner || radius > dateRing.outer) return;
  drag = { pointer: event.pointerId, date: date.value, angle, rotation: 0 };
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", event => {
  const { x, y, angle, radius } = pointerOnDisc(canvas, event);
  const onRing = radius >= dateRing.inner && radius <= dateRing.outer;
  canvas.style.cursor = onRing ? "grab" : nearestStar(x, y) === undefined ? "" : "pointer";
  if (!drag || drag.pointer !== event.pointerId) return;
  const difference = angle - drag.angle;
  drag.rotation += Math.atan2(Math.sin(difference), Math.cos(difference));
  drag.angle = angle;
  const direction = location.latitude < 0 ? 1 : -1;
  const delta = Math.round(direction * drag.rotation * dayOfYear(drag.date).days / (2 * Math.PI));
  const next = shiftDate(drag.date, delta);
  if (next === date.value || next < date.min || next > date.max) return;
  date.value = next;
  render();
});

canvas.addEventListener("lostpointercapture", () => { drag = undefined; });
canvas.addEventListener("click", event => {
  const { x, y, radius } = pointerOnDisc(canvas, event);
  if (radius >= dateRing.inner) return;
  selection = nearestStar(x, y);
  render();
});

canvas.addEventListener("keydown", event => {
  if (!["ArrowLeft", "ArrowRight", "Escape"].includes(event.key)) return;
  event.preventDefault();
  if (event.key === "Escape") selection = undefined;
  else if (visible.length) {
    const current = visible.findIndex(star => star.hip === selection);
    const next = current < 0 ? 0 : current + (event.key === "ArrowRight" ? 1 : -1);
    selection = visible[(next + visible.length) % visible.length].hip;
  }
  render();
});

function nearestStar(x: number, y: number) {
  let best: number | undefined;
  let distance = 10;
  for (const star of visible) {
    const candidate = Math.hypot(star.x - x, star.y - y);
    if (candidate >= distance) continue;
    best = star.hip;
    distance = candidate;
  }
  return best;
}
render();
