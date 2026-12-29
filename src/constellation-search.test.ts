import { groups as asterisms } from "./traditional";
import { starId, targetById } from "./targets";
import { expect, it } from "vitest";
import { groups, searchSky, skyTitle } from "./constellation-search";
import names from "./data/constellation-names.json";
import latin from "./data/constellation-latin.json";
import { chartFigure } from "./chart-figure";
import { createSkyFrame } from "./sky";
import { fitHorizon } from "./planisphere";
import { boundSkyView, figureView } from "./sky-viewport";

it("finds all 88 figures with and without 座, by code and by Latin name",()=>{
  expect(groups).toHaveLength(88);
  expect(new Set(groups.map(g=>g.name)).size).toBe(88);
  for (const code of Object.keys(names) as (keyof typeof names)[]) {
    const name=names[code];
    for (const query of [name+"座",name,code.toLowerCase(),latin[code]]) {
      expect(skyTitle(searchSky(query)[0]),query).toBe(name+"座 · 星座");
    }
  }
});

it("separates aliases and prefixes from deep sky objects, stars and empty searches",()=>{
  for(const [query,name] of [["牡羊","白羊座"],[" 白 羊 座 ","白羊座"],["Ａｒｉｅｓ","白羊座"],
    ["水瓶","宝瓶座"],["射手座","人马座"],["处女座","室女座"],["天平座","天秤座"],
    ["魔羯座","摩羯座"],["Bootes","牧夫座"],["Ursa Major","大熊座"]]) {
    expect(searchSky(query)[0].name).toBe(name);
  }
  for(const [query,id] of [["仙女座","M31"],["Andromeda","M31"],["猎户座","M42"]]) {
    const results=searchSky(query).map(skyTitle);
    expect(results[0]).toContain(" · 星座");
    expect(results[1]).toContain(id);
  }
  expect(searchSky("HIP 9884")[0]).toMatchObject({id:"star:9884"});
  expect(searchSky("牛郎星")[0]).toMatchObject({id:"star:97649"});
  expect(searchSky("M042")[0]).toMatchObject({id:"deep:M42"});
  expect(searchSky("天")).toHaveLength(8);
  expect(searchSky("天").some(result=>"paths" in result)).toBe(true);
  expect(searchSky("  ")).toEqual([]);
});

it("keeps projected line stars within the fitted view in both hemispheres",()=>{
  for(const latitude of [39.9,0,-33.87]) {
    const frame=createSkyFrame(new Date("2026-01-15T13:00Z"),{latitude,longitude:116.4});
    for(const figure of groups) {
      const {points}=chartFigure(figure,frame);
      for(const [w,h] of [[1280,660],[390,630]]) {
        const fit=fitHorizon(latitude,w,h);
        const view=boundSkyView(figureView(points,latitude,w,h),w,h);
        for(const point of points) {
          const x=(fit.center.x-w/2+point.x*fit.scale)*view.zoom+view.offset.x;
          const y=(fit.center.y-h/2+point.y*fit.scale)*view.zoom+view.offset.y;
          expect(Math.abs(x)).toBeLessThan(w/2);
          expect(Math.abs(y)).toBeLessThan(h/2);
        }
      }
    }
  }
});

it("resolves each traditional entry to its actual HIP members or the associated cluster", () => {
  for (const group of asterisms) {
    const results = searchSky(group.name);
    if (group.cluster) {
      expect(results, group.name).toContainEqual(expect.objectContaining({id: "cluster:" + group.cluster}));
    } else {
      const figure = results.find(m => "paths" in m && m.name === group.name);
      expect(figure, group.name).toMatchObject({type: "星官", members: group.members, paths: group.segments});
      expect(group.members.every(hip => targetById.has(starId(hip)))).toBe(true);
    }
  }
});

it("distinguishes asterisms, named stars, abbreviated constellations and seasonal patterns", () => {
  for (const q of ["北斗", "北斗七星", "Big Dipper"]) {
    expect(searchSky(q)[0]).toMatchObject({name:"北斗", type:"星官", members: expect.arrayContaining([54061,67301])});
  }
  expect(searchSky("参宿").map(skyTitle)[0]).toBe("参宿 · 星官");
  expect(searchSky("参宿四")[0]).toMatchObject({id:"star:27989"});
  expect(searchSky("天狼")[0]).toMatchObject({id:"star:32349"});
  expect(searchSky("天狼")[1]).toMatchObject({type:"星官", members:[32349]});
  expect(searchSky("孔雀").map(skyTitle)).toContain("孔雀 · 星官");
  expect(searchSky("积尸（鬼宿）")[0]).toMatchObject({id:"cluster:M44"});
  expect(searchSky("夏季大三角")[0]).toMatchObject({members:[91262,102098,97649],type:"星群"});
  expect(searchSky("Winter Triangle")[0]).toMatchObject({name:"冬季大三角"});
  expect(searchSky("冬季大六边形")[0]).toMatchObject({name:"冬季六边形"});
});
