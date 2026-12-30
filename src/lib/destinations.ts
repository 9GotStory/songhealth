// A section page's destinations as cards (Feature 014 #420; spec #417 "The
// cards", decisions 4 to 8 and 14): /health's two areas (src/lib/health.ts) and /about's six
// sub-pages (src/lib/about.ts). Each card links to its destination, is named by its name and shows
// the lead that page opens with as its summary. /health's cards have a drawing (ServiceCard.astro;
// Feature 021 #708); /about's carry the icon the destination's page shows in its heading and their
// summary from `sm` (HomeServiceCard.astro, DestinationIcon.astro).

/** The icons on /about, by their Lucide names: each its page's heading icon, or `network`. */
export type DestinationIconName =
	"network" | "user-round" | "users-round" | "scroll-text" | "clipboard-list" | "chart-column";

/** One destination: its address, its name and the summary its card shows. */
export interface Destination {
	href: string;
	title: string;
	/** None where the destination gives none, such as an unpublished `organization` page. */
	summary?: string;
}

/** One of /about's destinations, with its icon. */
export interface AboutDestination extends Destination {
	icon: DestinationIconName;
}
