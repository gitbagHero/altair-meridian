import { horizonDirection, horizonPoint, projectStar } from "./sky";
import type { Equatorial, SkyFrame } from "./sky";
import { dayOfYear, shiftDate } from "./observation";

const size = 800;
const outerRadius = 300;
const fullTurn = 2 * Math.PI;
export const dateRing = { inner: 319, outer: 356 };
const directions = [
  { label: "北", azimuth: 0, dx: 0, dy: -17 },
  { label: "东", azimuth: 90, dx: -16, dy: 0 },
  { label: "南", azimuth: 180, dx: 0, dy: 17 },
  { label: "西", azimuth: 270, dx: 16, dy: 0 },
];

export interface Star extends Equatorial {
  magnitude: number;
}

export function pointerOnDisc(canvas: HTMLCanvasElement, event: PointerEvent) {
  const bounds = canvas.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * size / bounds.width - size / 2;
  const y = (event.clientY - bounds.top) * size / bounds.height - size / 2;
  return { angle: Math.atan2(y, x), radius: Math.hypot(x, y) };
}

export function drawPlanisphere(
  canvas: HTMLCanvasElement,
  frame: SkyFrame,
  stars: readonly Star[],
  date: string,
  time: string,
) {
  const pixels = Math.round(size * window.devicePixelRatio);
  if (canvas.width !== pixels || canvas.height !== pixels) {
    canvas.width = pixels;
    canvas.height = pixels;
  }
  const context = canvas.getContext("2d");
  if (!context) return;

  const scale = outerRadius / (180 - Math.abs(frame.latitude));
  const windowPath = new Path2D();
  if (frame.latitude === 0) {
    windowPath.arc(0, 0, outerRadius, 0, Math.PI);
  } else {
    const first = horizonPoint(frame.latitude, 0);
    windowPath.moveTo(first.x * scale, first.y * scale);
    for (let step = 1; step <= 720; step++) {
      const point = horizonPoint(frame.latitude, step * Math.PI / 360);
      windowPath.lineTo(point.x * scale, point.y * scale);
    }
  }
  windowPath.closePath();

  context.resetTransform();
  context.clearRect(0, 0, pixels, pixels);
  context.setTransform(pixels / size, 0, 0, pixels / size, pixels / 2, pixels / 2);
  context.beginPath();
  context.arc(0, 0, outerRadius, 0, 2 * Math.PI);
  context.fillStyle = "#1e2939";
  context.fill();
  context.strokeStyle = "#40516a";
  context.stroke();

  context.fillStyle = "#0a1323";
  context.fill(windowPath);
  context.save();
  context.clip(windowPath);
  context.fillStyle = "#f6f0df";
  for (const star of stars) {
    const point = projectStar(frame.fromJ2000(star), frame);
    const radius = Math.max(0.75, 2.65 - 0.42 * star.magnitude);
    context.beginPath();
    context.arc(point.x * scale, point.y * scale, radius, 0, 2 * Math.PI);
    context.fill();
  }
  context.restore();

  context.strokeStyle = "#8294ad";
  context.stroke(windowPath);
  context.fillStyle = "#e9e1cb";
  context.font = "14px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (const { label, azimuth, dx, dy } of directions) {
    const point = horizonDirection(frame.latitude, azimuth);
    context.fillText(label, point.x * scale + dx, point.y * scale + dy);
  }
  drawRings(context, date, time, frame.latitude < 0 ? -1 : 1);
}

function drawRings(context: CanvasRenderingContext2D, date: string, time: string, hemisphere: number) {
  const [hours, minutes] = time.split(":").map(Number);
  const clockAngle = (hour: number) => -Math.PI / 2 - hemisphere * fullTurn * hour / 24;
  const selected = clockAngle(hours + minutes / 60);
  const { year, index, days } = dayOfYear(date);
  const january = `${year}-01-01`;
  const tick = (angle: number, start: number, end: number) => {
    context.beginPath();
    context.moveTo(Math.cos(angle) * start, Math.sin(angle) * start);
    context.lineTo(Math.cos(angle) * end, Math.sin(angle) * end);
    context.stroke();
  };
  const label = (text: string, angle: number, radius: number) => {
    context.fillText(text, Math.cos(angle) * radius, Math.sin(angle) * radius);
  };

  context.strokeStyle = "#4b5a71";
  for (const radius of [dateRing.outer, 366]) {
    context.beginPath();
    context.arc(0, 0, radius, 0, fullTurn);
    context.stroke();
  }
  context.fillStyle = "#c5cddd";
  context.font = "14px sans-serif";
  for (let day = 0; day < days; day++) {
    const iso = shiftDate(january, day);
    const dayOfMonth = Number(iso.slice(8));
    const angle = selected + hemisphere * fullTurn * (day - index) / days;
    tick(angle, dayOfMonth === 1 ? 346 : 352, dateRing.outer);
    if (dayOfMonth === 1) label(`${Number(iso.slice(5, 7))}月`, angle, 332);
  }
  for (let hour = 0; hour < 24; hour++) {
    const angle = clockAngle(hour);
    tick(angle, 366, 373);
    if (hour % 2 === 0) label(String(hour).padStart(2, "0"), angle, 383);
  }
  context.strokeStyle = "#e6b87e";
  tick(selected, dateRing.outer - 8, 374);
}
