// The About section (Feature 003 #60, #61; spec #51 "Public reads" (About), `01` §3, `03` §5 and
// §14).
//
// /about is the office information page. It links to every About sub-page in `01` §3 order.
// Leadership and Personnel list the publicly visible Personnel (src/lib/personnel-directory.ts).
// Policies, Plans and Results list the Documents of one Document Type each: the reference terms
// `policy`, `plan` and `result` that the model-update step adds (scripts/model-update.mjs).

import type { CardTint, Destination } from "./destinations";
import type { DrawingName } from "./drawing-choice";

/** The About section's own title, its main-navigation label. */
export const ABOUT_TITLE = "เกี่ยวกับเรา";

export const ABOUT_PATH = "/about";

/** Where the reserved Basic Page `organization` renders (src/lib/basic-pages.ts). */
export const ORGANIZATION_PATH = "/about/organization";

/** What a card on /about shows beside its page's name and summary (ServiceCard.astro). */
interface CardLook {
	drawing: DrawingName;
	tint: CardTint;
}

/** One of /about's cards. */
interface AboutDestination extends Destination, CardLook {}

/**
 * An About sub-page that lists records: its address, how it reads, its card's look on /about and
 * the drawings at the top corners of its hero without a card (Feature 021 #712; spec #692 "About").
 */
interface AboutListPage extends CardLook {
	path: string;
	title: string;
	lead: string;
	around: { topLeft: DrawingName; topRight: DrawingName };
}

export const LEADERSHIP_PAGE: AboutListPage = {
	path: "/about/leadership",
	title: "ผู้บริหาร",
	lead: "ผู้บริหารของสำนักงานสาธารณสุขอำเภอสอง",
	drawing: "people",
	tint: "sky",
	around: { topLeft: "people", topRight: "heart" },
};

export const PERSONNEL_PAGE: AboutListPage = {
	path: "/about/personnel",
	title: "บุคลากร",
	lead: "บุคลากรของสำนักงานสาธารณสุขอำเภอสอง แยกตามหน่วยงาน",
	drawing: "care",
	tint: "peach",
	around: { topLeft: "people", topRight: "care" },
};

/** An About Document page: an About list page of one Document Type, by term slug. */
export interface AboutDocumentList extends AboutListPage {
	type: string;
}

export const ABOUT_DOCUMENT_LISTS = {
	policies: {
		path: "/about/policies",
		type: "policy",
		title: "นโยบาย",
		lead: "เอกสารนโยบายของสำนักงานสาธารณสุขอำเภอสอง",
		drawing: "shield",
		tint: "sun",
		around: { topLeft: "shield", topRight: "document" },
	},
	plans: {
		path: "/about/plans",
		type: "plan",
		title: "แผนงาน",
		lead: "เอกสารแผนงานของสำนักงานสาธารณสุขอำเภอสอง",
		drawing: "document",
		tint: "mint",
		around: { topLeft: "document", topRight: "folder" },
	},
	results: {
		path: "/about/results",
		type: "result",
		title: "ผลการดำเนินงาน",
		lead: "เอกสารผลการดำเนินงานของสำนักงานสาธารณสุขอำเภอสอง",
		drawing: "folder",
		tint: "blue",
		around: { topLeft: "folder", topRight: "ita" },
	},
} as const satisfies Record<string, AboutDocumentList>;

/**
 * /about's cards, one to every About sub-page in `01` §3 order (Feature 014 #420; spec #417
 * decision 5; Feature 021 #712): each list page with its lead, and first โครงสร้างองค์กร with the
 * published `organization` Basic Page's summary, none while that page is not published or gives
 * none. Each About sub-page shows the same list as chips (AboutHero.astro).
 */
export function aboutDestinations(organizationSummary?: string): AboutDestination[] {
	const summary = organizationSummary?.trim() ? organizationSummary : undefined;
	return [
		{
			href: ORGANIZATION_PATH,
			title: "โครงสร้างองค์กร",
			drawing: "station",
			tint: "sage",
			summary,
		},
		...[LEADERSHIP_PAGE, PERSONNEL_PAGE, ...Object.values(ABOUT_DOCUMENT_LISTS)].map(
			({ path, title, drawing, tint, lead }) => ({
				href: path,
				title,
				drawing,
				tint,
				summary: lead,
			}),
		),
	];
}
