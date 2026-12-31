// The ITA landing, a fiscal year's page and moving between them (#124; spec #121 "Public routes"
// and "Testing Decisions", ADR 0006).
//
// A citizen reaches ITA from the main navigation, where it is the last item and stays marked on
// every ITA page. /ita lists each fiscal year that has a published MOIT, newest first, with how
// many MOITs it has, or says that there is none yet. /ita/{fiscal-year} lists that year's
// published MOITs by number, each a row with "MOIT" over its number on a tile, its title, how much
// Evidence it holds and "ปรับปรุงล่าสุด" when staff set it, under a chip for each fiscal year /ita
// lists (#709); a year without a published MOIT answers the site 404. A MOIT page leads to the
// MOITs before and after it in its own year only, a draft in preview to those around its number,
// and the breadcrumb steps down หน้าแรก › ITA › ปีงบประมาณ › MOIT; a draft previewed in a year
// without a published MOIT, whose year has no page, steps from ITA to the MOIT. Quick Access may
// lead to /ita.
//
// The suite drives the single development runtime over public HTTP through the public-page harness
// (third-party request guard, axe with the WCAG 2.2 AA tag set, desktop and 320 px widths).
// Fixtures are synthetic MOITs made through the native API, in fiscal years no real MOIT has and
// apart from the MOIT page suite's (public-ita.spec.ts), removed afterwards. The runtime may hold
// other MOITs (the demo dataset, the Product Owner's own), so the landing's assertions look only at
// the suite's own years. The test of the empty landing returns every published MOIT to draft
// (public.helpers.ts BorrowedEntries) and gives it back afterwards.

import type { Locator, Page } from "@playwright/test";

import {
	createSyntheticMoit,
	devAdminActor,
	fileBlock,
	linkBlock,
	listPublishedEntries,
	mintPreviewLink,
	MOIT_YEARS,
	nativeRefusalOf,
	publishEntryAt,
	removeSuiteFixtures,
	requirementBlock,
	SYNTHETIC_FIXTURE_MARK,
	unpublishEntry,
	uploadSyntheticPdf,
	withHomepageMenus,
	YEAR_WITHOUT_MOIT,
	type CmsActor,
	type DraftFields,
	type MoitFixture,
} from "./cms.helpers";
import {
	BorrowedEntries,
	DESKTOP_VIEWPORT,
	HERO_WIDTHS,
	HOME_CRUMB,
	HOMEPAGE_HEADINGS,
	PUBLISHED_TITLE_LENGTH,
	SECTION_CRUMBS,
	boxOf,
	chipsOf,
	chipsWith,
	dateTileRowAnswers,
	directoryRow,
	directoryRowAsSpecified,
	directoryRowLies,
	directoryRowsOf,
	directoryTile,
	drawingsShown,
	emptyStateAsSpecified,
	emptyStateShown,
	entersAfter,
	expect,
	expectBreadcrumb,
	expectNoHorizontalScroll,
	expectSiteNotFound,
	expectTextsWhole,
	factsBroken,
	fluid,
	heroFormAsSpecified,
	heroFormOf,
	holdsNoLines,
	homepageSection,
	itemPageKeyboard,
	itemPageMotion,
	itemPageMotionAsSpecified,
	keepsEdge,
	lightsOf,
	linesOf,
	listedItem,
	listedTitles,
	menuEntry,
	panelAsSpecified,
	panelOf,
	sectionAround,
	serviceCardAnswers,
	serviceCardTints,
	shownAddress,
	shownBox,
	shownWhole,
	siteTitleParts,
	smallTargets,
	test,
	testAccessibilityAndReflow,
	textStyle,
	thaiDate,
	tileAtLargeText,
	tileAtLargeTextAsSpecified,
	tokenColor,
	tokenShadow,
	waveAndNext,
	whileNonePublished,
	wholeRowOpens,
	withLargeText,
} from "./public.helpers";

/** The fiscal years of the suite's MOITs. */
const YEARS = MOIT_YEARS["public-ita-years.spec.ts"];
const { newer: NEWER, older: OLDER } = YEARS;
/** A year whose only MOIT is a draft. */
const DRAFTS_ONLY = YEARS.draftsOnly;
/** The five years the landing's layout is read with, newest first, one MOIT each. */
const BY_COUNT = YEARS.byCount;
/**
 * A year with a MOIT whose title has the published length, one numbered 100 and one of ten digits.
 */
const LONG_TITLE = YEARS.longTitle;

/** The ITA landing (#709; spec #692 "ITA"). */
const LANDING = {
	path: "/ita",
	title: "การประเมินคุณธรรมและความโปร่งใส (ITA)",
	lead: "การประเมินคุณธรรมและความโปร่งใส (MOPH ITA) คือการประเมินสำนักงานสาธารณสุขอำเภอสองที่กระทรวงสาธารณสุขจัดทุกปี เว็บไซต์นี้เผยแพร่หลักฐานการประเมินของแต่ละปีงบประมาณ",
	/** The drawings at the hero's corners. */
	drawings: ["ita", "shield"],
};

/** NEWER's page (#709). */
const NEWER_PAGE = {
	path: `/ita/${NEWER}`,
	title: `ITA ปีงบประมาณ พ.ศ. ${NEWER}`,
	lead: `ตัวชี้วัด MOIT 3 รายการของปีงบประมาณ พ.ศ. ${NEWER} พร้อมหลักฐานที่เผยแพร่`,
	drawings: ["ita", "document"],
};

/**
 * A made-up name that gives the MOIT `createSyntheticMoit` titles `${mark} ${name} ${label}
 * ${ending}` a title of PUBLISHED_TITLE_LENGTH characters.
 */
function longName(label: string): string {
	const room = PUBLISHED_TITLE_LENGTH - `${SYNTHETIC_FIXTURE_MARK}  ${label} 123456`.length;
	return "ตัวชี้วัดตัวอย่างสำหรับทดสอบชื่อยาวที่แสดงครบทุกบรรทัดในแถว "
		.repeat(4)
		.slice(0, room)
		.trimEnd()
		.padEnd(room, "ก");
}

/** 23 Sep 2026 17:30 UTC is already 24 Sep in Bangkok. */
const UPDATED_ON = "2026-09-23T17:30:00.000Z";

let admin: CmsActor;
let origin: string;
/** The runtime's own published MOITs the empty-landing test returns to draft. */
const borrowed = new BorrowedEntries();

/** NEWER's published MOITs 1, 3 and 5, its draft MOIT 2, OLDER's one MOIT, and DRAFTS_ONLY's. */
let first: MoitFixture;
let third: MoitFixture;
let fifth: MoitFixture;
let draft: MoitFixture;
let older: MoitFixture;
let draftsOnly: MoitFixture;
/** LONG_TITLE's MOITs: one with a title of PUBLISHED_TITLE_LENGTH characters and a date, two with a
 * long number. */
let longTitle: MoitFixture;
let hundredth: MoitFixture;
let tenDigits: MoitFixture;

/** A synthetic MOIT draft of `year`, numbered `number`, with `evidence` as its blocks. */
const createMoit = (
	label: string,
	year: number,
	number: number,
	evidence: Record<string, unknown>[] = [],
	fields?: DraftFields,
) => createSyntheticMoit(admin, label, { year, number, evidence }, fields);

/** What a fiscal year's card says, `count` its published MOITs. */
const cardLines = (year: number, count: number) => [
	"ปีงบประมาณ",
	String(year),
	`ตัวชี้วัด ${count} รายการ`,
];

/** The parts of the ITA landing or of a fiscal year's page, as the page shows them now. */
function itaParts(page: Page, { lead }: { lead: string }) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	return {
		main,
		hero,
		breadcrumb: page.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		title: main.getByRole("heading", { level: 1 }),
		lead: hero.getByText(lead, { exact: true }),
		/** The fiscal years on a year's page. */
		chips: hero.getByRole("navigation", { name: "ปีงบประมาณ", exact: true }),
		/** The landing's cards, or a year's MOITs. */
		list: main.getByRole("list").filter({ has: page.getByRole("article") }),
		items: main.getByRole("article"),
		message: main.getByTestId("empty-panel"),
	};
}

/** The link of fiscal year `year`'s card on the ITA landing. */
const yearLink = (page: Page, year: number) =>
	page.getByRole("link", { name: `ปีงบประมาณ ${year}`, exact: true });

/** The ITA landing's card for fiscal year `year`. */
const yearCard = (page: Page, year: number) =>
	itaParts(page, LANDING).items.filter({ has: yearLink(page, year) });

/** The row a fiscal year's page shows for `moit`. */
const moitRow = (page: Page, moit: MoitFixture) => listedItem(page, moit.title);

/** The fiscal years the ITA landing leads to, in order, read from its links. */
async function landingYears(page: Page): Promise<number[]> {
	await page.goto("/ita");
	const addresses = await page
		.getByRole("main")
		.getByRole("link")
		.evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
	return addresses.flatMap((address) => /^\/ita\/(\d+)$/.exec(address)?.[1] ?? []).map(Number);
}

/** The suite's own fiscal years among those the ITA landing lists, in order. */
const ownListedYears = async (page: Page) =>
	(await landingYears(page)).filter((year) =>
		[NEWER, OLDER, DRAFTS_ONLY, YEAR_WITHOUT_MOIT].includes(year),
	);

/** The words of a MOIT's tile in `row`, from its top down, and whether the tile holds them. */
const tileWords = (row: Locator) =>
	directoryTile(row).evaluate((tile) => {
		const lines = [...tile.querySelectorAll("span")].filter((line) => !line.childElementCount);
		const looks = lines.map((line) => getComputedStyle(line));
		const words = document.createRange();
		const boxes = lines.map((line) => {
			words.selectNodeContents(line);
			return words.getBoundingClientRect();
		});
		const { left, right, top, bottom } = tile.getBoundingClientRect();
		return {
			words: looks.map(({ fontSize, fontWeight }) => `${fontSize} ${fontWeight}`),
			colours: looks.map(({ color }) => color),
			stacked:
				lines.length === 2 &&
				lines[0].getBoundingClientRect().bottom <= lines[1].getBoundingClientRect().top + 0.5,
			inside: boxes.every(
				(box) => box.left >= left && box.right <= right && box.top >= top && box.bottom <= bottom,
			),
		};
	});

/** The page's breadcrumb in its light hero. */
const heroCrumbs = (page: Page) =>
	page.getByTestId("page-hero").getByRole("navigation", { name: "เส้นทางนำทาง" });

/** The two buttons to the MOITs around a MOIT, and the landmark that holds them. */
function neighboursOf(page: Page) {
	const landmark = page.getByRole("navigation", { name: "ตัวชี้วัดอื่นในปีงบประมาณเดียวกัน" });
	return {
		landmark,
		previous: landmark.getByRole("link", { name: /^ตัวชี้วัดก่อนหน้า/ }),
		next: landmark.getByRole("link", { name: /^ตัวชี้วัดถัดไป/ }),
	};
}

/** The main navigation's ITA item. */
const itaItem = (page: Page) => menuEntry(page, "ITA");

/**
 * Fail unless the MOIT page open in `page` leads to `previous` and `next`, or has no such link
 * where there is none.
 */
async function expectNeighbours(
	page: Page,
	previous: MoitFixture | undefined,
	next: MoitFixture | undefined,
): Promise<void> {
	const neighbours = page.getByRole("navigation", { name: "ตัวชี้วัดอื่นในปีงบประมาณเดียวกัน" });
	for (const [label, moit] of [
		["ตัวชี้วัดก่อนหน้า", previous],
		["ตัวชี้วัดถัดไป", next],
	] as const) {
		const link = neighbours.getByRole("link", { name: new RegExp(`^${label}`) });
		if (moit === undefined) {
			await expect(link, `no ${label}`).toHaveCount(0);
		} else {
			await expect(link).toHaveAccessibleName(`${label} ${moit.heading}`);
			await expect(link).toHaveAttribute("href", `/ita/${moit.slug}`);
		}
	}
}

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
	origin = admin.baseUrl;
	const pdf = await uploadSyntheticPdf(admin);
	// Made and published out of number order, so the pages' order can only be the numbers'.
	fifth = await createMoit("fifth", NEWER, 5, [
		linkBlock("ข้อมูลจากเว็บไซต์กระทรวงสาธารณสุข", "https://www.moph.go.th/"),
	]);
	first = await createMoit("first", NEWER, 1);
	third = await createMoit(
		"third",
		NEWER,
		3,
		[
			requirementBlock("1", "ข้อกำหนดข้อแรก"),
			fileBlock("1.1 บันทึกข้อความเสนอ ผบห.", pdf),
			linkBlock("1.2 ข้อมูลการติดต่อหน่วยงาน", "/contact", { current: true }),
			requirementBlock("2", "ข้อกำหนดข้อที่สอง"),
			fileBlock("2.1 รายงานผลการดำเนินงาน", pdf, { round: "รอบ 12 เดือน" }),
		],
		{ data: { updated_on: UPDATED_ON } },
	);
	draft = await createMoit("draft", NEWER, 2);
	older = await createMoit("older", OLDER, 1);
	draftsOnly = await createMoit("drafts-only", DRAFTS_ONLY, 1);
	longTitle = await createSyntheticMoit(
		admin,
		"long-title",
		{ year: LONG_TITLE, number: 14, evidence: [], name: longName("long-title") },
		{ data: { updated_on: UPDATED_ON } },
	);
	hundredth = await createMoit("hundredth", LONG_TITLE, 100);
	tenDigits = await createMoit("ten-digits", LONG_TITLE, 1_234_567_890);
	for (const moit of [fifth, first, third, older, longTitle, hundredth, tenDigits]) {
		await publishEntryAt(admin, "moit", moit.id);
	}
});

test.afterEach(() => borrowed.giveBack(admin));

test.afterAll(() => removeSuiteFixtures(admin));

test("the ITA landing lists each fiscal year that has a published MOIT once, newest first, with its MOIT count, and leaves out a year whose MOITs are drafts", async ({
	page,
}) => {
	const response = await page.goto("/ita");
	expect(response?.status(), "GET /ita").toBe(200);
	const main = page.getByRole("main");
	await expect(main.getByRole("heading", { level: 1 })).toHaveText(LANDING.title);
	expect(await ownListedYears(page)).toEqual([NEWER, OLDER]);

	const { siteTitle, separator } = await siteTitleParts(admin);
	await expect(page).toHaveTitle(`${LANDING.title}${separator}${siteTitle}`);
	await expect(page.locator('meta[name="description"]')).toHaveAttribute(
		"content",
		/การประเมินคุณธรรมและความโปร่งใส/,
	);
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${origin}/ita`);

	const seen: Record<string, unknown> = {};
	for (const year of [NEWER, OLDER]) {
		const card = yearCard(page, year);
		seen[year] = (await card.count()) === 1 && [
			await linesOf(card),
			await yearLink(page, year).getAttribute("href"),
		];
	}
	expect(seen).toEqual({
		[NEWER]: [cardLines(NEWER, 3), `/ita/${NEWER}`],
		[OLDER]: [cardLines(OLDER, 1), `/ita/${OLDER}`],
	});
});

test("/ita and a fiscal year's page open on the centred hero: the breadcrumb, the H1, 52 px at most, the lead and, on the year's page, the fiscal years as chips, one under another in the middle, with no label and no icon over the H1; the lead is up to 736 px wide, and พ.ศ. and its year stay on one line; from 1,024 px the ITA drawing at the left with a shield, or with a document, at the top corners reaches no word, and none shows below; the hero's wave is the page's tint, as the section under it", async ({
	page,
}) => {
	test.setTimeout(60_000);
	await page.goto("/ita");
	const tint = await tokenColor(page, "bg-page");
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const area of [LANDING, NEWER_PAGE]) {
		const { hero, breadcrumb, title, lead, chips } = itaParts(page, area);
		const words = [breadcrumb, title, lead, ...(area === LANDING ? [] : [chips])];
		const crumbs = area === LANDING ? ["ITA"] : ["ITA", `ปีงบประมาณ ${NEWER}`];
		await page.goto(area.path);
		const open = (await hero.count()) === 1;
		seen[area.path] = open && {
			// No label over the H1.
			words: (await hero.innerText()).split(/\n+/).slice(0, crumbs.length + 3),
			icons:
				(await hero.locator("svg.lucide").count()) -
				(await breadcrumb.locator("svg.lucide").count()),
			wave: await waveAndNext(hero),
			lead: Math.round((await boxOf(lead, "the lead")).width) === 736,
		};
		expected[area.path] = {
			words: ["หน้าแรก", ...crumbs, area.title, area.lead].map((line) =>
				line.replace("พ.ศ. ", "พ.ศ.\u00a0"),
			),
			icons: 0,
			wave: { wave: tint, whole: true, next: tint },
			lead: true,
		};
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			seen[`${area.path} at ${width} px`] = [
				await heroFormOf(page, { hero, words, title, card: hero.locator("section") }),
				Math.round((await textStyle(title)).size * 10),
				await smallTargets(hero),
			];
			expected[`${area.path} at ${width} px`] = [
				heroFormAsSpecified(width, { words: words.length, card: false, drawings: area.drawings }),
				Math.round(fluid(width, 30, 0.044, 52) * 10),
				[],
			];
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
	expect(seen).toEqual(expected);
});

test("the ITA landing shows a Service card for each fiscal year on the page's tint, whatever their count: ปีงบประมาณ at 13 px over the year, an H2 of 28 to 36 px, over ตัวชี้วัด n รายการ at 15 px, whole at every width, with the ITA drawing, one link named ปีงบประมาณ and the year; the tint in turn through sage, sky, peach and sun; one to a row at 639 px, two from 640 px and four from 1,024 px, a column wide each, 12 px apart, 16 px from 768 px and 24 px from 1,100 px; and a year's page has as many chips, one alone for one year", async ({
	page,
}) => {
	test.setTimeout(180_000);
	const moits: MoitFixture[] = [];
	for (const year of BY_COUNT) {
		moits.push(await createMoit(`count-${year}`, year, 1));
	}
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await whileNonePublished(admin, "moit", async () => {
		const published: MoitFixture[] = [];
		try {
			for (const count of [1, 3, 5]) {
				for (const moit of moits.slice(published.length, count)) {
					await publishEntryAt(admin, "moit", moit.id);
					published.push(moit);
				}
				const years = BY_COUNT.slice(0, count);
				const paths = years.map((year) => [String(year), `/ita/${year}`] as const);
				await page.goto(`/ita/${BY_COUNT[0]}`);
				seen[`the chips of ${count}`] = await chipsOf(itaParts(page, LANDING).chips);
				expected[`the chips of ${count}`] = await chipsWith(page, paths, String(BY_COUNT[0]));

				await page.goto("/ita");
				const { list, items: cards } = itaParts(page, LANDING);
				const tints = await Promise.all(
					["sage", "sky", "peach", "accent-warm"].map((name) => tokenColor(page, name)),
				);
				seen[`${count} cards`] = {
					links: await cards.evaluateAll((all) =>
						all.map((card) =>
							[...card.querySelectorAll("a")].map((link) => link.getAttribute("href")),
						),
					),
					named: await Promise.all(years.map((year) => yearLink(page, year).count())),
					levels: await cards
						.getByRole("heading")
						.evaluateAll((all) => all.map((name) => name.localName)),
					drawings: (await list.count()) === 1 && (await drawingsShown(list)),
					small: await cards
						.first()
						.locator("p")
						.evaluateAll((all) => all.map((words) => getComputedStyle(words).fontSize)),
					tints: await serviceCardTints(cards),
				};
				expected[`${count} cards`] = {
					links: paths.map(([, path]) => [path]),
					named: years.map(() => 1),
					levels: years.map(() => "h2"),
					drawings: { names: years.map(() => "ita"), hidden: true },
					small: ["13px", "15px"],
					tints: years.map((_, index) => tints[index % 4]),
				};
				const drawn = (await cards.count()) === count;
				for (const width of [320, 639, 640, 767, 768, 1023, 1024, 1099, 1100, 1440]) {
					await page.setViewportSize({ width, height: 900 });
					const where = `${count} at ${width} px`;
					await expectNoHorizontalScroll(page, where);
					expected[where] = "cards";
					if (!drawn) continue;
					const boxes = await Promise.all(
						(await cards.all()).map((card) => boxOf(card, `a card of ${where}`)),
					);
					const grid = await list.evaluate((grid) => {
						const { paddingLeft, paddingRight } = getComputedStyle(grid);
						const { left, width } = grid.getBoundingClientRect();
						const [start, end] = [parseFloat(paddingLeft), parseFloat(paddingRight)];
						return { x: left + start, width: width - start - end };
					});
					const perRow = width < 640 ? 1 : width < 1024 ? 2 : 4;
					const gap = width < 768 ? 12 : width < 1100 ? 16 : 24;
					const column = (grid.width - (perRow - 1) * gap) / perRow;
					seen[where] = {
						places: boxes.map((box) => [
							Math.round((box.x - grid.x) / (column + gap)),
							// `|| 0` reads a rounded -0 as 0.
							Math.round(box.width - column) || 0,
						]),
						down: count > perRow && Math.round(boxes[perRow].y - boxes[0].y - boxes[0].height),
						lines: await Promise.all((await cards.all()).map(linesOf)),
						size: Math.round((await textStyle(cards.first().getByRole("heading"))).size * 10),
						section: await sectionAround(list),
					};
					const room = Math.round(fluid(width, 28, 0.04, 56));
					expected[where] = {
						places: years.map((_, index) => [index % perRow, 0]),
						down: count > perRow && gap,
						lines: years.map((year) => cardLines(year, 1)),
						size: Math.round(fluid(width, 28, 0.03, 36) * 10),
						section: [await tokenColor(page, "bg-page"), room, room],
					};
				}
				await page.setViewportSize(DESKTOP_VIEWPORT);
			}
		} finally {
			for (const moit of published) {
				const unpublished = await unpublishEntry(admin, "moit", moit.id);
				expect
					.soft(unpublished.ok, `unpublish ${moit.slug}: ${nativeRefusalOf(unpublished)}`)
					.toBe(true);
			}
		}
	});
	expect(seen).toEqual(expected);
});

test("a fiscal year's card opens the year's page from its drawing, its count, its lower corner and by Enter; under the pointer and on the keyboard's focus it takes the lifted shadow, and with motion allowed it rises 4 px, a press on the strip it left opening the page", async ({
	page,
}) => {
	test.setTimeout(60_000);
	await page.goto("/ita");
	const lifted = await tokenShadow(page, "lift");
	const card = yearCard(page, NEWER);
	expect(
		await serviceCardAnswers(page, "/ita", card, [
			card.locator('[data-testid^="drawing-"]'),
			card.getByText("ตัวชี้วัด 3 รายการ", { exact: true }),
		]),
	).toEqual({
		opened: [NEWER_PAGE.path],
		shadows: ["none", lifted, lifted],
		risen: NEWER_PAGE.path,
	});
});

test("the ITA landing says that nothing is published yet while no MOIT is: ยังไม่มีข้อมูล ITA in the empty state's card with the ITA drawing, under the centred hero, with no card and no link, shown at once with motion allowed", async ({
	page,
}) => {
	for (const { id } of await listPublishedEntries(admin, "moit")) {
		await borrowed.borrow(admin, "moit", id);
	}
	const response = await page.goto("/ita");
	expect(response?.status(), "GET /ita").toBe(200);
	const { hero, items, message, title } = itaParts(page, LANDING);
	const seen = {
		title: await title.allTextContents(),
		cards: await items.count(),
		small: await smallTargets(page.getByRole("main")),
		...(await emptyStateShown(message, hero)),
	};
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/ita");
	const enters = (await message.count()) === 1 ? await entersAfter(message) : "missing";
	expect({ ...seen, enters }).toEqual({
		title: [LANDING.title],
		cards: 0,
		small: [],
		...(await emptyStateAsSpecified(page, "ยังไม่มีข้อมูล ITA", "ita")),
		enters: -1,
	});
});

test("/ita moves only when motion is allowed: its hero shows at once, each drawing there plays one round, and a card below the window waits and shows as it comes in or takes the keyboard's focus; with reduced motion preferred, and on paper, nothing moves; under forced colours a card keeps an edge and draws no tint, and the hero draws no light", async ({
	page,
}) => {
	const { hero, title, lead, items } = itaParts(page, LANDING);
	const motion = await itemPageMotion(page, "/ita", {
		hero,
		parts: [title, lead],
		last: items.last(),
	});
	await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
	await page.goto("/ita");
	const surface = yearCard(page, NEWER).getByTestId("service-surface");
	const drawn = (await surface.count()) === 1;
	expect({
		...motion,
		edge: drawn && (await keepsEdge(surface)),
		tint: drawn && (await surface.evaluate((one) => getComputedStyle(one).backgroundImage)),
		lights: await lightsOf(hero),
	}).toEqual({
		...itemPageMotionAsSpecified(LANDING.drawings, 2),
		edge: true,
		tint: "none",
		lights: [],
	});
});

test("the keyboard goes from the breadcrumb to each card of /ita, and on a year's page to each chip and each MOIT's row, each ring whole and through no text, and every target is 44 px high and wide at least at 320, 375, 1,023 and 1,440 px", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const years = (await landingYears(page)).map((year) => `/ita/${year}`);
	for (const [area, order] of [
		[LANDING, years],
		[NEWER_PAGE, [...years, ...[first, third, fifth].map(({ slug }) => `/ita/${slug}`)]],
	] as const) {
		await page.setViewportSize(DESKTOP_VIEWPORT);
		await page.goto(area.path);
		const { main, breadcrumb, chips, list } = itaParts(page, area);
		seen[area.path] = await itemPageKeyboard(page, {
			main,
			breadcrumb,
			parts: [breadcrumb, chips, list],
			stops: order.length,
		});
		expected[area.path] = { order, small: [[], [], [], []], crossed: [] };
	}
	expect(seen).toEqual(expected);
});

test.describe("the ITA pages without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("/ita shows its lead and each year's card whole, and a year's page its lead, its chips and each MOIT's row, and a card, a chip and a row each open their page", async ({
		page,
	}) => {
		await page.goto("/ita");
		const wholeOf = async (parts: Locator[]) => {
			const whole: boolean[] = [];
			for (const part of parts) {
				if ((await part.count()) === 1) await part.scrollIntoViewIfNeeded();
				whole.push((await part.count()) === 1 && (await shownWhole(part)));
			}
			return whole;
		};
		const landing = await wholeOf([
			itaParts(page, LANDING).lead,
			yearCard(page, NEWER),
			yearCard(page, OLDER),
		]);
		await page.goto(NEWER_PAGE.path);
		const { lead, chips } = itaParts(page, NEWER_PAGE);
		const rows = [first, third, fifth].map((moit) => moitRow(page, moit));
		const year = await wholeOf([lead, chips, ...rows]);
		const opened: string[] = [];
		for (const [from, link] of [
			["/ita", yearLink(page, NEWER)],
			[NEWER_PAGE.path, chips.getByRole("link", { name: String(OLDER), exact: true })],
			[NEWER_PAGE.path, rows[1].getByRole("link")],
		] as const) {
			await page.goto(from);
			if ((await link.count()) === 1) await link.click();
			opened.push(shownAddress(page));
		}
		expect({ landing, year, opened }).toEqual({
			landing: [true, true, true],
			year: [true, true, true, true, true],
			opened: [NEWER_PAGE.path, `/ita/${OLDER}`, `/ita/${third.slug}`],
		});
	});
});

test("a fiscal year's page lists its published MOITs by number as directory rows in an ordered list, each one link named MOIT n and the title: MOIT over its number in a tile hidden from assistive technology, the title as an H2, and under it its Evidence count and its last update when set, with no Round's label, and never a draft", async ({
	page,
}) => {
	const response = await page.goto(NEWER_PAGE.path);
	expect(response?.status(), `GET ${NEWER_PAGE.path}`).toBe(200);
	const { main, list, items } = itaParts(page, NEWER_PAGE);
	await expect(main.getByRole("heading", { level: 1 })).toHaveText(NEWER_PAGE.title);
	expect(await listedTitles(page)).toEqual([first.heading, third.heading, fifth.heading]);
	await expect(main, "a draft never appears").not.toContainText(draft.title);
	await expect(main, "nor does a Round").not.toContainText("รอบ");

	const { siteTitle, separator } = await siteTitleParts(admin);
	await expect(page).toHaveTitle(`${NEWER_PAGE.title}${separator}${siteTitle}`);
	await expect(page.locator('meta[name="description"]')).toHaveAttribute(
		"content",
		new RegExp(`ตัวชี้วัด MOIT 3 รายการของปีงบประมาณ พ.ศ. ${NEWER}`),
	);
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}${NEWER_PAGE.path}`,
	);
	for (const moit of [first, third, fifth]) {
		await expect(moitRow(page, moit).getByRole("link")).toHaveAccessibleName(moit.heading);
	}

	const rows = await directoryRowsOf(items);
	const oneLine = (line: string) => line.replace(/\s+/g, " ");
	expect({
		list: await list.evaluateAll((lists) => lists.map((one) => one.localName)),
		rows: rows.map((row) => ({ ...row, lines: row.lines.map(oneLine) })),
	}).toEqual({
		list: ["ol"],
		rows: (
			[
				[first, 1, "หลักฐาน 0 รายการ"],
				[third, 3, `หลักฐาน 3 รายการ · ปรับปรุงล่าสุด ${thaiDate(UPDATED_ON)}`],
				[fifth, 5, "หลักฐาน 1 รายการ"],
			] as const
		).map(([moit, number, facts]) => ({
			...directoryRow("/ita", { ...moit, title: moit.heading }, { under: [facts] }),
			tile: `MOIT\n${number}`,
		})),
	});
});

test("a fiscal year's page has a chip for each fiscal year /ita lists, in its order, the page's own marked as current in brand-dark with white words, each leading to its year's page, whose own chip is then marked", async ({
	page,
}) => {
	const years = await landingYears(page);
	const paths = years.map((year) => [String(year), `/ita/${year}`] as const);
	const { chips } = itaParts(page, NEWER_PAGE);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await page.goto(NEWER_PAGE.path);
	for (const year of [NEWER, OLDER]) {
		seen[year] = [shownAddress(page), await chipsOf(chips)];
		expected[year] = [`/ita/${year}`, await chipsWith(page, paths, String(year))];
		const older = chips.getByRole("link", { name: String(OLDER), exact: true });
		if (await older.count()) await older.click();
	}
	expect(seen).toEqual(expected);
});

test("a MOIT's row lies as a directory row: a 52 px tile, radius 16, on surface-soft, 16 px from the words and in their middle, MOIT at 12 px over the number at 22 px in brand-dark, a number of three digits inside it and one of ten widening it; the title at 18 px, whole at 320 px with 175 characters, and the facts at 14 px 4 px under it, each fact whole; the rows in one white panel, radius 24 with the soft shadow, a line between two; 28 to 56 px over and under it on the page's tint; at 320 px and a text size of 200% the tile stands over the words, as wide as it is high", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(90_000);
	expect(longTitle.title, "the fixture's title").toHaveLength(PUBLISHED_TITLE_LENGTH);
	const path = `/ita/${LONG_TITLE}`;
	await page.goto(path);
	const { list, items } = itaParts(page, NEWER_PAGE);
	const rowAt = await directoryRowAsSpecified(page);
	const dark = await tokenColor(page, "brand-dark");
	const ground = await tokenColor(page, "bg-page");
	const seen: Record<string, unknown> = {
		panel: (await list.count()) === 1 && (await panelOf(list)),
	};
	const expected: typeof seen = { panel: await panelAsSpecified(page, await items.count()) };
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		await expectNoHorizontalScroll(page, `${path} at ${width} px`);
		const room = Math.round(fluid(width, 28, 0.04, 56));
		seen[`the panel's room at ${width} px`] = await sectionAround(list);
		expected[`the panel's room at ${width} px`] = [ground, room, room];
		for (const [name, moit] of [
			["a long title", longTitle],
			["three digits", hundredth],
		] as const) {
			const row = moitRow(page, moit);
			seen[`${name} at ${width} px`] = [
				await directoryRowLies(row),
				await holdsNoLines(row.getByRole("heading")),
				await tileWords(row),
				await factsBroken(row),
			];
			expected[`${name} at ${width} px`] = [
				rowAt(width, { icon: false, facts: false, under: ["quiet"] }),
				true,
				{ words: ["12px 600", "22px 600"], colours: [dark, dark], stacked: true, inside: true },
				[],
			];
		}
		const wide = moitRow(page, tenDigits);
		const { inside } = await tileWords(wide);
		const tile = await boxOf(directoryTile(wide), "the wide tile");
		seen[`ten digits at ${width} px`] = [inside, tile.width > 52, Math.round(tile.height)];
		expected[`ten digits at ${width} px`] = [true, true, 52];
	}
	await withLargeText({ playwright, baseURL }, async (large) => {
		await large.goto(path);
		for (const width of [320, 1440]) {
			await large.setViewportSize({ width, height: 900 });
			seen[`the tile at ${width} px and 200%`] = await tileAtLargeText(moitRow(large, longTitle));
			expected[`the tile at ${width} px and 200%`] = tileAtLargeTextAsSpecified(width);
		}
	});
	expect(seen).toEqual(expected);
});

test("a MOIT's row answers the pointer and the keyboard's focus as a whole, bg-page with its title underlined, stays in its place, and opens its page from its tile, its title, its facts and its lower corner, and by Enter", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const { path } = NEWER_PAGE;
	const row = moitRow(page, third);
	const { seen, expected } = await dateTileRowAnswers(page, () => page.goto(path), [
		{ name: "a MOIT", row },
	]);
	seen.opens = await wholeRowOpens(page, { path, row });
	expected.opens = { covers: true, opened: [`/ita/${third.slug}`] };
	expect(seen).toEqual(expected);
});

test("a fiscal year's page shows its hero, its chips, its panel and its rows at once with motion allowed, and its drawings play one round; with reduced motion preferred, and on paper, nothing moves; under forced colours the panel, a row's tile and each chip keep an edge, the chosen chip's thicker, and the hero draws no light", async ({
	page,
}) => {
	const { hero, title, lead, chips, list, items } = itaParts(page, NEWER_PAGE);
	const motion = await itemPageMotion(page, NEWER_PAGE.path, {
		hero,
		parts: [title, lead, chips, list, items.last()],
	});
	await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
	await page.goto(NEWER_PAGE.path);
	const edges: unknown[] = [];
	for (const part of [list, directoryTile(moitRow(page, first))]) {
		edges.push((await part.count()) === 1 && (await keepsEdge(part)));
	}
	for (const year of [NEWER, OLDER]) {
		edges.push(
			await chips
				.getByRole("link", { name: String(year), exact: true })
				.evaluateAll((links) => links.map((link) => getComputedStyle(link).borderTopWidth)),
		);
	}
	const { still, paper, atOnce, drawings } = itemPageMotionAsSpecified(NEWER_PAGE.drawings, 5);
	expect({ ...motion, edges, lights: await lightsOf(hero) }).toEqual({
		still,
		paper,
		atOnce,
		drawings,
		edges: [true, true, ["3px"], ["1px"]],
		lights: [],
	});
});

test("on /ita and on a fiscal year's page every text is whole from 320 to 1,440 px with a title of 175 characters, a fiscal year of nine digits and a MOIT number of ten, as it is, with SC 1.4.12's spacing and at a text size of 200%; a date stays on one line, the page never scrolls sideways, no title is held to a number of lines and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(300_000);
	const mistyped = await createMoit("mistyped-year", YEARS.mistyped, 1);
	await publishEntryAt(admin, "moit", mistyped.id);
	try {
		await expectTextsWhole({ page, playwright, baseURL }, ["/ita", `/ita/${LONG_TITLE}`]);
	} finally {
		await unpublishEntry(admin, "moit", mistyped.id);
	}
});

test("a fiscal year without a published MOIT answers the site 404, and its draft previewed leads back to ITA without the year, with noindex and its breadcrumb in the hero", async ({
	page,
}) => {
	await expectSiteNotFound(page, `/ita/${DRAFTS_ONLY}`, "a year whose only MOIT is a draft");
	await expectSiteNotFound(page, `/ita/${YEAR_WITHOUT_MOIT}`, "a year without MOITs");

	const preview = await page.goto((await mintPreviewLink(admin, "moit", draftsOnly.id)).toString());
	expect(preview?.status(), "the draft's preview renders").toBe(200);
	await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.ita], "MOIT 1");
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
	await expect(heroCrumbs(page), "the preview's breadcrumb lies in the MOIT's hero").toHaveCount(1);
});

test("a MOIT page leads to the MOITs before and after it in its fiscal year's number order, past a draft, never into another year, and to none past the year's ends, and a draft in preview to those around its number", async ({
	page,
}) => {
	await page.goto(`/ita/${third.slug}`);
	await expectNeighbours(page, first, fifth);
	await page.goto(`/ita/${first.slug}`);
	await expectNeighbours(page, undefined, third);
	await page.goto(`/ita/${fifth.slug}`);
	await expectNeighbours(page, third, undefined);
	await page.goto(`/ita/${older.slug}`);
	await expectNeighbours(page, undefined, undefined);

	const preview = await page.goto((await mintPreviewLink(admin, "moit", draft.id)).toString());
	expect(preview?.status(), "the draft's preview renders").toBe(200);
	await expectNeighbours(page, first, third);
	await expectBreadcrumb(
		page,
		[HOME_CRUMB, SECTION_CRUMBS.ita, [`ปีงบประมาณ ${NEWER}`, `/ita/${NEWER}`]],
		"MOIT 2",
	);
});

test("a MOIT page's two buttons, a white pill each with a 1 px border-default edge, 44 px high at least: ตัวชี้วัดก่อนหน้า or ตัวชี้วัดถัดไป at 13 px over MOIT n at 16 px and 600 in Anuphan, with chevron-left before the one and chevron-right after the other, the title for assistive technology alone; no wider than their words need, at the two ends of a row, the second under the first at its right end where both do not fit; a MOIT with none before shows the one after at the right end; under the pointer the edge turns brand-primary", async ({
	page,
}) => {
	const { landmark, previous, next } = neighboursOf(page);
	const lastCard = page.getByRole("main").getByRole("group").last();
	await page.goto(`/ita/${third.slug}`);
	const [white, line, green, dark, quiet] = await Promise.all(
		["surface-base", "border-default", "brand-primary", "brand-dark", "text-secondary-on-soft"].map(
			(name) => tokenColor(page, name),
		),
	);
	/** A button's look, its words in sight, and the type of each. */
	const lookOf = (link: Locator) =>
		link.evaluate((part) => {
			const style = getComputedStyle(part);
			const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
			const words: unknown[] = [];
			for (let node = walker.nextNode(); node; node = walker.nextNode()) {
				const holder = node.parentElement!;
				if (!node.textContent?.trim() || holder.closest(".sr-only")) continue;
				const { fontSize, fontWeight, fontFamily, color } = getComputedStyle(holder);
				words.push([
					node.textContent.trim(),
					fontSize,
					fontWeight,
					/^"?Anuphan/.test(fontFamily) ? "Anuphan" : fontFamily,
					color,
				]);
			}
			return {
				ground: style.backgroundColor,
				radius: style.borderTopLeftRadius,
				edge: [style.borderTopWidth, style.borderTopColor],
				shadow: style.boxShadow,
				chevron: part
					.querySelector("svg")
					?.getAttribute("class")
					?.match(/lucide-(\S+)/)?.[1],
				chevronSize: part.querySelector("svg")?.getAttribute("width"),
				words,
			};
		});
	const look = (small: string, name: string, chevron: string) => ({
		ground: white,
		radius: "999px",
		edge: ["1px", line],
		shadow: "none",
		chevron,
		chevronSize: "16",
		words: [
			[small, "13px", "400", "Anuphan", quiet],
			[name, "16px", "600", "Anuphan", dark],
		],
	});
	const seen: Record<string, unknown> = {
		previous: await lookOf(previous),
		next: await lookOf(next),
	};
	const expected: typeof seen = {
		previous: look("ตัวชี้วัดก่อนหน้า", "MOIT 1", "chevron-left"),
		next: look("ตัวชี้วัดถัดไป", "MOIT 5", "chevron-right"),
	};
	/** What a button is wider than its chevron and its words together. */
	const roomBesideParts = (button: Locator) =>
		button.evaluate((box) => {
			const parts = [...box.children].map((part) => part.getBoundingClientRect());
			const left = Math.min(...parts.map((part) => part.left));
			const right = Math.max(...parts.map((part) => part.right));
			return Math.round(box.getBoundingClientRect().width - (right - left));
		});
	for (const width of [320, 375, 639, 640, 1023, 1024, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const at = `at ${width} px`;
		const [body, before, after, row] = [
			await boxOf(lastCard, `${at}: the last card`),
			await boxOf(previous, `${at}: the previous MOIT`),
			await boxOf(next, `${at}: the next MOIT`),
			await boxOf(landmark, `${at}: the row`),
		];
		const oneRow = Math.round(before.y) === Math.round(after.y);
		seen[at] = {
			underBody: Math.round(before.y - body.y - body.height),
			atTheEnds: [before.x - row.x, row.x + row.width - after.x - after.width].map(Math.round),
			lie: oneRow
				? "in one row"
				: Math.round(after.y - before.y - before.height) === 12
					? "12 px apart in two"
					: "elsewhere",
			high: before.height >= 44 && after.height >= 44,
			room: [await roomBesideParts(previous), await roomBesideParts(next)],
		};
		expected[at] = {
			underBody: 24,
			atTheEnds: [0, 0],
			lie: width === 320 ? "12 px apart in two" : "in one row",
			high: true,
			// 22 px and the edge at each side of the chevron and the words, and nothing more.
			room: [46, 46],
		};
	}
	await next.hover();
	seen.underPointer = (await lookOf(next)).edge;
	expected.underPointer = ["1px", green];

	// The year's first MOIT has the one after alone, and its last the one before.
	for (const [name, moit, only] of [
		["the first", first, next],
		["the last", fifth, previous],
	] as const) {
		await page.goto(`/ita/${moit.slug}`);
		const [link, row] = [await boxOf(only, name), await boxOf(landmark, name)];
		seen[name] = [link.x - row.x, row.x + row.width - link.x - link.width].map((room) =>
			Math.round(room) === 0 ? "at the edge" : "away",
		);
		expected[name] = only === next ? ["away", "at the edge"] : ["at the edge", "away"];
	}
	expect(seen).toEqual(expected);
});

test("the main navigation ends with ITA and marks it on the landing, a year's page and a MOIT's, whose breadcrumb steps down หน้าแรก › ITA › ปีงบประมาณ › MOIT; each of the three lies in its light hero", async ({
	page,
}) => {
	await page.goto("/ita");
	await expect(page.locator("#site-menu h2").last()).toHaveText("ITA");
	await expect(itaItem(page)).toHaveAttribute("aria-current", "page");
	await expectBreadcrumb(page, [HOME_CRUMB], "ITA");

	await page.goto(`/ita/${NEWER}`);
	await expect(itaItem(page)).toHaveAttribute("aria-current", "true");
	await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.ita], `ปีงบประมาณ ${NEWER}`);

	await page.goto(`/ita/${third.slug}`);
	await expect(itaItem(page)).toHaveAttribute("aria-current", "true");
	await expectBreadcrumb(
		page,
		[HOME_CRUMB, SECTION_CRUMBS.ita, [`ปีงบประมาณ ${NEWER}`, `/ita/${NEWER}`]],
		"MOIT 3",
	);

	const heroes: number[] = [];
	for (const path of ["/ita", `/ita/${NEWER}`, `/ita/${third.slug}`]) {
		await page.goto(path);
		heroes.push(await heroCrumbs(page).count());
	}
	expect(heroes, "the breadcrumb in the hero").toEqual([1, 1, 1]);
});

test("a MOIT's page without Evidence or neighbours is its hero alone: no contents, card or button, its wave in the page's tint and 28 to 56 px of it before the footer", async ({
	page,
}) => {
	// The year's one MOIT, without Evidence.
	await page.goto(`/ita/${older.slug}`);
	const main = page.getByRole("main");
	const hero = page.getByTestId("page-hero");
	const seen: Record<string, unknown> = {
		landmarks: await main.getByRole("navigation").count(),
		cards: await main.getByRole("group").count(),
		wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
	};
	const tint = await tokenColor(page, "bg-page");
	const expected: typeof seen = {
		// The breadcrumb's.
		landmarks: 1,
		cards: 0,
		wave: { wave: tint, whole: true, next: tint },
	};
	for (const width of [320, 639, 640, 1023, 1024, 1440]) {
		// A low window: the footer of a page shorter than its window stands at the window's foot.
		await page.setViewportSize({ width, height: 200 });
		const [top, footer] = [await shownBox(hero), await shownBox(page.getByRole("contentinfo"))];
		seen[width] = top && footer && Math.round(footer.y - top.y - top.height);
		expected[width] = Math.round(fluid(width, 28, 0.04, 56));
	}
	expect(seen).toEqual(expected);
});

test("a MOIT's page with a title of 175 characters shows every text whole from 320 to 1,440 px, with SC 1.4.12's spacing and at a text size of 200% too", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(180_000);
	expect(longTitle.title, "the fixture's title").toHaveLength(PUBLISHED_TITLE_LENGTH);
	await expectTextsWhole({ page, playwright, baseURL }, [`/ita/${longTitle.slug}`]);
});

test("a MOIT's page shows its breadcrumb's four crumbs on two lines below 640 px and on one from it", async ({
	page,
}) => {
	const seen: Record<number, unknown> = {};
	const expected: Record<number, unknown> = {};
	await page.goto(`/ita/${third.slug}`);
	const crumbs = heroCrumbs(page).getByRole("listitem");
	for (const width of [320, 375, 639, 640, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const middles = await crumbs.evaluateAll((items) =>
			items.map((item) => {
				const { y, height } = item.getBoundingClientRect();
				return y + height / 2;
			}),
		);
		seen[width] = {
			crumbs: middles.length,
			lines: middles.filter((y, index) => index === 0 || y - middles[index - 1] > 10).length,
		};
		expected[width] = { crumbs: 4, lines: width < 640 ? 2 : 1 };
	}
	expect(seen).toEqual(expected);
});

test("a Quick Access item that points to /ita shows on the Homepage and leads to the ITA landing", async ({
	page,
}) => {
	await withHomepageMenus(admin, { quickAccess: [{ label: "ITA", url: "/ita" }] }, async () => {
		await page.goto("/");
		const shortcut = homepageSection(page, HOMEPAGE_HEADINGS.quickAccess).getByRole("link", {
			name: "ITA",
		});
		await expect(shortcut).toHaveAttribute("href", "/ita");
		await shortcut.click();
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(LANDING.title);
	});
});

testAccessibilityAndReflow("the ITA landing, a fiscal year's page and a MOIT's page", () => [
	"/ita",
	`/ita/${NEWER}`,
	`/ita/${longTitle.slug}`,
	`/ita/${LONG_TITLE}`,
]);
