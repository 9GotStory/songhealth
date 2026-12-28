// Health Information (#59; spec #51 "Public reads" (Health Content, Health Reports) and "Errors,
// redirects, preview and SEO", `03` §9 and §14).
//
// A citizen opens the Health Information hub at /health, which links to Health Content and to
// Health Reports. Health Content is listed at /health/content, newest publication first, and
// narrows to one Health Topic with ?topic=; each item's page at /health/content/{slug} shows its
// topics, source, last review date ("ทบทวนล่าสุด", only when set), picture and body. Health Reports
// are listed at /health/reports by their report date, an undated one placed by its publication
// (ADR 0004); each report's page at /health/reports/{slug} shows its summary, reporting period,
// fiscal year and source, and links to its report Document. Health Reports never appear among
// Health Content. Drafts, unpublished and trashed entries never show, and their addresses answer
// the site 404. An image in a body whose media item was deleted is left out. The topic chips of
// /health/content offer only the Health Topics that published Health Content carries (spec #174
// "Public list filters").
//
// /health/content and an item's page open on the light hero (Feature 021 #700; spec #692 "Health
// Content list", "Health Content page"): the list with its Health Topics as chips and its items as
// text cards, the page with its picture whole in the hero's card, its text in one column and the
// two newest others under it.
// /health and /health/reports open on the deep field (Feature 011 #339; spec #338 "Decisions", 5
// and 13): /health under the label สุขภาพ with its two destinations over the field's lower edge, as
// the Service catalog's cards since Feature 014 (#420; spec #417 "The cards"), and /health/reports
// under the same label with its rows and pager there (testListOnField), each report a white row
// with the report's tile and one link over the whole row (#342; spec #338 "The Health Reports
// list"). A Health Report's page opens on the field with the Post page's header and one white card
// over the field's edge, its report Document's file first, then a rule and its details (#343; spec
// #338 "The three pages: the header", "The card over the field's edge", decision 9); a report whose
// Document is unpublished or whose file cannot be served shows the report's unavailable notice
// there instead.
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness (third-party request guard, axe with the WCAG 2.2 AA tag set, desktop and 320 px
// widths). Fixtures are synthetic Health Content, Health Reports, Documents, topic and report-type
// terms and media made through the native API, and removed afterwards. The runtime may hold other
// entries (the demo dataset, the Product Owner's own), so assertions look only at this suite's
// uniquely titled fixtures, or at a list narrowed to this suite's own Health Topic. Health Reports
// that must lead the list are dated from 2030 on, after any real report; the paging test's are
// dated latest, since earlier tests' fixtures stay until the suite ends. A synthetic News item
// stands for another list that carries a topic. One test needs a list with no Health Content at
// all: it returns every published item to draft and publishes each again at its own date
// (public.helpers.ts BorrowedEntries).
//
// Platform behaviour relied on (emdash 1.1.0):
// - POST …/publish accepts `publishedAt` to backdate a publication
//   (src/astro/routes/api/content/[collection]/[id]/publish.ts).
// - A create takes `references: { report_document: [id] }`, and a page resolves the reference only
//   while the Document is published (src/query.ts attachReferences).
// - An image field saved with only a media id takes its alt text from the media library
//   (src/media/normalize.ts mergeProviderData).
// - Deleting a media item removes its stored file and leaves the content that uses it unchanged
//   (src/api/handlers/media.ts handleMediaDelete).
// - POST …/preview-url mints the signed preview link of a draft
//   (src/astro/routes/api/content/[collection]/[id]/preview-url.ts).

import type { Locator, Page } from "@playwright/test";

import {
	createOwnedTerm,
	createSyntheticDocument,
	createSyntheticDraft,
	createSyntheticHealthReport,
	deleteMedia,
	devAdminActor,
	gradientPng,
	nativeRefusalOf,
	ONE_PAGE_SIZE,
	portableTextBlock,
	portableTextImage,
	publishEntryAt,
	removeSuiteFixtures,
	SYNTHETIC_FIXTURE_MARK,
	syntheticSlug,
	trashEntry,
	unpublishEntry,
	uploadSyntheticMedia,
	uploadSyntheticPdf,
	uploadSyntheticPicture,
	type CmsActor,
	type DraftFields,
	type DraftFixture,
	type SyntheticPdf,
	type SyntheticTerm,
} from "./cms.helpers";
import {
	DESKTOP_VIEWPORT,
	type DestinationCard,
	HOME_CRUMB,
	LIST_END,
	LeadingEntries,
	SECTION_CRUMBS,
	HERO_WIDTHS,
	LONGEST_TITLE,
	LONGEST_TOPIC,
	MOBILE_VIEWPORT,
	PHONE_VIEWPORT,
	SHOWN_BY_FOCUS_ALONE,
	TEXT_SPACING,
	boxOf,
	cardOverFieldEdge,
	cardOverFieldEdgeAsSpecified,
	chipsOf,
	chipsWith,
	detailOf,
	drawingRounds,
	emptyLook,
	emptyLookAsSpecified,
	entersAfter,
	expect,
	expectBlocksOverFieldEdge,
	expectBreadcrumb,
	expectFilteredEmpty,
	expectFocusRingWhole,
	expectImageLoaded,
	expectGridRevealsBelowShortWindow,
	expectLiftsAlike,
	expectListMovesOnlyWhenAllowed,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	expectNoTextCutOff,
	expectPictureWhole,
	expectPostTitleSizes,
	expectPreviewRenders,
	expectDestinationCardsUnderPointer,
	expectSiteNotFound,
	expectVisibleFocusOnEveryStop,
	fieldParts,
	fileBlockAsSpecified,
	fileBlockAt,
	fileBlockLook,
	fileBlockLookAsSpecified,
	fileBlockOf,
	fluid,
	gutterAt,
	heldBack,
	heroFormOf,
	holdsNoLines,
	isoDay,
	itemsPerRow,
	keepsEdge,
	keyboardHrefsFrom,
	lightRowTile,
	lightRowTileStates,
	lightsOf,
	listedItem,
	listedTitles,
	listHeading,
	movingSurface,
	ownTitles,
	pageDrawn,
	pointAtRowEdge,
	pressInside,
	readDestinationCards,
	readFocusBelowWindow,
	readHeaderOnField,
	roomUnderHero,
	roundsOf,
	rowShadow,
	rowTileLook,
	rowTileShape,
	rowTileShapeAt,
	rowTileStates,
	settled,
	shownAddress,
	shownBox,
	shownLines,
	shownOpacity,
	shownWhole,
	siteTitleParts,
	smallTargets,
	test,
	testAccessibilityAndReflow,
	testHeadingOnField,
	testListOnField,
	textStyle,
	thaiDate,
	tokenColor,
	unavailableNoticeIn,
	unsizedPicture,
	waveAndNext,
	whileNonePublished,
	withLargeText,
	wordsUnderDrawings,
	linkCoversRow,
	menuEntry,
} from "./public.helpers";

/** The fixed number of Health Content items a list page shows. */
const CONTENT_PAGE_SIZE = 12;
/** The fixed number of Health Reports a list page shows. */
const REPORTS_PAGE_SIZE = 20;

/** The lead of /health/content, under its heading. */
const CONTENT_LEAD = "ความรู้ด้านสุขภาพสำหรับประชาชนในอำเภอสอง เลือกประเด็นสุขภาพที่สนใจได้";

/** The heading of /health, the Health Information hub. */
const HEALTH_HEADING = {
	label: "สุขภาพ",
	title: "ข้อมูลสุขภาพ",
	lead: "ความรู้สุขภาพสำหรับประชาชน และรายงานสุขภาพของสำนักงานสาธารณสุขอำเภอสองและเครือข่าย",
};

/** The lead of /health/reports, under its heading. */
const REPORTS_LEAD =
	"รายงานด้านสุขภาพของสำนักงานสาธารณสุขอำเภอสองและเครือข่าย พร้อมเอกสารรายงานฉบับเต็ม";

/**
 * /health's two cards, in order, each the link to its area with its list's heading icon and its
 * list's lead as its summary (spec #417 decisions 4 and 5). Both summaries take more than three
 * lines at 640 px (spec #417 "The cards": cut from 640 to 680 px, Health Reports' to 750 px).
 */
const HEALTH_CARDS = [
	{
		title: "ความรู้สุขภาพ",
		href: "/health/content",
		icon: "heart-pulse",
		summary: CONTENT_LEAD,
		cutAt: [640],
	},
	{
		title: "รายงานสุขภาพ",
		href: "/health/reports",
		icon: "file-chart-column",
		summary: REPORTS_LEAD,
		cutAt: [640, 768],
	},
] as const satisfies readonly DestinationCard[];

/** The name of a row of Health Topics as chips, on the list and on an item's page. */
const TOPICS_ROW = "ประเด็นสุขภาพ";
/** The heading over the other Health Content at the foot of an item's page. */
const OTHER_CONTENT = "ความรู้สุขภาพอื่น";

/** What /health/content shows when its Health Topic matches nothing. */
const CONTENT_FILTERED_EMPTY = {
	message: "ไม่พบความรู้สุขภาพในประเด็นนี้",
	back: { label: "ดูความรู้สุขภาพทุกประเด็น", href: "/health/content" },
};

// Each area's crumb, which its own pages pass through after the section's.
const CONTENT_CRUMB = ["ความรู้สุขภาพ", "/health/content"] as const;
const REPORTS_CRUMB = ["รายงานสุขภาพ", "/health/reports"] as const;

let admin: CmsActor;
let origin: string;
/** Synthetic terms this suite created, removed at the end. */
const ownedTerms: SyntheticTerm[] = [];
/** A published Document the suite's Health Reports point to. */
let reportDocument: DraftFixture & { file: SyntheticPdf };

/** A synthetic term of `taxonomy`, labelled in Thai so it reads like a real one. */
const createTerm = (taxonomy: string, label: string) =>
	createOwnedTerm(admin, taxonomy, label, ownedTerms);

/** A synthetic Health Content draft with a unique title. */
const createContent = (label: string, fields: DraftFields = {}) =>
	createSyntheticDraft(admin, "health_content", "ความรู้สุขภาพ", label, fields);

/** A synthetic Health Report draft pointing to `document`, by default the suite's own. */
const createReport = (
	label: string,
	{ document = reportDocument, ...fields }: DraftFields & { document?: DraftFixture } = {},
) => createSyntheticHealthReport(admin, label, { document, ...fields });

/** Publish now, or backdated to `publishedAt`. Returns the stored publication instant. */
const publishContent = (content: DraftFixture, publishedAt?: string) =>
	publishEntryAt(admin, "health_content", content.id, publishedAt);
const publishReport = (report: DraftFixture, publishedAt?: string) =>
	publishEntryAt(admin, "health_reports", report.id, publishedAt);

/** The list that holds /health's cards. */
const healthCards = (page: Page) =>
	page
		.getByRole("main")
		.getByRole("list")
		.filter({ has: page.getByRole("link", { name: HEALTH_CARDS[0].title, exact: true }) });

/** The main navigation's ข้อมูลสุขภาพ item. */
const healthNavItem = (page: Page) => menuEntry(page, "ข้อมูลสุขภาพ");

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
	origin = admin.baseUrl;
	reportDocument = await createSyntheticDocument(admin, "health-report");
	await publishEntryAt(admin, "documents", reportDocument.id);
});

test.afterAll(() => removeSuiteFixtures(admin, { terms: ownedTerms }));

// First in the suite, while the runtime holds only its own Health Content: each item is returned to
// draft for this test and published again at its own date.
test("with no published Health Content, /health/content opens on the centred hero with no row of Health Topics, over the empty state's card with its drawing and ยังไม่มีความรู้สุขภาพ, with no way back, no card and no pager", async ({
	page,
}) => {
	test.setTimeout(90_000);
	await whileNonePublished(admin, "health_content", async () => {
		const response = await page.goto("/health/content");
		expect(response?.status(), "GET /health/content").toBe(200);
		const { topics, cards, pager, message, hero } = contentListParts(page);
		const tint = await tokenColor(page, "bg-page");
		expect({
			form: await contentListForm(page),
			counts: [await topics.count(), await cards.count(), await pager.count()],
			message: (await message.allTextContents()).map((words) => words.trim()),
			links: await message.getByRole("link").count(),
			look: await emptyLook(message),
			wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
		}).toEqual({
			form: centredForm(3, 1440),
			counts: [0, 0, 0],
			message: ["ยังไม่มีความรู้สุขภาพ"],
			links: 0,
			look: await emptyLookAsSpecified(page, "book"),
			wave: { wave: tint, whole: true, next: tint },
		});
	});
});

// Next, while the runtime holds only this suite's Health Reports and the demo dataset's: the list
// with none returns each to draft for its case (testListOnField). Its own reports, published at
// LIST_END without a report date, follow every other test's.
testListOnField({
	path: "/health/reports",
	crumbs: [HOME_CRUMB, SECTION_CRUMBS.health],
	heading: { label: "สุขภาพ", title: "รายงานสุขภาพ", lead: REPORTS_LEAD },
	icon: "file-chart-column",
	collection: "health_reports",
	pageSize: REPORTS_PAGE_SIZE,
	noneYet: "ยังไม่มีรายงานสุขภาพ",
	pastLast: "ไม่พบรายงานสุขภาพในหน้านี้",
	admin: () => admin,
	publishItem: async (label) => {
		const report = await createReport(label);
		await publishReport(report, LIST_END);
		return report;
	},
	// Each row reveals as it comes into the window (Feature 011 #342; spec #338 "Motion").
	itemsMove: "rows",
});

testHeadingOnField({
	path: "/health",
	crumbs: [HOME_CRUMB],
	heading: HEALTH_HEADING,
	icon: "heart-pulse",
});

test("/health shows its two destinations as the Service catalog's cards over the field's lower edge, ความรู้สุขภาพ then รายงานสุขภาพ, each one link named by its H2 with its list's heading icon in a decorative tile and from 640 px its list's lead, cut at three lines at 640 px: one to a row at 320, 375 and 639 px and two at 640, 768, 1,023, 1,024 and 1,440 px, 12 px apart below 640 px and 20 px from 640 px, each card white, radius 22, 144 px high or more from 640 px, below 640 px a short row; the cards start over the field's edge and the keyboard reaches them in order after the breadcrumb", async ({
	page,
}) => {
	await page.goto("/health");
	const grid = healthCards(page);
	const { seen, expected } = await readDestinationCards(
		page,
		grid.getByRole("listitem"),
		HEALTH_CARDS,
		(width) => (width < 640 ? 1 : 2),
		[320, 375, 639, 640, 768, 1023, 1024, 1440],
	);
	const heading = listHeading(page, HEALTH_HEADING);
	await expectBlocksOverFieldEdge(page, heading.field, [heading.lead], [["the cards", grid]]);
	seen.keyboard = await keyboardHrefsFrom(
		page,
		heading.breadcrumb.getByRole("link"),
		HEALTH_CARDS.length,
	);
	expected.keyboard = HEALTH_CARDS.map(({ href }) => href);
	expect(seen, "/health's cards").toEqual(expected);
});

test("on /health under the pointer each card turns brand-primary with the deep shadow as a catalog card and stays in place with reduced motion, its focus ring inside its edge, brand-primary and accent-warm under the pointer; with motion allowed it rises 8 px and a press on the strip it left opens its page; the breadcrumb's focus ring on the field is accent-warm and whole, and each card opens its page by Enter", async ({
	page,
}) => {
	await page.goto("/health");
	const crumb = listHeading(page, HEALTH_HEADING).breadcrumb.getByRole("link");
	await crumb.focus();
	await expectFocusRingWhole(crumb, "the หน้าแรก crumb");
	await expect(crumb, "the หน้าแรก crumb: the field's focus ring").toHaveCSS(
		"outline-color",
		await tokenColor(page, "accent-warm"),
	);
	await expectDestinationCardsUnderPointer(page, "/health", healthCards(page), HEALTH_CARDS);
});

test("/health moves only when motion is allowed: the heading and then the lead rise in as the page opens while the breadcrumb shows at once, each card reveals as it comes into the window and shows whole while it holds the keyboard's focus, and nothing moves by itself for more than five seconds; with reduced motion preferred, and on paper, nothing moves, and the page's height and each part's place are the same either way", async ({
	page,
}) => {
	test.setTimeout(90_000);
	await expectListMovesOnlyWhenAllowed(page, "/health", listHeading(page, HEALTH_HEADING), [], {
		grid: healthCards(page),
	});

	await expectGridRevealsBelowShortWindow(page, "/health", healthCards(page), "a card");
});

test.describe("/health without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("/health shows its heading with its label and its lead, and its two cards whole with their summaries", async ({
		page,
	}) => {
		await page.goto("/health");
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(HEALTH_HEADING.title);
		await expect(listHeading(page, HEALTH_HEADING).label, "the label above the H1").toBeVisible();
		await expect(listHeading(page, HEALTH_HEADING).lead).toBeVisible();
		const seen: Record<string, boolean> = {};
		for (const { title, summary } of HEALTH_CARDS) {
			const card = healthCards(page).getByRole("listitem").filter({ hasText: title });
			seen[title] = await shownWhole(card.getByRole("link", { name: title, exact: true }));
			seen[summary] = await shownWhole(card.getByText(summary, { exact: true }));
		}
		expect(seen, "/health's cards without JavaScript").toEqual(
			Object.fromEntries(Object.keys(seen).map((name) => [name, true])),
		);
	});

	test("a Health Report's page shows its header on the field, then its card with the report Document's file and download, the rule and the details", async ({
		page,
	}) => {
		const report = await createReport("no-script", {
			data: {
				summary: `${SYNTHETIC_FIXTURE_MARK} สรุปรายงานที่อ่านได้โดยไม่ใช้สคริปต์`,
				report_at: "2026-09-23T17:30:00.000Z",
				owner_source: `${SYNTHETIC_FIXTURE_MARK} กลุ่มงาน`,
			},
		});
		await publishReport(report);
		await page.goto(`/health/reports/${report.slug}`);
		const parts = fieldParts(page);
		const block = fileBlockOf(parts.card, "เอกสารรายงาน", "PDF, 2 KB");
		const seen: Record<string, boolean> = {
			title: await shownWhole(parts.title.filter({ hasText: report.title })),
			date: await shownWhole(parts.field.getByText(`วันที่รายงาน ${REPORT_DAY}`, { exact: true })),
			document: await shownWhole(
				parts.card.getByRole("link", { name: reportDocument.title, exact: true }),
			),
		};
		for (const name of ["tile", "heading", "download", "rule", "details"] as const) {
			seen[name] = await shownWhole(block[name]);
		}
		expect(seen, "the header, the file and the details without JavaScript").toEqual(
			Object.fromEntries(Object.keys(seen).map((name) => [name, true])),
		);
	});
});

test("/health links to Health Content and to Health Reports under its own breadcrumb", async ({
	page,
}) => {
	const response = await page.goto("/health");
	expect(response?.status(), "GET /health").toBe(200);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("ข้อมูลสุขภาพ");
	await expect(healthNavItem(page)).toHaveAttribute("aria-current", "page");
	await expectBreadcrumb(page, [HOME_CRUMB], "ข้อมูลสุขภาพ");
	const main = page.getByRole("main");
	await expect(main.getByRole("link", { name: "ความรู้สุขภาพ", exact: true })).toHaveAttribute(
		"href",
		"/health/content",
	);
	await expect(main.getByRole("link", { name: "รายงานสุขภาพ", exact: true })).toHaveAttribute(
		"href",
		"/health/reports",
	);
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${origin}/health`);
});

test("/health/content lists only published Health Content, newest first, each with its topic, date and own address, and never a Health Report", async ({
	page,
}) => {
	const topic = await createTerm("topic", "โรคไม่ติดต่อเรื้อรัง");
	const tagged = { taxonomies: { topic: [topic.slug] } };
	const older = await createContent("older", tagged);
	const newer = await createContent("newer");
	const draft = await createContent("draft", tagged);
	const unpublished = await createContent("unpublished", tagged);
	const trashed = await createContent("trashed", tagged);
	const report = await createReport("not-content", tagged);
	await publishContent(unpublished);
	await publishContent(trashed);
	await publishReport(report);
	const olderAt = await publishContent(older);
	const newerAt = await publishContent(newer);
	expect((await unpublishEntry(admin, "health_content", unpublished.id)).ok, "unpublish").toBe(
		true,
	);
	expect((await trashEntry(admin, "health_content", trashed.id)).ok, "trash").toBe(true);
	const all = [older, newer, draft, unpublished, trashed, report];

	const response = await page.goto("/health/content");
	expect(response?.status(), "GET /health/content").toBe(200);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("ความรู้สุขภาพ");
	await expect(healthNavItem(page)).toHaveAttribute("aria-current", "true");
	await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.health], "ความรู้สุขภาพ");
	expect(ownTitles(await listedTitles(page), all), "published only, newest first").toEqual([
		newer.title,
		older.title,
	]);

	for (const [content, at] of [
		[newer, newerAt],
		[older, olderAt],
	] as const) {
		const card = listedItem(page, content.title);
		await expect(card.getByRole("link", { name: content.title })).toHaveAttribute(
			"href",
			`/health/content/${content.slug}`,
		);
		await expect(card.locator("time")).toHaveText(thaiDate(at));
	}
	await expect(
		listedItem(page, older.title).getByText(topic.label),
		"the topic labels the card",
	).toBeVisible();

	await page.goto(`/health/content?topic=${topic.slug}`);
	expect(
		ownTitles(await listedTitles(page), all),
		"the topic's Health Content, without the Health Report that shares it",
	).toEqual([older.title]);
});

test("/health/content narrows to one Health Topic with ?topic=, keeps it in the address while paging, and shows the empty state for an unknown topic or page", async ({
	page,
}) => {
	const topic = await createTerm("topic", "สุขภาพจิต");
	const fixtures: DraftFixture[] = [];
	for (let index = 0; index <= CONTENT_PAGE_SIZE; index += 1) {
		fixtures.push(
			await createContent(`page-${String(index).padStart(2, "0")}`, {
				taxonomies: { topic: [topic.slug] },
			}),
		);
	}
	for (const content of fixtures) await publishContent(content);
	const newestFirst = fixtures.toReversed().map((content) => content.title);

	await page.goto("/health/content");
	// A chip is a plain link: it works without JavaScript and keeps the topic in the address.
	const { topics } = contentListParts(page);
	await topics.getByRole("link", { name: topic.label, exact: true }).click();
	await expect(page).toHaveURL(`/health/content?topic=${topic.slug}`);
	await expect(topics.locator('[aria-current="true"]')).toHaveText(topic.label);
	expect(await listedTitles(page), "the topic's first page").toEqual(
		newestFirst.slice(0, CONTENT_PAGE_SIZE),
	);
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}/health/content?topic=${topic.slug}`,
	);

	const pagination = page.getByRole("navigation", { name: "การแบ่งหน้า" });
	await expect(pagination.getByRole("link", { name: "หน้าก่อนหน้า" })).toHaveCount(0);
	await pagination.getByRole("link", { name: "หน้าถัดไป" }).click();
	await expect(page).toHaveURL(`/health/content?topic=${topic.slug}&page=2`);
	expect(await listedTitles(page), "the topic's second page").toEqual(
		newestFirst.slice(CONTENT_PAGE_SIZE),
	);
	await expect(
		page
			.getByRole("navigation", { name: "การแบ่งหน้า" })
			.getByRole("link", { name: "หน้าก่อนหน้า" }),
	).toHaveAttribute("href", `/health/content?topic=${topic.slug}`);

	await expectFilteredEmpty(
		page,
		`/health/content?topic=${syntheticSlug("no-such-topic")}`,
		CONTENT_FILTERED_EMPTY,
	);

	const beyond = await page.goto("/health/content?page=10000");
	expect(beyond?.status(), "a page past the end is not an error").toBe(200);
	await expect(page.getByRole("main").getByRole("article")).toHaveCount(0);
	await expect(page.getByRole("main").getByText("ไม่พบความรู้สุขภาพในหน้านี้")).toBeVisible();
	await expect(
		page.getByRole("main").getByRole("link", { name: "กลับไปหน้าแรกของรายการ" }),
	).toHaveAttribute("href", "/health/content");
});

test("/health/content offers ทุกประเด็น and then a chip for each Health Topic that published Health Content carries, in the topics' order, the one the address names chosen in brand-dark with white words; a topic only a draft or another list carries is not offered, and an address naming one shows the empty state with no chip chosen; the form is gone", async ({
	page,
}) => {
	const offered = await createTerm("topic", "การแพทย์แผนไทย");
	const draftOnly = await createTerm("topic", "สุขภาพช่องปาก");
	const newsOnly = await createTerm("topic", "ยาเสพติด");
	const content = await createContent("topics-published", {
		taxonomies: { topic: [offered.slug] },
	});
	await createContent("topics-draft", { taxonomies: { topic: [draftOnly.slug] } });
	const news = await createSyntheticDraft(admin, "news", "ข่าว", "topics-news", {
		taxonomies: { topic: [newsOnly.slug] },
	});
	await publishContent(content);
	await publishEntryAt(admin, "news", news.id);

	const own = [offered, draftOnly, newsOnly];
	const offers = [
		["ทุกประเด็น", "/health/content"],
		[offered.label, `/health/content?topic=${offered.slug}`],
	] as const;
	await page.goto("/health/content");
	const { main, topics, message, pager } = contentListParts(page);
	const seen: Record<string, unknown> = {
		controls: await main.locator("form, select, button").count(),
		// The row's name is for assistive technology alone.
		named: await topics.evaluateAll((rows) =>
			rows.map((row) => [row.getAttribute("aria-label"), row.querySelectorAll("span").length]),
		),
		whole: await ownTopicChips(page, own),
	};
	const expected: typeof seen = {
		controls: 0,
		named: [[TOPICS_ROW, 0]],
		whole: await chipsWith(page, offers, "ทุกประเด็น"),
	};
	await page.goto(`/health/content?topic=${offered.slug}`);
	seen.narrowed = await ownTopicChips(page, own);
	expected.narrowed = await chipsWith(page, offers, offered.label);
	for (const slug of [draftOnly.slug, newsOnly.slug, syntheticSlug("no-such-topic")]) {
		const path = `/health/content?topic=${slug}`;
		await expectFilteredEmpty(page, path, CONTENT_FILTERED_EMPTY);
		seen[path] = {
			chips: await ownTopicChips(page, own),
			look: await emptyLook(message),
			pager: await pager.count(),
		};
		expected[path] = {
			chips: await chipsWith(page, offers, undefined),
			look: await emptyLookAsSpecified(page, "book"),
			pager: 0,
		};
	}
	expect(seen).toEqual(expected);
});

/** The parts of the Health Content list, as the page shows them now. */
function contentListParts(page: Page) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	return {
		main,
		hero,
		title: hero.getByRole("heading", { level: 1, name: "ความรู้สุขภาพ", exact: true }),
		lead: hero.getByText(CONTENT_LEAD, { exact: true }),
		topics: hero.getByRole("navigation", { name: TOPICS_ROW, exact: true }),
		cards: main.getByRole("article"),
		pager: page.getByRole("navigation", { name: "การแบ่งหน้า" }),
		message: main.getByTestId("empty-panel"),
	};
}

/** How the hero of the Health Content list lies as the page is laid out now. */
async function contentListForm(page: Page) {
	const { hero, title, lead, topics } = contentListParts(page);
	const breadcrumb = hero.getByRole("navigation", { name: "เส้นทางนำทาง" });
	const card = hero.getByTestId("picture-frame");
	return heroFormOf(page, { hero, words: [breadcrumb, title, lead, topics], title, card });
}

/** A Health Content hero with no card, of `words` parts, in a window of `width`. */
const centredForm = (words: number, width: number) => ({
	words,
	stacked: true,
	centred: true,
	aligned: true,
	card: "none",
	drawings: width >= 1024 ? ["heart", "syringe"] : [],
	hidden: true,
	covered: [],
});

/** The first chip of the list's Health Topics and those of `terms`: the runtime holds others. */
async function ownTopicChips(page: Page, terms: readonly SyntheticTerm[]) {
	const chips = await chipsOf(contentListParts(page).topics);
	return chips.filter(
		({ label }, index) => index === 0 || terms.some((term) => term.label === label),
	);
}

/** Publish `count` Health Content of `topic` now, oldest first, and give them newest first. */
async function publishContents(
	label: string,
	count: number,
	{
		topic,
		topics = topic ? [topic] : [],
		data,
	}: { topic?: SyntheticTerm; topics?: SyntheticTerm[]; data?: Record<string, unknown> } = {},
) {
	const published: DraftFixture[] = [];
	for (let index = 0; index < count; index += 1) {
		const item = await createContent(`${label}-${index}`, {
			...(data ? { data } : {}),
			...(topics.length > 0 ? { taxonomies: { topic: topics.map(({ slug }) => slug) } } : {}),
		});
		await publishContent(item);
		published.unshift(item);
	}
	return published;
}

/** The lines a text card shows, from its top down. */
const linesOf = (card: Locator) =>
	card.evaluate((element) =>
		[...element.querySelectorAll<HTMLElement>("p, h2, h3")]
			.filter((line) => line.checkVisibility())
			.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
			.map((line) => line.innerText.replace(/\s+/g, " ").trim()),
	);

/** How text cards lie in the window now: how many to a row, and the px between two of them. */
async function cardsLie(cards: Locator, width: number) {
	const [first, second, third] = [cards.nth(0), cards.nth(1), cards.nth(2)];
	const at = await boxOf(first, `the first card at ${width} px`);
	const beside = await boxOf(second, `the second card at ${width} px`);
	const under = width < 768 ? second : third;
	return {
		rows: await itemsPerRow(cards),
		across: width < 768 ? "under" : Math.round(beside.x - at.x - at.width),
		down: (await under.count())
			? Math.round((await boxOf(under, "the card under it")).y - at.y - at.height)
			: "one row",
	};
}

/** The same as DESIGN.md §7.9 has it, for `count` cards. */
const cardsLieAsSpecified = (count: number, width: number) => {
	const gap = width >= 1100 ? 24 : width >= 768 ? 16 : 12;
	const perRow = width < 768 ? 1 : 2;
	return {
		rows: Array.from({ length: Math.ceil(count / perRow) }, (_, row) =>
			Math.min(perRow, count - row * perRow),
		),
		across: width < 768 ? "under" : gap,
		down: count > perRow ? gap : "one row",
	};
};

test("the Health Content list opens on the centred hero: its breadcrumb, H1, lead and Health Topics one under another in the middle, a heart and a syringe at its top corners from 1,024 px that reach no word, and none below; its H1 is 52 px at most", async ({
	page,
}) => {
	await publishContents("hero", 1, { topic: await createTerm("topic", "ก สุขภาพใจ") });
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await page.goto("/health/content");
	const { title } = contentListParts(page);
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = {
			form: await contentListForm(page),
			size: (await title.count()) === 1 && Math.round((await textStyle(title)).size) <= 52,
		};
		expected[width] = { form: centredForm(4, width), size: true };
	}
	expect(seen).toEqual(expected);
});

test("each Health Content is a text card with no picture, icon or drawing: its first Health Topic and its date on one line, its title as an H2, which alone names its one link, and its whole summary, at every width; two to a row from 768 px and one below; one without a topic or a summary shows its date and title", async ({
	page,
}) => {
	const first = await createTerm("topic", "ก โภชนาการ");
	const second = await createTerm("topic", "ข การออกกำลังกาย");
	const summary = `${SYNTHETIC_FIXTURE_MARK} ${"สรุปความรู้ที่ยาวหลายบรรทัดและแสดงครบทุกความกว้าง ".repeat(6).trim()}`;
	await publishContents("card-under", 1);
	const [bare] = await publishContents("card-bare", 1);
	const full = await createContent("card-full", {
		data: {
			summary,
			featured_image: { id: await uploadSyntheticPicture(admin, "ภาพที่การ์ดไม่แสดง") },
		},
		taxonomies: { topic: [second.slug, first.slug] },
	});
	const at = thaiDate(await publishContent(full));

	await page.goto("/health/content");
	const { cards, main } = contentListParts(page);
	const surface = cards.first().getByTestId("text-card-surface");
	const groundOf = (parts: Locator) =>
		parts.evaluateAll((all) => all.map((part) => getComputedStyle(part).backgroundColor));
	const seen: Record<string, unknown> = {
		pictures: await cards.locator("img, svg").count(),
		levels: await cards
			.getByRole("heading")
			.evaluateAll((all) => [...new Set(all.map((heading) => heading.localName))]),
		link: await cards
			.first()
			.getByRole("link")
			.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
		named: await cards.first().getByRole("link", { name: full.title, exact: true }).count(),
		card: await groundOf(surface),
		section: await groundOf(main.locator('[data-testid="page-hero"] + *')),
	};
	const expected: typeof seen = {
		pictures: 0,
		levels: ["h2"],
		link: [`/health/content/${full.slug}`],
		named: 1,
		card: [await tokenColor(page, "bg-page")],
		section: [await tokenColor(page, "surface-base")],
	};
	const count = await cards.count();
	for (const width of [1440, 1100, 1099, 1024, 768, 767, 640, 375, 320]) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = {
			lie: await cardsLie(cards, width),
			full: await linesOf(cards.nth(0)),
			bare: await linesOf(cards.nth(1)),
		};
		expected[width] = {
			lie: cardsLieAsSpecified(count, width),
			full: [`${first.label} · ${at}`, full.title, summary],
			bare: [at, bare.title],
		};
	}
	expect(seen).toEqual(expected);
});

test("a Health Content of two Health Topics names its first, and in a view narrowed to either names the one chosen", async ({
	page,
}) => {
	const first = await createTerm("topic", "ก ฟันและช่องปาก");
	const second = await createTerm("topic", "ข เด็กเล็ก");
	const item = await createContent("two-topics", {
		taxonomies: { topic: [first.slug, second.slug] },
	});
	const at = thaiDate(await publishContent(item));
	const seen: string[] = [];
	for (const query of ["", `?topic=${first.slug}`, `?topic=${second.slug}`]) {
		await page.goto(`/health/content${query}`);
		seen.push((await linesOf(listedItem(page, item.title)))[0]);
	}
	expect(seen).toEqual([first, first, second].map(({ label }) => `${label} · ${at}`));
});

test("under the pointer and on the keyboard's focus a card of the Health Content list rises 4 px with the lifted shadow, a green edge and its title underlined, and stays in its place with reduced motion preferred", async ({
	page,
}) => {
	const [item] = await publishContents("lift", 1);
	await page.goto("/health/content");
	const card = contentListParts(page).cards.first();
	const title = card.getByRole("heading", { level: 2 });
	await expect(title).toHaveText(item.title);
	const surface = card.getByTestId("text-card-surface");
	await expectLiftsAlike(
		page,
		{ card, surface, link: card.getByRole("link"), title },
		"a card of the list",
	);
});

test("a page past the last of the Health Content list keeps the centred hero and shows ไม่พบความรู้สุขภาพในหน้านี้ in the empty state's card, whose way back keeps the Health Topic, with no pager", async ({
	page,
}) => {
	const topic = await createTerm("topic", "ก หน้าเกิน");
	await publishContents("past", 1, { topic });
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [path, back] of [
		["/health/content?page=10000", "/health/content"],
		[`/health/content?topic=${topic.slug}&page=2`, `/health/content?topic=${topic.slug}`],
	]) {
		const response = await page.goto(path);
		const { cards, message, pager } = contentListParts(page);
		seen[path] = {
			status: response?.status(),
			cards: await cards.count(),
			words: await page.getByText("ไม่พบความรู้สุขภาพในหน้านี้", { exact: true }).count(),
			back: await message
				.getByRole("link", { name: "กลับไปหน้าแรกของรายการ", exact: true })
				.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
			look: await emptyLook(message),
			pager: await pager.count(),
			form: await contentListForm(page),
		};
		expected[path] = {
			status: 200,
			cards: 0,
			words: 1,
			back: [back],
			look: await emptyLookAsSpecified(page, "book"),
			pager: 0,
			form: centredForm(4, 1440),
		};
	}
	expect(seen).toEqual(expected);
});

test("the Health Content list moves only when motion is allowed: its hero, its pager and an empty state show at once, each drawing plays one round, and a card below the window waits and shows as it comes in or takes the keyboard's focus; with reduced motion preferred, and on paper, nothing moves", async ({
	page,
}) => {
	const topic = await createTerm("topic", "ก เคลื่อนไหว");
	await publishContents("motion", CONTENT_PAGE_SIZE + 1, { topic });
	const path = `/health/content?topic=${topic.slug}`;
	const { hero, main, cards, title, lead, topics, pager, message } = contentListParts(page);
	const running = () => page.evaluate(() => document.getAnimations().length);
	await page.goto(path);
	const still = { running: await running(), held: await heldBack(main) };
	await page.emulateMedia({ reducedMotion: "no-preference", media: "print" });
	await page.goto(path);
	const paper = { running: await running(), held: await heldBack(main) };
	await page.emulateMedia({ media: "screen" });
	await page.goto(path);
	await pageDrawn(page);
	const last = cards.last();
	const entersOf = async (part: Locator) =>
		(await part.count()) === 1 ? entersAfter(part) : "missing";
	const drawings = async () => ((await hero.count()) ? drawingRounds(hero) : "no hero");
	const moving = {
		atOnce: [
			await entersOf(title),
			await entersOf(lead),
			await entersOf(topics),
			await entersOf(pager),
		],
		drawings: await drawings(),
		waits: await shownOpacity(last),
	};
	await last.scrollIntoViewIfNeeded();
	const comes = await settled(() => shownOpacity(last), 1);
	await page.goto(path);
	const focused = await readFocusBelowWindow(last);
	await page.goto("/health/content?page=10000");
	const empty = { enters: await entersOf(message), drawings: await drawings() };
	const rounds = roundsOf(["heart", "syringe"]);
	expect({ still, paper, moving, comes, focused, empty }).toEqual({
		still: { running: 0, held: [] },
		paper: { running: 0, held: [] },
		moving: { atOnce: [-1, -1, -1, -1], drawings: rounds, waits: 0 },
		comes: 1,
		focused: SHOWN_BY_FOCUS_ALONE,
		empty: { enters: -1, drawings: rounds },
	});
});

test("on the Health Content list the keyboard goes from the breadcrumb to the Health Topics, the cards and the pager, each stop's ring whole; every target is 44 px high and wide at least, and axe finds nothing at 375 and 1,440 px, on a first page, a narrowed one and an empty one", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const topic = await createTerm("topic", "ก แป้นพิมพ์");
	const items = await publishContents("keyboard", CONTENT_PAGE_SIZE + 1, { topic });
	const narrowed = `/health/content?topic=${topic.slug}`;
	const small: Record<string, string[]> = {};
	for (const path of ["/health/content", narrowed, "/health/content?page=10000"]) {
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
	await page.goto(narrowed);
	const { topics, cards, pager } = contentListParts(page);
	await page.getByRole("navigation", { name: "เส้นทางนำทาง" }).getByRole("link").last().focus();
	const stops = [
		...(await topics.getByRole("link").all()),
		...(await cards.getByRole("link").all()),
		pager.getByRole("link", { name: "หน้าถัดไป" }),
	];
	const missed: number[] = [];
	for (const [index, stop] of stops.entries()) {
		await page.keyboard.press("Tab");
		if (!(await stop.evaluate((element) => element === document.activeElement))) {
			missed.push(index);
		}
	}
	expect({ small, missed, cards: await cards.count(), chips: await topics.count() }).toEqual({
		small: {},
		missed: [],
		cards: items.length - 1,
		chips: 1,
	});
});

test.describe("the Health Content list without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("it shows its hero and its cards, and a Health Topic's chip, ทุกประเด็น and the pager each open their view", async ({
		page,
	}) => {
		const topic = await createTerm("topic", "ก ไม่ใช้สคริปต์");
		const items = await publishContents("no-js", CONTENT_PAGE_SIZE + 1, { topic });
		await page.goto("/health/content");
		const { lead, topics, cards, pager } = contentListParts(page);
		await expect(cards.first()).toContainText(items[0].title);
		const press = async (row: Locator, name: string) => {
			const link = row.getByRole("link", { name, exact: true });
			if (await link.count()) await link.click();
			return [shownAddress(page), ownTitles(await listedTitles(page), items).length];
		};
		expect([
			await lead.count(),
			await press(topics, topic.label),
			await press(pager, "หน้าถัดไป"),
			await press(topics, "ทุกประเด็น"),
		]).toEqual([
			1,
			[`/health/content?topic=${topic.slug}`, CONTENT_PAGE_SIZE],
			[`/health/content?topic=${topic.slug}&page=2`, 1],
			["/health/content", CONTENT_PAGE_SIZE],
		]);
	});
});

test("a Health Content page shows its topics, source, last review date, picture with its alt text and body under its breadcrumb", async ({
	page,
}) => {
	const first = await createTerm("topic", "ผู้สูงอายุ");
	const second = await createTerm("topic", "โภชนาการ");
	const alt = `${SYNTHETIC_FIXTURE_MARK} ภาพประกอบความรู้สุขภาพ`;
	const source = `${SYNTHETIC_FIXTURE_MARK} กรมอนามัย กระทรวงสาธารณสุข`;
	const bodyText = `${SYNTHETIC_FIXTURE_MARK} เนื้อหาความรู้ย่อหน้าแรก`;
	const content = await createContent("detail", {
		data: {
			summary: `${SYNTHETIC_FIXTURE_MARK} สรุปความรู้สุขภาพ`,
			body: [portableTextBlock(bodyText)],
			source_text: source,
			featured_image: { id: await uploadSyntheticPicture(admin, alt) },
			// 23 Sep 2026 17:30 UTC is already 24 Sep in Bangkok.
			reviewed_at: "2026-09-23T17:30:00.000Z",
			next_review_at: "2027-03-01T03:00:00.000Z",
		},
		taxonomies: { topic: [first.slug, second.slug] },
	});
	const publishedAt = await publishContent(content, "2026-08-01T03:00:00.000Z");

	const response = await page.goto(`/health/content/${content.slug}`);
	expect(response?.status(), "GET the Health Content page").toBe(200);
	const main = page.getByRole("main");
	await expect(main.getByRole("heading", { level: 1 })).toHaveText(content.title);
	await expect(main.getByText(/^เผยแพร่/)).toHaveText(`เผยแพร่ ${thaiDate(publishedAt)}`);
	await expect(main.getByText(/^ทบทวนล่าสุด/)).toHaveText("ทบทวนล่าสุด 24 ก.ย. 2569");
	await expect(main.getByText("1 มี.ค. 2570"), "the next review date is for staff").toHaveCount(0);
	await expect(main.getByText(`แหล่งที่มา: ${source}`)).toBeVisible();
	await expect(main.getByText(bodyText)).toBeVisible();
	for (const topic of [first, second]) {
		await expect(main.getByRole("link", { name: topic.label })).toHaveAttribute(
			"href",
			`/health/content?topic=${topic.slug}`,
		);
	}
	await expectImageLoaded(main.getByRole("img", { name: alt }), "the picture");
	await expect(healthNavItem(page)).toHaveAttribute("aria-current", "true");
	await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.health, CONTENT_CRUMB], content.title);
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}/health/content/${content.slug}`,
	);

	const unreviewed = await createContent("unreviewed");
	await publishContent(unreviewed);
	await page.goto(`/health/content/${unreviewed.slug}`);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(unreviewed.title);
	await expect(
		page.getByRole("main").getByText(/ทบทวนล่าสุด/),
		"no review date, no ทบทวนล่าสุด",
	).toHaveCount(0);
});

test.describe("a Health Content item's page on the light hero", () => {
	const FULL_SIZE = "เปิดภาพขนาดเต็ม";
	const BODY = `${SYNTHETIC_FIXTURE_MARK} เนื้อหาของความรู้สุขภาพ`;
	const SOURCE = `${SYNTHETIC_FIXTURE_MARK} กรมควบคุมโรค กระทรวงสาธารณสุข`;
	const SUMMARY = `${SYNTHETIC_FIXTURE_MARK} สรุปบรรทัดแรก\nสรุปบรรทัดที่สอง`;
	const LANDSCAPE = { width: 1000, height: 560 };
	const text = { body: [portableTextBlock(BODY)], source_text: SOURCE };
	const BODY_PICTURE = `${SYNTHETIC_FIXTURE_MARK} ภาพท้ายเนื้อหา`;

	/** A published item and what its page shows: its title, and its picture's name if it has one. */
	interface Item {
		path: string;
		title: string;
		alt?: string;
	}
	const items = {} as Record<
		"portrait" | "landscape" | "unsized" | "plain" | "gone" | "body" | "source" | "title",
		Item
	>;
	let topics: SyntheticTerm[];

	/** The parts of a Health Content item's page, as the page shows them now. */
	function contentParts(page: Page) {
		const main = page.getByRole("main");
		const hero = main.getByTestId("page-hero");
		const others = main.getByRole("region", { name: OTHER_CONTENT, exact: true });
		return {
			main,
			hero,
			breadcrumb: hero.getByRole("navigation", { name: "เส้นทางนำทาง" }),
			date: hero.getByText(/^เผยแพร่ /),
			title: hero.getByRole("heading", { level: 1 }),
			summary: hero.getByText(SUMMARY),
			reviewed: hero.getByText(/^ทบทวนล่าสุด /),
			topics: hero.getByRole("navigation", { name: TOPICS_ROW, exact: true }),
			card: hero.getByTestId("picture-frame"),
			body: main.getByText(BODY, { exact: true }),
			source: main.getByText(`แหล่งที่มา: ${SOURCE}`, { exact: true }),
			others,
			cards: others.getByRole("article"),
		};
	}

	/** How the hero of an item's page lies as the page is laid out now. */
	function contentForm(page: Page) {
		const { hero, breadcrumb, date, title, summary, reviewed, topics, card } = contentParts(page);
		const words = [breadcrumb, date, title, summary, reviewed, topics];
		return heroFormOf(page, { hero, words, title, card });
	}

	test.beforeAll(async ({ browser }) => {
		topics = [await createTerm("topic", "ก เบาหวาน"), await createTerm("topic", "ข ความดัน")];
		const about = { summary: SUMMARY, reviewed_at: "2026-09-23T17:30:00.000Z" };
		const taxonomies = { topic: topics.map(({ slug }) => slug) };
		const make = async (name: keyof typeof items, fields: DraftFields, alt?: string) => {
			const item = await createContent(`page-${name}`, fields);
			await publishContent(item);
			items[name] = { path: `/health/content/${item.slug}`, title: item.title, alt };
		};
		for (const [name, size] of [
			["portrait", ONE_PAGE_SIZE],
			["landscape", LANDSCAPE],
		] as const) {
			const alt = `${SYNTHETIC_FIXTURE_MARK} ภาพ ${name}`;
			const id = await uploadSyntheticPicture(admin, alt, gradientPng("#0b6b57", "#f2d17a", size));
			await make(name, { data: { ...about, ...text, featured_image: { id } }, taxonomies }, alt);
		}
		const canvas = await browser.newPage();
		const unsized = await unsizedPicture(admin, canvas);
		await canvas.close();
		await make("unsized", { data: { featured_image: unsized } });
		await make("plain", { data: { ...about, ...text }, taxonomies });
		const deleted = await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพที่ถูกลบ`);
		await make("gone", { data: { ...about, featured_image: { id: deleted } }, taxonomies });
		const removed = await deleteMedia(admin, deleted);
		expect(removed.ok, `deleting the picture: ${nativeRefusalOf(removed)}`).toBe(true);
		const inBody = await uploadSyntheticMedia(admin);
		await make("body", {
			data: { body: [...text.body, portableTextImage(inBody, BODY_PICTURE)] },
		});
		await make("source", { data: { source_text: SOURCE } });
		await make("title", {});
	});

	test("it opens on the light hero: the breadcrumb, เผยแพร่ and the date, the title as the page's one H1, the summary with its line breaks, ทบทวนล่าสุด and the Health Topics as chips to the list each narrows, none of them chosen, one under another; with a picture its card stands at their right from 1,024 px and under them below, and without one, or with one whose file was deleted, the words are one centred column, with a heart and a syringe either way that reach no word", async ({
		page,
	}) => {
		test.setTimeout(90_000);
		const small = {
			color: await (async () => {
				await page.goto(items.plain.path);
				const color = await tokenColor(page, "text-secondary-on-soft");
				// The lightest that keeps 4.5:1 on the hero (DESIGN.md §3.2; #700 comment 8157518684).
				expect(color).toBe("rgb(90, 103, 97)");
				return color;
			})(),
			fontSize: "14px",
		};
		const chips = await chipsWith(
			page,
			topics.map(({ label, slug }) => [label, `/health/content?topic=${slug}`] as const),
			undefined,
		);
		const look = (part: Locator) =>
			part.evaluateAll((parts) =>
				parts.map((one) => {
					const { color, fontSize } = getComputedStyle(one);
					return { color, fontSize };
				}),
			);
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const name of ["portrait", "landscape", "plain", "gone"] as const) {
			await page.goto(items[name].path);
			const parts = contentParts(page);
			const withCard = name === "portrait" || name === "landscape";
			seen[name] = {
				headings: await page.getByRole("heading", { level: 1 }).allTextContents(),
				date: await look(parts.date),
				reviewed: await look(parts.reviewed),
				reviewedOn: await parts.reviewed.allInnerTexts(),
				breaks: await parts.summary.evaluateAll((all) =>
					all.map((one) => getComputedStyle(one).whiteSpaceCollapse),
				),
				topics: await chipsOf(parts.topics),
				pictures: await parts.hero.getByRole("img").count(),
				links: await parts.hero.getByRole("link", { name: FULL_SIZE }).count(),
			};
			expected[name] = {
				headings: [items[name].title],
				date: [small],
				reviewed: [small],
				reviewedOn: ["ทบทวนล่าสุด 24 ก.ย. 2569"],
				breaks: ["preserve-breaks"],
				topics: chips,
				pictures: withCard ? 1 : 0,
				links: withCard ? 1 : 0,
			};
			for (const width of HERO_WIDTHS) {
				await page.setViewportSize({ width, height: 900 });
				seen[`${name} at ${width} px`] = {
					form: await contentForm(page),
					size: Math.round((await textStyle(page.getByRole("heading", { level: 1 }))).size),
				};
				expected[`${name} at ${width} px`] = {
					form: withCard
						? {
								words: 6,
								stacked: true,
								centred: false,
								aligned: false,
								card: width >= 1024 ? "beside" : "under",
								drawings: ["syringe", "heart"],
								hidden: true,
								covered: [],
							}
						: centredForm(6, width),
					size: Math.round(fluid(width, 26, 0.034, 44)),
				};
			}
		}
		expect(seen).toEqual(expected);
	});

	test("the hero's card holds the picture whole, a portrait one 620 px high at most, a landscape one 480 px, and one whose size EmDash could not record as a landscape one", async ({
		page,
	}) => {
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const [name, size, most] of [
			["portrait", ONE_PAGE_SIZE, 620],
			["landscape", LANDSCAPE, 480],
			["unsized", { width: 400, height: 600 }, 480],
		] as const) {
			await page.goto(items[name].path);
			const card = contentParts(page).card;
			for (const width of [1440, 1024, 768, 375, 320]) {
				await page.setViewportSize({ width, height: 900 });
				const key = `${name} at ${width} px`;
				if (!(await card.count())) {
					seen[key] = "no card";
					expected[key] = "a card";
					continue;
				}
				const shown = await expectPictureWhole(card.locator("img"), key);
				const room = (await boxOf(card, key)).width - 28;
				const share = name === "portrait" ? 0.78 : 0.66;
				const high = Math.min(most, 900 * share);
				const scale = Math.min(1, high / size.height, room / size.width);
				// EmDash's smaller copies of a picture have whole sides, so its shape is 1 px off at most.
				const [wide, tall] = [size.width * scale, size.height * scale];
				const near = Math.abs(shown.width - wide) <= 1 && Math.abs(shown.height - tall) <= 1;
				seen[key] = near ? [wide, tall] : [shown.width, shown.height];
				expected[key] = [wide, tall];
			}
		}
		expect(seen).toEqual(expected);
	});

	test("the body is one centred column on white, 960 px wide at most, a picture at its end included, and แหล่งที่มา follows it at 15 px under a rule; a source without a body has no rule, and an item with neither has no white section, so the hero's wave takes the page's colour", async ({
		page,
	}) => {
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const [name, has] of [
			["plain", ["body", "source"]],
			["body", ["body"]],
			["source", ["source"]],
			["title", []],
		] as const) {
			const shows = (part: string) => (has as readonly string[]).includes(part);
			await page.goto(items[name].path);
			const { main, hero, body, source } = contentParts(page);
			const inText = page.locator("div").filter({ has: page.getByText(BODY, { exact: true }) });
			const white = await tokenColor(page, "surface-base");
			const tint = await tokenColor(page, "bg-page");
			const ground = has.length > 0 ? white : tint;
			seen[name] = {
				parts: [await body.count(), await source.count()],
				pictures: await inText.last().getByRole("img", { name: BODY_PICTURE }).count(),
				morePictures: await main.getByRole("heading", { name: "ภาพเพิ่มเติม" }).count(),
				wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
				source: await source.evaluateAll((all) =>
					all.map((one) => {
						const { fontSize, color, borderTopWidth, borderTopColor, paddingTop } =
							getComputedStyle(one);
						const rule =
							borderTopWidth === "0px"
								? "none"
								: `${borderTopWidth} ${borderTopColor}, ${paddingTop} over it`;
						return { fontSize, color, rule };
					}),
				),
			};
			expected[name] = {
				parts: [Number(shows("body")), Number(shows("source"))],
				pictures: Number(name === "body"),
				morePictures: 0,
				wave: { wave: ground, whole: true, next: ground },
				source: shows("source")
					? [
							{
								fontSize: "15px",
								color: await tokenColor(page, "text-secondary"),
								rule: shows("body")
									? `1px ${await tokenColor(page, "border-default")}, 16px over it`
									: "none",
							},
						]
					: [],
			};
			if (has.length === 0) continue;
			for (const width of [320, 768, 1007, 1008, 1440]) {
				await page.setViewportSize({ width, height: 900 });
				const key = `${name} at ${width} px`;
				const over = await shownBox(hero);
				const first = await boxOf(shows("body") ? body : source, key);
				const under = await boxOf(shows("source") ? source : body, key);
				seen[key] = {
					under: over && Math.round(first.y - over.y - over.height),
					width: Math.round(first.width),
					centred: Math.abs(first.x + first.width / 2 - width / 2) <= 1,
					apart: has.length === 2 && Math.round(under.y - first.y - first.height),
				};
				expected[key] = {
					under: Math.round(fluid(width, 12, 0.02, 28)),
					width: Math.min(960, width - 2 * gutterAt(width)),
					centred: true,
					apart: has.length === 2 && 32,
				};
			}
		}
		expect(seen).toEqual(expected);
	});

	test("nothing of the hero or the text waits as the page opens and its drawings play one round, where a card of ความรู้สุขภาพอื่น shows as it comes into the window or takes the keyboard's focus; with reduced motion preferred nothing moves", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1440, height: 500 });
		await page.goto(items.plain.path);
		const { main, hero, title, summary, topics, body, cards } = contentParts(page);
		const still = {
			running: await page.evaluate(() => document.getAnimations().length),
			held: await heldBack(main),
		};
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto(items.plain.path);
		await pageDrawn(page);
		const atOnce: number[] = [];
		for (const part of [title, summary, topics, body]) atOnce.push(await entersAfter(part));
		const last = cards.last();
		const moving = {
			atOnce,
			drawings: await drawingRounds(hero),
			waits: await shownOpacity(last),
		};
		await last.scrollIntoViewIfNeeded();
		const comes = await settled(() => shownOpacity(last), 1);
		await page.goto(items.plain.path);
		const focused = await readFocusBelowWindow(last);
		expect({ cards: await cards.count(), still, moving, comes, focused }).toEqual({
			cards: 2,
			still: { running: 0, held: [] },
			moving: {
				atOnce: [-1, -1, -1, -1],
				drawings: roundsOf(["heart", "syringe"]),
				waits: 0,
			},
			comes: 1,
			focused: SHOWN_BY_FOCUS_ALONE,
		});
	});

	test("on the keyboard the focus goes from the breadcrumb to the chips, the picture's link, the list's link and the two cards, each ring whole; every target is 44 px high and wide at least, and axe finds nothing at 375 and 1,440 px", async ({
		page,
	}) => {
		test.setTimeout(90_000);
		await page.goto(items.portrait.path);
		const { breadcrumb, hero, others, cards } = contentParts(page);
		await breadcrumb.getByRole("link").last().focus();
		const missed: string[] = [];
		for (const stop of [
			...(await contentParts(page).topics.getByRole("link").all()),
			hero.getByRole("link", { name: FULL_SIZE }),
			others.getByRole("link", { name: "ความรู้สุขภาพทั้งหมด", exact: true }),
			...(await cards.getByRole("link").all()),
		]) {
			await page.keyboard.press("Tab");
			if (!(await stop.evaluate((element) => element === document.activeElement))) {
				missed.push(await stop.innerText());
			}
			await expectFocusRingWhole(stop, "a stop of the page");
		}
		const small: string[][] = [];
		for (const { path } of [items.portrait, items.plain, items.title]) {
			await page.goto(path);
			for (const viewport of [MOBILE_VIEWPORT, PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
				await page.setViewportSize(viewport);
				small.push(await smallTargets(page.getByRole("main")));
				await expectNoAxeViolations(page, `${path} at ${viewport.width} px`);
			}
		}
		expect({ missed, small: small.flat() }).toEqual({ missed: [], small: [] });
	});

	test.describe("without JavaScript", () => {
		test.use({ javaScriptEnabled: false });

		test("the page shows its hero, its picture whole, its text and ความรู้สุขภาพอื่น", async ({
			page,
		}) => {
			await page.goto(items.portrait.path);
			const { date, title, summary, reviewed, topics, body, source, card, cards } =
				contentParts(page);
			const parts = { body, source, title, date, summary, reviewed, topics };
			const missing: string[] = [];
			for (const [name, part] of Object.entries(parts)) {
				if (!(await part.isVisible())) missing.push(name);
			}
			const others: boolean[] = [];
			for (const one of await cards.all()) {
				await one.scrollIntoViewIfNeeded();
				others.push(await one.getByRole("heading", { level: 3 }).isVisible());
			}
			const picture = (await card.count()) === 1;
			if (picture) await expectPictureWhole(card.locator("img"), "the hero's picture");
			expect({ missing, others, picture }).toEqual({
				missing: [],
				others: [true, true],
				picture: true,
			});
		});
	});
});

test("at a Health Content page's foot ความรู้สุขภาพอื่น shows the two newest others in the list's order, also where the page's own is among them, as white text cards on the page's colour with their first Health Topic, date and summary at every width, two to a row from 768 px, under a link to the whole list", async ({
	page,
}) => {
	const topic = await createTerm("topic", "ก การนอน");
	const later = await createTerm("topic", "ข การพักผ่อน");
	const summary = `${SYNTHETIC_FIXTURE_MARK} สรุปของการ์ดท้ายหน้า`;
	const [newest, second, third] = await publishContents("foot", 3, {
		topics: [topic, later],
		data: { summary },
	});
	const today = thaiDate(new Date().toISOString());
	const others = page.getByRole("main").getByRole("region", { name: OTHER_CONTENT, exact: true });
	const cards = others.getByRole("article");
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [own, shown] of [
		[third, [newest, second]],
		[newest, [second, third]],
	] as const) {
		await page.goto(`/health/content/${own.slug}`);
		seen[own.title] = await cards.evaluateAll((articles) =>
			articles.map((article) => ({
				title: article.querySelector("h3")?.textContent?.trim(),
				links: [...article.querySelectorAll("a")].map((link) => link.getAttribute("href")),
			})),
		);
		expected[own.title] = shown.map(({ title, slug }) => ({
			title,
			links: [`/health/content/${slug}`],
		}));
	}
	seen.place = await others.evaluateAll((all) =>
		all.map((section) => ({
			inArticle: section.closest("article") !== null,
			last: section.closest("main")!.lastElementChild!.contains(section),
			ground: getComputedStyle(section).backgroundColor,
			cards: [...section.querySelectorAll('[data-testid="text-card-surface"]')].map(
				(card) => getComputedStyle(card).backgroundColor,
			),
			list: section.querySelector("a")?.getAttribute("href"),
		})),
	);
	const white = await tokenColor(page, "surface-base");
	expected.place = [
		{
			inArticle: false,
			last: true,
			ground: await tokenColor(page, "bg-page"),
			cards: [white, white],
			list: "/health/content",
		},
	];
	for (const width of [1440, 1100, 1099, 768, 767, 320]) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] =
			(await cards.count()) > 0
				? { lie: await cardsLie(cards, width), lines: await linesOf(cards.first()) }
				: "no card";
		expected[width] = {
			lie: cardsLieAsSpecified(2, width),
			lines: [`${topic.label} · ${today}`, second.title, summary],
		};
	}
	expect(seen).toEqual(expected);
});

test("one, two or three Health Content show as many cards of half the row, the free place at the right left empty; one other leaves the same at a page's foot, and with no other ความรู้สุขภาพอื่น is left out, with room over the footer", async ({
	page,
}) => {
	test.setTimeout(90_000);
	await whileNonePublished(admin, "health_content", async () => {
		const seen: Record<string, unknown> = {};
		const cards = page.getByRole("main").getByRole("article");
		const lie = async (shown: Locator) => ({
			rows: await itemsPerRow(shown),
			places: await shown.evaluateAll((all) =>
				all.map((card) => {
					const { left, width } = card.getBoundingClientRect();
					return [Math.round(left), Math.round(width)];
				}),
			),
		});
		const items: DraftFixture[] = [];
		for (const count of [1, 2, 3]) {
			items.push(...(await publishContents(`few-${count}`, 1)));
			await page.goto("/health/content");
			seen[count] = {
				...(await lie(cards)),
				wave: await waveAndNextOf(page),
			};
			if (count > 2) continue;
			// A window this low leaves no room under the hero by itself.
			await page.setViewportSize({ width: 1440, height: 300 });
			await page.goto(`/health/content/${items[0].slug}`);
			const others = page
				.getByRole("main")
				.getByRole("region", { name: OTHER_CONTENT, exact: true });
			const wave = await waveAndNextOf(page);
			seen[`${count - 1} others`] =
				count === 1
					? { section: await others.count(), wave, room: wave && (await roomUnderHero(page)) }
					: await lie(others.getByRole("article"));
			await page.setViewportSize(DESKTOP_VIEWPORT);
		}
		const white = await tokenColor(page, "surface-base");
		const tint = await tokenColor(page, "bg-page");
		const onWhite = { wave: white, whole: true, next: white };
		const [left, right] = [
			[120, 588],
			[732, 588],
		];
		expect(seen).toEqual({
			1: { rows: [1], places: [left], wave: onWhite },
			"0 others": { section: 0, wave: { wave: tint, whole: true, next: tint }, room: 56 },
			2: { rows: [2], places: [left, right], wave: onWhite },
			"1 others": { rows: [1], places: [left] },
			3: { rows: [2, 1], places: [left, right, left], wave: onWhite },
		});
	});
});

/** The colour of the hero's wave and of what follows it, or undefined with no light hero. */
async function waveAndNextOf(page: Page) {
	const hero = page.getByRole("main").getByTestId("page-hero");
	return (await hero.count()) === 1 ? waveAndNext(hero) : undefined;
}

test("on the Health Content list and an item's page every text is whole from 320 to 1,440 px with the longest title and topic, a long summary and a long web address, as it is, with SC 1.4.12's spacing and at a text size of 200%; a date stays on one line but at that size, the page never scrolls sideways, no title is held to a number of lines and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(240_000);
	const topic = await createTerm("topic", LONGEST_TOPIC);
	const words = `${SYNTHETIC_FIXTURE_MARK} ${"สรุปความรู้ที่ยาว ".repeat(8)}https://example.invalid/health/content/annual-health-service-plan-of-the-district-2570.pdf`;
	const sheet = gradientPng("#0b6b57", "#f2d17a", ONE_PAGE_SIZE);
	const image = { id: await uploadSyntheticPicture(admin, "ภาพของชื่อยาว", sheet) };
	const longest: DraftFixture[] = [];
	for (const featured_image of [undefined, undefined, image]) {
		const item = await createSyntheticDraft(admin, "health_content", LONGEST_TITLE, "whole", {
			data: {
				summary: words,
				source_text: words,
				reviewed_at: "2026-09-23T17:30:00.000Z",
				body: [portableTextBlock(words)],
				...(featured_image ? { featured_image } : {}),
			},
			taxonomies: { topic: [topic.slug] },
		});
		await publishContent(item);
		longest.unshift(item);
	}
	const paths = [
		"/health/content",
		`/health/content?topic=${topic.slug}`,
		"/health/content?page=10000",
		...longest.slice(0, 2).map(({ slug }) => `/health/content/${slug}`),
	];
	const faults: string[] = [];
	const read = async (view: Page, state: string) => {
		for (const path of paths) {
			await view.goto(path);
			if (state === "spacing") await view.addStyleTag({ content: TEXT_SPACING });
			const main = view.getByRole("main");
			const hero = main.getByTestId("page-hero");
			if (!(await hero.count())) faults.push(`${path}: no light hero`);
			for (const width of HERO_WIDTHS) {
				await view.setViewportSize({ width, height: 900 });
				const where = `${path}, ${state}, at ${width} px`;
				const found = await textFaults(view, where);
				const broken = await main
					.locator("time")
					.evaluateAll((dates) => dates.filter((date) => date.getClientRects().length > 1).length);
				if (broken) found.push(`${where}: ${broken} dates on two lines`);
				for (const [index, title] of (await main.getByRole("heading").all()).entries()) {
					if (!(await holdsNoLines(title))) found.push(`${where}: heading ${index + 1} held`);
				}
				if (await hero.count()) {
					for (const under of await wordsUnderDrawings(hero)) {
						found.push(`${where}: a drawing over ${under}`);
					}
				}
				faults.push(...found);
			}
		}
	};
	await read(page, "as it is");
	await read(page, "spacing");
	await withLargeText({ playwright, baseURL }, (large) => read(large, "200%"));
	expect(faults).toEqual([]);
});

/** What `view` cuts off or scrolls sideways for, as the page is laid out now. */
async function textFaults(view: Page, where: string): Promise<string[]> {
	const found: string[] = [];
	const note = (error: Error) => found.push(error.message.slice(0, 600));
	await expectNoHorizontalScroll(view, where).catch(note);
	await expectNoTextCutOff(view, where, "main").catch(note);
	return found;
}

test("under forced colours each chip, text card and button of the Health Content list, and the card and chips of an item's page, keep an edge, the chosen chip's thicker than another's, and the hero draws no light", async ({
	page,
}) => {
	const topic = await createTerm("topic", "ก สีบังคับ");
	const featured_image = { id: await uploadSyntheticPicture(admin, "ภาพสำหรับสีบังคับ") };
	const [item] = await publishContents("forced", CONTENT_PAGE_SIZE + 1, {
		topic,
		data: { featured_image },
	});
	await page.emulateMedia({ forcedColors: "active" });
	await page.goto("/health/content");
	const { hero, topics, cards, pager, message } = contentListParts(page);
	const chip = (name: string) => topics.getByRole("link", { name, exact: true });
	const thickness = (part: Locator) =>
		part.evaluateAll((all) => all.map((one) => parseFloat(getComputedStyle(one).borderTopWidth)));
	const [chosen] = await thickness(chip("ทุกประเด็น"));
	const [other] = await thickness(chip(topic.label));
	const seen: Record<string, unknown> = {
		chosen: await keepsEdge(chip("ทุกประเด็น")),
		other: await keepsEdge(chip(topic.label)),
		thicker: chosen > other,
		card: await keepsEdge(cards.first().getByTestId("text-card-surface")),
		pager: await keepsEdge(pager.getByRole("link", { name: "หน้าถัดไป" })),
		lights: await lightsOf(hero),
	};
	await page.goto("/health/content?page=10000");
	seen.empty = [await keepsEdge(message), await keepsEdge(message.getByRole("link"))];
	await page.goto(`/health/content/${item.slug}`);
	const others = page.getByRole("main").getByRole("region", { name: OTHER_CONTENT, exact: true });
	seen.page = [
		await keepsEdge(hero.getByTestId("picture-frame")),
		await keepsEdge(chip(topic.label)),
		await keepsEdge(others.getByTestId("text-card-surface").first()),
		await lightsOf(hero),
	];
	expect(seen).toEqual({
		chosen: true,
		other: true,
		thicker: true,
		card: true,
		pager: true,
		lights: [],
		empty: [true, true],
		page: [true, true, true, []],
	});
});

test("an image or gallery picture in a Health Content body whose media item was deleted is left out, and the rest of the body still shows", async ({
	page,
}) => {
	const goneAlt = `${SYNTHETIC_FIXTURE_MARK} ภาพในเนื้อหาที่ถูกลบ`;
	const goneInGalleryAlt = `${SYNTHETIC_FIXTURE_MARK} ภาพในแกลเลอรีที่ถูกลบ`;
	const keptAlt = `${SYNTHETIC_FIXTURE_MARK} ภาพในแกลเลอรีที่ยังอยู่`;
	const gone = await uploadSyntheticMedia(admin);
	const goneInGallery = await uploadSyntheticMedia(admin);
	const kept = await uploadSyntheticMedia(admin);
	const bodyText = `${SYNTHETIC_FIXTURE_MARK} เนื้อหาระหว่างภาพ`;
	const content = await createContent("body-image-gone", {
		data: {
			body: [
				portableTextImage(gone, goneAlt),
				portableTextBlock(bodyText),
				{
					_type: "gallery",
					_key: crypto.randomUUID().slice(0, 8),
					images: [
						portableTextImage(goneInGallery, goneInGalleryAlt),
						portableTextImage(kept, keptAlt),
					],
				},
			],
		},
	});
	await publishContent(content);
	for (const media of [gone, goneInGallery]) {
		const removed = await deleteMedia(admin, media.mediaId!);
		expect(removed.ok, `deleting a media item: ${nativeRefusalOf(removed)}`).toBe(true);
	}

	const response = await page.goto(`/health/content/${content.slug}`);
	expect(response?.status(), "the Health Content page still renders").toBe(200);
	const main = page.getByRole("main");
	await expect(main.getByText(bodyText)).toBeVisible();
	await expectImageLoaded(
		main.getByRole("img", { name: keptAlt }),
		"the gallery picture that remains",
	);
	for (const alt of [goneAlt, goneInGalleryAlt]) {
		await expect(main.getByRole("img", { name: alt }), `${alt} is left out`).toHaveCount(0);
	}
	await expect(main.locator("img"), "no other picture stands in for them").toHaveCount(1);
});

test("/health/reports lists only published Health Reports by report date, an undated one placed by its publication, each with its type, reporting period and fiscal year", async ({
	page,
}) => {
	const type = await createTerm("report_type", "รายงานผลการดำเนินงาน");
	const september = await createReport("dated-september", {
		data: {
			report_at: "2026-09-02T03:00:00.000Z",
			reporting_period: "ไตรมาสที่ 4 ปีงบประมาณ 2569",
			fiscal_year: 2569,
		},
		taxonomies: { report_type: [type.slug] },
	});
	const undatedAugust = await createReport("undated-august");
	// Dated in July, published long after it: the report date places it, not the publication.
	const july = await createReport("dated-july", {
		data: { report_at: "2026-07-15T03:00:00.000Z" },
	});
	const undatedMay = await createReport("undated-may");
	const draft = await createReport("draft", { data: { report_at: "2026-09-01T03:00:00.000Z" } });
	const unpublished = await createReport("unpublished");
	const trashed = await createReport("trashed");
	await publishReport(unpublished);
	await publishReport(trashed);
	expect((await unpublishEntry(admin, "health_reports", unpublished.id)).ok, "unpublish").toBe(
		true,
	);
	expect((await trashEntry(admin, "health_reports", trashed.id)).ok, "trash").toBe(true);
	const mayAt = await publishReport(undatedMay, "2026-05-20T03:00:00.000Z");
	await publishReport(july);
	const augustAt = await publishReport(undatedAugust, "2026-08-10T03:00:00.000Z");
	await publishReport(september, "2026-06-01T03:00:00.000Z");

	const response = await page.goto("/health/reports");
	expect(response?.status(), "GET /health/reports").toBe(200);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("รายงานสุขภาพ");
	await expect(healthNavItem(page)).toHaveAttribute("aria-current", "true");
	await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.health], "รายงานสุขภาพ");
	expect(
		ownTitles(await listedTitles(page), [
			september,
			undatedAugust,
			july,
			undatedMay,
			draft,
			unpublished,
			trashed,
		]),
		"published only, by report date, else by publication",
	).toEqual([september.title, undatedAugust.title, july.title, undatedMay.title]);

	for (const [report, shown] of [
		[september, "2026-09-02T03:00:00.000Z"],
		[undatedAugust, augustAt],
		[july, "2026-07-15T03:00:00.000Z"],
		[undatedMay, mayAt],
	] as const) {
		const row = listedItem(page, report.title);
		await expect(row.getByRole("link", { name: report.title })).toHaveAttribute(
			"href",
			`/health/reports/${report.slug}`,
		);
		await expect(row.locator("time"), `${report.title} is dated`).toHaveText(thaiDate(shown));
	}
	const dated = listedItem(page, september.title);
	await expect(dated.getByText(type.label)).toBeVisible();
	await expect(dated.getByText("ปีงบประมาณ 2569", { exact: true })).toBeVisible();
	await expect(dated.getByText("ไตรมาสที่ 4 ปีงบประมาณ 2569")).toBeVisible();
});

/** The `day`th of `month` 2032, after any real Health Report and the paging test's, so it leads. */
const in2032 = (month: number, day: number) => isoDay(2032, month, day);

/** The Health Reports a test published to lead the list, returned to draft after it. */
const leading = new LeadingEntries();

/** Publish `report` now, until the test ends (`LeadingEntries`). Returns its publication. */
async function publishLeading(report: DraftFixture): Promise<string> {
	const at = await publishReport(report);
	leading.hold("health_reports", report);
	return at;
}

test.afterEach(() => leading.release(admin));

/** A title longer than two lines of a report row at every width. */
const LONG_REPORT_TITLE =
	"สถานการณ์โรคไข้เลือดออกและโรคติดต่อนำโดยยุงลายในพื้นที่อำเภอสองทุกตำบล พร้อมผลการดำเนินงานควบคุมโรค การสำรวจลูกน้ำยุงลาย และข้อเสนอแนะต่อหน่วยบริการสุขภาพและองค์กรปกครองส่วนท้องถิ่นในพื้นที่ ตลอดไตรมาสแรกของปีงบประมาณ รวมถึงแผนการเฝ้าระวังโรคในช่วงฤดูฝนถัดไป";

/** A summary longer than two lines of a report row at every width from 640 px. */
const LONG_REPORT_SUMMARY = `${SYNTHETIC_FIXTURE_MARK} ${"สรุปจำนวนผู้ป่วย อัตราป่วยต่อแสนประชากร และพื้นที่ที่พบผู้ป่วยต่อเนื่อง พร้อมมาตรการที่หน่วยบริการดำเนินการแล้ว ".repeat(3)}`;

/**
 * A synthetic Health Report draft titled with `LONG_REPORT_TITLE`, pointing to the suite's
 * Document.
 */
const createLongReport = (label: string, fields: DraftFields = {}) =>
	createSyntheticDraft(admin, "health_reports", `รายงานสุขภาพ ${LONG_REPORT_TITLE}`, label, {
		...fields,
		references: { report_document: [reportDocument.id] },
	});

/**
 * The parts of a Health Report row a citizen meets, found by what they show: the tile by its icon,
 * the title by its heading, the arrow by its icon; and the row's white surface, which moves inside
 * the row's place under the pointer.
 */
function reportRowParts(row: Locator) {
	return {
		tile: row.locator("svg.lucide-file-chart-column").locator("xpath=.."),
		title: row.getByRole("heading", { level: 2 }),
		arrow: row.locator("svg.lucide-arrow-right"),
		surface: row.getByTestId("report-surface"),
	};
}

/** A row's facts line, found by `fact`, the words of one of its facts. */
const reportFacts = (row: Locator, fact: string) =>
	row.getByText(fact, { exact: true }).locator("xpath=..");

/** The row that follows `row` in its list, or none. */
const rowAfter = (row: Locator) =>
	row.locator("xpath=ancestor::li[1]/following-sibling::li[1]").getByRole("article");

test("each /health/reports row: the light tile, surface-soft with file-chart-column in brand-primary, 68 px with radius 14 below 640 px and 92 px with radius 18 from 640 px, with the fiscal year under the icon in brand-dark, or the icon alone without one, unchanged under the pointer and under focus; the facts line with the Report Type, the date the list orders by and the fiscal year, each only when set; the title as an H2 in two lines at most; from 640 px the summary in two lines at most; the reporting period; from 640 px the round arrow; one link named by the title covers the row, and the rows are 14 px apart", async ({
	page,
}) => {
	const type = await createTerm("report_type", "รายงานสถานการณ์โรค");
	const period = "ไตรมาสที่ 1 ปีงบประมาณ 2569";
	const full = await createLongReport("row-full", {
		data: {
			summary: LONG_REPORT_SUMMARY,
			report_at: in2032(1, 2),
			reporting_period: period,
			fiscal_year: 2569,
		},
		taxonomies: { report_type: [type.slug] },
	});
	// Without a report date, a fiscal year, a type, a summary or a period: placed and dated by its
	// publication.
	const bare = await createReport("row-bare");
	await publishLeading(full);
	const bareAt = await publishLeading(bare);

	await page.goto("/health/reports");
	const row = listedItem(page, full.title);
	const bareRow = listedItem(page, bare.title);
	const parts = reportRowParts(row);
	const facts = reportFacts(row, type.label);
	const bareFacts = reportFacts(bareRow, thaiDate(bareAt));
	const summary = row.getByText(LONG_REPORT_SUMMARY.trim());
	const periodLine = row.getByText(`ช่วงเวลาของรายงาน: ${period}`);
	// The title as an H2 naming the one link, to the report's page.
	await expect(parts.title).toHaveText(full.title);
	await expect(row.getByRole("link")).toHaveAccessibleName(full.title);
	await expect(row.getByRole("link")).toHaveAttribute("href", `/health/reports/${full.slug}`);

	const factsParts = (line: Locator) =>
		line.evaluate((element) => [...element.children].map((part) => part.textContent?.trim()));
	const [secondary, primary] = [
		await tokenColor(page, "text-secondary"),
		await tokenColor(page, "text-primary"),
	];
	const seen: Record<string, unknown> = {
		tile: await rowTileStates(parts.tile, row.getByRole("link")),
		bareTile: await rowTileLook(reportRowParts(bareRow).tile),
		factsParts: await factsParts(facts),
		factsStyle: await textStyle(facts),
		bareFacts: await factsParts(bareFacts),
		titleColour: (await textStyle(parts.title)).colour,
		summaryStyle: (await summary.count()) > 0 ? await textStyle(summary) : undefined,
		period: await textStyle(periodLine),
		bareText: (await bareRow.innerText())
			.split("\n")
			.map((line) => line.trim())
			.filter(Boolean),
		surface:
			(await parts.surface.count()) > 0
				? [
						...(await parts.surface.evaluate((element) => {
							const style = getComputedStyle(element);
							return [style.backgroundColor, style.borderTopLeftRadius];
						})),
						await rowShadow(parts.surface),
					]
				: undefined,
	};
	const expected: Record<string, unknown> = {
		// The light tile (spec #417 decision 12, P1 A), the same under the pointer and under focus.
		tile: await lightRowTileStates(page, [
			{ line: "file-chart-column", token: "brand-primary", size: 24 },
			{ line: "2569", token: "brand-dark", size: 13, weight: "600" },
		]),
		bareTile: await lightRowTile(page, [
			{ line: "file-chart-column", token: "brand-primary", size: 24 },
		]),
		factsParts: [type.label, "•", thaiDate(in2032(1, 2)), "•", "ปีงบประมาณ 2569"],
		factsStyle: { size: 13, weight: "400", colour: secondary, underline: false },
		bareFacts: [thaiDate(bareAt)],
		// The title's colour as the Announcement row's.
		titleColour: primary,
		summaryStyle: { size: 14, weight: "500", colour: secondary, underline: false },
		period: { size: 13, weight: "400", colour: secondary, underline: false },
		// The bare row shows its publication date and its title, and nothing else.
		bareText: [thaiDate(bareAt), bare.title],
		// At rest, the `card` shadow.
		surface: [await tokenColor(page, "surface-base"), "22px", "card"],
	};
	for (const width of [1440, 1024, 1023, 768, 640, 639, 375, 320]) {
		await page.setViewportSize({ width, height: 900 });
		const wide = width >= 640;
		const [upper, lower] = [
			await boxOf(row, "the first row"),
			await boxOf(rowAfter(row), "the next row"),
		];
		const tile = (await parts.tile.count()) > 0 ? await boxOf(parts.tile, "the tile") : undefined;
		seen[width] = {
			tile: await rowTileShape(parts.tile),
			yearUnderIcon:
				tile &&
				(await parts.tile.evaluate((element) => {
					const [icon, year] = [element.querySelector("svg"), element.querySelector("span")];
					return (
						!!icon &&
						!!year &&
						year.getBoundingClientRect().top >= icon.getBoundingClientRect().bottom
					);
				})),
			// The surface's padding: top, right, bottom, left.
			padding:
				(await parts.surface.count()) > 0
					? await parts.surface.evaluate((element) => {
							const style = getComputedStyle(element);
							return [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft];
						})
					: undefined,
			titleSize: (await textStyle(parts.title)).size,
			title: await shownLines(parts.title),
			summary: (await summary.isVisible()) ? await shownLines(summary) : "hidden",
			arrow: await parts.arrow.isVisible(),
			links: await row.getByRole("link").count(),
			linkCoversRow: await linkCoversRow(row),
			gap: Math.round(lower.y - (upper.y + upper.height)),
		};
		expected[width] = {
			tile: rowTileShapeAt(width),
			yearUnderIcon: true,
			// The Announcement row's.
			padding: wide ? ["18px", "22px", "18px", "18px"] : ["12px", "12px", "12px", "12px"],
			titleSize: wide ? 18 : 16,
			title: { lines: 2, clamped: true },
			summary: wide ? { lines: 2, clamped: true } : "hidden",
			arrow: wide,
			links: 1,
			linkCoversRow: true,
			gap: 14,
		};
	}
	expect(seen, "the row's parts").toEqual(expected);
});

test("a report row's facts line wraps between its facts, and inside a fact only when that fact alone is wider than the line", async ({
	page,
}) => {
	const shortType = await createTerm("report_type", "รายงานสถานการณ์โรค");
	const longType = await createTerm(
		"report_type",
		"รายงานที่มีชื่อประเภทรายงานยาวกว่าหนึ่งบรรทัดของแถวบนจอแคบและจอขนาดกลางของแท็บเล็ต",
	);
	const between = await createReport("facts-between", {
		data: { report_at: in2032(2, 2), fiscal_year: 2569 },
		taxonomies: { report_type: [shortType.slug] },
	});
	const inside = await createReport("facts-inside", {
		data: { report_at: in2032(2, 1) },
		taxonomies: { report_type: [longType.slug] },
	});
	for (const report of [between, inside]) await publishLeading(report);

	await page.goto("/health/reports");
	/** The line's lines, and each fact's lines and whether it alone is wider than the line. */
	const factsOf = (report: DraftFixture, fact: string) =>
		reportFacts(listedItem(page, report.title), fact).evaluate((line) => {
			const lineHeight = parseFloat(getComputedStyle(line).lineHeight);
			const lines = (part: Element) =>
				Math.round(part.getBoundingClientRect().height / lineHeight) > 1 ? "more" : 1;
			const facts = [...line.children].filter(
				(part) => part.getAttribute("aria-hidden") !== "true",
			);
			return {
				lines: lines(line),
				facts: facts.map((fact) => {
					// The fact on one line, in the line's own type.
					const alone = fact.cloneNode(true) as HTMLElement;
					alone.style.cssText = "position:absolute;white-space:nowrap;visibility:hidden";
					line.append(alone);
					const width = alone.getBoundingClientRect().width;
					alone.remove();
					return { lines: lines(fact), widerThanLine: width > line.clientWidth };
				}),
			};
		});
	/** Whether each fact takes more than one line exactly when it alone is wider than the line. */
	const ruleHolds = (line: Awaited<ReturnType<typeof factsOf>>) =>
		line.facts.every((fact) => (fact.lines === "more") === fact.widerThanLine);
	const seen: Record<string, unknown> = { rule: {} };
	const rule = seen.rule as Record<number, unknown>;
	for (const width of [1440, 640, 320]) {
		await page.setViewportSize({ width, height: 900 });
		const read = {
			between: await factsOf(between, shortType.label),
			inside: await factsOf(inside, longType.label),
		};
		rule[width] = [ruleHolds(read.between), ruleHolds(read.inside)];
		if (width !== 320) seen[width] = read;
	}
	const one = { lines: 1, widerThanLine: false };
	// A term's label opens with the suites' mark, so a synthetic fact is long: at 640 px the first
	// row's three facts fit the line apart, not together, and the second row's type alone is wider.
	const expected = {
		// At 320 px, with the least room, which facts wrap depends on the labels; the rule holds.
		rule: { 1440: [true, true], 640: [true, true], 320: [true, true] },
		1440: {
			between: { lines: 1, facts: [one, one, one] },
			inside: { lines: 1, facts: [one, one] },
		},
		640: {
			between: { lines: "more", facts: [one, one, one] },
			inside: { lines: "more", facts: [{ lines: "more", widerThanLine: true }, one] },
		},
	};
	expect(seen, "where the facts line wraps").toEqual(expected);
});

test("under the pointer a report row moves 10 px to the right with the deep shadow only when motion is allowed, and its title turns brand-primary either way; a press on the row away from its title, and on the strip the moved row left, opens the report; the keyboard reaches each row once, its ring banded over the field", async ({
	page,
}) => {
	const first = await createReport("hover-first", { data: { report_at: in2032(3, 2) } });
	const second = await createReport("hover-second", { data: { report_at: in2032(3, 1) } });
	for (const report of [first, second]) await publishLeading(report);
	const reportPage = `/health/reports/${first.slug}`;
	const surfaceOf = (row: Locator) => movingSurface(row, "report-surface");
	const pointAtEdge = (row: Locator) => pointAtRowEdge(page, row);
	/** What the row shows under the pointer: its surface, its title's colour, its arrow's circle. */
	const underPointer = async (row: Locator) => {
		const { title, arrow } = reportRowParts(row);
		return {
			surface: await surfaceOf(row),
			title: (await textStyle(title)).colour,
			arrow:
				(await arrow.count()) > 0
					? await arrow
							.locator("xpath=..")
							.evaluate((circle) => getComputedStyle(circle).backgroundColor)
					: undefined,
		};
	};
	/** Press `row` at `point`, and the page it opens, or the list when it opens none. */
	const opensFrom = async (row: Locator, point: { x: number; y: number }, label: string) => {
		await pressInside(page, row, point, label);
		// A press that opens nothing leaves the list: the reading follows either way.
		await page.waitForURL(/\/health\/reports\/./, { timeout: 5_000 }).catch(() => undefined);
		return new URL(page.url()).pathname;
	};

	// One focus stop each, in order; the first row lies over the field's edge.
	await page.goto("/health/reports");
	const firstRow = listedItem(page, first.title);
	await firstRow.getByRole("link").focus();
	await page.keyboard.press("Tab");
	await expect(
		listedItem(page, second.title).getByRole("link"),
		"the next row's link follows",
	).toBeFocused();
	await firstRow.getByRole("link").focus();
	const band = await firstRow
		.getByRole("link")
		.evaluate((link) => getComputedStyle(link).boxShadow);

	const still = await pointAtEdge(firstRow);
	const stillRow = await underPointer(firstRow);
	// Away from the title: the row's lower right, under the arrow and clear of the rounded corner.
	const place = await boxOf(firstRow, "the row's place");
	const fromCorner = await opensFrom(
		firstRow,
		{ x: place.x + place.width - 30, y: place.y + place.height - 8 },
		"the row's lower right",
	);

	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/health/reports");
	const row = listedItem(page, first.title);
	const moving = await pointAtEdge(row);
	const movedRow = await underPointer(row);
	const fromStrip = await opensFrom(row, moving.edge, "the part the row left");
	const [brandPrimary, accentWarm] = [
		await tokenColor(page, "brand-primary"),
		await tokenColor(page, "accent-warm"),
	];
	expect(
		{ band, stillRow, movedRow, fromCorner, fromStrip },
		"the row under the pointer, and its ring",
	).toEqual({
		// The first row lies over the field's edge: its ring has a white band on both sides.
		band: expect.stringContaining(`${await tokenColor(page, "surface-base")} 0px 0px 0px 7px`),
		stillRow: {
			surface: { x: still.x, shadow: "card" },
			title: brandPrimary,
			arrow: accentWarm,
		},
		movedRow: {
			surface: { x: moving.x + 10, shadow: "deep" },
			title: brandPrimary,
			arrow: accentWarm,
		},
		fromCorner: reportPage,
		fromStrip: reportPage,
	});
});

test("/health/reports pages through older Health Reports in the same order, with the page number in the address", async ({
	page,
}) => {
	const fixtures: DraftFixture[] = [];
	for (let index = 0; index <= REPORTS_PAGE_SIZE; index += 1) {
		const day = String(index + 1).padStart(2, "0");
		fixtures.push(
			await createReport(`page-${day}`, { data: { report_at: `2031-01-${day}T03:00:00.000Z` } }),
		);
	}
	// Published latest-dated first, so the publication order is the reverse of the report order.
	for (const report of fixtures.toReversed()) await publishReport(report);
	const latestFirst = fixtures.toReversed().map((report) => report.title);

	await page.goto("/health/reports");
	expect(ownTitles(await listedTitles(page), fixtures), "the first page").toEqual(
		latestFirst.slice(0, REPORTS_PAGE_SIZE),
	);
	const pagination = page.getByRole("navigation", { name: "การแบ่งหน้า" });
	await expect(pagination.getByRole("link", { name: "หน้าก่อนหน้า" })).toHaveCount(0);
	await pagination.getByRole("link", { name: "หน้าถัดไป" }).click();
	await expect(page).toHaveURL(/\/health\/reports\?page=2$/);
	expect(ownTitles(await listedTitles(page), fixtures), "the second page").toEqual(
		latestFirst.slice(REPORTS_PAGE_SIZE),
	);
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}/health/reports?page=2`,
	);
	await expect(
		page
			.getByRole("navigation", { name: "การแบ่งหน้า" })
			.getByRole("link", { name: "หน้าก่อนหน้า" }),
	).toHaveAttribute("href", "/health/reports");

	const beyond = await page.goto("/health/reports?page=10000");
	expect(beyond?.status(), "a page past the end is not an error").toBe(200);
	await expect(page.getByRole("main").getByRole("article")).toHaveCount(0);
	await expect(page.getByRole("main").getByText("ไม่พบรายงานสุขภาพในหน้านี้")).toBeVisible();
	await expect(
		page.getByRole("main").getByRole("link", { name: "กลับไปหน้าแรกของรายการ" }),
	).toHaveAttribute("href", "/health/reports");
});

test("a Health Report page shows its summary, type, report date, reporting period, fiscal year and source, and links to its report Document", async ({
	page,
}) => {
	const type = await createTerm("report_type", "รายงานประจำปี");
	const summary = `${SYNTHETIC_FIXTURE_MARK} สรุปรายงานสถานการณ์สุขภาพ`;
	const source = `${SYNTHETIC_FIXTURE_MARK} กลุ่มงานควบคุมโรค`;
	const report = await createReport("detail", {
		data: {
			summary,
			// 23 Sep 2026 17:30 UTC is already 24 Sep in Bangkok.
			report_at: "2026-09-23T17:30:00.000Z",
			reporting_period: "ตุลาคม 2568 – กันยายน 2569",
			fiscal_year: 2569,
			owner_source: source,
		},
		taxonomies: { report_type: [type.slug] },
	});
	await publishReport(report);

	const response = await page.goto(`/health/reports/${report.slug}`);
	expect(response?.status(), "GET the Health Report page").toBe(200);
	const main = page.getByRole("main");
	await expect(main.getByRole("heading", { level: 1 })).toHaveText(report.title);
	await expect(main.getByText(summary)).toBeVisible();
	await expect(detailOf(page, "ประเภทรายงาน")).toHaveText(type.label);
	await expect(detailOf(page, "วันที่รายงาน")).toHaveText("24 ก.ย. 2569");
	await expect(detailOf(page, "ช่วงเวลาของรายงาน")).toHaveText("ตุลาคม 2568 – กันยายน 2569");
	await expect(detailOf(page, "ปีงบประมาณ")).toHaveText("2569");
	await expect(detailOf(page, "เจ้าของ/แหล่งที่มา")).toHaveText(source);

	const documentSection = main.getByRole("region", { name: "เอกสารรายงาน" });
	await expect(
		documentSection.getByRole("link", { name: reportDocument.title, exact: true }),
		"the report Document's own page",
	).toHaveAttribute("href", `/documents/${reportDocument.slug}`);
	// The report's file downloads from the report page itself (Product Owner, 2026-10-30: #59
	// comment 6515961560).
	const download = documentSection.getByRole("link", { name: /ดาวน์โหลด/ });
	await expect(download).toHaveAttribute(
		"href",
		`/_emdash/api/media/file/${reportDocument.file.storageKey}`,
	);
	await expect(download).toHaveAttribute("download", reportDocument.file.filename);
	await expect(download).toContainText("PDF, 2 KB");

	await expect(healthNavItem(page)).toHaveAttribute("aria-current", "true");
	await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.health, REPORTS_CRUMB], report.title);
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}/health/reports/${report.slug}`,
	);
	// The file's type and size under the Document's title, as a Document's page states them.
	await expect(documentSection.getByText("PDF, 2 KB", { exact: true })).toBeVisible();
});

/** A Health Report's summary in two lines, as staff typed them. */
const REPORT_SUMMARY = `${SYNTHETIC_FIXTURE_MARK} สรุปสถานการณ์โรคไข้เลือดออก\nรายตำบลประจำไตรมาส`;

/** The report date the page fixtures carry, 23 Sep 2026 17:30 UTC, already 24 Sep in Bangkok. */
const REPORT_AT = "2026-09-23T17:30:00.000Z";
const REPORT_DAY = "24 ก.ย. 2569";

test.describe("a Health Report's page on the field", () => {
	type WithDocument = DraftFixture & { document: DraftFixture & { file: SyntheticPdf } };
	/** Every field, its Document's file 11.8 KB: both pills, the summary, the file, every detail. */
	let full: WithDocument & { type: SyntheticTerm };
	/** A Report Type and no report date: the type's pill alone, never its publication date. */
	let typeOnly: DraftFixture & { type: SyntheticTerm };
	/** A report date and no Report Type: the date's pill alone. */
	let dateOnly: DraftFixture;
	/** No type, date, summary or detail: no row of pills, and a card that holds the file alone. */
	let bare: DraftFixture;
	/** Its Document unpublished: the report's unavailable notice, then its fiscal year. */
	let unpublished: WithDocument;
	/** Its Document's file deleted: the same notice. */
	let fileGone: WithDocument;
	const pathOf = (fixture: DraftFixture) => `/health/reports/${fixture.slug}`;

	test.beforeAll(async () => {
		const type = await createTerm("report_type", "รายงานสถานการณ์โรค");
		const document = await createSyntheticDocument(admin, "field-full", {
			// 11.8 KB, a size whose words take two lines of the download at 320 px.
			file: await uploadSyntheticPdf(admin, undefined, 12_083),
		});
		await publishEntryAt(admin, "documents", document.id);
		const created = await createReport("field-full", {
			document,
			data: {
				summary: REPORT_SUMMARY,
				report_at: REPORT_AT,
				reporting_period: "ตุลาคม 2568 – กันยายน 2569",
				fiscal_year: 2569,
				owner_source: `${SYNTHETIC_FIXTURE_MARK} กลุ่มงานควบคุมโรค`,
			},
			taxonomies: { report_type: [type.slug] },
		});
		full = { ...created, type, document };
		const typed = await createReport("field-type-only", {
			taxonomies: { report_type: [type.slug] },
		});
		typeOnly = { ...typed, type };
		dateOnly = await createReport("field-date-only", { data: { report_at: REPORT_AT } });
		bare = await createReport("field-bare");
		const draftDocument = await createSyntheticDocument(admin, "field-unpublished");
		unpublished = {
			...(await createReport("field-unpublished", {
				document: draftDocument,
				data: { fiscal_year: 2569 },
			})),
			document: draftDocument,
		};
		const goneDocument = await createSyntheticDocument(admin, "field-file-gone");
		await publishEntryAt(admin, "documents", goneDocument.id);
		fileGone = {
			...(await createReport("field-file-gone", {
				document: goneDocument,
				data: { fiscal_year: 2569 },
			})),
			document: goneDocument,
		};
		for (const fixture of [full, typeOnly, dateOnly, bare, unpublished, fileGone]) {
			await publishReport(fixture);
		}
		const removed = await deleteMedia(admin, goneDocument.file.mediaId);
		expect(removed.ok, `deleting the media item: ${nativeRefusalOf(removed)}`).toBe(true);
	});

	test("the page opens on the deep field: the breadcrumb in white, 24 px under it วันที่รายงาน and the report date in an accent-warm pill, only when the report has a report date and never its publication date, then its Report Type in an outlined white pill, the title as the page's one H1 in today's sizes and the summary with the line breaks staff typed, each on the field, 48 rem wide at most; a pill the report lacks is left out, and so is the row without a pill", async ({
		page,
	}) => {
		const parts = fieldParts(page);
		// What today's page already shows: one H1 in its sizes.
		await page.goto(pathOf(full));
		await expectPostTitleSizes(page);

		const { seen, expected } = await readHeaderOnField(page, {
			pills: [
				{ words: `วันที่รายงาน ${REPORT_DAY}`, look: "warm" },
				{ words: full.type.label, look: "outlined" },
			],
			under: { text: REPORT_SUMMARY, lines: 2 },
		});
		const onField = seen.field === true;

		/** The terms of the card's details, in order. */
		const terms = () => parts.card.locator("dl").getByRole("term").allInnerTexts();
		/** The words of the row that holds `pill`, or "no pill". */
		const rowOf = async (pill: Locator) =>
			(await pill.count()) === 1 ? (await pill.locator("xpath=..").innerText()).trim() : "no pill";
		// A report without a report date: its type's pill alone, and no date in the header, not even
		// its publication date.
		await page.goto(pathOf(typeOnly));
		seen.typeOnly = onField && {
			row: await rowOf(parts.field.getByText(typeOnly.type.label, { exact: true })),
			dates: await parts.header.locator("time").count(),
			details: await terms(),
		};
		expected.typeOnly = { row: typeOnly.type.label, dates: 0, details: ["ประเภทรายงาน"] };

		// A report date without a type: its date's pill alone.
		await page.goto(pathOf(dateOnly));
		seen.dateOnly = onField && {
			row: await rowOf(parts.field.getByText(/^วันที่รายงาน /)),
			details: await terms(),
		};
		expected.dateOnly = { row: `วันที่รายงาน ${REPORT_DAY}`, details: ["วันที่รายงาน"] };

		// Neither: no row of pills, the title 24 px under the breadcrumb.
		await page.goto(pathOf(bare));
		const bareHeader = await readHeaderOnField(page, { pills: [] });
		seen.bare = bareHeader.seen;
		expected.bare = bareHeader.expected;
		expect(seen, "the header on the field").toEqual(expected);
	});

	test("the card starts 48 px above the field's lower edge below 640 px and 56 px from 640 px, where the header ends 80 and 96 px above it: white, radius 24, the deep shadow, 20 px inside, in the text column at most 48 rem wide, whether it holds the file and the details, the file alone or the unavailable notice; nothing is past the window at 375 or 320 px", async ({
		page,
	}) => {
		const widths = [320, 375, 639, 640, 1440];
		const seen: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};
		for (const fixture of [full, bare, unpublished]) {
			await page.goto(pathOf(fixture));
			const past: number[] = [];
			for (const width of [375, 320]) {
				await page.setViewportSize({ width, height: 900 });
				past.push(
					await page.evaluate(
						() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
					),
				);
			}
			seen[fixture.title] = { card: await cardOverFieldEdge(page, widths), past };
			expected[fixture.title] = {
				card: await cardOverFieldEdgeAsSpecified(page, widths),
				past: [0, 0],
			};
		}
		expect(seen, "the card over the field's edge").toEqual(expected);
	});

	test("the card holds first the report Document: the light tile with file-text in brand-primary and the type in brand-dark, 68 px with radius 14 below 640 px and 92 px with radius 18 from 640 px, beside it the H2 เอกสารรายงาน, the Document's title as a semibold brand-primary underlined link to its page and the type and size under it, and the download ดาวน์โหลดเอกสาร with the type and size, at the card's right and 52 px high from 640 px, across the card under them below 640 px; then a 1 px border-default rule and the details, 20 px apart", async ({
		page,
	}) => {
		await page.goto(pathOf(full));
		const block = fileBlockOf(fieldParts(page).card, "เอกสารรายงาน", "PDF, 11.8 KB");
		const title = block.card.getByRole("link", { name: full.document.title, exact: true });
		const look = await fileBlockLook(block);
		const seen: Record<string, unknown> = {
			parts: look,
			title:
				(await title.count()) === 1 &&
				(await title.evaluate((link) => {
					const style = getComputedStyle(link);
					return {
						href: link.getAttribute("href"),
						colour: style.color,
						underline: style.textDecorationLine,
						weight: style.fontWeight,
					};
				})),
		};
		const expected: Record<string, unknown> = {
			parts: await fileBlockLookAsSpecified(page, "PDF", full.document.file),
			title: {
				href: `/documents/${full.document.slug}`,
				colour: await tokenColor(page, "brand-primary"),
				underline: "underline",
				weight: "600",
			},
		};
		for (const width of [320, 375, 639, 640, 1023, 1024, 1440]) {
			if (!look || !seen.title) break;
			seen[width] = await fileBlockAt(block, [title.locator("xpath=.."), block.typeAndSize], width);
			// The type and size stay on one line, and the words take two lines at 320 px.
			expected[width] = fileBlockAsSpecified(width, { lines: 2, wordLines: width === 320 ? 2 : 1 });
		}
		expect(seen, "the card's file block, rule and details").toEqual(expected);
	});

	test("a report whose Document is not published, or whose Document's file was deleted, answers 200 and shows first in its card the H2 เอกสารรายงาน and the notice เอกสารรายงานไม่พร้อมให้บริการ with ติดต่อเรา, without a tile, a download or a link to the Document, then the rule and the details; a report with no detail has its file alone, without the rule", async ({
		page,
	}) => {
		const main = page.getByRole("main");
		const seen: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};
		for (const [name, fixture] of [
			["unpublished", unpublished],
			["fileGone", fileGone],
		] as const) {
			const response = await page.goto(pathOf(fixture));
			const card = fieldParts(page).card;
			const notice = await unavailableNoticeIn(
				card,
				"เอกสารรายงาน",
				"เอกสารรายงานไม่พร้อมให้บริการ",
			);
			seen[name] = {
				status: response?.status(),
				notice: notice && {
					...notice,
					rule: await card.getByRole("separator").count(),
					fiscalYear: await card.locator("dl").getByText("2569", { exact: true }).count(),
				},
				fileNotices: await main.getByText("ไฟล์ไม่พร้อมให้บริการ").count(),
				tiles: await main.locator("svg.lucide-file-text").count(),
				downloads: await main.getByRole("link", { name: /ดาวน์โหลด/ }).count(),
				documentLinks: await main.locator(`a[href="/documents/${fixture.document.slug}"]`).count(),
			};
			expected[name] = {
				status: 200,
				notice: {
					headingFirst: 20,
					noticeUnderHeading: true,
					asks: 1,
					contact: "/contact",
					rule: 1,
					fiscalYear: 1,
				},
				fileNotices: 0,
				tiles: 0,
				downloads: 0,
				documentLinks: 0,
			};
		}

		await page.goto(pathOf(bare));
		const card = fieldParts(page).card;
		seen.bare = {
			downloads: await card.getByRole("link", { name: /^ดาวน์โหลดเอกสาร / }).count(),
			rules: await card.getByRole("separator").count(),
			details: await card.locator("dl").count(),
		};
		expected.bare = { downloads: 1, rules: 0, details: 0 };
		expect(seen, "the unavailable notice first in the card, and a card without details").toEqual(
			expected,
		);
	});

	test("with motion allowed the header rises in as the page opens and the card after it, while the breadcrumb shows at once", async ({
		page,
	}) => {
		const parts = fieldParts(page);
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto(pathOf(full), { waitUntil: "commit" });
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
		const onField = (await parts.field.count()) === 1 && (await parts.card.count()) === 1;
		const headerEnters = onField ? await entersAfter(parts.title) : "no field";
		const seen = {
			title: headerEnters,
			cardAfterHeader: onField && (await entersAfter(parts.card)) > Number(headerEnters),
			breadcrumb: onField ? await entersAfter(parts.breadcrumb) : "no field",
		};
		await page.emulateMedia({ reducedMotion: "reduce" });
		expect(seen, "the header and the card rise in; the breadcrumb shows at once").toEqual({
			title: 0,
			cardAfterHeader: true,
			breadcrumb: -1,
		});
	});
});

test("a draft, unpublished or trashed Health Content or Health Report answers the site 404 and stays out of every list", async ({
	page,
}) => {
	const topic = await createTerm("topic", "อนามัยแม่และเด็ก");
	const tagged = { taxonomies: { topic: [topic.slug] } };
	for (const [collection, create, publish, path, lists] of [
		[
			"health_content",
			(label: string) => createContent(label, tagged),
			publishContent,
			"/health/content",
			["/health/content", `/health/content?topic=${topic.slug}`],
		],
		[
			"health_reports",
			(label: string) => createReport(label, tagged),
			publishReport,
			"/health/reports",
			["/health/reports"],
		],
	] as const) {
		const draft = await create("hidden-draft");
		const unpublished = await create("hidden-unpublished");
		const trashed = await create("hidden-trashed");
		await publish(unpublished);
		await publish(trashed);
		expect((await unpublishEntry(admin, collection, unpublished.id)).ok, "unpublish").toBe(true);
		expect((await trashEntry(admin, collection, trashed.id)).ok, "trash").toBe(true);
		const hidden = [draft, unpublished, trashed];

		for (const entry of hidden) {
			await expectSiteNotFound(page, `${path}/${entry.slug}`, entry.title);
		}
		for (const list of lists) {
			await page.goto(list);
			expect(ownTitles(await listedTitles(page), hidden), `${list} hides them`).toEqual([]);
		}
	}
});

test("a signed preview link renders a draft Health Content or Health Report, kept out of search engines", async ({
	page,
}) => {
	for (const [collection, draft, path] of [
		["health_content", await createContent("preview"), "/health/content"],
		["health_reports", await createReport("preview"), "/health/reports"],
	] as const) {
		await expectPreviewRenders(page, admin, collection, draft, `${path}/${draft.slug}`);
		await expect(page.getByRole("main").getByText(/^เผยแพร่/), "no date yet").toHaveCount(0);
	}
});

test("the Health Information pages carry their title and description, with the summary or the SEO fields on an entry's page", async ({
	page,
}) => {
	const { siteTitle, separator } = await siteTitleParts(admin);
	const summary = `${SYNTHETIC_FIXTURE_MARK} สรุปสำหรับเครื่องมือค้นหา`;
	const content = await createContent("seo-plain", { data: { summary } });
	const seoTitle = `${SYNTHETIC_FIXTURE_MARK} ชื่อรายงานสำหรับเครื่องมือค้นหา`;
	const seoDescription = `${SYNTHETIC_FIXTURE_MARK} คำอธิบายจากช่อง SEO`;
	const report = await createReport("seo-tuned", {
		data: { summary },
		seo: { title: seoTitle, description: seoDescription },
	});
	await publishContent(content);
	await publishReport(report);
	const description = page.locator('meta[name="description"]');

	for (const [path, title] of [
		["/health", "ข้อมูลสุขภาพ"],
		["/health/content", "ความรู้สุขภาพ"],
		["/health/reports", "รายงานสุขภาพ"],
	]) {
		await page.goto(path);
		await expect(page).toHaveTitle(`${title}${separator}${siteTitle}`);
		await expect(description, `${path} has a description`).toHaveAttribute("content", /\S/);
	}

	await page.goto(`/health/content/${content.slug}`);
	await expect(page).toHaveTitle(`${content.title}${separator}${siteTitle}`);
	await expect(description).toHaveAttribute("content", summary);

	await page.goto(`/health/reports/${report.slug}`);
	await expect(page).toHaveTitle(`${seoTitle}${separator}${siteTitle}`);
	await expect(description).toHaveAttribute("content", seoDescription);
});

test.describe("accessibility and reflow", () => {
	let content: DraftFixture;
	let report: DraftFixture;
	/** A report whose Document is not published: the card's unavailable notice. */
	let unavailable: DraftFixture;

	test.beforeAll(async () => {
		const topic = await createTerm("topic", "โรคติดต่อ");
		const type = await createTerm("report_type", "รายงานสถานการณ์โรค");
		content = await createContent("a11y", {
			data: {
				summary: `${SYNTHETIC_FIXTURE_MARK} สรุปความรู้สำหรับตรวจการเข้าถึง`,
				body: [portableTextBlock(`${SYNTHETIC_FIXTURE_MARK} เนื้อหาความรู้`)],
				source_text: `${SYNTHETIC_FIXTURE_MARK} แหล่งที่มา`,
				featured_image: {
					id: await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพประกอบความรู้`),
				},
				reviewed_at: "2026-09-01T03:00:00.000Z",
			},
			taxonomies: { topic: [topic.slug] },
		});
		report = await createReport("a11y", {
			data: {
				summary: `${SYNTHETIC_FIXTURE_MARK} สรุปรายงานสำหรับตรวจการเข้าถึง`,
				report_at: "2030-01-01T03:00:00.000Z",
				reporting_period: "ปีงบประมาณ 2569",
				fiscal_year: 2569,
				owner_source: `${SYNTHETIC_FIXTURE_MARK} กลุ่มงาน`,
			},
			taxonomies: { report_type: [type.slug], topic: [topic.slug] },
		});
		unavailable = await createReport("a11y-unavailable", {
			document: await createSyntheticDocument(admin, "a11y-unpublished"),
			data: { report_at: "2030-01-01T03:00:00.000Z" },
			taxonomies: { report_type: [type.slug] },
		});
		await publishContent(content);
		await publishReport(report);
		await publishReport(unavailable);
	});

	const paths = () => [
		"/health",
		"/health/content",
		`/health/content/${content.slug}`,
		"/health/reports",
		`/health/reports/${report.slug}`,
		`/health/reports/${unavailable.slug}`,
	];

	testAccessibilityAndReflow("the Health Information pages", paths);
});
