import { NextRequest, NextResponse } from "next/server";
import { getClientCredentialsToken } from "@/features/spotify-core";
import { globalChart, playlistTracks } from "@/services/spotifyEmbed";

async function fromPlaylists(query: string, limit: number, type: string, upstream: number) {
  const lists = await Promise.all([globalChart, "37i9dQZF1DX7iB3RCnBnN4", "37i9dQZF1DXcBWIGoYBM5M"].map(playlistTracks));
  const items = lists.flat();
  if (!items.length || query.startsWith("genre:")) {
    return NextResponse.json({ error: "Spotify unavailable", tracks: [], artists: [] }, { status: 503 });
  }
  const normalize = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  const terms = normalize(query).split(/\s+/);
  const matches = (s: string) => terms.every(term => normalize(s).includes(term));
  const unique = [...new Map(items.map(t => [t.id, t])).values()];
  const tracks = type.includes("track") ? unique.filter(t => matches([t.name, ...t.artists].join(" "))).slice(0, limit) : [];
  const names = [...new Set(items.flatMap(t => t.artists))];
  const artists = type.includes("artist") ? names.filter(matches).slice(0, limit).map(name => ({
    id: "search-" + name, name, spotifyUrl: "https://open.spotify.com/search/" + encodeURIComponent(name) + "/artists",
  })) : [];
  return NextResponse.json({ source: "playlists", upstream, artists, tracks });
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  if (params.get("chart") === "global") {
    const tracks = await playlistTracks(globalChart);
    return NextResponse.json({ source: "global", tracks, artists: [] }, { status: tracks.length ? 200 : 503 });
  }
  const query = params.get("q")?.trim();
  if (!query || query.length > 200) {
    return NextResponse.json({ error: "Enter a song or artist" }, { status: 400 });
  }
  const type = ["track", "artist"].includes(params.get("type") || "") ? params.get("type")! : "artist,track";
  const limit = Math.min(10, Math.max(1, parseInt(params.get("limit") || "10", 10) || 10));
  const fallback = (status: number) => fromPlaylists(query, limit, type, status);
  try {
    const accessToken = await getClientCredentialsToken();
    if (!accessToken) return fallback(503);
    const search = new URLSearchParams({ q: query, type, market: "US", limit: String(limit) });
    const response = await fetch("https://api.spotify.com/v1/search?" + search, {
      headers: { Authorization: "Bearer " + accessToken },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return fallback(response.status);
    const data = await response.json();
    if (!data.artists && !data.tracks) return fallback(502);
    const results = {
      source: "spotify",
      artists: data.artists?.items?.filter(Boolean).map((artist: {
        id: string;
        name: string;
        images: { url: string }[];
        followers: { total: number };
        genres: string[];
        external_urls: { spotify: string };
      }) => ({
        id: artist.id,
        name: artist.name,
        image: artist.images?.[0]?.url,
        followers: artist.followers?.total ?? 0,
        genres: artist.genres,
        spotifyUrl: artist.external_urls?.spotify,
      })) || [],
      tracks: data.tracks?.items?.filter(Boolean).map((track: {
        id: string;
        name: string;
        artists: { name: string }[];
        album: { name: string; images: { url: string }[] };
        external_urls: { spotify: string };
        preview_url: string | null;
      }) => ({
        id: track.id,
        name: track.name,
        artists: track.artists.map((a) => a.name),
        album: track.album.name,
        albumArt: track.album.images?.[0]?.url,
        spotifyUrl: track.external_urls?.spotify,
        previewUrl: track.preview_url,
      })) || [],
    };

    return NextResponse.json(results);
  } catch { return fallback(502); }
}

