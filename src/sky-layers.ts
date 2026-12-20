import type { DeepMode } from "./clusters";
import { groups, type Asterism } from "./traditional";

export type Culture = "modern" | "traditional" | "compare";
const switches = {
  constellationLines: "星座连线", constellationNames: "星座名",
  asterismLines: "星官连线", asterismNames: "星官名",
  backgroundStars: "杂星背景", starNames: "恒星名",
};
export type Layers = Record<keyof typeof switches, boolean> & {
  mode: Culture;
  deep: DeepMode;
  galaxy: boolean;
  color: boolean;
  faint: boolean;
  region?: string;
  focus?: Asterism;
  groups: readonly Asterism[];
  members: ReadonlySet<number>;
};

export function createLayers(): Layers {
  return {
    galaxy: false, color: false, faint: true,
    mode: "modern", deep: "自动", constellationLines: true, constellationNames: true,
    asterismLines: true, asterismNames: true, backgroundStars: true, starNames: true,
    groups, members: new Set(groups.flatMap(group => group.members)),
  };
}

export function showRegion(layers: Layers, region?: string, focus?: Asterism) {
  layers.region = region;
  layers.focus = focus;
  layers.groups = region ? groups.filter(group => group.region === region) : groups;
  layers.members = new Set(layers.groups.flatMap(group => group.members));
}

export function bindLayers(layers: Layers, redraw: () => void) {
  const mode = document.querySelector<HTMLSelectElement>("#culture")!;
  const panels = document.querySelectorAll<HTMLElement>(".chart-layers");
  for (const panel of panels) {
    for (const key of Object.keys(switches) as (keyof typeof switches)[]) {
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = key;
      input.checked = layers[key];
      const label = document.createElement("label");
      label.append(input, switches[key]);
      if (key.startsWith("constellation")) label.dataset.system = "modern";
      if (key.startsWith("asterism")) label.dataset.system = "traditional";
      panel.append(label);
      input.addEventListener("change", () => {
        layers[key] = input.checked;
        for (const other of panels) other.querySelector<HTMLInputElement>(`[name="${key}"]`)!.checked = input.checked;
        redraw();
      });
    }
  }

  for (const key of ["galaxy", "color", "faint"] as const) {
    const control = document.querySelector<HTMLInputElement>("#effect-" + key)!;
    control.addEventListener("change", () => {
      layers[key] = control.checked;
      redraw();
    });
  }
  function sync() {
    for (const key of ["galaxy", "color", "faint"] as const) {
      document.querySelector<HTMLInputElement>("#effect-" + key)!.checked = layers[key];
    }
    for (const key of Object.keys(switches) as (keyof typeof switches)[]) {
      for (const panel of panels) panel.querySelector<HTMLInputElement>(`[name="${key}"]`)!.checked = layers[key];
    }
    mode.value = layers.mode;
    const clear = document.querySelector<HTMLButtonElement>("#clear-region")!;
    clear.setAttribute("aria-label", "清除星区筛选和高亮，恢复全部星官");
    clear.hidden = layers.mode === "modern" || !layers.region;
    clear.textContent = (layers.focus?.name ?? layers.region ?? "") + " ×";
    for (const label of document.querySelectorAll<HTMLElement>(".chart-layers [data-system]")) {
      label.hidden = layers.mode !== "compare" && label.dataset.system !== layers.mode;
    }
  }
  document.querySelector("#clear-region")!.addEventListener("click", () => {
    showRegion(layers);
    sync();
    redraw();
  });
  mode.addEventListener("change", () => {
    layers.mode = mode.value as Culture;
    sync();
    redraw();
  });
  sync();
  return sync;
}
