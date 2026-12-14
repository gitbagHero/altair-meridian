export function bindPicker<T>(
  input: HTMLInputElement, list: HTMLElement, search: (query: string) => T[],
  title: (item: T) => string, choose: (item: T) => void, empty: string,
) {
  let matches: T[] = [];
  let active = -1;
  const root = input.parentElement!;
  function close() {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    active = -1;
  }
  function highlight(index: number) {
    active = index;
    for (const item of list.children) item.setAttribute("aria-selected", String(item === list.children[index]));
    const current = list.children[index];
    input.setAttribute("aria-activedescendant", current.id);
    current.scrollIntoView({ block: "nearest" });
  }
  function select(item: T) {
    close();
    choose(item);
  }
  input.addEventListener("input", () => {
    close();
    if (!input.value.trim()) return;
    matches = search(input.value);
    list.replaceChildren(...matches.map((item, i) => {
      const row = document.createElement("li");
      row.id = `${list.id}-${i}`;
      row.setAttribute("role", "option");
      row.textContent = title(item);
      row.addEventListener("click", () => select(item));
      return row;
    }));
    if (!matches.length) {
      const message = document.createElement("li");
      message.setAttribute("role", "status");
      message.textContent = empty;
      list.append(message);
    }
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    if (matches.length) highlight(0);
  });
  input.addEventListener("keydown", event => {
    if (list.hidden || event.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      select(matches[active]);
    } else if (matches.length && ["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      highlight((active + (event.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length);
    }
  });
  list.addEventListener("mousedown", event => event.preventDefault());
  input.addEventListener("blur", close);
  document.addEventListener("pointerdown", event => {
    if (event.target instanceof Node && !root.contains(event.target)) close();
  });
  return close;
}
