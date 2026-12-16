import type { TrackInfo } from "./spotifyService";

type Entity = {
  id: string;
  name: string;
  duration?: number;
  artists?: { name: string; uri: string }[];
  visualIdentity?: { image?: { url: string; maxHeight: number }[] };
  audioPreview?: { url: string };
  trackList?: { uri: string; title: string; subtitle: string }[];
};

// Only read the public player metadata. Never serve player HTML or session data.
async function readEmbed(type: "track" | "playlist", id: string): Promise<Entity | null> {
  if (!/^[a-zA-Z0-9]{22}$/.test(id)) return null;
  try {
    const res = await fetch("https://open.spotify.com/embed/" + type + "/" + id, {
      signal: AbortSignal.timeout(4500), next: { revalidate: 1800 },
    });
    if (!res.ok) return null;
    const json = (await res.text()).match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
    const entity = json && JSON.parse(json)?.props?.pageProps?.state?.data?.entity;
    return entity?.id === id && entity.name ? entity : null;
  } catch { return null; }
}

export async function embeddedTrack(trackId: string): Promise<TrackInfo | null> {
  const item = await readEmbed("track", trackId);
  if (!item?.artists?.length) return null;
  const artistId = item.artists[0].uri?.split(":").pop();
  const albumArt = item.visualIdentity?.image?.sort((a,b) => b.maxHeight - a.maxHeight)[0]?.url;
  return {
    trackId, name: item.name, artists: item.artists.map(a => a.name), artistId,
    artistUrl: artistId ? "https://open.spotify.com/artist/" + artistId : undefined,
    album: "", albumArt, durationMs: item.duration ?? 0,
    spotifyUrl: "https://open.spotify.com/track/" + trackId,
    previewUrl: item.audioPreview?.url,
  };
}

export const globalChart = "37i9dQZEVXbMDoHDwVN2tF";
export async function playlistTracks(id: string) {
  const playlist = await readEmbed("playlist", id);
  return (playlist?.trackList || []).filter(row => /^spotify:track:[a-zA-Z0-9]{22}$/.test(row.uri)).map(row => ({
    id: row.uri.slice(14), name: row.title, artists: row.subtitle.split(/,\s*/),
    album: "", spotifyUrl: "https://open.spotify.com/track/" + row.uri.slice(14),
  }));
}
