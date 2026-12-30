// Which drawing a Service card and a Quick Access tile show (Feature 021 #695; spec #692 "New
// rules" 7, confirmations 3 and 4; the two tables of #692 comment 8063394880). A drawing is one of
// src/components/drawings, by its name (ChosenDrawing.astro). The module imports nothing that needs
// the runtime, so node:test checks it directly.

import { isExternalHref } from "./links.ts";

/**
 * The drawing of each icon name staff choose in the Service editor (Product Owner, 2026-11-12: #248
 * comment 6826430670). The name is the stored value, and the set is the Service `icon` field's
 * options in seed/seed.json, in the same order: EmDash 1.1.0 lists a choice field's values as they
 * are stored, without a picture or a separate label (docs/agents/emdash-1.1.0.md "Admin input").
 */
const BY_ICON_NAME = {
	มือประคองหัวใจ: "care",
	ข้อความแจ้งเตือน: "complaint",
	ตาชั่ง: "scale",
	หลอดไฟ: "bulb",
	เครื่องหมายคำถาม: "question",
	หัวใจและชีพจร: "heart",
	ใบไม้: "leaf",
	เม็ดยา: "pill",
	เอกสาร: "document",
	กลุ่มคน: "people",
	ลูกโลก: "globe",
	เข็มฉีดยา: "syringe",
	โล่: "shield",
	หูฟังแพทย์: "stethoscope",
	เด็กเล็ก: "baby",
	โทรศัพท์: "phone",
	แผ่นรายการ: "clipboard",
	โทรโข่ง: "megaphone",
} as const;

/** The drawing of a Service without a choice, or whose stored name the set has lost since. */
const STANDARD = "care";

/** The drawing of each section of the site, for its address and every address under it. */
const BY_SECTION = [
	["/ita", "ita"],
	["/documents", "folder"],
	["/announcements", "megaphone"],
	["/news", "news"],
	["/activities", "camera"],
	["/services", "care"],
	["/health-services", "station"],
	["/health/content", "book"],
	["/health/reports", "chart"],
	["/about", "people"],
	["/contact/feedback", "complaint"],
] as const;

/** The drawing of a page whose address alone counts, not those under it. */
const BY_PAGE = { "/health": "heart", "/contact": "phone" } as const;

/** The Songhealth Data Center, a website of its own (spec #692 decision 10), and its drawing. */
const DATA_CENTER = { host: "songhealth-dc.pages.dev", drawing: "chart" } as const;

/** Any other page of the site, and any other website. */
const OTHER_PAGE = "document";
const OTHER_WEBSITE = "globe";

/** A drawing a card or a tile can show. */
export type DrawingName =
	| (typeof BY_ICON_NAME)[keyof typeof BY_ICON_NAME]
	| (typeof BY_SECTION)[number][1]
	| (typeof BY_PAGE)[keyof typeof BY_PAGE]
	| typeof DATA_CENTER.drawing;

/** The drawing of a Service whose stored icon name is `choice`. */
export function drawingForIcon(choice: string | null | undefined): DrawingName {
	const name = choice ?? "";
	return Object.hasOwn(BY_ICON_NAME, name)
		? BY_ICON_NAME[name as keyof typeof BY_ICON_NAME]
		: STANDARD;
}

/**
 * The drawing of a link to `href`, an address on the site or a full one, by the section it leads
 * to. `siteOrigin` tells a link on this site from another website's. An address counts as a
 * section's only when it is the section's own or continues it after a slash.
 */
export function drawingForDestination(href: string, siteOrigin: string): DrawingName {
	const { host, pathname } = new URL(href, siteOrigin);
	if (isExternalHref(href, siteOrigin)) {
		return host === DATA_CENTER.host ? DATA_CENTER.drawing : OTHER_WEBSITE;
	}
	const path = pathname.replace(/\/+$/, "");
	if (Object.hasOwn(BY_PAGE, path)) return BY_PAGE[path as keyof typeof BY_PAGE];
	const section = BY_SECTION.find(([at]) => path === at || path.startsWith(`${at}/`));
	return section?.[1] ?? OTHER_PAGE;
}
