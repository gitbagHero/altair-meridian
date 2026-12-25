import { it, expect } from "vitest";
import { blocked, obstruction, sightLine, photoRays, photoSize } from "./terrain";
import { camera, direction, perspective } from "./camera";

it("keeps a low continuous horizon across north and a clear eastern valley", () => {
  const profile = Array.from({length: 18000}, (_, i) => obstruction("hills", i / 50));
  expect(Math.min(...profile)).toBeLessThan(.5);
  expect(Math.max(...profile)).toBeLessThanOrEqual(6);
  expect(Math.max(...profile)).toBeGreaterThan(5);
  expect(obstruction("hills", -.02)).toBeCloseTo(profile.at(-1)!);
  expect(obstruction("hills", 360)).toBe(profile[0]);
});
it("uses the same line for projection, click and target obstruction", () => {
  const p = perspective(camera(350, 20, 76), 1235, 800);
  for (const azimuth of [0, 23, 339, 359.999]) {
    for (const offset of [-.02, .02]) {
      const aim = { azimuth, altitude: obstruction("hills", azimuth) + offset };
      const pos = p.project(direction(aim))!;
      expect(blocked("hills", sightLine(p, pos.x, pos.y))).toBe(offset < 0);
      expect(blocked("none", aim)).toBe(false);
    }
  }
  expect(blocked("none", {azimuth: 30, altitude: -.01})).toBe(true);
});

it("bounds the entire residential skyline and leaves streets and narrow gaps open", () => {
  const heights = Array.from({length: 36000}, (_, i) => obstruction("city", i / 100));
  expect(Math.max(...heights)).toBeLessThan(15);
  expect(Math.max(...heights)).toBeGreaterThan(13);
  expect(heights.filter(v => v >= 7).length).toBeGreaterThan(23000);
  for (const az of [60, 150, 240, 330]) {
    expect(obstruction("city", az)).toBeLessThan(1);
    expect(obstruction("city", az + 69.75)).toBeLessThan(3);
    expect(obstruction("city", az + 68.99)).toBeGreaterThan(7);
    expect(obstruction("city", az + 70.51)).toBeGreaterThan(7);
  }
  expect(obstruction("city", 360)).toBe(heights[0]);
  expect(obstruction("city", -1)).toBe(heights.at(-100));
});

it("keeps the Boulder southwest ridge in the visibility mask and the east open",()=>{
  expect(obstruction("boulder",217)).toBeCloseTo(10.1);
  expect(obstruction("boulder",90)).toBeCloseTo(0);
  expect(obstruction("boulder",-90)).toBeCloseTo(3.51);
  expect(blocked("boulder",{azimuth:217,altitude:9})).toBe(true);
  expect(blocked("boulder",{azimuth:217,altitude:11})).toBe(false);
});

it.each([[359,25,76,81,65],[1,0,105,80,60],[130,90,45,41,93],[123,68,88,61,91]])(
  "caches only possible terrain without losing edge rays at azimuth %d",(az,pitch,fov,w,h)=>{
    const p=perspective(camera(az,pitch,fov),w,h);
    const {first,half,offsets}=photoRays(p,w,h,13);
    let error=0;
    for(let j=0;j<h;j++) for(let i=0;i<w;i++){
      const ref=sightLine(p,i+.5,j+.5);
      if(j<first) {
        if(ref.altitude<=13) throw Error("lost terrain");
      } else {
        const k=((j-first)*half+Math.min(i,w-1-i))*2;
        const bearing=az+(i<half?offsets[k]:-offsets[k]);
        error=Math.max(error,Math.abs(offsets[k+1]-ref.altitude),Math.abs((bearing-ref.azimuth+540)%360-180));
      }
    }
    expect(error).toBeLessThan(1e-8);
  });

it("limits only large moving photo rasters and restores full resolution",()=>{
  expect(photoSize(1280,800,false)).toEqual({w:1120,h:700});
  expect(photoSize(1280,800,true)).toEqual({w:640,h:400});
  expect(photoSize(320,568,true)).toEqual(photoSize(320,568,false));
  for (const [width,height] of [[390,844],[1920,1080],[800,1280]]) {
    const {w,h}=photoSize(width,height,true);
    expect(w*h).toBeLessThanOrEqual(256000+w);
    expect(Math.abs(h-w*height/width)).toBeLessThan(1);
  }
});
it("reuses ray storage after tilting up without stale coordinates",()=>{
  const view=(alt:number,fov:number)=>perspective(camera(359,alt,fov),320,200);
  const base=photoRays(view(0,76),320,200,12);
  const fresh=photoRays(view(23,62),320,200,12);
  const next=photoRays(view(23,62),320,200,12,base.offsets);
  expect(next.offsets).toBe(base.offsets);
  expect(next.first).toBeGreaterThan(base.first);
  expect(next.offsets.subarray(0,fresh.offsets.length)).toEqual(fresh.offsets);
});
