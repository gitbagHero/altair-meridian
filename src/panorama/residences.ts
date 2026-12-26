import { blend } from "./daylight";
import { radians, type Projection, type Vector } from "./camera";

const eye = 1.6;
function facade(start: number, end: number, d1: number, d2: number, floors: number, side = false) {
  const bearing = (start + end) / 2;
  const a = (end - start) / 2 * radians;
  const x1 = -d1 * Math.sin(a), z1 = d1 * Math.cos(a);
  const dx = (d1 + d2) * Math.sin(a), dz = (d2 - d1) * Math.cos(a);
  const roof = floors * 3;
  const sin = Math.sin(bearing * radians), cos = Math.cos(bearing * radians);
  // A ray intersects the wall at the same fraction used to position its windows.
  function angle(az: number) {
    const delta = ((az - bearing + 540) % 360) - 180;
    if (Math.abs(delta) > (end - start) / 2) return 0;
    const t = Math.tan(delta * radians);
    const fraction = (t * z1 - x1) / (dx - t * dz);
    return Math.atan2(roof - eye, Math.hypot(x1 + fraction * dx, z1 + fraction * dz)) / radians;
  }
  function vertex(u: number, h: number): Vector {
    const x = x1 + u * dx, z = z1 + u * dz;
    return [z * sin + x * cos, z * cos - x * sin, h - eye];
  }
  return { bearing, vertex, angle, floors, roof, side, distance:(d1+d2)/2, width: Math.hypot(dx, dz) };
}

// Four blocks around a square. Distances and heights are metres from the observer.
const walls = Array.from({ length: 4 }, (_, i) => {
  const a = 60 + 90 * i;
  const d = 68 + i * 4;
  return [
    facade(a+5, a+22, 95, d+5, 5),
    facade(a+22, a+26, d+5, d+15, 5, true),
    facade(a+28, a+48, d+16, d, 6),
    facade(a+48, a+51, d, d+11, 6, true),
    facade(a+56, a+69, d+1, d+12, i % 2 ? 5 : 6),
    facade(a+70.5, a+73, 86, 77, 5, true),
    facade(a+73, a+84, 77, 98, 5),
  ];
}).flat();

export function roofAngle(azimuth: number) {
  const az = (azimuth % 360 + 360) % 360;
  let high = 0;
  for (const wall of walls) high = Math.max(high, wall.angle(az));
  return high;
}

// The trim, curtains and balcony recesses sit on the same planes used by
// roofAngle. Build these coordinates once, only if the city is visited.
type Wall = typeof walls[number];
const materials = {
  stone: [[36,47,65],[201,192,171]], clay: [[43,45,56],[194,159,135]],
  mist: [[38,52,69],[179,188,190]], side: [[19,29,45],[105,118,133]],
  trim: [[53,65,78],[223,216,198]], lintel: [[16,24,38],[110,116,122]],
  shadow: [[10,17,28],[71,82,96]], recess: [[22,31,46],[123,131,134]],
  rail: [[40,51,65],[177,178,173]], frame: [[12,21,32],[47,61,72]],
  glass: [[12,23,39],[66,94,117]], sky: [[24,39,59],[104,134,154]],
  amber: [[239,184,110],[91,116,133]], ivory: [[229,211,164],[120,141,150]],
  lamp: [[166,120,81],[92,114,130]], cool: [[134,167,190],[111,144,167]],
  cloth: [[92,72,65],[148,152,148]], shade: [[45,50,61],[99,119,133]],
} satisfies Record<string,[Vector,Vector]>;
type Finish = keyof typeof materials;
type Panel = {corners: Vector[]; finish: Finish; fine: boolean};

function decorate(wall: Wall, index: number) {
  const {vertex,side,roof,floors,bearing} = wall;
  const panels: Panel[] = [];
  function quad(l:number,b:number,r:number,t:number,finish:Finish,fine=false) {
    panels.push({corners:[vertex(l,b),vertex(r,b),vertex(r,t),vertex(l,t)],finish,fine});
  }
  const style = (index+Math.floor(index/7))%3;
  const columns = side ? 2 : Math.round(wall.width/(style===1 ? 3.7 : 3.25));
  const unit = 1/columns;
  quad(0,0,1,roof,side?"side":style===0?"clay":style===1?"stone":"mist");
  quad(0,roof-.54,1,roof,"lintel");
  quad(0,roof-.21,1,roof,"trim");
  quad(0,roof-.71,1,roof-.54,"shadow");
  quad(0,0,1,.54,"recess");
  for(let j=0;j<columns;j++) {
    const left=j*unit, right=(j+1)*unit;
    const balcony=!side && (style===1 ? j===1 || j===columns-2 : (j+style)%4===0);
    const stair=!side && !balcony && j===Math.floor(columns/2);
    const pad=unit*(stair ? .34 : balcony ? .11 : style===2 ? .23 : .18);
    if (balcony || stair) quad(left,0,right,roof-.7,stair?"rail":"recess");
    if (stair) quad(left+.06*unit,0,left+.1*unit,roof-.7,"lintel");
    for (let floor=0;floor<floors;floor++) {
      const base=floor*2.92;
      const b=base+(balcony ? .37 : .76), t=base+2.31;
      const l=left+pad,r=right-pad,w=r-l;
      // Window identity depends on its address, never on camera or time.
      const seed=Math.sin(31*bearing+5.7*j+41*floor)*12341;
      const light=seed-Math.floor(seed);
      const lit=light>.78 || (stair && floor%2===0);
      const pane=lit ? light>.94?"amber":light>.89?"ivory":light>.85?"cool":"lamp"
        : light<.34?"sky":"glass";
      if (balcony) quad(left,t,right,base+2.63,"shadow");
      quad(l-.026*unit,b-.075,r+.026*unit,t+.12,"frame",!lit);
      quad(l,b,r,t,pane);
      if (!stair && (lit || light<.23)) {
        const curtain=lit && pane!=="cool"?"cloth":"shade";
        const fold=.12+((light*17)%1)*.42;
        if ((floor+j)%2) quad(l,b,l+w*fold,t,curtain);
        else quad(r-w*fold,b,r,t,curtain);
        if (light>.92) quad(l,t-.24,r,t,"lamp",true);
      }
      quad(l+w*.47,b,l+w*.53,t,"frame",!lit);
      quad(l,t-.35,r,t-.27,"frame",true);
      if (balcony) {
        quad(left,base+.15,right,base+.68,"rail");
        quad(left,base+.68,right,base+.78,"trim");
        quad(left,base,right,base+.15,"shadow");
        quad(left,base+1.08,right,base+1.15,"frame",true);
        for (const dx of [.14,.5,.86]) quad(left+dx*unit,base+.78,left+(dx+.025)*unit,base+1.08,"frame",true);
      } else {
        quad(l-.04*unit,b-.17,r+.04*unit,b-.06,"trim",true);
      }
    }
  }
  return panels;
}

const facades = new Map<Wall,Panel[]>();
export function paintResidences(ctx: CanvasRenderingContext2D, p: Projection, sun: number) {
  const half = Math.atan2(p.width/2,p.focal)/radians;
  const palette = new Map<Finish,string>();
  function color(key: Finish) {
    let value = palette.get(key);
    if (!value) {
      const [night,day] = materials[key];
      value = blend(night,day,sun);
      palette.set(key,value);
    }
    return value;
  }
  for (const [index,wall] of walls.entries()) {
    if (Math.abs((wall.bearing-p.view.azimuth+540)%360-180)>half+21) continue;
    let panels = facades.get(wall);
    if (!panels) {
      panels = decorate(wall,index);
      facades.set(wall,panels);
    }
    const detail = p.focal/wall.distance >= 9;
    const shell = panels[0].corners.map(p.project);
    if (shell.every(v=>!v || v.y>p.height)) continue;
    for (const panel of panels) {
      if (panel.fine && !detail) continue;
      const [a,b,c,d]=panel.corners.map(p.project);
      if (!a || !b || !c || !d) continue;
      ctx.beginPath();
      ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.lineTo(d.x,d.y);
      ctx.fillStyle=color(panel.finish);
      ctx.fill();
    }
    // Wash distant walls with sky light and darken the base locally.
    const [a,b,c,d]=shell;
    if (!a || !b || !c || !d) continue;
    const haze = Math.max(0,(wall.distance-70)/100);
    const shade = ctx.createLinearGradient(c.x,c.y,b.x,b.y);
    shade.addColorStop(0,`rgba(104,139,178,${haze*(.54+.38*sun)})`);
    shade.addColorStop(.55,`rgba(67,89,118,${haze*.36})`);
    shade.addColorStop(1,`rgba(2,10,24,${.43-.2*sun})`);
    ctx.beginPath();
    ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.lineTo(d.x,d.y);
    ctx.fillStyle=shade;
    ctx.fill();
  }
}
