import type { Locale } from "../data/site-content";
import type { PublishedBrunchMenu } from "../lib/published-brunch-menus";

export type LocalizedBrunchMenu = {
  date: string;
  items: PublishedBrunchMenu["items"][Locale];
};

const copy = {
  fr: { title: "Menu du brunch", pending: "Le menu de cette date sera publié ici.", drinks: "Boissons", sweet: "Sucré", savory: "Salé" },
  en: { title: "Brunch menu", pending: "The menu for this date will be published here.", drinks: "Drinks", sweet: "Sweet", savory: "Savory" },
  fi: { title: "Brunssimenu", pending: "Tämän päivän menu julkaistaan täällä.", drinks: "Juomat", sweet: "Makea", savory: "Suolainen" },
};

export default function PublishedBrunchMenus({
  locale,
  menus,
  selectedDate,
}: {
  locale: Locale;
  menus: LocalizedBrunchMenu[];
  selectedDate: string;
}) {
  const labels = copy[locale];
  const hasSelectedMenu = menus.some(({ date }) => date === selectedDate);

  return (
    <div className="mt-6 space-y-5 border border-white/10 p-5 text-center">
      <h2 id="brunch-menus" className="font-serif text-3xl text-white">{labels.title}</h2>
      {!hasSelectedMenu ? <p className="text-white/65">{labels.pending}</p> : null}
      {menus.map(({ date, items }) => (
        <article key={date} data-brunch-menu-date={date} hidden={date !== selectedDate}>
          <div className="space-y-5">
            {(["drinks", "sweet", "savory"] as const).map((category) => {
              const dishes = items.filter((item) => item.category === category);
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
        </article>
      ))}
    </div>
  );
}
