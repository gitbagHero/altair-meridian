import { skyPixel, type SkyLight } from "./daylight";
import type { Projection, Vector } from "./camera";

// Smooth diffuse light needs far fewer samples than stars or silhouettes.
const layer = document.createElement("canvas");
const buffer = layer.getContext("2d")!;
let pixels: ImageData | undefined;
export function paintSky(ctx: CanvasRenderingContext2D, p: Projection, sky: SkyLight, vivid: boolean) {
  const w = Math.min(360, Math.ceil(p.width / 4));
  const h = Math.min(240, Math.ceil(p.height / 4));
  if (!w || !h) return;
  if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h; }
  if (!pixels || pixels.width !== w || pixels.height !== h) pixels = buffer.createImageData(w,h);
  const glow = sky.glow ? undefined : Math.log10(1 + Math.max(0,sky.artificial)) * (1-sky.day) * (1-sky.dusk);
  const ray: Vector = [0,0,0];
  for (let j = 0; j < h; j++) {
    const y = (.5 - (j+.5)/h) * p.height / p.focal;
    const east = p.forward[0] + y*p.up[0], north = p.forward[1] + y*p.up[1];
    const up = p.forward[2] + y*p.up[2];
    for (let i = 0; i < w; i++) {
      const x = ((i+.5)/w - .5) * p.width / p.focal;
      const len = Math.sqrt(1 + x*x + y*y);
      ray[0] = (east + x*p.right[0])/len;
      ray[1] = (north + x*p.right[1])/len;
      ray[2] = up/len;
      skyPixel(sky, ray, pixels.data, (j*w+i)*4, glow, vivid);
    }
  }
  buffer.putImageData(pixels, 0, 0);
  ctx.drawImage(layer, 0, 0, p.width, p.height);
}
