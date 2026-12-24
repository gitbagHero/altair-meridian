import type { Projection } from "./camera";
import type { Mark } from "./sky-model";

export type Label = { x: number; y: number; w: number };

export function labels(ctx: CanvasRenderingContext2D, p: Projection, marks: Mark[], selected?: string, reserved?: Label) {
  const occupied: Label[] = reserved ? [reserved] : [];
  ctx.save();
  ctx.font = "13px system-ui";
  ctx.textBaseline = "middle";
  ctx.shadowBlur = 4;
  ctx.shadowColor = "#050a16";
  for (const { x, y, light } of marks) {
    const target = light.target;
    if (target.id === selected) continue;
    const star = target.kind === "star";
    if (star && (!target.info || light.magnitude > (p.view.fov < 32 ? 4 : 1.75))) continue;
    const w = ctx.measureText(target.name).width;
    const left = x + Math.max(9, light.radius ? light.radius * p.focal + 6 : 9);
    const mid = y - 7;
    if (mid < 92 || mid > p.height - 109 || left + w > p.width - 22 || left < 5) continue;
    if (occupied.some(a => Math.abs(mid - a.y) < 21 && left < a.x + a.w + 12 && a.x < left + w + 12)) continue;
    occupied.push({ x: left, y: mid, w });
    ctx.fillStyle = star ? "#d6e6f4de" : "#ffda9d";
    ctx.fillText(target.name, left, mid);
  }
  ctx.restore();
  return occupied;
}
