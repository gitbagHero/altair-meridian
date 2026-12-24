import { it,expect } from "vitest";
import { photoProfile } from "./local-scene";
it("rotates the panorama seam to the marked north and measures elevations from the adjusted level",()=>{
  const profile = photoProfile(new Float32Array([.2,.4,.5,.7]),90,.55);
  expect(Array.from(profile).map(Math.round)).toEqual([27,9,0,63]);
});
