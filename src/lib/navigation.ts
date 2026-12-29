// Songhealth site navigation (Feature 003 #52, #86; Feature 021 #693): the main navigation the page
// shell renders on every page, and the breadcrumb of each inner page. The module imports no runtime
// module, so node:test checks it directly.
//
// - MAIN_NAVIGATION is `03` §2 in order: six entries, each with the pages under it, and ITA last.
//   The menu's panel shows both (#693 comments 8097453330 and 8097722788). Each page names the
//   section it belongs to, and the shell marks that entry as current. The section is declared by
//   the page, not derived from URL segments (`03` §14). About, Services, Health Information and ITA
//   take their address, About and Health Information their title and ITA its label, from the
//   constants their own modules export.
// - หน้าแรก is no entry: the header's emblem and name lead to the Homepage.
// - The `03` §2 utility items are the shell's own links: ค้นหา in the header, and ติดต่อเรา at the
//   foot of the menu's panel.
// - The breadcrumb leads with หน้าแรก and the page's section, so no page writes them (`03` §14).
//   EmDash 1.1.0 builds and renders none; its page context only carries a trail for SEO plugins
//   (docs/agents/emdash-1.1.0.md "Head, settings, sitemap").
import {
	ABOUT_PATH,
	ABOUT_TITLE,
	LEADERSHIP_PAGE,
	ORGANIZATION_PATH,
	PERSONNEL_PAGE,
} from "./about.ts";
import {
	ANNOUNCEMENTS_PATH,
	PROCUREMENT_TYPE,
	announcementListPath,
} from "./announcement-types.ts";
import {
	HEALTH_CONTENT_PATH,
	HEALTH_CONTENT_TITLE,
	HEALTH_PATH,
	HEALTH_REPORTS_PATH,
	HEALTH_REPORTS_TITLE,
	HEALTH_TITLE,
} from "./health.ts";
import { ITA_LABEL, ITA_PATH } from "./ita.ts";
import { SERVICES_PATH, SERVICES_TITLE } from "./service-catalog.ts";

export const MAIN_NAVIGATION = [
	{
		section: "about",
		label: ABOUT_TITLE,
		href: ABOUT_PATH,
		pages: [
			{ label: "โครงสร้างองค์กร", href: ORGANIZATION_PATH },
			{ label: LEADERSHIP_PAGE.title, href: LEADERSHIP_PAGE.path },
			{ label: PERSONNEL_PAGE.title, href: PERSONNEL_PAGE.path },
			{ label: "นโยบาย แผน และผลการดำเนินงาน", href: ABOUT_PATH },
		],
	},
	{
		section: "news",
		label: "ข่าวสาร",
		href: "/news",
		pages: [
			{ label: "ข่าวประชาสัมพันธ์", href: "/news" },
			{ label: "กิจกรรม", href: "/activities" },
			{ label: "ประกาศ", href: ANNOUNCEMENTS_PATH },
			{ label: "จัดซื้อจัดจ้าง", href: announcementListPath(PROCUREMENT_TYPE) },
		],
	},
	{
		section: "services",
		label: SERVICES_TITLE,
		href: SERVICES_PATH,
		pages: [
			{ label: "บริการทั้งหมด", href: SERVICES_PATH },
			{ label: "สถานบริการสุขภาพ", href: "/health-services" },
			{ label: "ร้องเรียน ชมเชย เสนอแนะ", href: "/contact/feedback" },
		],
	},
	{
		section: "health",
		label: HEALTH_TITLE,
		href: HEALTH_PATH,
		pages: [
			{ label: HEALTH_CONTENT_TITLE, href: HEALTH_CONTENT_PATH },
			{ label: HEALTH_REPORTS_TITLE, href: HEALTH_REPORTS_PATH },
			{ label: "ข่าวสุขภาพ", href: "/news/health" },
		],
	},
	{
		section: "documents",
		label: "เอกสารเผยแพร่",
		href: "/documents",
		pages: [{ label: "เอกสารทั้งหมด", href: "/documents" }],
	},
	{
		section: "ita",
		label: ITA_LABEL,
		href: ITA_PATH,
		pages: [{ label: "การประเมินคุณธรรมและความโปร่งใส", href: ITA_PATH }],
	},
] as const;

export type NavigationSection = (typeof MAIN_NAVIGATION)[number]["section"];

/** One step of the breadcrumb. */
export interface Crumb {
	label: string;
	/** The crumb's address; the current page, last, has none. */
	href?: string;
}

/** The breadcrumb's first step, on every page that has one. */
const HOME: Crumb = { label: "หน้าแรก", href: "/" };

/**
 * The `aria-current` value of a main-navigation item: "page" on the section's
 * own landing page, "true" elsewhere in the section, and none outside it.
 */
export function currentMark(
	item: (typeof MAIN_NAVIGATION)[number],
	section: NavigationSection | undefined,
	pathname: string,
): "page" | "true" | undefined {
	if (item.section !== section) return undefined;
	return pathname === item.href ? "page" : "true";
}

/**
 * An inner page's breadcrumb, root first: หน้าแรก, the page's section when it has one, then the
 * page's own `crumbs`, which end with its title. The last crumb is the current page and has no
 * address, so a section's landing page, which has no crumbs of its own, ends at the section.
 */
export function breadcrumbTrail(section: NavigationSection | undefined, crumbs: Crumb[]): Crumb[] {
	const trail: Crumb[] = [
		HOME,
		...MAIN_NAVIGATION.filter((item) => item.section === section),
		...crumbs,
	];
	return trail.map(({ label, href }, index) =>
		index === trail.length - 1 ? { label } : { label, href },
	);
}
