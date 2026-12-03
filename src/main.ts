import "./style.css";
import stars from "./sample-stars.json";
import { createSkyFrame } from "./sky";
import { drawPlanisphere, dateRing, pointerOnDisc } from "./planisphere";
import { dateAt, dayOfYear, instantAt, shiftDate } from "./observation";

const canvas = document.querySelector<HTMLCanvasElement>("#planisphere")!;
const date = document.querySelector<HTMLInputElement>("#date")!;
const time = document.querySelector<HTMLInputElement>("#time")!;
const status = document.querySelector("#chart-status")!;
const location = { latitude: 39.9042, longitude: 116.4074, timeZone: "Asia/Shanghai" };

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
  drawPlanisphere(canvas, createSkyFrame(instant, location), stars, date.value, time.value);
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
  const { angle, radius } = pointerOnDisc(canvas, event);
  canvas.style.cursor = radius >= dateRing.inner && radius <= dateRing.outer ? "grab" : "";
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
render();
