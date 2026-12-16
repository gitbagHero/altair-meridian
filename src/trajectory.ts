import { Equator, Observer } from "astronomy-engine";
import { createSkyFrame, horizontalPosition, projectStar, type Location, type Point } from "./sky";
import type { Target } from "./targets";

export interface Trail {
  past: (Point | null)[];
  future: (Point | null)[];
}

// Keep only the selected target's latest twelve-hour window. Sampling on a fixed
// five-minute grid lets playback reuse the overlapping part of the previous path.
export function createTrajectory() {
  let key = "";
  let samples = new Map<number, Point | null>();
  return (target: Target, instant: Date, site: Location): Trail => {
    const nextKey = [target.id, site.latitude, site.longitude].join("/");
    if (key !== nextKey) samples.clear();
    key = nextKey;
    const observer = new Observer(site.latitude, site.longitude, 0);
    const next = new Map<number, Point | null>();
    const sample = (ms: number) => {
      if (!samples.has(ms)) {
        const date = new Date(ms);
        const frame = createSkyFrame(date, site);
        let position;
        if ("body" in target) {
          const { ra, dec } = Equator(target.body, date, observer, true, true);
          position = { raHours: ra, decDegrees: dec };
        } else position = frame.fromJ2000(target);
        samples.set(ms, horizontalPosition(position, frame).altitude >= 0 ? projectStar(position, frame) : null);
      }
      const point = samples.get(ms)!;
      next.set(ms, point);
      return point;
    };
    const now = instant.getTime(), span = 6 * 3600000, step = 300000;
    const section = (start: number, end: number) => {
      const points = [sample(start)];
      for (let ms = (Math.floor(start / step) + 1) * step; ms < end; ms += step) points.push(sample(ms));
      points.push(sample(end));
      return points;
    };
    const trail = { past: section(now - span, now), future: section(now, now + span) };
    samples = next;
    return trail;
  };
}

export function drawTrajectory(ctx: CanvasRenderingContext2D, trail: Trail, scale: number) {
  ctx.save();
  ctx.lineWidth = 1.5;
  for (const side of ["past", "future"] as const) {
    ctx.strokeStyle = side === "past" ? "#e6b87e" : "#70dfcf";
    ctx.setLineDash(side === "past" ? [5, 5] : []);
    ctx.beginPath();
    let joined = false;
    for (const point of trail[side]) {
      if (!point) {
        joined = false;
        continue;
      }
      if (joined) ctx.lineTo(point.x * scale, point.y * scale);
      else ctx.moveTo(point.x * scale, point.y * scale);
      joined = true;
    }
    ctx.stroke();
  }
  ctx.restore();
}
