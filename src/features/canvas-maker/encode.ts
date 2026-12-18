import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import { paint, type Scene } from "./paint";

export const fps = 30;
export const width = 594;
export const height = 1056;
export const brushBitrate = 6_400_000;
export const rate = 48000;

// Decode locally and select precisely the same samples for analysis and export.
export async function decode(file: File) {
  const context = new OfflineAudioContext(2, rate, rate);
  return context.decodeAudioData(await file.arrayBuffer());
}

export function envelope(audio: AudioBuffer | null, start: number, seconds: number) {
  if (!audio) return [];
  const pcm = audio.getChannelData(0);
  const offset = Math.round(start * rate);
  const size = rate / fps;
  const raw = Array.from({length: seconds * fps}, (_, i) => {
    const from = offset + i * size;
    let sum = 0;
    for (let j = from; j < from + size; j++) sum += (pcm[j] || 0) ** 2;
    return Math.sqrt(sum / size);
  });
  const peak = Math.max(.015, ...raw);
  return raw.map((v, i) => {
    const prev = raw[(i + raw.length - 1) % raw.length];
    const fade = Math.min(1, i / 5, (raw.length - i) / 5);
    return fade * Math.min(1, (.7 * v + Math.max(0, v - prev)) / peak);
  });
}

export async function encode(scene: Scene, sound: AudioBuffer | null, start: number,
  signal: AbortSignal, progress: (value: number) => void) {
  return encodeFrames(scene.seconds, sound, start, signal, progress, (ctx,t) => paint(ctx, scene, t), scene.brush ? brushBitrate : 3_600_000);
}

export async function encodeFrames(seconds: number, sound: AudioBuffer | null, start: number,
  signal: AbortSignal, progress: (value:number) => void,
  draw: (ctx:CanvasRenderingContext2D, fraction:number)=>void | Promise<void>, bitrate=3_600_000) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", {alpha:false})!;
  const videoConfig: VideoEncoderConfig = {
    codec:"avc1.420028", width, height, framerate:fps, bitrate, avc:{format:"avc"}
  };
  if (!window.VideoFrame || !window.VideoEncoder || !(await VideoEncoder.isConfigSupported(videoConfig)).supported) throw Error("video");
  const channels = Math.min(sound?.numberOfChannels ?? 1, 2);
  const audioConfig = {codec:"mp4a.40.2", numberOfChannels:channels, sampleRate:rate, bitrate:128000};
  if (sound && (!window.AudioEncoder || !(await AudioEncoder.isConfigSupported(audioConfig)).supported)) throw Error("audio");
  const target = new ArrayBufferTarget();
  const mux = new Muxer({
    target, fastStart:"in-memory", firstTimestampBehavior:"offset",
    video:{codec:"avc",width,height,frameRate:fps},
    ...(sound ? {audio:{codec:"aac" as const,numberOfChannels:channels,sampleRate:rate}} : {}),
  });
  let failure: Error | undefined;
  const error = (e: Error) => { failure = e; };
  const check = () => { signal.throwIfAborted(); if (failure) throw failure; };
  const video = new VideoEncoder({output:(c,m)=>mux.addVideoChunk(c,m),error});
  const audio = sound ? new AudioEncoder({output:(c,m)=>mux.addAudioChunk(c,m),error}) : null;
  const frames = Math.round(seconds * fps);
  const stamp = (i: number) => Math.round(i * 1e6 / fps);
  let sample = 0;
  try {
    video.configure(videoConfig);
    audio?.configure(audioConfig);
    for (let i = 0; i < frames; i++) {
      check();
      while (video.encodeQueueSize > 5 || (audio?.encodeQueueSize ?? 0) > 10) {
        await new Promise(resolve=>setTimeout(resolve, 8));
        check();
      }
      while (audio && sound && sample < (i + 1) * rate / fps) {
        const size = Math.min(1024, seconds * rate - sample);
        const data = new Float32Array(size * channels);
        for (let ch = 0; ch < channels; ch++) {
          sound.copyFromChannel(data.subarray(ch * size, (ch + 1) * size), ch, Math.round(start * rate) + sample);
        }
        const chunk = new AudioData({format:"f32-planar",numberOfChannels:channels,numberOfFrames:size,sampleRate:rate,
          timestamp:Math.round(sample * 1e6 / rate),data});
        try { audio.encode(chunk); } finally { chunk.close(); }
        sample += size;
      }
      await draw(ctx,i / frames);
      check();
      const frame = new VideoFrame(canvas,{timestamp:stamp(i),duration:stamp(i+1)-stamp(i)});
      try { video.encode(frame,{keyFrame:i % 60 === 0}); } finally { frame.close(); }
      if (i % 4 === 0) {
        progress(Math.round(100 * i / frames));
        await new Promise(resolve=>setTimeout(resolve,0));
      }
    }
    await Promise.all([video.flush(),audio?.flush()]);
    check();
    mux.finalize();
    return new Blob([target.buffer],{type:"video/mp4"});
  } finally {
    if (audio && audio.state !== "closed") audio.close();
    if (video.state !== "closed") video.close();
  }
}
