import { readFile, writeFile } from "node:fs/promises";
import {
  brunchLocales,
  buildPublishedBrunchMenus,
  visibleBrunchMenus,
  type PublishedBrunchMenu,
} from "../lib/published-brunch-menus.ts";

const snapshot = new URL("../data/published-brunch-menus.json", import.meta.url);

async function get(url: URL, timeout = 15_000) {
  const reply = await fetch(url, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(timeout),
  });
  if (!reply.ok) throw new Error(`${url.pathname} HTTP ${reply.status}`);
  return reply;
}

function htmlEscape(text: string) {
  return text.replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" })[char]!,
  );
}

async function verify(previous: PublishedBrunchMenu[]) {
  const site = process.env.BRUNCH_SITE_URL ?? "https://kahvilathefrench.cafe";
  const expected = visibleBrunchMenus(previous);
  await Promise.all(brunchLocales.map(async (locale) => {
    const path = `/${locale}/${locale === "fi" ? "brunssi" : "brunch"}`;
    const html = await (await get(new URL(path, site))).text();
    const served = [...html.matchAll(/<(article|details)\b[^>]*\bdata-brunch-menu-date="(\d{4}-\d{2}-\d{2})"[^>]*>(.*?)<\/\1>/gs)];
    const correct = served.length === expected.length && expected.every((menu, index) =>
      served[index][2] === menu.date && menu.items[locale].every(({ id, name }) =>
        served[index][3].includes(`data-brunch-item-id="${htmlEscape(id)}">${htmlEscape(name)}`),
      ),
    );
    if (!correct) throw new Error(`Unexpected deployed menu at ${path}`);
  }));
  // A slow reservation endpoint must be reported separately from menu deployment.
  try {
    const result = await (await get(new URL("/api/brunch/dates", site), 27_000)).json();
    if (result?.ok !== true || !Array.isArray(result.items)) throw new Error("Invalid dates response");
    console.log(JSON.stringify({ menuVerified: true, bookingDates: result.items.length }));
  } catch (error) {
    console.log(JSON.stringify({ menuVerified: true, reservationReadError: String(error) }));
  }
}

async function main() {
  const previous = JSON.parse(await readFile(snapshot, "utf8")) as PublishedBrunchMenu[];
  if (process.argv.includes("--verify")) return verify(previous);

  const base = process.env.BRUNCH_SOURCE_URL;
  if (!base) throw new Error("Configure BRUNCH_SOURCE_URL with the ToqueHub origin.");
  const source = await Promise.all(brunchLocales.map(async (locale) => {
    const url = new URL("/api/public/v1/reservations/offers/brunch", base);
    url.searchParams.set("locale", locale);
    return (await get(url)).json();
  }));
  const [fr, en, fi] = source;
  const next = buildPublishedBrunchMenus({ fr, en, fi }, previous);
  const changed = JSON.stringify(next) !== JSON.stringify(previous);
  if (changed) await writeFile(snapshot, JSON.stringify(next, null, 2) + "\n");
  console.log(JSON.stringify({ changed, dates: next.map(({ date }) => date) }));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Brunch sync failed");
  process.exitCode = 1;
});
