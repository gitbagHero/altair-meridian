import { horizonDirection, horizonPoint, projectStar } from "./sky";
import type { Equatorial, SkyFrame } from "./sky";

const size = 720;
const outerRadius = 300;
const directions = [
  { label: "北", azimuth: 0, dx: 0, dy: -17 },
  { label: "东", azimuth: 90, dx: -16, dy: 0 },
  { label: "南", azimuth: 180, dx: 0, dy: 17 },
  { label: "西", azimuth: 270, dx: 16, dy: 0 },
];

export interface Star extends Equatorial {
  magnitude: number;
}

export function drawPlanisphere(canvas: HTMLCanvasElement, frame: SkyFrame, stars: readonly Star[]) {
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
}
