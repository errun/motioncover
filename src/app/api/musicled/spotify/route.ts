import { NextRequest } from "next/server";
import { extractTrackId } from "@/features/spotify-core";
import { getTrackInfo } from "@/services/spotifyService";

export async function GET(request: NextRequest) {
  const link = request.nextUrl.searchParams.get("link");
  if (!link) {
    return Response.json({ error: "Missing link parameter" }, { status: 400 });
  }

  const trackId = extractTrackId(link);
  if (!trackId) {
    return Response.json({ error: "Invalid Spotify link" }, { status: 400 });
  }

  const track = await getTrackInfo(trackId);
  if (!track?.albumArt) {
    return Response.json({ error: "Spotify cover unavailable" }, { status: 502 });
  }
  return Response.json({ ...track, previewUrl: track.previewUrl ?? null });
}
