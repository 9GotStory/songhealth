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
// /health, /health/reports and a report's page open on the light hero too (Feature 021 #708; spec
// #692 "Health hub", "Health Reports list", "Health Report page"): /health with its two
// destinations as Service cards, each on a tint of its own with its area's drawing; /health/reports
// with its reports as directory rows in one white panel, each one link over the whole row; and a
// report's page with its report Document in the hero's card and the first three other reports at
// its foot. A report whose Document is unpublished or whose file cannot be served shows the
// report's unavailable notice in the card instead.
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness (third-party request guard, axe with the WCAG 2.2 AA tag set, desktop and 320 px
// widths). Fixtures are synthetic Health Content, Health Reports, Documents, topic and report-type
// terms and media made through the native API, and removed afterwards. The runtime may hold other
// entries (the demo dataset, the Product Owner's own), so assertions look only at this suite's
// uniquely titled fixtures, or at a list narrowed to this suite's own Health Topic. Health Reports
// that must lead the list are dated from 2030 on, after any real report: the paging test's in 2031,
// and in 2032 the ones a test returns to draft at its end (LeadingEntries). A synthetic News item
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
	boxOf,
	chipsOf,
	chipsWith,
	dateTileRowAnswers,
	DESKTOP_VIEWPORT,
	directoryRow,
	directoryRowAsSpecified,
	directoryRowLies,
	directoryRowsOf,
	drawingRounds,
	drawingsShown,
	emptyLook,
	emptyLookAsSpecified,
	emptyStateAsSpecified,
	emptyStateShown,
	emptyViewAsSpecified,
	emptyViewShown,
	entersAfter,
	expect,
	expectBreadcrumb,
	expectFilteredEmpty,
	expectFocusRingWhole,
	expectImageLoaded,
	expectLiftsAlike,
	expectNoAxeViolations,
	expectPictureWhole,
	expectPreviewRenders,
	expectRisesUnderPointer,
	expectSiteNotFound,
	expectTextsWhole,
	expectVisibleFocusOnEveryStop,
	fileCardAnswers,
	fileCardAsSpecified,
	fileCardLies,
	fluid,
	gutterAt,
	heldBack,
	HERO_WIDTHS,
	heroFormAsSpecified,
	heroFormOf,
	heroLabelAsSpecified,
	heroPills,
	holdsNoLines,
	HOME_CRUMB,
	isoDay,
	itemHeroAt,
	itemPageKeyboard,
	itemPageMotion,
	itemPageMotionAsSpecified,
	itemsPerRow,
	keepsEdge,
	LeadingEntries,
	lightsOf,
	linesOf,
	LIST_END,
	listedItem,
	listedTitles,
	LONGEST_TITLE,
	LONGEST_TOPIC,
	menuEntry,
	MOBILE_VIEWPORT,
	ownTitles,
	pageDrawn,
	panelAsSpecified,
	panelOf,
	PHONE_VIEWPORT,
	pressedView,
	pressLowerCorner,
	pressOpens,
	readFocusBelowWindow,
	roomUnderHero,
	roundsOf,
	rowsAtFootAsSpecified,
	rowsAtFootLie,
	rowsMotion,
	SECTION_CRUMBS,
	settled,
	SHOWN_BY_FOCUS_ALONE,
	shownAddress,
	shownBox,
	shownLines,
	shownOpacity,
	shownWhole,
	siteTitleParts,
	smallTargets,
	stopsMissed,
	test,
	testAccessibilityAndReflow,
	textStyle,
	thaiDate,
	tileOverWords,
	tokenColor,
	tokenShadow,
	unsizedPicture,
	waveAndNext,
	whileNonePublished,
	wholeRowOpens,
	withLargeText,
} from "./public.helpers";

/** The fixed number of Health Content items a list page shows. */
const CONTENT_PAGE_SIZE = 12;
/** The fixed number of Health Reports a list page shows. */
const REPORTS_PAGE_SIZE = 20;

/** The lead of /health/content, under its heading. */
const CONTENT_LEAD = "ความรู้ด้านสุขภาพสำหรับประชาชนในอำเภอสอง เลือกประเด็นสุขภาพที่สนใจได้";

/** /health, the Health Information hub, and /health/reports, as their heroes show them. */
const HUB = {
	path: "/health",
	title: "ข้อมูลสุขภาพ",
	lead: "ความรู้สุขภาพสำหรับประชาชน และรายงานสุขภาพของสำนักงานสาธารณสุขอำเภอสองและเครือข่าย",
	drawings: ["heart", "leaf"],
};
const REPORTS = {
	path: "/health/reports",
	title: "รายงานสุขภาพ",
	lead: "รายงานด้านสุขภาพของสำนักงานสาธารณสุขอำเภอสองและเครือข่าย พร้อมเอกสารรายงานฉบับเต็ม",
	drawings: ["document", "folder"],
};

/**
 * /health's two cards, in order, each the link to its area with its area's drawing, a tint of its
 * own and its list's lead as its summary.
 */
const HEALTH_CARDS = [
	{
		title: "ความรู้สุขภาพ",
		href: "/health/content",
		summary: CONTENT_LEAD,
		drawing: "book",
		tint: "procurement-border",
	},
	{
		title: REPORTS.title,
		href: REPORTS.path,
		summary: REPORTS.lead,
		drawing: "chart",
		tint: "sage",
	},
];

/** The Lucide icon in the tile of a Health Report's row. */
const REPORT_ICON = "file-chart-column";
/** The heading over the other Health Reports at the foot of a report's page, and its link. */
const OTHER_REPORTS = "รายงานสุขภาพอื่น";
const ALL_REPORTS = "รายงานสุขภาพทั้งหมด";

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

/** The parts of /health or of /health/reports, as the page shows them now. */
function areaParts(page: Page, { lead }: { lead: string }) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	return {
		main,
		hero,
		breadcrumb: page.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		title: main.getByRole("heading", { level: 1 }),
		lead: hero.getByText(lead, { exact: true }),
		/** The list of the hub's cards, or of the reports' rows. */
		list: main.getByRole("list").filter({ has: page.getByRole("article") }),
		items: main.getByRole("article"),
		pager: page.getByRole("navigation", { name: "การแบ่งหน้า" }),
		message: main.getByTestId("empty-panel"),
	};
}

/** How the hero of /health or of /health/reports lies as the page is laid out now. */
async function areaHero(page: Page, area: { lead: string }) {
	const { hero, breadcrumb, title, lead } = areaParts(page, area);
	return heroFormOf(page, {
		hero,
		words: [breadcrumb, title, lead],
		title,
		card: hero.locator("section"),
	});
}

/** The same as DESIGN.md §7.9 has it. */
const areaHeroAt = (width: number, { drawings }: { drawings: readonly string[] }) =>
	heroFormAsSpecified(width, { words: 3, card: false, drawings });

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
		expect({
			form: await contentListForm(page),
			counts: [await topics.count(), await cards.count(), await pager.count()],
			...(await emptyStateShown(message, hero)),
		}).toEqual({
			form: centredForm(3, 1440),
			counts: [0, 0, 0],
			...(await emptyStateAsSpecified(page, "ยังไม่มีความรู้สุขภาพ", "book")),
		});
	});
});

// Next, while the runtime holds only this suite's Health Reports and the demo dataset's: the list
// with none, and the foot of a page with no other, one and two others.
test("with no published Health Report, /health/reports opens on its centred hero over the empty state's card with the chart and ยังไม่มีรายงานสุขภาพ, with no way back, no row and no pager; a report alone ends its page with its hero and 56 px, and with one or two others รายงานสุขภาพอื่น has as many rows", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const [own, second, third] = [
		await createReport("alone"),
		await createReport("one-other"),
		await createReport("two-others"),
	];
	await whileNonePublished(admin, "health_reports", async () => {
		const { hero, items, pager, message } = areaParts(page, REPORTS);
		const response = await page.goto(REPORTS.path);
		const seen: Record<string, unknown> = {
			status: response?.status(),
			form: await areaHero(page, REPORTS),
			counts: [await items.count(), await pager.count()],
			...(await emptyStateShown(message, hero)),
		};
		const tint = await tokenColor(page, "bg-page");
		const expected: typeof seen = {
			status: 200,
			form: areaHeroAt(1440, REPORTS),
			counts: [0, 0],
			...(await emptyStateAsSpecified(page, "ยังไม่มีรายงานสุขภาพ", "chart")),
		};
		// A window this low leaves no room under the hero by itself.
		await page.setViewportSize({ width: 1440, height: 300 });
		await publishLeading(own);
		await page.goto(pathOf(own));
		const { main, foot, others } = pageParts(page);
		seen.alone = {
			sections: await main.getByRole("heading", { level: 2 }).allInnerTexts(),
			list: await main.locator(`a[href="${REPORTS.path}"]`).count(),
			wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
			room: (await hero.count()) === 1 && (await roomUnderHero(page)),
		};
		expected.alone = {
			sections: ["เอกสารรายงาน"],
			// The breadcrumb's.
			list: 1,
			wave: { wave: tint, whole: true, next: tint },
			room: 56,
		};
		for (const [other, rows] of [
			[second, [second.title]],
			[third, [third.title, second.title]],
		] as const) {
			await publishLeading(other);
			await page.goto(pathOf(own));
			seen[other.title] = [await foot.count(), await others.getByRole("heading").allInnerTexts()];
			expected[other.title] = [1, rows];
		}
		expect(seen).toEqual(expected);
	});
});

test("on the demo dataset /health/reports names each report's type, its report date when it has one, its fiscal year, its summary and its period, and the page of its dengue report shows its label, its facts, its Document's card and at its foot the first three others of the list", async ({
	page,
}) => {
	const dengue = `${REPORTS.path}/demo-report-dengue-q4`;
	await page.goto(REPORTS.path);
	const listed = await directoryRowsOf(areaParts(page, REPORTS).items, REPORT_ICON);
	const demo = (slug: string) => listed.find((row) => row.page === `${REPORTS.path}/${slug}`);
	const [situation, performance] = [
		demo("demo-report-dengue-q4"),
		demo("demo-report-performance-2569"),
	];
	const { label, facts, card, download, others } = pageParts(page, "รายงานสถานการณ์โรค");
	const seen: Record<string, unknown> = {
		dated: situation?.lines[0]?.replace(/ \d+ \S+ \d+ /, " <date> "),
		datedUnder: situation?.lines.slice(2),
		undated: performance?.lines[0],
		undatedUnder: performance?.lines.slice(2),
	};
	await page.goto(dengue);
	seen.page = {
		label: await label.count(),
		terms: await facts.getByRole("term").allInnerTexts(),
		card: await card.getByRole("heading").allInnerTexts(),
		download: await download.count(),
		others: (await directoryRowsOf(others, REPORT_ICON)).map((row) => row.lines),
	};
	expect(seen).toEqual({
		dated: "รายงานสถานการณ์โรค · <date> · ปีงบประมาณ 2569",
		datedUnder: [
			"จำนวนผู้ป่วย อัตราป่วย และการดำเนินงานควบคุมโรคไข้เลือดออกรายตำบล",
			"ช่วงเวลาของรายงาน: กรกฎาคม – กันยายน 2569",
		],
		undated: "รายงานผลการดำเนินงาน · ปีงบประมาณ 2569",
		undatedUnder: [
			"สรุปผลการดำเนินงานตามตัวชี้วัดสำคัญของเครือข่ายบริการสุขภาพอำเภอสอง",
			"ช่วงเวลาของรายงาน: ตุลาคม 2568 – กันยายน 2569",
		],
		page: {
			label: 1,
			terms: ["วันที่รายงาน", "ช่วงเวลาของรายงาน", "ปีงบประมาณ", "เจ้าของ/แหล่งที่มา"],
			card: ["เอกสารรายงาน"],
			download: 1,
			others: listed
				.filter((row) => row.page !== dengue)
				.slice(0, 3)
				.map((row) => row.lines),
		},
	});
});

test("/health and /health/reports open on the centred hero: the breadcrumb, the H1, 52 px at most, and the lead one under another in the middle, with no label and no icon over the H1; from 1,024 px a heart and a leaf, and a document and a folder, at the top corners reach no word, and none show below; the hero's wave is the colour of the section under it", async ({
	page,
}) => {
	await publishLeading(await createReport("hero", { data: { report_at: in2032(1, 1) } }));
	await page.goto(HUB.path);
	const tint = await tokenColor(page, "bg-page");
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const area of [HUB, REPORTS]) {
		await page.goto(area.path);
		const { hero, breadcrumb, title } = areaParts(page, area);
		const shown = (await hero.count()) === 1;
		seen[area.path] = {
			title: await page.getByRole("heading", { level: 1 }).allInnerTexts(),
			// No label over the H1: the hero's words are the breadcrumb, the H1 and the lead.
			words: shown && (await hero.innerText()).split(/\n+/),
			icons:
				(await hero.locator("svg.lucide").count()) -
				(await breadcrumb.locator("svg.lucide").count()),
			wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
		};
		expected[area.path] = {
			title: [area.title],
			words: ["หน้าแรก", ...(area === HUB ? [] : [HUB.title]), area.title, area.title, area.lead],
			icons: 0,
			wave: { wave: tint, whole: true, next: tint },
		};
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			const where = `${area.path} at ${width} px`;
			seen[where] = {
				form: await areaHero(page, area),
				size: Math.round((await textStyle(title)).size * 10),
				small: await smallTargets(hero),
			};
			expected[where] = {
				form: areaHeroAt(width, area),
				size: Math.round(fluid(width, 30, 0.044, 52) * 10),
				small: [],
			};
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
	expect(seen).toEqual(expected);
});

test("/health shows its two destinations as Service cards on the page's tint, ความรู้สุขภาพ in blue with a book, then รายงานสุขภาพ in sage with a chart: each one link named by its H2 alone, over its list's whole lead at every width; one to a row below 640 px and two from 640 px, never three, all of a row as high, 12 px apart, 16 px from 768 px and 24 px from 1,100 px, with the same room over and under them", async ({
	page,
}) => {
	await page.goto(HUB.path);
	const { list, items: cards } = areaParts(page, HUB);
	const surfaces = cards.getByTestId("service-surface");
	const seen: Record<string, unknown> = {
		cards: await cards.evaluateAll((all) =>
			all.map((card) => [
				card.querySelector("h2")?.textContent.trim(),
				[...card.querySelectorAll("a")].map((link) => link.getAttribute("href")),
			]),
		),
		named: await Promise.all(
			HEALTH_CARDS.map(({ title }) =>
				cards.getByRole("link", { name: title, exact: true }).count(),
			),
		),
		drawings: await drawingsShown(list),
		tints: await surfaces.evaluateAll((all) =>
			all.map(
				(surface) => /135deg[^,]*, (.+?\)) 0%/.exec(getComputedStyle(surface).backgroundImage)?.[1],
			),
		),
		names: await cards
			.getByRole("heading")
			.evaluateAll((all) => all.map((name) => getComputedStyle(name).fontSize)),
	};
	const expected: typeof seen = {
		cards: HEALTH_CARDS.map(({ title, href }) => [title, [href]]),
		named: [1, 1],
		drawings: { names: HEALTH_CARDS.map(({ drawing }) => drawing), hidden: true },
		tints: await Promise.all(HEALTH_CARDS.map(({ tint }) => tokenColor(page, tint))),
		names: ["22px", "22px"],
	};
	const tint = await tokenColor(page, "bg-page");
	for (const width of [320, 375, 639, 640, 767, 768, 1023, 1024, 1099, 1100, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const [first, second] = [(await shownBox(cards.nth(0)))!, (await shownBox(cards.nth(1)))!];
		const wide = width >= 640;
		seen[width] = {
			lines: [await linesOf(cards.nth(0)), await linesOf(cards.nth(1))],
			rows: await itemsPerRow(cards),
			apart: Math.round(
				wide ? second.x - first.x - first.width : second.y - first.y - first.height,
			),
			alike: !wide || Math.abs(first.height - second.height) < 1,
			section: await list.evaluate((list) => {
				const band = list.closest("section");
				if (!band) return "no section";
				const [outer, inner] = [band.getBoundingClientRect(), list.getBoundingClientRect()];
				return [
					getComputedStyle(band).backgroundColor,
					Math.round(inner.top - outer.top),
					Math.round(outer.bottom - inner.bottom),
				];
			}),
		};
		const room = Math.round(fluid(width, 28, 0.04, 56));
		expected[width] = {
			lines: HEALTH_CARDS.map(({ title, summary }) => [title, summary]),
			rows: wide ? [2] : [1, 1],
			apart: width >= 1100 ? 24 : width >= 768 ? 16 : 12,
			alike: true,
			section: [tint, room, room],
		};
	}
	expect(seen).toEqual(expected);
});

test("each card of /health opens its area from its drawing, its summary, its lower corner and by Enter; under the pointer and on the keyboard's focus it takes the lifted shadow, with motion allowed it rises 4 px, and a press on the strip it left opens its area", async ({
	page,
}) => {
	test.setTimeout(60_000);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await page.goto(HUB.path);
	const lifted = await tokenShadow(page, "lift");
	for (const [index, { title, href, summary }] of HEALTH_CARDS.entries()) {
		const card = areaParts(page, HUB).items.nth(index);
		const link = card.getByRole("link");
		const surface = card.getByTestId("service-surface");
		const opened: string[] = [];
		await page.emulateMedia({ reducedMotion: "reduce" });
		for (const part of [
			card.locator('[data-testid^="drawing-"]'),
			card.getByText(summary, { exact: true }),
		]) {
			await page.goto(HUB.path);
			const box = await shownBox(part);
			const middle = box && { x: box.x + box.width / 2, y: box.y + box.height / 2 };
			opened.push(
				middle ? await pressOpens(page, card, middle, "a part of the card", HUB.path) : "none",
			);
		}
		for (const press of [() => pressLowerCorner(page, card, title), () => link.press("Enter")]) {
			await page.goto(HUB.path);
			await press();
			await page.waitForURL(`**${href}`, { timeout: 2_000 }).catch(() => undefined);
			opened.push(shownAddress(page));
		}
		await page.goto(HUB.path);
		const shadow = () => surface.evaluate((element) => getComputedStyle(element).boxShadow);
		await page.mouse.move(0, 0);
		const atRest = await shadow();
		await link.hover();
		const pointed = await shadow();
		await page.mouse.move(0, 0);
		await page.keyboard.press("Tab");
		await expectFocusRingWhole(link, title);
		seen[title] = { opened: [...new Set(opened)], shadows: [atRest, pointed, await shadow()] };
		expected[title] = { opened: [href], shadows: ["none", lifted, lifted] };
	}
	expect(seen).toEqual(expected);
	for (const [index, { href }] of HEALTH_CARDS.entries()) {
		await page.goto(HUB.path);
		const card = areaParts(page, HUB).items.nth(index);
		await expectRisesUnderPointer(page, card, card.getByTestId("service-surface"), 4);
		await expect(page).toHaveURL(href);
	}
});

test("/health moves only when motion is allowed: its hero shows at once, each drawing there plays one round, and a card below the window waits and shows as it comes in or takes the keyboard's focus; with reduced motion preferred, and on paper, nothing moves; under forced colours a card keeps an edge and draws no tint, and the hero draws no light", async ({
	page,
}) => {
	const { hero, title, lead, items } = areaParts(page, HUB);
	const motion = await itemPageMotion(page, HUB.path, {
		hero,
		parts: [title, lead],
		last: items.last(),
	});
	await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
	await page.goto(HUB.path);
	const surfaces = items.getByTestId("service-surface");
	const edges = [await keepsEdge(surfaces.first()), await keepsEdge(surfaces.last())];
	const tints = await surfaces.evaluateAll((all) =>
		all.map((one) => getComputedStyle(one).backgroundImage),
	);
	expect({ ...motion, edges, tints, lights: await lightsOf(hero) }).toEqual({
		...itemPageMotionAsSpecified(HUB.drawings, 2),
		edges: [true, true],
		tints: ["none", "none"],
		lights: [],
	});
});

test("on /health the keyboard goes from the breadcrumb to the two cards, each ring whole and through no text, and every target is 44 px high and wide at least at 320, 375, 1,023 and 1,440 px", async ({
	page,
}) => {
	await page.goto(HUB.path);
	const { main, breadcrumb, list } = areaParts(page, HUB);
	expect(
		await itemPageKeyboard(page, { main, breadcrumb, parts: [breadcrumb, list], stops: 2 }),
	).toEqual({
		order: HEALTH_CARDS.map(({ href }) => href),
		small: [[], [], [], []],
		crossed: [],
	});
});

test.describe("the hub and the Health Reports without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("/health shows its lead and its two cards whole, /health/reports its rows, and a report's page its words, its card and its foot, and a card, a row, an empty state's way back, the Document and the foot's link and row each open their page", async ({
		page,
	}) => {
		test.setTimeout(60_000);
		const { path, own, others } = await publishWhole("no-js");
		const seen: Record<string, unknown> = {};
		const { lead, list, items, message } = areaParts(page, HUB);
		await page.goto(HUB.path);
		seen.hub = [
			await shownWhole(lead),
			await shownWhole(items.first()),
			await shownWhole(items.last()),
		];
		await page.goto(REPORTS.path);
		seen.list = [
			await shownWhole(areaParts(page, REPORTS).lead),
			await shownWhole(listedItem(page, own.title)),
		];
		const { summary, facts, card, documentLink, foot, others: rows } = pageParts(page);
		await page.goto(path);
		const parts: boolean[] = [];
		for (const part of [summary, facts, card, foot]) {
			if ((await part.count()) === 1) await part.scrollIntoViewIfNeeded();
			parts.push((await part.count()) === 1 && (await shownWhole(part)));
		}
		seen.page = parts;
		const opened: string[] = [];
		for (const [from, link] of [
			[HUB.path, items.last().getByRole("link")],
			[REPORTS.path, list.getByRole("link", { name: own.title, exact: true })],
			[`${REPORTS.path}?page=10000`, message.getByRole("link")],
			[path, documentLink],
			[path, foot.getByRole("link", { name: ALL_REPORTS, exact: true })],
			[path, rows.last().getByRole("link")],
		] as const) {
			await page.goto(from);
			if ((await link.count()) === 1) await link.click();
			opened.push(shownAddress(page));
		}
		expect({ ...seen, opened }).toEqual({
			hub: [true, true, true],
			list: [true, true],
			page: [true, true, true, true],
			opened: [
				REPORTS.path,
				path,
				REPORTS.path,
				`/documents/${reportDocument.slug}`,
				REPORTS.path,
				pathOf(others[2]),
			],
		});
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
	const missed = await stopsMissed(page, stops);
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
		const press = (row: Locator, name: string) => pressedView(row, name, items);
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
				// What keeps 4.5:1 on the hero (DESIGN.md §3.2; #700 comment 8157518684).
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

test("on the Health Content list and an item's page every text is whole from 320 to 1,440 px with the longest title and topic, a long summary and a long web address, as it is, with SC 1.4.12's spacing and at a text size of 200%; a date stays on one line, the page never scrolls sideways, no title is held to a number of lines and no drawing reaches a word", async ({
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
	await expectTextsWhole({ page, playwright, baseURL }, paths);
});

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

test("/health/reports lists only published Health Reports by report date, an undated one placed by its publication, whose date its row does not show", async ({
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
	await publishReport(undatedMay, "2026-05-20T03:00:00.000Z");
	await publishReport(july);
	await publishReport(undatedAugust, "2026-08-10T03:00:00.000Z");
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

	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [report, dates] of [
		[september, [thaiDate("2026-09-02T03:00:00.000Z")]],
		[undatedAugust, []],
		[july, [thaiDate("2026-07-15T03:00:00.000Z")]],
		[undatedMay, []],
	] as const) {
		const row = listedItem(page, report.title);
		seen[report.title] = {
			link: await row.getByRole("link", { name: report.title }).getAttribute("href"),
			dates: await row.locator("time").allInnerTexts(),
		};
		expected[report.title] = { link: `/health/reports/${report.slug}`, dates };
	}
	expect(seen).toEqual(expected);
});

/** The `day`th of `month` 2032, after any real Health Report and the paging test's, so it leads. */
const in2032 = (month: number, day: number) => isoDay(2032, month, day);

/** The Health Reports a test published to lead the list, returned to draft after it. */
const leading = new LeadingEntries();

/** Publish `report` now, until the test ends (`LeadingEntries`). */
async function publishLeading(report: DraftFixture): Promise<void> {
	await publishReport(report);
	leading.hold("health_reports", report);
}

test.afterEach(() => leading.release(admin));

const pathOf = ({ slug }: { slug: string }) => `${REPORTS.path}/${slug}`;

/** A Health Report's summary in two lines, as staff typed them. */
const REPORT_SUMMARY = `${SYNTHETIC_FIXTURE_MARK} สรุปสถานการณ์โรคไข้เลือดออก\nรายตำบลประจำไตรมาส`;
const REPORT_PERIOD = "กรกฎาคม – กันยายน 2569";

/** Rows that lead the list, latest first, each with what its name says it has or lacks. */
async function publishRows(label: string) {
	const types = [
		await createTerm("report_type", "ก รายงานสถานการณ์โรค"),
		await createTerm("report_type", "ข รายงานผลการดำเนินงาน"),
	];
	const both = { report_type: types.map(({ slug }) => slug) };
	// On two lines, as staff typed it.
	const reporting_period = "กรกฎาคม\nกันยายน 2569";
	const [YEAR, period] = [`ปีงบประมาณ 2569`, `ช่วงเวลาของรายงาน: ${reporting_period}`];
	const summary = { summary: REPORT_SUMMARY };
	const rest = { ...summary, reporting_period };
	const cases = {
		full: {
			fields: { data: { ...rest, fiscal_year: 2569 }, taxonomies: both },
			// Two types: a row names the first alone.
			over: [`${types[0].label} · 5 มิ.ย. 2575 · ${YEAR}`],
			under: [REPORT_SUMMARY, period],
		},
		untyped: {
			fields: { data: { ...rest, fiscal_year: 2569 } },
			over: [`4 มิ.ย. 2575 · ${YEAR}`],
			under: [REPORT_SUMMARY, period],
		},
		yearless: {
			fields: { data: { reporting_period }, taxonomies: both },
			over: [`${types[0].label} · 3 มิ.ย. 2575`],
			under: [period],
		},
		summed: {
			fields: { data: summary },
			over: ["2 มิ.ย. 2575"],
			under: [REPORT_SUMMARY],
		},
		dated: { fields: {}, over: ["1 มิ.ย. 2575"], under: [] },
	};
	const rows: Array<{ report: DraftFixture; over: string[]; under: string[] }> = [];
	for (const [index, [name, { fields, over, under }]] of Object.entries(cases).entries()) {
		const report = await createReport(`${label}-${name}`, {
			...fields,
			data: { ...("data" in fields && fields.data), report_at: in2032(6, 5 - index) },
		});
		await publishLeading(report);
		rows.push({ report, over, under });
	}
	return rows;
}

test("/health/reports lists each report as a directory row: the report's tile, one line of its first Report Type, its report date and its fiscal year, its title as an H2, its summary with its line breaks and its period, each only when it is set; an undated report has no date, and without any fact no line over its title", async ({
	page,
}) => {
	const rows = await publishRows("listed");
	const bare = await createReport("listed-bare");
	const undated = await createReport("listed-undated", { data: { fiscal_year: 2569 } });
	// Published last of the undated, so the two lead them and page 1 holds both.
	await publishLeading(bare);
	await publishLeading(undated);
	const { items } = areaParts(page, REPORTS);
	await page.goto(REPORTS.path);
	const seen = {
		dated: (await directoryRowsOf(items, REPORT_ICON)).slice(0, rows.length),
		undated: await directoryRowsOf(listedItem(page, undated.title), REPORT_ICON),
		bare: await directoryRowsOf(listedItem(page, bare.title), REPORT_ICON),
		date: await listedItem(page, rows[0].report.title)
			.locator("time")
			.evaluateAll((all) => all.map((time) => time.getAttribute("datetime"))),
	};
	expect(seen).toEqual({
		dated: rows.map(({ report, over, under }) =>
			directoryRow(REPORTS.path, report, { over, under }),
		),
		undated: [directoryRow(REPORTS.path, undated, { over: ["ปีงบประมาณ 2569"] })],
		bare: [directoryRow(REPORTS.path, bare)],
		date: [expect.stringMatching(/^2032-06-05/)],
	});
});

/** The facts of a row's line that break though the line has room for them, and a broken date. */
const factsBreak = (row: Locator) =>
	row.evaluate((row) => {
		const line = row.querySelector("h2")?.previousElementSibling;
		if (!line) return ["no facts line"];
		return [...line.children]
			.filter((fact) => {
				const alone = fact.cloneNode(true) as HTMLElement;
				alone.style.cssText =
					"position:absolute;white-space:nowrap;visibility:hidden;max-width:none";
				line.append(alone);
				const width = alone.getBoundingClientRect().width;
				alone.remove();
				const words = document.createRange();
				words.selectNodeContents(fact);
				const tops = new Set([...words.getClientRects()].map(({ top }) => Math.round(top)));
				return tops.size > 1 && (width <= line.clientWidth || fact.querySelector("time") !== null);
			})
			.map((fact) => fact.textContent);
	});

test("a report's row lies the same whatever it lacks: a 52 px tile, radius 16, on surface-soft with the 24 px file-chart-column in brand-dark, 16 px from the words and in their middle; the facts at 14 px over the title at 18 px, whole, the summary at 15 px and the period at 14 px under it; a fact goes to the next line whole, and only one wider than the line breaks; the rows in one white panel, radius 24 with the soft shadow, a line between two; at 320 px and a text size of 200% the tile stands over the words", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(90_000);
	const [full, , yearless, summed, dated] = await publishRows("lies");
	const { list, items } = areaParts(page, REPORTS);
	await page.goto(REPORTS.path);
	const rowAt = await directoryRowAsSpecified(page);
	const seen: Record<string, unknown> = {
		panel: (await list.count()) === 1 && (await panelOf(list)),
	};
	const expected: typeof seen = { panel: await panelAsSpecified(page, await items.count()) };
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		for (const [name, { report }, under] of [
			["every line", full, ["text", "quiet"]],
			["no summary", yearless, ["quiet"]],
			["no period", summed, ["text"]],
			["a date and a title", dated, []],
		] as const) {
			const row = listedItem(page, report.title);
			seen[`${name} at ${width} px`] = [
				await directoryRowLies(row, REPORT_ICON),
				await holdsNoLines(row.getByRole("heading")),
			];
			expected[`${name} at ${width} px`] = [rowAt(width, { under: [...under] }), true];
		}
		seen[`the facts at ${width} px`] = await factsBreak(listedItem(page, full.report.title));
		expected[`the facts at ${width} px`] = [];
	}
	await withLargeText({ playwright, baseURL }, async (large) => {
		await large.goto(REPORTS.path);
		for (const width of [320, 1440]) {
			await large.setViewportSize({ width, height: 900 });
			const row = listedItem(large, full.report.title);
			seen[`over the words at ${width} px and 200%`] = await tileOverWords(row, REPORT_ICON);
			expected[`over the words at ${width} px and 200%`] = width === 320;
		}
	});
	expect(seen).toEqual(expected);
});

test("a report's row answers the pointer and the keyboard's focus as a whole, bg-page with its title underlined, stays in its place, and opens its page from its tile, each of its lines and its lower corner, and by Enter", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const [{ report }] = await publishRows("answers");
	const { items } = areaParts(page, REPORTS);
	const row = items.filter({ hasText: report.title });
	const { path } = REPORTS;
	const { seen, expected } = await dateTileRowAnswers(page, () => page.goto(path), [
		{ name: "a report", row },
	]);
	seen.opens = await wholeRowOpens(page, { path, list: path, row, icon: REPORT_ICON });
	expected.opens = { covers: true, opened: [pathOf(report)] };
	expect(seen).toEqual(expected);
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

test.describe("a full page of Health Reports", () => {
	const empty = `${REPORTS.path}?page=10000`;

	test.beforeAll(async () => {
		for (let index = 0; index <= REPORTS_PAGE_SIZE; index += 1) {
			await publishReport(await createReport(`full-${index}`), LIST_END);
		}
	});

	test("a page past the last keeps the centred hero and shows ไม่พบรายงานสุขภาพในหน้านี้ in the empty state's card with the chart, its way back to the first page, 44 px high, and no pager", async ({
		page,
	}) => {
		const response = await page.goto(empty);
		const { main, message, items: rows, pager } = areaParts(page, REPORTS);
		const words = "ไม่พบรายงานสุขภาพในหน้านี้";
		const label = "กลับไปหน้าแรกของรายการ";
		expect({
			status: response?.status(),
			...(await emptyViewShown(page, { message, rows, pager, words, label })),
			small: await smallTargets(main),
			form: await areaHero(page, REPORTS),
		}).toEqual({
			status: 200,
			...(await emptyViewAsSpecified(page, REPORTS.path, "chart")),
			small: [],
			form: areaHeroAt(1440, REPORTS),
		});
	});

	test("the pager's number stands between its links from 640 px and on a row of its own over them below", async ({
		page,
	}) => {
		await page.goto(REPORTS.path);
		const { pager } = areaParts(page, REPORTS);
		const next = pager.getByRole("link", { name: "หน้าถัดไป" });
		const places: string[] = [];
		for (const width of [1440, 640, 639, 320]) {
			await page.setViewportSize({ width, height: 900 });
			const number = await boxOf(pager.getByText("หน้า 1", { exact: true }), "the number");
			const link = await boxOf(next, "the next page's link");
			places.push(number.y + number.height <= link.y ? "over" : "beside");
		}
		expect(places).toEqual(["beside", "beside", "over", "over"]);
	});

	test("the hero of /health/reports, its panel, its rows and its pager show at once with motion allowed, as an empty state does, and its drawings play one round; with reduced motion preferred, and on paper, nothing moves", async ({
		page,
	}) => {
		const { hero, title, lead, list, items, pager, message } = areaParts(page, REPORTS);
		const { seen, expected } = await rowsMotion(page, {
			paths: { first: REPORTS.path, empty },
			hero,
			parts: [title, lead, list, items.last(), pager],
			emptyParts: [title, lead, message],
			drawings: REPORTS.drawings,
		});
		expect(seen).toEqual(expected);
	});

	test("on /health/reports the keyboard goes from the breadcrumb to each row and the pager, each ring whole and through no text, and every target is 44 px high and wide at least; under forced colours the panel, a row's tile, the pager and the empty state's card keep an edge, and the hero draws no light", async ({
		page,
	}) => {
		test.setTimeout(120_000);
		await page.goto(REPORTS.path);
		const { main, hero, breadcrumb, list, items, pager, message } = areaParts(page, REPORTS);
		const rows = await items
			.getByRole("link")
			.evaluateAll((links) => links.map((link) => link.getAttribute("href")));
		const keyboard = await itemPageKeyboard(page, {
			main,
			breadcrumb,
			parts: [breadcrumb, items.first(), items.last(), pager],
			stops: REPORTS_PAGE_SIZE + 1,
		});
		await page.setViewportSize(DESKTOP_VIEWPORT);
		await page.emulateMedia({ forcedColors: "active" });
		await page.goto(REPORTS.path);
		const edges = [
			await keepsEdge(list),
			await keepsEdge(items.first().locator(`svg.lucide-${REPORT_ICON}`).locator("xpath=..")),
			await keepsEdge(pager.getByRole("link", { name: "หน้าถัดไป" })),
		];
		const lights = await lightsOf(hero);
		await page.goto(empty);
		edges.push(await keepsEdge(message));
		expect({ ...keyboard, edges, lights }).toEqual({
			order: [...rows, `${REPORTS.path}?page=2`],
			small: [[], [], [], []],
			crossed: [],
			edges: [true, true, true, true],
			lights: [],
		});
	});
});

/** The report date the page's fixtures carry, 23 Sep 2026 17:30 UTC, already 24 Sep in Bangkok. */
const REPORT_AT = "2026-09-23T17:30:00.000Z";
const REPORT_DAY = "24 ก.ย. 2569";
const REPORT_OWNER = `${SYNTHETIC_FIXTURE_MARK} กลุ่มงานควบคุมโรค`;
/** The drawings at the corners of the card of a report's page. */
const PAGE_DRAWINGS = ["chart", "document"];

/**
 * The parts of a Health Report's page, as the page shows them now; `types` is its label's words.
 */
function pageParts(page: Page, types = "") {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	const card = main.getByRole("region", { name: "เอกสารรายงาน", exact: true });
	const foot = main.getByRole("region", { name: OTHER_REPORTS, exact: true });
	return {
		main,
		hero,
		breadcrumb: page.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		label: hero.getByText(types || "no type", { exact: true }),
		title: main.getByRole("heading", { level: 1 }),
		summary: hero.getByText(REPORT_SUMMARY, { exact: true }),
		facts: hero.locator("dl"),
		card,
		documentLink: card.locator('a[href^="/documents/"]'),
		tile: card.getByTestId("file-kind"),
		download: card.getByRole("link", { name: /^ดาวน์โหลดเอกสาร/ }),
		foot,
		others: foot.getByRole("article"),
	};
}

test("a Health Report's page shows its type, title, summary and facts, its Document by its title, its kind and its size, for download at EmDash's media URL, and its breadcrumb", async ({
	page,
}) => {
	const type = await createTerm("report_type", "รายงานประจำปี");
	const report = await createReport("detail", {
		data: {
			summary: REPORT_SUMMARY,
			report_at: REPORT_AT,
			reporting_period: REPORT_PERIOD,
			fiscal_year: 2569,
			owner_source: REPORT_OWNER,
		},
		taxonomies: { report_type: [type.slug] },
	});
	await publishReport(report);

	const response = await page.goto(pathOf(report));
	expect(response?.status(), "GET the Health Report page").toBe(200);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(report.title);
	await expect(healthNavItem(page)).toHaveAttribute("aria-current", "true");
	await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.health, REPORTS_CRUMB], report.title);
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}${pathOf(report)}`,
	);
	const { main, summary, card, documentLink } = pageParts(page);
	const { file, title, slug } = reportDocument;
	expect({
		summary: (await summary.count()) === 1 && (await summary.innerText()),
		// No publication date, as the page has shown none.
		published: await main.getByText(/^เผยแพร่ /).count(),
		document: await documentLink.evaluateAll((links) =>
			links.map((link) => [link.textContent.trim(), link.getAttribute("href")]),
		),
		// The report's file downloads from the report page itself (Product Owner, 2026-10-30: #59
		// comment 6515961560).
		downloads: await card
			.getByRole("link", { name: /ดาวน์โหลด/ })
			.evaluateAll((links) =>
				links.map((link) => [
					link.textContent.replace(/\s+/g, " ").trim(),
					link.getAttribute("href"),
					link.getAttribute("download"),
				]),
			),
	}).toEqual({
		summary: REPORT_SUMMARY,
		published: 0,
		document: [[title, `/documents/${slug}`]],
		downloads: [
			[
				`ดาวน์โหลดเอกสาร ${title} (PDF, 2 KB)`,
				`/_emdash/api/media/file/${file.storageKey}`,
				file.filename,
			],
		],
	});
});

test("a Health Report's page opens on the light hero: the breadcrumb, a white label of its types, no link, 12 px over its title, the page's one H1, 44 px at most, the summary with the line breaks staff typed and the facts behind green rules, each only when it is set, a report without a report date showing none; its Document's card at their right from 1,024 px and under them below, a chart and a document at its corners that reach no word; axe finds no violation in any of these at 375 and 1,440 px", async ({
	page,
}) => {
	test.setTimeout(180_000);
	const [first, second] = [
		await createTerm("report_type", "ก รายปี"),
		await createTerm("report_type", "ข รายไตรมาส"),
	];
	const [YEAR, OWNER] = [
		["ปีงบประมาณ", "2569"],
		["เจ้าของ/แหล่งที่มา", REPORT_OWNER],
	];
	const cases: Array<{
		name: string;
		data: Record<string, unknown>;
		types: SyntheticTerm[];
		facts: string[][];
	}> = [
		{
			name: "every fact and a summary",
			data: {
				summary: REPORT_SUMMARY,
				report_at: REPORT_AT,
				reporting_period: REPORT_PERIOD,
				fiscal_year: 2569,
				owner_source: REPORT_OWNER,
			},
			types: [first],
			facts: [["วันที่รายงาน", REPORT_DAY], ["ช่วงเวลาของรายงาน", REPORT_PERIOD], YEAR, OWNER],
		},
		{
			name: "of two types, without a report date or a summary",
			data: { fiscal_year: 2569 },
			types: [first, second],
			facts: [YEAR],
		},
		{
			name: "without a type",
			data: { summary: REPORT_SUMMARY, owner_source: REPORT_OWNER },
			types: [],
			facts: [OWNER],
		},
		{ name: "its title and its Document alone", data: {}, types: [], facts: [] },
	];
	await page.goto(REPORTS.path);
	const tint = await tokenColor(page, "bg-page");
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [index, { name, data, types, facts }] of cases.entries()) {
		const report = await createReport(`hero-${index}`, {
			data,
			taxonomies: { report_type: types.map(({ slug }) => slug) },
		});
		await publishReport(report);
		await page.goto(pathOf(report));
		const words = types.map(({ label }) => label).join(", ");
		const parts = pageParts(page, words);
		const { hero, label, summary, card } = parts;
		seen[name] = {
			headings: await page.getByRole("heading", { level: 1 }).allInnerTexts(),
			label: await heroPills(label),
			card: await card.count(),
			summary: "summary" in data && (await summary.innerText()).split("\n"),
			wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
		};
		expected[name] = {
			headings: [report.title],
			label: await heroLabelAsSpecified(page, words, types.length > 1 ? 2 : 1),
			card: 1,
			summary: "summary" in data && REPORT_SUMMARY.split("\n"),
			wave: { wave: tint, whole: true, next: tint },
		};
		for (const width of HERO_WIDTHS) {
			const where = `${name} at ${width} px`;
			const read = await itemHeroAt(page, width, {
				parts,
				under: "summary" in data ? [["summary", summary, () => 8]] : [],
				labelled: words !== "",
				says: facts,
				withCard: true,
				drawings: PAGE_DRAWINGS,
			});
			seen[where] = read.seen;
			expected[where] = read.expected;
			if (width === 375 || width === 1440) await expectNoAxeViolations(page, where);
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
	expect(seen).toEqual(expected);
});

test("the card of a Health Report's page: white, radius 28, the lift shadow; the H2 เอกสารรายงาน at 22 px, 14 px under it the Document's title, whole, an underlined link 44 px high to its page, 12 px under that the file's tile beside PDF · 2 KB, and 16 px under them one button ดาวน์โหลดเอกสาร across the card at every width, 48 px high with the 20 px download icon, brand-primary under the pointer; the title's underline is 2 px there; the drawings at its corners take no press", async ({
	page,
}) => {
	const report = await createReport("card");
	await publishReport(report);
	await page.goto(pathOf(report));
	const { hero, card, documentLink, download } = pageParts(page);
	const cardAt = await fileCardAsSpecified(page, { linked: true });
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = [
			(await card.count()) === 1 && (await fileCardLies(card)),
			await shownLines(documentLink).then(({ clamped }) => clamped),
		];
		expected[width] = [cardAt(width), false];
	}
	await page.setViewportSize(DESKTOP_VIEWPORT);
	const line = () =>
		documentLink.evaluate((link) => getComputedStyle(link).textDecorationThickness);
	const rest = await line();
	await documentLink.hover();
	seen.underline = [rest, await line()];
	expected.underline = ["auto", "2px"];
	const answers = await fileCardAnswers(page, { hero, card, download });
	expect({ ...seen, ...answers.seen }).toEqual({ ...expected, ...answers.expected });
});

test("a Health Report whose Document is not published, or whose Document's file was deleted, answers 200 and keeps its card with เอกสารรายงาน over เอกสารรายงานไม่พร้อมให้บริการ and ติดต่อเรา, 44 px high, without the Document's title, a tile or a download", async ({
	page,
}) => {
	const hidden = await createSyntheticDocument(admin, "report-unpublished");
	const lost = await createSyntheticDocument(admin, "report-file-gone");
	await publishEntryAt(admin, "documents", lost.id);
	expect((await deleteMedia(admin, lost.file.mediaId)).ok, "deleting the file").toBe(true);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const document of [hidden, lost]) {
		const report = await createReport(`notice-${document.slug}`, {
			document,
			data: { fiscal_year: 2569 },
		});
		await publishReport(report);
		const response = await page.goto(pathOf(report));
		const { main, hero, breadcrumb, title, facts, card, tile } = pageParts(page);
		seen[document.title] = {
			status: response?.status(),
			words: (await card.count()) === 1 && (await card.innerText()).split(/\n+/),
			heading: await card.getByRole("heading", { level: 2 }).allInnerTexts(),
			links: await card
				.getByRole("link")
				.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
			tiles: await tile.count(),
			named: await main.getByText(document.title).count(),
			box: await card.locator("div", { hasText: "โปรดติดต่อสำนักงาน" }).evaluate((box) => {
				const style = getComputedStyle(box);
				return [style.backgroundColor, style.borderTopLeftRadius];
			}),
		};
		expected[document.title] = {
			status: 200,
			words: [
				"เอกสารรายงาน",
				"เอกสารรายงานไม่พร้อมให้บริการ",
				"หากต้องการเอกสารนี้ โปรดติดต่อสำนักงาน",
				"ติดต่อเรา",
			],
			heading: ["เอกสารรายงาน"],
			links: ["/contact"],
			tiles: 0,
			named: 0,
			box: [await tokenColor(page, "surface-soft"), "24px"],
		};
		for (const width of [320, 1023, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			seen[`${document.title} at ${width} px`] = {
				hero: await heroFormOf(page, { hero, words: [breadcrumb, title, facts], title, card }),
				small: await smallTargets(card),
			};
			expected[`${document.title} at ${width} px`] = {
				hero: heroFormAsSpecified(width, { words: 3, card: true, drawings: PAGE_DRAWINGS }),
				small: [],
			};
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
	expect(seen).toEqual(expected);
});

test("at the foot of a Health Report's page รายงานสุขภาพอื่น heads the first three others in the list's order, the page's own left out wherever it stands, as the list's rows titled with an H3 in a white panel on the tint, under รายงานสุขภาพทั้งหมด to the list", async ({
	page,
}) => {
	const type = await createTerm("report_type", "ก รายงานสถานการณ์โรค");
	const make = async (label: string, day: number) => {
		const report = await createReport(`foot-${label}`, {
			data: { report_at: in2032(9, day), summary: REPORT_SUMMARY },
			taxonomies: { report_type: [type.slug] },
		});
		await publishLeading(report);
		return { report, over: [`${type.label} · ${day} ก.ย. 2575`] };
	};
	// Published in another order than their report dates, which place them.
	const [third, first, fourth, second] = [
		await make("third", 3),
		await make("first", 5),
		await make("fourth", 2),
		await make("second", 4),
	];
	const older = await createReport("foot-older");
	await publishReport(older, LIST_END);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const { hero, foot, others } = pageParts(page);
	for (const [own, rows] of [
		[older, [first, second, third]],
		[first.report, [second, third, fourth]],
		[second.report, [first, third, fourth]],
		[fourth.report, [first, second, third]],
	] as const) {
		await page.goto(pathOf(own));
		seen[own.title] = {
			heading: await foot.getByRole("heading", { level: 2 }).allInnerTexts(),
			list: await foot
				.getByRole("link", { name: ALL_REPORTS, exact: true })
				.evaluateAll((links) =>
					links.map((link) => [
						link.getAttribute("href"),
						link.getBoundingClientRect().height,
						link.querySelector("svg.lucide-arrow-right")?.getAttribute("aria-hidden"),
					]),
				),
			rows: await directoryRowsOf(others, REPORT_ICON),
		};
		expected[own.title] = {
			heading: [OTHER_REPORTS],
			list: [[REPORTS.path, 44, "true"]],
			rows: rows.map(({ report, over }) =>
				directoryRow(REPORTS.path, report, { level: "h3", over, under: [REPORT_SUMMARY] }),
			),
		};
	}
	const tint = await tokenColor(page, "bg-page");
	const [rowAt, panel] = [await directoryRowAsSpecified(page), await panelAsSpecified(page, 3)];
	for (const width of [320, 639, 640, 1024, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = (await others.count()) === 3 && {
			panel: await panelOf(foot.getByRole("list")),
			row: await directoryRowLies(others.first(), REPORT_ICON),
			...(await rowsAtFootLie(foot)),
			wave: await waveAndNext(hero),
		};
		expected[width] = {
			panel,
			row: rowAt(width, { under: ["text"] }),
			...rowsAtFootAsSpecified(width, tint),
			wave: { wave: tint, whole: true, next: tint },
		};
	}
	expect(seen).toEqual(expected);
});

/** A Health Report with every part and three others that lead the list, all by `title` or short. */
async function publishWhole(label: string, title?: string) {
	const type = await createTerm("report_type", title ? LONGEST_TOPIC : "ก รายงานสถานการณ์โรค");
	const make = async (
		name: string,
		day: number,
		fields: DraftFields = {},
		document = reportDocument,
	) => {
		const report = await createSyntheticDraft(
			admin,
			"health_reports",
			title ?? "รายงานสุขภาพ",
			`${label}-${name}`,
			{
				...fields,
				references: { report_document: [document.id] },
				data: { report_at: in2032(11, day), ...fields.data },
			},
		);
		await publishLeading(report);
		return report;
	};
	const every: DraftFields = {
		data: {
			summary: title
				? `${REPORT_SUMMARY} ${title} https://example.invalid/health/reports/annual-health-report-of-the-district-2570.pdf`
				: REPORT_SUMMARY,
			reporting_period: title ?? REPORT_PERIOD,
			fiscal_year: 2569,
			owner_source: title ?? REPORT_OWNER,
		},
		taxonomies: { report_type: [type.slug] },
	};
	const others = [
		await make("first", 4, every),
		await make("second", 3, every),
		await make("third", 2, every),
	];
	const own = await make("own", 1, every);
	return { own, others, type, make, every, path: pathOf(own) };
}

test("nothing of a Health Report's hero or its card waits as its page opens and its drawings play one round, where the heading and the panel at its foot show as they come into the window or take the keyboard's focus; with reduced motion preferred, and on paper, nothing moves; under forced colours the label, the card, its tile and button, the foot's panel and a row's tile keep an edge", async ({
	page,
}) => {
	const { path, type } = await publishWhole("page-motion");
	const parts = pageParts(page, type.label);
	const { hero, label, title, summary, facts, card, tile, download, foot, others } = parts;
	const motion = await itemPageMotion(page, path, {
		hero,
		parts: [label, title, summary, facts, card],
		last: foot.getByRole("list"),
	});
	await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
	await page.goto(path);
	const edges: unknown[] = [];
	for (const part of [
		label,
		card,
		tile,
		download,
		foot.getByRole("list"),
		others.first().locator(`svg.lucide-${REPORT_ICON}`).locator("xpath=.."),
	]) {
		edges.push(await keepsEdge(part));
	}
	expect({ ...motion, edges, lights: await lightsOf(hero) }).toEqual({
		...itemPageMotionAsSpecified(PAGE_DRAWINGS, 5),
		edges: Array(6).fill(true),
		lights: [],
	});
});

test("on a Health Report's page the keyboard goes from the breadcrumb to the Document, the download, the list's link and each row at its foot, each ring whole and through no text, and every target is 44 px high and wide at least at 320, 375, 1,023 and 1,440 px", async ({
	page,
}) => {
	const { path, others } = await publishWhole("page-keyboard");
	await page.goto(path);
	const { main, breadcrumb, card, foot } = pageParts(page);
	expect(
		await itemPageKeyboard(page, { main, breadcrumb, parts: [breadcrumb, card, foot], stops: 6 }),
	).toEqual({
		order: [
			`/documents/${reportDocument.slug}`,
			`/_emdash/api/media/file/${reportDocument.file.storageKey}`,
			REPORTS.path,
			...others.map(pathOf),
		],
		small: [[], [], [], []],
		crossed: [],
	});
});

test("on /health, /health/reports and a Health Report's page every text is whole from 320 to 1,440 px with the longest title, type, period and source and a long web address, for its Document and at its foot too, with its Document and without, and with its title alone, as it is, with SC 1.4.12's spacing and at a text size of 200%; a date stays on one line, the page never scrolls sideways, no title is held to a number of lines and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(360_000);
	const file = await uploadSyntheticPdf(admin);
	const longest = await createSyntheticDraft(admin, "documents", LONGEST_TITLE, "report-whole", {
		data: { file: file.value },
	});
	await publishEntryAt(admin, "documents", longest.id);
	const { every, make } = await publishWhole("page-whole", LONGEST_TITLE);
	const document = { ...longest, file };
	const linked = await make("linked", 6, every, document);
	const without = await make("without", 7, every, await createSyntheticDocument(admin, "whole"));
	const bare = await make("bare", 8, { data: { report_at: null } }, document);
	await expectTextsWhole({ page, playwright, baseURL }, [
		HUB.path,
		REPORTS.path,
		`${REPORTS.path}?page=10000`,
		...[linked, without, bare].map(pathOf),
	]);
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
		"/health/reports?page=10000",
		`/health/reports/${report.slug}`,
		`/health/reports/${unavailable.slug}`,
	];

	testAccessibilityAndReflow("the Health Information pages", paths);
});
