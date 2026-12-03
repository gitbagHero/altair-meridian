import { horizonDirection, horizonPoint, horizontalPosition, projectStar } from "./sky";
import type { Equatorial, SkyFrame } from "./sky";
import { dayOfYear, shiftDate } from "./observation";
import type { Planet } from "./planets";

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
  hip: number;
  magnitude: number;
}

interface Catalog {
  stars: readonly Star[];
  constellations: readonly { name: string; paths: readonly number[][] }[];
  names: ReadonlyMap<number, string>;
  planets: readonly Planet[];
}

export function pointerOnDisc(canvas: HTMLCanvasElement, event: MouseEvent) {
  const bounds = canvas.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * size / bounds.width - size / 2;
  const y = (event.clientY - bounds.top) * size / bounds.height - size / 2;
  return { x, y, angle: Math.atan2(y, x), radius: Math.hypot(x, y) };
}

export function drawPlanisphere(
  canvas: HTMLCanvasElement,
  frame: SkyFrame,
  catalog: Catalog,
  date: string,
  time: string,
  selection?: number,
) {
  const pixels = Math.round(size * window.devicePixelRatio);
  if (canvas.width !== pixels || canvas.height !== pixels) {
    canvas.width = pixels;
    canvas.height = pixels;
  }
  const context = canvas.getContext("2d");
  if (!context) return [];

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
  const projected = new Map(catalog.stars.map(star => {
    const equatorial = frame.fromJ2000(star);
    const point = projectStar(equatorial, frame);
    return [star.hip, {
      hip: star.hip,
      x: point.x * scale,
      y: point.y * scale,
      aboveHorizon: horizontalPosition(equatorial, frame).altitude >= 0,
      magnitude: star.magnitude,
    }];
  }));
  const labels: { text: string; x: number; y: number }[] = [];
  context.strokeStyle = "#496384";
  context.beginPath();
  for (const constellation of catalog.constellations) {
    const labelStars = new Set<number>();
    for (const [left, right] of constellation.paths) {
      const from = projected.get(left);
      const to = projected.get(right);
      if (!from || !to || (!from.aboveHorizon && !to.aboveHorizon)) continue;
      context.moveTo(from.x, from.y);
      context.lineTo(to.x, to.y);
      if (from.aboveHorizon) labelStars.add(left);
      if (to.aboveHorizon) labelStars.add(right);
    }
    if (labelStars.size < 2) continue;
    let x = 0;
    let y = 0;
    for (const hip of labelStars) {
      const star = projected.get(hip)!;
      x += star.x;
      y += star.y;
    }
    labels.push({ text: constellation.name, x: x / labelStars.size, y: y / labelStars.size - 7 });
  }
  context.stroke();

  const visible = [];
  context.fillStyle = "#f6f0df";
  for (const star of projected.values()) {
    if (!star.aboveHorizon) continue;
    const radius = Math.max(0.45, 2.25 - 0.33 * star.magnitude);
    context.beginPath();
    context.arc(star.x, star.y, radius, 0, fullTurn);
    context.fill();
    if (catalog.names.has(star.hip)) visible.push(star);
  }

  visible.sort((a, b) => a.magnitude - b.magnitude);
  const occupied: { x: number; y: number; width: number }[] = [];
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.font = "11px sans-serif";
  const writeLabel = (text: string, x: number, y: number) => {
    const width = context.measureText(text).width;
    if (occupied.some(box => Math.abs(box.y - y) < 13 && x < box.x + box.width + 3 && x + width + 3 > box.x)) return false;
    if (!context.isPointInPath(windowPath, (x + width / 2) * pixels / size + pixels / 2, y * pixels / size + pixels / 2)) return false;
    occupied.push({ x, y, width });
    context.fillText(text, x, y);
    return true;
  };
  context.fillStyle = "#90dfd2";
  context.strokeStyle = "#90dfd2";
  for (const planet of catalog.planets) {
    if (horizontalPosition(planet, frame).altitude < 0) continue;
    const position = projectStar(planet, frame);
    const x = position.x * scale;
    const y = position.y * scale;
    context.beginPath();
    context.arc(x, y, 3.25, 0, fullTurn);
    context.stroke();
    if (!writeLabel(planet.name, x + 6, y - 5)) {
      writeLabel(planet.name, x - context.measureText(planet.name).width - 6, y + 5);
    }
  }
  context.fillStyle = "#a7bcda";
  for (const { text, x, y } of labels) {
    writeLabel(text, x - context.measureText(text).width / 2, y);
  }
  context.fillStyle = "#f3dbad";
  for (const star of visible) {
    writeLabel(catalog.names.get(star.hip)!, star.x + 4, star.y + 6);
    if (star.hip === selection) {
      context.beginPath();
      context.arc(star.x, star.y, 6, 0, fullTurn);
      context.strokeStyle = "#e6b87e";
      context.stroke();
    }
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
  return visible;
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
