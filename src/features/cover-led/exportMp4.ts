import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import { CoverLedVisualizer } from "./CoverLedVisualizer";
import { OfflineAnalyzer } from "../revert-to-video/OfflineAnalyzer";
import type { AudioMappingConfig } from "../revert-to-video/recipeTypes";

type Options = {
  audioFile: File; image: string; width: number; height: number; fps: number;
  start?: number; length?: number; bpm?: number; mapping: AudioMappingConfig;
  midGain: number; signal: AbortSignal; progress: (fraction: number) => void;
};

export async function exportMp4(opts: Options) {
  const { width, height, fps, bpm, mapping: m, signal, progress } = opts;
  const unsupported = "H.264 and AAC are required. Try the latest desktop Chrome or Edge on Windows or macOS.";
  if (!window.VideoEncoder || !window.AudioEncoder) throw new Error(unsupported);
  const videoConfig: VideoEncoderConfig = {
    codec: "avc1.420028", width, height, framerate: fps,
    bitrate: width >= 1080 ? 6000000 : 4000000, avc: { format: "avc" },
  };
  if (!(await VideoEncoder.isConfigSupported(videoConfig)).supported) throw new Error(unsupported);
  const { frames, decodedBuffer: pcm } = await new OfflineAnalyzer({ fps }).analyze(
    await opts.audioFile.arrayBuffer(), p => { signal.throwIfAborted(); progress(p.progress * 0.08); }
  );
  const rate = pcm.sampleRate;
  const offset = Math.round((opts.start ?? 0) * rate);
  const count = Math.min(pcm.length - offset, Math.round((opts.length ?? pcm.duration) * rate));
  if (count <= 0 || (width !== height && count < 3 * rate)) throw new Error("Choose at least 3 seconds of audio for Spotify Canvas.");
  const channels = Math.min(2, pcm.numberOfChannels);
  const audioConfig = { codec: "mp4a.40.2", sampleRate: rate, numberOfChannels: channels, bitrate: 128000 };
  if (!(await AudioEncoder.isConfigSupported(audioConfig)).supported) throw new Error(unsupported);
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target, fastStart: "in-memory", video: { codec: "avc", width, height, frameRate: fps },
    audio: { codec: "aac", sampleRate: rate, numberOfChannels: channels },
    firstTimestampBehavior: "offset",
  });
  let failure: Error | undefined;
  const error = (e: Error) => { failure = e; };
  const check = () => { signal.throwIfAborted(); if (failure) throw failure; };
  const video = new VideoEncoder({ output: (c, meta) => muxer.addVideoChunk(c, meta), error });
  const audio = new AudioEncoder({ output: (c, meta) => muxer.addAudioChunk(c, meta), error });
  const renderer = new CoverLedVisualizer(document.createElement("div"), opts.image, { width, height });
  const total = Math.ceil(count * fps / rate);
  const timestamp = (i: number) => Math.round(i * 1e6 / fps);
  try {
    await renderer.ready;
    renderer.setFitMode(width === height ? "cover" : "letterbox");
    video.configure(videoConfig);
    audio.configure(audioConfig);
    let sample = 0;
    for (let i = 0; i < total; ++i) {
      check();
      while (video.encodeQueueSize > 6 || audio.encodeQueueSize > 12) {
        await new Promise(resolve => setTimeout(resolve, 6));
        check();
      }
      // Interleave to keep the audio encoder bounded on long tracks.
      while (sample < Math.min(count, (i + 1) * rate / fps)) {
        const size = Math.min(count - sample, 1024);
        const data = new Float32Array(channels * size);
        for (let ch = 0; ch < channels; ++ch) {
          pcm.copyFromChannel(data.subarray(ch * size, (ch + 1) * size), ch, offset + sample);
        }
        const block = new AudioData({
          format: "f32-planar", sampleRate: rate, numberOfChannels: channels, numberOfFrames: size,
          timestamp: Math.round(sample * 1e6 / rate), data,
        });
        try { audio.encode(block); } finally { block.close(); }
        sample += size;
      }
      const idx = Math.min(frames.length - 1, Math.floor(offset * fps / rate) + i);
      const current = frames[idx], prev = frames[Math.max(0, idx - 1)];
      const pulse = bpm ? 2 * Math.exp(-6 * (((offset / rate + i / fps) * bpm / 60) % 1)) : 0;
      function intensity(key: keyof typeof current, weight: number, base: number, dynamic: number) {
        return m.globalGain * (bpm ? pulse * weight * base :
          current[key] * base + Math.max(0, current[key] - prev[key]) * dynamic);
      }
      renderer.setLow(Math.min(3, intensity("low", 1, m.lowBaseGain, m.lowDynGain)));
      renderer.setMid(Math.min(2.5, opts.midGain * intensity("mid", .7, m.midBaseGain, m.midDynGain)));
      renderer.setHigh(Math.min(3, intensity("high", .5, m.highBaseGain, m.highDynGain)));
      const frame = new VideoFrame(renderer.frame(i / fps), {
        timestamp: timestamp(i), duration: timestamp(i + 1) - timestamp(i),
      });
      try { video.encode(frame, { keyFrame: i % (2 * fps) === 0 }); } finally { frame.close(); }
      if (i % 4 === 0) {
        progress(.08 + .91 * i / total);
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }
    await Promise.all([video.flush(), audio.flush()]);
    check();
    muxer.finalize();
    return new Blob([target.buffer], { type: "video/mp4" });
  } finally {
    if (audio.state !== "closed") audio.close();
    if (video.state !== "closed") video.close();
    renderer.dispose();
  }
}
