import names from "./data/constellation-names.json";
import latin from "./data/constellation-latin.json";
import sky from "./data/sky.json";
import { rankTargets, resultTitle } from "./target-search";
import { clusterId, memberships, targetById, type Target } from "./targets";
import { groups as asterisms } from "./traditional";

// A figure is a set of catalogue stars, never a synthetic point target.
export interface Figure {
  name: string;
  type: "星座" | "星官" | "星群";
  paths: number[][];
  members: number[];
  description: string;
}

type Match = Target | Figure;
type ConstellationCode = keyof typeof names;

const aliases: Partial<Record<ConstellationCode, string[]>> = {
  Ari: ["牡羊"], Cap: ["魔羯", "山羊", "Capricorn"],
  Lib: ["天平"], Sgr: ["射手"], Vir: ["处女", "處女"], Sco: ["Scorpio"],
  Cha: ["变色龙"], Leo: ["獅子"], Gem: ["雙子"], Psc: ["雙魚"], Aqr: ["水瓶","寶瓶"],
};
const normalize = (text:string) => text.normalize("NFKD").toLowerCase().replace(/[\s\u0300-\u036f]+/g,"");
const codes = new Map((Object.keys(names) as ConstellationCode[]).map(code => [names[code] + "座", code]));
// Keep the permanent constellation layers independent of temporary search overlays.
export const groups: Figure[] = sky.constellations.map(({ name, paths }) => {
  const code = codes.get(name)!;
  return { name, type: "星座", paths, members: [...new Set(paths.flat())], description: latin[code] + " · " + code };
});

const index: { match: Match; keys: string[] }[] = [];
function register(match: Match, keys: string[]) {
  index.push({ match, keys: keys.map(normalize) });
}
for (const group of groups) {
  const code = codes.get(group.name)!;
  register(group, [names[code], code, latin[code], ...aliases[code] ?? []]);
}

function pattern(name: string, members: number[], description: string, aliases: string[]) {
  const paths = members.map((hip, i) => [hip, members[(i + 1) % members.length]]);
  register({ name, type: "星群", paths, members, description }, [name, ...aliases]);
}
pattern("夏季大三角", [91262,102098,97649], "织女一 · 天津四 · 河鼓二", ["夏季三角","夏三角","Summer Triangle"]);
pattern("冬季大三角", [27989,37279,32349], "参宿四 · 南河三 · 天狼", ["冬季三角","冬三角","Winter Triangle"]);
pattern("冬季六边形", [24436,21421,24608,37826,37279,32349], "冬季大六边形", ["冬季大六边形","冬季大椭圆","Winter Hexagon","Winter Circle"]);

for (const group of asterisms) {
  const keys = [group.name, group.name.split("(")[0]];
  if (group.name === "北斗") keys.push("北斗七星", "Big Dipper");
  // The three cluster entries already have positions, names and a details card.
  if (group.cluster) {
    register(targetById.get(clusterId(group.cluster))!, keys);
  } else {
    register({
      name: group.name, type: "星官", paths: group.segments, members: group.members,
      description: group.region + (group.missing?.length ? " · 部分成员缺录" : ""),
    }, keys);
  }
}

// Only canonical catalogue names are valid for a cross-page selection.
const figures = new Map(index.flatMap(({match}) => "paths" in match ? [[match.name, match] as const] : []));
export function figureByName(name: string) {
  return figures.get(name);
}

export function searchSky(text: string): Match[] {
  const query = normalize(text);
  if (!query) return [];
  const { exact: preferred, matches: targets } = rankTargets(text);
  const term = query.replace(/星?座$/, "");
  const exact: Match[] = [], prefixes: Match[] = [];
  for (const {match, keys} of index) {
    const modern = "paths" in match && match.type === "星座";
    if (keys.includes(modern ? term : query)) exact.push(match);
    else if (keys.some(key => key.startsWith(query))) prefixes.push(match);
  }
  // Keep existing exact star choices (天狼) ahead of a homonymous asterism,
  // but put the complete figure (参宿) before its individual stars.
  const first = exact.filter(match => "paths" in match && match.type === "星座");
  const pinned = new Set([...first, ...preferred, ...exact]);
  const ranked = [...new Set([...pinned, ...targets])];
  const extra = prefixes.filter(match => !ranked.includes(match));
  const cut = Math.max(pinned.size, 8 - Math.min(2, extra.length));
  return [...ranked.slice(0, cut), ...extra, ...ranked.slice(cut)].slice(0, 8);
}

export function skyTitle(match: Match) {
  if ("paths" in match) return match.name + " · " + match.type;
  const group = memberships.get(match.id)?.find(item => item.cluster);
  return group ? group.name + " · 星官 · " + resultTitle(match) : resultTitle(match);
}
