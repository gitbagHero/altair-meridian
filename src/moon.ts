import { Body, Illumination, MoonPhase } from "astronomy-engine";

const phases = ["新月", "娥眉月", "上弦月", "盈凸月", "满月", "亏凸月", "下弦月", "残月"];

export function lunarPhase(instant: Date) {
  const angle = MoonPhase(instant);
  const fraction = Illumination(Body.Moon, instant).phase_fraction;
  return { name: phases[Math.round(angle / 45) % 8], waxing: angle < 180, fraction };
}

// Standard waxing-right diagram. The terminator is the projected half of an ellipse.
export function drawMoon(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, phase: ReturnType<typeof lunarPhase>) {
  ctx.save();
  ctx.translate(x, y);
  if (!phase.waxing) ctx.scale(-1, 1);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, 2 * Math.PI);
  ctx.fillStyle = "#24324b";
  ctx.fill();
  ctx.strokeStyle = "#a7bcda";
  ctx.stroke();
  const half = Math.PI / 2;
  const axis = radius * (1 - 2 * phase.fraction);
  ctx.beginPath();
  ctx.arc(0, 0, radius, -half, half);
  ctx.ellipse(0, 0, Math.abs(axis), radius, 0, half, -half, axis >= 0);
  ctx.closePath();
  ctx.fillStyle = "#fff1cb";
  ctx.fill();
  ctx.restore();
}
