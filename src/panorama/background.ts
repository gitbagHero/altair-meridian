import { skyPixel, type SkyLight } from "./daylight";
import type { Projection, Vector } from "./camera";

// Smooth diffuse light needs far fewer samples than stars or silhouettes.
const layer = document.createElement("canvas");
const buffer = layer.getContext("2d")!;
export function paintSky(ctx: CanvasRenderingContext2D, p: Projection, sky: SkyLight) {
  const w = Math.min(360, Math.ceil(p.width / 4));
  const h = Math.min(240, Math.ceil(p.height / 4));
  if (!w || !h) return;
  if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h; }
  const pixels = buffer.createImageData(w, h);
  const ray: Vector = [0,0,0];
  for (let j = 0; j < h; j++) {
    const y = (.5 - (j+.5)/h) * p.height / p.focal;
    for (let i = 0; i < w; i++) {
      const x = ((i+.5)/w - .5) * p.width / p.focal;
      const len = Math.sqrt(1 + x*x + y*y);
      for (let k = 0; k < 3; k++) ray[k] = (p.forward[k] + x*p.right[k] + y*p.up[k]) / len;
      skyPixel(sky, ray, pixels.data, (j*w+i)*4);
    }
  }
  buffer.putImageData(pixels, 0, 0);
  ctx.drawImage(layer, 0, 0, p.width, p.height);
}
