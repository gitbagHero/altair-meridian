import cities from "./data/cities.json";

const regions = new Intl.DisplayNames("zh-CN", { type: "region" });
const normalize = (value: string) => value.normalize("NFKD").replace(/\p{Mark}/gu, "").trim().toLowerCase();

export type City = (typeof cities)[number];

const index = cities.map(city => ({
  city,
  names: [city.name, city.english, ...city.aliases].map(normalize),
}));

export function searchCities(text: string, limit = 8): City[] {
  const query = normalize(text);
  if (!query) return [];
  return index
    .map(entry => ({
      city: entry.city,
      rank: entry.names.includes(query) ? 0
        : entry.names.some(name => name.startsWith(query)) ? 1
          : entry.names.some(name => name.includes(query)) ? 2 : 3,
    }))
    .filter(entry => entry.rank < 3)
    .sort((a, b) => a.rank - b.rank || b.city.population - a.city.population)
    .slice(0, limit)
    .map(entry => entry.city);
}

export function describeCity(city: City) {
  return [...new Set([city.name, city.english, city.admin, regions.of(city.country)].filter(Boolean))].join(" · ");
}
