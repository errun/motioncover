"use client";

/**
 * Canvas 视频预览组件
 * @module features/canvas-downloader/components/CanvasPreview
 */

interface CanvasPreviewProps {
  zh?: boolean;
  canvasUrl?: string;
  canvasNote?: string | null;
}

export function CanvasPreview({ canvasUrl, canvasNote, zh }: CanvasPreviewProps) {
  return (
    <div className="mb-10">
      <h2 className="text-lg font-semibold text-white mb-4">{zh ? "Canvas 预览" : "Canvas Preview"}</h2>
      <div className={canvasUrl ? "aspect-[9/16] max-w-sm mx-auto bg-[#282828] rounded-lg overflow-hidden relative" : "rounded-lg bg-white/5"}>
        {canvasUrl ? (
          <video
            src={"/api/musicled/proxy?url=" + encodeURIComponent(canvasUrl)}
            loop
            controls
            muted
            playsInline
            className="w-full h-full object-contain bg-black"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-white/50 p-4 text-center">
            <svg className="w-16 h-16 mb-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>
            </svg>

            <p className="text-sm mt-2">{zh
              ? (canvasNote?.startsWith("No Canvas") ? "Spotify 未返回这首歌的 Canvas。" : "暂时无法获取原版 Canvas，可在 Spotify 查看或使用封面自制动画。")
              : canvasNote || "Canvas unavailable"}</p>
          </div>
        )}
      </div>
    </div>
  );
}

