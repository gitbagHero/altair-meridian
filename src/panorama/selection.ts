import type { Clearance } from "./labels";
import type { Target } from "../targets";
import { dot, radians, type Projection } from "./camera";
import { fixedLight, type Light, type Mark, type Model } from "./sky-model";

export function locate(model: Model, target: Target) {
  if ("category" in target) return fixedLight(model.frame, target, "#cfb7f6");
  return model.lights.find(light => light.target.id === target.id)!;
}

function discSize(light: Light, p: Projection) {
  return light.radius ? p.focal * Math.tan(light.radius) / dot(light.vector, p.forward) : 0;
}

export function hit(marks: Mark[], p: Projection, x: number, y: number) {
  const horizon = p.height / 2 + p.focal * Math.tan(p.view.altitude * radians);
  if (y > horizon) return;
  let best: Target | undefined;
  let score = Infinity;
  for (const mark of marks) {
    const { light } = mark;
    const distance = Math.hypot(x - mark.x, y - mark.y);
    const radius = discSize(light, p);
    if (radius && distance <= radius) {
      // The foreground Moon wins when the two discs overlap.
      if (light.target.kind === "moon") return light.target;
      best = light.target;
      score = -Infinity;
    }
    const gap = distance - radius;
    const penalty = Math.max(0, light.magnitude) * .6;
    if (gap <= 10 - penalty && gap + penalty < score) {
      score = gap + penalty;
      best = light.target;
    }
  }
  return best;
}

// Call inside a saved context so the adjacent name can reuse the same style.
export function targetRing(ctx:CanvasRenderingContext2D, x:number, y:number, radius:number) {
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = ctx.fillStyle = "#ffda9d";
  ctx.shadowColor = "#050a16";
  ctx.shadowBlur = 5;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(x, y, radius, Math.PI * (.5 * i + .06), Math.PI * (.5 * i + .44));
    ctx.stroke();
  }
}

export function highlight(ctx: CanvasRenderingContext2D, p: Projection, light: Light, clear: Clearance) {
  if (light.altitude < 0) return;
  const pos = p.project(light.vector);
  if (!pos || pos.x < 0 || pos.x >= p.width || pos.y < 0 || pos.y >= p.height) return;
  const { x, y } = pos;
  const radius = Math.max(14, discSize(light, p) + 7);
  ctx.save();
  targetRing(ctx,x,y,radius);
  ctx.font = "500 14px system-ui";
  const name = light.target.name;
  const left = x + radius + 6;
  const width = ctx.measureText(name).width;
  const textX = [left, x-radius-6-width].find(v=>v>=0 && v+width<=p.width && clear(v,y,width));
  if (textX !== undefined) ctx.fillText(name, textX, y + 5);
  ctx.restore();
  return textX === undefined ? { x:x-radius, y, w:2*radius }
    : { x: Math.min(x - radius, textX), y, w: width + 2 * radius + 6 };
}
