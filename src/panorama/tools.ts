// Collapse the controls, never the state they operate on.
export function bindTools(redraw: () => void) {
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
  const main=document.querySelector("main")!;
  const enter=document.getElementById("immerse")!;
  const leave=document.getElementById("leave-immersive")!;
  function immersive(on:boolean) {
    main.classList.toggle("immersive",on);
    (on ? document.getElementById("sky")! : compact.matches ? tools.button : enter).focus({preventScroll:true});
    redraw();
  }
  enter.onclick=()=>immersive(true);
  leave.onclick=()=>immersive(false);
  document.addEventListener("keydown",event=>{
    if (event.key!=="Escape" || !main.classList.contains("immersive")) return;
    event.stopPropagation();
    immersive(false);
  },true);
  tools.panel.addEventListener("click",event=>{
    if (!compact.matches || !(event.target as Element).closest("button")) return;
    tools.set(false);
    if (!main.classList.contains("immersive") && !document.querySelector("dialog[open]")) tools.button.focus();
  });
  for(const id of ["kit-dialog","overnight"]) document.getElementById(id)!.addEventListener("close",()=>{
    if (compact.matches) tools.button.focus();
  });
}

export function bindPanels() {
  const get=(id:string)=>document.getElementById(id)!;
  const more=get("more-info");
  const expand=(value:boolean)=>{
    more.setAttribute("aria-expanded",String(value));
    more.textContent=value?"收起":"详情";
    get("details").scrollTop=0;
  };
  more.onclick=()=>expand(more.getAttribute("aria-expanded")!=="true");
  for (const id of ["center","track"]) get(id).addEventListener("click",()=>{
    if (more.offsetWidth && more.getAttribute("aria-expanded")==="true") expand(false);
  });
  new MutationObserver(()=>expand(false)).observe(get("target-name"),{childList:true});
  get("close-conditions").addEventListener("click",()=>get("quality").focus());
  get("exit-lessons").addEventListener("click",()=>{
    const opener=get("tools-toggle").offsetWidth ? "tools-toggle" : "learn";
    get(opener).focus();
  });
  document.addEventListener("keydown",event=>{
    if (event.key!=="Escape" || event.isComposing || document.querySelector("dialog[open],#environment[open],.picker ul:not([hidden])")) return;
    if(!get("lessons").hidden) {
      get("exit-lessons").click();
      event.stopPropagation();
    } else if (more.offsetWidth && more.getAttribute("aria-expanded")==="true" && get("conditions").hidden) {
      expand(false);
      more.focus();
      event.stopPropagation();
    }
  });
}
