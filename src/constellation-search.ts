import names from "./data/constellation-names.json";
import latin from "./data/constellation-latin.json";
import sky from "./data/sky.json";
import { resultTitle, searchTargets } from "./target-search";
import type { Target } from "./targets";

// A figure is a set of catalogue stars, never a synthetic point target.
export const groups = sky.constellations.map(({name,paths}) =>
  ({name, paths, members:[...new Set(paths.flat())]}));
export type Figure = typeof groups[number];
type Match = Target | Figure;
type ConstellationCode = keyof typeof names;

const aliases: Partial<Record<ConstellationCode, string[]>> = {
  Ari: ["牡羊"], Cap: ["魔羯", "山羊", "Capricorn"],
  Lib: ["天平"], Sgr: ["射手"], Vir: ["处女", "處女"], Sco: ["Scorpio"],
  Cha: ["变色龙"], Leo: ["獅子"], Gem: ["雙子"], Psc: ["雙魚"], Aqr: ["水瓶","寶瓶"],
};
const normalize = (text:string) => text.normalize("NFKD").toLowerCase().replace(/[\s\u0300-\u036f]+/g,"");
const byName = new Map(groups.map(group=>[group.name,group]));
const index = (Object.keys(names) as ConstellationCode[]).map(code=>{
  const name = names[code];
  const group = byName.get(name+"座")!;
  const keys = [name,code,latin[code],...aliases[code] ?? []].map(normalize);
  return {group,code,keys};
});

export function figureTitle(figure:Figure) {
  const {code} = index.find(entry=>entry.group===figure)!;
  return latin[code]+" · "+code;
}

export function searchSky(text:string): Match[] {
  const query = normalize(text);
  if (!query) return [];
  const targets = searchTargets(text);
  const term = query.replace(/星?座$/,"");
  if (!term) return targets;
  const exact = index.find(({keys})=>keys.includes(term));
  if (exact) return [exact.group,...targets.slice(0,7)];
  // Leave room for constellation prefixes even when many stars share a syllable.
  const figures = index.filter(({keys})=>keys.some(key=>key.startsWith(query))).map(({group})=>group);
  const first = Math.min(targets.length, 8-Math.min(2,figures.length));
  return [...targets.slice(0,first),...figures,...targets.slice(first)].slice(0,8);
}

export function skyTitle(match:Match) {
  return "paths" in match ? match.name+" · 星座" : resultTitle(match);
}
