export type Framing = { fit: boolean; zoom: number; x: number; y: number };
export const centered: Framing = { fit:false, zoom:1, x:.5, y:.5 };
type Media = HTMLCanvasElement | HTMLVideoElement;

function size(media: Media) {
  return "videoWidth" in media ? [media.videoWidth,media.videoHeight] : [media.width,media.height];
}

function geometry(media:Media, frame:Framing, width:number, height:number) {
  const [w,h] = size(media);
  const scale = frame.fit ? Math.min(width/w,height/h) : frame.zoom * Math.max(width/w,height/h);
  return { w:w*scale, h:h*scale, dx:width-w*scale, dy:height-h*scale };
}

export function moveFocus(media:Media, frame:Framing, dx:number, dy:number, aspect:number):Framing {
  const box = geometry(media,frame,aspect,1);
  const clamp = (v:number)=>Math.min(1,Math.max(0,v));
  return { ...frame, x:Math.abs(box.dx)<.0001 ? .5 : clamp(frame.x+dx*aspect/box.dx),
    y:Math.abs(box.dy)<.0001 ? .5 : clamp(frame.y+dy/box.dy) };
}

// The preview and the exported pixels share the same normalized crop rectangle.
export function drawFrame(ctx:CanvasRenderingContext2D, media:Media, frame:Framing, width:number,height:number) {
  const box = geometry(media,frame,width,height);
  ctx.save();
  ctx.fillStyle = "#0e1014";
  ctx.fillRect(0,0,width,height);
  if (frame.fit) {
    const bg = geometry(media,centered,width,height);
    ctx.drawImage(media,bg.dx/2,bg.dy/2,bg.w,bg.h);
    ctx.fillStyle="rgba(7,9,15,0.78)";
    ctx.fillRect(0,0,width,height);
  }
  ctx.drawImage(media,box.dx*frame.x,box.dy*frame.y,box.w,box.h);
  ctx.restore();
}

export function compose(media:HTMLCanvasElement, frame:Framing, width:number,height:number) {
  const output = document.createElement("canvas");
  output.width = width;
  output.height = height;
  const ctx=output.getContext("2d")!;
  if (frame.fit && width===height) {
    // Protect corners inside the rounded album sleeve.
    const margin=Math.ceil(width*.025);
    ctx.fillStyle="#101218";
    ctx.fillRect(0,0,width,height);
    ctx.translate(margin,margin);
    drawFrame(ctx,media,frame,width-2*margin,height-2*margin);
  } else drawFrame(ctx,media,frame,width,height);
  return output;
}
