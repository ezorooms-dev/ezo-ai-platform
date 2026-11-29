import { NextRequest, NextResponse } from "next/server";

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x27;/g, "'");
}

function extractMeta(html: string, attr: string, value: string): string {
  const regex = new RegExp(
    `<meta[^>]+${attr}=["']${value}["'][^>]+content=["']([^"']+)["']`,
    "i"
  );
  const reverseRegex = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+${attr}=["']${value}["']`,
    "i"
  );
  const match = html.match(regex) || html.match(reverseRegex);
  return match?.[1] ? decodeHtmlEntities(match[1].trim()) : "";
}

function extractNameFromMapsUrl(rawUrl: string): {
  name: string;
  city: string;
  address: string;
} {
  try {
    const decoded = decodeURIComponent(rawUrl);
    const placeMatch = decoded.match(/\/maps\/place\/([^/@?]+)/i);
    if (placeMatch && placeMatch[1]) {
      const cleaned = placeMatch[1].replace(/\+/g, " ").trim();
      const parts = cleaned.split(",").map((p) => p.trim()).filter(Boolean);
      return {
        name: parts[0] || cleaned,
        city: parts.length >= 3 ? parts[parts.length - 3] : parts[1] || "",
        address: cleaned,
      };
    }
    const qMatch = decoded.match(/[?&](?:q|query)=([^&]+)/i);
    if (qMatch && qMatch[1]) {
      const cleaned = qMatch[1].replace(/\+/g, " ").trim();
      const parts = cleaned.split(",").map((p) => p.trim()).filter(Boolean);
      return {
        name: parts[0] || cleaned,
        city: parts[1] || "",
        address: cleaned,
      };
    }
  } catch {
    // ignore malformed URL
  }
  return { name: "", city: "", address: "" };
}

async function resolveShortGoogleMapsLink(rawUrl: string): Promise<{
  finalUrl: string;
  ogTitle: string;
  ogDescription: string;
}> {
  try {
    const res = await fetch(rawUrl, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept-Language": "en-IN,en;q=0.9",
      },
    });
    const finalUrl = res.url || rawUrl;
    const html = await res.text();
    const ogTitle =
      extractMeta(html, "property", "og:title") ||
      extractMeta(html, "itemprop", "name");
    const ogDescription =
      extractMeta(html, "property", "og:description") ||
      extractMeta(html, "itemprop", "description");

    return { finalUrl, ogTitle, ogDescription };
  } catch {
    return { finalUrl: rawUrl, ogTitle: "", ogDescription: "" };
  }
}

export async function POST(req: NextRequest) {
  try {
    const { gmb_url } = (await req.json()) ?? {};
    if (!gmb_url || typeof gmb_url !== "string") {
      return NextResponse.json(
        { error: "Please paste a valid Google My Business or Google Maps link." },
        { status: 400 }
      );
    }

    const trimmed = gmb_url.trim();

    // 1. Follow maps.app.goo.gl / goo.gl/maps redirects on the server
    const resolved = await resolveShortGoogleMapsLink(trimmed);
    const parsedFromUrl = extractNameFromMapsUrl(resolved.finalUrl);

    // 2. Parse og:title (often "Hotel Name · Address") & og:description
    let bestName = parsedFromUrl.name;
    let bestAddress = parsedFromUrl.address;
    let bestCity = parsedFromUrl.city;
    let parsedRating: number | null = null;
    let parsedReviews = 0;

    if (resolved.ogTitle) {
      const titleParts = resolved.ogTitle
        .split("·")
        .map((p) => p.trim())
        .filter(Boolean);
      if (titleParts[0] && titleParts[0].toLowerCase() !== "google maps") {
        bestName = titleParts[0];
      }
      if (titleParts[1]) {
        bestAddress = titleParts.slice(1).join(", ");
        const addrParts = bestAddress
          .split(",")
          .map((p) => p.trim())
          .filter(Boolean);
        if (addrParts.length >= 3) {
          bestCity = addrParts[addrParts.length - 3];
        } else if (addrParts.length >= 2) {
          bestCity = addrParts[addrParts.length - 2];
        }
      }
    }

    const combinedMeta = `${resolved.ogTitle} ${resolved.ogDescription}`;
    const ratingMatch = combinedMeta.match(/([1-5]\.\d)\s*(?:★|stars?|\()/i);
    if (ratingMatch) {
      parsedRating = Number(ratingMatch[1]);
    }
    const reviewMatch = combinedMeta.match(/\(([\d,]+)\)/);
    if (reviewMatch) {
      parsedReviews = Number(reviewMatch[1].replace(/,/g, "")) || 0;
    }

    // 3. If GOOGLE_PLACES_API_KEY is configured, enrich with Google Places API (New)
    const apiKey = process.env.GOOGLE_PLACES_API_KEY;
    if (apiKey && (bestName || bestAddress)) {
      try {
        const searchQuery = [bestName, bestAddress].filter(Boolean).join(", ");
        const placesRes = await fetch(
          "https://places.googleapis.com/v1/places:searchText",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Goog-Api-Key": apiKey,
              "X-Goog-FieldMask":
                "places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.nationalPhoneNumber",
            },
            body: JSON.stringify({ textQuery: searchQuery }),
          }
        );

        if (placesRes.ok) {
          const data = await placesRes.json();
          const place = data?.places?.[0];
          if (place) {
            const formattedAddress: string = place.formattedAddress || bestAddress;
            const addrParts = formattedAddress
              .split(",")
              .map((s: string) => s.trim())
              .filter(Boolean);
            const guessedCity =
              addrParts.length >= 3
                ? addrParts[addrParts.length - 3]
                : bestCity;

            return NextResponse.json({
              source: "google_places_api",
              gmb_url: resolved.finalUrl,
              name: place.displayName?.text || bestName,
              city: guessedCity || "",
              address: formattedAddress,
              google_rating: place.rating ?? parsedRating,
              google_review_count: place.userRatingCount ?? parsedReviews,
              phone: place.nationalPhoneNumber || "",
            });
          }
        }
      } catch {
        // Fall through to resolved Google Maps metadata
      }
    }

    // 4. Return extracted Google Maps details (works even without API key)
    return NextResponse.json({
      source: "maps_link_resolver",
      gmb_url: resolved.finalUrl,
      name: bestName || "My Hotel Property",
      city: bestCity || "",
      address: bestAddress || "",
      google_rating: parsedRating,
      google_review_count: parsedReviews,
      note: bestName
        ? `Imported "${bestName}" directly from your Google Maps link. Review or edit any field below.`
        : "Could not read place name from this link—please edit the hotel details below or add GOOGLE_PLACES_API_KEY in Vercel.",
    });
  } catch (err) {
    console.error("POST /api/hotels/gmb-import error:", err);
    return NextResponse.json(
      { error: "Failed to read Google My Business link." },
      { status: 500 }
    );
  }
}
