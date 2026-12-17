import { encodeFrames, width, height, fps } from "./encode";
import { drawFrame, type Framing } from "./framing";

export type Clip = {
  media: HTMLVideoElement;
  url: string;
  format: string;
  duration: number;
  w: number;
  h: number;
};

export function inspect(clip: Clip) {
  return {
    mp4: clip.format === "MP4",
    duration: clip.duration >= 3 && clip.duration <= 8,
    ratio: clip.w * 16 === clip.h * 9,
    height: clip.h >= 720 && clip.h <= 1080,
  };
}

// Identify the actual file type, even if a .mov or .webm was renamed to .mp4.
async function container(file: Blob) {
  const bytes = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const ascii = String.fromCharCode(...bytes);
  if (ascii.slice(4,8) === "ftyp") {
    const brand = ascii.slice(8,12);
    if (brand === "qt  ") return "MOV";
    if (/^(isom|iso[2-9m]|mp4[12v]|avc1|M4V |MSNV|dash|cmfc|cmfs|XAVC)$/.test(brand)) return "MP4";
  }
  if (ascii.startsWith("\x1a\x45\xdf\xa3")) return "WebM / MKV";
  return "Other";
}

function waitFor(media: HTMLVideoElement, event: "loadeddata" | "seeked",
  action: () => void, signal: AbortSignal) {
  signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(fail,15000);
    function cleanup() {
      clearTimeout(timer);
      signal.removeEventListener("abort", fail);
      media.removeEventListener("error", fail);
      media.removeEventListener(event, ready);
    }
    function fail() { cleanup(); reject(signal.reason || Error("decode")); }
    function ready() { cleanup(); resolve(); }
    signal.addEventListener("abort", fail);
    media.addEventListener("error", fail);
    media.addEventListener(event, ready);
    try { action(); } catch { fail(); }
  });
}

export function release(clip: Clip) {
  clip.media.pause();
  clip.media.removeAttribute("src");
  clip.media.load();
  URL.revokeObjectURL(clip.url);
}

export async function readClip(file: Blob, signal: AbortSignal): Promise<Clip> {
  const format = await container(file);
  signal.throwIfAborted();
  const media = document.createElement("video");
  media.muted = true;
  media.playsInline = true;
  media.preload = "auto";
  const url = URL.createObjectURL(file);
  try {
    await waitFor(media, "loadeddata", () => { media.src = url; }, signal);
    const { videoWidth: w, videoHeight: h, duration } = media;
    if (!w || !h || !Number.isFinite(duration) || duration <= 0) throw Error("decode");
    return { media, url, format, duration, w, h };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export type Trim = { start: number; seconds: number; reverse: boolean };

export function sourceTime(clip: Clip, trim: Trim, fraction: number) {
  const { start, seconds, reverse } = trim;
  const span = Math.min(seconds, clip.duration - start);
  const phase = reverse ? (1 - Math.cos(fraction * 2 * Math.PI)) / 2 : fraction;
  return start + phase * Math.max(0, span - (reverse ? 1/fps : 0));
}

export async function seek(clip: Clip, seconds: number, signal: AbortSignal) {
  const v = clip.media;
  signal.throwIfAborted();
  if (!v.seeking && Math.abs(v.currentTime - seconds) < .0001 && v.readyState >= 2) return;
  await waitFor(v, "seeked", () => { v.currentTime = seconds; }, signal);
  if (v.readyState < 2) throw Error("decode");
}

export async function convert(clip: Clip, trim: Trim, frame: Framing,
  signal: AbortSignal, progress: (n:number) => void) {
  const output = await encodeFrames(trim.seconds, null, 0, signal, progress, async (ctx, t) => {
    await seek(clip, sourceTime(clip, trim, t), signal);
    drawFrame(ctx, clip.media, frame, width, height);
  });
  const check = await readClip(output, signal);
  try {
    if (!Object.values(inspect(check)).every(Boolean)) throw Error("verify");
  } finally { release(check); }
  return output;
}
