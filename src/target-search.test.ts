import { expect, it } from "vitest";
import { searchTargets, resultTitle } from "./target-search";

it.each(["牛郎星", "河鼓二", "Altair", " HIP 97649 ", "97649"])("finds Altair for %s", query => {
  expect(searchTargets(query)[0].name).toBe("河鼓二");
});

it("ranks exact matches and disambiguates duplicates", () => {
  expect(searchTargets("木星")[0].kind).toBe("planet");
  expect(searchTargets("jupiter")[0].name).toBe("木星");
  expect(searchTargets("ｍ ４５")[0].name).toBe("昴星团");
  expect(searchTargets("ngc5139")[0].kind).toBe("cluster");
  expect(new Set(searchTargets("Alnair").map(resultTitle)).size).toBe(2);
  expect(searchTargets("HIP").length).toBe(8);
  expect(searchTargets("  ")).toEqual([]);
  expect(searchTargets("不存在")).toEqual([]);
});

it("finds aliases and supplementary members by name and HIP", () => {
  expect(searchTargets("天枢")[0].name).toBe("北斗一");
  expect(searchTargets("牛郎")[0].id).toBe("star:97649");
  const star = searchTargets("昴宿三")[0];
  expect(star).toBe(searchTargets("HIP 17579")[0]);
  expect(resultTitle(star)).toContain("昴宿三 · 昴宿 · HIP 17579");
  expect(searchTargets("积尸（鬼宿）")[0].id).toBe("cluster:M44");
  expect(searchTargets("NGC6231")[0].name).toBe("神宫");
});
