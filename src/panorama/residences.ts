import { blend } from "./daylight";
import { radians, type Projection, type Vector } from "./camera";

const eye = 1.6;
function facade(start: number, end: number, d1: number, d2: number, floors: number, side = false) {
  const bearing = (start + end) / 2;
  const a = (end - start) / 2 * radians;
  const x1 = -d1 * Math.sin(a), z1 = d1 * Math.cos(a);
  const dx = (d1 + d2) * Math.sin(a), dz = (d2 - d1) * Math.cos(a);
  const roof = floors * 3;
  const sin = Math.sin(bearing * radians), cos = Math.cos(bearing * radians);
  // A ray intersects the wall at the same fraction used to position its windows.
  function angle(az: number) {
    const delta = ((az - bearing + 540) % 360) - 180;
    if (Math.abs(delta) > (end - start) / 2) return 0;
    const t = Math.tan(delta * radians);
    const fraction = (t * z1 - x1) / (dx - t * dz);
    return Math.atan2(roof - eye, Math.hypot(x1 + fraction * dx, z1 + fraction * dz)) / radians;
  }
  function vertex(u: number, h: number): Vector {
    const x = x1 + u * dx, z = z1 + u * dz;
    return [z * sin + x * cos, z * cos - x * sin, h - eye];
  }
  return { bearing, vertex, angle, floors, roof, side, width: Math.hypot(dx, dz) };
}

// Four blocks around a square. Distances and heights are metres from the observer.
const walls = Array.from({ length: 4 }, (_, i) => {
  const a = 60 + 90 * i;
  const d = 68 + i * 4;
  return [
    facade(a+5, a+22, 95, d+5, 5),
    facade(a+22, a+26, d+5, d+15, 5, true),
    facade(a+28, a+48, d+16, d, 6),
    facade(a+48, a+51, d, d+11, 6, true),
    facade(a+56, a+69, d+1, d+12, i % 2 ? 5 : 6),
    facade(a+70.5, a+73, 86, 77, 5, true),
    facade(a+73, a+84, 77, 98, 5),
  ];
}).flat();

export function roofAngle(azimuth: number) {
  const az = (azimuth % 360 + 360) % 360;
  let high = 0;
  for (const wall of walls) high = Math.max(high, wall.angle(az));
  return high;
}

export function paintResidences(ctx: CanvasRenderingContext2D, p: Projection, sun: number) {
  const half = Math.atan2(p.width / 2, p.focal) / radians;
  for (const wall of walls) {
    const { bearing, vertex, side, roof, floors } = wall;
    if (Math.abs((bearing - p.view.azimuth + 540) % 360 - 180) > half + 21) continue;
    function quad(u: number, v: number, x: number, y: number, color: string) {
      const points = [vertex(u,v), vertex(x,v), vertex(x,y), vertex(u,y)].map(p.project);
      if (points.some(pt => !pt)) return;
      ctx.beginPath();
      for (const pt of points) ctx.lineTo(pt!.x, pt!.y);
      ctx.fillStyle = color;
      ctx.fill();
    }
    const front = floors === 5 ? blend([34,44,58], [192,178,153], sun) : blend([25,38,54], [171,171,167], sun);
    quad(0, 0, 1, roof, side ? blend([16,25,37], [114,118,119], sun) : front);
    quad(0, roof - .45, 1, roof, "#354052");
    quad(0, roof - .72, 1, roof - .45, "#0b1420");
    const shadow = blend([18,28,42], [116,120,124], sun);
    const rail = blend([48,57,69], [178,180,174], sun);
    const glass = blend([10,19,32], [58,77,91], sun);
    const columns = side ? 2 : Math.round(wall.width / 3.25);
    for (let j = 0; j < columns; j++) {
      const x = j / columns;
      const balcony = j % 4 === 1 && !side;
      if (balcony) quad(x, 0, x + 1/columns, roof - .7, shadow);
      for (let floor = 0; floor < floors; floor++) {
        const y = floor * 2.92 + .73;
        const u = x + .22 / columns, v = x + .78 / columns;
        const key = Math.sin(31 * bearing + 5.7 * j + 41 * floor) * 12341;
        const light = key - Math.floor(key);
        const pane = light > .94 ? blend([181,145,98], [76,99,114], sun) : light > .82 ? blend([114,91,72], [68,90,110], sun) : light < .05 ? blend([54,74,94], [90,119,138], sun) : glass;
        quad(u, y, v, y + 1.63, pane);
        if (light > .8 || p.view.fov < 35) quad(u+.24/columns, y, u+.29/columns, y+1.64, "#1a2431");
        if (balcony) {
          quad(x, y-.5, x+1/columns, y+.22, rail);
          quad(x, y-.7, x+1/columns, y-.5, "#080f18");
        }
      }
    }
    quad(0, 0, 1, .45, "#0c131c");
  }
}
