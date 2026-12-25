import { radians, type Aim, type Projection } from "./camera";
import { blocked, obstruction, sightLine, type Landscape } from "./terrain";
import type { Model, Light } from "./sky-model";
import type { SkyLight } from "./daylight";
import { transmission } from "./visibility";

// Azimuthal equidistant projection, as seen looking up with north at the top.
const center = 125, radius = 103;
export function discPoint(aim: Aim) {
  const r = radius * (90 - aim.altitude) / 90;
  return { x: center - r * Math.sin(aim.azimuth * radians), y: center - r * Math.cos(aim.azimuth * radians) };
}

export function footprint(p: Projection, steps = 64) {
  // In a roll-free camera, the geometric horizon cuts a horizontal chord.
  const bottom = Math.min(p.height, p.height/2 + p.focal * Math.tan(p.view.altitude * radians));
  const corners = [[0,0],[p.width,0],[p.width,bottom],[0,bottom]];
  return corners.flatMap(([x,y],i) => {
    const [endX,endY] = corners[(i+1)%4];
    return Array.from({length:steps},(_,j) =>
      sightLine(p, x + (endX-x)*j/steps, y + (endY-y)*j/steps));
  });
}

const silhouettes = new Map<string | Float32Array, Path2D>();
function outline(scene: Landscape) {
  const key = typeof scene === "object" ? scene.angles : scene;
  let path = silhouettes.get(key);
  if (!path) {
    path = new Path2D();
    for (let i = 0; i < 3600; i++) {
      const pt = discPoint({azimuth:i/10,altitude:obstruction(scene,i/10)});
      path.lineTo(pt.x,pt.y);
    }
    path.closePath();
    silhouettes.clear();
    silhouettes.set(key,path);
  }
  return path;
}

export function mapStars(model: Model, sky: SkyLight, scene: Landscape) {
  return [model.sun,model.moon,...model.points].filter(light =>
    light.magnitude <= 4.5 && !blocked(scene,light) && transmission(sky,light) >= .5);
}

export function discAim(x:number,y:number,previousAzimuth=0): Aim {
  const r = Math.hypot(x-center,y-center);
  return {
    azimuth:r < .001 ? previousAzimuth : (Math.atan2(center-x,center-y)/radians+360)%360,
    altitude: Math.max(0,90 * (1-r/radius)),
  };
}

export function discMap(schedule: () => void, turn:(aim:Aim)=>void, choose:(star:Light)=>void) {
  const map = document.querySelector<HTMLCanvasElement>("#mini")!;
  const toggle = document.querySelector<HTMLButtonElement>("#mini-toggle")!;
  const ctx = map.getContext("2d")!;
  toggle.onclick = () => {
    map.hidden = !map.hidden;
    toggle.setAttribute("aria-expanded", String(!map.hidden));
    toggle.textContent = map.hidden ? "展开小星盘" : "收起小星盘";
    schedule(); // Compass labels depend on the footprint even when collapsed.
  };
  function circle(x:number, y:number, r:number, color:string, fill=false) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,2*Math.PI);
    if (fill) { ctx.fillStyle = color; ctx.fill(); }
    else { ctx.strokeStyle = color; ctx.stroke(); }
  }
  let stars: Light[] = [], previous: SkyLight | undefined, ground: Landscape | undefined;
  let bearing: Aim = {azimuth:0,altitude:90};
  let drag: {id:number; start:{x:number;y:number}; moved:boolean} | undefined;
  function xy(e:PointerEvent) {
    const box = map.getBoundingClientRect();
    return { x:250*(e.clientX-box.left)/box.width, y:250*(e.clientY-box.top)/box.height };
  }
  map.onpointerdown = e => {
    if (!e.isPrimary || e.button!==0) return;
    map.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId,start:xy(e),moved:false};
  };
  map.onpointermove = e => {
    if (!drag || drag.id!==e.pointerId) return;
    const {x,y} = xy(e);
    if (!drag.moved && Math.hypot(x-drag.start.x,y-drag.start.y)<4) return;
    drag.moved = true;
    turn(discAim(x,y,bearing.azimuth));
  };
  map.onpointercancel = map.onlostpointercapture = () => { drag = undefined; };
  map.onpointerup = e => {
    if (!drag || drag.id!==e.pointerId) return;
    const moved = drag.moved;
    drag = undefined;
    if (moved) return;
    const {x,y} = xy(e);
    const aim = discAim(x,y,bearing.azimuth);
    let nearest: Light | undefined;
    let distance = 5;
    if (ground && !blocked(ground,aim)) for (const star of stars) {
      const pt = discPoint(star);
      const d = Math.hypot(pt.x-x,pt.y-y);
      if (d < distance) { nearest = star; distance = d; }
    }
    if (nearest) choose(nearest);
    else turn(aim);
  };
  map.onkeydown = event => {
    const {azimuth,altitude} = bearing;
    switch(event.key) {
      case "ArrowLeft": turn({azimuth:azimuth-5,altitude}); break;
      case "ArrowRight": turn({azimuth:azimuth+5,altitude}); break;
      case "ArrowUp": turn({azimuth,altitude:altitude+5}); break;
      case "ArrowDown": turn({azimuth,altitude:altitude-5}); break;
      default: return;
    }
    event.preventDefault();
  };
  return function paint(p:Projection, scene:Landscape, model?: Model, sky?: SkyLight, selected?: Light) {
    if (map.hidden) { ground = undefined; previous = undefined; stars = []; return; }
    bearing = p.view;
    if (sky !== previous || ground !== scene) {
      stars = model && sky ? mapStars(model, sky, scene) : [];
      previous = sky;
      ground = scene;
    }
    ctx.setTransform(2,0,0,2,0,0);
    ctx.clearRect(0,0,250,250);
    circle(center,center,124,"#071221ed",true);
    circle(center,center,123,"#53647b");
    circle(center,center,radius,"#354050",true);
    ctx.save();
    ctx.clip(outline(scene));
    ctx.fillStyle = "#0a1a30";
    ctx.fillRect(0,0,250,250);
    for (const scale of [1/3,2/3]) circle(center,center,radius*scale,"#9ab6d13b");
    ctx.strokeStyle = "#9ab6d12e";
    ctx.beginPath();
    for (let azimuth=0;azimuth<360;azimuth+=45) {
      const end = discPoint({azimuth,altitude:0});
      ctx.moveTo(center,center); ctx.lineTo(end.x,end.y);
    }
    ctx.stroke();
    ctx.beginPath();
    for (const aim of footprint(p)) {
      const pt = discPoint(aim);
      ctx.lineTo(pt.x,pt.y);
    }
    ctx.closePath();
    ctx.fillStyle = "#57bdde38"; ctx.fill();
    ctx.strokeStyle = "#79d9f3"; ctx.lineWidth = 1.4; ctx.stroke();
    for (const star of stars) {
      const pt = discPoint(star);
      const size = star.radius ? 3.5 : Math.max(.55, Math.min(2.6, 1.9 - .33 * star.magnitude));
      circle(pt.x,pt.y,size,star.color,true);
    }
    if (selected && stars.includes(selected)) {
      const chosen = discPoint(selected);
      circle(chosen.x,chosen.y,6,"#ffce80");
    }
    ctx.restore();
    circle(center,center,radius,"#829ab8aa");
    const pt = discPoint(p.view);
    circle(pt.x,pt.y,4,"#ffcf87");
    ctx.font = "13px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const [i,name] of ["北","东","南","西"].entries()) {
      const label = discPoint({azimuth:i*90,altitude:-9});
      ctx.fillStyle = i === 0 ? "#ffcf87" : "#c2d6eb";
      ctx.fillText(name,label.x,label.y);
    }
  };
}
