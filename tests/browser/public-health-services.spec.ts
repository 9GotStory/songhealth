// The Health Service Directory and a Health Service's page (#57; spec #51 "Public reads" (Health
// Service Directory) and "Maps", `03` §8; Feature 021 #706: spec #692 "Health Services").
//
// A citizen finds a related Health Service at /health-services, filtered by Area and by name with
// the filters kept in the address, and opens each at its canonical /health-services/{slug} address
// to read its names, type, code, affiliation, operational status, Area, address, opening hours,
// public contact, the Services it offers in staff order and the others of its first Area. A
// temporarily closed or inactive Health Service says so in text. "เปิดแผนที่" links out to a map app
// by the coordinates; no page embeds a map. Drafts, unpublished and trashed Health Services never
// show, and their addresses answer the site 404.
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness (third-party request guard, axe with the WCAG 2.2 AA tag set, desktop and 320 px
// widths). Fixtures are synthetic Health Services and Services with synthetic `area` and
// `facility_type` terms, made through the native API the way the Admin makes them and removed
// afterwards. The runtime may hold other Health Services (the demo dataset, the Product Owner's
// own), so assertions look only at this suite's uniquely named fixtures, or at a list where every
// other one is a draft for the test.
//
// Platform behaviour relied on (emdash 1.1.0):
// - A create takes `references: { offered_services: [ids] }` and keeps them in the order given,
//   which a reference page returns (src/references/staged.ts, src/references/resolve.ts).
// - A reference target resolves only while it is published (src/references/resolve.ts).
// - An entry's terms come in the order of their labels (docs/agents/emdash-1.1.0.md).

import {
	createOwnedTerm,
	createSyntheticHealthService,
	createSyntheticService,
	devAdminActor,
	listPublishedEntries,
	publishEntryAt,
	removeSuiteFixtures,
	SYNTHETIC_FIXTURE_MARK,
	syntheticSlug,
	trashEntry,
	unpublishEntry,
	type CmsActor,
	type DraftFixture,
	type SyntheticTerm,
} from "./cms.helpers";
import type { Locator, Page } from "@playwright/test";
import {
	DESKTOP_VIEWPORT,
	HERO_WIDTHS,
	HOME_CRUMB,
	LONGEST_TITLE,
	LONGEST_TOPIC,
	MOBILE_VIEWPORT,
	PHONE_VIEWPORT,
	SECTION_CRUMBS,
	SHOWN_BY_FOCUS_ALONE,
	dateTileRowAnswers,
	drawingRounds,
	drawingsPressed,
	drawingsShown,
	emptyStateAsSpecified,
	emptyStateShown,
	emptyViewAsSpecified,
	emptyViewShown,
	entersAfter,
	expect,
	expectBreadcrumb,
	expectFocusRingWhole,
	expectNoAxeViolations,
	expectPreviewRenders,
	expectSiteNotFound,
	expectTextsWhole,
	expectVisibleFocusOnEveryStop,
	fluid,
	heldBack,
	heroFactsAsSpecified,
	heroFactsForm,
	heroFormAsSpecified,
	heroFormOf,
	heroLabelAsSpecified,
	heroPills,
	heroStatusAsSpecified,
	itemHeroAt,
	itemPageKeyboard,
	itemPageMotion,
	itemPageMotionAsSpecified,
	itemsPerRow,
	keepsEdge,
	lightsOf,
	linkCoversRow,
	listedItem,
	listedTitles,
	menuEntry,
	ownTitles,
	pageDrawn,
	pressLowerCorner,
	pressOpens,
	pressedView,
	roomUnderHero,
	roundsOf,
	shownAddress,
	shownBox,
	shownWhole,
	siteTitleParts,
	smallTargets,
	stopsMissed,
	test,
	testAccessibilityAndReflow,
	textStyle,
	tokenColor,
	tokenShadow,
	waveAndNext,
	whileNonePublished,
	withLargeText,
} from "./public.helpers";

/** The fixed number of Health Services a list page shows. */
const PAGE_SIZE = 20;

const DIRECTORY_TITLE = "หน่วยบริการสุขภาพที่เกี่ยวข้อง";
/** The lead of /health-services, under its heading. */
const DIRECTORY_LEAD =
	"ค้นหาโรงพยาบาล รพ.สต. และหน่วยบริการสุขภาพอื่นที่เกี่ยวข้องกับอำเภอสอง ตามพื้นที่รับผิดชอบหรือชื่อ พร้อมที่อยู่ เวลาทำการ ช่องทางติดต่อ และลิงก์เปิดแผนที่";

/** The drawings of both pages' heroes, at a card's corners or beside the centred words. */
const DRAWINGS = ["station", "heart"];

const CLOSED = "ปิดให้บริการชั่วคราว";
const INACTIVE = "ไม่เปิดให้บริการแล้ว";

let admin: CmsActor;
let origin: string;
/** Synthetic terms this suite created, removed at the end. */
const ownedTerms: SyntheticTerm[] = [];

/** A synthetic term of `taxonomy`, labelled in Thai so it reads like a real one. */
const createTerm = (taxonomy: string, label: string) =>
	createOwnedTerm(admin, taxonomy, label, ownedTerms);

type HealthServiceFields = Parameters<typeof createSyntheticHealthService>[2];

/** A synthetic Health Service draft (cms.helpers.ts createSyntheticHealthService). */
const createHealthService = (label: string, fields?: HealthServiceFields) =>
	createSyntheticHealthService(admin, label, fields);

/** A synthetic Health Service, its title the name it is shown by. */
type HealthServiceFixture = Awaited<ReturnType<typeof createHealthService>>;

/** Publish now. */
async function publish(collection: string, fixture: DraftFixture): Promise<void> {
	await publishEntryAt(admin, collection, fixture.id);
}

/** A published Health Service. */
async function publishedHealthService(label: string, fields?: HealthServiceFields) {
	const fixture = await createHealthService(label, fields);
	await publish("health_services", fixture);
	return fixture;
}

/** A published Service, which a Health Service can offer. */
async function publishedService(
	label: string,
	fields?: Parameters<typeof createSyntheticService>[2],
) {
	const service = await createSyntheticService(admin, label, fields);
	await publish("services", service);
	return service;
}

const marked = (words: string) => `${SYNTHETIC_FIXTURE_MARK} ${words}`;
const slugsOf = (terms: readonly SyntheticTerm[]) => terms.map(({ slug }) => slug);
const pathOf = ({ slug }: { slug: string }) => `/health-services/${slug}`;

/** The list's address narrowed to an Area and a name, in the form's order. */
const listPath = (filters: { area?: string; name?: string; page?: number }) =>
	`/health-services?${new URLSearchParams(
		Object.entries(filters).map(([name, value]) => [name, String(value)]),
	)}`;

/** The Google Maps link the pages build from these coordinates (Maps URLs, search action). */
const mapLinkOf = (latitude: number, longitude: number) =>
	`https://www.google.com/maps/search/?api=1&query=${latitude}%2C${longitude}`;

/** A place in อำเภอสอง, as a Health Service's พิกัด (#546), and the map address it gives. */
const AT_SONG = { coordinates: "18.4719, 100.1953" };
const AT_SONG_MAP = mapLinkOf(18.4719, 100.1953);

/** An address in two lines, as staff typed it. */
const ADDRESS = marked("45 หมู่ 3 ตำบลบ้านกลาง\nอำเภอสอง จังหวัดแพร่ 54120");

/** The words and address of the map link of `name`, in a row or in a page's card. */
const mapOf = (name: string, href = AT_SONG_MAP) => [
	`เปิดแผนที่ ${name} (เปิดในแท็บใหม่)`,
	href,
	"_blank",
	"noopener",
];

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
	origin = admin.baseUrl;
});

test.afterAll(() => removeSuiteFixtures(admin, { terms: ownedTerms }));

/** The parts of the directory, as the page shows them now. */
function listParts(page: Page) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	const form = hero.getByRole("form", { name: "ค้นหาหน่วยบริการ", exact: true });
	return {
		main,
		hero,
		title: hero.getByRole("heading", { level: 1, name: DIRECTORY_TITLE, exact: true }),
		lead: hero.getByText(DIRECTORY_LEAD, { exact: true }),
		facts: hero.locator("dl"),
		form,
		area: form.getByRole("combobox", { name: "พื้นที่รับผิดชอบ", exact: true }),
		name: form.getByRole("searchbox", { name: "ชื่อหน่วยบริการ", exact: true }),
		submit: form.getByRole("button", { name: "ค้นหา", exact: true }),
		clear: form.getByRole("link", { name: "ล้างตัวกรอง", exact: true }),
		line: main.getByText(/^\s*(ทั้งหมด \d+ แห่ง|พบ \d+ แห่ง)/),
		list: main.getByRole("list").filter({ has: page.getByRole("article") }),
		rows: main.getByRole("article"),
		pager: page.getByRole("navigation", { name: "การแบ่งหน้า" }),
		message: main.getByTestId("empty-panel"),
	};
}

/** The words of `part`, one for each time the page shows it. */
const wordsOf = async (part: Locator) =>
	(await part.allTextContents()).map((words) => words.replace(/\s+/g, " ").trim());

/** How the directory's hero lies as the page is laid out now, its form as the card. */
async function listHero(page: Page) {
	const { hero, title, lead, facts, form } = listParts(page);
	const breadcrumb = hero.getByRole("navigation", { name: "เส้นทางนำทาง" });
	return heroFormOf(page, { hero, words: [breadcrumb, title, lead, facts], title, card: form });
}

/** The same as DESIGN.md §7.9 has it, of `words` parts beside its form or over it. */
const listHeroAsSpecified = (width: number, words: number) =>
	heroFormAsSpecified(width, { words, card: true, drawings: DRAWINGS });

/** What each directory row of `rows` says and opens, in order (HealthServiceRow.astro). */
const unitRowsOf = (rows: Locator) =>
	rows.evaluateAll((all) =>
		all.map((row) => {
			// The line breaks staff typed stay in an address.
			const said = (part: Element) =>
				(part as HTMLElement).innerText.replace(/[^\S\n]+/g, " ").trim();
			const tile = row.querySelector("svg.lucide-hospital")?.parentElement;
			const map = row.querySelector<HTMLAnchorElement>('a[href*="maps"]');
			return {
				tile: tile ? [said(tile), tile.closest('[aria-hidden="true"]') !== null] : "none",
				level: row.querySelector("h2, h3")?.localName,
				lines: [...row.querySelectorAll("p, h2, h3")].map(said),
				page: row.querySelector('a[href^="/health-services/"]')?.getAttribute("href"),
				map: map && [
					map.textContent.replace(/\s+/g, " ").trim(),
					map.getAttribute("href"),
					map.target,
					map.rel,
				],
				links: row.querySelectorAll("a").length,
			};
		}),
	);

/** The same as a row should give it for `fixture`, with `lines` around its name. */
const unitRow = (
	fixture: HealthServiceFixture,
	{
		over = [],
		under = [],
		map = false,
		level = "h2",
	}: { over?: string[]; under?: string[]; map?: boolean; level?: "h2" | "h3" } = {},
) => ({
	tile: ["", true],
	level,
	lines: [...over, fixture.title, ...under],
	page: pathOf(fixture),
	map: map ? mapOf(fixture.title) : null,
	links: map ? 2 : 1,
});

/** How `row`, a directory row, lies as the page is laid out now, and the look of its parts. */
const unitRowLies = (row: Locator) =>
	row.evaluate((row) => {
		// A length a hair under 0 rounds to -0, which toEqual tells from 0.
		const px = (length: number) => Math.round(length) + 0;
		const box = (part: Element) => part.getBoundingClientRect();
		const type = (part: Element | undefined | null) => {
			if (!part) return "none";
			const { fontSize, fontWeight, color } = getComputedStyle(part);
			return [fontSize, fontWeight, color];
		};
		const icon = row.querySelector("svg.lucide-hospital");
		const holder = icon?.parentElement;
		const heading = row.querySelector("h2, h3");
		const map = row.querySelector('a[href*="maps"]');
		if (!icon || !holder || !heading) return "a part is missing";
		const [place, tile, words] = [box(row), box(holder), box(heading.parentElement!)];
		const { paddingTop, paddingBottom, paddingLeft, paddingRight } = getComputedStyle(row);
		const [left, right] = [
			place.left + parseFloat(paddingLeft),
			place.right - parseFloat(paddingRight),
		];
		const link = map && box(map);
		const under = [...heading.parentElement!.querySelectorAll(":is(h2, h3) ~ p")];
		const look = getComputedStyle(holder);
		return {
			inside: [paddingTop, paddingBottom, paddingLeft, paddingRight].map((side) =>
				px(parseFloat(side)),
			),
			tile: [px(tile.width), px(tile.height), look.borderTopLeftRadius, look.backgroundColor],
			icon: [px(box(icon).width), getComputedStyle(icon).color],
			atStart: px(tile.left - left),
			toWords: px(words.left - tile.right),
			middle: Math.abs(tile.top + tile.height / 2 - words.top - words.height / 2) <= 1,
			facts: type(heading.previousElementSibling),
			name: type(heading.querySelector("a") ?? heading),
			under: under.map((line) => type(line.querySelector("span") ?? line)),
			stacked: under.every(
				(line) => box(line).top >= box(line.previousElementSibling!).bottom - 0.5,
			),
			map: !link
				? { wordsEnd: px(right - words.right) }
				: link.left >= words.right
					? {
							right: px(right - link.right),
							fromWords: px(link.left - words.right),
							middle: Math.abs(link.top + link.height / 2 - place.top - place.height / 2) <= 1,
						}
					: { under: link.top >= words.bottom, start: px(link.left - words.left) },
		};
	});

/**
 * The same as DESIGN.md §7.3 has it at a width, for a row with a facts line or without, the lines
 * `under` its name and a map link or none.
 */
async function unitRowAsSpecified(page: Page) {
	const [dark, soft, quiet, ink] = [
		await tokenColor(page, "brand-dark"),
		await tokenColor(page, "surface-soft"),
		await tokenColor(page, "text-secondary-on-soft"),
		await tokenColor(page, "text-primary"),
	];
	const looks = {
		status: ["14px", "600", dark],
		official: ["14px", "400", quiet],
		address: ["15px", "400", ink],
	};
	return (
		width: number,
		{
			facts = true,
			under = [],
			map,
		}: { facts?: boolean; under?: Array<keyof typeof looks>; map: boolean },
	): unknown => {
		const side = Math.round(fluid(width, 16, 0.022, 24));
		return {
			inside: [16, 16, side, side],
			tile: [52, 52, "16px", soft],
			icon: [24, dark],
			atStart: 0,
			toWords: 16,
			middle: true,
			facts: facts ? ["14px", "400", quiet] : "none",
			name: ["18px", "500", dark],
			under: under.map((line) => looks[line]),
			stacked: true,
			map: !map
				? { wordsEnd: 0 }
				: width >= 640
					? { right: 0, fromWords: 16, middle: true }
					: { under: true, start: 0 },
		};
	};
}

/** The white panel `list` that holds directory rows, and the line between two of them. */
const panelOf = (list: Locator) =>
	list.evaluate((list) => {
		const look = getComputedStyle(list);
		return {
			panel: [
				look.borderTopLeftRadius,
				look.backgroundColor,
				look.boxShadow,
				look.borderTopWidth,
				look.overflowX,
			],
			lines: [...list.children].map((item) => {
				const { borderTopWidth, borderTopColor, borderBottomWidth } = getComputedStyle(item);
				return borderTopWidth === "0px" && borderBottomWidth === "0px"
					? "none"
					: [borderTopWidth, borderTopColor, borderBottomWidth];
			}),
		};
	});

/** The same as DESIGN.md §7.3 has it, for `rows` rows on the page's tint. */
async function panelAsSpecified(page: Page, rows: number) {
	const line = ["1px", await tokenColor(page, "border-default"), "0px"];
	return {
		panel: [
			"24px",
			await tokenColor(page, "surface-base"),
			await tokenShadow(page, "soft"),
			"0px",
			"clip",
		],
		lines: Array.from({ length: rows }, (_, index) => (index === 0 ? "none" : line)),
	};
}

/** The underlined "เปิดแผนที่" of a row or of a page's card, its two icons and its height. */
const mapLinkLook = (map: Locator) =>
	map.evaluate((link) => {
		const { color, fontSize, fontWeight, backgroundColor, borderTopWidth } = getComputedStyle(link);
		const { textDecorationLine, textDecorationThickness, textUnderlineOffset } =
			getComputedStyle(link);
		const box = link.getBoundingClientRect();
		const words = document.createRange();
		words.selectNodeContents(
			[...link.childNodes].find((node) => node.textContent?.includes("เปิดแผนที่"))!,
		);
		const said = words.getBoundingClientRect();
		return {
			words: [color, fontSize, fontWeight],
			pill: [backgroundColor, borderTopWidth],
			underline: [textDecorationLine, textDecorationThickness, textUnderlineOffset],
			height: Math.round(box.height),
			icons: [...link.querySelectorAll("svg")].map((icon) => {
				const drawn = icon.getBoundingClientRect();
				return [
					["map-pin", "arrow-up-right"].find((name) => icon.classList.contains(`lucide-${name}`)),
					Math.round(drawn.width),
					drawn.right <= said.left ? "before" : drawn.left >= said.right - 1 ? "after" : "over",
					icon.getAttribute("aria-hidden"),
				];
			}),
		};
	});

/** The same as the Product Owner has it (#706 comment 8207951842, item 1). */
const mapLinkAsSpecified = async (page: Page, pointed = false) => ({
	words: [await tokenColor(page, "brand-dark"), "16px", "600"],
	pill: ["rgba(0, 0, 0, 0)", "0px"],
	underline: ["underline", pointed ? "2px" : "auto", "4px"],
	height: 44,
	icons: [
		["map-pin", 20, "before", "true"],
		["arrow-up-right", 16, "after", "true"],
	],
});

// First in the suite, while the runtime holds only its own Health Services: each is returned to
// draft for this test and published again at its own date.
test("the hero counts the published Health Services and the Areas they have, whatever a search narrows the list to, and the form offers those Areas; the line over the rows gives the number that match and names what was searched; with none published the counts, the Area field and the line leave, and the empty state's card says ยังไม่มีข้อมูลหน่วยบริการ with no way back", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const areas = [
		await createTerm("area", "ก ตำบลบ้านกลาง"),
		await createTerm("area", "ข ตำบลห้วยหม้าย"),
		await createTerm("area", "ค ตำบลเตาปูน"),
	];
	const [first, second, draftOnly] = areas;
	const { hero, area, name, clear, line, rows, facts, form, pager, message } = listParts(page);
	const read = async (path: string) => {
		const response = await page.goto(path);
		return {
			status: response?.status(),
			facts: await wordsOf(facts.locator("dt, dd")),
			fields: await wordsOf(form.locator("label")),
			offered: await wordsOf(area.locator("option")),
			chosen: (await area.count()) === 1 ? await area.inputValue() : "no field",
			typed: (await name.count()) === 1 ? await name.inputValue() : "no field",
			clear: await clear.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
			line: await wordsOf(line),
			rows: await rows.count(),
			pager: await pager.count(),
			hero: await listHero(page),
		};
	};
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const plain = {
		status: 200,
		facts: ["หน่วยบริการ", "3 แห่ง", "พื้นที่รับผิดชอบ", "2 ตำบล"],
		fields: ["พื้นที่รับผิดชอบ", "ชื่อหน่วยบริการ"],
		offered: ["ทุกพื้นที่", first.label, second.label],
		chosen: "",
		typed: "",
		clear: [] as string[],
		pager: 0,
		hero: listHeroAsSpecified(1440, 4),
	};
	const searched = { ...plain, clear: ["/health-services"] };
	await whileNonePublished(admin, "health_services", async () => {
		seen.none = {
			...(await read("/health-services")),
			empty: await emptyStateShown(message, hero),
		};
		expected.none = {
			...plain,
			facts: [],
			fields: ["ชื่อหน่วยบริการ"],
			offered: [],
			chosen: "no field",
			line: [],
			rows: 0,
			hero: listHeroAsSpecified(1440, 3),
			empty: await emptyStateAsSpecified(page, "ยังไม่มีข้อมูลหน่วยบริการ", "station"),
		};
		await createHealthService("count-draft", { taxonomies: { area: [draftOnly.slug] } });
		for (const [label, own] of [
			["count-one", [first]],
			["count-two", [first, second]],
			["count-none", []],
		] as const) {
			await publishedHealthService(label, { taxonomies: { area: slugsOf(own) } });
		}
		const unused = draftOnly.slug;
		for (const [path, view] of [
			["/health-services", { ...plain, line: ["ทั้งหมด 3 แห่ง เรียงตามชื่อ"], rows: 3 }],
			[
				listPath({ area: second.slug }),
				{ ...searched, chosen: second.slug, line: [`พบ 1 แห่งใน${second.label}`], rows: 1 },
			],
			[
				listPath({ area: first.slug, name: "count-two" }),
				{
					...searched,
					chosen: first.slug,
					typed: "count-two",
					line: [`พบ 1 แห่งใน${first.label} ที่ชื่อมี “count-two”`],
					rows: 1,
				},
			],
			[
				listPath({ area: "", name: "count" }),
				{ ...searched, typed: "count", line: ["พบ 3 แห่ง ที่ชื่อมี “count”"], rows: 3 },
			],
			// An Area that no published one has leaves the field on ทุกพื้นที่ (#705 comment
			// 8205470466, item 1), and what was typed comes back as it was.
			[
				listPath({ area: unused, name: `a<b>&"ก` }),
				{ ...searched, typed: `a<b>&"ก`, line: [], rows: 0 },
			],
		] as const) {
			seen[path] = await read(path);
			expected[path] = view;
		}
	});
	expect(seen).toEqual(expected);
});

test("/health-services opens on the light hero: the breadcrumb, its name as the page's one H1, 44 px at most, its lead and the two counts behind green rules; the search in the hero's card at their right from 1,024 px and 36 to 45 px under them below, a station and a heart at its corners that reach no word; then 28 to 56 px under it a 15 px line, 12 px over the rows, on the page's tint, which the wave takes", async ({
	page,
}) => {
	const area = await createTerm("area", "ตำบลบ้านกลาง");
	await publishedHealthService("hero", { taxonomies: { area: [area.slug] } });
	const total = (await listPublishedEntries(admin, "health_services")).length;
	const parts = listParts(page);
	const { hero, title, lead, facts, form, line, list, submit } = parts;
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const path of ["/health-services", listPath({ area: area.slug })]) {
		await page.goto(path);
		const tint = await tokenColor(page, "bg-page");
		const [rule, value, ink] = [
			await tokenColor(page, "brand-primary"),
			await tokenColor(page, "brand-dark"),
			await tokenColor(page, "text-primary"),
		];
		const areas = (await form.locator("option").count()) - 1;
		seen[path] = {
			headings: await page.getByRole("heading", { level: 1 }).allInnerTexts(),
			hospital: await hero.locator("svg.lucide-hospital").count(),
			button: await submit
				.locator("svg")
				.evaluateAll((icons) =>
					icons.map((icon) => [
						icon.classList.contains("lucide-search"),
						icon.getAttribute("aria-hidden"),
						icon.getBoundingClientRect().width,
					]),
				),
			line: (await line.count()) === 1 && {
				size: (await textStyle(line)).size,
				colour: (await textStyle(line)).colour,
			},
			wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
		};
		expected[path] = {
			headings: [DIRECTORY_TITLE],
			hospital: 0,
			button: [[true, "true", 20]],
			line: { size: 15, colour: ink },
			wave: { wave: tint, whole: true, next: tint },
		};
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			const [band, said, rows] = [await shownBox(hero), await shownBox(line), await shownBox(list)];
			const [counts, card] = [await shownBox(facts), await shownBox(form)];
			const where = `${path} at ${width} px`;
			seen[where] = {
				hero: await listHero(page),
				size: (await title.count()) === 1 && Math.round((await textStyle(title)).size * 10),
				facts: await heroFactsForm(page, { facts, title, over: lead }).catch(() => "no facts row"),
				overCard: width < 1024 && counts && card && Math.round(card.y - counts.y - counts.height),
				rooms: band &&
					said &&
					rows && [
						Math.round(said.y - band.y - band.height),
						Math.round(rows.y - said.y - said.height),
						Math.round(said.x - rows.x),
						Math.round(rows.x * 2 + rows.width),
					],
			};
			expected[where] = {
				hero: listHeroAsSpecified(width, 4),
				size: Math.round(fluid(width, 26, 0.034, 44) * 10),
				facts: heroFactsAsSpecified(
					[
						["หน่วยบริการ", `${total} แห่ง`],
						["พื้นที่รับผิดชอบ", `${areas} ตำบล`],
					],
					{ width, centred: false, rule, value },
				),
				overCard: width < 1024 && Math.round(fluid(width, 36, 0.044, 46)),
				rooms: [Math.round(fluid(width, 28, 0.04, 56)), 12, 0, width],
			};
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
	expect(seen).toEqual(expected);
});

/** Health Services of one Area that show every kind of row, in the list's order. */
async function publishRows(label: string) {
	const types = [
		await createTerm("facility_type", "ก โรงพยาบาลชุมชน"),
		await createTerm("facility_type", "ข หน่วยบริการปฐมภูมิ"),
	];
	const areas = [
		await createTerm("area", "ก ตำบลบ้านกลาง"),
		await createTerm("area", "ข ตำบลห้วยหม้าย"),
	];
	const [area] = areas;
	const make = (name: string, displayName: string | undefined, fields: HealthServiceFields = {}) =>
		publishedHealthService(`${label}-${name}`, {
			...fields,
			displayName,
			taxonomies: { area: [area.slug], ...fields.taxonomies },
		});
	const whole = await make("whole", "ก รพ.สต.บ้านกลาง", {
		data: { address: ADDRESS, operational_status: "active", ...AT_SONG },
		taxonomies: { facility_type: slugsOf(types), area: slugsOf(areas) },
	});
	const closed = await make("closed", "ข รพ.สต.บ้านใต้", {
		data: { address: ADDRESS, operational_status: "temporarily_closed" },
		taxonomies: { facility_type: [types[0].slug] },
	});
	const inactive = await make("inactive", "ค สถานีอนามัยเดิม", {
		data: { operational_status: "inactive", ...AT_SONG },
	});
	// One coordinate alone gives no place.
	const half = await make("half", "ง รพ.สต.พิกัดเดียว", { data: { coordinates: "18.1" } });
	const plain = await make("plain", undefined);
	return {
		path: listPath({ area: area.slug }),
		types,
		areas,
		whole,
		closed,
		inactive,
		half,
		plain,
	};
}

test("/health-services lists only published Health Services by the name they are shown by, each with its hospital tile, a line of its types and its Areas, its name as an H2, then only what it has: the label of one out of service, its official name when that differs, and its address with its line breaks; with a map position the name is a link and เปิดแผนที่ opens the place in a new tab, without both coordinates the row is one link", async ({
	page,
}) => {
	const { path, types, areas, whole, closed, inactive, half, plain } = await publishRows("listed");
	const area = { taxonomies: { area: [areas[0].slug] } };
	const draft = await createHealthService("listed-draft", area);
	const unpublished = await publishedHealthService("listed-unpublished", area);
	const trashed = await publishedHealthService("listed-trashed", area);
	expect((await unpublishEntry(admin, "health_services", unpublished.id)).ok, "unpublish").toBe(
		true,
	);
	expect((await trashEntry(admin, "health_services", trashed.id)).ok, "trash").toBe(true);

	const response = await page.goto("/health-services");
	expect(response?.status(), "GET /health-services").toBe(200);
	await expect(menuEntry(page, "บริการประชาชน")).toHaveAttribute("aria-current", "true");
	await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.services], DIRECTORY_TITLE);
	const shown = [whole, closed, inactive, half, plain];
	expect(
		ownTitles(await listedTitles(page), [...shown, draft, unpublished, trashed]),
		"published only, by the shown name",
	).toEqual(shown.map(({ title }) => title));
	const body = await page.content();
	for (const word of ["ใกล้บ้าน", "ในพื้นที่"]) {
		expect(body.includes(word), `the directory never says "${word}"`).toBe(false);
	}

	await page.goto(path);
	const names = (terms: SyntheticTerm[]) => terms.map(({ label }) => label).join(", ");
	const one = areas[0].label;
	expect(await unitRowsOf(listParts(page).rows)).toEqual([
		unitRow(whole, {
			over: [`${names(types)} · ${names(areas)}`],
			under: [whole.officialName, ADDRESS],
			map: true,
		}),
		unitRow(closed, {
			over: [`${types[0].label} · ${one}`],
			under: [CLOSED, closed.officialName, ADDRESS],
		}),
		unitRow(inactive, { over: [one], under: [INACTIVE, inactive.officialName], map: true }),
		unitRow(half, { over: [one], under: [half.officialName] }),
		unitRow(plain, { over: [one] }),
	]);
});

test("a directory row lies the same whatever it lacks: a 52 px tile, radius 16, on surface-soft with the 24 px hospital in brand-dark, 16 px from the words and in their middle; the facts at 14 px over the name at 18 px, the label, the official name and the address under it; เปิดแผนที่ at the row's right from 640 px and under the words below; the rows in one white panel, radius 24 with the soft shadow, a line between two", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(90_000);
	const { path, whole, closed, plain } = await publishRows("lies");
	const bare = await publishedHealthService("lies-bare", { displayName: "ฉ รพ.สต.มีแต่ชื่อ" });
	const lonely = listPath({ name: "lies-bare" });
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const { list, rows } = listParts(page);
	const row = (fixture: DraftFixture) => rows.filter({ hasText: fixture.title });
	for (const [address, count] of [
		[path, 5],
		[lonely, 1],
	] as const) {
		await page.goto(address);
		const rowAt = await unitRowAsSpecified(page);
		seen[address] = await panelOf(list);
		expected[address] = await panelAsSpecified(page, count);
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			for (const [name, fixture, parts] of count === 1
				? ([["a name alone", bare, { facts: false, under: ["official"], map: false }]] as const)
				: ([
						["every line", whole, { under: ["official", "address"], map: true }],
						["closed", closed, { under: ["status", "official", "address"], map: false }],
						["an Area and a name", plain, { map: false }],
					] as const)) {
				seen[`${name} at ${width} px`] = await unitRowLies(row(fixture));
				expected[`${name} at ${width} px`] = rowAt(width, {
					...parts,
					under: "under" in parts ? [...parts.under] : [],
				});
			}
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
	// In a panel under 14 times the visitor's text size the tile stands over the words.
	const over = (view: Page) =>
		listedItem(view, whole.title).evaluate((row) => {
			const tile = row.querySelector("svg.lucide-hospital")?.parentElement;
			const words = row.querySelector("h2")?.parentElement;
			return (
				!!tile &&
				!!words &&
				tile.getBoundingClientRect().bottom <= words.getBoundingClientRect().top
			);
		});
	await withLargeText({ playwright, baseURL }, async (large) => {
		await large.goto(path);
		for (const width of [320, 1440]) {
			await large.setViewportSize({ width, height: 900 });
			seen[`the tile over the words at ${width} px and 200%`] = await over(large);
			expected[`the tile over the words at ${width} px and 200%`] = width === 320;
		}
	});
	expect(seen).toEqual(expected);
});

test("a directory row without a map position answers the pointer and the keyboard's focus as a whole, bg-page with its name underlined, and opens its page from its tile, its lower corner and by Enter; in a row with one only the name's and the map link's own underlines answer, and a press elsewhere opens nothing", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const { path, whole, plain } = await publishRows("answers");
	const { rows } = listParts(page);
	const linked = rows.filter({ hasText: plain.title });
	const mapped = rows.filter({ hasText: whole.title });
	const { seen, expected } = await dateTileRowAnswers(page, () => page.goto(path), [
		{ name: "without a map", row: linked },
	]);
	// Each press lands on a row at rest.
	await page.emulateMedia({ reducedMotion: "reduce" });
	const tileOf = (row: Locator) => row.locator("svg.lucide-hospital").locator("xpath=..");
	const press = async (row: Locator) => {
		const tile = await shownBox(tileOf(row));
		if (!tile) return "no tile";
		const middle = { x: tile.x + tile.width / 2, y: tile.y + tile.height / 2 };
		return pressOpens(page, row, middle, "the row's tile", "/health-services");
	};
	seen["covers the row"] = [await linkCoversRow(linked), await linkCoversRow(mapped)];
	expected["covers the row"] = [true, false];
	await linked.scrollIntoViewIfNeeded();
	seen["the tile"] = await press(linked);
	expected["the tile"] = pathOf(plain);
	await page.goto(path);
	await pressLowerCorner(page, linked, "a row without a map");
	await page.waitForURL(`**${pathOf(plain)}`, { timeout: 2_000 }).catch(() => undefined);
	seen["the lower corner"] = shownAddress(page);
	expected["the lower corner"] = pathOf(plain);
	await page.goto(path);
	await linked.getByRole("link").press("Enter");
	await page.waitForURL(`**${pathOf(plain)}`, { timeout: 2_000 }).catch(() => undefined);
	seen["by Enter"] = shownAddress(page);
	expected["by Enter"] = pathOf(plain);

	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(path);
	const [name, map] = [
		mapped.getByRole("heading").getByRole("link"),
		mapped.getByRole("link", { name: /^เปิดแผนที่/ }),
	];
	const read = async () => ({
		name: await name.evaluate((link) => {
			const { textDecorationLine, textDecorationThickness, textUnderlineOffset } =
				getComputedStyle(link);
			return textDecorationLine === "none"
				? "none"
				: [textDecorationLine, textDecorationThickness, textUnderlineOffset];
		}),
		map: await mapLinkLook(map),
		row: await mapped.evaluate((row) => {
			const { backgroundColor, boxShadow } = getComputedStyle(row);
			return [backgroundColor, boxShadow, Math.round(row.getBoundingClientRect().y)];
		}),
	});
	await mapped.evaluate((row) => row.scrollIntoView({ block: "center" }));
	await page.waitForTimeout(600);
	const rest = await read();
	const [still, pointed] = [await mapLinkAsSpecified(page), await mapLinkAsSpecified(page, true)];
	seen["with a map, at rest"] = [rest.name, rest.map, rest.row.slice(0, 2)];
	expected["with a map, at rest"] = ["none", still, ["rgba(0, 0, 0, 0)", "none"]];
	for (const [part, link, change] of [
		["name", name, { name: ["underline", "2px", "4px"], map: still }],
		["map", map, { name: "none", map: pointed }],
	] as const) {
		await link.hover();
		await page.waitForTimeout(400);
		seen[`with a map, its ${part} pointed at`] = await read();
		expected[`with a map, its ${part} pointed at`] = { ...change, row: rest.row };
		await page.mouse.move(0, 0);
	}
	seen["with a map, the tile"] = await press(mapped);
	expected["with a map, the tile"] = "/health-services";
	expect(seen).toEqual(expected);
});

test("the Area and name filters narrow /health-services alone and combined, and a shared filtered address reproduces the results", async ({
	page,
	browser,
}) => {
	const north = await createTerm("area", "ตำบลเหนือ");
	const south = await createTerm("area", "ตำบลใต้");
	const unused = await createTerm("area", "ตำบลที่ไม่มีหน่วยบริการ");
	const draftOnly = await createTerm("area", "ตำบลที่มีแต่ฉบับร่าง");
	// A word only this test's names contain, so a name filter selects exactly its fixtures.
	const word = `ทดสอบ${crypto.randomUUID().slice(0, 6)}`;
	const northClinic = await createHealthService("filter-north-clinic", {
		displayName: `ก รพ.สต.${word}เหนือ`,
		taxonomies: { area: [north.slug] },
	});
	const bothHospital = await createHealthService("filter-both-hospital", {
		displayName: `ข โรงพยาบาล${word}`,
		taxonomies: { area: [north.slug, south.slug] },
	});
	const southClinic = await createHealthService("filter-south-clinic", {
		displayName: `ค รพ.สต.${word}ใต้`,
		taxonomies: { area: [south.slug] },
	});
	await createHealthService("filter-draft", { taxonomies: { area: [draftOnly.slug] } });
	const all = [northClinic, bothHospital, southClinic];
	for (const fixture of all) await publish("health_services", fixture);

	await page.goto("/health-services");
	const filters = page.getByRole("form", { name: "ค้นหาหน่วยบริการ" });
	const areaField = filters.getByLabel("พื้นที่รับผิดชอบ");
	const nameField = filters.getByLabel("ชื่อหน่วยบริการ");
	const params = () => Object.fromEntries(new URL(page.url()).searchParams);
	const offered = (await areaField.locator("option").allTextContents()).map((text) => text.trim());
	expect(offered[0], "the first choice is no filter").toBe("ทุกพื้นที่");
	expect(offered).toEqual(expect.arrayContaining([north.label, south.label]));
	expect(offered, "an Area no Health Service uses is not offered").not.toContain(unused.label);
	expect(offered, "an Area only a draft uses is not offered").not.toContain(draftOnly.label);

	// The official name counts too, in any Latin case.
	await page.goto(`/health-services?name=${encodeURIComponent("FILTER-BOTH-HOSPITAL")}`);
	expect(ownTitles(await listedTitles(page), all), "by the official name").toEqual([
		bothHospital.title,
	]);
	await page.goto(`/health-services?area=${south.slug}`);
	expect(ownTitles(await listedTitles(page), all), "by the other Area").toEqual([
		bothHospital.title,
		southClinic.title,
	]);
	await filters.getByRole("link", { name: "ล้างตัวกรอง" }).click();
	await expect(page).toHaveURL("/health-services");

	const submit = async () => {
		await filters.getByRole("button").click();
		await page.waitForLoadState();
	};
	await areaField.selectOption({ label: north.label });
	await submit();
	expect(params()).toMatchObject({ area: north.slug });
	expect(ownTitles(await listedTitles(page), all), "by Area").toEqual([
		northClinic.title,
		bothHospital.title,
	]);
	await expect(areaField).toHaveValue(north.slug);

	await nameField.fill("รพ.สต.");
	await submit();
	expect(params()).toMatchObject({ area: north.slug, name: "รพ.สต." });
	expect(ownTitles(await listedTitles(page), all), "by Area and name").toEqual([northClinic.title]);
	await expect(nameField).toHaveValue("รพ.สต.");
	// The field is called "name", where a browser would offer the visitor's own.
	await expect(nameField).toHaveAttribute("autocomplete", "off");
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}/health-services?${new URLSearchParams({ area: north.slug, name: "รพ.สต." })}`,
	);

	const shared = page.url();
	const context = await browser.newContext();
	try {
		const other = await context.newPage();
		await other.goto(shared);
		expect(
			ownTitles(await listedTitles(other), all),
			"the shared address reproduces the results",
		).toEqual([northClinic.title]);
	} finally {
		await context.close();
	}

	await areaField.selectOption({ label: "ทุกพื้นที่" });
	await nameField.fill(word);
	// Enter in the text field sends the form, as the button does.
	await nameField.press("Enter");
	await expect(page).toHaveURL(listPath({ area: "", name: word }));
	expect(ownTitles(await listedTitles(page), all), "by name alone").toEqual(
		all.map((fixture) => fixture.title),
	);
});

test.describe("a full page of the directory", () => {
	let area: SyntheticTerm;
	/** One more than a page holds, by name; the first two have a map position. */
	const units: HealthServiceFixture[] = [];
	const first = () => listPath({ area: area.slug });
	const second = () => listPath({ area: area.slug, page: 2 });

	test.beforeAll(async () => {
		area = await createTerm("area", "ตำบลสอง");
		for (let index = 0; index <= PAGE_SIZE; index += 1) {
			units.push(
				await publishedHealthService(`page-${index}`, {
					displayName: `หน้า ${String(index).padStart(2, "0")}`,
					data: index < 2 ? AT_SONG : {},
					taxonomies: { area: [area.slug] },
				}),
			);
		}
	});

	test("a searched /health-services pages through its Health Services with the search and the page number kept in the address, and the line over the rows gives the number of all that match on each page; a page past the last and a search that matches nothing keep the hero and its search and show their words and their way back in the empty state's card, with no line and no pager", async ({
		page,
	}) => {
		const titles = units.map(({ title }) => title);
		const { area: field, line, pager, message, rows } = listParts(page);
		await page.goto(first());
		expect(await listedTitles(page), "the first page").toEqual(titles.slice(0, PAGE_SIZE));
		const lines = [await wordsOf(line)];
		await pager.getByRole("link", { name: "หน้าถัดไป" }).click();
		await expect(page).toHaveURL(second());
		expect(await listedTitles(page), "the second page").toEqual(titles.slice(PAGE_SIZE));
		lines.push(await wordsOf(line));
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
			"href",
			`${origin}${second()}`,
		);
		const total = `พบ ${PAGE_SIZE + 1} แห่งใน${area.label}`;
		const seen: Record<string, unknown> = {
			lines,
			chosen: (await field.count()) === 1 && (await field.inputValue()),
		};
		const expected: typeof seen = { lines: [[total], [total]], chosen: area.slug };
		const unmatched = ["ไม่พบหน่วยบริการตามที่ค้นหา", "ดูหน่วยบริการทั้งหมด", "/health-services"];
		for (const [path, words, label, href] of [
			[
				listPath({ area: area.slug, page: 10000 }),
				"ไม่พบหน่วยบริการในหน้านี้",
				"กลับไปหน้าแรกของรายการ",
				first(),
			],
			[listPath({ area: syntheticSlug("no-such-area") }), ...unmatched],
			[listPath({ name: `ไม่มีชื่อนี้${syntheticSlug("no-such-name")}` }), ...unmatched],
		]) {
			const response = await page.goto(path);
			seen[path] = {
				status: response?.status(),
				line: await line.count(),
				...(await emptyViewShown(page, { message, rows, pager, words, label })),
				hero: await listHero(page),
			};
			expected[path] = {
				status: 200,
				line: 0,
				...(await emptyViewAsSpecified(page, href, "station")),
				hero: listHeroAsSpecified(1440, 4),
			};
		}
		expect(seen).toEqual(expected);
	});

	test("the directory's hero, its search, the line, the rows and the pager show at once with motion allowed, as an empty state does, and its drawings play one round; with reduced motion preferred, and on paper, nothing moves", async ({
		page,
	}) => {
		const { main, hero, title, lead, facts, form, line, list, pager, message } = listParts(page);
		const running = () => page.evaluate(() => document.getAnimations().length);
		const enters = async (parts: Locator[]) => {
			const seconds: unknown[] = [];
			for (const part of parts) {
				seconds.push((await part.count()) === 1 ? await entersAfter(part) : "missing");
			}
			return seconds;
		};
		const rounds = async () => ((await hero.count()) ? drawingRounds(hero) : "no hero");
		await page.goto(first());
		const still = [await running(), await heldBack(main)];
		await page.emulateMedia({ reducedMotion: "no-preference", media: "print" });
		await page.goto(first());
		const paper = [await running(), await heldBack(main)];
		await page.emulateMedia({ media: "screen" });
		await page.goto(first());
		await pageDrawn(page);
		const parts = [title, lead, facts, form, line, list, list.getByRole("listitem").last(), pager];
		const moving = [await enters(parts), await heldBack(main), await rounds()];
		await page.goto(listPath({ area: area.slug, page: 10000 }));
		const empty = [await enters([title, form, message]), await rounds()];
		expect({ still, paper, moving, empty }).toEqual({
			still: [0, []],
			paper: [0, []],
			moving: [Array(8).fill(-1), [], roundsOf(DRAWINGS)],
			empty: [[-1, -1, -1], roundsOf(DRAWINGS)],
		});
	});

	test("on /health-services the keyboard goes from the breadcrumb to each field, ค้นหา, ล้างตัวกรอง, each row's name and its map link or the row that is one link, and the pager, each stop's ring whole; every target is 44 px high and wide at least, and axe finds nothing at 320, 375 and 1,440 px, on a first page, a searched one and an empty one", async ({
		page,
	}) => {
		test.setTimeout(180_000);
		const { main, form, area: areaField, name, submit, clear, rows, pager } = listParts(page);
		const small: Record<string, unknown> = {};
		for (const path of ["/health-services", first(), "/health-services?page=10000"]) {
			await page.goto(path);
			for (const viewport of [MOBILE_VIEWPORT, PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
				await page.setViewportSize(viewport);
				const where = `${path} at ${viewport.width} px`;
				await expectNoAxeViolations(page, where);
				await expectVisibleFocusOnEveryStop(page, where);
				const targets = [
					...(await smallTargets(main)),
					...(await form
						.locator("select, input, button")
						.evaluateAll((controls) =>
							controls
								.filter((control) => control.getBoundingClientRect().height < 44)
								.map((control) => control.localName),
						)),
				];
				if (targets.length > 0) small[where] = targets;
			}
		}
		await page.goto(first());
		await page.getByRole("navigation", { name: "เส้นทางนำทาง" }).getByRole("link").last().focus();
		const stops = [
			areaField,
			name,
			submit,
			clear,
			rows.nth(0).getByRole("heading").getByRole("link"),
			rows.nth(0).getByRole("link", { name: /^เปิดแผนที่/ }),
			rows.nth(1).getByRole("heading").getByRole("link"),
			rows.nth(1).getByRole("link", { name: /^เปิดแผนที่/ }),
			rows.nth(2).getByRole("link"),
			rows.nth(3).getByRole("link"),
		];
		const missing: number[] = [];
		for (const [index, stop] of stops.entries()) {
			if ((await stop.count()) !== 1) missing.push(index);
		}
		const missed = missing.length > 0 ? "not read" : await stopsMissed(page, stops);
		await rows.last().getByRole("link").focus();
		const afterRows = await stopsMissed(page, [pager.getByRole("link", { name: "หน้าถัดไป" })]);
		if (missing.length === 0) {
			for (const width of [320, 639, 640, 1440]) {
				await page.setViewportSize({ width, height: 900 });
				for (const stop of stops) await expectFocusRingWhole(stop, `a stop at ${width} px`);
			}
		}
		expect({ small, missing, missed, afterRows, rows: await rows.count() }).toEqual({
			small: {},
			missing: [],
			missed: [],
			afterRows: [],
			rows: PAGE_SIZE,
		});
	});

	test("under forced colours the search, its fields and its button, the rows' panel, a row's tile, the pager and the empty state's card keep an edge, and the hero draws no light", async ({
		page,
	}) => {
		await page.emulateMedia({ forcedColors: "active" });
		await page.goto(first());
		const {
			hero,
			form,
			area: areaField,
			name,
			submit,
			list,
			rows,
			pager,
			message,
		} = listParts(page);
		const edges: unknown[] = [];
		for (const part of [
			form,
			areaField,
			name,
			submit,
			list,
			rows.first().locator("svg.lucide-hospital").locator("xpath=.."),
			pager.getByRole("link", { name: "หน้าถัดไป" }),
		]) {
			edges.push(await keepsEdge(part));
		}
		const lights = await lightsOf(hero);
		await page.goto("/health-services?page=10000");
		edges.push(await keepsEdge(message));
		expect({ edges, lights }).toEqual({ edges: Array(8).fill(true), lights: [] });
	});

	test.describe("without JavaScript", () => {
		test.use({ javaScriptEnabled: false });

		test("/health-services shows its hero, its search and its rows whole, the search narrows the list, and the pager, ล้างตัวกรอง, a row that is one link and a name beside a map link each open their page", async ({
			page,
		}) => {
			await page.goto("/health-services");
			const { lead, form, area: areaField, name, submit, list, rows, pager } = listParts(page);
			const whole = [await shownWhole(lead), await shownWhole(form), await shownWhole(list)];
			let searched = "no search";
			if ((await submit.count()) === 1) {
				await areaField.selectOption({ label: area.label });
				await name.fill("หน้า 07");
				await submit.click();
				searched = `${shownAddress(page)}: ${await rows.count()}`;
			}
			await page.goto(first());
			const press = (holder: Locator, link: string) => pressedView(holder, link, units);
			const opened = [
				whole,
				searched,
				await press(pager, "หน้าถัดไป"),
				(await press(form, "ล้างตัวกรอง"))[0],
			];
			for (const unit of [units[0], units[2]]) {
				await page.goto(first());
				opened.push((await press(list, unit.title))[0]);
			}
			expect(opened).toEqual([
				[true, true, true],
				`${listPath({ area: area.slug, name: "หน้า 07" })}: 1`,
				[second(), 1],
				"/health-services",
				pathOf(units[0]),
				pathOf(units[2]),
			]);
		});
	});
});

test("on /health-services every text is whole from 320 to 1,440 px with the longest name, type and Area, as it is, with SC 1.4.12's spacing and at a text size of 200%; the page never scrolls sideways, no name is held to a number of lines and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(240_000);
	const type = await createTerm("facility_type", LONGEST_TOPIC);
	const area = await createTerm("area", LONGEST_TOPIC);
	const terms = { facility_type: [type.slug], area: [area.slug] };
	for (const [label, data] of [
		["whole-mapped", { ...AT_SONG, operational_status: "temporarily_closed", address: ADDRESS }],
		["whole-linked", { operational_status: "inactive", address: ADDRESS }],
	] as const) {
		await publishedHealthService(label, { displayName: LONGEST_TITLE, data, taxonomies: terms });
	}
	await expectTextsWhole({ page, playwright, baseURL }, [
		"/health-services",
		listPath({ area: area.slug, name: LONGEST_TITLE.slice(0, 40) }),
		"/health-services?page=10000",
		listPath({ area: syntheticSlug("no-such-area") }),
	]);
});

/**
 * The parts of a Health Service's page, as the page shows them now; `types` is its label's words.
 */
function pageParts(page: Page, types = "") {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	const card = hero.getByRole("region", { name: "ที่ตั้งและการติดต่อ", exact: true });
	const foot = main.getByRole("region", { name: /^หน่วยบริการอื่นใน/ });
	return {
		main,
		hero,
		breadcrumb: hero.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		label: hero.getByText(types || "no type", { exact: true }),
		title: hero.getByRole("heading", { level: 1 }),
		status: hero.getByText(/^\s*(ปิดให้บริการชั่วคราว|ไม่เปิดให้บริการแล้ว)\s*$/),
		facts: hero.locator("dl:not(section dl)"),
		card,
		map: card.getByRole("link", { name: /^เปิดแผนที่/ }),
		services: main.getByRole("region", { name: "บริการที่ให้", exact: true }),
		foot,
		others: foot.getByRole("article"),
	};
}

/** Each term of `list` with its words, their line breaks as staff typed them, and no link's. */
const pairsOf = (list: Locator) =>
	list.locator("div:has(> dt)").evaluateAll((pairs) =>
		pairs.map((pair) =>
			[...pair.querySelectorAll("dt, dd")].map((part) => {
				const words = part.cloneNode(true) as Element;
				for (const link of words.querySelectorAll("a")) link.remove();
				return words.textContent.trim();
			}),
		),
	);

test("a Health Service's page opens on the light hero: the breadcrumb, a white label of its types, no link, 12 px over its shown name, the page's one H1, 44 px at most; under it ปิดให้บริการชั่วคราว or ไม่เปิดให้บริการแล้ว in an accent-warm pill, its official name when that differs, and its code, affiliation, เปิดให้บริการ and each Area's link behind green rules, each only when it is set; the card ที่ตั้งและการติดต่อ at their right from 1,024 px, and below that under the names and over the code and the rest, with the address and its map, the hours and the contact it has, or no card and the words in the middle; a station and a heart that reach no word; axe finds no violation in any of these at 375 and 1,440 px", async ({
	page,
}) => {
	test.setTimeout(240_000);
	const types = [
		await createTerm("facility_type", "ก โรงพยาบาลชุมชน"),
		await createTerm("facility_type", "ข หน่วยบริการปฐมภูมิ"),
	];
	const areas = [
		await createTerm("area", "ก ตำบลบ้านกลาง"),
		await createTerm("area", "ข ตำบลห้วยหม้าย"),
	];
	const affiliation = marked("องค์การบริหารส่วนจังหวัดแพร่");
	const hours = marked("จันทร์–ศุกร์ 08.30–16.30 น.\nห้องฉุกเฉิน ทุกวัน 24 ชั่วโมง");
	const contact = marked("โทร 054 000 000\nเหตุฉุกเฉิน โทร 1669");
	const CODE = ["รหัสหน่วยบริการ", "07999"];
	const cases: Array<{
		name: string;
		displayName?: string;
		data: Record<string, unknown>;
		types?: SyntheticTerm[];
		areas?: SyntheticTerm[];
		status?: string;
		facts?: string[][];
		/** The card's terms with their words; no card without. */
		card?: string[][];
		map?: boolean;
	}> = [
		{
			name: "in service, with every part",
			displayName: "รพ.สต.บ้านกลาง",
			data: {
				facility_code: "07999",
				affiliation_text: affiliation,
				operational_status: "active",
				address: ADDRESS,
				opening_hours: hours,
				public_contact: contact,
				...AT_SONG,
			},
			types,
			areas,
			facts: [
				CODE,
				["สังกัด", affiliation],
				["สถานะการให้บริการ", "เปิดให้บริการ"],
				["พื้นที่รับผิดชอบ", areas.map(({ label }) => label).join("")],
			],
			card: [
				["ที่ตั้ง", ADDRESS],
				["เวลาทำการ", hours],
				["ช่องทางติดต่อ", contact],
			],
			map: true,
		},
		{
			name: "closed for now, with its contact alone",
			displayName: "รพ.สต.บ้านใต้",
			data: {
				facility_code: "07999",
				operational_status: "temporarily_closed",
				public_contact: contact,
			},
			types: [types[0]],
			status: CLOSED,
			facts: [CODE],
			card: [["ช่องทางติดต่อ", contact]],
		},
		{
			name: "inactive, with its hours alone",
			data: { operational_status: "inactive", opening_hours: hours },
			status: INACTIVE,
			card: [["เวลาทำการ", hours]],
		},
		{
			name: "an address with one coordinate",
			data: { address: ADDRESS, coordinates: "18.1" },
			types: [types[0]],
			card: [["ที่ตั้ง", ADDRESS]],
		},
		{
			name: "a map position alone",
			data: { affiliation_text: affiliation, ...AT_SONG },
			facts: [["สังกัด", affiliation]],
			card: [["ที่ตั้ง", ""]],
			map: true,
		},
		{
			name: "no place, hours or contact",
			displayName: "รพ.สต.ไม่มีที่ตั้ง",
			data: { facility_code: "07999", operational_status: "inactive" },
			types: [types[0]],
			areas: [areas[0]],
			status: INACTIVE,
			facts: [CODE, ["พื้นที่รับผิดชอบ", areas[0].label]],
		},
		{ name: "its name alone", data: {} },
	];
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [index, item] of cases.entries()) {
		const { name, displayName, data, status, facts = [], card: pairs, map = false } = item;
		const [ownTypes, ownAreas] = [item.types ?? [], item.areas ?? []];
		const unit = await publishedHealthService(`hero-${index}`, {
			displayName,
			data,
			taxonomies: { facility_type: slugsOf(ownTypes), area: slugsOf(ownAreas) },
		});
		await page.goto(pathOf(unit));
		const words = ownTypes.map(({ label }) => label).join(", ");
		const parts = pageParts(page, words);
		const { hero, card } = parts;
		const official = hero.getByText(displayName ? unit.officialName : "no official name", {
			exact: true,
		});
		const place = parts.map;
		seen[name] = {
			headings: await page.getByRole("heading", { level: 1 }).allInnerTexts(),
			label: await heroPills(parts.label),
			status: await heroPills(parts.status),
			links: await parts.facts
				.getByRole("link")
				.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
			card: (await card.count()) === 1 && (await pairsOf(card)),
			map: await place.evaluateAll((links) =>
				links.map((link) => [
					link.textContent.replace(/\s+/g, " ").trim(),
					link.getAttribute("href"),
					link.getAttribute("target"),
					link.getAttribute("rel"),
				]),
			),
			embedded: await parts.main.locator("iframe, embed, object").count(),
		};
		expected[name] = {
			headings: [unit.title],
			// The two long names of the first case take two lines.
			label: await heroLabelAsSpecified(page, words, ownTypes.length > 1 ? 2 : 1),
			status: await heroStatusAsSpecified(page, status),
			links: ownAreas.map(({ slug }) => listPath({ area: slug })),
			card: pairs ?? false,
			map: map ? [mapOf(unit.title)] : [],
			embedded: 0,
		};
		/** Each part under the name, in order, and the room over it at a width. */
		const under: Array<[name: string, part: Locator, room: (width: number) => number]> = [];
		if (status) {
			under.push(["status", parts.status, (width) => Math.round(fluid(width, 16, 0.02, 24))]);
		}
		if (displayName) under.push(["official name", official, status ? () => 12 : () => 8]);
		for (const width of HERO_WIDTHS) {
			const where = `${name} at ${width} px`;
			const read = await itemHeroAt(page, width, {
				parts,
				under,
				labelled: words !== "",
				says: facts,
				withCard: pairs !== undefined,
				factsLast: true,
				drawings: DRAWINGS,
			});
			seen[where] = read.seen;
			expected[where] = read.expected;
			if (width === 375 || width === 1440) await expectNoAxeViolations(page, where);
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
	expect(seen).toEqual(expected);
});

test("the demo dataset's Health Service that is closed for now says ปิดให้บริการชั่วคราว under its name in the directory and on its page, and nowhere among its facts", async ({
	page,
}) => {
	const name = "[ตัวอย่าง] รพ.สต.ห้วยหม้าย";
	await page.goto(listPath({ name }));
	const [row] = await unitRowsOf(listParts(page).rows);
	await page.goto("/health-services/demo-health-service-huai-mai");
	const { title, status, facts, card } = pageParts(page);
	expect({
		row: row?.lines.slice(1, 3),
		title: await wordsOf(title),
		status: await wordsOf(status),
		facts: await wordsOf(facts.locator("dt")),
		card: await wordsOf(card.locator("dt")),
	}).toEqual({
		row: [name, CLOSED],
		title: [name],
		status: [CLOSED],
		facts: ["สังกัด", "พื้นที่รับผิดชอบ"],
		card: ["ที่ตั้ง", "เวลาทำการ"],
	});
});

test("the card of a Health Service's page: white, radius 28, the lift shadow; the H2 ที่ตั้งและการติดต่อ at 22 px, 14 px under it each term at 14 px over its words, 12 px between two; เปิดแผนที่ as underlined text under the address, 44 px high, the 20 px map-pin before it and the 16 px arrow-up-right after, its underline thicker under the pointer, when the card stays as it is; the drawings at its corners take no press", async ({
	page,
}) => {
	const unit = await publishedHealthService("card", {
		data: {
			address: ADDRESS,
			opening_hours: marked("จันทร์–ศุกร์ 08.30–16.30 น."),
			public_contact: marked("โทร 054 000 000"),
			...AT_SONG,
		},
	});
	await page.goto(pathOf(unit));
	const { hero, card, map } = pageParts(page);
	const [white, dark, quiet, ink] = [
		await tokenColor(page, "surface-base"),
		await tokenColor(page, "brand-dark"),
		await tokenColor(page, "text-secondary-on-soft"),
		await tokenColor(page, "text-primary"),
	];
	const lift = await tokenShadow(page, "lift");
	const read = () =>
		card.evaluate((card) => {
			const px = (length: number) => Math.round(length);
			const heading = card.querySelector("h2");
			const pairs = [...card.querySelectorAll("dl > div")];
			const link = card.querySelector("a");
			if (!heading || !link || pairs.length !== 3) return "a part is missing";
			const box = (part: Element) => part.getBoundingClientRect();
			const [holder, title, place] = [box(card), box(heading), box(link)];
			const look = getComputedStyle(card);
			const type = (part: Element) => {
				const { fontSize, fontWeight, color } = getComputedStyle(part);
				return [fontSize, fontWeight, color];
			};
			return {
				card: [look.borderTopLeftRadius, look.backgroundColor, look.boxShadow],
				inside: [px(title.left - holder.left), px(title.top - holder.top)],
				after: px(holder.bottom - box(pairs[2]).bottom),
				heading: type(heading),
				apart: [
					px(box(pairs[0]).top - title.bottom),
					...pairs.slice(1).map((pair, index) => px(box(pair).top - box(pairs[index]).bottom)),
				],
				lines: pairs.map((pair) => getComputedStyle(pair).borderTopWidth),
				terms: pairs.map((pair) => type(pair.querySelector("dt")!)),
				words: pairs.map((pair) => type(pair.querySelector("dd")!)),
				map: [px(place.left - title.left), place.top >= box(pairs[0].querySelector("p")!).bottom],
			};
		});
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = (await card.count()) === 1 && {
			parts: await read(),
			link: (await map.count()) === 1 && (await mapLinkLook(map)),
		};
		const inside = Math.round(fluid(width, 16, 0.024, 28));
		expected[width] = {
			parts: {
				card: ["28px", white, lift],
				inside: [inside, inside],
				after: Math.round(fluid(width, 40, 0.046, 64)),
				heading: ["22px", "500", dark],
				apart: [14, 12, 12],
				lines: ["0px", "0px", "0px"],
				terms: Array(3).fill(["14px", "400", quiet]),
				words: Array(3).fill(["16px", "400", ink]),
				map: [0, true],
			},
			link: await mapLinkAsSpecified(page),
		};
	}
	await page.setViewportSize(DESKTOP_VIEWPORT);
	const rest = (await card.count()) === 1 && (await read());
	if (rest) {
		await map.hover();
		await page.waitForTimeout(400);
		seen.hover = [await mapLinkLook(map), await read()];
	}
	expected.hover = [await mapLinkAsSpecified(page, true), rest];
	seen.pressed = (await hero.count()) === 1 && new Set(await drawingsPressed(hero));
	expected.pressed = new Set([false]);
	expect(seen).toEqual(expected);
});

test("บริการที่ให้ on white under the hero shows each published Service of a Health Service as a card with its drawing, titled with an H3, in the order staff linked them, one to a row below 640 px, two from 640 px and three from 1,024 px, a card alone no wider than one of three, under บริการทั้งหมด to /services; a card opens from its drawing, its lower corner and by Enter", async ({
	page,
}) => {
	const summary = marked("สรุปบริการสำหรับประชาชน");
	const second = await publishedService("offered-second", {
		data: { summary, icon: "เข็มฉีดยา" },
	});
	const first = await publishedService("offered-first");
	const third = await publishedService("offered-third", { data: { icon: "ใบไม้" } });
	const draft = await createSyntheticService(admin, "offered-draft");
	const unitOf = (label: string, services: DraftFixture[]) =>
		publishedHealthService(label, {
			references: { offered_services: services.map(({ id }) => id) },
		});
	// Staff linked "second" before "first": the page keeps that order, not the names'.
	const three = await unitOf("offers-three", [second, draft, first, third]);
	const two = await unitOf("offers-two", [second, first]);
	const one = await unitOf("offers-one", [first]);
	const { hero, services } = pageParts(page);
	const cards = services.getByRole("article");
	await page.goto(pathOf(three));
	const white = await tokenColor(page, "surface-base");
	const seen: Record<string, unknown> = {
		cards: await cards.evaluateAll((all) =>
			all.map((card) => [
				card.querySelector("h3")?.textContent.trim(),
				[...card.querySelectorAll("p")].map((line) => line.textContent.trim()),
				[...card.querySelectorAll("a")].map((link) => link.getAttribute("href")),
			]),
		),
		drawings: (await cards.count()) === 3 && (await drawingsShown(services)),
		list: await services
			.getByRole("link", { name: "บริการทั้งหมด", exact: true })
			.evaluateAll((links) =>
				links.map((link) => [
					link.getAttribute("href"),
					link.getBoundingClientRect().height,
					link.querySelector("svg")?.getAttribute("aria-hidden"),
				]),
			),
		wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
	};
	const expected: typeof seen = {
		cards: [
			[second.title, [summary], [`/services/${second.slug}`]],
			[first.title, [], [`/services/${first.slug}`]],
			[third.title, [], [`/services/${third.slug}`]],
		],
		drawings: { names: ["syringe", "care", "leaf"], hidden: true },
		list: [["/services", 44, "true"]],
		wave: { wave: white, whole: true, next: white },
	};
	for (const [unit, count] of [
		[one, 1],
		[two, 2],
		[three, 3],
	] as const) {
		await page.goto(pathOf(unit));
		for (const width of [320, 639, 640, 767, 768, 1023, 1024, 1099, 1100, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const where = `${count} at ${width} px`;
			seen[where] = await services.evaluateAll((sections) =>
				sections.map((section) => {
					const px = (length: number) => Math.round(length);
					const box = (part: Element) => part.getBoundingClientRect();
					const [heading, list] = [section.querySelector("h2"), section.querySelector("ul")];
					const opening = section.querySelector('[data-testid="section-title"]');
					const [card, next] = section.querySelectorAll("article");
					if (!heading || !opening || !list || !card) return "a part is missing";
					const beside = next && box(next).top === box(card).top;
					return {
						heading: parseFloat(getComputedStyle(heading).fontSize).toFixed(1),
						rooms: [
							px(box(opening).top - box(section).top),
							px(box(section).bottom - box(list).bottom),
						],
						card: px(box(card).width),
						apart: !next
							? "alone"
							: px(beside ? box(next).left - box(card).right : box(next).top - box(card).bottom),
						across: px(box(list).width),
					};
				}),
			);
			seen[`${where}, to a row`] = await itemsPerRow(cards);
			const [columns, gap] = [
				width < 640 ? 1 : width < 1024 ? 2 : 3,
				width >= 1100 ? 24 : width >= 768 ? 16 : 12,
			];
			const room = Math.round(fluid(width, 28, 0.04, 56));
			const across = Math.round((await shownBox(services.getByRole("list")))?.width ?? 0);
			expected[where] = [
				{
					heading: fluid(width, 26, 0.032, 38).toFixed(1),
					rooms: [room, room],
					card: Math.round((across - gap * (columns - 1)) / columns),
					apart: count === 1 ? "alone" : gap,
					across,
				},
			];
			expected[`${where}, to a row`] = Array.from(
				{ length: Math.ceil(count / columns) },
				(_, row) => Math.min(columns, count - row * columns),
			);
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
	const service = `/services/${second.slug}`;
	const opened: string[] = [];
	const card = cards.first();
	const drawing = card.locator('[data-testid^="drawing-"]');
	if ((await drawing.count()) === 1) {
		await card.scrollIntoViewIfNeeded();
		const box = (await shownBox(drawing))!;
		const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
		opened.push(await pressOpens(page, card, middle, "a card's drawing", "/services"));
		for (const press of [
			() => pressLowerCorner(page, card, "a card"),
			() => card.getByRole("link").press("Enter"),
		]) {
			await page.goto(pathOf(three));
			await press();
			await page.waitForURL(`**${service}`, { timeout: 2_000 }).catch(() => undefined);
			opened.push(shownAddress(page));
		}
	}
	seen.opened = opened;
	expected.opened = [service, service, service];
	expect(seen).toEqual(expected);
});

test("at the foot of a Health Service's page หน่วยบริการอื่นใน<Area> heads every other one of its first Area in the directory's order, one that has it second and one out of service in their places, the page's own left out, as the directory's rows titled with an H3 in a white panel on the tint, under หน่วยบริการทั้งหมด to the whole directory; a page without an Area or alone in it ends with its hero and 56 px, or with its Services", async ({
	page,
}) => {
	// Made and tagged the other way round: the first Area is the one whose name comes first.
	const [far, near, lonely] = [
		await createTerm("area", "ข ตำบลห้วยหม้าย"),
		await createTerm("area", "ก ตำบลบ้านกลาง"),
		await createTerm("area", "ค ตำบลเตาปูน"),
	];
	const make = (label: string, displayName: string, areas: SyntheticTerm[], fields = {}) =>
		publishedHealthService(`foot-${label}`, {
			displayName,
			taxonomies: { area: slugsOf(areas) },
			...fields,
		});
	const service = await publishedService("foot");
	const offers = { references: { offered_services: [service.id] } };
	const closed = await make("closed", "ค รพ.สต.ปิดอยู่", [near], {
		data: { operational_status: "temporarily_closed" },
	});
	const own = await make("own", "ข รพ.สต.ของหน้า", [far, near]);
	const mapped = await make("mapped", "ก รพ.สต.มีแผนที่", [near], { data: AT_SONG, ...offers });
	const elsewhere = await make("elsewhere", "ง รพ.สต.อีกตำบล", [far]);
	const alone = await make("alone", "จ รพ.สต.แห่งเดียว", [lonely]);
	const placeless = await make("placeless", "ฉ รพ.สต.ไม่มีตำบล", []);
	const serving = await make("serving", "ช รพ.สต.มีบริการ", [], offers);
	const one = [near.label];
	const rowOf: Record<string, unknown> = {
		[own.title]: unitRow(own, {
			level: "h3",
			over: [`${near.label}, ${far.label}`],
			under: [own.officialName],
		}),
		[closed.title]: unitRow(closed, {
			level: "h3",
			over: one,
			under: [CLOSED, closed.officialName],
		}),
		[mapped.title]: unitRow(mapped, {
			level: "h3",
			over: one,
			under: [mapped.officialName],
			map: true,
		}),
	};
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const { hero, main, services, foot, others } = pageParts(page);
	for (const [unit, area, listed] of [
		[own, near, [mapped, closed]],
		[mapped, near, [own, closed]],
		[closed, near, [mapped, own]],
		[elsewhere, far, [own]],
	] as const) {
		await page.goto(pathOf(unit));
		const heading = `หน่วยบริการอื่นใน${area.label}`;
		seen[unit.title] = {
			heading: await foot.getByRole("heading", { level: 2 }).allInnerTexts(),
			region: await page.getByRole("region", { name: heading, exact: true }).count(),
			list: await foot
				.getByRole("link", { name: "หน่วยบริการทั้งหมด", exact: true })
				.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
			rows: await unitRowsOf(others),
		};
		expected[unit.title] = {
			heading: [heading],
			region: 1,
			list: ["/health-services"],
			rows: listed.map(({ title }) => rowOf[title]),
		};
	}

	const [tint, white] = [await tokenColor(page, "bg-page"), await tokenColor(page, "surface-base")];
	const [rowAt, panel] = [await unitRowAsSpecified(page), await panelAsSpecified(page, 2)];
	for (const [unit, next] of [
		[own, tint],
		[mapped, white],
	] as const) {
		await page.goto(pathOf(unit));
		for (const width of [320, 639, 640, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const where = `${unit.title} at ${width} px`;
			seen[where] = (await others.count()) === 2 && {
				panel: await panelOf(foot.getByRole("list")),
				row: unit === own && (await unitRowLies(others.first())),
				...(await foot.evaluate((foot) => {
					const [heading, list] = [foot.querySelector("h2")!, foot.querySelector("ul")!];
					return {
						inArticle: foot.closest("article") !== null,
						ground: getComputedStyle(foot).backgroundColor,
						heading: parseFloat(getComputedStyle(heading).fontSize).toFixed(1),
						rooms: [
							foot.firstElementChild!.getBoundingClientRect().top -
								foot.getBoundingClientRect().top,
							foot.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom,
						].map(Math.round),
					};
				})),
				wave: await waveAndNext(hero),
			};
			expected[where] = {
				panel,
				row: unit === own && rowAt(width, { under: ["official"], map: true }),
				inArticle: false,
				ground: tint,
				heading: fluid(width, 26, 0.032, 38).toFixed(1),
				rooms: Array(2).fill(Math.round(fluid(width, 28, 0.04, 56))),
				wave: { wave: next, whole: true, next },
			};
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}

	// A window this low leaves no room under the hero by itself.
	await page.setViewportSize({ width: 1440, height: 300 });
	for (const unit of [alone, placeless, serving]) {
		await page.goto(pathOf(unit));
		const withServices = unit === serving;
		seen[unit.title] = {
			sections: await main.getByRole("heading", { level: 2 }).allInnerTexts(),
			hospitals: await main.locator("svg.lucide-hospital").count(),
			wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
			room: withServices
				? await services.count()
				: (await hero.count()) === 1 && (await roomUnderHero(page)),
		};
		const ground = withServices ? white : tint;
		expected[unit.title] = {
			sections: withServices ? ["บริการที่ให้"] : [],
			hospitals: 0,
			wave: { wave: ground, whole: true, next: ground },
			room: withServices ? 1 : 56,
		};
	}
	expect(seen).toEqual(expected);
});

/** A closed Health Service with every part, a Service and two others of its first Area. */
async function publishWhole(label: string, name?: string) {
	const type = await createTerm("facility_type", name ? LONGEST_TOPIC : "โรงพยาบาลชุมชน");
	const areas = [
		await createTerm("area", name ? LONGEST_TOPIC : "ก ตำบลบ้านกลาง"),
		await createTerm("area", "ข ตำบลห้วยหม้าย"),
	];
	const service = await publishedService(label, name ? { name } : {});
	const make = (unit: string, displayName: string, fields: HealthServiceFields = {}) =>
		publishedHealthService(`${label}-${unit}`, {
			displayName: name ?? displayName,
			...fields,
			taxonomies: { facility_type: [type.slug], area: slugsOf(areas) },
		});
	const mapped = await make("a-mapped", "ก รพ.สต.มีแผนที่", { data: AT_SONG });
	const linked = await make("b-linked", "ข รพ.สต.ไม่มีแผนที่", {
		data: { operational_status: "temporarily_closed" },
	});
	const own = await make("own", "ค รพ.สต.ของหน้า", {
		data: {
			facility_code: "07999",
			affiliation_text: marked(name ?? "องค์การบริหารส่วนจังหวัดแพร่"),
			operational_status: "temporarily_closed",
			address: ADDRESS,
			opening_hours: marked("จันทร์–ศุกร์ 08.30–16.30 น."),
			public_contact: marked("โทร 054 000 000"),
			...AT_SONG,
		},
		references: { offered_services: [service.id] },
	});
	return { own, path: pathOf(own), type, areas, service, mapped, linked, make };
}

test("nothing of a Health Service's hero or its card waits as its page opens and its drawings play one round, where its Services and the rows at its foot show as they come into the window or take the keyboard's focus; with reduced motion preferred, and on paper, nothing moves; under forced colours the label, the status, the card, a Service's card, the foot's panel and a row's tile keep an edge", async ({
	page,
}) => {
	const { path, type, own } = await publishWhole("page-motion");
	const parts = pageParts(page, type.label);
	const { hero, label, title, status, facts, card, services, foot, others } = parts;
	const official = hero.getByText(own.officialName, { exact: true });
	const motion = await itemPageMotion(page, path, {
		hero,
		parts: [label, title, status, official, facts, card],
		last: foot.getByRole("list"),
	});
	const offered = await itemPageMotion(page, path, {
		hero,
		parts: [],
		last: services.getByRole("listitem"),
	});
	await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
	await page.goto(path);
	const edges: unknown[] = [];
	for (const part of [
		label,
		status,
		card,
		services.getByTestId("service-surface"),
		foot.getByRole("list"),
		others.first().locator("svg.lucide-hospital").locator("xpath=.."),
	]) {
		edges.push(await keepsEdge(part));
	}
	const { waits, comes, focused } = offered;
	expect({
		...motion,
		offered: { waits, comes, focused },
		edges,
		lights: await lightsOf(hero),
	}).toEqual({
		...itemPageMotionAsSpecified(DRAWINGS, 6),
		offered: { waits: 0, comes: 1, focused: SHOWN_BY_FOCUS_ALONE },
		edges: Array(6).fill(true),
		lights: [],
	});
});

test("on a Health Service's page the menu marks บริการประชาชน, and the keyboard goes from the breadcrumb, with the directory before the name, to its map, its Areas, the Services' list, each Service, the directory and each row at its foot, each ring whole and through no text, and every target is 44 px high and wide at least at 320, 375, 1,023 and 1,440 px", async ({
	page,
}) => {
	const { own, path, areas, service, mapped, linked } = await publishWhole("page-keyboard");
	await page.goto(path);
	const { main, hero, breadcrumb, services, foot } = pageParts(page);
	await expect(menuEntry(page, "บริการประชาชน")).toHaveAttribute("aria-current", "true");
	const directory = [DIRECTORY_TITLE, "/health-services"] as const;
	await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.services, directory], own.title);
	expect(
		await itemPageKeyboard(page, { main, breadcrumb, parts: [hero, services, foot], stops: 9 }),
	).toEqual({
		order: [
			AT_SONG_MAP,
			...areas.map(({ slug }) => listPath({ area: slug })),
			"/services",
			`/services/${service.slug}`,
			"/health-services",
			pathOf(mapped),
			AT_SONG_MAP,
			pathOf(linked),
		],
		small: [[], [], [], []],
		crossed: [],
	});
});

test("on a Health Service's page every text is whole from 320 to 1,440 px with the longest name, type, Area and affiliation, for its Service and at its foot too, with its place and without, as it is, with SC 1.4.12's spacing and at a text size of 200%; the page never scrolls sideways, no name is held to a number of lines and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(240_000);
	const { path, make } = await publishWhole("page-whole", LONGEST_TITLE);
	const without = await make("without", "", {
		data: { facility_code: "07999", operational_status: "inactive" },
	});
	await expectTextsWhole({ page, playwright, baseURL }, [path, pathOf(without)]);
});

test.describe("a Health Service's page without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("it shows whole, and an Area, its Services' list, a Service, the foot's link, a name beside a map link and a row that is one link there each open their page", async ({
		page,
	}) => {
		const { path, areas, service, mapped, linked } = await publishWhole("page-no-js");
		const { facts, card, services, foot, others } = pageParts(page);
		await page.goto(path);
		const shown: boolean[] = [];
		for (const part of [facts, card, services, foot]) {
			if ((await part.count()) === 1) await part.scrollIntoViewIfNeeded();
			shown.push((await part.count()) === 1 && (await shownWhole(part)));
		}
		const opened: string[] = [];
		for (const link of [
			facts.getByRole("link").first(),
			services.getByRole("link", { name: "บริการทั้งหมด", exact: true }),
			services.getByRole("article").getByRole("link"),
			foot.getByRole("link", { name: "หน่วยบริการทั้งหมด", exact: true }),
			others.first().getByRole("heading").getByRole("link"),
			others.last().getByRole("link"),
		]) {
			await page.goto(path);
			if ((await link.count()) === 1) await link.click();
			opened.push(shownAddress(page));
		}
		expect({ shown, opened }).toEqual({
			shown: [true, true, true, true],
			opened: [
				listPath({ area: areas[0].slug }),
				"/services",
				`/services/${service.slug}`,
				"/health-services",
				pathOf(mapped),
				pathOf(linked),
			],
		});
	});
});

test("a draft, unpublished or trashed Health Service answers the site 404, and a signed preview renders a draft", async ({
	page,
}) => {
	const draft = await createHealthService("hidden-draft");
	const unpublished = await createHealthService("hidden-unpublished");
	const trashed = await createHealthService("hidden-trashed");
	await publish("health_services", unpublished);
	await publish("health_services", trashed);
	expect((await unpublishEntry(admin, "health_services", unpublished.id)).ok, "unpublish").toBe(
		true,
	);
	expect((await trashEntry(admin, "health_services", trashed.id)).ok, "trash").toBe(true);
	for (const fixture of [draft, unpublished, trashed]) {
		await expectSiteNotFound(page, `/health-services/${fixture.slug}`, fixture.title);
	}

	await expectPreviewRenders(
		page,
		admin,
		"health_services",
		draft,
		`/health-services/${draft.slug}`,
	);
});

test("the directory pages carry their title, description, absolute canonical address and OG tags, with the SEO fields first", async ({
	page,
}) => {
	const { siteTitle, separator } = await siteTitleParts(admin);
	const meta = (selector: string) => page.locator(selector).first();
	const plain = await createHealthService("seo-plain", { displayName: "รพ.สต.ค้นหาได้" });
	const seoTitle = `${SYNTHETIC_FIXTURE_MARK} ชื่อหน่วยบริการสำหรับเครื่องมือค้นหา`;
	const seoDescription = `${SYNTHETIC_FIXTURE_MARK} คำอธิบายหน่วยบริการจากช่อง SEO`;
	const tuned = await createHealthService("seo-tuned", {
		seo: { title: seoTitle, description: seoDescription },
	});
	await publish("health_services", plain);
	await publish("health_services", tuned);

	await page.goto(`/health-services/${plain.slug}`);
	await expect(page).toHaveTitle(`${plain.title}${separator}${siteTitle}`);
	await expect(meta('meta[name="description"]')).toHaveAttribute(
		"content",
		`ที่อยู่ เวลาทำการ ช่องทางติดต่อ และบริการของ ${plain.title}`,
	);
	await expect(meta('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}/health-services/${plain.slug}`,
	);
	await expect(meta('meta[property="og:title"]')).toHaveAttribute("content", plain.title);
	await expect(meta('meta[name="robots"]')).toHaveCount(0);

	await page.goto(`/health-services/${tuned.slug}`);
	await expect(page).toHaveTitle(`${seoTitle}${separator}${siteTitle}`);
	await expect(meta('meta[name="description"]')).toHaveAttribute("content", seoDescription);

	await page.goto("/health-services?page=1");
	await expect(page).toHaveTitle(`หน่วยบริการสุขภาพที่เกี่ยวข้อง${separator}${siteTitle}`);
	await expect(meta('meta[name="description"]')).toHaveAttribute("content", /.+/);
	await expect(meta('link[rel="canonical"]')).toHaveAttribute("href", `${origin}/health-services`);
});

test.describe("accessibility and reflow", () => {
	let paths: string[];

	test.beforeAll(async () => {
		const type = await createTerm("facility_type", "โรงพยาบาลชุมชน");
		const area = await createTerm("area", "ตำบลสอง");
		const service = await publishedService("a11y");
		const detailed = await createHealthService("a11y", {
			displayName: "โรงพยาบาลสอง",
			data: {
				affiliation_text: `${SYNTHETIC_FIXTURE_MARK} สำนักงานปลัดกระทรวงสาธารณสุข`,
				operational_status: "temporarily_closed",
				address: `${SYNTHETIC_FIXTURE_MARK} 1 หมู่ 1 ตำบลสอง อำเภอสอง จังหวัดแพร่`,
				opening_hours: `${SYNTHETIC_FIXTURE_MARK} ทุกวัน 24 ชั่วโมง`,
				public_contact: `${SYNTHETIC_FIXTURE_MARK} โทร 054 000 001`,
				coordinates: "18.48, 100.19",
			},
			taxonomies: { facility_type: [type.slug], area: [area.slug] },
			references: { offered_services: [service.id] },
		});
		await publish("health_services", detailed);
		const minimal = await createHealthService("a11y-minimal");
		await publish("health_services", minimal);
		paths = [
			"/health-services",
			`/health-services?area=${area.slug}&name=${encodeURIComponent("โรงพยาบาล")}`,
			`/health-services?area=${syntheticSlug("no-such-area")}`,
			`/health-services/${detailed.slug}`,
			`/health-services/${minimal.slug}`,
		];
	});

	testAccessibilityAndReflow("the directory pages", () => paths);
});
