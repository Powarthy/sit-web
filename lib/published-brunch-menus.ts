import {
  BrunchContractError,
  buildBrunchDatesResponse,
  buildBrunchMenuResponse,
  type BrunchLocale,
} from "./brunch-widget.ts";

export const brunchLocales = ["fr", "en", "fi"] as const;
const publicationDelay = 60 * 60 * 1000;

type MenuItem = ReturnType<typeof buildBrunchMenuResponse>["items"][number];
export type PublishedBrunchMenu = {
  date: string;
  startsAt: string;
  endsAt: string;
  items: Record<BrunchLocale, MenuItem[]>;
};

type BrunchSource = {
  dates?: Array<{
    date: string;
    occurrences?: Array<{ startsAt: string; endsAt: string }>;
  }>;
};

export function visibleBrunchMenus(menus: PublishedBrunchMenu[], now = Date.now()) {
  return menus.filter((menu) => now < Date.parse(menu.endsAt) + publicationDelay);
}

export function buildPublishedBrunchMenus(
  source: Record<BrunchLocale, unknown>,
  previous: PublishedBrunchMenu[],
  now = Date.now(),
): PublishedBrunchMenu[] {
  const summaries = brunchLocales.map((locale) => buildBrunchDatesResponse(source[locale]));
  const [reference] = summaries;
  const dates = reference.items.map(({ date }) => date).sort();
  if (new Set(dates).size !== dates.length || summaries.some(
    ({ offer, items }) => offer.id !== reference.offer.id ||
      JSON.stringify(items.map(({ date }) => date).sort()) !== JSON.stringify(dates),
  )) throw new BrunchContractError("INCONSISTENT_LOCALIZED_DATES");

  // Once a service starts, the public API can stop listing it. Keep its menu
  // until one hour after the last known service rather than rotating at opening.
  const inProgress = visibleBrunchMenus(previous, now).filter(
    ({ startsAt }) => Date.parse(startsAt) <= now,
  );
  const pending = new Map(inProgress.map((menu) => [menu.date, menu]));
  const rawDates = (source.fr as BrunchSource).dates ?? [];
  if (rawDates.length !== dates.length) throw new BrunchContractError("INVALID_SOURCE_DATES");

  for (const date of dates) {
    const occurrences = rawDates.find((entry) => entry.date === date)?.occurrences ?? [];
    const starts = occurrences.map(({ startsAt }) => Date.parse(startsAt));
    const ends = occurrences.map(({ endsAt }) => Date.parse(endsAt));
    if (!occurrences.length || starts.some((start, index) =>
      !Number.isFinite(start) || !Number.isFinite(ends[index]) || start >= ends[index],
    )) throw new BrunchContractError("INVALID_SERVICE_HOURS");

    const menus = brunchLocales.map((locale) => buildBrunchMenuResponse(source[locale], date, locale));
    const [french, english, finnish] = menus;
    const signature = (menu: typeof french) => JSON.stringify({
      id: menu.menu?.id,
      items: menu.items.map(({ id, category }) => [id, category]).sort(),
    });
    if (menus.some((menu) => signature(menu) !== signature(french))) {
      throw new BrunchContractError("INCONSISTENT_LOCALIZED_MENU");
    }
    if (!french.items.length) continue;

    const current = pending.get(date);
    const startsAt = Math.min(...starts, current ? Date.parse(current.startsAt) : Infinity);
    const endsAt = Math.max(...ends, current ? Date.parse(current.endsAt) : -Infinity);
    if (endsAt + publicationDelay <= now) continue;
    pending.set(date, {
      date,
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
      items: { fr: french.items, en: english.items, fi: finnish.items },
    });
  }

  return [...pending.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
}
