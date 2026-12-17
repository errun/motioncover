import type { BrushLayer } from "./motion";
export const templates = [
  {id:"breathe",zh:"呼吸",en:"Breathe"},
  {id:"zoom",zh:"缩放",en:"Zoom"},
  {id:"particles",zh:"粒子",en:"Particles"},
  {id:"glow",zh:"光效",en:"Light"},
  {id:"vinyl",zh:"黑胶旋转",en:"Vinyl"},
  {id:"depth",zh:"3D 景深",en:"3D Depth"},
];
export type Scene = {
  art: HTMLCanvasElement;
  portrait: HTMLCanvasElement;
  fit: boolean;
  brush: BrushLayer | null;
  seconds: number; strength: number; preset: number; pulse: number[];
};
type Ctx = CanvasRenderingContext2D;
const tau = 2 * Math.PI;
const s = Math.sin, c = Math.cos;
function seed(i:number) {
  const n=s(i*83.171+9.12)*17329.15;
  return n-Math.floor(n);
}
function dot(g:Ctx,x:number,y:number,r:number,color:string) {
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
}
function halo(g:Ctx,x:number,y:number,r:number,color:string) {
  const grad=g.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,color);grad.addColorStop(1,"transparent");
  g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r);
}

// A fully local sample drawn once, with layered mountain silhouettes and a reflected sky.
export function demo() {
  const art=document.createElement("canvas");art.width=1080;art.height=1440;
  const g=art.getContext("2d")!;
  const sky=g.createLinearGradient(0,0,0,1440);
  ["#100e32","#443282","#e6659b","#ffad69","#622d68","#1a173f","#090f26"].forEach((v,i)=>sky.addColorStop(i/6,v));
  g.fillStyle=sky;g.fillRect(0,0,1080,1440);
  for(let i=0;i<500;i++)dot(g,seed(i)*1080,seed(i+429)*555,seed(i+17)*1.65,"#ffebdaae");
  halo(g,540,570,510,"#ffab52");
  dot(g,540,564,173,"#ffe8af");
  for(let i=0;i<7;i++){
    g.fillStyle=["#dc6589","#b94b89","#803775","#52255d","#341e50","#1c173d","#111330"][i];
    g.beginPath();g.moveTo(0,810);
    for(let x=0;x<=1080;x+=3){
      const y=585+i*32-135*Math.abs((x-540)/540)+s(x*.012+i*3)*52+s(x*.031+i)*12+s(x*.075)*4+seed(x+i)*5;
      g.lineTo(x,Math.min(810,y));
    }
    g.lineTo(1080,810);g.fill();
  }
  for(let y=810;y<1440;y+=2){
    const dist=(y-810)/630;
    const dx=(seed(y)-.5)*(18+dist*90);
    g.globalAlpha=.75;
    g.drawImage(art,0,Math.max(0,810-(y-810)*.83-seed(y)*12),1080,2,dx,y,1080,2);
    g.globalAlpha=.25+dist*.72;g.fillStyle="#0a0e2c";g.fillRect(0,y,1080,2);
    g.globalAlpha=(1-dist)*.8;g.fillStyle="#ffca90";
    g.fillRect(540+(seed(y+5)-.5)*(90+dist*340),y,3+seed(y+1)*66,2);
  }
  g.globalAlpha=1;
  return art;
}

function cover(g:Ctx,a:HTMLCanvasElement,w:number,h:number) {
  const scale=Math.max(w/a.width,h/a.height);
  const iw=w/scale, ih=h/scale;
  g.drawImage(a,(a.width-iw)/2,(a.height-ih)/2,iw,ih,-w/2,-h/2,w,h);
}
function sleeve(g:Ctx,a:HTMLCanvasElement,size:number) {
  g.save();
  g.beginPath();g.roundRect(-size/2,-size/2,size,size,14);g.clip();
  cover(g,a,size,size);g.restore();
}
function record(g:Ctx,a:HTMLCanvasElement,theta:number) {
  g.save();g.rotate(theta);
  dot(g,0,0,239,"#090910");
  const sheen=g.createConicGradient(.4,0,0);
  ["#14131a","#484450","#09090f","#17171b","#14131a","#545362","#0c0a13","#101016","#14131a"].forEach((v,i)=>sheen.addColorStop(i/8,v));
  g.fillStyle=sheen;g.fill();
  g.strokeStyle="#ffffff25";g.lineWidth=1;
  for(let r=99;r<237;r+=4){g.beginPath();g.arc(0,0,r,0,tau);g.stroke();}
  g.save();g.beginPath();g.arc(0,0,94,0,tau);g.clip();cover(g,a,188,188);g.restore();
  dot(g,0,0,11,"#e1d3c5");dot(g,0,0,8,"#12121a");g.restore();
}

// Project a textured square onto a tilted plane, far-to-near. A column's scale is f / z.
function plane(g:Ctx,a:HTMLCanvasElement,size:number,yaw:number,x:number,y:number) {
  const sw=Math.min(a.width,a.height);
  const f=720;
  const steps=100;
  const project=(u:number)=>{
    const d=(u-.5)*size, k=f/(f+d*s(yaw));
    return {x:x+d*c(yaw)*k,h:size*k};
  };
  for(let i=0;i<steps;i++){
    const l=project(i/steps),r=project((i+1)/steps);
    g.drawImage(a,(a.width-sw)/2+i*sw/steps,(a.height-sw)/2,sw/steps,sw,l.x,y-l.h/2,r.x-l.x+.9,l.h);
  }
}

export function paint(g:Ctx, scene:Scene, fraction:number) {
  const {art, strength:k, preset, pulse}=scene;
  const t=tau*fraction;
  const beat=pulse[Math.floor(fraction*pulse.length)] ?? 0;
  if (scene.brush) {
    scene.brush.render(g,t,k,beat);
    return;
  }
  const swell=(1-c(t*2))*.5;
  const energy=k*(.55*swell+.45*beat);
  g.save();g.setTransform(g.canvas.width/594,0,0,g.canvas.height/1056,g.canvas.width/2,g.canvas.height/2);
  g.fillStyle="#101018";g.fillRect(-297,-528,594,1056);
  g.imageSmoothingEnabled=true;
  if(preset===1){
    const scale=scene.fit ? 1-k*.11*(1-c(t)) : 1+k*(.24*(1-c(t))+.08*beat);
    g.scale(scale,scale);cover(g,scene.portrait,594,1056);
  } else {
    if (scene.fit) cover(g,scene.portrait,594,1056);
    else {
      g.save();g.translate(-14*s(t)*k,12*c(t)*k);cover(g,scene.portrait,648,1152);g.restore();
    }
    if(preset===0 || preset===4 || preset===5){
      g.fillStyle="rgba(9,8,26,.66)";g.fillRect(-297,-528,594,1056);
      halo(g,0,0,430,"#9663bd82");
    }
    if(preset===0){
      const size=410+90*energy;
      g.shadowColor="#000a";g.shadowBlur=42;g.shadowOffsetY=18;
      g.fillStyle="#101018";g.fillRect(-size/2,-size/2,size,size);
      g.shadowBlur=0;g.shadowOffsetY=0;sleeve(g,art,size);
      g.strokeStyle="rgba(255,255,255,"+(.2+energy*.65)+")";
      g.lineWidth=2;g.beginPath();g.roundRect(-size/2-10,-size/2-10,size+20,size+20,20);g.stroke();
    } else if(preset===2){
      g.globalCompositeOperation="screen";
      for(let i=0;i<110;i++){
        const z=seed(i+302), y=((seed(i)+fraction)%1)*1200;
        const x=640*(seed(i+451)-.5)+s(t+seed(i+89)*tau)*42*k;
        g.globalAlpha=(.38+.6*k)*Math.min(1,y/85,(1200-y)/85)*(.65+.35*s(t*3+i));
        const r=(1+z*z*6)*(1+energy*.9);
        halo(g,x,600-y,r*3,i%3?"#ffeccb":"#96f7ff");
        dot(g,x,600-y,r*.46,"#fffdf5");
      }
    } else if(preset===3){
      g.globalCompositeOperation="screen";g.globalAlpha=.42+.5*k;
      halo(g,295*s(t),340*c(t),320+180*energy,"#ff793b");
      halo(g,-300*s(t),-340*c(t),380+130*energy,"#45aaff");
      g.rotate(-.4);const x=s(t)*440;
      const beam=g.createLinearGradient(x-100,0,x+100,0);
      beam.addColorStop(0,"transparent");beam.addColorStop(.5,"#ffdfb675");beam.addColorStop(1,"transparent");
      g.fillStyle=beam;g.fillRect(x-100,-660,200,1320);
    } else if(preset===4){
      g.translate(36,-124);const z=.94+.08*energy;g.scale(z,z);
      record(g,art,t+k*.25*s(t*2));
      g.translate(-92,244);g.rotate(scene.fit?0:-.12);sleeve(g,art,360);
    } else {
      const angle=.65*k*s(t);
      for(const side of [-1,1]){
        g.globalAlpha=.35;plane(g,art,295,-angle*.65,side*248-55*k*s(t),-78*c(t));
      }
      g.globalAlpha=1;
      plane(g,art,scene.fit ? 350+25*energy : 390+50*energy,angle,(scene.fit?24:48)*k*s(t),40*k*c(t));
    }
  }
  g.restore();
}
