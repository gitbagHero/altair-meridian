import { smooth } from "./daylight";
import { horizontalPosition } from "../sky";
import { direction, dot, radians, type Projection, type Vector } from "./camera";
import { groups, members } from "./constellations";
import type { Model } from "./sky-model";
import { art, extra } from "./artwork.json";

type Illustration = typeof art[number];

// One picture may span multiple figures (the ship, or the serpent and
// its bearer). Keep it prominent for every figure that supplies an anchor.
export function figureArt(hips: number[]) {
  return groups.filter(group=>hips.some(hip=>group.members.includes(hip))).map(group=>group.name);
}
const owners = new Map(art.map(image=>[image,figureArt(image.anchors.map(a=>a.hip))]));
const urls = import.meta.glob<string>("./illustrations/*.png", {
  query:"?url&no-inline", import:"default", eager:true,
});

// Each picture is a plane in 3D. Three pixel positions fix its origin and
// both basis vectors against the same unit directions used for star rendering.
export function artworkPlanes(model: Model) {
  const stars = members(model);
  const auxiliary = new Map(extra.map(s=>[s.hip,direction(horizontalPosition(model.frame.fromJ2000(s),model.frame))]));
  return art.map(image=>{
    const [a,b,c] = image.anchors;
    const [A,B,C] = image.anchors.map(({hip})=>stars.get(hip)?.vector ?? auxiliary.get(hip)!);
    const [x,y] = a.pos;
    const bx=b.pos[0]-x, by=b.pos[1]-y, cx=c.pos[0]-x, cy=c.pos[1]-y;
    const det=bx*cy-by*cx;
    const u = A.map((v,i)=>((B[i]-v)*cy-(C[i]-v)*by)/det) as Vector;
    const v = A.map((n,i)=>((C[i]-n)*bx-(B[i]-n)*cx)/det) as Vector;
    const origin = A.map((n,i)=>n-u[i]*x-v[i]*y) as Vector;
    return {image,u,v,origin};
  });
}

type Plane = ReturnType<typeof artworkPlanes>[number];
export function artworkMatrix(p: Projection, {image,u,v,origin}: Plane) {
  // Test the whole rectangle against each frustum plane before requesting it.
  // Homogeneous coordinates retain perspective even at the edge of the view.
  const [w,h] = image.size;
  function outside(a:number,b:number,c:number) {
    return c+Math.max(0,a*w)+Math.max(0,b*h) <= 0;
  }
  if (outside(u[2],v[2],origin[2])) return;
  function column(d: Vector) {
    const z = dot(p.forward,d);
    return [p.width/2*z+p.focal*dot(p.right,d),p.height/2*z-p.focal*dot(p.up,d),0,z];
  }
  const a=column(u), b=column(v), c=column(origin);
  for (const [i,limit] of [p.width,p.height].entries()) {
    if (outside(a[i],b[i],c[i]) ||
        outside(limit*a[3]-a[i],limit*b[3]-b[i],limit*c[3]-c[i])) return;
  }
  return [...a,...b,0,0,1,0,...c];
}

// A close crop no longer shows the figure. Keep the planes and switch state.
export const artworkFade = (verticalFov: number) => smooth(5,20,verticalFov);

export function illustrationLayer(container: HTMLElement, error: HTMLElement) {
  const images = new Map<Illustration,HTMLImageElement>();
  let previous: Model | undefined, planes: Plane[] = [];
  function create(image: Illustration) {
    const img = new Image(...image.size);
    img.alt = "";
    img.decoding = "async";
    img.onerror = () => {
      if (images.get(image) !== img) return;
      img.hidden = true;
      error.hidden = false;
    };
    img.src = urls["./"+image.file];
    container.append(img);
    images.set(image,img);
    return img;
  }
  return (p: Projection, model?: Model, focus?: string) => {
    container.hidden = !model;
    if (!model) {
      if (previous) {
        container.replaceChildren();
        images.clear();
        planes = [];
        previous = undefined;
        error.hidden = true;
      }
      return;
    }
    if (model !== previous) {
      planes = artworkPlanes(model);
      previous = model;
    }
    container.style.setProperty("--art-fade",String(artworkFade(p.view.fov)));
    const horizon = p.height/2 + p.focal*Math.tan(p.view.altitude*radians);
    container.style.clipPath = "inset(0 0 "+Math.max(0,p.height-horizon)+"px 0)";
    // Preserve a few recently departed images at the edge. Dropping older
    // elements lets the browser release their decoded surfaces after a full turn.
    const outside: Illustration[] = [];
    for (const plane of planes) {
      const matrix = artworkMatrix(p,plane);
      const existing = images.get(plane.image);
      if (!matrix) {
        if (existing) existing.hidden = true;
        continue;
      }
      const img = existing ?? create(plane.image);
      if (existing) {
        images.delete(plane.image);
        images.set(plane.image,img);
      }
      img.style.opacity = focus && !owners.get(plane.image)!.includes(focus) ? ".24" : "";
      img.hidden = img.complete && !img.naturalWidth;
      img.style.transform = "matrix3d("+matrix.join(",")+")";
    }
    for (const [image,img] of images) if (img.hidden && img.naturalWidth) outside.push(image);
    for (const image of outside.slice(0,-8)) {
      images.get(image)!.remove();
      images.delete(image);
    }
  };
}
