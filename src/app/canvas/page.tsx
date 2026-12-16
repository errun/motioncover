"use client";

import TrackSearch from "@/components/TrackSearch";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import {
  useTrackData,
  TrackInfo,
  ActionButtons,
  NetworkErrorFallback,
  LoadingSpinner,
} from "@/features/canvas-downloader";
import { getLocaleFromPathname, withLocalePathname } from "@/i18n/routing";

function CanvasContent() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const locale = getLocaleFromPathname(pathname);
  const link = searchParams.get("link") || "";
  const { trackData, loading, error, spotifyTitle, spotifyThumbnail } = useTrackData(link);

  if (!link) return null;
  if (loading) {
    return <LoadingSpinner />;
  }

  if (error) {
    return (
      <div className="text-center py-20">
        <p className="text-red-400 mb-4">{error}</p>
        <Link
          href={withLocalePathname("/", locale)}
          className="text-[#1db954] hover:underline"
        >
          {locale === "zh" ? "返回首页" : "Go back home"}
        </Link>
      </div>
    );
  }

  if (!trackData) {
    return null;
  }

  if (trackData.networkError) {
    return <NetworkErrorFallback trackData={trackData} />;
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-[#181818] rounded-2xl p-5 sm:p-8">
        <TrackInfo trackData={trackData} spotifyThumbnail={spotifyThumbnail} />
        <ActionButtons zh={locale === "zh"} trackData={trackData} spotifyTitle={spotifyTitle} />
        <p className="mt-4 text-sm text-zinc-300 text-center leading-6">
          {locale === "zh" ? "在 Spotify 手机应用中播放并打开「正在播放」。如果歌手提供了 Canvas，可在此观看。MotionCover 不提供原版文件下载。" :
            "Play this track in the Spotify mobile app and open Now Playing to see the artist’s Canvas, if available. Original videos cannot be downloaded here."}
        </p>
        <Link className="mt-6 block text-center rounded-full bg-emerald-400 text-black font-semibold p-3" href={withLocalePathname("/spotify-canvas/maker",locale)}>
          {locale === "zh" ? "用自己的素材制作 Canvas" : "Make a Canvas with your own media"} →
        </Link>
      </div>
    </div>
  );
}

export default function CanvasPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pt-24 pb-12 px-4">
        <TrackSearch />
        <Suspense fallback={<LoadingSpinner />}>
          <CanvasContent />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
