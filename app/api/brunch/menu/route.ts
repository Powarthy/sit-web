import { NextRequest, NextResponse } from "next/server";
import {
  BrunchContractError,
  buildBrunchMenuResponse,
} from "../../../../lib/brunch-widget";
import { toquehubReadJson } from "../../../../lib/toquehub-fetch";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const date = request.nextUrl.searchParams.get("date") || "";
    const locale = request.nextUrl.searchParams.get("locale") || "fr";
    const response = await toquehubReadJson(
      `/api/public/v1/reservations/offers/brunch?locale=${encodeURIComponent(locale)}`,
    );
    const offer = response.data;
    if (!response.ok) {
      return NextResponse.json(offer ?? { ok: false }, {
        status: response.status,
      });
    }
    if (!offer) throw new Error("invalid_offer");
    return NextResponse.json(buildBrunchMenuResponse(offer, date, locale));
  } catch (error) {
    if (error instanceof BrunchContractError) {
      return NextResponse.json(
        { ok: false, error: error.code },
        { status: 502 },
      );
    }
    return NextResponse.json(
      { ok: false, error: "toquehub_unavailable" },
      { status: 503 },
    );
  }
}
