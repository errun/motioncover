"use client";

/**
 * 歌曲信息显示组件
 * @module features/canvas-downloader/components/TrackInfo
 */

import Image from "next/image";
import type { TrackData } from "../types";

interface TrackInfoProps {
  trackData: TrackData;
  spotifyThumbnail?: string | null;
}

export function TrackInfo({ trackData, spotifyThumbnail }: TrackInfoProps) {
  const artistName =
    trackData.artists && trackData.artists.length > 0
      ? trackData.artists.join(", ")
      : "Unknown Artist";
  
  const displayCover =
    trackData.albumArt || spotifyThumbnail || trackData.artistImage || undefined;
  
  // 点击头像跳转：优先跳到确切的艺术家主页，其次跳到该艺术家的搜索页
  const artistProfileUrl =
    trackData.artistUrl ||
    (trackData.artists && trackData.artists.length > 0
      ? `https://open.spotify.com/search/${encodeURIComponent(trackData.artists[0])}/artists`
      : null);

  const coverContent = (
    <>
      {displayCover ? (
        <Image src={"/api/musicled/proxy?url=" + encodeURIComponent(displayCover)} unoptimized loading="eager" alt={artistName} fill className="object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <svg className="w-12 h-12 text-white/20" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>
          </svg>
        </div>
      )}
    </>
  );

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 mb-6">
      {artistProfileUrl ? (
        <a
          href={artistProfileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-32 h-32 relative rounded-lg overflow-hidden bg-[#282828] flex-shrink-0 shadow-xl hover:opacity-90 transition-opacity cursor-pointer"
        >
          {coverContent}
        </a>
      ) : (
        <div className="w-32 h-32 relative rounded-lg overflow-hidden bg-[#282828] flex-shrink-0 shadow-xl">
          {coverContent}
        </div>
      )}
      
      <div className="w-full min-w-0 sm:flex-1 text-center sm:text-left">
        <h1 className="text-2xl font-bold text-white mb-2">{trackData.name}</h1>
        <p className="text-white/70">{artistName}</p>
        
        {/* Spotify 播放器 */}
        {trackData.trackId && (
          <div className="mt-3">
            <iframe
              src={`https://open.spotify.com/embed/track/${trackData.trackId}`}
              title="Spotify"
              width="100%"
              height="80"
              frameBorder="0"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              className="rounded-lg"
            />
          </div>
        )}
      </div>
    </div>
  );
}

