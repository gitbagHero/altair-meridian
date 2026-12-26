import { galacticPoint } from "../appearance";
import { horizontalPosition, type SkyFrame } from "../sky";
import { direction, dot, type Vector } from "./camera";

export function galacticBasis(frame: SkyFrame) {
  const axis = (lon: number, lat: number) =>
    direction(horizontalPosition(frame.fromJ2000(galacticPoint(lon, lat)), frame));
  return { center: axis(0, 0), east: axis(90, 0), pole: axis(0, 90) };
}
type Basis = ReturnType<typeof galacticBasis>;

export function textureX(basis: Basis, ray: Vector) {
  return .5 - Math.atan2(dot(basis.east, ray), dot(basis.center, ray)) / (2 * Math.PI);
}

// ESO/S. Brunier, eso0932a, CC BY 4.0. Keep the original file unmodified.
// Suppress isolated photographic star cores: the catalogue supplies the point sources.
export async function loadGalaxy() {
  const photo = new Image();
  photo.src = new URL("./eso0932a.jpg", import.meta.url).href;
  await photo.decode();
  const canvas = document.createElement("canvas");
  const width = canvas.width = photo.naturalWidth, height = canvas.height = photo.naturalHeight;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(photo, 0, 0);
  const raw = ctx.getImageData(0, 0, width, height).data;
  const intensity = new Uint8Array(width * height);
  for (let i = 0; i < intensity.length; i++) {
    intensity[i] = Math.max(0, (raw[i*4] + 2*raw[i*4+1] + raw[i*4+2]) / 4 - 12);
  }
  const data = new Uint8Array(intensity.length);
  for (let i = width; i < data.length - width; i++) {
    const neighbors = (intensity[i-1] + intensity[i+1] + intensity[i-width] + intensity[i+width]) * .25;
    data[i] = neighbors * .7 + Math.min(intensity[i], neighbors + 12) * .3;
  }
  return { data, width, height };
}
export type Galaxy = Awaited<ReturnType<typeof loadGalaxy>>;

// Preserve P50's per-texel cap before interpolation in natural and glow modes.
// A soft roll-off in the display preset retains detail in the Galactic bulge.
function tone(value:number, vivid:boolean) {
  if (!vivid) return Math.min(165,value);
  return value <= 90 ? value : 90 + (value-90)*.48;
}

export function sampleGalaxy(map: Galaxy, basis: Basis, ray: Vector, vivid = false) {
  const sinLat = dot(basis.pole, ray);
  if (Math.abs(sinLat) >= .55) return 0;
  const { width, height, data } = map;
  const x = textureX(basis, ray) * width;
  const y = (.5 - Math.asin(sinLat) / Math.PI) * height;
  const u = Math.floor(x), v = Math.floor(y);
  const a = v * width + (u % width), b = v * width + ((u+1) % width);
  const tl = tone(data[a],vivid), bl = tone(data[a+width],vivid);
  const l = tl + (tone(data[b],vivid) - tl) * (x-u);
  const r = bl + (tone(data[b+width],vivid) - bl) * (x-u);
  return (l + (r-l) * (y-v)) * Math.min(1, (.55 - Math.abs(sinLat)) * 6);
}
