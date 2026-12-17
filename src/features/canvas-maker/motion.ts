export type Effect = "drift" | "ripple" | "glow";
export type Point = { x:number; y:number };
export type Stroke = { points:Point[]; size:number; erase:boolean };
export type BrushLayer = {
  empty:boolean;
  render:(ctx:CanvasRenderingContext2D,t:number,strength:number,beat:number)=>void;
};

export function dab(ctx:CanvasRenderingContext2D,stroke:Stroke,from:Point,to:Point) {
  const r=stroke.size/2;
  const count=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/(r*.3)));
  ctx.globalCompositeOperation=stroke.erase?"destination-out":"source-over";
  for(let j=1;j<=count;j++){
    const x=from.x+(to.x-from.x)*j/count, y=from.y+(to.y-from.y)*j/count;
    const grad=ctx.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,"#6fffd0");
    grad.addColorStop(.58,"#6fffd0");
    grad.addColorStop(1,"#6fffd000");
    ctx.fillStyle=grad;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }
}

export function rasterize(ctx:CanvasRenderingContext2D,strokes:Stroke[]) {
  ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
  for(const stroke of strokes){
    stroke.points.forEach((point,i)=>dab(ctx,stroke,stroke.points[i-1]||point,point));
  }
}

// Precompute only the selected pixels. Displacements are measured in output pixels,
// with a soft boundary. The phase is periodic so exports loop without a reset.
export function brushLayer(art:HTMLCanvasElement,strokes:Stroke[],effect:Effect,angle:number):BrushLayer {
  const {width:w,height:h}=art;
  const mask=document.createElement("canvas");
  mask.width=w; mask.height=h;
  const ctx=mask.getContext("2d")!;
  rasterize(ctx,strokes);
  const alpha=ctx.getImageData(0,0,w,h).data;
  const src=art.getContext("2d")!.getImageData(0,0,w,h).data;
  const out=new ImageData(new Uint8ClampedArray(src),w,h);
  const dest=out.data;
  const dx=Math.cos(angle*Math.PI/180),dy=Math.sin(angle*Math.PI/180);
  let n=0;
  for(let i=3;i<alpha.length;i+=4)if(alpha[i])n++;
  const indices=new Uint32Array(n), weights=new Float32Array(n);
  const sinPhase=new Float32Array(n),cosPhase=new Float32Array(n);
  for(let i=0,j=0;i<w*h;i++){
    const opacity=alpha[4*i+3];
    if(!opacity)continue;
    indices[j]=i;
    weights[j]=opacity/255;
    const phase=((i%w)*dx+Math.floor(i/w)*dy)*.045;
    sinPhase[j]=Math.sin(phase);
    cosPhase[j++]=Math.cos(phase);
  }
  return {empty:!n,render(target,t,k,beat){
    const sine=Math.sin(t),cosine=Math.cos(t),amp=k*(1+.35*beat);
    for(let j=0;j<n;j++){
      const i=indices[j],o=i*4,level=weights[j]*amp;
      const wave=sinPhase[j]*cosine-cosPhase[j]*sine;
      if(effect==="glow"){
        const light=level*(.5+.5*wave);
        for(let ch=0;ch<3;ch++) dest[o+ch]=src[o+ch]+(255-src[o+ch])*light*.76;
        continue;
      }
      const shift=level*(effect==="drift"?sine*22:wave*8);
      const x=Math.min(w-1,Math.max(0,i%w-dx*shift));
      const y=Math.min(h-1,Math.max(0,Math.floor(i/w)-dy*shift));
      const x0=Math.floor(x),y0=Math.floor(y);
      const left=(y0*w+x0)*4,right=left+(x0===w-1?0:4);
      const row=y0===h-1?0:4*w;
      const a=x-x0,b=y-y0;
      for(let ch=0;ch<3;ch++){
        const l=left+ch,r=right+ch;
        dest[o+ch]=(src[l]*(1-a)+src[r]*a)*(1-b)+(src[l+row]*(1-a)+src[r+row]*a)*b;
      }
    }
    target.putImageData(out,0,0);
  }};
}
