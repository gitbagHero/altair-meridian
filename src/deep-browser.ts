import { categories, deepModes, deepSky, symbols, type DeepMode } from "./clusters";
import { horizontalPosition, type SkyFrame } from "./sky";
import { searchTargets } from "./target-search";
import type { Layers } from "./sky-layers";

export function bindDeepBrowser(dialog: HTMLDialogElement, layers: Layers, redraw: () => void, choose: (id: string) => void) {
  const query = dialog.querySelector<HTMLInputElement>("#deep-query")!;
  const filter = dialog.querySelector<HTMLSelectElement>("#deep-filter")!;
  const mode = dialog.querySelector<HTMLSelectElement>("#deep-mode")!;
  const above = dialog.querySelector<HTMLInputElement>("#deep-above")!;
  const list = dialog.querySelector("#deep-list")!;
  const count = dialog.querySelector("#deep-count")!;
  for (const name of deepModes) mode.append(new Option(name, name));
  for (const name of categories) filter.append(new Option(symbols[name] + " " + name, name));
  let entries: { item: typeof deepSky[number]; altitude: number }[] = [];
  function update() {
    const matches = query.value.trim() ? new Set(searchTargets(query.value, Infinity).map(item => item.id)) : null;
    const rows = entries.filter(({ item, altitude }) =>
      (!matches || matches.has(item.id)) && (!filter.value || item.category === filter.value) && (!above.checked || altitude >= 0));
    count.textContent = rows.length ? `匹配 ${rows.length} 项 · 点选查看详情` : "没有匹配的天体，请调整筛选条件。";
    list.replaceChildren(...rows.map(({ item, altitude }) => {
      const button = document.createElement("button");
      button.value = item.designation;
      const name = item.designation === item.name ? item.other : item.name;
      for (const value of [item.designation, name, symbols[item.category] + " " + item.category,
        item.magnitude === undefined ? "—" : item.magnitude.toFixed(2) + " 等", altitude.toFixed(1) + "°"]) {
        const field = document.createElement("span");
        field.textContent = value;
        button.append(field);
      }
      button.classList.toggle("below", altitude < 0);
      button.addEventListener("click", () => {
        dialog.close();
        choose(item.id);
      });
      return button;
    }));
    list.scrollTop = 0;
  }
  for (const control of [query, filter, above]) control.addEventListener("input", update);
  mode.addEventListener("change", () => {
    layers.deep = mode.value as DeepMode;
    redraw();
  });
  return (frame: SkyFrame, site: string) => {
    entries = deepSky.map(item => ({ item, altitude: horizontalPosition(frame.fromJ2000(item), frame).altitude }));
    dialog.querySelector("#deep-date")!.textContent = site + " · 末列为地平高度";
    mode.value = layers.deep;
    query.value = "";
    update();
    dialog.showModal();
  };
}
