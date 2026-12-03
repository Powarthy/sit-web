import { NextResponse } from "next/server";
import { buildBrunchDatesResponse } from "../../../../lib/brunch-widget";
import { toquehubReadJson } from "../../../../lib/toquehub-fetch";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const response = await toquehubReadJson(
      "/api/public/v1/reservations/offers/brunch/availability",
    );
    const offer = response.data;
    if (!response.ok) {
      return NextResponse.json(offer ?? { ok: false }, {
        status: response.status,
      });
    }
    if (!offer) throw new Error("invalid_offer");
    return NextResponse.json(buildBrunchDatesResponse(offer));
  } catch {
    return NextResponse.json(
      { ok: false, error: "toquehub_unavailable" },
      { status: 503 },
    );
  }
}
