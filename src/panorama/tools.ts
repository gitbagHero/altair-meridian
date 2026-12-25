// Collapse the controls, never the state they operate on.
export function bindTools() {
  const compact = matchMedia("(max-width:800px), (max-height:610px)");
  const menus = ["tools-toggle","layers-toggle"].map(id=>{
    const button=document.getElementById(id)!;
    const panel=document.getElementById(button.getAttribute("aria-controls")!)!;
    const open=()=>button.getAttribute("aria-expanded")==="true";
    const set=(on:boolean)=>button.setAttribute("aria-expanded",String(on));
    const contains=(node:Node)=>panel.contains(node)||button.contains(node);
    button.onclick=()=>{
      for (const menu of menus) if (menu.button!==button) menu.set(false);
      set(!open());
    };
    document.addEventListener("keydown",e=>{
      if (e.key==="Escape" && open()) {
        e.stopPropagation();
        set(false);
        button.focus();
      }
    },true);
    for (const type of ["pointerdown","focusin"]) document.addEventListener(type,e=>{
      if (open() && e.target instanceof Node && !contains(e.target)) set(false);
    });
    compact.addEventListener("change",()=>{
      set(false);
      if (compact.matches && panel.contains(document.activeElement)) button.focus();
    });
    return {button,panel,set};
  });
  const tools=menus[0];
  tools.panel.addEventListener("click",event=>{
    if (!compact.matches || !(event.target as Element).closest("button")) return;
    tools.set(false);
    if (!document.querySelector("dialog[open]")) tools.button.focus();
  });
  for(const id of ["kit-dialog","overnight"]) document.getElementById(id)!.addEventListener("close",()=>{
    if (compact.matches) tools.button.focus();
  });
}
