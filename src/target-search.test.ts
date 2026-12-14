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
