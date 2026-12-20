import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { validatePlanningHours, writeToqueHubHours } from "../../../../lib/planning-hours";
import type { PlanningHoursPayload } from "../../../../lib/planning-hours";
import { validatePlanningPayload } from "../../../../lib/planning-highlights";

const clockTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export async function POST(request: Request) {
  const expected = process.env.TOQUEHUB_HOURS_SYNC_TOKEN;
  if (!expected) return NextResponse.json({ error: "Sync unavailable" }, { status: 503 });

  const header = /^Bearer (\S+)$/i.exec(request.headers.get("authorization") ?? "");
  const token = Buffer.from(header?.[1] ?? "");
  const secret = Buffer.from(expected);
  if (token.length !== secret.length || !timingSafeEqual(token, secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let payload: PlanningHoursPayload;
  try {
    payload = (await request.json()) as PlanningHoursPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const valid = validatePlanningHours(payload);
  if (!valid.isValid || payload.days.length < 7 || payload.days.length > 90) {
    return NextResponse.json({ error: "Invalid hours snapshot" }, { status: 400 });
  }
  if (payload.highlights !== undefined && (!Array.isArray(payload.highlights) ||
      payload.highlights.length > 500 || !validatePlanningPayload({
        generatedAt: payload.generatedAt,
        highlights: payload.highlights,
      }).isValid)) {
    return NextResponse.json({ error: "Invalid highlights snapshot" }, { status: 400 });
  }

  const firstDay = new Date(`${payload.days[0].date}T00:00:00Z`).getTime();
  const age = Date.now() - Date.parse(payload.generatedAt);
  if (!Number.isFinite(firstDay) || age < -300_000 || age > 3_600_000) {
    return NextResponse.json({ error: "Invalid snapshot timestamp" }, { status: 400 });
  }
  const days = payload.days.every((day, index) => {
    const date = new Date(firstDay + index * 86_400_000);
    if (date.toISOString().slice(0, 10) !== day.date || weekdays[date.getUTCDay()] !== day.weekday) {
      return false;
    }
    if (!day.isOpen) return day.openTime === null && day.closeTime === null;
    return typeof day.openTime === "string" && typeof day.closeTime === "string" &&
      clockTime.test(day.openTime) && clockTime.test(day.closeTime) && day.openTime < day.closeTime;
  });
  if (!days) return NextResponse.json({ error: "Invalid hours or date sequence" }, { status: 400 });

  await writeToqueHubHours(payload);
  return NextResponse.json({ status: "ok", count: payload.days.length });
}
