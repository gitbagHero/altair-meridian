import type { Projection } from "./camera";
import type { Mark } from "./sky-model";

export type Label = { x: number; y: number; w: number };

// Measure once per frame in sky coordinates, including the split view offset.
export type Clearance = (x: number, y: number, width: number) => boolean;
export function panelClearance(canvas: HTMLCanvasElement, redraw: () => void) {
  const panels = document.querySelectorAll<HTMLElement>(
    "header .picker, .picker ul, .chart-links, .brand, #environment, #environment > div, .scene-field, nav, #actions, #layers, #disc, #details, #figure-card, #conditions, #lessons, #observing, #hop-bar, .station, #clock, .dock, #overnight");
  const resize = new ResizeObserver(redraw);
  document.getElementById("environment")!.addEventListener("toggle",redraw);
  panels.forEach(el=>resize.observe(el));
  return (): Clearance => {
    const origin = canvas.getBoundingClientRect();
    const boxes: Pick<DOMRect,"left"|"right"|"top"|"bottom">[] = [];
    for (const el of panels) {
      if (el.parentElement instanceof HTMLDetailsElement && !el.parentElement.open) continue;
      if (!el.offsetWidth || getComputedStyle(el).visibility === "hidden") continue;
      const r = el.getBoundingClientRect();
      boxes.push({left:r.left-origin.left-5, right:r.right-origin.left+5,
        top:r.top-origin.top-14, bottom:r.bottom-origin.top+14});
    }
    return (x,y,w)=>!boxes.some(r=>x<r.right && x+w>r.left && y>r.top && y<r.bottom);
  };
}

export function labels(ctx: CanvasRenderingContext2D, p: Projection, marks: Mark[], clear: Clearance, selected?: string, reserved?: Label) {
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
    if (!clear(left,mid,w) || mid < 14 || mid > p.height - 14 || left + w > p.width - 22 || left < 5) continue;
    if (occupied.some(a => Math.abs(mid - a.y) < 21 && left < a.x + a.w + 12 && a.x < left + w + 12)) continue;
    occupied.push({ x: left, y: mid, w });
    ctx.fillStyle = star ? "#d6e6f4de" : "#ffda9d";
    ctx.fillText(target.name, left, mid);
  }
  ctx.restore();
  return occupied;
}
