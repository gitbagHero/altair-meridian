import { transmission } from "./visibility";
import { expect, it } from "vitest";
import { direction, dot, type Vector } from "./camera";
import { galacticBasis, sampleGalaxy, textureX } from "./galaxy";
import { daylight, moonHaze } from "./daylight";
import { beijing, observe } from "./observer";
import { skyModel } from "./sky-model";
import { horizontalPosition } from "../sky";

const at = (date: string, time: string) => skyModel(observe(beijing, date, time)!);
const full = at("2026-01-03", "21:00");
const map = {width: 8, height: 4, data: Uint8Array.from({length:32}, (_,i) => i)};
const normal = { atmosphere: true, twilight: true, moonlight: true, galaxy: map };

it("places the Galactic centre near Sagittarius and east to the left", () => {
  const frame = full.frame;
  const axes = galacticBasis(frame);
  const center = direction(horizontalPosition(frame.fromJ2000({raHours:17.76,decDegrees:-28.94}),frame));
  expect(dot(axes.center, center)).toBeGreaterThan(.9999);
  expect(textureX(axes, center)).toBeCloseTo(.5, 2);
  expect(textureX(axes, axes.east)).toBeCloseTo(.25);
  expect(sampleGalaxy(map, axes, axes.pole)).toBe(0);
  expect(sampleGalaxy(map, axes, axes.center)).toBeCloseTo(20);
});
it("keeps texture coordinates with the sky through rotation, including the outer seam", () => {
  const next = at("2026-01-04","03:00");
  const first = galacticBasis(full.frame), later = galacticBasis(next.frame);
  expect(dot(first.center, later.center)).toBeLessThan(.5);
  for (const basis of [first, later]) {
    const edge = (sign: number) => basis.center.map((x,i) => -x + sign * 1e-7 * basis.east[i]) as Vector;
    expect(sampleGalaxy(map, basis, edge(1))).toBeCloseTo(sampleGalaxy(map, basis, edge(-1)), 4);
  }
});
it("fades the Galaxy in daylight and keeps only star positions if the asset is missing", () => {
  expect(daylight(at("2026-01-15","12:00"), normal).milkyWay).toBe(0);
  expect(daylight(full, normal).milkyWay).toBe(1);
  expect(daylight(full, {...normal,galaxy: undefined}).basis).toBeUndefined();
});
it("scatters more light close to a full Moon, with no scattering after moonset", () => {
  const light = daylight(full, normal);
  const far = light.moon.map(v => -v) as Vector;
  expect(light.moonPower).toBeGreaterThan(.5);
  expect(moonHaze(light, light.moon)).toBeGreaterThan(moonHaze(light, far));
  const star = { ...full.points[0], magnitude: 5, altitude: 45, vector: light.moon };
  expect(transmission(light, star)).toBeLessThan(transmission(light, {...star, vector: far}));
  expect(daylight(full, {...normal,moonlight:false}).moonPower).toBe(0);
  const down = at("2026-01-15","21:00");
  expect(down.moon.altitude).toBeLessThan(0);
  expect(daylight(down, normal).moonPower).toBe(0);
});

it("scales lunar illumination with apparent disc area for the same phase", () => {
  const smaller = { ...full, moon: { ...full.moon, radius: full.moon.radius! * .9 } };
  expect(daylight(smaller, normal).moonPower / daylight(full, normal).moonPower).toBeCloseTo(.81);
});

it("retains P50's capped samples but separates bright structures in the vivid preset",()=>{
  const axes=galacticBasis(full.frame);
  const sample=(value:number,vivid:boolean)=>{
    const texture={...map,data:new Uint8Array(32).fill(value)};
    return sampleGalaxy(texture,axes,axes.center,vivid);
  };
  expect(sample(180,false)).toBeCloseTo(165);
  expect(sample(230,false)).toBeCloseTo(165);
  expect(sample(180,true)).toBeLessThan(sample(230,true));
  expect(sample(230,true)).toBeLessThan(165);
  expect(sample(85,true)).toBeCloseTo(sample(85,false));
});
