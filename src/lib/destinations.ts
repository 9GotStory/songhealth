// A section page's destinations as cards (Feature 014 #420; spec #417 "The cards", decisions 4 to 8
// and 14): /health's two areas (src/lib/health.ts) and /about's six sub-pages (src/lib/about.ts).
// Each card (ServiceCard.astro) links to its destination, is named by its name and shows the lead
// that page opens with as its summary.

/** One destination: its address, its name and the summary its card shows. */
export interface Destination {
	href: string;
	title: string;
	/** None where the destination gives none, such as an unpublished `organization` page. */
	summary?: string;
}

/** The six tints a card's ground can start from (ServiceCard.astro). */
export type CardTint = "mint" | "sky" | "peach" | "blue" | "sun" | "sage";
