import { byGroupName, examples, groups, memberNames, regions, type Asterism } from "./traditional";
import { clusterId, starId, targetById } from "./targets";
import { horizontalPosition, type SkyFrame } from "./sky";

export const divisions = ["三垣", "东方青龙", "北方玄武", "西方白虎", "南方朱雀", "南天"].map((name, index) => ({
  name, regions: index === 0 ? regions.slice(0, 3) : regions.slice(3 + 7 * (index - 1), 3 + 7 * index),
}));

export function atlasMembers(group: Asterism, frame: SkyFrame) {
  const ids = group.cluster ? [clusterId(group.cluster)] : group.members.map(starId);
  return ids.map(id => {
    const target = targetById.get(id)!;
    if ("body" in target) throw new Error(id);
    const { altitude } = horizontalPosition(frame.fromJ2000(target), frame);
    const names = target.kind === "star" ? memberNames.get(target.hip)! : [target.name, target.designation];
    return { id, names, altitude };
  });
}

export function bindAtlas(dialog: HTMLDialogElement, apply: (region: string, focus?: Asterism, id?: string) => void) {
  const region = dialog.querySelector<HTMLSelectElement>("#region")!;
  const query = dialog.querySelector<HTMLInputElement>("#atlas-query")!;
  const list = dialog.querySelector<HTMLElement>("#atlas-list")!;
  const detail = dialog.querySelector<HTMLElement>("#atlas-detail")!;
  const members = dialog.querySelector<HTMLElement>("#atlas-members")!;
  let selected: Asterism;
  let snapshot: Map<Asterism, ReturnType<typeof atlasMembers>>;
  for (const division of divisions) {
    const section = document.createElement("optgroup");
    section.label = division.name;
    for (const name of division.regions) section.append(new Option(name, name));
    region.append(section);
  }

  function button(label: string, action: () => void) {
    const control = document.createElement("button");
    control.textContent = label;
    control.addEventListener("click", action);
    return control;
  }
  function choose(group: Asterism) {
    selected = group;
    for (const item of list.querySelectorAll("button")) {
      item.setAttribute("aria-pressed", String(item.value === selected.name));
    }
    const entries = snapshot.get(group)!;
    const above = entries.filter(entry => entry.altitude >= 0).length;
    const missing = group.missing ? " · 缺少坐标，连线在此断开" : "";
    const state = !above ? "全部在地平线下" : above < entries.length ? "部分可见" : "全部在地平线上方";
    detail.hidden = false;
    dialog.querySelector("#atlas-name")!.textContent = group.name + " · " + (group.region === group.name ? "二十八宿" : group.region);
    dialog.querySelector("#atlas-status")!.textContent = state + " " + above + "/" + entries.length + missing;
    members.replaceChildren(...entries.map(({ id, names, altitude }) => {
      const item = button(names.join(" · "), () => apply(group.region, group, id));
      const height = document.createElement("span");
      height.textContent = altitude.toFixed(1) + "°";
      item.append(height);
      item.classList.toggle("below", altitude < 0);
      return item;
    }));
    detail.scrollTop = 0;
  }

  function populate(preferred?: Asterism) {
    const text = query.value.trim().normalize("NFKC").toLowerCase();
    const matching = groups.filter(g => (!region.value || region.value === g.region) &&
      (!text || g.name.includes(text) || snapshot.get(g)!.some(m => m.names.some(name => name.toLowerCase().includes(text)))));
    if (!matching.length) {
      detail.hidden = true;
      list.textContent = "没有匹配的星官";
      return;
    }
    list.replaceChildren(...matching.map(group => {
      const item = button(group.name, () => choose(group));
      item.value = group.name;
      const label = document.createElement("span");
      label.textContent = group.region;
      item.append(label);
      return item;
    }));
    choose(preferred && matching.includes(preferred) ? preferred : matching.find(g => g.name === text) ?? matching[0]);
    list.querySelector('[aria-pressed="true"]')!.scrollIntoView({ block: "center" });
  }

  for (const example of examples) {
    const name = example.names[0];
    const item = button(name, () => {
      query.value = region.value = "";
      populate(byGroupName.get(name));
    });
    item.title = example.title;
    dialog.querySelector("#atlas-examples")!.append(item);
  }
  region.addEventListener("change", () => populate());
  query.addEventListener("input", () => populate());
  dialog.querySelector("#highlight")!.addEventListener("click", () => {
    const entries = snapshot.get(selected)!;
    apply(selected.region, selected, (entries.find(item => item.altitude >= 0) ?? entries[0]).id);
  });
  dialog.querySelector("#isolate")!.addEventListener("click", () => apply(selected.region));
  return (frame: SkyFrame, site: string, filter?: string, focus?: Asterism) => {
    snapshot = new Map(groups.map(group => [group, atlasMembers(group, frame)]));
    query.value = "";
    region.value = filter ?? "";
    dialog.querySelector("#atlas-date")!.textContent = site + " · " + groups.length + " 个星官";
    dialog.showModal();
    populate(focus ?? byGroupName.get("北斗"));
  };
}
