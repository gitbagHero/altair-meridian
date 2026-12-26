import { expect, it } from "vitest";
import { art, extra } from "./artwork.json";
import { figureArt, artworkFade, artworkMatrix, artworkPlanes } from "./artwork";
import { camera, direction, perspective } from "./camera";
import { beijing, observe } from "./observer";
import { skyModel } from "./sky-model";
import { searchCities } from "../cities";
import { horizontalPosition } from "../sky";

it("keeps the 85 original pictures separate from the sky catalog",()=>{
  expect(art.length).toBe(85);
  expect(new Set(art.map(i=>i.file)).size).toBe(85);
  expect(extra.map(e=>e.hip)).toEqual([17999,91589]);
  const files = import.meta.glob("./illustrations/*.png");
  for (const image of art) expect(files["./"+image.file]).toBeDefined();
});
it.each([beijing, searchCities("Sydney")[0]])("matches star projections across the whole sky for $name",site=>{
  const model = skyModel(observe(site,"2026-01-15","21:00")!);
  const known = new Map(model.lights.map(l=>[l.target.id,l.vector]));
  for (const star of extra) known.set("star:"+star.hip,direction(horizontalPosition(model.frame.fromJ2000(star),model.frame)));
  const planes = artworkPlanes(model);
  let projected=0;
  for (const plane of planes) {
    for (const {pos:[x,y],hip} of plane.image.anchors) {
      const star=known.get("star:"+hip)!;
      const actual=plane.origin.map((n,i)=>n+plane.u[i]*x+plane.v[i]*y);
      actual.forEach((n,i)=>expect(n).toBeCloseTo(star[i],8));
      if (star[2]<=0) continue;
      const p = perspective(camera(Math.atan2(star[0],star[1])*180/Math.PI,Math.asin(star[2])*180/Math.PI,20),880,720);
      const m = artworkMatrix(p,plane)!;
      const coord=(i:number)=>x*m[i]+y*m[i+4]+m[i+12];
      expect(coord(0)/coord(3)).toBeCloseTo(440,6);
      expect(coord(1)/coord(3)).toBeCloseTo(360,6);
      projected++;
    }
  }
  expect(projected).toBeGreaterThan(80);
});
it("culls a figure behind the observer",()=>{
  const planes=artworkPlanes(skyModel(observe(beijing,"2026-01-15","21:00")!));
  const orion=planes.find(plane=>plane.image.file.endsWith("/orion.png"))!;
  expect(artworkMatrix(perspective(camera(150,45,50),1024,720),orion)).toBeDefined();
  expect(artworkMatrix(perspective(camera(330,0,30),1024,720),orion)).toBeUndefined();
});

it("fades only the illustration between wide and close views",()=>{
  expect([3,5,12.5,20,76].map(artworkFade)).toEqual([0,0,.5,1,1]);
  expect(artworkFade(5.2)).toBeLessThan(.001);
  expect(artworkFade(15)).toBeGreaterThan(artworkFade(10));
});

it("maps pictures by their shared anchors including the shared ship",()=>{
  const owners=(file:string)=>figureArt(art.find(a=>a.file.endsWith("/"+file+".png"))!.anchors.map(a=>a.hip));
  expect(owners("orion")).toEqual(["猎户座"]);
  expect(owners("canes-venatici")).toEqual(["猎犬座"]);
  expect(owners("ophiuchus")).toEqual(["蛇夫座","巨蛇座"]);
  expect(owners("argonavis")).toEqual(["船底座","船尾座","船帆座"]);
  expect(new Set(art.flatMap(a=>figureArt(a.anchors.map(x=>x.hip)))).size).toBe(88);
});
