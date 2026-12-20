import { ArrowUpRight } from "lucide-react";
import { SHOPS } from "@/config/shops";
import { settingsApi } from "@/lib/api";

export function ShopLinks() {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1 text-caption">
      {SHOPS.map(({ name, url }) => (
        <a
          key={url}
          href={url}
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 whitespace-nowrap text-fg-2 hover:text-fg-1 hover:underline underline-offset-2"
          onClick={(event) => {
            event.preventDefault();
            void settingsApi.openExternal(url).catch(() => undefined);
          }}
          onAuxClick={(event) => event.preventDefault()}
        >
          {name}
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </a>
      ))}
    </span>
  );
}
