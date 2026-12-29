// Announcements (#56; spec #51 "Public reads" (Announcements) and "Errors, redirects, preview and
// SEO").
//
// A citizen reads published Announcements at /announcements: the current ones first, then the
// closed ones, each newest first by announcement date, where an Announcement without one takes its
// place by its publication. An Announcement is current when it has no close date, or its close
// date is today or later in Bangkok. One with open or close dates states in text whether it is not
// open yet, open or closed (ยังไม่เปิด, เปิดอยู่, ปิดแล้ว), by the Bangkok day. Each Announcement's page
// at /announcements/{slug} shows its type, its announcement, open and close dates, its details and
// the Documents attached to it, each linking to its Document page. Drafts, unpublished and trashed
// Announcements never show, and attached Documents that are not published are left out. The list
// opens on the light hero, whose chips narrow it to one type (`?type=`), and shows its
// Announcements as date-tile rows in one panel (Feature 021 #702; `docs/design/DESIGN.md` §7.3 and
// §7.9). Fixtures are synthetic Announcements, Documents with synthetic PDF files and
// announcement_type terms, made through the native API and removed afterwards. The runtime may
// hold other Announcements (the demo dataset, the Product Owner's own), so assertions look only at
// this suite's uniquely titled fixtures. Close dates of "today" and "yesterday" are taken on the
// Bangkok calendar when a test starts, so a run across midnight in Bangkok can fail.
//
// Platform behaviour relied on (emdash 1.1.0):
// - POST …/publish accepts `publishedAt` to backdate a publication
//   (src/astro/routes/api/content/[collection]/[id]/publish.ts).
// - A reference field resolves a target only while it is published, in link order
//   (src/query.ts attachReferences, src/references/resolve.ts).

import type { Locator, Page } from "@playwright/test";
import {
	createOwnedTerm,
	createSyntheticDocument,
	createSyntheticDraft,
	devAdminActor,
	mintPreviewLink,
	portableTextBlock,
	publishEntryAt,
	removeSuiteFixtures,
	SYNTHETIC_FIXTURE_MARK,
	syntheticSlug,
	trashEntry,
	unpublishEntry,
	uploadSyntheticPdf,
	type CmsActor,
	type DraftFields,
	type DraftFixture,
	type SyntheticPdf,
	type SyntheticTerm,
} from "./cms.helpers";
import {
	DESKTOP_VIEWPORT,
	HEADER_WIDEST,
	HOME_CRUMB,
	HERO_WIDTHS,
	LONGEST_TITLE,
	LONGEST_TOPIC,
	LeadingEntries,
	TEXT_SPACING,
	announcementDateTileOf,
	chipsOf,
	chipsWith,
	drawingRounds,
	emptyLook,
	emptyLookAsSpecified,
	emptyStateAsSpecified,
	emptyStateShown,
	pressedView,
	stopsMissed,
	documentRowParts,
	fileTileLines,
	isoDay,
	lightRowTile,
	expectFocusRingWhole,
	expectNoAxeViolations,
	expectTextsWhole,
	expectVisibleFocusOnEveryStop,
	heroFormOf,
	holdsNoLines,
	keepsEdge,
	lightsOf,
	pageDrawn,
	roundsOf,
	shownAddress,
	shownOpacity,
	smallTargets,
	textStyle,
	tokenShadow,
	whileNonePublished,
	withLargeText,
	SECTION_CRUMBS,
	MOBILE_VIEWPORT,
	PHONE_VIEWPORT,
	boxOf,
	cardOverFieldEdge,
	cardOverFieldEdgeAsSpecified,
	detailOf,
	entersAfter,
	expectStacked,
	fieldEdge,
	fieldParts,
	gutterAt,
	heldBack,
	expect,
	expectBreadcrumb,
	expectPreviewRenders,
	expectSiteNotFound,
	listedItem,
	listedTitles,
	ownTitles,
	pillStyle,
	rowTileLook,
	rowTileShapeAcross,
	rowTileShapeAcrossAsSpecified,
	siteTitleParts,
	test,
	testAccessibilityAndReflow,
	thaiDate,
	tokenColor,
	linkCoversRow,
	menuEntry,
} from "./public.helpers";

/** The fixed number of Announcements a list page shows. */
const PAGE_SIZE = 20;

/** The lead of /announcements, under its heading. */
const ANNOUNCEMENTS_LEAD = "ประกาศของสำนักงานสาธารณสุขอำเภอสองที่ประชาชนควรทราบหรือต้องดำเนินการ";
/** The name of the row of types in the list's hero, for assistive technology. */
const TYPES_ROW = "ประเภทประกาศ";
/** The label and the heading over an Announcement's related Documents. */
const RELATED = { label: "เอกสารเผยแพร่", title: "เอกสารที่เกี่ยวข้อง" };

/** The first and last paragraphs of an Announcement's details in the page's fixtures. */
const DETAILS_TEXT = `${SYNTHETIC_FIXTURE_MARK} ผู้สนใจยื่นใบสมัครได้ที่สำนักงานสาธารณสุขอำเภอสอง`;
const DETAILS_END = `${SYNTHETIC_FIXTURE_MARK} ยื่นใบสมัครพร้อมสำเนาบัตรประชาชน`;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

let admin: CmsActor;
let origin: string;
/** Synthetic terms this suite created, removed at the end. */
const ownedTerms: SyntheticTerm[] = [];

/** The instant today began in Bangkok (UTC+7), as an ISO string. */
function startOfBangkokToday(): string {
	const bangkok = new Date(Date.now() + 7 * HOUR);
	const midnight = Date.UTC(bangkok.getUTCFullYear(), bangkok.getUTCMonth(), bangkok.getUTCDate());
	return new Date(midnight - 7 * HOUR).toISOString();
}

/** Close dates on the Bangkok calendar: today at 00:00, yesterday at 23:59, and tomorrow. */
function closeDates() {
	const today = startOfBangkokToday();
	return {
		today,
		yesterday: new Date(Date.parse(today) - 60 * 1000).toISOString(),
		tomorrow: new Date(Date.parse(today) + DAY + HOUR).toISOString(),
	};
}

/** A synthetic term of `taxonomy`, labelled in Thai so it reads like a real one. */
const createTerm = (taxonomy: string, label: string) =>
	createOwnedTerm(admin, taxonomy, label, ownedTerms);

/** A synthetic Announcement draft. Its title is unique, so a page shows it or does not. */
const createAnnouncement = (label: string, fields: DraftFields = {}) =>
	createSyntheticDraft(admin, "announcements", "ประกาศ", label, fields);

/** A synthetic Document draft with `file`, and the terms given. */
const createDocument = (label: string, file: SyntheticPdf, taxonomies?: Record<string, string[]>) =>
	createSyntheticDocument(admin, label, { file, taxonomies });

/** Publish an entry of `collection` now, or backdated. Returns the stored publication instant. */
function publish(
	fixture: DraftFixture,
	publishedAt?: string,
	collection = "announcements",
): Promise<string> {
	return publishEntryAt(admin, collection, fixture.id, publishedAt);
}

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
	origin = admin.baseUrl;
});

test.afterAll(() => removeSuiteFixtures(admin, { terms: ownedTerms }));

// First in the suite, while the runtime holds only its own Announcements: each is returned to draft
// for this test and published again at its own date.
test("with no published Announcement, /announcements opens on the centred hero with no row of types, over the empty state's card with its drawing and ยังไม่มีประกาศ, with no way back, no row and no pager", async ({
	page,
}) => {
	test.setTimeout(90_000);
	await whileNonePublished(admin, "announcements", async () => {
		const response = await page.goto("/announcements");
		expect(response?.status(), "GET /announcements").toBe(200);
		const { hero, types, rows, pager, message } = listParts(page);
		expect({
			form: await listForm(page),
			counts: [await types.count(), await rows.count(), await pager.count()],
			...(await emptyStateShown(message, hero)),
		}).toEqual({
			form: centredForm(3, 1440),
			counts: [0, 0, 0],
			...(await emptyStateAsSpecified(page, "ยังไม่มีประกาศ", "megaphone")),
		});
	});
});

/** The parts of the Announcements list, as the page shows them now. */
function listParts(page: Page) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	return {
		main,
		hero,
		title: hero.getByRole("heading", { level: 1, name: "ประกาศ", exact: true }),
		lead: hero.getByText(ANNOUNCEMENTS_LEAD, { exact: true }),
		types: hero.getByRole("navigation", { name: TYPES_ROW, exact: true }),
		panel: main.getByRole("list").filter({ has: page.getByRole("article") }),
		rows: main.getByRole("article"),
		pager: page.getByRole("navigation", { name: "การแบ่งหน้า" }),
		message: main.getByTestId("empty-panel"),
	};
}

/** How the hero of the Announcements list lies as the page is laid out now. */
async function listForm(page: Page) {
	const { hero, title, lead, types } = listParts(page);
	const breadcrumb = hero.getByRole("navigation", { name: "เส้นทางนำทาง" });
	const card = hero.getByTestId("picture-frame");
	return heroFormOf(page, { hero, words: [breadcrumb, title, lead, types], title, card });
}

/** The list's hero, of `words` parts and no card, in a window of `width`. */
const centredForm = (words: number, width: number) => ({
	words,
	stacked: true,
	centred: true,
	aligned: true,
	card: "none",
	drawings: width >= 1024 ? ["megaphone", "shield"] : [],
	hidden: true,
	covered: [],
});

test("/announcements lists current Announcements first and closed ones after, each newest first by announcement date with the publication as the fallback, and states their status in text", async ({
	page,
}) => {
	const closes = closeDates();
	const currentUndated = await createAnnouncement("current-undated", {
		data: { closes_at: closes.tomorrow },
	});
	const currentRecent = await createAnnouncement("current-recent", {
		data: { announcement_at: "2026-10-20T03:00:00.000Z", closes_at: closes.today },
	});
	// Not open until tomorrow, but not closed either: it is listed among the current ones.
	const upcoming = await createAnnouncement("upcoming", {
		data: {
			announcement_at: "2026-10-10T03:00:00.000Z",
			opens_at: closes.tomorrow,
			closes_at: "2030-11-30T10:00:00.000Z",
		},
	});
	// Published before the recent one but announced after the old one, with no open or close date.
	const currentOld = await createAnnouncement("current-old", {
		data: { announcement_at: "2026-09-01T03:00:00.000Z" },
	});
	// Announced after the old current one, but closed: it comes after every current one.
	const closedRecent = await createAnnouncement("closed-recent", {
		data: { announcement_at: "2026-10-25T03:00:00.000Z", closes_at: closes.yesterday },
	});
	const closedOld = await createAnnouncement("closed-old", {
		data: {
			announcement_at: "2026-08-01T03:00:00.000Z",
			closes_at: "2026-08-31T03:00:00.000Z",
		},
	});
	const draft = await createAnnouncement("draft");
	const unpublished = await createAnnouncement("unpublished");
	const trashed = await createAnnouncement("trashed");
	await publish(unpublished);
	await publish(trashed);
	expect((await unpublishEntry(admin, "announcements", unpublished.id)).ok, "unpublish").toBe(true);
	expect((await trashEntry(admin, "announcements", trashed.id)).ok, "trash").toBe(true);
	await publish(closedOld);
	await publish(closedRecent);
	await publish(currentOld, "2026-09-05T03:00:00.000Z");
	await publish(upcoming);
	await publish(currentRecent, "2026-08-01T03:00:00.000Z");
	const undatedAt = await publish(currentUndated);

	const response = await page.goto("/announcements");
	expect(response?.status(), "GET /announcements").toBe(200);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("ประกาศ");
	await expect(menuEntry(page, "ข่าวสาร")).toHaveAttribute("aria-current", "true");
	await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.news], "ประกาศ");

	const all = [
		currentUndated,
		currentRecent,
		upcoming,
		currentOld,
		closedRecent,
		closedOld,
		draft,
		unpublished,
		trashed,
	];
	expect(
		ownTitles(await listedTitles(page), all),
		"published only, current first, each newest first",
	).toEqual([
		currentUndated.title,
		currentRecent.title,
		upcoming.title,
		currentOld.title,
		closedRecent.title,
		closedOld.title,
	]);

	for (const closed of [closedRecent, closedOld]) {
		await expect(listedItem(page, closed.title), `${closed.title} is marked`).toContainText(
			"ปิดแล้ว",
		);
	}
	for (const current of [currentUndated, currentRecent, upcoming, currentOld]) {
		await expect(
			listedItem(page, current.title),
			`${current.title} is not marked closed`,
		).not.toContainText("ปิดแล้ว");
	}
	for (const open of [currentUndated, currentRecent]) {
		await expect(listedItem(page, open.title), `${open.title} is open`).toContainText("เปิดอยู่");
	}
	await expect(listedItem(page, upcoming.title)).toContainText("ยังไม่เปิด");
	await expect(listedItem(page, upcoming.title)).not.toContainText("เปิดอยู่");
	const plain = listedItem(page, currentOld.title);
	for (const label of ["ยังไม่เปิด", "เปิดอยู่", "ปิดแล้ว"]) {
		await expect(plain, `an Announcement without dates states no ${label}`).not.toContainText(
			label,
		);
	}

	const row = listedItem(page, currentUndated.title);
	await expect(row.getByRole("link", { name: currentUndated.title })).toHaveAttribute(
		"href",
		`/announcements/${currentUndated.slug}`,
	);
	await expect(row.locator("time").first(), "dated by its publication").toHaveText(
		thaiDate(undatedAt),
	);
	await expect(listedItem(page, currentOld.title).locator("time")).toHaveText(
		thaiDate("2026-09-01T03:00:00.000Z"),
	);
	/** The words with a date after them that `item`'s row gives. */
	const datesOf = async (item: DraftFixture) => {
		const text = (await listedItem(page, item.title).innerText()).replace(/\s+/g, " ");
		return text.match(/(?:เปิดรับ|ปิดรับ) \d+ \S+ \d{4}/g) ?? [];
	};
	expect({
		upcoming: await datesOf(upcoming),
		closed: await datesOf(closedRecent),
		closesToday: await datesOf(currentRecent),
		undated: await datesOf(currentOld),
	}).toEqual({
		upcoming: [
			`เปิดรับ ${thaiDate(closes.tomorrow)}`,
			`ปิดรับ ${thaiDate("2030-11-30T10:00:00.000Z")}`,
		],
		closed: [`ปิดรับ ${thaiDate(closes.yesterday)}`],
		closesToday: [`ปิดรับ ${thaiDate(closes.today)}`],
		undated: [],
	});
});

test("an Announcement closing today is current and open, one that closed yesterday is closed, and one without a close date is current, on its own page too", async ({
	page,
}) => {
	const closes = closeDates();
	const today = await createAnnouncement("closes-today", { data: { closes_at: closes.today } });
	const yesterday = await createAnnouncement("closed-yesterday", {
		data: { closes_at: closes.yesterday },
	});
	const none = await createAnnouncement("no-close-date");
	for (const announcement of [today, yesterday, none]) await publish(announcement);

	await page.goto("/announcements");
	const listed = ownTitles(await listedTitles(page), [today, yesterday, none]);
	expect(listed.indexOf(yesterday.title), "the closed one comes after both current ones").toBe(2);
	await expect(listedItem(page, yesterday.title)).toContainText("ปิดแล้ว");
	await expect(listedItem(page, today.title)).not.toContainText("ปิดแล้ว");
	await expect(listedItem(page, today.title)).toContainText("เปิดอยู่");
	await expect(listedItem(page, none.title)).not.toContainText("ปิดแล้ว");

	await page.goto(`/announcements/${yesterday.slug}`);
	await expect(detailOf(page, "สถานะ")).toHaveText("ปิดแล้ว");
	await expect(detailOf(page, "วันที่สิ้นสุด")).toHaveText(thaiDate(closes.yesterday));
	await page.goto(`/announcements/${today.slug}`);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(today.title);
	await expect(detailOf(page, "สถานะ")).toHaveText("เปิดอยู่");
	await page.goto(`/announcements/${none.slug}`);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(none.title);
	await expect(page.getByRole("main").getByRole("term").filter({ hasText: "สถานะ" })).toHaveCount(
		0,
	);
});

/** The `day`th of `month` 2031, after any real Announcement, so the row leads its group. */
const in2031 = (month: number, day: number) => isoDay(2031, month, day);

/** The 2031 Announcements a test published, returned to draft after it (`publishLeading`). */
const leading = new LeadingEntries();

/** Publish `fixture`, dated 2031, until the test ends (`LeadingEntries`). */
async function publishLeading(fixture: DraftFixture): Promise<void> {
	await publish(fixture);
	leading.hold("announcements", fixture);
}

test.afterEach(() => leading.release(admin));

/** Publish `count` current Announcements of `type`, dated 2031, and give them newest first. */
async function publishOfType(label: string, type: SyntheticTerm, count: number) {
	const published: DraftFixture[] = [];
	for (let index = 0; index < count; index += 1) {
		const item = await createAnnouncement(`${label}-${index}`, {
			data: { announcement_at: in2031(4, index + 1) },
			taxonomies: { announcement_type: [type.slug] },
		});
		await publishLeading(item);
		published.unshift(item);
	}
	return published;
}

/** A view of the list: every Announcement, or those of one type, at a page of it. */
const listPath = (type?: { slug: string }, number = 1) => {
	const query = new URLSearchParams({
		...(type ? { type: type.slug } : {}),
		...(number > 1 ? { page: String(number) } : {}),
	});
	return `/announcements${query.size > 0 ? `?${query}` : ""}`;
};

/** The first chip of the list's types and those of `terms`: the runtime holds others. */
async function ownTypeChips(page: Page, terms: readonly { label: string }[]) {
	const chips = await chipsOf(listParts(page).types);
	return chips.filter(
		({ label }, index) => index === 0 || terms.some((term) => term.label === label),
	);
}

test("the Announcements list opens on the centred hero: its breadcrumb, H1, lead and types one under another in the middle, a megaphone and a shield at its top corners from 1,024 px that reach no word, and none below; its H1 is 30 to 52 px, its types stand 16 px under the lead, and nothing says แจ้งให้ทราบ", async ({
	page,
}) => {
	const under = ({ y, height }: { y: number; height: number }) => y + height;
	await publishOfType("hero", await createTerm("announcement_type", "ก ประชุม"), 1);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await page.goto("/announcements");
	const { title, main, lead, types } = listParts(page);
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = {
			form: await listForm(page),
			size: Math.round((await textStyle(title)).size),
			chips: Math.round((await boxOf(types, "the types")).y - under(await boxOf(lead, "the lead"))),
			label: await main.getByText("แจ้งให้ทราบ").count(),
		};
		expected[width] = {
			form: centredForm(4, width),
			size: Math.round(Math.min(52, Math.max(30, width * 0.044))),
			chips: 16,
			label: 0,
		};
	}
	expect(seen).toEqual(expected);
});

test("?type= narrows /announcements to one type, the current ones first and then the closed ones, each newest first; an Announcement of two types is in the view of each, one without a type in none, and a type's chip leads to its view", async ({
	page,
}) => {
	const type = await createTerm("announcement_type", "ก สอบราคา");
	const second = await createTerm("announcement_type", "ข ยกเลิก");
	const closes = closeDates();
	const make = (label: string, data: Record<string, unknown>, types: SyntheticTerm[]) =>
		createAnnouncement(label, {
			data,
			...(types.length > 0
				? { taxonomies: { announcement_type: types.map(({ slug }) => slug) } }
				: {}),
		});
	const [closedNew, closedOld] = [
		await make("closed-new", { announcement_at: in2031(5, 9), closes_at: closes.yesterday }, [
			type,
		]),
		await make("closed-old", { announcement_at: in2031(5, 8), closes_at: closes.yesterday }, [
			type,
		]),
	];
	const both = await make("both", { announcement_at: in2031(5, 1) }, [type, second]);
	const newest = await make("newest", { announcement_at: in2031(5, 3) }, [type]);
	const other = await make("other", { announcement_at: in2031(5, 4) }, [second]);
	const bare = await make("bare", { announcement_at: in2031(5, 5) }, []);
	const all = [closedNew, closedOld, both, newest, other, bare];
	// Published in the order the views list them, so the newest publication comes first nowhere.
	for (const item of [bare, other, newest, both, closedNew, closedOld]) await publishLeading(item);

	const titles = (...items: DraftFixture[]) => items.map((item) => item.title);
	await page.goto("/announcements");
	expect(ownTitles(await listedTitles(page), [both, newest, other, bare]), "every type").toEqual(
		titles(bare, other, newest, both),
	);
	await listParts(page).types.getByRole("link", { name: type.label, exact: true }).click();
	await expect(page).toHaveURL(listPath(type));
	const seen = {
		address: shownAddress(page),
		first: await listedTitles(page),
		second: [] as string[],
	};
	await page.goto(listPath(second));
	seen.second = await listedTitles(page);
	expect(
		{ ...seen, first: ownTitles(seen.first, all), others: seen.first.length },
		"narrowed",
	).toEqual({
		address: listPath(type),
		first: titles(newest, both, closedNew, closedOld),
		second: titles(other, both),
		others: 4,
	});
});

test("/announcements offers ทั้งหมด and then a chip for each type that a published Announcement carries, in Thai order, the one the address names chosen in brand-dark with white words; a type that only a draft carries is not offered, an address naming one or any other value shows ไม่พบประกาศในประเภทนี้ and the way to every type with no chip chosen, and an empty value is the whole list", async ({
	page,
}) => {
	const later = await createTerm("announcement_type", "ฮ รับฟังความเห็น");
	const offered = await createTerm("announcement_type", "ก อบรม");
	const draftOnly = await createTerm("announcement_type", "ข ทุนการศึกษา");
	await createAnnouncement("types-draft", {
		taxonomies: { announcement_type: [draftOnly.slug] },
	});
	await publishOfType("types-later", later, 1);
	await publishOfType("types", offered, 1);

	const own = [offered, draftOnly, later];
	const offers = [
		["ทั้งหมด", "/announcements"],
		[offered.label, listPath(offered)],
		[later.label, listPath(later)],
	] as const;
	await page.goto("/announcements");
	const { main, types, message, pager } = listParts(page);
	const seen: Record<string, unknown> = {
		controls: await main.locator("form, select, button").count(),
		// The row's name is for assistive technology alone.
		named: await types.evaluateAll((rows) =>
			rows.map((row) => [row.getAttribute("aria-label"), row.querySelectorAll("span").length]),
		),
		whole: await ownTypeChips(page, own),
	};
	const expected: typeof seen = {
		controls: 0,
		named: [[TYPES_ROW, 0]],
		whole: await chipsWith(page, offers, "ทั้งหมด"),
	};
	await page.goto(listPath(offered));
	seen.narrowed = await ownTypeChips(page, own);
	expected.narrowed = await chipsWith(page, offers, offered.label);
	for (const value of ["", "%20"]) {
		await page.goto(`/announcements?type=${value}`);
		const canonical = page.locator('link[rel="canonical"]');
		seen[`type=${value}`] = {
			chips: await ownTypeChips(page, own),
			rows: (await listParts(page).rows.count()) > 1,
			canonical: await canonical.getAttribute("href"),
		};
		expected[`type=${value}`] = {
			chips: await chipsWith(page, offers, "ทั้งหมด"),
			rows: true,
			canonical: `${origin}/announcements`,
		};
	}
	for (const type of [draftOnly, { slug: syntheticSlug("no-such-type") }, { slug: "ก อบรม" }]) {
		const path = listPath(type);
		const response = await page.goto(path);
		seen[path] = {
			status: response?.status(),
			rows: await listParts(page).rows.count(),
			words: await message.locator("p").allTextContents(),
			back: await message
				.getByRole("link")
				.evaluateAll((links) =>
					links.map((link) => [link.textContent.trim(), link.getAttribute("href")]),
				),
			chips: await ownTypeChips(page, own),
			look: await emptyLook(message),
			pager: await pager.count(),
		};
		expected[path] = {
			status: 200,
			rows: 0,
			words: ["ไม่พบประกาศในประเภทนี้"],
			back: [["ดูประกาศทุกประเภท", "/announcements"]],
			chips: await chipsWith(page, offers, undefined),
			look: await emptyLookAsSpecified(page, "megaphone"),
			pager: 0,
		};
	}
	expect(seen).toEqual(expected);
});

/**
 * How `row` lies as the page is laid out now, read in one pass: the space inside it, its tile, the
 * tile's space from the words, the title and what its column leaves free, and where its `type` and
 * its state stand.
 */
function rowLies(row: Locator, type: string | undefined) {
	return row.evaluate((article, type) => {
		const px = (length: number) => Math.round(length);
		const boxOf = (part: Element | null | undefined) => part?.getBoundingClientRect();
		const place = article.getBoundingClientRect();
		const tile = boxOf(article.querySelector("time")?.parentElement);
		const title = boxOf(article.querySelector("h2"));
		const paragraphs = [...article.querySelectorAll("p")];
		const typeBox = boxOf(paragraphs.find((part) => part.textContent.trim() === type));
		const words = boxOf(article.querySelector("h2")?.parentElement);
		const state = boxOf(
			paragraphs.find((part) => /เปิดอยู่|ยังไม่เปิด|ปิดแล้ว/.test(part.textContent)),
		);
		if (!tile || !title || !words) return "no tile or title";
		const { paddingTop, paddingRight } = getComputedStyle(article);
		const radius = getComputedStyle(article.querySelector("time")!.parentElement!).borderRadius;
		return {
			inside: [paddingTop, paddingRight, `${px(tile.left - place.left)}px`],
			tile: [px(tile.width), px(tile.height), radius],
			middle: Math.abs(tile.top + tile.height / 2 - (place.top + place.height / 2)) <= 1,
			toWords: px(title.left - tile.right),
			// What the row keeps at the right of the title's column.
			kept: px(place.right - parseFloat(paddingRight) - words.right),
			type: !typeBox
				? "none"
				: typeBox.left >= title.right
					? {
							right: [px(typeBox.width), px(typeBox.left - title.right)],
							middle:
								Math.abs(typeBox.top + typeBox.height / 2 - (place.top + place.height / 2)) <= 1,
						}
					: { over: px(title.top - typeBox.bottom), start: px(typeBox.left - title.left) },
			state: state ? px(state.top - title.bottom) : "none",
		};
	}, type);
}

/** The same as DESIGN.md §7.3 has it, for a row with the parts named. */
function rowLiesAsSpecified(
	width: number,
	{ type, state }: { type: boolean; state: boolean },
): unknown {
	const wide = width >= 768;
	return {
		inside: wide ? ["16px", "24px", "24px"] : ["14px", "16px", "16px"],
		tile: [60, 60, "16px"],
		middle: true,
		toWords: wide ? 20 : 16,
		kept: wide && type ? 160 : 0,
		type: !type ? "none" : wide ? { right: [128, 32], middle: true } : { over: 2, start: 0 },
		state: state ? 6 : "none",
	};
}

test("the Announcements list is one white panel, radius 24 with the soft shadow, of rows with a line between two and none at its ends: each a tile of 60 px with the day over the month and year, the whole title as an H2 that names the row's one link, over the whole row, and its state; under ทั้งหมด a row names its first type, at the right from 768 px and over the title below, and a narrowed view names none", async ({
	page,
}) => {
	const long = `ประกาศ ${"ซึ่งมีชื่อเรื่องยาวเกินกว่าสองบรรทัดของแถวในรายการประกาศทุกความกว้าง ".repeat(4).trim()}`;
	const type = await createTerm("announcement_type", "ก ประชาพิจารณ์");
	const second = await createTerm("announcement_type", "ข รับโอน");
	const make = (title: string, day: number, types: SyntheticTerm[], dates = {}) =>
		createSyntheticDraft(admin, "announcements", title, "row", {
			data: { announcement_at: in2031(1, day), ...dates },
			...(types.length > 0
				? { taxonomies: { announcement_type: types.map(({ slug }) => slug) } }
				: {}),
		});
	const both = await make("ประกาศ", 4, [second, type], { closes_at: in2031(12, 31) });
	const tall = await make(long, 3, [type], { closes_at: in2031(12, 31) });
	const plain = await make("ประกาศ", 2, [type]);
	const bare = await make("ประกาศ", 1, []);
	const fixtures = [both, tall, plain, bare];
	for (const item of fixtures) await publishLeading(item);

	await page.goto("/announcements");
	// The order, the title as an H2 that names the row's one link and the date the list orders by.
	expect(ownTitles(await listedTitles(page), fixtures), "newest first").toEqual(
		fixtures.map(({ title }) => title),
	);
	for (const [index, { title, slug }] of fixtures.entries()) {
		const row = listedItem(page, title);
		await expect(row.getByRole("heading", { level: 2 }), title).toHaveText(title);
		await expect(row.getByRole("link"), title).toHaveCount(1);
		await expect(row.getByRole("link"), title).toHaveAccessibleName(title);
		await expect(row.getByRole("link"), title).toHaveAttribute("href", `/announcements/${slug}`);
		await expect(row.locator("time").first(), title).toHaveText(thaiDate(in2031(1, 4 - index)));
	}

	const { panel, rows, main, hero } = listParts(page);
	const section = main.locator('[data-testid="page-hero"] + *');
	const white = await tokenColor(page, "surface-base");
	const line = await tokenColor(page, "border-default");
	const seen: Record<string, unknown> = {
		panel: await panel.evaluateAll((lists) =>
			lists.map((list) => {
				const style = getComputedStyle(list);
				return [style.backgroundColor, style.borderTopLeftRadius, style.boxShadow, style.overflow];
			}),
		),
		section: await section.evaluateAll((parts) =>
			parts.map((part) => getComputedStyle(part).backgroundColor),
		),
		lines: await panel.locator(":scope > li").evaluateAll((items) => [
			...new Set(
				items.map((item, index) => {
					const { borderTopWidth, borderTopColor, borderBottomWidth } = getComputedStyle(item);
					const over = borderTopWidth === "0px" ? "none" : `${borderTopWidth} ${borderTopColor}`;
					return `${index === 0 ? "first" : "later"}: ${over}, under: ${borderBottomWidth}`;
				}),
			),
		]),
		icons: await rows.locator("svg, img").count(),
		types: await Promise.all(
			fixtures.map(async ({ title }) => {
				const words = await listedItem(page, title).locator("p").allTextContents();
				return [type, second].filter(({ label }) => words.some((word) => word.trim() === label))
					.length;
			}),
		),
	};
	const expected: typeof seen = {
		panel: [[white, "24px", await tokenShadow(page, "soft"), "clip"]],
		section: [await tokenColor(page, "bg-page")],
		lines: ["first: none, under: 0px", `later: 1px ${line}, under: 0px`],
		icons: 0,
		types: [1, 1, 1, 0],
	};
	const read = async (path: string, width: number, named: string | undefined) => {
		const where = `${path} at ${width} px`;
		const lie: unknown[] = [];
		const covers: boolean[] = [];
		const inPath = path === "/announcements" ? fixtures : fixtures.slice(0, 3);
		for (const { title } of inPath) {
			lie.push(await rowLies(listedItem(page, title), type.label));
			covers.push(await linkCoversRow(listedItem(page, title)));
		}
		const heading = listedItem(page, tall.title).getByRole("heading", { level: 2 });
		const under = await boxOf(hero, "the hero");
		const room = Math.round(Math.min(56, Math.max(28, width * 0.04)));
		seen[where] = {
			room: [
				Math.round((await boxOf(panel, "the panel")).y - under.y - under.height),
				// Under the panel, or under the pager when the list has one.
				await section.evaluate((part) =>
					Math.round(
						part.getBoundingClientRect().bottom -
							part.firstElementChild!.lastElementChild!.getBoundingClientRect().bottom,
					),
				),
			],
			lie,
			covers,
			whole: await holdsNoLines(heading),
			title: await textStyle(heading),
		};
		expected[where] = {
			room: [room, room],
			lie: inPath.map((item) =>
				rowLiesAsSpecified(width, {
					type: named !== undefined && item !== bare,
					state: item === both || item === tall,
				}),
			),
			covers: inPath.map(() => true),
			whole: true,
			title: {
				size: 16,
				weight: "500",
				colour: await tokenColor(page, "brand-dark"),
				underline: false,
			},
		};
	};
	for (const [path, named] of [
		["/announcements", type.label],
		[listPath(type), undefined],
	] as const) {
		await page.goto(path);
		for (const width of [1440, 1024, 768, 767, 640, 375, 320]) {
			await page.setViewportSize({ width, height: 900 });
			await read(path, width, named);
		}
	}
	await page.setViewportSize(DESKTOP_VIEWPORT);
	expect(seen).toEqual(expected);
});

/**
 * The fill, the edge and the words' colour, size and weight of the part of `row` reading `text`.
 */
async function lookOf(row: Locator, text: string) {
	const part = row.getByText(text, { exact: true });
	if ((await part.count()) !== 1) return `${await part.count()} of ${text}`;
	return part.evaluate((element) => {
		const style = getComputedStyle(element);
		return {
			fill: style.backgroundColor,
			edge: `${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`,
			words: style.color,
			type: `${style.fontSize} ${style.fontWeight}`,
			shape: `${style.borderTopLeftRadius}, ${style.paddingTop} ${style.paddingLeft}`,
			inside: element.children.length,
		};
	});
}

/** The date tile of a row of the list as DESIGN.md §7.3 has it, for the date `shown`. */
async function listTile(page: Page, shown: string, closed: boolean) {
	const [day = "", ...monthAndYear] = shown.split(" ");
	const colour = (name: string) => tokenColor(page, name);
	return {
		decorative: false,
		ground: [await colour(closed ? "surface-base" : "surface-soft"), "none"],
		edge: `1px solid ${await colour(closed ? "border-default" : "surface-soft")}`,
		lines: [
			{ line: day, colour: await colour("brand-dark"), size: 22, weight: "600" },
			{
				line: monthAndYear.join(" "),
				colour: await colour("text-primary"),
				size: 12,
				weight: "400",
			},
		],
	};
}

test("a row of the Announcements list states its Announcement's state in a pill without a dot and its dates beside it: เปิดอยู่ in white on brand-dark with ปิดรับ in bold when it closes, ยังไม่เปิด on accent-warm with เปิดรับ and ปิดรับ, ปิดแล้ว outlined with ปิดรับ and an outlined tile, and nothing without dates; its type is plain words, and one of each type the office starts with says when it closes", async ({
	page,
}) => {
	const closes = closeDates();
	const type = await createTerm("announcement_type", "ก สถานะ");
	const [opens, ends] = [in2031(11, 1), in2031(12, 31)];
	const past = "2026-01-05T03:00:00.000Z";
	const cases = [
		["open-closing", { opens_at: past, closes_at: ends }, `เปิดอยู่ ปิดรับ ${thaiDate(ends)}`],
		["open", { opens_at: past }, "เปิดอยู่"],
		[
			"soon-closing",
			{ opens_at: opens, closes_at: ends },
			`ยังไม่เปิด เปิดรับ ${thaiDate(opens)} ปิดรับ ${thaiDate(ends)}`,
		],
		["soon", { opens_at: opens }, `ยังไม่เปิด เปิดรับ ${thaiDate(opens)}`],
		["plain", {}, undefined],
		[
			"closed",
			{ opens_at: past, closes_at: closes.yesterday },
			`ปิดแล้ว ปิดรับ ${thaiDate(closes.yesterday)}`,
		],
	] as const;
	const fixtures: DraftFixture[] = [];
	for (const [index, [label, dates]] of cases.entries()) {
		const item = await createAnnouncement(label, {
			data: { announcement_at: in2031(6, 20 - index), ...dates },
			taxonomies: { announcement_type: [type.slug] },
		});
		await publishLeading(item);
		fixtures.push(item);
	}
	const colour = (name: string) => tokenColor(page, name);
	const pill = async (fill: string | undefined, edge: string, words: string) => ({
		fill: fill ? await colour(fill) : "rgba(0, 0, 0, 0)",
		edge: `1px solid ${await colour(edge)}`,
		words: await colour(words),
		type: "14px 600",
		// With its edge of 1 px, 1 px over its words and 12 px beside them.
		shape: "999px, 0px 11px",
		inside: 0,
	});

	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await page.goto(listPath(type));
	for (const [index, [label, , words]] of cases.entries()) {
		const row = listedItem(page, fixtures[index].title);
		const shown = thaiDate(in2031(6, 20 - index));
		seen[label] = {
			state: (await row.locator("p").allTextContents())
				.map((text) => text.replace(/\s+/g, " ").trim())
				.filter((text) => /เปิด|ปิด|วันที่/.test(text)),
			tile: await rowTileLook(announcementDateTileOf(row)),
		};
		expected[label] = {
			state: words ? [words] : [],
			tile: await listTile(page, shown, label === "closed"),
		};
	}
	const [open, , soon, , , closed] = fixtures.map(({ title }) => listedItem(page, title));
	seen.pills = [
		await lookOf(open, "เปิดอยู่"),
		await lookOf(soon, "ยังไม่เปิด"),
		await lookOf(closed, "ปิดแล้ว"),
	];
	expected.pills = [
		await pill("brand-dark", "brand-dark", "surface-base"),
		await pill("accent-warm", "accent-warm", "brand-dark"),
		await pill(undefined, "text-secondary-on-soft", "text-secondary-on-soft"),
	];
	const weightOf = (row: Locator) =>
		row
			.locator("p time")
			.last()
			.evaluate((date) => getComputedStyle(date).fontWeight);
	seen.weights = [await weightOf(open), await weightOf(soon), await weightOf(closed)];
	expected.weights = ["600", "400", "400"];
	/** The spaces between the parts of a row's state line: the pill, then each date. */
	const spacesOf = (row: Locator) =>
		row.locator("h2 + p").evaluateAll((lines) =>
			lines.flatMap((line) => {
				const boxes = [...line.children].map((part) => part.getBoundingClientRect());
				return boxes.slice(1).map(({ left }, index) => Math.round(left - boxes[index].right));
			}),
		);
	seen.spaces = [await spacesOf(open), await spacesOf(soon), await spacesOf(closed)];
	expected.spaces = [[12], [12, 12], [12]];
	const seeded: DraftFixture[] = [];
	for (const slug of ["procurement", "recruitment", "general"]) {
		const item = await createAnnouncement(slug, {
			data: { announcement_at: in2031(7, 1), closes_at: ends },
			taxonomies: { announcement_type: [slug] },
		});
		await publishLeading(item);
		seeded.push(item);
	}
	await page.goto("/announcements");
	const chips = await chipsOf(listParts(page).types);
	for (const [index, slug] of ["procurement", "recruitment", "general"].entries()) {
		const label = chips.find(({ href }) => href === listPath({ slug }))?.label ?? "no chip";
		const words = await listedItem(page, seeded[index].title).locator("p").allTextContents();
		seen[slug] = words.map((text) => text.replace(/\s+/g, " ").trim()).slice(1);
		expected[slug] = [label, `เปิดอยู่ ปิดรับ ${thaiDate(ends)}`];
	}
	seen.type = await lookOf(listedItem(page, fixtures[0].title), type.label);
	expected.type = {
		fill: "rgba(0, 0, 0, 0)",
		edge: `0px solid ${await colour("text-secondary-on-soft")}`,
		words: await colour("text-secondary-on-soft"),
		type: "14px 400",
		shape: "0px, 0px 0px",
		inside: 0,
	};
	expect(seen).toEqual(expected);
});

test("under the pointer and on the keyboard's focus a row of the Announcements list takes the page's tint and its title is underlined, and it keeps its place with motion allowed; the focus ring lies whole inside the first row and the last", async ({
	page,
}) => {
	const type = await createTerm("announcement_type", "ก ชี้แถว");
	const items = await publishOfType("answers", type, 3);
	const read = async (row: Locator) => ({
		ground: await row.evaluate((article) => getComputedStyle(article).backgroundColor),
		underlined:
			(await textStyle(row.getByRole("heading", { level: 2 }))).underline &&
			(await row.getByRole("heading", { level: 2 }).evaluate((title) => {
				const { textDecorationThickness, textUnderlineOffset } = getComputedStyle(title);
				return `${textDecorationThickness}, ${textUnderlineOffset} off`;
			})),
		place: await row.evaluate((article) => {
			const { x, y } = article.getBoundingClientRect();
			return [Math.round(x), Math.round(y)];
		}),
	});
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await page.goto(listPath(type));
	const tint = await tokenColor(page, "bg-page");
	const none = "rgba(0, 0, 0, 0)";
	for (const motion of ["reduce", "no-preference"] as const) {
		await page.emulateMedia({ reducedMotion: motion });
		await page.goto(listPath(type));
		const rows = listParts(page).rows;
		for (const index of [0, 2]) {
			const row = listedItem(page, items[index].title);
			const link = row.getByRole("link");
			await page.mouse.move(0, 0);
			const rest = await read(row);
			await row.hover();
			await page.waitForTimeout(400);
			const pointed = await read(row);
			await page.mouse.move(0, 0);
			await page.waitForTimeout(400);
			const left = await read(row);
			// A key first: after a press, a script's focus is not the keyboard's.
			await page.keyboard.press("Tab");
			await expectFocusRingWhole(link, `row ${index + 1}`);
			await page.waitForTimeout(400);
			const focused = await read(row);
			const ring = await link.evaluate((element) => {
				const { outlineOffset, borderTopLeftRadius } = getComputedStyle(element);
				return [outlineOffset, borderTopLeftRadius];
			});
			await link.blur();
			const { place } = rest;
			seen[`${motion}, row ${index + 1}`] = { rest, pointed, left, focused, ring };
			expected[`${motion}, row ${index + 1}`] = {
				rest: { ground: none, underlined: false, place },
				pointed: { ground: tint, underlined: "2px, 4px off", place },
				left: { ground: none, underlined: false, place },
				focused: { ground: tint, underlined: "2px, 4px off", place },
				ring: ["-3px", "24px"],
			};
		}
		seen[`${motion}, rows`] = await rows.count();
		expected[`${motion}, rows`] = items.length;
	}
	expect(seen).toEqual(expected);
});

test("the Announcements list shows its hero, its rows, its pager and an empty state at once with motion allowed, and only its drawings move, one round each; with reduced motion preferred, and on paper, nothing moves", async ({
	page,
}) => {
	const type = await createTerm("announcement_type", "ก เคลื่อนไหว");
	await publishOfType("motion", type, PAGE_SIZE + 1);
	const { hero, main, rows, title, lead, types, pager, message } = listParts(page);
	const running = () => page.evaluate(() => document.getAnimations().length);
	await page.goto(listPath(type));
	const still = { running: await running(), held: await heldBack(main) };
	await page.emulateMedia({ reducedMotion: "no-preference", media: "print" });
	await page.goto(listPath(type));
	const paper = { running: await running(), held: await heldBack(main) };
	await page.emulateMedia({ media: "screen" });
	await page.goto(listPath(type));
	await pageDrawn(page);
	const entersOf = async (part: Locator) =>
		(await part.count()) === 1 ? entersAfter(part) : "missing";
	const drawings = async () => ((await hero.count()) ? drawingRounds(hero) : "no hero");
	const moving = {
		atOnce: [
			await entersOf(title),
			await entersOf(lead),
			await entersOf(types),
			await entersOf(rows.first()),
			await entersOf(rows.last()),
			await entersOf(pager),
		],
		lastShown: await shownOpacity(rows.last()),
		drawings: await drawings(),
	};
	await page.goto("/announcements?page=10000");
	const empty = { enters: await entersOf(message), drawings: await drawings() };
	const rounds = roundsOf(["megaphone", "shield"]);
	expect({ still, paper, moving, empty }).toEqual({
		still: { running: 0, held: [] },
		paper: { running: 0, held: [] },
		moving: { atOnce: [-1, -1, -1, -1, -1, -1], lastShown: 1, drawings: rounds },
		empty: { enters: -1, drawings: rounds },
	});
});

test("on the Announcements list the keyboard goes from the breadcrumb to the types, the rows and the pager, each stop's ring whole; every target is 44 px high and wide at least, and axe finds nothing at 320, 375 and 1,440 px, on a first page, a narrowed one and an empty one", async ({
	page,
}) => {
	test.setTimeout(180_000);
	const type = await createTerm("announcement_type", "ก แป้นพิมพ์");
	await publishOfType("keyboard", type, PAGE_SIZE + 1);
	const small: Record<string, string[]> = {};
	for (const path of ["/announcements", listPath(type), "/announcements?page=10000"]) {
		await page.goto(path);
		for (const viewport of [MOBILE_VIEWPORT, PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
			await page.setViewportSize(viewport);
			const where = `${path} at ${viewport.width} px`;
			await expectNoAxeViolations(page, where);
			await expectVisibleFocusOnEveryStop(page, where);
			const targets = await smallTargets(page.getByRole("main"));
			if (targets.length > 0) small[where] = targets;
		}
	}
	await page.goto(listPath(type));
	const { types, rows, pager } = listParts(page);
	await page.getByRole("navigation", { name: "เส้นทางนำทาง" }).getByRole("link").last().focus();
	const stops = [
		...(await types.getByRole("link").all()),
		...(await rows.getByRole("link").all()),
		pager.getByRole("link", { name: "หน้าถัดไป" }),
	];
	const missed = await stopsMissed(page, stops);
	expect({ small, missed, rows: await rows.count(), types: await types.count() }).toEqual({
		small: {},
		missed: [],
		rows: PAGE_SIZE,
		types: 1,
	});
});

test.describe("the Announcements list without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("it shows its hero and its rows, and a type's chip, ทั้งหมด, the pager and a row each open their view", async ({
		page,
	}) => {
		const type = await createTerm("announcement_type", "ก ไม่ใช้สคริปต์");
		const items = await publishOfType("no-js", type, PAGE_SIZE + 1);
		await page.goto("/announcements");
		const { lead, types, rows, pager } = listParts(page);
		await expect(rows.first()).toContainText(items[0].title);
		const press = (row: Locator, name: string) => pressedView(row, name, items);
		expect([
			await lead.count(),
			await press(types, type.label),
			await press(pager, "หน้าถัดไป"),
			await press(types, "ทั้งหมด"),
			(await press(rows, items[0].title))[0],
		]).toEqual([
			1,
			[listPath(type), PAGE_SIZE],
			[listPath(type, 2), 1],
			["/announcements", PAGE_SIZE],
			`/announcements/${items[0].slug}`,
		]);
	});
});

test("on the Announcements list every text is whole from 320 to 1,440 px with the longest title and type, as it is, with SC 1.4.12's spacing and at a text size of 200%; a date stays on one line, the page never scrolls sideways, no title is held to a number of lines and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(240_000);
	const type = await createTerm("announcement_type", LONGEST_TOPIC);
	// The widest month in a tile, and a state with both of its dates.
	for (const [index, dates] of [
		{ opens_at: in2031(11, 20), closes_at: in2031(12, 28) },
		{ closes_at: closeDates().yesterday },
	].entries()) {
		const item = await createSyntheticDraft(admin, "announcements", LONGEST_TITLE, "whole", {
			data: { announcement_at: in2031(4, 28 - index), ...dates },
			taxonomies: { announcement_type: [type.slug] },
		});
		await publishLeading(item);
	}
	await expectTextsWhole({ page, playwright, baseURL }, [
		"/announcements",
		listPath(type),
		"/announcements?page=10000",
		`/announcements?type=${syntheticSlug("no-such-type")}`,
	]);
});

test("in every month a row's tile holds its date on one line, inside its 60 px with every row's title at one place, and with SC 1.4.12's spacing inside a tile as wide as the date needs; at a text size of 200% it is inside a tile twice the size, which stands over the words on a phone", async ({
	page,
	playwright,
	baseURL,
}) => {
	const type = await createTerm("announcement_type", "ก ทุกเดือน");
	for (let month = 1; month <= 12; month += 1) {
		const item = await createAnnouncement(`month-${month}`, {
			data: { announcement_at: in2031(month, 28) },
			taxonomies: { announcement_type: [type.slug] },
		});
		await publishLeading(item);
	}
	await page.goto(listPath(type));
	const read = (view = page) =>
		listParts(view).rows.evaluateAll((rows) =>
			rows.map((row) => {
				const date = row.querySelector("time")!;
				const tile = date.parentElement!.getBoundingClientRect();
				const month = date.lastElementChild!;
				const range = document.createRange();
				range.selectNodeContents(month);
				const words = range.getBoundingClientRect();
				return {
					lines: new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size,
					// A tenth of a pixel for the rounding of a width the words themselves set.
					inside: words.left >= tile.left + 0.9 && words.right <= tile.right - 0.9,
					tile: Math.round(tile.width),
					title: Math.round(row.querySelector("h2")!.getBoundingClientRect().left - tile.right),
				};
			}),
		);
	expect(await read()).toEqual(
		Array.from({ length: 12 }, () => ({ lines: 1, inside: true, tile: 60, title: 20 })),
	);
	await page.addStyleTag({ content: TEXT_SPACING });
	const spaced = await read();
	expect(spaced.map(({ lines, inside, title }) => ({ lines, inside, title }))).toEqual(
		Array.from({ length: 12 }, () => ({ lines: 1, inside: true, title: 20 })),
	);
	await withLargeText({ playwright, baseURL }, async (large) => {
		await large.goto(listPath(type));
		// The breakpoints follow the text size, so the window is narrower than `md`.
		expect(await read(large), "at 200%").toEqual(
			Array.from({ length: 12 }, () => ({ lines: 1, inside: true, tile: 120, title: 32 })),
		);
		await large.setViewportSize({ width: 375, height: 900 });
		expect(
			(await read(large)).map(({ lines, inside, tile }) => ({ lines, inside, tile })),
			"at 200% on a phone",
		).toEqual(Array.from({ length: 12 }, () => ({ lines: 1, inside: true, tile: 120 })));
		expect(
			await listParts(large).rows.evaluateAll((rows) =>
				rows.every(
					(row) =>
						row.querySelector("h2")!.getBoundingClientRect().top >=
						row.querySelector("time")!.parentElement!.getBoundingClientRect().bottom,
				),
			),
			"the tile over the words",
		).toBe(true);
	});
});

test("under forced colours each chip, tile, state and button of the Announcements list and its panel keep an edge, the chosen chip's thicker than another's, a row in focus has its ring, and the hero draws no light", async ({
	page,
}) => {
	const type = await createTerm("announcement_type", "ก สีบังคับ");
	const [current] = await publishOfType("forced", type, PAGE_SIZE - 2);
	const dated: DraftFixture[] = [];
	for (const dates of [{ closes_at: in2031(12, 31) }, { opens_at: in2031(11, 1) }]) {
		const item = await createAnnouncement(`forced-${Object.keys(dates)[0]}`, {
			data: { announcement_at: in2031(5, 1), ...dates },
			taxonomies: { announcement_type: [type.slug] },
		});
		await publishLeading(item);
		dated.push(item);
	}
	const closed = await createAnnouncement("forced-closed", {
		data: { announcement_at: in2031(4, 1), closes_at: closeDates().yesterday },
		taxonomies: { announcement_type: [type.slug] },
	});
	await publishLeading(closed);
	await page.emulateMedia({ forcedColors: "active" });
	await page.goto(listPath(type));
	const { hero, types, panel, pager, message } = listParts(page);
	const chip = (name: string) => types.getByRole("link", { name, exact: true });
	const thickness = (part: Locator) =>
		part.evaluateAll((all) => all.map((one) => parseFloat(getComputedStyle(one).borderTopWidth)));
	const [chosen] = await thickness(chip(type.label));
	const [other] = await thickness(chip("ทั้งหมด"));
	const seen: Record<string, unknown> = {
		chosen: await keepsEdge(chip(type.label)),
		other: await keepsEdge(chip("ทั้งหมด")),
		thicker: chosen > other,
		panel: await keepsEdge(panel),
		tile: await keepsEdge(announcementDateTileOf(listedItem(page, current.title))),
		pager: await keepsEdge(pager.getByRole("link", { name: "หน้าถัดไป" })),
		lights: await lightsOf(hero),
		states: [
			await keepsEdge(listedItem(page, dated[0].title).getByText("เปิดอยู่", { exact: true })),
			await keepsEdge(listedItem(page, dated[1].title).getByText("ยังไม่เปิด", { exact: true })),
		],
	};
	const link = listedItem(page, current.title).getByRole("link");
	await link.focus();
	seen.focused = await link.evaluate((element) => {
		const { outlineStyle, outlineWidth } = getComputedStyle(element);
		return `${outlineWidth} ${outlineStyle}`;
	});
	await page.goto(listPath(type, 2));
	const last = listedItem(page, closed.title);
	seen.closed = [
		await keepsEdge(announcementDateTileOf(last)),
		await keepsEdge(last.getByText("ปิดแล้ว", { exact: true })),
	];
	await page.goto("/announcements?page=10000");
	seen.empty = [await keepsEdge(message), await keepsEdge(message.getByRole("link"))];
	expect(seen).toEqual({
		chosen: true,
		other: true,
		thicker: true,
		panel: true,
		tile: true,
		pager: true,
		lights: [],
		states: [true, true],
		focused: "3px solid",
		closed: [true, true],
		empty: [true, true],
	});
});

test("a page past the last of the Announcements list keeps the centred hero and shows ไม่พบประกาศในหน้านี้ in the empty state's card, whose way back keeps the type, with no pager; a page that is no number is the first", async ({
	page,
}) => {
	const type = await createTerm("announcement_type", "ก หน้าเกิน");
	const [item] = await publishOfType("past", type, 1);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await page.goto(`${listPath(type)}&page=abc`);
	seen.first = await listedTitles(page);
	expected.first = [item.title];
	for (const [path, back] of [
		["/announcements?page=10000", "/announcements"],
		[listPath(type, 2), listPath(type)],
	]) {
		const response = await page.goto(path);
		const { rows, message, pager } = listParts(page);
		seen[path] = {
			status: response?.status(),
			rows: await rows.count(),
			words: await page.getByText("ไม่พบประกาศในหน้านี้", { exact: true }).count(),
			back: await message
				.getByRole("link", { name: "กลับไปหน้าแรกของรายการ", exact: true })
				.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
			look: await emptyLook(message),
			pager: await pager.count(),
			form: await listForm(page),
		};
		expected[path] = {
			status: 200,
			rows: 0,
			words: 1,
			back: [back],
			look: await emptyLookAsSpecified(page, "megaphone"),
			pager: 0,
			form: centredForm(4, 1440),
		};
	}
	expect(seen).toEqual(expected);
});

test("/announcements pages through its Announcements, current ones before closed ones across pages", async ({
	page,
}) => {
	// Announced in 2030, after any real Announcement, so the current ones lead the first page.
	const current: DraftFixture[] = [];
	for (let index = 0; index < PAGE_SIZE; index += 1) {
		const day = String(index + 1).padStart(2, "0");
		current.push(
			await createAnnouncement(`page-${day}`, {
				data: { announcement_at: `2030-01-${day}T03:00:00.000Z` },
			}),
		);
	}
	const closed = await createAnnouncement("page-closed", {
		data: {
			announcement_at: "2030-12-31T03:00:00.000Z",
			closes_at: "2026-01-31T03:00:00.000Z",
		},
	});
	for (const announcement of [closed, ...current]) await publish(announcement);
	const all = [...current, closed];

	await page.goto("/announcements");
	expect(ownTitles(await listedTitles(page), all), "the first page").toEqual(
		current.toReversed().map((announcement) => announcement.title),
	);
	await page
		.getByRole("navigation", { name: "การแบ่งหน้า" })
		.getByRole("link", { name: "หน้าถัดไป" })
		.click();
	await expect(page).toHaveURL(/\/announcements\?page=2$/);
	expect(ownTitles(await listedTitles(page), all), "the second page").toEqual([closed.title]);
	const closedTile = await rowTileLook(announcementDateTileOf(listedItem(page, closed.title)));
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}/announcements?page=2`,
	);

	const beyond = await page.goto("/announcements?page=10000");
	expect(beyond?.status(), "a page past the end is not an error").toBe(200);
	await expect(page.getByRole("main").getByRole("article")).toHaveCount(0);
	await expect(page.getByRole("main").getByText("ไม่พบประกาศในหน้านี้")).toBeVisible();
	await expect(
		page.getByRole("main").getByRole("link", { name: "กลับไปหน้าแรกของรายการ" }),
	).toHaveAttribute("href", "/announcements");
	expect(closedTile, "the closed one's outlined tile on the second page").toEqual(
		await listTile(page, thaiDate("2030-12-31T03:00:00.000Z"), true),
	);
});

test("an Announcement page shows its type, dates, details and its published attached Documents, each on the light file tile and linking to its Document page", async ({
	page,
}) => {
	const type = await createTerm("announcement_type", "รับสมัคร");
	const documentType = await createTerm("document_type", "ใบสมัคร");
	const file = await uploadSyntheticPdf(admin);
	const first = await createDocument("attached-first", file, {
		document_type: [documentType.slug],
	});
	const second = await createDocument("attached-second", file);
	const draft = await createDocument("attached-draft", file);
	const unpublished = await createDocument("attached-unpublished", file);
	const trashed = await createDocument("attached-trashed", file);
	for (const document of [first, second, unpublished, trashed]) {
		await publish(document, undefined, "documents");
	}
	const detailsText = DETAILS_TEXT;
	const announcement = await createAnnouncement("detail", {
		data: {
			details: [portableTextBlock(detailsText)],
			// 23 Sep 2026 17:30 UTC is already 24 Sep in Bangkok.
			announcement_at: "2026-09-23T17:30:00.000Z",
			opens_at: "2026-10-01T02:00:00.000Z",
			closes_at: "2030-10-31T10:00:00.000Z",
		},
		taxonomies: { announcement_type: [type.slug] },
		references: { documents: [second.id, draft.id, first.id, unpublished.id, trashed.id] },
	});
	await publish(announcement);
	expect((await unpublishEntry(admin, "documents", unpublished.id)).ok, "unpublish").toBe(true);
	expect((await trashEntry(admin, "documents", trashed.id)).ok, "trash").toBe(true);

	const response = await page.goto(`/announcements/${announcement.slug}`);
	expect(response?.status(), "GET the Announcement page").toBe(200);
	const main = page.getByRole("main");
	await expect(main.getByRole("heading", { level: 1 })).toHaveText(announcement.title);
	await expect(detailOf(page, "ประเภทประกาศ")).toHaveText(type.label);
	await expect(detailOf(page, "วันที่ประกาศ")).toHaveText("24 ก.ย. 2569");
	await expect(detailOf(page, "วันที่เริ่มต้น")).toHaveText("1 ต.ค. 2569");
	await expect(detailOf(page, "วันที่สิ้นสุด")).toHaveText("31 ต.ค. 2573");
	await expect(detailOf(page, "สถานะ"), "opened on 1 Oct 2026, closing in 2030").toHaveText(
		"เปิดอยู่",
	);
	await expect(main.getByText(detailsText)).toBeVisible();

	const attached = main.getByRole("region", { name: "เอกสารที่เกี่ยวข้อง" });
	expect(
		(await attached.getByRole("article").getByRole("heading", { level: 3 }).allTextContents()).map(
			(text) => text.trim(),
		),
		"the published Documents, in the order they were attached, each titled with an H3",
	).toEqual([second.title, first.title]);
	const firstRow = attached.getByRole("article").filter({ hasText: first.title });
	await expect(firstRow, "a related Document's row names its type").toContainText(
		documentType.label,
	);
	await expect(firstRow).toContainText("PDF, 2 KB");
	for (const hidden of [draft, unpublished, trashed]) {
		await expect(main.getByText(hidden.title), hidden.title).toHaveCount(0);
	}

	await expectBreadcrumb(
		page,
		[HOME_CRUMB, SECTION_CRUMBS.news, ["ประกาศ", "/announcements"]],
		announcement.title,
	);

	// Each row is the Document row with its own download, named by its Document, and the title lies
	// on the deep field (Feature 010 #316; spec #311 decisions 9, 16).
	const rows = [];
	for (const document of [second, first]) {
		const download = attached.getByRole("link", {
			name: `ดาวน์โหลด (PDF, 2 KB) ${document.title}`,
			exact: true,
		});
		const row = attached.getByRole("article").filter({ hasText: document.title });
		rows.push({
			title: await attached
				.getByRole("link", { name: document.title, exact: true })
				.getAttribute("href"),
			// The light file tile (Feature 014 #418; spec #417 decision 12, P1 A).
			tile: await rowTileLook(documentRowParts(row, 3).tile),
			tileShape: await rowTileShapeAcross(documentRowParts(row, 3).tile),
			download:
				(await download.count()) === 1
					? {
							href: await download.getAttribute("href"),
							file: await download.getAttribute("download"),
						}
					: "no download",
		});
	}
	await expect(fieldParts(page).title, "the title on the deep field").toHaveText(
		announcement.title,
	);
	const lightFileTile = await lightRowTile(page, fileTileLines("PDF"));
	expect(rows, "each row's title link, its tile and its download").toEqual(
		[second, first].map((document) => ({
			title: `/documents/${document.slug}`,
			tile: lightFileTile,
			tileShape: rowTileShapeAcrossAsSpecified(),
			download: { href: `/_emdash/api/media/file/${file.storageKey}`, file: file.filename },
		})),
	);
});

test("an Announcement page leaves out the details and Documents it does not have", async ({
	page,
}) => {
	const announcement = await createAnnouncement("minimal");
	const publishedAt = await publish(announcement);

	await page.goto(`/announcements/${announcement.slug}`);
	const main = page.getByRole("main");
	await expect(main.getByRole("heading", { level: 1 })).toHaveText(announcement.title);
	await expect(main.getByText(`เผยแพร่ ${thaiDate(publishedAt)}`)).toBeVisible();
	await expect(fieldParts(page).card, "no details card").toHaveCount(0);
	for (const name of ["ประเภทประกาศ", "วันที่ประกาศ", "วันที่เริ่มต้น", "วันที่สิ้นสุด", "สถานะ"]) {
		await expect(main.getByRole("term").filter({ hasText: name }), name).toHaveCount(0);
	}
	await expect(main.getByRole("region", { name: "เอกสารที่เกี่ยวข้อง" })).toHaveCount(0);
});

// An Announcement's page opens on the deep field with the Post page's header and lays its details
// card over the field's lower edge (Feature 010 #316; spec #311 "An Announcement's page and a
// Document's page: the header", "The card over the field's edge", "Motion").
test.describe("an Announcement's page on the field", () => {
	/** Type, three dates, details with a heading, and two attached Documents. */
	let full: DraftFixture & { publishedAt: string; type: SyntheticTerm; documents: DraftFixture[] };
	/** An announcement date and no type: its date's pill alone, and a card of one row. */
	let untyped: DraftFixture & { publishedAt: string };
	/** Neither a type nor a date: no card, its details under the field. */
	let bare: DraftFixture;
	/** Closed yesterday, and not open yet. */
	let closed: DraftFixture;
	let upcoming: DraftFixture;
	const pathOf = (fixture: DraftFixture) => `/announcements/${fixture.slug}`;

	test.beforeAll(async () => {
		const type = await createTerm("announcement_type", "รับสมัคร");
		const file = await uploadSyntheticPdf(admin);
		const documents = [
			await createDocument("field-first", file),
			await createDocument("field-second", file),
		];
		for (const document of documents) await publish(document, undefined, "documents");
		const created = await createAnnouncement("field-full", {
			data: {
				details: [
					portableTextBlock(DETAILS_TEXT),
					portableTextBlock("ขั้นตอนการสมัคร", "h2"),
					portableTextBlock(DETAILS_END),
				],
				announcement_at: "2026-09-23T17:30:00.000Z",
				opens_at: "2026-10-01T02:00:00.000Z",
				closes_at: "2030-10-31T10:00:00.000Z",
			},
			taxonomies: { announcement_type: [type.slug] },
			references: { documents: documents.map((document) => document.id) },
		});
		full = { ...created, publishedAt: await publish(created), type, documents };
		const dated = await createAnnouncement("field-untyped", {
			data: { announcement_at: "2026-09-23T17:30:00.000Z" },
		});
		untyped = { ...dated, publishedAt: await publish(dated) };
		bare = await createAnnouncement("field-bare", {
			data: { details: [portableTextBlock(DETAILS_TEXT)] },
		});
		closed = await createAnnouncement("field-closed", {
			data: { closes_at: closeDates().yesterday },
		});
		upcoming = await createAnnouncement("field-upcoming", {
			data: { opens_at: "2030-02-03T03:00:00.000Z" },
		});
		for (const fixture of [bare, closed, upcoming]) await publish(fixture);
	});

	test("the page opens on the deep field without a ring: the breadcrumb in white, 24 px under it เผยแพร่ and the publication date in an accent-warm pill and the type in an outlined white pill, then the title as the page's one H1 in today's sizes, each on the field, 48 rem wide at most; a pill the Announcement lacks is left out, and so is the row without a pill", async ({
		page,
	}) => {
		await page.goto(pathOf(full));
		const parts = fieldParts(page);
		const date = parts.field.getByText(`เผยแพร่ ${thaiDate(full.publishedAt)}`, { exact: true });
		const type = parts.field.getByText(full.type.label, { exact: true });
		await expect(page.getByRole("heading", { level: 1 }), "one H1").toHaveCount(1);
		await expect(
			parts.field.locator(':scope > [aria-hidden="true"] > *'),
			"the field has no ring or other decoration",
		).toHaveCount(0);
		const white = await tokenColor(page, "surface-base");
		const expectedPills = {
			date: {
				fill: await tokenColor(page, "accent-warm"),
				colour: await tokenColor(page, "brand-dark"),
				type: ["13px", "20px", "600"],
				edge: "1px",
			},
			type: { fill: "rgba(0, 0, 0, 0)", colour: white, type: ["13px", "20px", "600"], edge: "1px" },
		};
		for (const viewport of [MOBILE_VIEWPORT, PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
			await page.setViewportSize(viewport);
			const label = `at ${viewport.width} px`;
			await expectStacked(label, [
				["the breadcrumb", parts.breadcrumb],
				["the date's pill", date],
				["the title", parts.title],
			]);
			const field = await boxOf(parts.field, `${label}: the field`);
			for (const [name, part] of [
				["the breadcrumb", parts.breadcrumb],
				["the date's pill", date],
				["the type's pill", type],
				["the title", parts.title],
			] as const) {
				const box = await boxOf(part, `${label}: ${name}`);
				expect(box.y, `${label}: ${name} starts on the field`).toBeGreaterThanOrEqual(field.y);
				expect(box.y + box.height, `${label}: ${name} ends on the field`).toBeLessThanOrEqual(
					field.y + field.height,
				);
			}
			const crumbs = await boxOf(parts.breadcrumb, `${label}: the breadcrumb`);
			const dateBox = await boxOf(date, `${label}: the date's pill`);
			const typeBox = await boxOf(type, `${label}: the type's pill`);
			expect(
				dateBox.y - crumbs.y - crumbs.height,
				`${label}: the pills 24 px under the breadcrumb`,
			).toBeCloseTo(24, 0);
			// The type follows the date on its row, or, too long for what is left of it, starts the
			// next row 8 px under it.
			const sameRow = Math.abs(typeBox.y - dateBox.y) <= 1;
			expect(
				sameRow
					? typeBox.x > dateBox.x + dateBox.width
					: Math.round(typeBox.x - dateBox.x) === 0 &&
							Math.round(typeBox.y - dateBox.y - dateBox.height) === 8,
				`${label}: the type after the date, or 8 px under it at the row's start`,
			).toBe(true);
			expect(
				(await boxOf(parts.header, `${label}: the header`)).width,
				`${label}: the header 48 rem wide at most`,
			).toBeCloseTo(Math.min(HEADER_WIDEST, viewport.width - 2 * gutterAt(viewport.width)), 0);
			expect(
				{ date: await pillStyle(date), type: await pillStyle(type) },
				`${label}: the pills`,
			).toEqual(expectedPills);
			for (const [name, part] of [
				["a breadcrumb's link", parts.breadcrumb.getByRole("link").first()],
				["the breadcrumb's current page", parts.breadcrumb.locator('[aria-current="page"]')],
				["the title", parts.title],
			] as const) {
				await expect(part, `${label}: ${name} in surface-base`).toHaveCSS("color", white);
			}
		}
		// The title in today's sizes: H3 below 640 px, H2 from 640 px and H1 from 1,024 px.
		for (const [width, size] of [
			[639, "24px"],
			[640, "34px"],
			[1023, "34px"],
			[1024, "46px"],
		] as const) {
			await page.setViewportSize({ width, height: 900 });
			await expect(parts.title, `the title at ${width} px`).toHaveCSS("font-size", size);
		}

		// Without a type, the date's pill is alone on its row.
		await page.goto(pathOf(untyped));
		const alone = fieldParts(page).field.getByText(/^เผยแพร่ /);
		await expect(alone.locator("xpath=.."), "the row holds the date alone").toHaveText(
			`เผยแพร่ ${thaiDate(untyped.publishedAt)}`,
		);

		// A draft has no publication date: with a type its preview's row holds the type alone, and
		// without one it has no row, its title following the breadcrumb.
		const typedDraft = await createAnnouncement("field-typed-draft", {
			taxonomies: { announcement_type: [full.type.slug] },
		});
		await page.goto((await mintPreviewLink(admin, "announcements", typedDraft.id)).toString());
		const typedPill = fieldParts(page).field.getByText(full.type.label, { exact: true });
		await expect(
			typedPill.locator("xpath=.."),
			"the typed draft's row holds its type alone",
		).toHaveText(full.type.label);
		const draft = await createAnnouncement("field-draft");
		await page.goto((await mintPreviewLink(admin, "announcements", draft.id)).toString());
		const drafted = fieldParts(page);
		await expect(drafted.title, "the draft's title").toHaveText(draft.title);
		await expect(drafted.field.getByText(/เผยแพร่/), "no publication date").toHaveCount(0);
		const crumbs = await boxOf(drafted.breadcrumb, "the draft's breadcrumb");
		expect(
			(await boxOf(drafted.title, "the draft's title")).y - crumbs.y - crumbs.height,
			"the draft's title 24 px under the breadcrumb, with no row of pills between",
		).toBeCloseTo(24, 0);
	});

	test("the details card starts 48 px above the field's lower edge below 640 px and 56 px from 640 px, where the header ends 80 and 96 px above it: white, radius 24, the deep shadow, 20 px inside, in the text column at most 48 rem wide, with the status as the dotted label; an Announcement with no details row has no card, and its field reaches 40 px under the header below 640 px and 48 px from 640 px", async ({
		page,
	}) => {
		const widths = [320, 375, 639, 640, 1440];
		for (const fixture of [full, untyped]) {
			await page.goto(pathOf(fixture));
			expect(
				await cardOverFieldEdge(page, widths),
				`${fixture.title}: the card over the field's edge`,
			).toEqual(await cardOverFieldEdgeAsSpecified(page, widths));
		}

		// The status as a dotted label, in its own fill.
		for (const [fixture, words, fill, colour] of [
			[full, "เปิดอยู่", "brand-primary", "surface-base"],
			[closed, "ปิดแล้ว", "status-closed", "text-primary"],
			[upcoming, "ยังไม่เปิด", "accent-warm", "brand-dark"],
		] as const) {
			await page.goto(pathOf(fixture));
			const status = detailOf(page, "สถานะ");
			const label = status.getByText(words, { exact: true });
			await expect(status, `${words}: in words`).toHaveText(words);
			await expect(status.getByTestId("status-dot"), `${words}: after a dot`).toHaveCount(1);
			await expect(label, `${words}: its fill`).toHaveCSS(
				"background-color",
				await tokenColor(page, fill),
			);
			await expect(label, `${words}: its words`).toHaveCSS("color", await tokenColor(page, colour));
			await expect(fieldParts(page).card, `${words}: the card over the field's edge`).toBeVisible();
		}

		// No type and no date: no card; the field is as high as the header, and the details follow it
		// (Product Owner, #316 comment 6912742335).
		await page.goto(pathOf(bare));
		const parts = fieldParts(page);
		await expect(parts.card, "no card").toHaveCount(0);
		const details = page.getByRole("main").getByText(DETAILS_TEXT, { exact: true });
		for (const width of [375, 639, 640, 1023, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const label = `${bare.title} at ${width} px`;
			const edge = await fieldEdge(parts.field, label);
			const title = await boxOf(parts.title, `${label}: the title`);
			expect(
				{
					fieldUnderHeader: Math.round(edge - title.y - title.height),
					detailsUnderField: Math.round((await boxOf(details, `${label}: the details`)).y - edge),
				},
				`${label}: the field and the details without a card`,
			).toEqual({
				fieldUnderHeader: width < 640 ? 40 : 48,
				detailsUnderField: width < 1024 ? 32 : 40,
			});
		}
	});

	test("under the card the details follow 32 px below 1,024 px and 40 px from 1,024 px, then เอกสารที่เกี่ยวข้อง 32 px under them with the section heading of Feature 008 (the folder-open tile, the label เอกสารเผยแพร่ and the H2), its rows 24 px under the heading below 640 px and 28 px from 640 px and 14 px apart, each titled with an H3", async ({
		page,
	}) => {
		await page.goto(pathOf(full));
		const main = page.getByRole("main");
		const parts = fieldParts(page);
		const detailsStart = main.getByText(DETAILS_TEXT, { exact: true });
		const detailsEnd = main.getByText(DETAILS_END, { exact: true });
		const related = main.getByRole("region", { name: RELATED.title });
		const heading = related.getByRole("heading", { level: 2, name: RELATED.title });
		const label = related.getByText(RELATED.label, { exact: true });
		const tile = related.locator("svg.lucide-folder-open").locator("xpath=..");
		const rows = related.getByRole("article");
		await expect(rows, "a row for each attached Document").toHaveCount(2);
		await expect(
			rows.getByRole("heading", { level: 3 }),
			"each row's title an H3 under the section's H2",
		).toHaveCount(2);
		await expect(tile, "the folder-open tile is decorative").toHaveAttribute("aria-hidden", "true");
		await expect(label, "the label in brand-primary").toHaveCSS(
			"color",
			await tokenColor(page, "brand-primary"),
		);
		await expect(tile, "the tile's gradient, as a section heading on the page's colour").toHaveCSS(
			"background-image",
			/linear-gradient/,
		);
		for (const width of [320, 375, 639, 640, 1023, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const at = `at ${width} px`;
			const card = await boxOf(parts.card, `${at}: the card`);
			const start = await boxOf(detailsStart, `${at}: the details`);
			const end = await boxOf(detailsEnd, `${at}: the details' end`);
			const region = await boxOf(related, `${at}: เอกสารที่เกี่ยวข้อง`);
			const tileBox = await boxOf(tile, `${at}: the tile`);
			const headingBox = await boxOf(heading, `${at}: the H2`);
			const labelBox = await boxOf(label, `${at}: the label`);
			const first = await boxOf(rows.first(), `${at}: the first row`);
			const second = await boxOf(rows.nth(1), `${at}: the second row`);
			expect(
				{
					detailsUnderCard: Math.round(start.y - card.y - card.height),
					relatedUnderDetails: Math.round(region.y - end.y - end.height),
					labelAboveHeading: labelBox.y < headingBox.y,
					tileBeforeHeading: tileBox.x + tileBox.width <= headingBox.x,
					rowsUnderHeading: Math.round(
						first.y - Math.max(tileBox.y + tileBox.height, headingBox.y + headingBox.height),
					),
					rowsApart: Math.round(second.y - first.y - first.height),
				},
				`${at}: the details and เอกสารที่เกี่ยวข้อง`,
			).toEqual({
				detailsUnderCard: width < 1024 ? 32 : 40,
				relatedUnderDetails: 32,
				labelAboveHeading: true,
				tileBeforeHeading: true,
				rowsUnderHeading: width < 640 ? 24 : 28,
				rowsApart: 14,
			});
		}
	});

	test("with motion allowed the header rises in as the page opens and the card after it, while the breadcrumb, the details and the related Documents show at once; with reduced motion preferred, and on paper, nothing moves, and the page's height and each part's place are the same either way", async ({
		page,
	}) => {
		const main = page.getByRole("main");
		const parts = fieldParts(page);
		const date = parts.field.getByText(/^เผยแพร่ /);
		const details = main.getByText(DETAILS_TEXT, { exact: true });
		const related = main.getByRole("region", { name: RELATED.title });
		const atOnce: Array<[string, Locator]> = [
			["the breadcrumb", parts.breadcrumb],
			["the details", details],
			["เอกสารที่เกี่ยวข้อง", related],
			["a related Document's row", related.getByRole("article").first()],
		];
		const placed: Array<[string, Locator]> = [
			["the field", parts.field],
			["the title", parts.title],
			["the card", parts.card],
			...atOnce,
		];
		const running = () => page.evaluate(() => document.getAnimations().length);
		const layouts = async () => {
			const read = [];
			for (const viewport of [PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
				await page.setViewportSize(viewport);
				await page.evaluate(() => window.scrollTo(0, 0));
				const places = [];
				for (const [name, part] of placed) places.push([name, await boxOf(part, name)]);
				read.push({
					height: await page.evaluate(() => document.documentElement.scrollHeight),
					places,
				});
			}
			return read;
		};

		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto(pathOf(full));
		expect(await running(), "reduced: nothing is mid-animation").toBe(0);
		expect(await heldBack(main), "reduced: nothing waits for an effect").toEqual([]);
		const still = await layouts();

		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto(pathOf(full), { waitUntil: "commit" });
		await expect(parts.title).toBeVisible();
		const headerEnters = await entersAfter(parts.title);
		expect(
			{
				title: headerEnters,
				date: await entersAfter(date),
				cardAfterHeader: (await entersAfter(parts.card)) > headerEnters,
			},
			"the header rises in as the page opens, the card after it",
		).toEqual({ title: 0, date: 0, cardAfterHeader: true });
		for (const [name, part] of atOnce) {
			expect(await entersAfter(part), `${name} shows at once`).toBe(-1);
		}
		await expect
			.poll(() => heldBack(main), { message: "the page shows whole after the entrance" })
			.toEqual([]);
		expect(await layouts(), "the page with motion, after its entrance").toEqual(still);

		await page.emulateMedia({ media: "print", reducedMotion: "no-preference" });
		await page.goto(pathOf(full));
		await expect(parts.title).toBeVisible();
		expect(await running(), "on paper: nothing is mid-animation").toBe(0);
		expect(await heldBack(main), "on paper: nothing waits for an effect").toEqual([]);
		await page.emulateMedia({ media: "screen", reducedMotion: "reduce" });
	});
});

test("a draft, unpublished or trashed Announcement answers the site 404 and stays out of the list", async ({
	page,
}) => {
	const draft = await createAnnouncement("hidden-draft");
	const unpublished = await createAnnouncement("hidden-unpublished");
	const trashed = await createAnnouncement("hidden-trashed");
	await publish(unpublished);
	await publish(trashed);
	expect((await unpublishEntry(admin, "announcements", unpublished.id)).ok, "unpublish").toBe(true);
	expect((await trashEntry(admin, "announcements", trashed.id)).ok, "trash").toBe(true);
	const hidden = [draft, unpublished, trashed];

	for (const announcement of hidden) {
		await expectSiteNotFound(page, `/announcements/${announcement.slug}`, announcement.title);
	}
	await page.goto("/announcements");
	expect(ownTitles(await listedTitles(page), hidden), "the list hides them").toEqual([]);
});

test("a signed preview link renders a draft Announcement, and the same address without a valid token answers 404", async ({
	page,
}) => {
	const draft = await createAnnouncement("preview");
	const link = await expectPreviewRenders(
		page,
		admin,
		"announcements",
		draft,
		`/announcements/${draft.slug}`,
	);

	await expectSiteNotFound(page, link.pathname, "the draft without a token");
});

test("the Announcement pages carry their title, description, absolute canonical address and OG tags, with the SEO fields first and the start of the details as the fallback", async ({
	page,
}) => {
	const { siteTitle, separator } = await siteTitleParts(admin);
	const meta = (selector: string) => page.locator(selector).first();
	const opening = `${SYNTHETIC_FIXTURE_MARK} ประกาศรับสมัครอาสาสมัครสาธารณสุขประจำหมู่บ้าน`;
	const details = [portableTextBlock(opening), portableTextBlock("ย่อหน้าที่สอง ".repeat(30))];
	const plain = await createAnnouncement("seo-plain", { data: { details } });
	const seoTitle = `${SYNTHETIC_FIXTURE_MARK} ชื่อประกาศสำหรับเครื่องมือค้นหา`;
	const seoDescription = `${SYNTHETIC_FIXTURE_MARK} คำอธิบายประกาศจากช่อง SEO`;
	const tuned = await createAnnouncement("seo-tuned", {
		data: { details },
		seo: { title: seoTitle, description: seoDescription },
	});
	await publish(plain);
	await publish(tuned);

	await page.goto(`/announcements/${plain.slug}`);
	await expect(page).toHaveTitle(`${plain.title}${separator}${siteTitle}`);
	const description = await meta('meta[name="description"]').getAttribute("content");
	expect(description, "the description starts with the details").toMatch(
		new RegExp(`^${opening.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`),
	);
	expect(description!.length, "the description is short").toBeLessThanOrEqual(160);
	expect(description, "and marks where it was cut").toMatch(/…$/);
	await expect(meta('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}/announcements/${plain.slug}`,
	);
	await expect(meta('meta[property="og:title"]')).toHaveAttribute("content", plain.title);
	await expect(meta('meta[property="og:url"]')).toHaveAttribute(
		"content",
		`${origin}/announcements/${plain.slug}`,
	);
	await expect(meta('meta[name="robots"]')).toHaveCount(0);

	await page.goto(`/announcements/${tuned.slug}`);
	await expect(page).toHaveTitle(`${seoTitle}${separator}${siteTitle}`);
	await expect(meta('meta[name="description"]')).toHaveAttribute("content", seoDescription);
	await expect(meta('meta[property="og:title"]')).toHaveAttribute("content", seoTitle);

	for (const path of ["/announcements", "/announcements?type=procurement"]) {
		await page.goto(path);
		await expect(page).toHaveTitle(`ประกาศ${separator}${siteTitle}`);
		await expect(meta('meta[name="description"]')).toHaveAttribute("content", ANNOUNCEMENTS_LEAD);
		await expect(meta('link[rel="canonical"]')).toHaveAttribute("href", `${origin}${path}`);
		await expect(meta('meta[property="og:type"]')).toHaveAttribute("content", "website");
	}
});

test.describe("accessibility and reflow", () => {
	let paths: string[];

	test.beforeAll(async () => {
		const closes = closeDates();
		const type = await createTerm("announcement_type", "ประชาสัมพันธ์");
		const file = await uploadSyntheticPdf(admin);
		const document = await createDocument("a11y-attached", file);
		await publish(document, undefined, "documents");
		const detailed = await createAnnouncement("a11y", {
			data: {
				details: [
					portableTextBlock(`${SYNTHETIC_FIXTURE_MARK} รายละเอียดประกาศสำหรับตรวจการเข้าถึง`),
					portableTextBlock("ขั้นตอนการสมัคร", "h2"),
					portableTextBlock("ยื่นใบสมัครพร้อมสำเนาบัตรประชาชน"),
				],
				announcement_at: "2030-02-02T03:00:00.000Z",
				opens_at: "2030-02-03T03:00:00.000Z",
				closes_at: "2030-02-28T03:00:00.000Z",
			},
			taxonomies: { announcement_type: [type.slug] },
			references: { documents: [document.id] },
		});
		const closed = await createAnnouncement("a11y-closed", {
			data: { closes_at: closes.yesterday },
			taxonomies: { announcement_type: [type.slug] },
		});
		await publish(detailed);
		await publish(closed);
		paths = [
			"/announcements",
			"/announcements?page=10000",
			`/announcements/${detailed.slug}`,
			`/announcements/${closed.slug}`,
		];
	});

	testAccessibilityAndReflow("the Announcement pages", () => paths);
});
