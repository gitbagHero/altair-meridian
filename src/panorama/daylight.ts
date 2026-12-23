import { dot, type Vector } from "./camera";
import type { Light, Model } from "./sky-model";

export type Options = { atmosphere: boolean; twilight: boolean };
export function smooth(low: number, high: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - low) / (high - low)));
  return t*t*(3 - 2*t);
}
export function blend(night: Vector, day: Vector, amount: number) {
  return "rgb(" + night.map((c, i) => Math.round(c + (day[i] - c) * amount)).join(",") + ")";
}

// An artistic clear-sky approximation. All object coordinates remain geometric.
export function daylight({ sun }: Model, options: Options) {
  const h = sun.altitude;
  const day = options.atmosphere ? smooth(options.twilight ? -4 : 0, 9, h) : 0;
  const dusk = options.twilight ? smooth(-18, 0, h) * (1 - smooth(0, 10, h)) : 0;
  const ground = Math.min(1, day + dusk * .4);
  const limit = 8 - day * 16 - dusk * 9;
  const phase = h >= 0 ? "日间" : h > -6 ? "民用曙暮光" : h > -12 ? "航海曙暮光" : h > -18 ? "天文曙暮光" : "夜间";
  return { day, dusk, ground, limit, phase, sun: sun.vector, ...options };
}
export type SkyLight = ReturnType<typeof daylight>;

export function transmission(sky: SkyLight, light: Light) {
  if (light.radius) return 1;
  const loss = sky.atmosphere ? .65 * (1 - smooth(0, 23, light.altitude)) : 0;
  return smooth(-.8, .8, sky.limit - loss - light.magnitude);
}

// Sample a view ray, with the broad sunset lobe and the narrower solar aureole
// both centred on the topocentric direction of the Sun.
export function skyPixel(sky: SkyLight, ray: Vector, pixels: Uint8ClampedArray, i: number) {
  const { day, dusk, sun, atmosphere } = sky;
  const up = Math.max(0, ray[2]);
  const horizon = 1 / (1 + up * 5);
  const sep = Math.max(0, 1 - dot(ray, sun));
  const warm = dusk / (1 + 5 * sep) * Math.exp(-4 * up);
  const glow = day / (1 + sep * 12);
  const halo = (day * .8 + dusk * smooth(-.06, .01, sun[2])) / (1 + sep * 410);
  const night = atmosphere ? horizon : 0;
  pixels[i]   = 2 + 21*night + day*(28 + 136*horizon) + dusk*(29 + 53*horizon) + 178*warm + 52*glow + 178*halo;
  pixels[i+1] = 5 + 41*night + day*(95 + 87*horizon) + dusk*(49 + 28*horizon) + 55*warm + 39*glow + 128*halo;
  pixels[i+2] = 13 + 57*night + day*(174 + 16*horizon) + dusk*(91 - 33*horizon) - 56*warm + 19*glow + 62*halo;
  pixels[i+3] = 255;
}
