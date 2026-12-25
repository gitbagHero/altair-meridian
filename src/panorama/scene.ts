import { paintSky } from "./background";
import type { SkyLight } from "./daylight";
import { direction, radians, type Projection } from "./camera";
import { compassDirection } from "../target-position";

export function fitCanvas(canvas: HTMLCanvasElement, p: Projection) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(p.width * ratio), height = Math.round(p.height * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return ratio;
}

export function paintHorizon(ctx: CanvasRenderingContext2D, p: Projection, grid: boolean, light?: SkyLight) {
  const { width, height, view, project } = p;
  const horizon = height / 2 + p.focal * Math.tan(view.altitude * radians);
  if (light) paintSky(ctx, p, light);
  else ctx.clearRect(0, 0, width, height);
  if (grid) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, Math.min(height, horizon));
    ctx.clip();
    ctx.beginPath();
    function line(count: number, sample: (i: number) => { azimuth: number; altitude: number }) {
      let lifted = true;
      for (let i = 0; i <= count; i++) {
        const pt = project(direction(sample(i)));
        if (!pt) { lifted = true; continue; }
        if (lifted) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
        lifted = false;
      }
    }
    for (let azimuth = 0; azimuth < 360; azimuth += 15) line(90, altitude => ({ azimuth, altitude }));
    for (let altitude = 15; altitude < 90; altitude += 15) line(720, i => ({ azimuth: i / 2, altitude }));
    ctx.strokeStyle = "#83aec33d";
    ctx.lineWidth = .85;
    ctx.stroke();
    ctx.font = "11px system-ui";
    ctx.fillStyle = "#8daac2";
    for (let altitude = 15; altitude < 90; altitude += 15) {
      const pt = project(direction({ azimuth: view.azimuth, altitude }));
      if (pt) ctx.fillText(altitude + "°", pt.x + 6, pt.y - 5);
    }
    ctx.restore();
  }
  if (horizon > height) return;
  ctx.fillStyle = "#070f1b";
  ctx.fillRect(0, horizon, width, height - horizon);
}
export function paintCompass(ctx: CanvasRenderingContext2D, p: Projection, disc?: DOMRectReadOnly) {
  const { width, height, view, project } = p;
  const horizon = height / 2 + p.focal * Math.tan(view.altitude * radians);
  if (horizon > height) return;
  // The mini map is hidden in split view. In single view the two origins coincide.
  const underDisc = disc && disc.width > 0 && horizon + 32 > disc.top && horizon + 10 < disc.bottom;
  ctx.save();
  ctx.shadowBlur = 3;
  ctx.shadowColor = "#020612";
  ctx.fillStyle = "#7da4bf99";
  ctx.fillRect(0, horizon, width, 1);
  ctx.textAlign = "center";
  for (let azimuth = 0; azimuth < 360; azimuth++) {
    const pt = project(direction({ azimuth, altitude: 0 }));
    if (!pt || pt.x < 0 || pt.x > width) continue;
    const major = azimuth % 45 === 0;
    ctx.fillStyle = major ? "#f4d4a1" : "#91aec7";
    ctx.fillRect(pt.x, horizon, 1, major ? 11 : azimuth % 5 ? 3 : 6);
    if (major || azimuth % 15 === 0) {
      if (pt.x < 16 || pt.x > width-16 ||
          (underDisc && pt.x >= disc.left-18 && pt.x <= disc.right+18)) continue;
      ctx.font = major ? "600 14px system-ui" : "11px system-ui";
      ctx.fillText(major ? compassDirection(azimuth) : azimuth + "°", pt.x, horizon + 27);
    }
  }
  ctx.restore();
}
