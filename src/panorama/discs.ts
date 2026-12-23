import type { SkyLight } from "./daylight";
import { dot, radians, type Projection, type Vector } from "./camera";
import type { Light, Model } from "./sky-model";

// Intersect each camera ray with a unit-distance sphere. The visible hemisphere's
// normal points back to the observer at disc centre, independent of camera roll.
export function discSample(ray: Vector, center: Vector, radius: number, light?: Vector) {
  const projection = dot(ray, center);
  const d = radius * radius - (1 - projection * projection);
  if (projection <= 0 || d < 0) return;
  if (!light) return 1;
  const distance = projection - Math.sqrt(d);
  const cosine = (distance * dot(ray, light) - dot(center, light)) / radius;
  return Math.max(0, Math.min(1, cosine));
}

function disc(ctx: CanvasRenderingContext2D, p: Projection, obj: Light, density: number, light?: Vector, ambient = 0) {
  const radius = obj.radius!;
  if (obj.altitude < -radius / radians) return;
  const pos = p.project(obj.vector);
  if (!pos) return;
  const depth = dot(p.forward, obj.vector);
  const halfDiagonal = Math.atan(Math.hypot(p.width, p.height) / (2 * p.focal));
  if (depth < Math.cos(halfDiagonal + radius)) return;
  const size = p.focal * Math.tan(radius) / depth;
  const bound = size / Math.max(.001, depth - radius) + 2;
  const x0 = Math.max(0, Math.floor((pos.x - bound) * density));
  const y0 = Math.max(0, Math.floor((pos.y - bound) * density));
  const w = Math.min(ctx.canvas.width, Math.ceil((pos.x + bound) * density)) - x0;
  const h = Math.min(ctx.canvas.height, Math.ceil((pos.y + bound) * density)) - y0;
  if (w <= 0 || h <= 0) return;
  const pixels = ctx.createImageData(w, h);
  const { forward, right, up } = p;
  const ray: Vector = [0, 0, 0];
  const sine = Math.sin(radius);
  for (let j = 0; j < h; j++) {
    const y = (p.height / 2 - (y0 + j + .5) / density) / p.focal;
    for (let i = 0; i < w; i++) {
      const x = ((x0 + i + .5) / density - p.width / 2) / p.focal;
      const norm = Math.sqrt(1 + x*x + y*y);
      for (let k = 0; k < 3; k++) ray[k] = (forward[k] + x * right[k] + y * up[k]) / norm;
      if (ray[2] < 0) continue;
      const value = discSample(ray, obj.vector, sine, light);
      if (value === undefined) continue;
      const offset = (j * w + i) * 4;
      const brightness = 29 + 226 * value ** .32;
      pixels.data[offset] = brightness;
      pixels.data[offset+1] = brightness * .97;
      pixels.data[offset+2] = light ? brightness * .89 + 10 : 191;
      pixels.data[offset+3] = 255 * (1 - ambient * (1 - Math.sqrt(value)));
    }
  }
  // Composite the silhouette without erasing the sky around it (or the other disc).
  const tile = document.createElement("canvas");
  tile.width = w;
  tile.height = h;
  tile.getContext("2d")!.putImageData(pixels, 0, 0);
  ctx.drawImage(tile, x0 / density, y0 / density, w / density, h / density);
}
export function paintDiscs(ctx: CanvasRenderingContext2D, p: Projection, model: Model, density: number, sky: SkyLight) {
  disc(ctx, p, model.sun, density);
  ctx.save();
  if (sky.day > 0) {
    ctx.globalAlpha = 1 - sky.day * .48;
  }
  disc(ctx, p, model.moon, density, model.lighting, sky.day);
  ctx.restore();
}
