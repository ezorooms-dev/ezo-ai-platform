import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const photoName = req.nextUrl.searchParams.get("name") || "";
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey || !photoName || !photoName.startsWith("places/")) {
    return NextResponse.json({ error: "Invalid photo request." }, { status: 400 });
  }

  try {
    const mediaUrl = `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=1200&key=${encodeURIComponent(
      apiKey
    )}`;
    const upstream = await fetch(mediaUrl, { redirect: "follow" });

    if (!upstream.ok) {
      return NextResponse.json({ error: "Photo fetch failed." }, { status: 502 });
    }

    const contentType = upstream.headers.get("content-type") || "image/jpeg";
    const buffer = await upstream.arrayBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to load hotel photo." }, { status: 500 });
  }
}
