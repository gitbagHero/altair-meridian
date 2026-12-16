import { exampleGroups, type Asterism } from "./traditional";

export type Culture = "modern" | "traditional" | "compare";
const switches = {
  constellationLines: "星座连线", constellationNames: "星座名",
  asterismLines: "星官连线", asterismNames: "星官名",
  backgroundStars: "杂星背景", starNames: "恒星名",
};
export type Layers = Record<keyof typeof switches, boolean> & {
  mode: Culture;
  groups: readonly Asterism[];
  members: ReadonlySet<number>;
};

export function createLayers(): Layers {
  return {
    mode: "modern", constellationLines: true, constellationNames: true,
    asterismLines: true, asterismNames: true, backgroundStars: true, starNames: true,
    groups: exampleGroups, members: new Set(exampleGroups.flatMap(group => group.members)),
  };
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

  function sync() {
    mode.value = layers.mode;
    for (const label of document.querySelectorAll<HTMLElement>(".chart-layers [data-system]")) {
      label.hidden = layers.mode !== "compare" && label.dataset.system !== layers.mode;
    }
  }
  mode.addEventListener("change", () => {
    layers.mode = mode.value as Culture;
    sync();
    redraw();
  });
  sync();
  return sync;
}
