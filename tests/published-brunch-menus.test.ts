import assert from "node:assert/strict";
import test from "node:test";
import {
  brunchLocales,
  buildPublishedBrunchMenus,
  visibleBrunchMenus,
  type PublishedBrunchMenu,
} from "../lib/published-brunch-menus.ts";

const months = ["2026-12-13", "2027-01-10", "2027-02-14", "2027-03-14"];
function source(dates: string[]) {
  const localized = (locale: string) => ({
    id: "brunch-id", slug: "brunch", currency: "EUR", pricePerPerson: 45,
    dates: dates.map((date) => ({
      date, slots: ["13:00"], occurrences: [{
        time: "13:00", startsAt: date + "T11:00:00Z", endsAt: date + "T12:30:00Z",
        menu: { id: date, items: [{
          id: "menu-item", publicDisplay: { complete: true, category: "sweet", name: date + " " + locale },
        }] },
      }],
    })),
  });
  return { fr: localized("fr"), en: localized("en"), fi: localized("fi") };
}

test("publishes the three nearest dates with all three localized menus", () => {
  const result = buildPublishedBrunchMenus(source(months), [], Date.parse("2026-12-03"));
  assert.deepEqual(result.map(({ date }) => date), months.slice(0, 3));
  assert.deepEqual(brunchLocales.map((locale) => result[0].items[locale][0].name),
    brunchLocales.map((locale) => months[0] + " " + locale));
});

test("keeps an ongoing brunch despite public booking closing and rotates one hour after the last service", () => {
  const previous = buildPublishedBrunchMenus(source(months), [], Date.parse("2026-12-03"));
  const upcoming = source(months.slice(1));
  assert.deepEqual(buildPublishedBrunchMenus(upcoming, previous, Date.parse("2026-12-13T13:29:59Z")),
    previous);
  const end = Date.parse("2026-12-13T13:30:00Z");
  assert.deepEqual(visibleBrunchMenus(previous, end), previous.slice(1));
  assert.deepEqual(buildPublishedBrunchMenus(upcoming, previous, end).map(({ date }) => date), months.slice(1));
});

test("preserves the prior snapshot on incomplete or inconsistent localized source reads", () => {
  const previous: PublishedBrunchMenu[] = buildPublishedBrunchMenus(source(months), [], Date.parse("2026-12-03"));
  const input = source(months);
  input.fi.dates.pop();
  assert.throws(() => buildPublishedBrunchMenus(input, previous), /INCONSISTENT_LOCALIZED_DATES/);
  const partialMenu = source(months);
  partialMenu.en.dates[0].occurrences[0].menu.items[0].publicDisplay.complete = false;
  assert.throws(() => buildPublishedBrunchMenus(partialMenu, previous, Date.parse("2026-12-03")),
    /INVALID_MENU_PUBLIC_CONTENT/);
  assert.equal(previous.length, 3);
});
