import menus from "../data/published-brunch-menus.json";
import type { Locale } from "../data/site-content";
import { visibleBrunchMenus, type PublishedBrunchMenu } from "../lib/published-brunch-menus";

const copy = {
  fr: { title: "Menu du brunch", pending: "Le prochain menu sera publié ici.", drinks: "Boissons", sweet: "Sucré", savory: "Salé", dateLocale: "fr-FR" },
  en: { title: "Brunch menu", pending: "The next menu will be published here.", drinks: "Drinks", sweet: "Sweet", savory: "Savory", dateLocale: "en-GB" },
  fi: { title: "Brunssimenu", pending: "Seuraava menu julkaistaan täällä.", drinks: "Juomat", sweet: "Makea", savory: "Suolainen", dateLocale: "fi-FI" },
};

export default function PublishedBrunchMenus({ locale }: { locale: Locale }) {
  const labels = copy[locale];
  const formatDate = new Intl.DateTimeFormat(labels.dateLocale, {
    weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Helsinki",
  });
  const upcoming = visibleBrunchMenus(menus as PublishedBrunchMenu[]);
  return (
    <div className="mt-6 space-y-5 border border-white/10 p-5 text-center">
      <h2 id="brunch-menus" className="font-serif text-3xl text-white">{labels.title}</h2>
      {!upcoming.length ? <p className="text-white/65">{labels.pending}</p> : null}
      {upcoming.map(({ date, items }, index) => (
        <details key={date} data-brunch-menu-date={date} open={index === 0} className="border-t border-white/10 pt-4">
          <summary className="cursor-pointer font-serif text-xl text-white">
            <time dateTime={date}>{formatDate.format(new Date(date))}</time>
          </summary>
          <div className="space-y-5 pt-4">
            {(["drinks", "sweet", "savory"] as const).map((category) => {
              const dishes = items[locale].filter((item) => item.category === category);
              if (!dishes.length) return null;
              return (
                <div key={category}>
                  <h3 className="mb-2 text-xs font-medium uppercase tracking-[0.24em] text-gold">{labels[category]}</h3>
                  <ul className="space-y-2 font-medium text-white">
                    {dishes.map(({ id, name, description }) => (
                      <li key={id} data-brunch-item-id={id}>
                        {name}{description ? <p className="text-sm text-white/65">{description}</p> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </details>
      ))}
    </div>
  );
}
