import { memberNames } from "./traditional";
import { memberships, starAliases, targets, type Target } from "./targets";

const normalize = (text: string) => text.normalize("NFKC").toLowerCase().replace(/\s+/g, "").replace(/^(hip|ngc|ic|m)?0+(?=\d+$)/, "$1");

function namesFor(target: Target) {
  if (target.kind === "moon") return [target.name, target.body, "月球"];
  if ("body" in target) return [target.name, target.body];
  if ("category" in target) {
    const aliases: Record<string, string[]> = {
      M31: ["仙女星系", "Andromeda", "Andromeda Galaxy"], M42: ["猎户座星云", "Orion Nebula"],
      M45: ["Pleiades", "七姐妹星团"], M1: ["Crab Nebula"], M51: ["Whirlpool Galaxy"],
    };
    return [target.name, target.designation, target.other, ...aliases[target.designation] ?? [],
      ...memberships.get(target.id)?.map(g => g.name) ?? []];
  }
  const names = [`HIP ${target.hip}`, String(target.hip), ...memberNames.get(target.hip) ?? []];
  if (target.info) {
    names.push(target.name, target.info.alias, target.info.english);
    if (target.name === "天狼") names.push("天狼星");
  }
  return names;
}

const index = targets.map(target => ({ target, names: namesFor(target).filter(Boolean).map(normalize) }));

export function rankTargets(text: string, limit = 8) {
  const query = normalize(text);
  if (!query) return { exact: [], matches: [] };
  const exact: Target[] = [], prefix: Target[] = [], partial: Target[] = [];
  for (const { target, names } of index) {
    if (names.includes(query)) exact.push(target);
    else if (names.some(name => name.startsWith(query))) prefix.push(target);
    else if (names.some(name => name.includes(query))) partial.push(target);
  }
  return { exact, matches: [...exact, ...prefix, ...partial].slice(0, limit) };
}

export function searchTargets(text: string, limit = 8) {
  return rankTargets(text, limit).matches;
}

export function resultTitle(target: Target) {
  if ("body" in target) return `${target.name} · ${target.body}`;
  if ("category" in target) return [...new Set([target.name, target.designation, target.category, target.other])].filter(Boolean).join(" · ");
  if (!target.info && !memberNames.has(target.hip)) return `${target.name} · 恒星`;
  return [target.name, ...starAliases(target), memberships.get(target.id)?.[0].region, `HIP ${target.hip}`].filter(Boolean).join(" · ");
}
