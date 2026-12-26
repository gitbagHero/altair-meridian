import { expect, it } from "vitest";
import { searchCities } from "../cities";
import { perspective } from "./camera";
import { groups, members } from "./constellations";
import { figureFrame, searchSky, skyTitle } from "./figure-search";
import { beijing, observe } from "./observer";
import { skyModel } from "./sky-model";

const winter=skyModel(observe(beijing,"2026-01-15","21:00")!);
const figure=(name:string)=>groups.find(g=>g.name===name)!;

it("ranks all 88 figures and keeps individual objects distinct",()=>{
  for (const group of groups) expect(searchSky(group.name)[0]).toBe(group);
  expect(searchSky(" 猎户 座 ").map(skyTitle)).toEqual(["猎户座 · 星座",expect.stringContaining("M42")]);
  expect(searchSky("大犬")[0]).toBe(figure("大犬座"));
  expect(searchSky("M042")[0].name).toContain("星云");
  expect(searchSky("牛郎星")[0].name).toBe("河鼓二");
  expect(searchSky("   ")).toEqual([]);
});

it("fits line endpoints on desktop and portrait views across hemispheres",()=>{
  const south=skyModel(observe(searchCities("Sydney")[0],"2026-04-15","21:00")!);
  for(const [model,name] of [[winter,"猎户座"],[winter,"小熊座"],[south,"南十字座"]] as const) {
    const group=figure(name);
    for(const [w,h] of [[390,844],[1280,720]]) {
      const {view}=figureFrame(group,model,"none",w,h);
      const p=perspective(view!,w,h);
      for (const hip of group.members) {
        const star=members(model).get(hip)!;
        const pos=p.project(star.vector)!;
        expect(Math.abs(pos.x/w-.5)).toBeLessThan(.49);
        expect(Math.abs(pos.y/h-.5)).toBeLessThan(.49);
      }
    }
  }
});

it("does not aim underground or equate altitude with naked-eye visibility",()=>{
  const result=figureFrame(figure("南十字座"),winter,"none",800,600);
  expect(result.view).toBeUndefined();
  expect(result.message).toContain("地平线以下");
  const early=skyModel(observe(beijing,"2026-01-15","18:50")!);
  expect(figureFrame(figure("大犬座"),early,"none",800,600).message).toContain("部分");
  expect(figureFrame(figure("大犬座"),early,"city",800,600).message).toContain("遮挡");
});

it("leaves room for the compact card without wasting the lower half on short phones",()=>{
  const orion=figure("猎户座");
  const {view}=figureFrame(orion,winter,"hills",320,568);
  const p=perspective(view!,320,568);
  const points=orion.members.map(hip=>p.project(members(winter).get(hip)!.vector)!);
  const heights=points.map(pt=>pt.y);
  expect(Math.min(...heights)).toBeGreaterThan(205);
  expect(Math.max(...heights)).toBeLessThan(430);
  expect(Math.max(...heights)-Math.min(...heights)).toBeGreaterThan(140);
});
