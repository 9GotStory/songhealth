// The Service catalog (#58; spec #51 "Public reads" (Services), `03` §7 and §14, `00` §8.1).
//
// A citizen finds a Service at /services, narrowed to a Service Category by a chip whose address
// keeps it, and opens each at its canonical /services/{slug} address. The page says in plain Thai
// who actually provides the Service, then the guidance that is set: channels, eligibility, steps,
// documents to prepare, contact and location, duration, fees and notes. Its external service link
// is marked as leaving the site and opens in a new tab. The related Documents follow in staff
// order, then the Health Services that offer it by name. Drafts, unpublished and trashed Services
// never show, and their addresses answer the site 404. The chips offer only the Service
// Categories that published Services carry, in label order (spec #174 "Public list filters").
//
// Both open on the light hero (Feature 021 #707; spec #692 "Services"). /services has it centred,
// with its lead, its chips and its two related links, then on white its Service cards, each with
// its Service Category as a label, and its pager. A Service's page has a chip for each of its
// Service Categories over its H1, its summary, and the hero's card with who provides it and its
// external link, then, white and the page's colour in turn, its guidance in one column,
// "เอกสารที่เกี่ยวข้อง" as file rows and "หน่วยบริการสุขภาพที่ให้บริการนี้" as the directory's rows (Product
// Owner, 2026-12-30: #707 comment 8216328912).
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness (third-party request guard, axe with the WCAG 2.2 AA tag set, desktop and 320 px
// widths). Fixtures are synthetic Services, Documents, Health Services and `service_category`
// terms, made through the native API the way the Admin makes them and removed afterwards. The
// runtime may hold other Services (the demo dataset, the Product Owner's own), so assertions look
// only at this suite's uniquely named fixtures.
//
// Platform behaviour relied on (emdash 1.1.0):
// - A Health Service create takes `references: { offered_services: [ids] }`, which links it from
//   the Service's child-side `offering_facilities` field too (src/api/handlers/relations.ts
//   writeReferenceSelection); the child side reads back in link order, not by name
//   (src/database/repositories/relation.ts getParentsPageById).
// - A reference target resolves only while it is published (src/references/resolve.ts).
// - A term made through the API takes the position after the last, and EmDash lists terms by
//   position (src/database/repositories/taxonomy.ts nextSortOrder, src/taxonomies/index.ts
//   loadTaxonomyTerms), so this suite's categories come back in the order it makes them.

import type { Locator, Page } from "@playwright/test";
import {
	createOwnedTerm,
	createSyntheticDocument,
	createSyntheticHealthService,
	createSyntheticService,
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
	type DraftFixture,
	type SyntheticPdf,
	type SyntheticTerm,
	createSyntheticDraft,
} from "./cms.helpers";
import {
	DESKTOP_VIEWPORT,
	HERO_WIDTHS,
	HOME_CRUMB,
	LONGEST_TITLE,
	LONGEST_TOPIC,
	MOBILE_VIEWPORT,
	PHONE_VIEWPORT,
	SECTION_CRUMBS,
	boxOf,
	chipsOf,
	chipsWith,
	drawingsShown,
	emptyStateAsSpecified,
	emptyStateShown,
	emptyViewAsSpecified,
	emptyViewShown,
	expect,
	expectBreadcrumb,
	expectNoAxeViolations,
	expectPreviewRenders,
	expectSiteNotFound,
	expectTextsWhole,
	expectVisibleFocusOnEveryStop,
	fluid,
	gutterAt,
	heroFormAsSpecified,
	heroFormOf,
	itemsPerRow,
	keepsEdge,
	lightsOf,
	linesOf,
	listMotion,
	listedItem,
	listedTitles,
	ownTitles,
	pressedView,
	settled,
	shownWhole,
	smallTargets,
	stopsMissed,
	textStyle,
	linkFacts,
	siteTitleParts,
	test,
	testAccessibilityAndReflow,
	tokenColor,
	waveAndNext,
	whileNonePublished,
	menuEntry,
	itemHeroAt,
	tokenShadow,
	drawingsPressed,
	AT_SONG,
	fileRowsAsSpecified,
	panelAsSpecified,
	unitRowsOf,
	unitRow,
	fileRowsLie,
	panelOf,
	roomUnderHero,
	shownBox,
	itemPageMotion,
	itemPageMotionAsSpecified,
	itemPageKeyboard,
	AT_SONG_MAP,
	shownAddress,
} from "./public.helpers";

/** The fixed number of Services a catalog page shows. */
const PAGE_SIZE = 12;

let admin: CmsActor;
let origin: string;
/** Synthetic terms this suite created, removed at the end. */
const ownedTerms: SyntheticTerm[] = [];

/** The lead of /services, under its heading. */
const SERVICES_LEAD =
	"บริการที่สำนักงานสาธารณสุขอำเภอสองให้บริการเอง ประสานให้ หรือแนะนำช่องทาง พร้อมผู้ให้บริการ ช่องทาง ขั้นตอน และเอกสารที่ต้องเตรียมก่อนไปรับบริการ";

/** /services' two related links under its chips, in order. */
const SERVICES_LEAD_LINKS = [
	["ค้นหาหน่วยบริการสุขภาพที่เกี่ยวข้อง", "/health-services"],
	["คู่มือและแบบฟอร์ม", "/documents"],
];

/** The name of the row of Service Categories, on the catalog and on a Service's page. */
const CATEGORIES_ROW = "หมวดบริการ";

/** The catalog's first chip, which leads to every Service. */
const ALL_CATEGORIES = "ทุกหมวด";

/** The drawings at the upper corners of the catalog's hero. */
const CATALOG_DRAWINGS = ["shield", "syringe"];

/** What /services shows when its Service Category matches nothing. */
const FILTERED_EMPTY = {
	words: "ไม่พบบริการในหมวดที่เลือก",
	label: "ดูบริการทั้งหมด",
	href: "/services",
};

/** A synthetic Service Category term, labelled in Thai so it reads like a real one. */
const createCategory = (label: string) =>
	createOwnedTerm(admin, "service_category", label, ownedTerms);

/** A synthetic Service draft (cms.helpers.ts createSyntheticService). */
const createService = (label: string, fields?: Parameters<typeof createSyntheticService>[2]) =>
	createSyntheticService(admin, label, fields);

/** Publish now. */
async function publish(collection: string, fixture: DraftFixture): Promise<void> {
	await publishEntryAt(admin, collection, fixture.id);
}

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
	origin = admin.baseUrl;
});

test.afterAll(() => removeSuiteFixtures(admin, { terms: ownedTerms }));

// First in the suite, while the runtime holds only its own Services: each is returned to draft for
// this test and published again at its own date.
test("with no published Service, /services opens on the centred hero with its two links and no row of Service Categories, over the empty state's card with its drawing and ยังไม่มีข้อมูลบริการ, with no way back, no card and no pager", async ({
	page,
}) => {
	test.setTimeout(90_000);
	await whileNonePublished(admin, "services", async () => {
		const response = await page.goto("/services");
		expect(response?.status(), "GET /services").toBe(200);
		const { categories, cards, pager, message, hero } = catalogParts(page);
		expect({
			form: await catalogForm(page),
			counts: [await categories.count(), await cards.count(), await pager.count()],
			related: await relatedLinks(page),
			...(await emptyStateShown(message, hero)),
		}).toEqual({
			form: catalogFormAt(1440, 4),
			counts: [0, 0, 0],
			related: SERVICES_LEAD_LINKS,
			...(await emptyStateAsSpecified(page, "ยังไม่มีข้อมูลบริการ", "care")),
		});
	});
});

/** The parts of the Service catalog, as the page shows them now. */
function catalogParts(page: Page) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	return {
		main,
		hero,
		title: hero.getByRole("heading", { level: 1, name: "บริการประชาชน", exact: true }),
		lead: hero.getByText(SERVICES_LEAD, { exact: true }),
		categories: hero.getByRole("navigation", { name: CATEGORIES_ROW, exact: true }),
		links: hero.getByRole("list").filter({
			has: page.getByRole("link", { name: SERVICES_LEAD_LINKS[0][0], exact: true }),
		}),
		cards: main.getByRole("article"),
		pager: page.getByRole("navigation", { name: "การแบ่งหน้า" }),
		message: main.getByTestId("empty-panel"),
	};
}

/** The words and the address of each link under the catalog's chips. */
const relatedLinks = (page: Page) =>
	catalogParts(page)
		.links.getByRole("link")
		.evaluateAll((links) =>
			links.map((link) => [link.textContent.trim(), link.getAttribute("href")]),
		);

/** How the catalog's hero lies as the page is laid out now. */
async function catalogForm(page: Page) {
	const { hero, title, lead, categories, links } = catalogParts(page);
	const breadcrumb = hero.getByRole("navigation", { name: "เส้นทางนำทาง" });
	const card = hero.locator("section");
	return heroFormOf(page, {
		hero,
		words: [breadcrumb, title, lead, categories, links],
		title,
		card,
	});
}

/** The catalog's hero of `words` parts in a window of `width`. */
const catalogFormAt = (width: number, words = 5) =>
	heroFormAsSpecified(width, { words, card: false, drawings: CATALOG_DRAWINGS });

/** The first chip of the catalog's Service Categories and those of `terms`: there are others. */
async function ownCategoryChips(page: Page, terms: readonly SyntheticTerm[]) {
	const chips = await chipsOf(catalogParts(page).categories);
	return chips.filter(
		({ label }, index) => index === 0 || terms.some((term) => term.label === label),
	);
}

/** Publish `count` Services of `category`, and give them in the catalog's order, by name. */
async function publishServices(
	label: string,
	count: number,
	category: SyntheticTerm,
	data?: Record<string, unknown>,
) {
	const published: DraftFixture[] = [];
	for (let index = 0; index < count; index += 1) {
		const service = await createService(`${label}-${index}`, {
			name: `กา ลำดับ ${String(index).padStart(2, "0")}`,
			taxonomies: { service_category: [category.slug] },
			...(data ? { data } : {}),
		});
		await publish("services", service);
		published.push(service);
	}
	return published;
}

/** The address of the catalog narrowed to `category`. */
const narrowedTo = ({ slug }: SyntheticTerm) => `/services?category=${slug}`;

test("/services lists only published Services by name, each with its summary and a link to its page", async ({
	page,
}) => {
	const summary = `${SYNTHETIC_FIXTURE_MARK} แจ้งเรื่องร้องเรียนการให้บริการของเจ้าหน้าที่`;
	// Thai order puts "ไก่" between "กา" and "ขา": a leading vowel sorts after its consonant.
	const first = await createService("listed-first", { name: "กา ร้องเรียน", data: { summary } });
	const middle = await createService("listed-middle", { name: "ไก่ เสนอแนะ" });
	const last = await createService("listed-last", { name: "ขา แจ้งปัญหาสุขภาพ" });
	const draft = await createService("draft", { name: "กา ฉบับร่าง" });
	const unpublished = await createService("unpublished", { name: "กา เลิกเผยแพร่" });
	const trashed = await createService("trashed", { name: "กา ถังขยะ" });
	// Published in reverse name order: the catalog orders by name, not by publication.
	for (const fixture of [last, middle, first, unpublished, trashed]) {
		await publish("services", fixture);
	}
	expect((await unpublishEntry(admin, "services", unpublished.id)).ok, "unpublish").toBe(true);
	expect((await trashEntry(admin, "services", trashed.id)).ok, "trash").toBe(true);

	const response = await page.goto("/services");
	expect(response?.status(), "GET /services").toBe(200);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("บริการประชาชน");
	await expect(menuEntry(page, "บริการประชาชน")).toHaveAttribute("aria-current", "page");
	await expectBreadcrumb(page, [HOME_CRUMB], "บริการประชาชน");

	expect(
		ownTitles(await listedTitles(page), [first, middle, last, draft, unpublished, trashed]),
		"published only, by name in Thai order",
	).toEqual([first.title, middle.title, last.title]);

	const card = listedItem(page, first.title);
	await expect(card.getByRole("link", { name: first.title })).toHaveAttribute(
		"href",
		`/services/${first.slug}`,
	);
	await expect(card).toContainText(summary);

	// Finding a Health Service is the directory, and guides and forms are Documents, not Services.
	const main = page.getByRole("main");
	for (const [name, href] of SERVICES_LEAD_LINKS) {
		await expect(main.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
	}
});

test("the catalog opens on the centred hero: its breadcrumb, H1, lead, Service Categories and two links one under another in the middle, with no label over the H1, a shield and a syringe at its top corners from 1,024 px that reach no word, and none below; its H1 is 52 px at most and its wave ends in the white under it", async ({
	page,
}) => {
	const category = await createCategory("ก หมวดบนหัวหน้า");
	await publishServices("hero", 1, category);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await page.goto("/services");
	const { hero, title } = catalogParts(page);
	const white = await tokenColor(page, "surface-base");
	seen.label = await page.getByRole("main").getByText("บริการ", { exact: true }).count();
	expected.label = 0;
	seen.wave = (await hero.count()) === 1 && (await waveAndNext(hero));
	expected.wave = { wave: white, whole: true, next: white };
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = {
			form: await catalogForm(page),
			size: (await title.count()) === 1 && Math.round((await textStyle(title)).size * 10),
		};
		expected[width] = {
			form: catalogFormAt(width),
			size: Math.round(fluid(width, 30, 0.044, 52) * 10),
		};
	}
	expect(seen).toEqual(expected);
});

test("the catalog's two links stand 16 px under the chips, 28 px apart on one row and, where they wrap, 4 px apart one under the other: semibold brand-dark words with a 2 px underline and a 16 px arrow-right, 44 px high; under the pointer the underline turns whole and, with motion allowed, the arrow moves 4 px", async ({
	page,
}) => {
	await publishServices("links", 1, await createCategory("ก หมวดเหนือลิงก์"));
	await page.goto("/services");
	const { categories, links } = catalogParts(page);
	const both = links.getByRole("link");
	const dark = await tokenColor(page, "brand-dark");
	const lie = async () => {
		if ((await both.count()) !== 2 || (await categories.count()) !== 1) return "a part is missing";
		const over = await boxOf(categories, "the chips");
		const [first, second] = [await boxOf(both.nth(0), "one"), await boxOf(both.nth(1), "two")];
		const row = Math.abs(second.y - first.y) < 1;
		return {
			under: Math.round(first.y - over.y - over.height),
			row,
			apart: Math.round(row ? second.x - first.x - first.width : second.y - first.y - first.height),
			high: [Math.round(first.height), Math.round(second.height)],
		};
	};
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const width of [1440, 1024, 768, 640, 375, 320]) {
		await page.setViewportSize({ width, height: 900 });
		const row = width >= 640;
		seen[width] = await lie();
		expected[width] = { under: 16, row, apart: row ? 28 : 4, high: [44, 44] };
	}
	await page.setViewportSize(DESKTOP_VIEWPORT);
	const look = () =>
		both.evaluateAll((all) =>
			all.map((link) => {
				const words = link.querySelector("span");
				const arrow = link.querySelector("svg.lucide-arrow-right");
				const style = getComputedStyle(link);
				return {
					colour: style.color,
					weight: style.fontWeight,
					line: words && getComputedStyle(words).borderBottomWidth,
					whole: words && getComputedStyle(words).borderBottomColor === style.color,
					arrow: arrow && [getComputedStyle(arrow).width, arrow.getAttribute("aria-hidden")],
					moved: arrow && getComputedStyle(arrow).translate,
				};
			}),
		);
	const still = { colour: dark, weight: "600", line: "2px", whole: false, arrow: ["16px", "true"] };
	await page.mouse.move(0, 0);
	seen.rest = await look();
	expected.rest = [
		{ ...still, moved: "none" },
		{ ...still, moved: "none" },
	];
	for (const [motion, moved] of [
		["reduce", "none"],
		["no-preference", "4px"],
	] as const) {
		await page.emulateMedia({ reducedMotion: motion });
		if ((await both.count()) === 2) await both.first().hover();
		const pointed = { ...still, whole: true, moved };
		expected[motion] = pointed;
		seen[motion] = await settled(async () => (await look())[0], pointed);
	}
	expect(seen).toEqual(expected);
});

/** The tokens of the Service cards' six tints, by a card's place (DESIGN.md §3.1). */
const TINTS = [
	"plain-visual-to",
	"sky",
	"peach",
	"procurement-border",
	"accent-warm",
	"sage",
] as const;

test("each Service is a Service card: its Service Category at 13 px in text-primary 2 px over its name, an H2, which alone names its one link, its whole summary at every width and the drawing of its icon name, care without one, on the tint of its place; one without a category or a summary shows its name alone", async ({
	page,
}) => {
	const category = await createCategory("ก หมวดของการ์ด");
	const summary = `${SYNTHETIC_FIXTURE_MARK} ${"สรุปบริการที่ยาวหลายบรรทัดและแสดงครบทุกความกว้าง ".repeat(5).trim()}`;
	const taxonomies = { service_category: [category.slug] };
	const full = await createService("card-full", {
		name: "กา ก",
		data: { summary, icon: "เข็มฉีดยา" },
		taxonomies,
	});
	const plain = await createService("card-plain", { name: "กา ข", taxonomies });
	// No category: it is on the whole catalog alone, first by its name.
	const bare = await createService("card-bare", { name: "กา กก", data: { icon: "ใบไม้" } });
	for (const service of [full, plain, bare]) await publish("services", service);
	const more = await publishServices("card-more", 5, category);

	await page.goto(narrowedTo(category));
	const { cards, main } = catalogParts(page);
	const grid = main.getByRole("list").filter({ has: page.getByRole("article") });
	const first = cards.first();
	const seen: Record<string, unknown> = {
		titles: await listedTitles(page),
		levels: await cards
			.getByRole("heading")
			.evaluateAll((all) => [...new Set(all.map((heading) => heading.localName))]),
		links: await first
			.getByRole("link")
			.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
		named: await first.getByRole("link", { name: full.title, exact: true }).count(),
		drawings: await drawingsShown(grid),
		tints: await cards
			.getByTestId("service-surface")
			.evaluateAll((all) =>
				all.map(
					(surface) =>
						/135deg[^,]*, (.+?\)) 0%/.exec(getComputedStyle(surface).backgroundImage)?.[1],
				),
			),
	};
	const tints = await Promise.all(TINTS.map((token) => tokenColor(page, token)));
	const expected: typeof seen = {
		titles: [full, plain, ...more].map(({ title }) => title),
		levels: ["h2"],
		links: [`/services/${full.slug}`],
		named: 1,
		drawings: { names: ["syringe", ...Array.from({ length: 6 }, () => "care")], hidden: true },
		tints: [...tints, tints[0]],
	};
	const ink = await tokenColor(page, "text-primary");
	for (const width of [1440, 1024, 640, 639, 375, 320]) {
		await page.setViewportSize({ width, height: 900 });
		const label = first.getByText(category.label, { exact: true });
		const shown = (await label.count()) === 1;
		const name = await boxOf(first.getByRole("heading"), "the name");
		const over = shown ? await boxOf(label, "the category") : undefined;
		const { size, colour } = shown
			? await textStyle(label)
			: { size: undefined, colour: undefined };
		seen[width] = {
			full: await linesOf(first),
			plain: await linesOf(cards.nth(1)),
			label: over && [size, colour, Math.round(name.y - over.y - over.height)],
		};
		expected[width] = {
			full: [category.label, full.title, summary],
			plain: [category.label, plain.title],
			label: [13, ink, 2],
		};
	}
	await page.goto("/services");
	const alone = listedItem(page, bare.title);
	seen.bare = [await linesOf(alone), await drawingsShown(alone)];
	expected.bare = [[bare.title], { names: ["leaf"], hidden: true }];
	expect(seen).toEqual(expected);
});

test("a Service of two Service Categories names its first, and in a view narrowed to either names the one chosen", async ({
	page,
}) => {
	const first = await createCategory("ก หมวดแรก");
	const second = await createCategory("ข หมวดที่สอง");
	const service = await createService("two-categories", {
		name: "กา",
		taxonomies: { service_category: [first.slug, second.slug] },
	});
	await publish("services", service);
	const seen: string[] = [];
	for (const path of ["/services", narrowedTo(first), narrowedTo(second)]) {
		await page.goto(path);
		seen.push((await linesOf(listedItem(page, service.title)))[0]);
	}
	expect(seen).toEqual([first, first, second].map(({ label }) => label));
});

/** The numbers of Services the catalog's grid is read with (spec #338 decision 13). */
const GRID_COUNTS = [1, 2, 3, 4, 12];

test("the catalog's cards go three to a row from 1,024 px, two from 640 px and one below, 12 px apart, 16 px from 768 px and 24 px from 1,100 px, all of a row as high, at one, two, three, four and twelve Services, with no rule for four; the section is white with the same room over and under them", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const category = await createCategory("ก หมวดตาราง");
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const { cards } = catalogParts(page);
	let published = 0;
	for (const count of GRID_COUNTS) {
		// The first of each batch has a summary, so a row holds cards of unequal words.
		const summary = "สรุปบริการสำหรับประชาชนที่ยาวกว่าหนึ่งบรรทัดของการ์ดหนึ่งใบ";
		for (; published < count; published += 1) {
			const service = await createService(`grid-${published}`, {
				name: `กา ${String(published).padStart(2, "0")}`,
				taxonomies: { service_category: [category.slug] },
				...(published % 3 === 0 ? { data: { summary } } : {}),
			});
			await publish("services", service);
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
		await page.goto(narrowedTo(category));
		await expect(cards).toHaveCount(count);
		for (const width of [1440, 1100, 1099, 1024, 1023, 768, 767, 640, 639, 375, 320]) {
			await page.setViewportSize({ width, height: 900 });
			const where = `${count} at ${width} px`;
			const rows = await itemsPerRow(cards);
			const boxes = await cards.evaluateAll((all) =>
				all.map((card) => {
					// The tinted surface, which a card that stretches alone would leave behind.
					const surface = card.querySelector('[data-testid="service-surface"]') ?? card;
					const { x, y, width, height } = surface.getBoundingClientRect();
					return { x, y, width, height };
				}),
			);
			const below = boxes[rows[0]];
			const section = await cards.first().evaluate((card) => {
				let part = card.parentElement!;
				while (!part.previousElementSibling?.matches('[data-testid="page-hero"]')) {
					if (!part.parentElement) return "no hero over the cards";
					part = part.parentElement;
				}
				const list = card.closest("ul")!.getBoundingClientRect();
				const box = part.getBoundingClientRect();
				return {
					ground: getComputedStyle(part).backgroundColor,
					rooms: [Math.round(list.top - box.top), Math.round(box.bottom - list.bottom)],
				};
			});
			seen[where] = {
				rows,
				across: rows[0] > 1 ? Math.round(boxes[1].x - boxes[0].x - boxes[0].width) : undefined,
				down: below ? Math.round(below.y - boxes[0].y - boxes[0].height) : undefined,
				alike: boxes
					.slice(0, rows[0])
					.every(({ height }) => Math.abs(height - boxes[0].height) < 1),
				section,
			};
			const perRow = width >= 1024 ? 3 : width >= 640 ? 2 : 1;
			const gap = width >= 1100 ? 24 : width >= 768 ? 16 : 12;
			const room = Math.round(fluid(width, 28, 0.04, 56));
			expected[where] = {
				rows: Array.from({ length: Math.ceil(count / perRow) }, (_, row) =>
					Math.min(perRow, count - row * perRow),
				),
				across: Math.min(perRow, count) > 1 ? gap : undefined,
				down: count > perRow ? gap : undefined,
				alike: true,
				section: { ground: await tokenColor(page, "surface-base"), rooms: [room, room] },
			};
		}
	}
	expect(seen).toEqual(expected);
});

test("/services offers ทุกหมวด and then a chip for each Service Category that published Services carry, in label order, each at its ?category= address, the one the address names chosen in brand-dark with white words; a category that no Service or only a draft carries is not offered, and an address naming one shows ไม่พบบริการในหมวดที่เลือก with no chip chosen; the form is gone", async ({
	page,
	browser,
}) => {
	// Made ร before บ, so EmDash lists them in that order, and the chips must offer them by label.
	const complaints = await createCategory("ร้องเรียน เสนอแนะ");
	const volunteers = await createCategory("บริการสำหรับ อสม.");
	const unused = await createCategory("หมวดที่ยังไม่มีบริการ");
	const draftOnly = await createCategory("หมวดที่มีแต่ฉบับร่าง");
	const own = [complaints, volunteers, unused, draftOnly];
	const complaint = await createService("filter-complaint", {
		name: "ก ร้องเรียนการให้บริการ",
		taxonomies: { service_category: [complaints.slug] },
	});
	const both = await createService("filter-both", {
		name: "ข ช่องทางรับเรื่อง",
		taxonomies: { service_category: [complaints.slug, volunteers.slug] },
	});
	const volunteer = await createService("filter-volunteer", {
		name: "ค ยืนยันสิทธิ อสม.",
		taxonomies: { service_category: [volunteers.slug] },
	});
	const all = [complaint, both, volunteer];
	for (const fixture of all) await publish("services", fixture);
	await createService("filter-draft", {
		name: "ง ร่างบริการ",
		taxonomies: { service_category: [draftOnly.slug] },
	});

	const offers = [
		[ALL_CATEGORIES, "/services"],
		[volunteers.label, narrowedTo(volunteers)],
		[complaints.label, narrowedTo(complaints)],
	] as const;
	const canonical = async (view: Page) =>
		view.locator('link[rel="canonical"]').getAttribute("href");
	await page.goto("/services");
	const { main, categories, cards, message, pager } = catalogParts(page);
	const seen: Record<string, unknown> = {
		controls: await main.locator("form, select, button").count(),
		// The row's name is for assistive technology alone.
		named: await categories.evaluateAll((rows) =>
			rows.map((row) => [row.getAttribute("aria-label"), row.querySelectorAll("span").length]),
		),
		whole: await ownCategoryChips(page, own),
	};
	const expected: typeof seen = {
		controls: 0,
		named: [[CATEGORIES_ROW, 0]],
		whole: await chipsWith(page, offers, ALL_CATEGORIES),
	};
	for (const [term, listed] of [
		[complaints, [complaint, both]],
		[volunteers, [both, volunteer]],
	] as const) {
		// A shared address reproduces the view in another browser.
		const context = await browser.newContext();
		try {
			const other = await context.newPage();
			await other.goto(narrowedTo(term));
			seen[term.label] = {
				chips: await ownCategoryChips(other, own),
				titles: ownTitles(await listedTitles(other), all),
				canonical: await canonical(other),
				links: await relatedLinks(other),
			};
			expected[term.label] = {
				chips: await chipsWith(page, offers, term.label),
				titles: listed.map(({ title }) => title),
				canonical: `${origin}${narrowedTo(term)}`,
				links: SERVICES_LEAD_LINKS,
			};
		} finally {
			await context.close();
		}
	}
	for (const slug of [unused.slug, draftOnly.slug, syntheticSlug("no-such-category")]) {
		const path = `/services?category=${slug}`;
		const { words, label, href } = FILTERED_EMPTY;
		const response = await page.goto(path);
		seen[path] = {
			status: response?.status(),
			chips: await ownCategoryChips(page, own),
			...(await emptyViewShown(page, { message, rows: cards, pager, words, label })),
		};
		expected[path] = {
			status: 200,
			chips: await chipsWith(page, offers, undefined),
			...(await emptyViewAsSpecified(page, href, "care")),
		};
	}
	expect(seen).toEqual(expected);
});

test("a narrowed catalog pages through with its Service Category kept in the address and its chip chosen", async ({
	page,
}) => {
	const category = await createCategory("หมวดแบ่งหน้า");
	const titles = (await publishServices("page", PAGE_SIZE + 1, category)).map(({ title }) => title);
	const chosen = () =>
		catalogParts(page).categories.locator('[aria-current="true"]').allTextContents();

	await page.goto(narrowedTo(category));
	expect(await listedTitles(page), "the first page").toEqual(titles.slice(0, PAGE_SIZE));
	const { pager } = catalogParts(page);
	await pager.getByRole("link", { name: "หน้าถัดไป" }).click();
	await expect(page).toHaveURL(`${narrowedTo(category)}&page=2`);
	expect(await listedTitles(page), "the second page").toEqual(titles.slice(PAGE_SIZE));
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}${narrowedTo(category)}&page=2`,
	);
	expect({
		chosen: (await chosen()).map((label) => label.trim()),
		form: await catalogForm(page),
		number: await pager.getByText("หน้า 2", { exact: true }).count(),
	}).toEqual({ chosen: [category.label], form: catalogFormAt(1440), number: 1 });
});

test("a page past the last of the catalog keeps the centred hero and shows ไม่พบบริการในหน้านี้ in the empty state's card, whose way back keeps the Service Category, with no pager", async ({
	page,
}) => {
	const category = await createCategory("ก หน้าเกิน");
	await publishServices("past", 1, category);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [path, back] of [
		["/services?page=10000", "/services"],
		[`${narrowedTo(category)}&page=2`, narrowedTo(category)],
	]) {
		const response = await page.goto(path);
		const { cards: rows, message, pager } = catalogParts(page);
		const words = "ไม่พบบริการในหน้านี้";
		const label = "กลับไปหน้าแรกของรายการ";
		seen[path] = {
			status: response?.status(),
			...(await emptyViewShown(page, { message, rows, pager, words, label })),
			form: await catalogForm(page),
		};
		expected[path] = {
			status: 200,
			...(await emptyViewAsSpecified(page, back, "care")),
			form: catalogFormAt(1440),
		};
	}
	expect(seen).toEqual(expected);
});

test("the catalog moves only when motion is allowed: its hero, its pager and an empty state show at once, each drawing plays one round, and a card below the window waits and shows as it comes in or takes the keyboard's focus; with reduced motion preferred, and on paper, nothing moves", async ({
	page,
}) => {
	await publishServices("motion", PAGE_SIZE + 1, await createCategory("ก เคลื่อนไหว"));
	const { hero, title, lead, categories, links, cards, pager, message } = catalogParts(page);
	const { seen, expected } = await listMotion(page, {
		path: "/services",
		hero,
		cards,
		atOnce: { title, lead, categories, links, pager },
		message,
		drawings: { card: CATALOG_DRAWINGS, centred: CATALOG_DRAWINGS },
	});
	expect(seen).toEqual(expected);
});

test("on the catalog the keyboard goes from the breadcrumb to the Service Categories, the two links, the cards and the pager, each stop's ring whole; every target is 44 px high and wide at least, and axe finds nothing at 375 and 1,440 px, on a first page, a narrowed one and an empty one", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const category = await createCategory("ก แป้นพิมพ์");
	await publishServices("keyboard", PAGE_SIZE + 1, category);
	const narrowed = narrowedTo(category);
	const small: string[] = [];
	for (const path of ["/services", narrowed, "/services?page=10000"]) {
		await page.goto(path);
		for (const viewport of [MOBILE_VIEWPORT, PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
			await page.setViewportSize(viewport);
			const where = `${path} at ${viewport.width} px`;
			await expectNoAxeViolations(page, where);
			await expectVisibleFocusOnEveryStop(page, where);
			small.push(
				...(await smallTargets(page.getByRole("main"))).map((name) => `${where}: ${name}`),
			);
		}
	}
	await page.goto(narrowed);
	const { categories, links, cards, pager } = catalogParts(page);
	await page.getByRole("navigation", { name: "เส้นทางนำทาง" }).getByRole("link").last().focus();
	const missed = await stopsMissed(page, [
		...(await categories.getByRole("link").all()),
		...(await links.getByRole("link").all()),
		...(await cards.getByRole("link").all()),
		pager.getByRole("link", { name: "หน้าถัดไป" }),
	]);
	const counts = [await categories.count(), await links.count(), await cards.count()];
	expect({ small, missed, counts }).toEqual({ small: [], missed: [], counts: [1, 1, PAGE_SIZE] });
});

test.describe("the catalog without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("it shows its hero and its cards, and a Service Category's chip, ทุกหมวด and the pager each open their view", async ({
		page,
	}) => {
		const category = await createCategory("ก ไม่ใช้สคริปต์");
		const items = await publishServices("no-js", PAGE_SIZE + 1, category);
		await page.goto("/services");
		const { lead, categories, cards, pager } = catalogParts(page);
		await expect(cards.first()).toBeVisible();
		const press = (row: Locator, name: string) => pressedView(row, name, items);
		expect([
			await lead.count(),
			await press(categories, category.label),
			await press(pager, "หน้าถัดไป"),
			(await press(categories, ALL_CATEGORIES))[0],
		]).toEqual([
			1,
			[narrowedTo(category), PAGE_SIZE],
			[`${narrowedTo(category)}&page=2`, 1],
			"/services",
		]);
	});
});

test("under forced colours each chip, card and button of the catalog keeps an edge, the chosen chip's thicker than another's, a card draws no tint, and the hero draws no light", async ({
	page,
}) => {
	const category = await createCategory("ก สีบังคับ");
	await publishServices("forced", PAGE_SIZE + 1, category);
	await page.emulateMedia({ forcedColors: "active" });
	await page.goto(narrowedTo(category));
	const { hero, categories, cards, pager, message } = catalogParts(page);
	const chip = (name: string) => categories.getByRole("link", { name, exact: true });
	const surface = cards.first().getByTestId("service-surface");
	const edgeWidths = (part: Locator) =>
		part.evaluateAll((all) => all.map((one) => getComputedStyle(one).borderTopWidth));
	const seen: Record<string, unknown> = {
		chosen: await keepsEdge(chip(category.label)),
		other: await keepsEdge(chip(ALL_CATEGORIES)),
		edges: [await edgeWidths(chip(category.label)), await edgeWidths(chip(ALL_CATEGORIES))],
		card: await keepsEdge(surface),
		tint: await surface.evaluateAll((all) =>
			all.map((one) => getComputedStyle(one).backgroundImage),
		),
		pager: await keepsEdge(pager.getByRole("link", { name: "หน้าถัดไป" })),
		lights: await lightsOf(hero),
	};
	await page.goto("/services?page=10000");
	seen.empty = [await keepsEdge(message), await keepsEdge(message.getByRole("link"))];
	expect(seen).toEqual({
		chosen: true,
		other: true,
		edges: [["3px"], ["1px"]],
		card: true,
		tint: ["none"],
		pager: true,
		lights: [],
		empty: [true, true],
	});
});

test("on the catalog every text is whole from 320 to 1,440 px with the longest name and category and a long summary, as it is, with SC 1.4.12's spacing and at a text size of 200%; the page never scrolls sideways, no name is held to a number of lines and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(240_000);
	const category = await createCategory(LONGEST_TOPIC);
	const summary = `${SYNTHETIC_FIXTURE_MARK} ${"สรุปบริการที่ยาว ".repeat(8)}https://example.invalid/services/annual-health-service-plan-of-the-district-2570.pdf`;
	for (let index = 0; index < 3; index += 1) {
		const service = await createService("whole", {
			name: LONGEST_TITLE,
			data: { summary },
			taxonomies: { service_category: [category.slug] },
		});
		await publish("services", service);
	}
	await expectTextsWhole({ page, playwright, baseURL }, [
		"/services",
		narrowedTo(category),
		"/services?page=10000",
	]);
});

/** The parts of a Service's page, as the page shows them now. */
function pageParts(page: Page) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	const card = hero.locator("section");
	const region = (name: string) => main.getByRole("region", { name, exact: true });
	return {
		main,
		hero,
		breadcrumb: hero.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		categories: hero.getByRole("navigation", { name: CATEGORIES_ROW, exact: true }),
		title: hero.getByRole("heading", { level: 1 }),
		summary: hero.locator("h1 ~ p"),
		// A Service has no row of facts beside its name, as a Health Service has.
		facts: hero.locator("dl:not(section dl)"),
		card,
		external: card.getByRole("link", { name: /^ไปยังเว็บไซต์ของบริการ/ }),
		note: card.getByText(/^ลิงก์นี้พาออกจากเว็บไซต์ของสำนักงานไปยัง /),
		region,
		documents: region(RELATED),
		offering: region(OFFERING),
	};
}

const RELATED = "เอกสารที่เกี่ยวข้อง";
const OFFERING = "หน่วยบริการสุขภาพที่ให้บริการนี้";
const pathOf = ({ slug }: { slug: string }) => `/services/${slug}`;
const marked = (words: string) => `${SYNTHETIC_FIXTURE_MARK} ${words}`;

/** The wording a Service page gives each ownership type: who actually provides it (`00` §8.1). */
const OWNERSHIP_WORDING = {
	direct: "สำนักงานสาธารณสุขอำเภอสองให้บริการเอง",
	coordinated: "สำนักงานสาธารณสุขอำเภอสองรับเรื่องและประสานให้ โดยมีหน่วยงานอื่นร่วมดำเนินการ",
	related_health_service:
		"หน่วยบริการสุขภาพที่เกี่ยวข้อง เช่น โรงพยาบาลหรือ รพ.สต. เป็นผู้ให้บริการ",
	external_digital: "หน่วยงานภายนอกให้บริการทางออนไลน์ เว็บไซต์นี้แนะนำช่องทางเข้าถึงเท่านั้น",
} as const;

test("a Service's page opens on the light hero: a chip for each Service Category, a link to its view with none chosen, 12 px over the name, the page's one H1, 44 px at most, and the summary with the line breaks staff typed under it; the card ผู้ให้บริการ at their right from 1,024 px and under them below it, with who actually provides it in plain Thai, the unit staff wrote and, for one given elsewhere, its button and the line naming the site; a card of the link alone is headed เว็บไซต์ของบริการ; with none of these there is no card, a category alone makes none, and the words stand in the middle; the Service's own drawing and a heart, or care where its own is the heart, reach no word; axe finds no violation in any of these at 375 and 1,440 px", async ({
	page,
}) => {
	test.setTimeout(240_000);
	const categories = [
		await createCategory("ก ตรวจคัดกรอง"),
		await createCategory("ข ขอข้อมูลสุขภาพ"),
	];
	const summary = marked("ตรวจคัดกรองโรคเรื้อรังตามสิทธิ\nที่หน่วยบริการสุขภาพในพื้นที่");
	const unit = marked("สำนักงานหลักประกันสุขภาพแห่งชาติ เขต 1 เชียงใหม่");
	const site = "https://www.example.go.th/service";
	const note = "ลิงก์นี้พาออกจากเว็บไซต์ของสำนักงานไปยัง www.example.go.th";
	const PROVIDER = "ผู้ให้บริการ";
	const cases: Array<{
		name: string;
		data: Record<string, unknown>;
		categories?: SyntheticTerm[];
		/** The card's heading, sentence and unit; no card without. */
		card?: { heading: string; says?: string; unit?: string; linked?: boolean };
		drawings: string[];
	}> = [
		{
			name: "the office's own, with two categories and a summary",
			data: { ownership_type: "direct", summary, icon: "เข็มฉีดยา" },
			categories,
			card: { heading: PROVIDER, says: OWNERSHIP_WORDING.direct },
			drawings: ["syringe", "heart"],
		},
		{
			name: "coordinated, with its unit, the heart its own drawing",
			data: { ownership_type: "coordinated", provider_text: unit, icon: "หัวใจและชีพจร" },
			categories: [categories[0]],
			card: { heading: PROVIDER, says: OWNERSHIP_WORDING.coordinated, unit },
			drawings: ["heart", "care"],
		},
		{
			name: "given by a Health Service",
			data: { ownership_type: "related_health_service" },
			card: { heading: PROVIDER, says: OWNERSHIP_WORDING.related_health_service },
			drawings: ["care", "heart"],
		},
		{
			name: "given elsewhere, with its unit and its address",
			data: {
				ownership_type: "external_digital",
				provider_text: unit,
				external_url: site,
				summary,
			},
			categories: [categories[0]],
			card: {
				heading: PROVIDER,
				says: OWNERSHIP_WORDING.external_digital,
				unit,
				linked: true,
			},
			drawings: ["care", "heart"],
		},
		{
			name: "a unit alone",
			data: { provider_text: unit },
			card: { heading: PROVIDER, unit },
			drawings: ["care", "heart"],
		},
		{
			name: "an address alone",
			data: { external_url: site },
			card: { heading: "เว็บไซต์ของบริการ", linked: true },
			drawings: ["care", "heart"],
		},
		{
			name: "a category and a summary alone",
			data: { summary, icon: "ใบไม้" },
			categories: [categories[1]],
			drawings: ["leaf", "heart"],
		},
		{ name: "its name alone", data: {}, drawings: ["care", "heart"] },
	];
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [index, item] of cases.entries()) {
		const own = item.categories ?? [];
		const service = await createService(`hero-page-${index}`, {
			data: item.data,
			taxonomies: { service_category: own.map(({ slug }) => slug) },
		});
		await publish("services", service);
		await page.goto(pathOf(service));
		const parts = pageParts(page);
		const { card, external, title } = parts;
		const words = async (part: Locator) =>
			(await part.allTextContents()).map((text) => text.replace(/\s+/g, " ").trim());
		seen[item.name] = {
			headings: await page.getByRole("heading", { level: 1 }).allInnerTexts(),
			chips: await chipsOf(parts.categories),
			summary: await parts.summary.evaluateAll((all) =>
				all.map((line) => (line as HTMLElement).innerText),
			),
			card: await words(card.getByRole("heading", { level: 2 })),
			named: item.card
				? await parts.hero.getByRole("region", { name: item.card.heading, exact: true }).count()
				: await card.count(),
			unit: [await words(card.locator("dt")), await words(card.locator("dd"))],
			said: await words(card.locator("p")),
			link: await external.evaluateAll((links) =>
				links.map((link) => [
					link.textContent.replace(/\s+/g, " ").trim(),
					link.getAttribute("href"),
					link.getAttribute("target"),
					link.getAttribute("rel"),
				]),
			),
		};
		const has = item.card;
		expected[item.name] = {
			headings: [service.title],
			chips: own.length
				? await chipsWith(
						page,
						own.map((term) => [term.label, narrowedTo(term)] as const),
						undefined,
					)
				: [],
			summary: item.data.summary ? [summary] : [],
			card: has ? [has.heading] : [],
			named: has ? 1 : 0,
			unit: has?.unit ? [["หน่วยงานผู้ให้บริการ"], [unit]] : [[], []],
			said: [...(has?.says ? [has.says] : []), ...(has?.linked ? [note] : [])],
			link: has?.linked
				? [["ไปยังเว็บไซต์ของบริการ (เว็บไซต์ภายนอก)(เปิดในแท็บใหม่)", site, "_blank", "noopener"]]
				: [],
		};
		for (const width of HERO_WIDTHS) {
			const where = `${item.name} at ${width} px`;
			const read = await itemHeroAt(page, width, {
				parts: { ...parts, label: parts.categories, title },
				under: item.data.summary ? [["summary", parts.summary, () => 8]] : [],
				labelled: own.length > 0,
				says: [],
				withCard: has !== undefined,
				drawings: item.drawings,
			});
			const last = await shownBox(item.data.summary ? parts.summary : title);
			const under = width < 1024 ? await shownBox(card) : undefined;
			seen[where] = {
				...read.seen,
				overCard: last && under && Math.round(under.y - last.y - last.height),
			};
			expected[where] = {
				...read.expected,
				overCard: has && width < 1024 ? Math.round(fluid(width, 36, 0.044, 46)) : undefined,
			};
			if (width === 375 || width === 1440) await expectNoAxeViolations(page, where);
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
		if (index === 0) {
			await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.services], service.title);
			await expect(menuEntry(page, "บริการประชาชน")).toHaveAttribute("aria-current", "true");
		}
	}
	expect(seen).toEqual(expected);
});

test("the card of a Service's page: white, radius 28, the lift shadow; its H2 at 22 px, 14 px under it the sentence at 600 in brand-dark, then หน่วยงานผู้ให้บริการ at 14 px over the unit, 16 px under a 1 px rule, then the button, a brand-dark pill 48 px high at least that turns brand-primary under the pointer, and 8 px under it the line naming the site at 14 px; the drawings at its corners take no press", async ({
	page,
}) => {
	const service = await createService("card-look", {
		data: {
			ownership_type: "external_digital",
			provider_text: marked("สำนักงานหลักประกันสุขภาพแห่งชาติ"),
			external_url: "https://www.example.go.th/service",
		},
	});
	await publish("services", service);
	await page.goto(pathOf(service));
	const { hero, card, external } = pageParts(page);
	const [white, dark, primary, quiet, ink, rule] = [
		await tokenColor(page, "surface-base"),
		await tokenColor(page, "brand-dark"),
		await tokenColor(page, "brand-primary"),
		await tokenColor(page, "text-secondary-on-soft"),
		await tokenColor(page, "text-primary"),
		await tokenColor(page, "border-default"),
	];
	const read = () =>
		card.evaluate((card) => {
			const [heading, says, list, term, unit, link] = ["h2", "p", "dl", "dt", "dd", "a"].map(
				(part) => card.querySelector(part),
			);
			const note = card.querySelector("a ~ p");
			if (!heading || !says || !list || !term || !unit || !link || !note)
				return "a part is missing";
			const px = (length: number) => Math.round(length);
			const box = (part: Element) => part.getBoundingClientRect();
			const look = getComputedStyle(card);
			const type = (part: Element) => {
				const { fontSize, fontWeight, color } = getComputedStyle(part);
				return [fontSize, fontWeight, color];
			};
			const [holder, line, pill] = [box(card), getComputedStyle(list), getComputedStyle(link)];
			return {
				card: [look.borderTopLeftRadius, look.backgroundColor, look.boxShadow],
				inside: [px(box(heading).left - holder.left), px(box(heading).top - holder.top)],
				after: px(holder.bottom - box(note).bottom),
				types: [heading, says, term, unit, link, note].map(type),
				apart: [px(box(says).top - box(heading).bottom), px(box(note).top - box(link).bottom)],
				rule: [line.borderTopWidth, line.borderTopColor, px(box(term).top - box(list).top)],
				order: [says, list, link, note].every(
					(part, index, all) => index === 0 || box(part).top >= box(all[index - 1]).bottom,
				),
				button: [pill.backgroundColor, pill.borderTopLeftRadius, box(link).height >= 47.5],
				within: box(link).right <= holder.right && box(link).left >= holder.left,
				// The arrow stands after the words, on the middle of their lines, however many they take.
				arrow: [...link.querySelectorAll("svg")].map((arrow) =>
					px(box(arrow).top + box(arrow).height / 2 - box(link).top - box(link).height / 2),
				),
			};
		});
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const lift = await tokenShadow(page, "lift");
	const specified = (width: number, pill = dark) => {
		const inside = Math.round(fluid(width, 16, 0.024, 28));
		return {
			card: ["28px", white, lift],
			inside: [inside, inside],
			after: Math.round(fluid(width, 40, 0.046, 64)),
			types: [
				["22px", "500", dark],
				["16px", "600", dark],
				["14px", "400", quiet],
				["16px", "400", ink],
				["16px", "600", white],
				["14px", "400", quiet],
			],
			apart: [14, 8],
			// The rule itself, then 16 px.
			rule: ["1px", rule, 17],
			order: true,
			button: [pill, "999px", true],
			within: true,
			arrow: [0],
		};
	};
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = (await card.count()) === 1 && (await read());
		expected[width] = specified(width);
	}
	await page.setViewportSize(DESKTOP_VIEWPORT);
	if ((await external.count()) === 1) await external.hover();
	await page.waitForTimeout(400);
	seen.hover = (await card.count()) === 1 && (await read());
	expected.hover = specified(DESKTOP_VIEWPORT.width, primary);
	seen.pressed = (await hero.count()) === 1 && new Set(await drawingsPressed(hero));
	expected.pressed = new Set([false]);
	expect(seen).toEqual(expected);
});

/** The guidance headings of a Service page, in the order the page gives them. */
const GUIDANCE_HEADINGS = [
	"ช่องทางรับบริการ",
	"คุณสมบัติและเงื่อนไข",
	"ขั้นตอนการรับบริการ",
	"เอกสารที่ต้องเตรียม",
	"สถานที่และช่องทางติดต่อ",
	"ระยะเวลาดำเนินการ",
	"ค่าธรรมเนียม",
	"หมายเหตุ",
];

test("a Service page shows each guidance field that is set, in order, with the line breaks staff typed, and leaves out the empty ones", async ({
	page,
}) => {
	const text = (name: string) => `${SYNTHETIC_FIXTURE_MARK} ${name}`;
	const notes = text("เก็บข้อมูลผู้ร้องเรียนเป็นความลับ\nและแจ้งผลเป็นหนังสือ");
	const full = await createService("guidance-full", {
		data: {
			summary: text("ร้องเรียนการปฏิบัติงานของเจ้าหน้าที่"),
			channels: [
				{ label: "ยื่นเรื่องด้วยตนเองที่สำนักงาน" },
				{ label: "โทรศัพท์ 054 000 000", url: "tel:054000000" },
				{ label: "ดาวน์โหลดแบบคำร้อง", url: "/documents" },
				{ label: "ส่งเรื่องทางออนไลน์", url: "/contact/feedback" },
			],
			eligibility: [portableTextBlock(text("ประชาชนทั่วไปที่ได้รับผลกระทบ"))],
			steps: [
				portableTextBlock(text("กรอกแบบคำร้อง")),
				portableTextBlock(text("ยื่นต่อเจ้าหน้าที่")),
			],
			required_documents_guidance: [portableTextBlock(text("สำเนาบัตรประจำตัวประชาชน"))],
			contact_location_guidance: [portableTextBlock(text("งานบริหารทั่วไป ชั้น 1"))],
			duration: text("ภายใน 15 วันทำการ"),
			fees: text("ไม่มีค่าธรรมเนียม"),
			notes,
		},
	});
	const minimal = await createService("guidance-minimal");
	await publish("services", full);
	await publish("services", minimal);

	await page.goto(`/services/${full.slug}`);
	const main = page.getByRole("main");
	await expect(main.getByText(text("ร้องเรียนการปฏิบัติงานของเจ้าหน้าที่"))).toBeVisible();
	await expect(main.getByRole("heading", { level: 2 })).toHaveText(GUIDANCE_HEADINGS);
	const section = (name: string) => main.getByRole("region", { name });

	const channels = section("ช่องทางรับบริการ").getByRole("listitem");
	await expect(channels).toHaveText([
		"ยื่นเรื่องด้วยตนเองที่สำนักงาน",
		"โทรศัพท์ 054 000 000",
		"ดาวน์โหลดแบบคำร้อง",
		"ส่งเรื่องทางออนไลน์",
	]);
	await expect(channels.nth(0).getByRole("link"), "a channel without a link").toHaveCount(0);
	const phone = channels.nth(1).getByRole("link", { name: "โทรศัพท์ 054 000 000" });
	await expect(phone).toHaveAttribute("href", "tel:054000000");
	await expect(phone, "a telephone number opens no new tab").not.toHaveAttribute("target");
	const onSite = channels.nth(2).getByRole("link", { name: "ดาวน์โหลดแบบคำร้อง", exact: true });
	await expect(onSite).toHaveAttribute("href", "/documents");
	await expect(onSite, "a link on this site opens no new tab").not.toHaveAttribute("target");

	// How ร้องเรียน reaches the feedback page (Product Owner, 2026-12-30: #707 comment 8216328912,
	// item 1).
	await channels.nth(3).getByRole("link", { name: "ส่งเรื่องทางออนไลน์", exact: true }).click();
	await expect(page).toHaveURL(`${origin}/contact/feedback`);
	await page.goBack();

	await expect(section("คุณสมบัติและเงื่อนไข")).toContainText(
		text("ประชาชนทั่วไปที่ได้รับผลกระทบ"),
	);
	await expect(section("ขั้นตอนการรับบริการ")).toContainText(text("กรอกแบบคำร้อง"));
	await expect(section("ขั้นตอนการรับบริการ")).toContainText(text("ยื่นต่อเจ้าหน้าที่"));
	await expect(section("เอกสารที่ต้องเตรียม")).toContainText(text("สำเนาบัตรประจำตัวประชาชน"));
	await expect(section("สถานที่และช่องทางติดต่อ")).toContainText(text("งานบริหารทั่วไป ชั้น 1"));
	await expect(section("ระยะเวลาดำเนินการ")).toContainText(text("ภายใน 15 วันทำการ"));
	await expect(section("ค่าธรรมเนียม")).toContainText(text("ไม่มีค่าธรรมเนียม"));
	expect(await section("หมายเหตุ").innerText(), "the line break staff typed").toContain(notes);

	await page.goto(`/services/${minimal.slug}`);
	await expect(main.getByRole("heading", { level: 1 })).toHaveText(minimal.title);
	await expect(main.getByRole("heading", { level: 2 }), "no empty guidance").toHaveCount(0);
	await expect(main.locator("dl"), "no empty details").toHaveCount(0);
	await expect(main.getByRole("link", { name: /เว็บไซต์ภายนอก/ })).toHaveCount(0);
});

test("the external service link and a channel on another website are marked as leaving the site and open with rel=noopener, while both at the site's own full address open in place unmarked", async ({
	page,
}) => {
	const service = await createService("external", {
		data: {
			ownership_type: "external_digital",
			external_url: "https://www.nhso.go.th/page/service",
			channels: [{ label: "ยื่นคำขอออนไลน์", url: "https://eservice.example.go.th/form" }],
		},
	});
	await publish("services", service);

	await page.goto(`/services/${service.slug}`);
	const main = page.getByRole("main");
	const external = main.getByRole("link", { name: /^ไปยังเว็บไซต์ของบริการ/ });
	await expect(external).toHaveAttribute("href", "https://www.nhso.go.th/page/service");
	await expect(external).toHaveAccessibleName(/เว็บไซต์ภายนอก/);
	await expect(external).toHaveAttribute("target", "_blank");
	await expect(external).toHaveAttribute("rel", "noopener");
	await expect(
		main.getByText("ลิงก์นี้พาออกจากเว็บไซต์ของสำนักงานไปยัง www.nhso.go.th"),
	).toBeVisible();

	const channel = main
		.getByRole("region", { name: "ช่องทางรับบริการ" })
		.getByRole("link", { name: /^ยื่นคำขอออนไลน์/ });
	await expect(channel).toHaveAttribute("href", "https://eservice.example.go.th/form");
	await expect(channel).toHaveAccessibleName(/เว็บไซต์ภายนอก/);
	await expect(channel).toHaveAttribute("target", "_blank");
	await expect(channel).toHaveAttribute("rel", "noopener");

	// The site's own full address is a link on this site (#610), read in one go and last.
	const own = await createService("external-own-address", {
		data: {
			ownership_type: "external_digital",
			external_url: `${origin}/contact`,
			channels: [{ label: "ติดต่อสำนักงาน", url: `${origin}/contact` }],
		},
	});
	await publish("services", own);
	await page.goto(`/services/${own.slug}`);
	const seen = {
		external: await linkFacts(main.getByRole("link", { name: /^ไปยังเว็บไซต์ของบริการ/ })),
		channel: await linkFacts(
			main
				.getByRole("region", { name: "ช่องทางรับบริการ" })
				.getByRole("link", { name: /^ติดต่อสำนักงาน/ }),
		),
		leavingNotes: await main.getByText(/^ลิงก์นี้พาออกจากเว็บไซต์ของสำนักงาน/).count(),
		// The same room under the card's last line as with a note, clear of the drawing (§9.7).
		room: await pageParts(page).card.evaluate((card) => {
			const { bottom } = card.querySelector("a")!.getBoundingClientRect();
			return Math.round(card.getBoundingClientRect().bottom - bottom);
		}),
	};
	expect(seen).toEqual({
		external: { href: `${origin}/contact`, text: "ไปยังเว็บไซต์ของบริการ", target: null },
		channel: { href: `${origin}/contact`, text: "ติดต่อสำนักงาน", target: null },
		leavingNotes: 0,
		room: 64,
	});
});

/** A synthetic Document draft with `file`. */
const createDocument = (label: string, file: SyntheticPdf) =>
	createSyntheticDocument(admin, label, { file });

/** A synthetic Health Service draft shown by `displayName`, offering `services`. */
const createHealthService = (
	label: string,
	displayName: string,
	{ data, services }: { data?: Record<string, unknown>; services?: string[] } = {},
) =>
	createSyntheticHealthService(admin, label, {
		displayName,
		data,
		...(services ? { references: { offered_services: services } } : {}),
	});

test("a Service page links its related Documents in staff order, each with its download, and the Health Services that offer it by name, each with เปิดแผนที่ when it has coordinates, leaving out drafts, unpublished and trashed ones", async ({
	page,
}) => {
	const file = await uploadSyntheticPdf(admin);
	const firstDocument = await createDocument("related-first", file);
	const secondDocument = await createDocument("related-second", file);
	const draftDocument = await createDocument("related-draft", file);
	const unpublishedDocument = await createDocument("related-unpublished", file);
	const trashedDocument = await createDocument("related-trashed", file);
	for (const document of [firstDocument, secondDocument, unpublishedDocument, trashedDocument]) {
		await publish("documents", document);
	}
	// Staff attach the second Document before the first: the page keeps that order.
	const service = await createService("related", {
		references: {
			documents: [
				secondDocument.id,
				draftDocument.id,
				unpublishedDocument.id,
				trashedDocument.id,
				firstDocument.id,
			],
		},
	});
	await publish("services", service);
	// "ข" links first and "ก" second: the page orders the offering side by name instead.
	const later = await createHealthService("offer-later", "ข รพ.สต.บ้านใต้", {
		data: { operational_status: "temporarily_closed" },
		services: [service.id],
	});
	const sooner = await createHealthService("offer-sooner", "ก โรงพยาบาลสอง", {
		data: AT_SONG,
		services: [service.id],
	});
	const hidden = await createHealthService("offer-draft", "ก ฉบับร่าง", { services: [service.id] });
	const unpublishedOffer = await createHealthService("offer-unpublished", "ก เลิกเผยแพร่", {
		services: [service.id],
	});
	const trashedOffer = await createHealthService("offer-trashed", "ก ถังขยะ", {
		services: [service.id],
	});
	for (const healthService of [later, sooner, unpublishedOffer, trashedOffer]) {
		await publish("health_services", healthService);
	}
	for (const [collection, fixture] of [
		["documents", unpublishedDocument],
		["health_services", unpublishedOffer],
	] as const) {
		expect((await unpublishEntry(admin, collection, fixture.id)).ok, "unpublish").toBe(true);
	}
	for (const [collection, fixture] of [
		["documents", trashedDocument],
		["health_services", trashedOffer],
	] as const) {
		expect((await trashEntry(admin, collection, fixture.id)).ok, "trash").toBe(true);
	}

	await page.goto(`/services/${service.slug}`);
	const main = page.getByRole("main");
	const documents = main.getByRole("region", { name: "เอกสารที่เกี่ยวข้อง" });
	await expect(documents.getByRole("heading", { level: 3 })).toHaveText([
		secondDocument.title,
		firstDocument.title,
	]);
	await expect(
		documents.getByRole("link", { name: firstDocument.title, exact: true }),
	).toHaveAttribute("href", `/documents/${firstDocument.slug}`);
	for (const hidden of [draftDocument, unpublishedDocument, trashedDocument]) {
		await expect(documents.getByText(hidden.title), "an unavailable Document").toHaveCount(0);
	}

	const offering = main.getByRole("region", { name: "หน่วยบริการสุขภาพที่ให้บริการนี้" });
	await expect(offering.getByRole("heading", { level: 3 })).toHaveText([sooner.title, later.title]);
	await expect(offering.getByRole("link", { name: sooner.title, exact: true })).toHaveAttribute(
		"href",
		`/health-services/${sooner.slug}`,
	);
	await expect(
		offering.getByRole("article").filter({ hasText: later.title }),
		"a temporarily closed Health Service says so in text",
	).toContainText("ปิดให้บริการชั่วคราว");
	for (const fixture of [hidden, unpublishedOffer, trashedOffer]) {
		await expect(offering.getByText(fixture.title), "an unavailable Health Service").toHaveCount(0);
	}
	expect((await page.content()).includes("ใกล้บ้าน"), 'a Service page never says "ใกล้บ้าน"').toBe(
		false,
	);

	// Each Document row has its download, named with the Document (#344; spec #338 decision 3), and
	// a Health Service with coordinates its map, named with the Health Service (decision 12).
	/** How many links of each row, in order, have an accessible name of `words` and its title. */
	const namedLinks = async (scope: Locator, words: string, fixtures: DraftFixture[]) => {
		const counts = [];
		for (const [index, fixture] of fixtures.entries()) {
			const name = new RegExp(`^${words} .*${RegExp.escape(fixture.title)}`);
			counts.push(await scope.getByRole("article").nth(index).getByRole("link", { name }).count());
		}
		return counts;
	};
	expect(
		{
			downloads: await namedLinks(documents, "ดาวน์โหลด", [secondDocument, firstDocument]),
			maps: await namedLinks(offering, "เปิดแผนที่", [sooner, later]),
		},
		"a download for each Document and a map for the Health Service with coordinates",
	).toEqual({ downloads: [1, 1], maps: [1, 0] });
});

/** The width of a part of a Service's page, and whether it stands in the middle of the window. */
const columnOf = (part: Locator) =>
	part.evaluate((part) => {
		const { left, right, width } = part.getBoundingClientRect();
		const shown = document.documentElement.clientWidth;
		return { middle: Math.abs(left - (shown - right)) <= 1, wide: Math.round(width) };
	});

/** What a part of a Service's page stands on: its ground, and the room over and under it. */
const bandOf = (region: Locator) =>
	region.evaluate((region) => {
		let band = region;
		while (getComputedStyle(band).backgroundColor === "rgba(0, 0, 0, 0)" && band.parentElement) {
			band = band.parentElement;
		}
		const [outer, inner] = [band, band.firstElementChild!].map((part) =>
			part.getBoundingClientRect(),
		);
		return {
			ground: getComputedStyle(band).backgroundColor,
			rooms: [Math.round(inner.top - outer.top), Math.round(outer.bottom - inner.bottom)],
		};
	});

test("under the hero of a Service's page its guidance, its related Documents and the Health Services that offer it stand each in a section of its own, white and the page's tint in turn over those the page has, white first, each in one column in the middle, 960 px wide at most: the guidance with its parts 32 px apart under H2s in text-h3 brand-dark; the Documents as file rows, white on the tint and on the tint's colour on white; the Health Services as the directory's rows in one white panel, with an edge on white and the soft shadow on the tint, under หน่วยบริการทั้งหมด to the whole directory; each heading is the name alone; a page with none of them ends with its hero and 56 px", async ({
	page,
}) => {
	test.setTimeout(180_000);
	const file = await uploadSyntheticPdf(admin);
	const documents = [
		await createDocument("band-first", file),
		await createDocument("band-second", file),
	];
	for (const document of documents) await publish("documents", document);
	const make = async (label: string, guided: boolean, filed: boolean, offered: boolean) => {
		const service = await createService(`band-${label}`, {
			data: guided
				? {
						channels: [{ label: "ติดต่อหน่วยบริการสุขภาพที่ให้บริการด้วยตนเอง" }],
						steps: [portableTextBlock(marked("นำบัตรประจำตัวประชาชนไปที่หน่วยบริการ"))],
						fees: marked("ไม่มีค่าธรรมเนียม"),
					}
				: {},
			...(filed ? { references: { documents: documents.map(({ id }) => id) } } : {}),
		});
		await publish("services", service);
		return { service, guided, filed, offered };
	};
	const cases = [
		await make("all", true, true, true),
		await make("no-documents", true, false, true),
		await make("no-guidance", false, true, true),
		await make("offered", false, false, true),
		await make("filed", false, true, false),
		await make("bare", false, false, false),
	];
	const services = cases.filter(({ offered }) => offered).map(({ service }) => service.id);
	const mapped = await createHealthService("band-mapped", "ก รพ.สต.มีแผนที่", {
		data: AT_SONG,
		services,
	});
	const closed = await createHealthService("band-closed", "ข รพ.สต.ปิดอยู่", {
		data: { operational_status: "temporarily_closed" },
		services,
	});
	for (const unit of [mapped, closed]) await publish("health_services", unit);

	await page.goto("/services");
	const [white, tint, dark] = [
		await tokenColor(page, "surface-base"),
		await tokenColor(page, "bg-page"),
		await tokenColor(page, "brand-dark"),
	];
	const rowsOn = {
		white: await fileRowsAsSpecified(page, { onWhite: true }),
		tint: await fileRowsAsSpecified(page, { onWhite: false }),
	};
	const panelOn = {
		white: await panelAsSpecified(page, 2, { onWhite: true }),
		tint: await panelAsSpecified(page, 2),
	};
	const parts = pageParts(page);
	const { main, hero, documents: related, offering } = parts;
	const guidance = ["ช่องทางรับบริการ", "ขั้นตอนการรับบริการ", "ค่าธรรมเนียม"];
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const { service, guided, filed, offered } of cases) {
		await page.goto(pathOf(service));
		const grounds = ["white", "tint", "white"] as const;
		const place = { related: guided ? 1 : 0, offering: Number(guided) + Number(filed) };
		seen[service.title] = {
			headings: await main.getByRole("heading", { level: 2 }).allInnerTexts(),
			labels: await main.getByText(/^\s*(เอกสารเผยแพร่|หน่วยบริการ|บริการ)\s*$/).count(),
			// A hospital stands in each row's tile alone, and no folder over the Documents.
			icons: [
				await main.locator("svg.lucide-hospital").count(),
				await main.locator("svg.lucide-folder-open").count(),
			],
			list: await offering
				.getByRole("link", { name: "หน่วยบริการทั้งหมด", exact: true })
				.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
			rows: await unitRowsOf(offering.getByRole("article")),
		};
		expected[service.title] = {
			headings: [
				...(guided ? guidance : []),
				...(filed ? [RELATED] : []),
				...(offered ? [OFFERING] : []),
			],
			labels: 0,
			icons: [offered ? 2 : 0, 0],
			list: offered ? ["/health-services"] : [],
			rows: offered
				? [
						unitRow(mapped, { level: "h3", under: [mapped.officialName], map: true }),
						unitRow(closed, {
							level: "h3",
							under: ["ปิดให้บริการชั่วคราว", closed.officialName],
						}),
					]
				: [],
		};
		for (const width of [320, 639, 640, 1023, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const where = `${service.title} at ${width} px`;
			const room = Math.round(fluid(width, 28, 0.04, 56));
			const wave = guided || filed || offered ? white : tint;
			const inMiddle = { middle: true, wide: Math.min(960, width - 2 * gutterAt(width)) };
			const read: Record<string, unknown> = {
				wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
			};
			const specified: typeof read = { wave: { wave, whole: true, next: wave } };
			if (guided) {
				const column = parts.region(guidance[0]).locator("xpath=..");
				read.guidance = {
					...(await bandOf(parts.region(guidance[0]))),
					column: await columnOf(column),
					apart: await column.evaluate((column) => {
						const sections = [...column.children].map((part) => part.getBoundingClientRect());
						return sections.slice(1).map((box, at) => Math.round(box.top - sections[at].bottom));
					}),
					heading: await parts
						.region(guidance[0])
						.getByRole("heading")
						.evaluate((heading) => {
							const { fontSize, fontWeight, color } = getComputedStyle(heading);
							return [fontSize, fontWeight, color];
						}),
					// A channel, a field of rich text and one of plain text.
					text: await column.locator("li, p").evaluateAll((all) => [
						...new Set(
							all.map((part) => {
								const { fontSize, lineHeight } = getComputedStyle(part);
								return `${fontSize} / ${lineHeight}`;
							}),
						),
					]),
				};
				specified.guidance = {
					ground: white,
					rooms: [Math.round(fluid(width, 12, 0.02, 28)), room],
					column: inMiddle,
					apart: [32, 32],
					heading: ["24px", "600", dark],
					text: ["18px / 30px"],
				};
			}
			if (filed) {
				const ground = grounds[place.related];
				read.related = (await related.count()) === 1 && {
					...(await bandOf(related)),
					column: await columnOf(related.getByRole("list")),
					rows: await fileRowsLie(related),
				};
				specified.related = {
					ground: ground === "white" ? white : tint,
					rooms: [room, room],
					column: inMiddle,
					rows: rowsOn[ground](width),
				};
			}
			if (offered) {
				const ground = grounds[place.offering];
				read.offering = (await offering.count()) === 1 && {
					...(await bandOf(offering)),
					column: await columnOf(offering.getByRole("list")),
					panel: await panelOf(offering.getByRole("list")),
				};
				specified.offering = {
					ground: ground === "white" ? white : tint,
					rooms: [room, room],
					column: inMiddle,
					panel: panelOn[ground],
				};
			}
			seen[where] = read;
			expected[where] = specified;
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
	// A window this low leaves no room under the hero by itself.
	await page.setViewportSize({ width: 1440, height: 300 });
	await page.goto(pathOf(cases.at(-1)!.service));
	seen.room = (await hero.count()) === 1 && (await roomUnderHero(page));
	expected.room = 56;
	expect(seen).toEqual(expected);
});

/**
 * A Service given elsewhere with every part: two Service Categories, its unit and address,
 * guidance, two Documents, and a Health Service with a map position and one closed for now.
 */
async function publishWhole(label: string, name?: string) {
	const categories = [
		await createCategory(name ? LONGEST_TOPIC : "ก ตรวจคัดกรอง"),
		await createCategory("ข ขอข้อมูลสุขภาพ"),
	];
	const file = await uploadSyntheticPdf(admin);
	const documents: DraftFixture[] = [];
	for (const part of ["first", "second"]) {
		const document = await createSyntheticDraft(
			admin,
			"documents",
			name ?? "เอกสาร",
			`${label}-${part}`,
			{ data: { file: file.value } },
		);
		await publish("documents", document);
		documents.push(document);
	}
	const make = async (part: string, data: Record<string, unknown>) => {
		const service = await createService(`${label}-${part}`, {
			...(name ? { name } : {}),
			data: {
				summary: marked(name ?? "ตรวจสอบสิทธิและลงทะเบียน"),
				channels: [
					{ label: name ?? "ยื่นคำขอออนไลน์", url: "https://eservice.example.go.th/form" },
				],
				steps: [portableTextBlock(marked(name ?? "กรอกแบบคำขอ"))],
				fees: marked("ไม่มีค่าธรรมเนียม"),
				...data,
			},
			taxonomies: { service_category: categories.map(({ slug }) => slug) },
			references: { documents: documents.map(({ id }) => id) },
		});
		await publish("services", service);
		return service;
	};
	const own = await make("own", {
		ownership_type: "external_digital",
		provider_text: marked(name ?? "สำนักงานหลักประกันสุขภาพแห่งชาติ"),
		external_url:
			"https://annual-health-service-registration-of-the-whole-district.example.go.th/service",
	});
	const cardless = await make("cardless", {});
	const services = [own.id, cardless.id];
	const mapped = await createHealthService(`${label}-a`, name ?? "ก รพ.สต.มีแผนที่", {
		data: AT_SONG,
		services,
	});
	const linked = await createHealthService(`${label}-b`, name ?? "ข รพ.สต.ไม่มีแผนที่", {
		data: { operational_status: "temporarily_closed" },
		services,
	});
	for (const unit of [mapped, linked]) await publish("health_services", unit);
	return {
		own,
		path: pathOf(own),
		cardless,
		categories,
		documents,
		file: `/_emdash/api/media/file/${file.storageKey}`,
		mapped,
		linked,
	};
}

test("nothing of a Service's page waits as it opens, its hero, its card, its guidance and its two lists alike, and the drawings of its card play one round; with reduced motion preferred, and on paper, nothing moves; under forced colours a chip, the card, its button, a file row, its tile and button, the panel and a row's tile keep an edge", async ({
	page,
}) => {
	const { path } = await publishWhole("page-motion");
	const { hero, categories, title, summary, card, region, documents, offering } = pageParts(page);
	const file = documents.getByRole("article").first();
	const unit = offering.getByRole("article").first();
	const parts = [
		categories,
		title,
		summary,
		card,
		region("ช่องทางรับบริการ"),
		documents,
		file,
		offering,
		offering.getByRole("list"),
	];
	const motion = await itemPageMotion(page, path, { hero, parts });
	await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
	await page.goto(path);
	const edges: unknown[] = [];
	for (const part of [
		categories.getByRole("link").first(),
		card,
		card.getByRole("link"),
		file,
		file.getByTestId("file-kind"),
		file.getByRole("link", { name: /^ดาวน์โหลด / }),
		offering.getByRole("list"),
		unit.locator("svg.lucide-hospital").locator("xpath=.."),
	]) {
		edges.push(await keepsEdge(part));
	}
	const { still, paper, atOnce, drawings } = itemPageMotionAsSpecified(
		["care", "heart"],
		parts.length,
	);
	expect({ ...motion, edges, lights: await lightsOf(hero) }).toEqual({
		still,
		paper,
		atOnce,
		drawings,
		edges: Array(8).fill(true),
		lights: [],
	});
});

test("on a Service's page the keyboard goes from the breadcrumb to its Service Categories, its website, a channel, each Document's title and download, the directory and each Health Service, each ring whole and through no text, and every target is 44 px high and wide at least at 320, 375, 1,023 and 1,440 px", async ({
	page,
}) => {
	const { path, categories, documents, file, mapped, linked } = await publishWhole("page-keyboard");
	await page.goto(path);
	const { main, hero, breadcrumb, region, documents: related, offering } = pageParts(page);
	expect(
		await itemPageKeyboard(page, {
			main,
			breadcrumb,
			parts: [hero, region("ช่องทางรับบริการ"), related, offering],
			stops: 12,
		}),
	).toEqual({
		order: [
			...categories.map(narrowedTo),
			"https://annual-health-service-registration-of-the-whole-district.example.go.th/service",
			"https://eservice.example.go.th/form",
			...documents.flatMap(({ slug }) => [`/documents/${slug}`, file]),
			"/health-services",
			`/health-services/${mapped.slug}`,
			AT_SONG_MAP,
			`/health-services/${linked.slug}`,
		],
		small: [[], [], [], []],
		crossed: [],
	});
});

test("on a Service's page every text is whole from 320 to 1,440 px with the longest name, category, unit, website and channel, for its Documents and Health Services too, with its card and without, as it is, with SC 1.4.12's spacing and at a text size of 200%; the page never scrolls sideways, no name is held to a number of lines and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(240_000);
	const { path, cardless } = await publishWhole("page-whole", LONGEST_TITLE);
	await expectTextsWhole({ page, playwright, baseURL }, [path, pathOf(cardless)]);
});

test.describe("a Service's page without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("it shows whole, and a Service Category, a Document's title, the directory's link, a name beside a map link and a row that is one link each open their page", async ({
		page,
	}) => {
		const { path, categories, documents, mapped, linked } = await publishWhole("page-no-js");
		const parts = pageParts(page);
		const { offering } = parts;
		await page.goto(path);
		const shown: boolean[] = [];
		for (const part of [
			parts.categories,
			parts.card,
			parts.region("ช่องทางรับบริการ"),
			parts.documents,
			offering,
		]) {
			if ((await part.count()) === 1) await part.scrollIntoViewIfNeeded();
			shown.push((await part.count()) === 1 && (await shownWhole(part)));
		}
		const opened: string[] = [];
		for (const link of [
			parts.categories.getByRole("link").first(),
			parts.documents.getByRole("article").first().getByRole("heading").getByRole("link"),
			offering.getByRole("link", { name: "หน่วยบริการทั้งหมด", exact: true }),
			offering.getByRole("article").first().getByRole("heading").getByRole("link"),
			offering.getByRole("article").last().getByRole("link"),
		]) {
			await page.goto(path);
			if ((await link.count()) === 1) await link.click();
			opened.push(shownAddress(page));
		}
		expect({ shown, opened }).toEqual({
			shown: Array(5).fill(true),
			opened: [
				narrowedTo(categories[0]),
				`/documents/${documents[0].slug}`,
				"/health-services",
				`/health-services/${mapped.slug}`,
				`/health-services/${linked.slug}`,
			],
		});
	});
});

test("a draft, unpublished or trashed Service answers the site 404, and a signed preview renders a draft", async ({
	page,
}) => {
	const draft = await createService("hidden-draft");
	const unpublished = await createService("hidden-unpublished");
	const trashed = await createService("hidden-trashed");
	await publish("services", unpublished);
	await publish("services", trashed);
	expect((await unpublishEntry(admin, "services", unpublished.id)).ok, "unpublish").toBe(true);
	expect((await trashEntry(admin, "services", trashed.id)).ok, "trash").toBe(true);
	for (const fixture of [draft, unpublished, trashed]) {
		await expectSiteNotFound(page, `/services/${fixture.slug}`, fixture.title);
	}

	await expectPreviewRenders(page, admin, "services", draft, `/services/${draft.slug}`);
});

test("the Service pages carry their title, description, absolute canonical address and OG tags, with the SEO fields first", async ({
	page,
}) => {
	const { siteTitle, separator } = await siteTitleParts(admin);
	const meta = (selector: string) => page.locator(selector).first();
	const summary = `${SYNTHETIC_FIXTURE_MARK} สรุปบริการสำหรับคำอธิบายหน้า`;
	const summarised = await createService("seo-summary", { data: { summary } });
	const seoTitle = `${SYNTHETIC_FIXTURE_MARK} ชื่อบริการสำหรับเครื่องมือค้นหา`;
	const seoDescription = `${SYNTHETIC_FIXTURE_MARK} คำอธิบายบริการจากช่อง SEO`;
	const tuned = await createService("seo-tuned", {
		data: { summary },
		seo: { title: seoTitle, description: seoDescription },
	});
	for (const fixture of [summarised, tuned]) await publish("services", fixture);

	await page.goto(`/services/${summarised.slug}`);
	await expect(page).toHaveTitle(`${summarised.title}${separator}${siteTitle}`);
	await expect(meta('meta[name="description"]')).toHaveAttribute("content", summary);
	await expect(meta('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}/services/${summarised.slug}`,
	);
	await expect(meta('meta[property="og:title"]')).toHaveAttribute("content", summarised.title);
	await expect(meta('meta[name="robots"]')).toHaveCount(0);

	await page.goto(`/services/${tuned.slug}`);
	await expect(page).toHaveTitle(`${seoTitle}${separator}${siteTitle}`);
	await expect(meta('meta[name="description"]')).toHaveAttribute("content", seoDescription);

	await page.goto("/services?page=1");
	await expect(page).toHaveTitle(`บริการประชาชน${separator}${siteTitle}`);
	await expect(meta('meta[name="description"]')).toHaveAttribute("content", /.+/);
	await expect(meta('link[rel="canonical"]')).toHaveAttribute("href", `${origin}/services`);
});

test.describe("accessibility and reflow", () => {
	let paths: string[];

	test.beforeAll(async () => {
		const category = await createCategory("แจ้งปัญหาสุขภาพ");
		const file = await uploadSyntheticPdf(admin);
		const document = await createDocument("a11y", file);
		await publish("documents", document);
		const detailed = await createService("a11y", {
			name: "แจ้งปัญหาผลิตภัณฑ์สุขภาพ",
			data: {
				summary: `${SYNTHETIC_FIXTURE_MARK} แจ้งผลิตภัณฑ์สุขภาพที่ไม่ปลอดภัยหรือโฆษณาเกินจริง`,
				ownership_type: "coordinated",
				provider_text: `${SYNTHETIC_FIXTURE_MARK} สำนักงานสาธารณสุขจังหวัดแพร่`,
				channels: [
					{ label: "ยื่นเรื่องด้วยตนเองที่สำนักงาน" },
					{ label: "แจ้งทางออนไลน์", url: "https://www.example.go.th/report" },
				],
				steps: [portableTextBlock(`${SYNTHETIC_FIXTURE_MARK} แจ้งรายละเอียดผลิตภัณฑ์`)],
				duration: `${SYNTHETIC_FIXTURE_MARK} ภายใน 7 วันทำการ`,
				external_url: "https://www.example.go.th/service",
			},
			taxonomies: { service_category: [category.slug] },
			references: { documents: [document.id] },
		});
		await publish("services", detailed);
		const offering = await createHealthService("a11y", "รพ.สต.บ้านกลาง", {
			data: { ...AT_SONG, operational_status: "temporarily_closed" },
			services: [detailed.id],
		});
		await publish("health_services", offering);
		const minimal = await createService("a11y-minimal");
		await publish("services", minimal);
		paths = [
			"/services",
			`/services?category=${category.slug}`,
			`/services?category=${syntheticSlug("no-such-category")}`,
			`/services/${detailed.slug}`,
			`/services/${minimal.slug}`,
		];
	});

	testAccessibilityAndReflow("the Service pages", () => paths);
});
