import "./style.css";
import stars from "./sample-stars.json";
import { createSkyFrame } from "./sky";
import { drawPlanisphere } from "./planisphere";

const canvas = document.querySelector<HTMLCanvasElement>("#planisphere");
if (canvas) {
  const beijing = { latitude: 39.9042, longitude: 116.4074 };
  const frame = createSkyFrame(new Date("2026-01-15T21:00:00+08:00"), beijing);
  drawPlanisphere(canvas, frame, stars);
}
