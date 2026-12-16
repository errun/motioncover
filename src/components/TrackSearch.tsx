"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { getLocaleFromPathname, withLocalePathname } from "@/i18n/routing";
import { extractTrackId, isSpotifyLink } from "@/features/spotify-core/linkResolver";

export default function TrackSearch() {
  const locale = getLocaleFromPathname(usePathname());
  const zh = locale === "zh";
  const router = useRouter();
  const [invalid, setInvalid] = useState(false);
  const label = zh ? "歌名、歌手或 Spotify 歌曲链接" : "Song, artist or Spotify track link";
  return (
    <form className="max-w-2xl mx-auto mb-8" onSubmit={event => {
      event.preventDefault();
      const query = String(new FormData(event.currentTarget).get("q") || "").trim();
      const id = extractTrackId(query);
      if (!query || (!id && isSpotifyLink(query))) { setInvalid(true); return; }
      setInvalid(false);
      router.push(id ? withLocalePathname("/canvas", locale) + "?link=" + id :
        withLocalePathname("/search", locale) + "?q=" + encodeURIComponent(query));
    }}>
      <div className="flex gap-2">
        <input type="search" required maxLength={200} name="q" aria-label={label} placeholder={label} autoComplete="off"
          onChange={() => setInvalid(false)}
          className="min-w-0 flex-1 rounded-full border border-white/20 bg-zinc-900 px-4 py-3 text-white text-sm" />
        <button className="rounded-full px-5 bg-[#1ed760] font-semibold text-black">{zh ? "搜索" : "Search"}</button>
      </div>
      {invalid && <p role="alert" className="mt-2 text-amber-300">
        {zh ? "请粘贴单首歌曲链接，或输入歌名。" : "Use a single Spotify track link or enter a song title."}
      </p>}
    </form>
  );
}
