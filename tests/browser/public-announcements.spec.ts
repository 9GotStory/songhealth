// Announcements (#56; spec #51 "Public reads" (Announcements) and "Errors, redirects, preview and
// SEO").
//
// A citizen reads published Announcements at /announcements: the current ones first, then the
// closed ones, each newest first by announcement date, where an Announcement without one takes its
// place by its publication. An Announcement is current when it has no close date, or its close
// date is today or later in Bangkok. One with open or close dates states in text whether it is not
// open yet, open or closed (ยังไม่เปิด, เปิดอยู่, ปิดแล้ว), by the Bangkok day. Each Announcement's page
// at /announcements/{slug} opens on the light hero with its type, its state and its dates, and the
// Documents attached to it as file rows in the hero's card, then its details and three others of
// its type (Feature 021 #704; `docs/design/DESIGN.md` §9.4). Drafts, unpublished and trashed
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
	deleteMedia,
} from "./cms.helpers";
import { listedDocuments } from "../../scripts/migration/verify.ts";
import {
	DESKTOP_VIEWPORT,
	HOME_CRUMB,
	HERO_WIDTHS,
	LONGEST_TITLE,
	LONGEST_TOPIC,
	LeadingEntries,
	TEXT_SPACING,
	announcementDateTileOf,
	chipsOf,
	chipsWith,
	dateTile,
	dateTileRowAnswers,
	dateTileRowLies,
	dateTileRowLiesAsSpecified,
	drawingRounds,
	emptyLook,
	emptyLookAsSpecified,
	emptyStateAsSpecified,
	emptyStateShown,
	pressedView,
	stopsMissed,
	isoDay,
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
	detailOf,
	entersAfter,
	gutterAt,
	heldBack,
	expect,
	expectBreadcrumb,
	expectPreviewRenders,
	expectSiteNotFound,
	listedItem,
	listedTitles,
	ownTitles,
	rowTileLook,
	siteTitleParts,
	test,
	testAccessibilityAndReflow,
	thaiDate,
	tokenColor,
	linkCoversRow,
	menuEntry,
	shownBox,
	heroFactsForm,
	waveAndNext,
	fluid,
	heroFactsAsSpecified,
	roomUnderHero,
	keyboardHrefsFrom,
	expectFocusRingWhole,
	shownWhole,
	itemPageMotion,
	itemPageMotionAsSpecified,
	pressLowerCorner,
	pressInside,
} from "./public.helpers";

/** The fixed number of Announcements a list page shows. */
const PAGE_SIZE = 20;

/** The lead of /announcements, under its heading. */
const ANNOUNCEMENTS_LEAD = "ประกาศของสำนักงานสาธารณสุขอำเภอสองที่ประชาชนควรทราบหรือต้องดำเนินการ";
/** The name of the row of types in the list's hero, for assistive technology. */
const TYPES_ROW = "ประเภทประกาศ";
/** The heading of the card that lists an Announcement's Documents. */
const RELATED = "เอกสารที่เกี่ยวข้อง";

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

	const own: Record<string, unknown> = {};
	for (const [name, { slug }] of Object.entries({ today, yesterday, none })) {
		await page.goto(`/announcements/${slug}`);
		own[name] = {
			title: await page.getByRole("heading", { level: 1 }).allInnerTexts(),
			state: await pageParts(page).state.allTextContents(),
			closes: await detailOf(page, "ปิดรับ").allInnerTexts(),
		};
	}
	expect(own).toEqual({
		today: { title: [today.title], state: ["เปิดอยู่"], closes: [thaiDate(closes.today)] },
		yesterday: {
			title: [yesterday.title],
			state: ["ปิดแล้ว"],
			closes: [thaiDate(closes.yesterday)],
		},
		none: { title: [none.title], state: [], closes: [] },
	});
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
			lie.push(await dateTileRowLies(listedItem(page, title), type.label));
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
				dateTileRowLiesAsSpecified(width, {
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
			tile: await dateTile(page, shown, label === "closed"),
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
	const rows = [0, 2].map((index) => ({
		name: `row ${index + 1}`,
		row: listedItem(page, items[index].title),
	}));
	const { seen, expected } = await dateTileRowAnswers(page, () => page.goto(listPath(type)), rows);
	expect(await listParts(page).rows.count(), "the rows of the view").toBe(items.length);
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
		await dateTile(page, thaiDate("2030-12-31T03:00:00.000Z"), true),
	);
});

/** The parts of an Announcement's page, as the page shows them now. */
function pageParts(page: Page) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	const card = hero.getByRole("region", { name: RELATED, exact: true });
	const foot = main
		.getByRole("region")
		.filter({ has: page.getByRole("link", { name: /^ดูทั้งหมด / }) });
	return {
		main,
		hero,
		breadcrumb: hero.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		types: hero.getByRole("navigation", { name: TYPES_ROW, exact: true }),
		published: hero.getByText(/^เผยแพร่ /),
		title: hero.getByRole("heading", { level: 1 }),
		state: hero.getByText(/^(ยังไม่เปิด|เปิดอยู่|ปิดแล้ว)$/),
		facts: hero.locator("dl"),
		card,
		rows: card.getByRole("article"),
		foot,
		others: foot.getByRole("article"),
	};
}

/** The drawings of the page's hero, beside a card and around the centred words. */
const PAGE_DRAWINGS = { card: ["document", "megaphone"], page: ["megaphone", "document"] };

/** What each file row of `rows` says and opens, in order. */
const fileRowsOf = (rows: Locator) =>
	rows.evaluateAll((all) =>
		all.map((row) => {
			const said = (part: Element | null | undefined) =>
				part?.textContent.replace(/\s+/g, " ").trim();
			const kind = row.querySelector('[data-testid="file-kind"]');
			const download = row.querySelector<HTMLAnchorElement>("a[download]");
			return {
				kind: [said(kind), kind?.closest('[aria-hidden="true"]') !== null],
				lines: [...row.querySelectorAll("p, h3")].map(said),
				page: row.querySelector("h3 a")?.getAttribute("href"),
				download: download && [
					said(download),
					download.getAttribute("href"),
					download.getAttribute("download"),
				],
				links: row.querySelectorAll("a").length,
			};
		}),
	);

test("an Announcement's page shows its type, title, state, dates and text, and in the hero's card its published Documents in the order they were attached, each a file row: its kind, a line of its type, fiscal year, kind and size without what it lacks, its title to the Document's page, the label of a superseded one, and ดาวน์โหลด, or ไฟล์ไม่พร้อมให้บริการ for a file that is gone", async ({
	page,
}) => {
	const type = await createTerm("announcement_type", "รับสมัคร");
	const documentType = await createTerm("document_type", "ใบสมัคร");
	const file = await uploadSyntheticPdf(admin);
	const gone = await uploadSyntheticPdf(admin);
	const typed = { document_type: [documentType.slug] };
	const attach = (label: string, fields: Parameters<typeof createSyntheticDocument>[2]) =>
		createSyntheticDocument(admin, label, { file, ...fields });
	const full = await attach("attached-full", { data: { fiscal_year: 2570 }, taxonomies: typed });
	const bare = await attach("attached-bare", {});
	const old = await attach("attached-old", {
		data: { fiscal_year: 2569, domain_status: "superseded" },
	});
	const lost = await attach("attached-lost", { file: gone, taxonomies: typed });
	const draft = await attach("attached-draft", {});
	const unpublished = await attach("attached-unpublished", {});
	const trashed = await attach("attached-trashed", {});
	for (const document of [full, bare, old, lost, unpublished, trashed]) {
		await publish(document, undefined, "documents");
	}
	const announcement = await createAnnouncement("detail", {
		data: {
			details: [portableTextBlock(DETAILS_TEXT)],
			// 23 Sep 2026 17:30 UTC is already 24 Sep in Bangkok.
			announcement_at: "2026-09-23T17:30:00.000Z",
			opens_at: "2026-10-01T02:00:00.000Z",
			closes_at: "2030-10-31T10:00:00.000Z",
		},
		taxonomies: { announcement_type: [type.slug] },
		references: {
			documents: [bare, draft, full, unpublished, old, trashed, lost].map(({ id }) => id),
		},
	});
	await publish(announcement);
	expect((await unpublishEntry(admin, "documents", unpublished.id)).ok, "unpublish").toBe(true);
	expect((await trashEntry(admin, "documents", trashed.id)).ok, "trash").toBe(true);
	expect((await deleteMedia(admin, gone.mediaId)).ok, "deleting the file").toBe(true);

	const response = await page.goto(`/announcements/${announcement.slug}`);
	expect(response?.status(), "GET the Announcement page").toBe(200);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(announcement.title);
	await expect(page.getByRole("main").getByText(DETAILS_TEXT, { exact: true })).toBeVisible();
	await expectBreadcrumb(
		page,
		[HOME_CRUMB, SECTION_CRUMBS.news, ["ประกาศ", "/announcements"]],
		announcement.title,
	);
	const { state, card, rows, types } = pageParts(page);
	const download = (document: DraftFixture) => [
		`ดาวน์โหลด ${document.title} (PDF, 2 KB)`,
		`/_emdash/api/media/file/${file.storageKey}`,
		file.filename,
	];
	expect({
		types: await chipsOf(types),
		state: await state.allTextContents(),
		dates: [
			await detailOf(page, "วันที่ประกาศ").allInnerTexts(),
			await detailOf(page, "เปิดรับ").allInnerTexts(),
			await detailOf(page, "ปิดรับ").allInnerTexts(),
		],
		heading: await card.getByRole("heading", { level: 2 }).allTextContents(),
		rows: await fileRowsOf(rows),
		list: await rows.evaluateAll((all) => all.every((row) => row.closest("li") !== null)),
		// What the migration's check of a target reads in the page (scripts/migration.ts verify).
		verified: listedDocuments(await response!.text()),
	}).toEqual({
		types: await chipsWith(page, [[type.label, listPath(type)]], undefined),
		state: ["เปิดอยู่"],
		dates: [["24 ก.ย. 2569"], ["1 ต.ค. 2569"], ["31 ต.ค. 2573"]],
		heading: [RELATED],
		rows: [
			{
				kind: ["PDF", true],
				lines: ["PDF · 2 KB", bare.title],
				page: `/documents/${bare.slug}`,
				download: download(bare),
				links: 2,
			},
			{
				kind: ["PDF", true],
				lines: [`${documentType.label} · ปีงบประมาณ 2570 · PDF · 2 KB`, full.title],
				page: `/documents/${full.slug}`,
				download: download(full),
				links: 2,
			},
			{
				kind: ["PDF", true],
				lines: ["ปีงบประมาณ 2569 · PDF · 2 KB", old.title, "ถูกแทนที่แล้ว"],
				page: `/documents/${old.slug}`,
				download: download(old),
				links: 2,
			},
			{
				kind: ["ไฟล์", true],
				lines: [documentType.label, lost.title, "ไฟล์ไม่พร้อมให้บริการ"],
				page: `/documents/${lost.slug}`,
				download: null,
				links: 1,
			},
		],
		list: true,
		verified: [bare, full, old, lost].map(({ slug }) => slug),
	});
	for (const width of [375, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await expectNoAxeViolations(page, `its files at ${width} px`);
	}
});

test("an Announcement's page opens on the light hero: the breadcrumb, a chip for each of its types to the list narrowed to it, its title as the page's one H1, 44 px at most, its state in a pill without a dot, and วันที่ประกาศ, เปิดรับ and ปิดรับ behind green rules, each once and only when it is set; เผยแพร่ shows only without วันที่ประกาศ; with files the card stands at their right from 1,024 px and under them below, a document and a megaphone at its corners; without one the words are centred, with a megaphone and a document at the hero's top corners from 1,024 px; axe finds no violation in any of these at 375 and 1,440 px", async ({
	page,
}) => {
	test.setTimeout(240_000);
	const first = await createTerm("announcement_type", "ก ประชุม");
	const second = await createTerm("announcement_type", "ข อบรม");
	const document = await createDocument("hero-file", await uploadSyntheticPdf(admin));
	await publish(document, undefined, "documents");
	const draft = await createDocument("hero-draft", await uploadSyntheticPdf(admin));
	const announced = { announcement_at: "2026-09-23T17:30:00.000Z" };
	const ANNOUNCED = ["วันที่ประกาศ", "24 ก.ย. 2569"];
	const yesterday = closeDates().yesterday;
	const cases: Array<{
		name: string;
		data: Record<string, unknown>;
		types?: SyntheticTerm[];
		files?: boolean;
		state?: "open" | "upcoming" | "closed";
		facts: string[][];
	}> = [
		{
			name: "files",
			data: { ...announced, opens_at: "2026-10-01T02:00:00.000Z", closes_at: isoDay(2030, 10, 31) },
			types: [first],
			files: true,
			state: "open",
			facts: [ANNOUNCED, ["เปิดรับ", "1 ต.ค. 2569"], ["ปิดรับ", "31 ต.ค. 2573"]],
		},
		{
			name: "closed, of two types, without an announcement date",
			data: { closes_at: yesterday },
			types: [first, second],
			state: "closed",
			facts: [["ปิดรับ", thaiDate(yesterday)]],
		},
		{
			name: "not open yet",
			data: { ...announced, opens_at: isoDay(2030, 2, 3), closes_at: isoDay(2030, 2, 28) },
			types: [first],
			state: "upcoming",
			facts: [ANNOUNCED, ["เปิดรับ", "3 ก.พ. 2573"], ["ปิดรับ", "28 ก.พ. 2573"]],
		},
		{
			name: "open without a closing date",
			data: { ...announced, opens_at: "2026-10-01T02:00:00.000Z" },
			state: "open",
			facts: [ANNOUNCED, ["เปิดรับ", "1 ต.ค. 2569"]],
		},
		{ name: "its announcement date alone", data: announced, facts: [ANNOUNCED] },
		{ name: "neither a type nor a date", data: {}, facts: [] },
	];
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [index, { name, data, types = [], files = false, state, facts }] of cases.entries()) {
		const announcement = await createAnnouncement(`hero-${index}`, {
			data,
			taxonomies: { announcement_type: types.map(({ slug }) => slug) },
			// A Document that is not published is none.
			references: { documents: files ? [document.id, draft.id] : [draft.id] },
		});
		const at = await publish(announcement);
		await page.goto(`/announcements/${announcement.slug}`);
		const parts = pageParts(page);
		const { hero } = parts;
		const token = (color: string) => tokenColor(page, color);
		const white = await token("surface-base");
		const dark = await token("brand-dark");
		const soft = await token("text-secondary-on-soft");
		const warm = await token("accent-warm");
		seen[name] = {
			headings: await page.getByRole("heading", { level: 1 }).allInnerTexts(),
			published: (await parts.published.allTextContents()).map((text) =>
				text.replace(/\s+/g, " ").trim(),
			),
			types: (await parts.types.count()) ? await chipsOf(parts.types) : "none",
			chip:
				types.length > 0 && (await parts.types.count())
					? await parts.types
							.getByRole("link")
							.first()
							.evaluate((link) => getComputedStyle(link).borderTopWidth)
					: "none",
			state: await parts.state.evaluateAll((pills) =>
				pills.map((pill) => {
					const style = getComputedStyle(pill);
					return [
						pill.textContent.trim(),
						// No dot: neither a part of its own nor one its style draws.
						pill.childElementCount,
						getComputedStyle(pill, "::before").content,
						getComputedStyle(pill, "::after").content,
						style.backgroundColor,
						style.color,
						style.borderTopColor,
						style.fontSize,
						style.fontWeight,
						style.borderTopLeftRadius,
						// A line of 18 px text whole, its low vowels too, and the edge.
						Math.round(pill.getBoundingClientRect().height),
					];
				}),
			),
			card: await parts.card.count(),
		};
		const look = {
			open: ["เปิดอยู่", 0, "none", "none", dark, white, dark],
			upcoming: ["ยังไม่เปิด", 0, "none", "none", warm, dark, warm],
			closed: ["ปิดแล้ว", 0, "none", "none", "rgba(0, 0, 0, 0)", soft, soft],
		};
		expected[name] = {
			headings: [announcement.title],
			published: "announcement_at" in data ? [] : [`เผยแพร่ ${thaiDate(at)}`],
			types: types.length
				? await chipsWith(
						page,
						types.map((type) => [type.label, listPath(type)] as const),
						undefined,
					)
				: "none",
			chip: types.length ? "1px" : "none",
			state: state ? [[...look[state], "18px", "600", "999px", 32]] : [],
			card: files ? 1 : 0,
		};
		const words = [parts.breadcrumb, parts.types, parts.published, parts.title, parts.state];
		const shown = words.length - (types.length ? 0 : 1) - (state ? 0 : 1);
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			const where = `${name} at ${width} px`;
			const title = await shownBox(parts.title);
			const chips = await shownBox(parts.types);
			const over = (await shownBox(parts.published)) ?? title;
			const pill = await shownBox(parts.state.locator("xpath=.."));
			seen[where] = {
				form: await heroFormOf(page, {
					hero,
					// The row of dates starts its words at the left in both forms, so it is read apart.
					words: files ? [...words, parts.facts] : words,
					title: parts.title,
					card: parts.card,
				}),
				chips: chips && over && [chips.height >= 44, Math.round(over.y - chips.y - chips.height)],
				state: pill && title && Math.round(pill.y - title.y - title.height),
				facts: await heroFactsForm(page, {
					facts: parts.facts,
					title: parts.title,
					over: state ? parts.state.locator("xpath=..") : parts.title,
				}),
				size: (await parts.title.count())
					? Math.round((await textStyle(parts.title)).size)
					: "no title",
				wave: (await hero.count()) ? (await waveAndNext(hero)).whole : "no hero",
			};
			expected[where] = {
				form: {
					words: shown - ("announcement_at" in data ? 1 : 0) + (files ? 1 : 0),
					stacked: true,
					centred: files ? (expect.any(Boolean) as unknown) : true,
					aligned: !files,
					card: !files ? "none" : width >= 1024 ? "beside" : "under",
					drawings: files ? PAGE_DRAWINGS.card : width >= 1024 ? PAGE_DRAWINGS.page : [],
					hidden: true,
					covered: [],
				},
				chips: types.length ? [true, 12] : undefined,
				state: state ? Math.round(fluid(width, 16, 0.02, 24)) : undefined,
				facts: heroFactsAsSpecified(facts, {
					width,
					centred: !files,
					rule: await token("brand-primary"),
					value: dark,
				}),
				size: Math.round(fluid(width, 26, 0.034, 44)),
				wave: true,
			};
			if (width === 375 || width === 1440) await expectNoAxeViolations(page, where);
		}
	}
	expect(seen).toEqual(expected);
});

/** How the file rows of `card` lie as the page is laid out now, and their look. */
const fileRowsLie = (card: Locator) =>
	card.evaluate((card) => {
		const px = (length: number) => Math.round(length);
		const box = (part: Element | null | undefined) => part?.getBoundingClientRect();
		const bottom = (rect: DOMRect) => rect.top + rect.height;
		const [first, second] = card.querySelectorAll("article");
		if (!first || !second) return "no two rows";
		const inside = getComputedStyle(first);
		const place = box(first)!;
		const tile = first.querySelector('[data-testid="file-kind"]');
		const [kind, title, get] = [
			box(tile),
			box(first.querySelector("h3")),
			box(first.querySelector("a[download]")),
		];
		const facts = box(first.querySelector("p"));
		const heading = box(card.querySelector("h2"));
		const link = first.querySelector("h3 a");
		if (!tile || !kind || !title || !link || !get || !facts || !heading) return "a part is missing";
		const [left, right] = [
			place.left + parseFloat(inside.paddingLeft),
			place.right - parseFloat(inside.paddingRight),
		];
		const words = getComputedStyle(tile);
		const button = getComputedStyle(first.querySelector("a[download]")!);
		const typeOf = (selector: string) => {
			const { fontSize, fontWeight, color } = getComputedStyle(card.querySelector(selector)!);
			return [fontSize, fontWeight, color];
		};
		return {
			card: [
				getComputedStyle(card).borderTopLeftRadius,
				px(place.left - box(card)!.left),
				px(place.top - bottom(heading)),
				getComputedStyle(card).boxShadow,
			],
			type: ["h2", "article p", "article h3", "article a[download]"].map(typeOf),
			row: [inside.borderTopLeftRadius, inside.backgroundColor, inside.boxShadow],
			inside: [inside.paddingTop, inside.paddingLeft],
			apart: px(box(second)!.top - bottom(place)),
			tile: [px(kind.width), px(kind.height), words.borderRadius, words.backgroundColor],
			kind: [words.color, words.fontSize, words.fontWeight],
			atStart: px(kind.left - left),
			toWords: px(title.left - kind.right),
			factsOverTitle: bottom(facts) <= title.top + 1,
			factLines: px(
				facts.height / parseFloat(getComputedStyle(first.querySelector("p")!).lineHeight),
			),
			// A mark stays on the line of the fact it follows.
			marksAtStart: [...first.querySelectorAll('p [aria-hidden="true"]')].filter(
				(mark) => box(mark)!.left <= facts.left + 1,
			).length,
			// The title's ring, 3 px wide, stays in the room under the facts line's letters.
			ringClear:
				box(link)!.top - parseFloat(getComputedStyle(link).outlineOffset) - 3 >= bottom(facts) - 4,
			button: [button.backgroundColor, button.borderTopLeftRadius, px(get.height)],
			buttonAt:
				px(get.width) === px(right - left)
					? { across: px(get.top - Math.max(bottom(kind), bottom(title))) }
					: {
							right: px(right - get.right),
							beside: get.left >= title.right,
							middle: Math.abs(get.top + get.height / 2 - place.top - place.height / 2) <= 1,
						},
		};
	});

test("the hero's card lists its files as rows 12 px apart: each radius 20 on the page's tint, a 52 by 60 px tile with the kind alone, its words 16 px from it, the facts over the title, in one line where there is room, each whole with its mark, and the button in brand-dark, 48 px high, across the row up to 639 px and at its right from 640 px", async ({
	page,
}) => {
	const type = await createTerm("document_type", "ใบสมัคร");
	const file = await uploadSyntheticPdf(admin);
	const documents = [
		await createDocument("lies-first", file, { document_type: [type.slug] }),
		await createDocument("lies-second", file),
	];
	for (const document of documents) await publish(document, undefined, "documents");
	const announcement = await createAnnouncement("lies", {
		references: { documents: documents.map(({ id }) => id) },
	});
	await publish(announcement);
	await page.goto(`/announcements/${announcement.slug}`);
	const { card } = pageParts(page);
	const lift = await tokenShadow(page, "lift");
	const [white, dark, tint, soft, quiet] = [
		await tokenColor(page, "surface-base"),
		await tokenColor(page, "brand-dark"),
		await tokenColor(page, "bg-page"),
		await tokenColor(page, "surface-soft"),
		await tokenColor(page, "text-secondary-on-soft"),
	];
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = (await card.count()) ? await fileRowsLie(card) : "no card";
		const wide = width >= 640;
		expected[width] = {
			card: ["28px", Math.round(fluid(width, 16, 0.024, 28)), 14, lift],
			type: [
				["22px", "500", dark],
				["14px", "400", quiet],
				["17px", "500", dark],
				["16px", "600", white],
			],
			row: ["20px", tint, "none"],
			inside: wide ? ["18px", "24px"] : ["16px", "16px"],
			apart: 12,
			tile: [52, 60, "14px 18px 14px 14px", soft],
			kind: [dark, "14px", "600"],
			atStart: 0,
			toWords: 16,
			factsOverTitle: true,
			factLines: width === 1023 ? 1 : expect.any(Number),
			marksAtStart: 0,
			ringClear: true,
			button: [dark, "999px", 48],
			buttonAt: wide ? { right: 0, beside: true, middle: true } : { across: expect.any(Number) },
		};
	}
	expect(seen).toEqual(expected);

	// The kind and the size have room at every one of these widths, and break at none.
	const broken = await card.evaluate((card) => {
		const line = card.querySelector<HTMLElement>("article p")!;
		const facts = [...line.children].slice(-2);
		const most = parseFloat(getComputedStyle(line).lineHeight) + 1;
		const at: number[] = [];
		for (let width = 60; width <= 300; width += 4) {
			line.style.width = `${width}px`;
			if (facts.some((fact) => fact.getBoundingClientRect().height > most)) at.push(width);
		}
		return { facts: facts.map((fact) => fact.textContent.trim()), at };
	});
	expect(broken).toEqual({
		facts: [expect.stringMatching(/^PDF\s·$/), expect.stringMatching(/^\d+ KB$/)],
		at: [],
	});
});

test("beside up to three files the words stand in the middle of the card's height from 1,024 px, and beside more they start 16 to 44 px under its top", async ({
	page,
}) => {
	const file = await uploadSyntheticPdf(admin);
	const documents: DraftFixture[] = [];
	for (const name of ["first", "second", "third", "fourth"]) {
		const document = await createDocument(`beside-${name}`, file);
		await publish(document, undefined, "documents");
		documents.push(document);
	}
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const count of [3, 4]) {
		const announcement = await createAnnouncement(`beside-${count}`, {
			data: { announcement_at: "2026-09-23T17:30:00.000Z" },
			references: { documents: documents.slice(0, count).map(({ id }) => id) },
		});
		await publish(announcement);
		await page.goto(`/announcements/${announcement.slug}`);
		const { title, facts, card } = pageParts(page);
		for (const width of [1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const where = `${count} files at ${width} px`;
			const [top, end, beside] = [
				await boxOf(title, where),
				await boxOf(facts, where),
				await boxOf(card, where),
			];
			const middle = (top.y + end.y + end.height) / 2 - beside.y - beside.height / 2;
			seen[where] =
				count > 3
					? { under: Math.round(top.y - beside.y) }
					: { fromMiddle: Math.abs(middle) <= 1, under: top.y - beside.y > 44 };
			expected[where] =
				count > 3
					? { under: Math.round(fluid(width, 16, 0.03, 44)) }
					: { fromMiddle: true, under: true };
		}
	}
	expect(seen).toEqual(expected);
});

test("in a file row the title is underlined under the pointer and the button turns brand-primary, each alone, the row, the card and their places stay as they are with motion allowed, and the drawings at the card's corners take no press", async ({
	page,
}) => {
	const document = await createDocument("answers", await uploadSyntheticPdf(admin));
	await publish(document, undefined, "documents");
	const announcement = await createAnnouncement("answers", {
		references: { documents: [document.id] },
	});
	await publish(announcement);
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(`/announcements/${announcement.slug}`);
	const { hero, card, rows } = pageParts(page);
	const title = rows.getByRole("link", { name: document.title, exact: true });
	const button = rows.getByRole("link", { name: /^ดาวน์โหลด / });
	const read = async () =>
		(await title.count()) === 1 && (await button.count()) === 1
			? {
					title: await title.evaluate((link) => {
						const { textDecorationLine, textDecorationThickness, textUnderlineOffset } =
							getComputedStyle(link);
						return [textDecorationLine, textDecorationThickness, textUnderlineOffset];
					}),
					button: await button.evaluate((link) => getComputedStyle(link).backgroundColor),
					row: await rows.first().evaluate((row) => {
						const { backgroundColor, boxShadow } = getComputedStyle(row);
						return [backgroundColor, boxShadow, Math.round(row.getBoundingClientRect().y)];
					}),
					card: await card.evaluate((card) => [
						getComputedStyle(card).boxShadow,
						Math.round(card.getBoundingClientRect().y),
					]),
				}
			: undefined;
	const rest = await read();
	const seen: Record<string, unknown> = { rest: rest && [rest.title[0], rest.button] };
	for (const [name, part] of [
		["title", title],
		["button", button],
	] as const) {
		if (!rest) break;
		await part.hover();
		await page.waitForTimeout(400);
		seen[name] = await read();
		await page.mouse.move(0, 0);
		await page.waitForTimeout(400);
	}
	const [dark, primary] = [
		await tokenColor(page, "brand-dark"),
		await tokenColor(page, "brand-primary"),
	];
	expect(seen).toEqual({
		rest: ["none", dark],
		title: { ...rest, title: ["underline", "2px", "4px"] },
		button: { ...rest, button: primary },
	});

	// Nine points over each drawing, since its strokes alone would answer.
	const pressed = await hero.evaluate((hero) =>
		[...hero.querySelectorAll("svg")]
			.filter((svg) => !svg.closest("a, nav") && svg.getBoundingClientRect().width > 0)
			.map((svg) => {
				svg.scrollIntoView({ block: "center" });
				const { left, top, width, height } = svg.getBoundingClientRect();
				return [0.25, 0.5, 0.75].some((x) =>
					[0.25, 0.5, 0.75].some((y) =>
						svg.contains(svg.ownerDocument.elementFromPoint(left + width * x, top + height * y)),
					),
				);
			}),
	);
	expect(pressed.length, "the drawings and the hero's waves").toBeGreaterThanOrEqual(2);
	expect(pressed, "a drawing that takes the press").not.toContain(true);
});

test("an Announcement's text is one centred column on white, 960 px wide at most and 12 to 28 px under the hero, at once with a heading of its own; without a text the page has no section for it", async ({
	page,
}) => {
	const announcement = await createAnnouncement("text", {
		data: {
			details: [
				portableTextBlock(DETAILS_TEXT),
				portableTextBlock("ขั้นตอนการสมัคร", "h2"),
				portableTextBlock(DETAILS_END),
			],
		},
	});
	await publish(announcement);
	await page.goto(`/announcements/${announcement.slug}`);
	const { main, hero } = pageParts(page);
	const start = main.getByText(DETAILS_TEXT, { exact: true });
	const seen: Record<string, unknown> = {
		heading: await main.getByRole("heading", { level: 2 }).allInnerTexts(),
	};
	const white = await tokenColor(page, "surface-base");
	const expected: typeof seen = { heading: ["ขั้นตอนการสมัคร"] };
	for (const width of [320, 768, 1007, 1008, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const [band, words] = [await shownBox(hero), await shownBox(start)];
		const column = Math.min(960, width - 2 * gutterAt(width));
		seen[width] = band &&
			words && {
				under: Math.round(words.y - band.y - band.height),
				left: Math.round(words.x),
				wide: Math.round(words.width),
				ground: await waveAndNext(hero),
			};
		expected[width] = {
			under: Math.round(fluid(width, 12, 0.02, 28)),
			left: Math.round((width - column) / 2),
			wide: column,
			ground: { wave: white, whole: true, next: white },
		};
	}
	expect(seen).toEqual(expected);
});

/** An Announcement of `type` with a date in 2031, published until the test ends. */
async function publishAtFoot(
	label: string,
	types: SyntheticTerm[],
	data: Record<string, unknown>,
	fields: DraftFields = {},
) {
	const item = await createAnnouncement(label, {
		...fields,
		data,
		taxonomies: { announcement_type: types.map(({ slug }) => slug) },
	});
	await publishLeading(item);
	return item;
}

test("at the foot of an Announcement's page its first type's name heads the first three others of that type in the list's order, the current ones before the closed, the page's own left out, each a date-tile row titled with an H3 that names no type, in one white panel under ดูทั้งหมด to the list narrowed to the type; on white the panel has a 1 px edge, and after a text it stands on the page's tint without one", async ({
	page,
}) => {
	const type = await createTerm("announcement_type", "ก อบรม");
	const other = await createTerm("announcement_type", "ข ประชุม");
	const text = { details: [portableTextBlock(DETAILS_TEXT)] };
	const closed = { closes_at: closeDates().yesterday };
	const last = await publishAtFoot("foot-last", [type], { announcement_at: in2031(1, 1), ...text });
	const third = await publishAtFoot("foot-third", [type], { announcement_at: in2031(1, 2) });
	// The type second among its own, which the narrowed list holds too.
	const second = await publishAtFoot("foot-second", [other, type], {
		announcement_at: in2031(1, 3),
		closes_at: isoDay(2031, 12, 31),
	});
	const first = await publishAtFoot("foot-first", [type, other], {
		announcement_at: in2031(1, 4),
	});
	const done = await publishAtFoot("foot-closed", [type], {
		announcement_at: in2031(1, 5),
		...closed,
	});
	const outside = await publishAtFoot("foot-outside", [other], { announcement_at: in2031(1, 6) });
	const untyped = await publishAtFoot("foot-untyped", [], { announcement_at: in2031(1, 7) });
	const row = ({ title, slug }: DraftFixture) => [title, `/announcements/${slug}`];
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [own, name, others] of [
		[last, type, [first, second, third]],
		// Its types come in the order of their names, whichever staff picked first.
		[second, type, [first, third, last]],
		[first, type, [second, third, last]],
		[done, type, [first, second, third]],
		[third, type, [first, second, last]],
		[outside, other, [first, second]],
	] as const) {
		await page.goto(`/announcements/${own.slug}`);
		const { foot, others: rows } = pageParts(page);
		seen[own.title] = {
			name: await foot.getByRole("heading", { level: 2 }).allInnerTexts(),
			region: await page.getByRole("region", { name: name.label, exact: true }).count(),
			list: await foot
				.getByRole("link", { name: `ดูทั้งหมด ${name.label}`, exact: true })
				.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
			rows: await rows.evaluateAll((all) =>
				all.map((row) => [
					row.querySelector("h3")?.textContent.trim(),
					row.querySelector("a")?.getAttribute("href"),
				]),
			),
			types: await rows.getByText(name.label, { exact: true }).count(),
		};
		expected[own.title] = {
			name: [name.label],
			region: 1,
			list: [listPath(name)],
			rows: others.map(row),
			types: 0,
		};
	}
	// Three current ones come before a closed one that is newer; with two, the closed one is third.
	const few = await createTerm("announcement_type", "ค ประกวด");
	const old = await publishAtFoot("foot-few-closed", [few], {
		announcement_at: in2031(2, 5),
		...closed,
	});
	const current = await publishAtFoot("foot-few-current", [few], { announcement_at: in2031(2, 1) });
	const alone = await publishAtFoot("foot-few-own", [few], { announcement_at: in2031(2, 2) });
	await page.goto(`/announcements/${alone.slug}`);
	seen["the closed one last"] = await pageParts(page)
		.others.getByRole("heading", { level: 3 })
		.allInnerTexts();
	expected["the closed one last"] = [current.title, old.title];

	const [white, tint, line] = [
		await tokenColor(page, "surface-base"),
		await tokenColor(page, "bg-page"),
		await tokenColor(page, "border-default"),
	];
	for (const [own, ground, edge] of [
		[last, tint, "0px"],
		[third, white, "1px"],
	] as const) {
		await page.goto(`/announcements/${own.slug}`);
		const { hero, foot, others } = pageParts(page);
		for (const width of [320, 767, 768, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const where = `${own.title} at ${width} px`;
			seen[where] = (await others.count()) === 3 && {
				row: await dateTileRowLies(others.first(), undefined),
				...(await foot.evaluate((foot) => {
					const panel = foot.querySelector("ul")!;
					const style = getComputedStyle(panel);
					const second = getComputedStyle(foot.querySelectorAll("li")[1]);
					const band = foot.getBoundingClientRect();
					const title = foot.querySelector("h2")!;
					return {
						inArticle: foot.closest("article") !== null,
						ground: getComputedStyle(foot).backgroundColor,
						panel: [style.backgroundColor, style.borderTopLeftRadius, style.borderTopWidth],
						line: [second.borderTopWidth, second.borderTopColor],
						room: Math.round(band.bottom - panel.getBoundingClientRect().bottom),
						title: Math.round(parseFloat(getComputedStyle(title).fontSize)),
					};
				})),
				shadow: await foot.locator("ul").evaluate((panel) => getComputedStyle(panel).boxShadow),
				wave: (await waveAndNext(hero)).wave,
			};
			expected[where] = {
				row: dateTileRowLiesAsSpecified(width, { type: false, state: false }),
				inArticle: false,
				ground,
				panel: [white, "24px", edge],
				line: ["1px", line],
				room: Math.round(fluid(width, 28, 0.04, 56)),
				title: Math.round(fluid(width, 26, 0.032, 38)),
				shadow: await tokenShadow(page, "soft"),
				wave: white,
			};
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}

	// The whole row opens its Announcement: a press on its tile, on its lower corner, and Enter.
	const opened: string[] = [];
	for (const open of [
		async (row: Locator) => {
			await row.scrollIntoViewIfNeeded();
			const { x, y, width, height } = await boxOf(row.locator("time"), "the tile's date");
			await pressInside(page, row, { x: x + width / 2, y: y + height / 2 }, "the tile");
		},
		(row: Locator) => pressLowerCorner(page, row, "the row"),
		(row: Locator) => row.getByRole("link").press("Enter"),
	]) {
		await page.goto(`/announcements/${last.slug}`);
		const row = pageParts(page).others.last();
		if ((await row.count()) === 1) await open(row);
		await page.waitForURL(`**/${third.slug}`, { timeout: 5_000 }).catch(() => undefined);
		opened.push(shownAddress(page));
	}
	seen["a row opened"] = opened;
	expected["a row opened"] = opened.map(() => `/announcements/${third.slug}`);

	// Without a type, and as the only one of its type, the page has no such section.
	const lonely = await publishAtFoot(
		"foot-lonely",
		[await createTerm("announcement_type", "ง เดี่ยว")],
		{ announcement_at: in2031(3, 1) },
	);
	// A window this low leaves no room under the hero by itself.
	await page.setViewportSize({ width: 1440, height: 300 });
	for (const own of [untyped, lonely]) {
		await page.goto(`/announcements/${own.slug}`);
		const { hero, foot } = pageParts(page);
		seen[own.title] = {
			foot: await foot.count(),
			wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
			room: (await hero.count()) === 1 && (await roomUnderHero(page)),
		};
		expected[own.title] = {
			foot: 0,
			wave: { wave: tint, whole: true, next: tint },
			room: 56,
		};
	}
	expect(seen).toEqual(expected);
});

/** An Announcement of `type` with every part: a file or two, all its dates, a text, two others. */
async function publishWhole(label: string, title?: string) {
	const type = await createTerm("announcement_type", title ? LONGEST_TOPIC : "ก แป้นพิมพ์");
	const documentType = await createTerm("document_type", title ? LONGEST_TOPIC : "ใบสมัคร");
	const file = await uploadSyntheticPdf(admin);
	const documents: DraftFixture[] = [];
	for (const name of [`${label}-first`, `${label}-second`]) {
		const document = await createSyntheticDraft(admin, "documents", title ?? "เอกสาร", name, {
			data: { file: file.value, fiscal_year: 2570 },
			taxonomies: { document_type: [documentType.slug] },
		});
		await publish(document, undefined, "documents");
		documents.push(document);
	}
	const others: DraftFixture[] = [];
	const dates = { opens_at: in2031(11, 20), closes_at: in2031(12, 28) };
	for (const day of [2, 3]) {
		const other = await createSyntheticDraft(admin, "announcements", title ?? "ประกาศ", label, {
			data: { announcement_at: in2031(11, day), ...dates },
			taxonomies: { announcement_type: [type.slug] },
		});
		await publishLeading(other);
		others.unshift(other);
	}
	const make = async (fields: DraftFields) => {
		const own = await createSyntheticDraft(admin, "announcements", title ?? "ประกาศ", label, {
			...fields,
			data: {
				announcement_at: in2031(11, 1),
				...dates,
				details: [portableTextBlock(DETAILS_TEXT)],
			},
			taxonomies: { announcement_type: [type.slug] },
		});
		await publishLeading(own);
		return own;
	};
	const own = await make({ references: { documents: documents.map(({ id }) => id) } });
	return { own, make, type, documents, others, file: `/_emdash/api/media/file/${file.storageKey}` };
}

test("nothing of an Announcement's hero, files or text waits as its page opens and its drawings play one round, where the rows at its foot show as they come into the window or take the keyboard's focus; with reduced motion preferred, and on paper, nothing moves; under forced colours the chip, the state, the card, a file's row, tile and button and the foot's panel keep an edge", async ({
	page,
}) => {
	const { own } = await publishWhole("page-motion");
	const path = `/announcements/${own.slug}`;
	const { main, hero, types, title, state, facts, card, rows, foot } = pageParts(page);
	const panel = foot.getByRole("list");
	const motion = await itemPageMotion(page, path, {
		hero,
		parts: [types, title, facts, card, main.getByText(DETAILS_TEXT, { exact: true })],
		last: panel,
	});
	await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
	await page.goto(path);
	const edges: unknown[] = [];
	for (const part of [
		types.getByRole("link").first(),
		state,
		card,
		rows.first(),
		rows.first().getByTestId("file-kind"),
		rows.first().getByRole("link", { name: /^ดาวน์โหลด / }),
		panel,
	]) {
		edges.push(await keepsEdge(part));
	}
	expect({ ...motion, edges, lights: await lightsOf(hero) }).toEqual({
		...itemPageMotionAsSpecified(PAGE_DRAWINGS.card, 5),
		edges: [true, true, true, true, true, true, true],
		lights: [],
	});
});

test("on an Announcement's page the keyboard goes from the breadcrumb to the type, each file's title and button, the list's link and the rows at its foot, each ring whole, and every target is 44 px high and wide at least at 320, 375, 1,023 and 1,440 px", async ({
	page,
}) => {
	const { own, type, documents, others, file } = await publishWhole("page-keyboard");
	await page.goto(`/announcements/${own.slug}`);
	const { main, hero, breadcrumb, foot } = pageParts(page);
	const order = await keyboardHrefsFrom(page, breadcrumb.getByRole("link").last(), 8);
	const small: string[][] = [];
	// At 1,023 px a file's title keeps to one line, where its link is at its lowest.
	for (const width of [320, 375, 1023, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		small.push(await smallTargets(main));
		for (const part of [hero, foot]) {
			for (const link of await part.getByRole("link").all()) {
				await expectFocusRingWhole(link, `a stop at ${width} px`);
			}
		}
	}
	expect({ order, small }).toEqual({
		order: [
			listPath(type),
			...documents.flatMap(({ slug }) => [`/documents/${slug}`, file]),
			listPath(type),
			...others.map(({ slug }) => `/announcements/${slug}`),
		],
		small: [[], [], [], []],
	});
});

test("on an Announcement's page every text is whole from 320 to 1,440 px with the longest title and type, for its files and at its foot too, with files and without, as it is, with SC 1.4.12's spacing and at a text size of 200%; a date stays on one line, the page never scrolls sideways, no title is held to a number of lines and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(240_000);
	const { own, make } = await publishWhole("page-whole", LONGEST_TITLE);
	const without = await make({});
	await expectTextsWhole(
		{ page, playwright, baseURL },
		[own, without].map(({ slug }) => `/announcements/${slug}`),
	);
});

test.describe("an Announcement's page without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("it shows whole, and the type's chip, a file's title, the foot's link and a row there each open their page", async ({
		page,
	}) => {
		const { own, type, documents, others } = await publishWhole("page-no-js");
		const { main, types, facts, card, foot } = pageParts(page);
		const path = `/announcements/${own.slug}`;
		await page.goto(path);
		const shown: boolean[] = [];
		for (const part of [facts, card, main.getByText(DETAILS_TEXT, { exact: true }), foot]) {
			if ((await part.count()) === 1) await part.scrollIntoViewIfNeeded();
			shown.push((await part.count()) === 1 && (await shownWhole(part)));
		}
		const opened: string[] = [];
		for (const link of [
			types.getByRole("link"),
			card.getByRole("link", { name: documents[0].title, exact: true }),
			foot.getByRole("link", { name: /^ดูทั้งหมด / }),
			foot.getByRole("article").first().getByRole("link"),
		]) {
			await page.goto(path);
			if ((await link.count()) === 1) await link.click();
			opened.push(shownAddress(page));
		}
		expect({ shown, opened }).toEqual({
			shown: [true, true, true, true],
			opened: [
				listPath(type),
				`/documents/${documents[0].slug}`,
				listPath(type),
				`/announcements/${others[0].slug}`,
			],
		});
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

	await expect(
		pageParts(page).published,
		"a draft that was never published gives no publication date",
	).toHaveCount(0);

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
