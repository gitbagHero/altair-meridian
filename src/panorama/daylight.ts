import { galacticBasis, sampleGalaxy, type Galaxy } from "./galaxy";
import { dot, radians, type Vector } from "./camera";
import type { Model } from "./sky-model";

export type Glow = {up:number; levels:number[]};
export type Options = { glow?:Glow; atmosphere: boolean; twilight: boolean; moonlight?: boolean; galaxy?: Galaxy };
export function smooth(low: number, high: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - low) / (high - low)));
  return t*t*(3 - 2*t);
}
export function blend(night: Vector, day: Vector, amount: number) {
  return "rgb(" + night.map((c, i) => Math.round(c + (day[i] - c) * amount)).join(",") + ")";
}

// An artistic clear-sky approximation. All object coordinates remain geometric.
export function daylight({ sun, moon, lighting, frame }: Model, options: Options) {
  const h = sun.altitude;
  const day = options.atmosphere ? smooth(options.twilight ? -4 : 0, 9, h) : 0;
  const dusk = options.twilight ? smooth(-18, 0, h) * (1 - smooth(0, 10, h)) : 0;
  const fraction = (1 - dot(moon.vector, lighting)) / 2;
  // Relative solid angle for a reference lunar radius of 0.26 degrees.
  const area = (moon.radius! / (.26 * radians)) ** 2;
  const moonPower = options.moonlight && options.atmosphere && moon.altitude > 0
    ? area * fraction ** 2.5 * smooth(0, 8, moon.altitude) * (.42 + .58 * moon.vector[2]) * (1 - day) : 0;
  const ground = Math.min(1, day + dusk * .4 + moonPower * .12);
  const milkyWay = options.galaxy ? (1 - smooth(-10, 0, h)) * (1 - smooth(0, .63, day + dusk)) : 0;
  const basis = milkyWay ? galacticBasis(frame) : undefined;
  const solar = 10 ** (6.4*day + 3.9*dusk) - 1;
  const phase = h >= 0 ? "日间" : h > -6 ? "民用曙暮光" : h > -12 ? "航海曙暮光" : h > -18 ? "天文曙暮光" : "夜间";
  return { day, dusk, ground, solar, artificial: 0, bias: 0, known: false, phase, sun: sun.vector, moon: moon.vector, moonPower, milkyWay, basis, ...options };
}
export type SkyLight = ReturnType<typeof daylight>;

export function moonHaze(sky: SkyLight, ray: Vector) {
  const distance = Math.max(0, 1 - dot(ray, sky.moon));
  return sky.moonPower * (.2 + .6 / (1 + distance * 9) + 1.4 / (1 + distance * 380));
}

// Interpolate cardinal measurements in linear brightness. The directional
// component fades smoothly above the measurement ring and vanishes at zenith.
export function artificialAt(sky:SkyLight,[east,north,up]:Vector) {
  if (!sky.glow) return sky.artificial;
  const {levels,up:level} = sky.glow;
  const horizontal = east*east+north*north;
  if (horizontal<1e-10) return sky.artificial;
  const local = (levels[east>0?1:3]*east*east+levels[north>0?0:2]*north*north)/horizontal;
  return local+(sky.artificial-local)*smooth(level,1,up);
}

// Sample a view ray, with the broad sunset lobe and the narrower solar aureole
// both centred on the topocentric direction of the Sun.
export function skyPixel(sky: SkyLight, ray: Vector, pixels: Uint8ClampedArray, i: number, uniformGlow?: number, vivid = false) {
  const { day, dusk, sun, atmosphere } = sky;
  const up = Math.max(0, ray[2]);
  const horizon = 1 / (1 + up * 5);
  const sep = day || dusk ? Math.max(0, 1 - dot(ray, sun)) : 0;
  const warm = dusk ? dusk / (1 + 5 * sep) * Math.exp(-4 * up) : 0;
  const glow = day / (1 + sep * 12);
  const halo = (day * .8 + dusk * smooth(-.06, .01, sun[2])) / (1 + sep * 410);
  const night = atmosphere ? horizon : 0;
  const moon = sky.moonPower ? moonHaze(sky, ray) : 0;
  const excess = Math.max(0, artificialAt(sky,ray));
  const glowLevel = (uniformGlow ?? Math.log10(1 + excess) * (1 - day) * (1 - dusk)) * (.7 + .65*horizon);
  const band = sky.basis && sky.galaxy && up > 0
    ? sampleGalaxy(sky.galaxy, sky.basis, ray, vivid) * sky.milkyWay * (atmosphere ? smooth(0,.32,up) : 1) / (1 + 7*moon + excess*.48)
    : 0;
  // The display grade uses the already attenuated band. Do not change
  // radiance, magnitude cutoffs or the independent atmosphere switches.
  const nightTint = vivid && atmosphere ? (1-day)*(1-dusk) : 0;
  const sunset = vivid ? dusk*(1-day) : 0;
  const clouds = vivid ? band * (.34 + .23*smooth(4,64,band)) : 0;
  const core = clouds * smooth(28,120,band);
  pixels[i]   = 2 + (13 + 12*horizon)*glowLevel + 44*moon + .35*band + 21*night + day*(28 + 136*horizon) + dusk*(29 + 53*horizon) + 178*warm + 52*glow + 178*halo
    + nightTint*(2-7*horizon) + sunset*(14+28*warm) + .77*clouds + .4*core;
  pixels[i+1] = 5 + (17 + 4*horizon)*glowLevel + 57*moon + .37*band + 41*night + day*(95 + 87*horizon) + dusk*(49 + 28*horizon) + 55*warm + 39*glow + 128*halo
    + nightTint*(10*horizon-2) + sunset*(9*warm-3) + .84*clouds + .09*core;
  pixels[i+2] = 13 + (23 - 7*horizon)*glowLevel + 75*moon + .42*band + 57*night + day*(174 + 16*horizon) + dusk*(91 - 33*horizon) - 56*warm + 19*glow + 62*halo
    + nightTint*(9+6*horizon) + sunset*(19-13*warm) + 1.16*clouds - .44*core;
  pixels[i+3] = 255;
}
