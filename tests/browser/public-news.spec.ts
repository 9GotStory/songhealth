// News and Health News (#54; spec #51 "Public reads" and "Errors, redirects, preview and SEO").
//
// A citizen reads published News at /news (newest first, paginated), Health News at
// /news/health (News with any topic term, narrowed by ?topic=), and each News item at its
// canonical /news/{slug} address. Drafts, unpublished and trashed News never show anywhere,
// and their addresses answer the site 404. The topic filter of /news/health offers only the
// Health Topics that published News carries (spec #174 "Public list filters").
//
// Both lists open on the light hero (Feature 021 #698; spec #692 "The hero (every page)", "News and
// Health News"): the breadcrumb on one line, the H1, the lead, the two views as chips and, on
// Health News, a chip for each Health Topic. A first page that no topic narrows has its newest
// News in the hero's card and the others under ข่าวก่อนหน้านี้; any other view has the hero centred
// and every item as a picture card. The pager's look is public-pagination.spec.ts's, and the
// breadcrumb's one line public-breadcrumb.spec.ts's.
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness (third-party request guard, axe with the WCAG 2.2 AA tag set, desktop and 320 px
// widths). Fixtures are synthetic News, topic and category terms and media made through the
// native API, and removed afterwards together with the redirects their slug changes leave.
// The runtime may hold other News (the demo dataset, the Product Owner's own), so assertions
// look only at this suite's uniquely titled fixtures, and tests about "newest first" publish
// their fixtures last. A synthetic Health Content item stands for another list that carries a
// topic. One test needs a list with no News at all: it returns every published News to draft and
// publishes each again at its own date (public.helpers.ts BorrowedEntries).
//
// Platform behaviour relied on (emdash 1.1.0):
// - POST …/publish accepts `publishedAt` to backdate a publication; the development PAT's
//   Administrator holds content:publish_any
//   (src/astro/routes/api/content/[collection]/[id]/publish.ts).
// - An image field saved with only a media id takes its alt text from the media library
//   (src/media/normalize.ts mergeProviderData).
// - POST …/preview-url mints the signed preview link of a draft, and the site's settings `seo`
//   object is patched key by key, where null removes a key (src/settings/index.ts).
// - Deleting a media item removes its stored file and leaves the News that uses it unchanged
//   (src/api/handlers/media.ts handleMediaDelete).

import type { Locator, Page } from "@playwright/test";

import {
	CmsActor,
	cmsRequest,
	createOwnedTerm,
	createSyntheticDraft,
	deleteMedia,
	devAdminActor,
	gradientPng,
	nativeDataOf,
	nativeItemsOf,
	nativeRefusalOf,
	ONE_PAGE_SIZE,
	portableTextBlock,
	portableTextImage,
	publishEntryAt,
	removeSuiteFixtures,
	setMediaAlt,
	SYNTHETIC_FIXTURE_MARK,
	syntheticSlug,
	trashEntry,
	unpublishEntry,
	updateEntry,
	uploadSyntheticMedia,
	uploadSyntheticPicture,
	type DraftFields,
	type DraftFixture,
	type SyntheticTerm,
} from "./cms.helpers";
import {
	boxOf,
	canvasJpeg,
	deepField,
	DESKTOP_VIEWPORT,
	drawingRounds,
	drawingsShown,
	entersAfter,
	expect,
	expectBreadcrumb,
	expectFilteredEmpty,
	expectFocusRingWhole,
	expectImageLoaded,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	expectNoTextCutOff,
	expectPictureWhole,
	expectPreviewRenders,
	expectSiteNotFound,
	expectVisibleFocusOnEveryStop,
	heldBack,
	heroFormOf,
	HERO_WIDTHS,
	holdsNoLines,
	HOME_CRUMB,
	itemsPerRow,
	keepsEdge,
	listedItem,
	listedTitles,
	LONGEST_TITLE,
	LONGEST_TOPIC,
	OFF_CENTRE_FOCAL_POINT,
	menuEntry,
	ownTitles,
	pageDrawn,
	PHONE_VIEWPORT,
	pictureFrame,
	readFocusBelowWindow,
	roundsOf,
	SECTION_CRUMBS,
	selfRunningEnds,
	settled,
	SHOWN_BY_FOCUS_ALONE,
	shownAddress,
	shownOpacity,
	siteTitleParts,
	test,
	testAccessibilityAndReflow,
	TEXT_SPACING,
	textStyle,
	thaiDate,
	tokenColor,
	unsizedPhoto,
	waveAndNext,
	whileNonePublished,
	withLargeText,
	wordsUnderDrawings,
} from "./public.helpers";

/** The fixed number of News a list page shows. */
const PAGE_SIZE = 12;

/** The lead of /news, under its heading. */
const NEWS_LEAD = "ข่าวและประชาสัมพันธ์จากสำนักงานสาธารณสุขอำเภอสอง";

/** The lead of /news/health, under its heading. */
const HEALTH_NEWS_LEAD =
	"ข่าวสารด้านสุขภาพจากสำนักงานสาธารณสุขอำเภอสอง เลือกประเด็นสุขภาพที่สนใจได้";

/** What /news/health shows when its Health Topic matches nothing. */
const HEALTH_FILTERED_EMPTY = {
	message: "ไม่พบข่าวสุขภาพในประเด็นนี้",
	back: { label: "ดูข่าวสุขภาพทุกประเด็น", href: "/news/health" },
};

let admin: CmsActor;
let origin: string;
/** Synthetic terms this suite created, removed at the end. */
const ownedTerms: SyntheticTerm[] = [];
/** Old slugs of News whose slug a test changed: their redirects are removed at the end. */
const movedSlugs: string[] = [];

/** A synthetic term of `taxonomy`, labelled in Thai so it reads like a real one. */
const createTerm = (taxonomy: string, label: string) =>
	createOwnedTerm(admin, taxonomy, label, ownedTerms);

/** A synthetic News draft. Its title is unique, so a page shows it or does not. */
const createNews = (label: string, fields: DraftFields = {}) =>
	createSyntheticDraft(admin, "news", "ข่าว", label, fields);

/** Publish now, or backdated to `publishedAt`. Returns the stored publication instant. */
function publish(news: DraftFixture, publishedAt?: string): Promise<string> {
	return publishEntryAt(admin, "news", news.id, publishedAt);
}

/** The head metadata a search engine or a social preview reads. */
async function headOf(page: Page) {
	const meta = (selector: string) =>
		page
			.locator(selector)
			.first()
			.getAttribute("content", { timeout: 1000 })
			.catch(() => null);
	return {
		title: await page.title(),
		description: await meta('meta[name="description"]'),
		canonical: await page
			.locator('link[rel="canonical"]')
			.first()
			.getAttribute("href", { timeout: 1000 })
			.catch(() => null),
		ogTitle: await meta('meta[property="og:title"]'),
		ogDescription: await meta('meta[property="og:description"]'),
		ogUrl: await meta('meta[property="og:url"]'),
		ogType: await meta('meta[property="og:type"]'),
		ogImage: await meta('meta[property="og:image"]'),
		robots: await meta('meta[name="robots"]'),
	};
}

/** A list of News, as its page reads: /news, or /news/health with News of a Health Topic alone. */
interface NewsList {
	path: string;
	/** The page's H1. */
	title: string;
	/** Its name in the breadcrumb, after the crumbs before it. */
	crumb: string;
	crumbs: ReadonlyArray<readonly [label: string, href: string]>;
	lead: string;
	/** The chip of the two views that is the page's own. */
	view: string;
	/** The drawings at the corners of the hero's card, and around the centred hero. */
	drawings: { card: string[]; centred: string[] };
	/** What it says with no News at all. */
	empty: string;
}

const NEWS_LIST: NewsList = {
	path: "/news",
	title: "ข่าวประชาสัมพันธ์",
	crumb: "ข่าวสาร",
	crumbs: [HOME_CRUMB],
	lead: NEWS_LEAD,
	view: "ข่าวทั้งหมด",
	drawings: { card: ["megaphone", "heart"], centred: ["heart", "leaf", "shield", "megaphone"] },
	empty: "ยังไม่มีข่าว",
};
const HEALTH_LIST: NewsList = {
	path: "/news/health",
	title: "ข่าวสุขภาพ",
	crumb: "ข่าวสุขภาพ",
	crumbs: [HOME_CRUMB, SECTION_CRUMBS.news],
	lead: HEALTH_NEWS_LEAD,
	view: "ข่าวสุขภาพ",
	drawings: { card: ["heart", "megaphone"], centred: ["heart", "megaphone"] },
	empty: "ยังไม่มีข่าวสุขภาพ",
};
const NEWS_LISTS = [NEWS_LIST, HEALTH_LIST];

/** The heading over the News that follow the one in the hero's card. */
const EARLIER = "ข่าวก่อนหน้านี้";
/** The first chip of the Health Topics, which leads back to the whole list. */
const ANY_TOPIC = "ทุกประเด็น";

/** The parts of a list of News, as the page shows them now. */
function listParts(page: Page) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	const newest = hero.getByRole("article");
	return {
		main,
		hero,
		breadcrumb: hero.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		title: hero.getByRole("heading", { level: 1 }),
		lead: hero.locator("h1 + p"),
		views: hero.getByRole("navigation", { name: "มุมมองข่าว" }),
		topics: hero.getByRole("navigation", { name: "ประเด็นสุขภาพ" }),
		newest,
		card: newest.getByTestId("hero-card-surface"),
		earlier: main.getByRole("heading", { name: EARLIER, exact: true }),
		cards: main.locator('[data-testid="page-hero"] ~ *').getByRole("article"),
		cells: main
			.locator('[data-testid="page-hero"] ~ *')
			.getByRole("listitem")
			.filter({ has: page.getByRole("article") }),
		pager: page.getByRole("navigation", { name: "การแบ่งหน้า" }),
		message: main.getByTestId("empty-panel"),
	};
}

/** How the hero of a list lies as the page is laid out now. */
async function heroForm(page: Page) {
	const { hero, breadcrumb, title, lead, views, topics, card } = listParts(page);
	return heroFormOf(page, { hero, words: [breadcrumb, title, lead, views, topics], title, card });
}

/** Each chip of `row`, in order: its words, its address, and whether it shows and says it is on. */
function chipsOf(row: Locator) {
	return row.getByRole("link").evaluateAll((links) =>
		links.map((link) => {
			const style = getComputedStyle(link);
			return {
				label: link.textContent.trim(),
				href: link.getAttribute("href"),
				current: link.getAttribute("aria-current"),
				ground: style.backgroundColor,
				words: style.color,
				tall: link.getBoundingClientRect().height >= 44,
			};
		}),
	);
}

/** The chips `row` should show: the one named `chosen` in brand-dark, any other in white. */
async function chipsWith(
	page: Page,
	chips: ReadonlyArray<readonly [label: string, href: string]>,
	chosen: string | undefined,
) {
	const white = await tokenColor(page, "surface-base");
	const dark = await tokenColor(page, "brand-dark");
	const ink = await tokenColor(page, "text-primary");
	return chips.map(([label, href]) => ({
		label,
		href,
		current: label === chosen ? "true" : null,
		ground: label === chosen ? dark : white,
		words: label === chosen ? white : ink,
		tall: true,
	}));
}

/** The two views of the News, which every state of both lists offers. */
const VIEWS = [
	["ข่าวทั้งหมด", "/news"],
	["ข่าวสุขภาพ", "/news/health"],
] as const;

/** Publish `count` News of `topic` now, oldest first, and give them newest first. */
async function publishMany(
	label: string,
	count: number,
	topic?: SyntheticTerm,
	fields: DraftFields = {},
) {
	const published: DraftFixture[] = [];
	for (let index = 0; index < count; index += 1) {
		const item = await createNews(`${label}-${String(index).padStart(2, "0")}`, {
			...fields,
			...(topic ? { taxonomies: { topic: [topic.slug] } } : {}),
		});
		await publish(item);
		published.unshift(item);
	}
	return published;
}

/** A picture of `size` as an image field's value, with a focal point off its middle. */
async function pictureOf(name: string, size: { width: number; height: number }) {
	const png = gradientPng("#0b6b57", "#f2d17a", size);
	return {
		id: await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพ ${name}`, png),
		...OFF_CENTRE_FOCAL_POINT,
	};
}

const LANDSCAPE = { width: 1200, height: 750 };

/** A picture whose size EmDash could not record, as an image field's value (#696 retro). */
async function unsizedPicture(page: Page) {
	const { mediaId } = await uploadSyntheticMedia(admin, {
		filename: "news-unsized.jpg",
		file: {
			bytes: new Uint8Array(unsizedPhoto(await canvasJpeg(page, { width: 400, height: 600 }))),
			type: "image/jpeg",
		},
	});
	return { id: mediaId! };
}

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
	origin = admin.baseUrl;
});

test.afterAll(() => removeSuiteFixtures(admin, { terms: ownedTerms, movedSlugs }));

// First in the suite, while the runtime holds only its own News: each one is returned to draft
// for these two tests and published again at its own date.
test("with no published News each list opens on the centred hero with its two views and no Health Topic, over a white card with a dashed edge that holds a drawing and the list's message, with no way back, no card and no pager", async ({
	page,
}) => {
	test.setTimeout(180_000);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await whileNonePublished(admin, "news", async () => {
		for (const list of NEWS_LISTS) {
			const response = await page.goto(list.path);
			expect(response?.status(), `GET ${list.path}`).toBe(200);
			const parts = listParts(page);
			const { words, centred, card, covered } = await heroForm(page);
			seen[list.path] = {
				hero: { words, centred, card, covered },
				views: await chipsOf(parts.views),
				topics: await parts.topics.count(),
				articles: await parts.main.getByRole("article").count(),
				pager: await parts.pager.count(),
				message: (await parts.message.allTextContents()).map((text) => text.trim()),
				links: await parts.message.getByRole("link").count(),
				look: await emptyLook(parts.message),
			};
			expected[list.path] = {
				hero: { words: 4, centred: true, card: "none", covered: [] },
				views: await chipsWith(page, VIEWS, list.view),
				topics: 0,
				articles: 0,
				pager: 0,
				message: [list.empty],
				links: 0,
				look: await emptyLookAsSpecified(page),
			};
		}
	});
	expect(seen).toEqual(expected);
});

/** How the card of an empty list looks: its ground, its edge, and the drawing it holds. */
async function emptyLook(message: Locator) {
	if ((await message.count()) !== 1) return "missing";
	const { names, hidden } = await drawingsShown(message);
	return {
		...(await message.evaluate((card) => {
			const { backgroundColor, borderTopStyle, borderTopWidth } = getComputedStyle(card);
			return { ground: backgroundColor, edge: `${borderTopStyle} ${borderTopWidth}` };
		})),
		drawings: names,
		hidden,
	};
}

const emptyLookAsSpecified = async (page: Page) => ({
	ground: await tokenColor(page, "surface-base"),
	edge: "dashed 1px",
	drawings: ["news"],
	hidden: true,
});

/** Where the heading over the earlier News stands: over the cards of the region it names. */
async function earlierPlace(page: Page) {
	const { main, earlier } = listParts(page);
	if ((await earlier.count()) === 0) return "none";
	const region = main.getByRole("region", { name: EARLIER, exact: true });
	const cards = region.getByRole("article");
	const count = await cards.count();
	if (count === 0) return "over no cards";
	const heading = await boxOf(earlier, "the heading");
	const first = await boxOf(cards.first(), "the first card");
	return heading.y + heading.height <= first.y ? `over ${count} cards` : "beside or under them";
}

/** The space between the hero's lower edge and the footer, in px. */
async function roomUnderHero(page: Page) {
	const hero = await boxOf(listParts(page).hero, "the hero");
	const footer = await boxOf(page.getByRole("contentinfo"), "the footer");
	return Math.round(footer.y - hero.y - hero.height);
}

test("on a first page the newest News is in the hero's card with ล่าสุด, its date, its title, อ่านรายละเอียด and its picture, and is not repeated; the others follow under ข่าวก่อนหน้านี้, twelve News in all, and with one News alone no heading follows, only 28 px of room over the footer on a phone; a second page and a view narrowed to a Health Topic show the centred hero and every item as a card", async ({
	page,
}) => {
	test.setTimeout(180_000);
	const topic = await createTerm("topic", "วัคซีนผู้สูงอายุ");
	const published: DraftFixture[] = [];
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const read = async (path: string) => {
		await page.goto(path);
		const { hero, newest, card, cards } = listParts(page);
		return {
			hero: (await newest.count()) === 1 ? "with a card" : "centred",
			newest: (await hero.getByRole("article").getByRole("heading").allTextContents()).map((text) =>
				text.trim(),
			),
			// The date is read apart: its words are the day the suite runs.
			words: (await card.count())
				? (await card.innerText()).split("\n").filter((line) => line.trim())
				: [],
			picture: await card.locator("img").count(),
			earlier: await earlierPlace(page),
			level: [
				...new Set(
					await cards
						.getByRole("heading")
						.evaluateAll((headings) => headings.map((heading) => heading.localName)),
				),
			],
			cards: (await cards.getByRole("heading").allTextContents()).map((text) => text.trim()),
		};
	};
	const picture = await pictureOf("ข่าวล่าสุด", LANDSCAPE);
	try {
		await whileNonePublished(admin, "news", async () => {
			for (const count of [1, 2, PAGE_SIZE, PAGE_SIZE + 1]) {
				published.unshift(
					...(await publishMany(`count-${count}`, count - published.length, topic, {
						data: { featured_image: picture },
					})),
				);
				const titles = published.map(({ title }) => title);
				const today = thaiDate(new Date().toISOString());
				for (const { path } of NEWS_LISTS) {
					const state = `${path} with ${count} News`;
					seen[state] = await read(path);
					expected[state] = {
						hero: "with a card",
						newest: [titles[0]],
						words: ["ล่าสุด", today, titles[0], "อ่านรายละเอียด"],
						picture: 1,
						earlier: count > 1 ? `over ${Math.min(count, PAGE_SIZE) - 1} cards` : "none",
						level: count > 1 ? ["h3"] : [],
						cards: titles.slice(1, PAGE_SIZE),
					};
					// On a phone the window's height leaves no room by itself.
					if (count === 1) {
						await page.setViewportSize({ width: 375, height: 667 });
						seen[`${state}, room over the footer`] = await roomUnderHero(page);
						expected[`${state}, room over the footer`] = 28;
						await page.setViewportSize(DESKTOP_VIEWPORT);
					}
				}
			}
			const titles = published.map(({ title }) => title);
			for (const [path, cards] of [
				["/news?page=2", titles.slice(PAGE_SIZE)],
				["/news/health?page=2", titles.slice(PAGE_SIZE)],
				[`/news/health?topic=${topic.slug}`, titles.slice(0, PAGE_SIZE)],
				[`/news/health?topic=${topic.slug}&page=2`, titles.slice(PAGE_SIZE)],
			] as const) {
				seen[path] = await read(path);
				expected[path] = {
					hero: "centred",
					newest: [],
					words: [],
					picture: 0,
					earlier: "none",
					level: ["h2"],
					cards,
				};
			}
		});
	} finally {
		for (const item of published) await unpublishEntry(admin, "news", item.id);
	}
	expect(seen).toEqual(expected);
});

test("/news lists only published News, newest first, each with its date and its own address", async ({
	page,
}) => {
	const older = await createNews("older");
	const newer = await createNews("newer");
	const draft = await createNews("draft");
	const unpublished = await createNews("unpublished");
	const trashed = await createNews("trashed");
	await publish(unpublished);
	await publish(trashed);
	const olderAt = await publish(older);
	const newerAt = await publish(newer);
	expect((await unpublishEntry(admin, "news", unpublished.id)).ok, "unpublish").toBe(true);
	expect((await trashEntry(admin, "news", trashed.id)).ok, "trash").toBe(true);

	const response = await page.goto("/news");
	expect(response?.status(), "GET /news").toBe(200);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("ข่าวประชาสัมพันธ์");
	await expect(menuEntry(page, "ข่าวสาร")).toHaveAttribute("aria-current", "page");
	await expectBreadcrumb(page, [HOME_CRUMB], "ข่าวสาร");

	const titles = await listedTitles(page);
	expect(
		ownTitles(titles, [older, newer, draft, unpublished, trashed]),
		"published only, newest first",
	).toEqual([newer.title, older.title]);

	for (const [news, at] of [
		[newer, newerAt],
		[older, olderAt],
	] as const) {
		const card = page.getByRole("article").filter({ hasText: news.title });
		await expect(card.getByRole("link", { name: news.title })).toHaveAttribute(
			"href",
			`/news/${news.slug}`,
		);
		await expect(card.locator("time")).toHaveText(thaiDate(at));
	}
});

test("/news pages through older News with the page number in the address, and ignores a page number that is not one", async ({
	page,
}) => {
	const fixtures: DraftFixture[] = [];
	for (let index = 0; index <= PAGE_SIZE; index += 1) {
		fixtures.push(await createNews(`page-${String(index).padStart(2, "0")}`));
	}
	for (const news of fixtures) await publish(news);
	const newestFirst = fixtures.toReversed();

	await page.goto("/news");
	const firstPage = ownTitles(await listedTitles(page), fixtures);
	expect(firstPage[0], "the newest News leads the first page").toBe(newestFirst[0].title);
	expect(firstPage, "the oldest fixture is past the first page").not.toContain(fixtures[0].title);

	const pagination = page.getByRole("navigation", { name: "การแบ่งหน้า" });
	await expect(pagination.getByRole("link", { name: "หน้าก่อนหน้า" })).toHaveCount(0);
	await pagination.getByRole("link", { name: "หน้าถัดไป" }).click();
	await expect(page).toHaveURL(/\/news\?page=2$/);
	const secondPage = ownTitles(await listedTitles(page), fixtures);
	expect([...firstPage, ...secondPage], "the pages continue the newest-first order").toEqual(
		newestFirst.map((news) => news.title).slice(0, firstPage.length + secondPage.length),
	);
	expect(secondPage, "the oldest fixture is on the second page").toContain(fixtures[0].title);
	await expect(
		page
			.getByRole("navigation", { name: "การแบ่งหน้า" })
			.getByRole("link", { name: "หน้าก่อนหน้า" }),
	).toHaveAttribute("href", "/news");

	for (const invalid of ["abc", "0", "-3", "2.5", "1e1", "99999999999"]) {
		const response = await page.goto(`/news?page=${encodeURIComponent(invalid)}`);
		expect(response?.status(), `?page=${invalid} is ignored, not an error`).toBe(200);
		expect(
			ownTitles(await listedTitles(page), fixtures)[0],
			`?page=${invalid} shows the first page`,
		).toBe(newestFirst[0].title);
		expect((await headOf(page)).canonical, `?page=${invalid} names the first page canonical`).toBe(
			`${origin}/news`,
		);
	}

	const beyond = await page.goto("/news?page=10000");
	expect(beyond?.status(), "a page past the end is not an error").toBe(200);
	await expect(page.getByRole("article")).toHaveCount(0);
	await expect(page.getByRole("main").getByText("ไม่พบข่าวในหน้านี้")).toBeVisible();
	await expect(
		page.getByRole("main").getByRole("link", { name: "กลับไปหน้าแรกของรายการ" }),
	).toHaveAttribute("href", "/news");
});

/** The widths a list's cards are read at, on both sides of 640 and 1,024 px. */
const CARD_WIDTHS = [1440, 1100, 1024, 1023, 768, 640, 639, 375, 320];

/** The hero's room over its breadcrumb and the height of its wave, in px. */
async function heroHeights(page: Page) {
	const { hero, breadcrumb } = listParts(page);
	const band = await boxOf(hero, "the hero");
	const wave = await boxOf(hero.getByTestId("hero-wave"), "the wave");
	return {
		over: Math.round((await boxOf(breadcrumb, "the breadcrumb")).y - band.y),
		wave: Math.round(wave.height),
	};
}

/** The words of each link of the page's own part that is under 44 px high or wide. */
function smallTargets(page: Page) {
	return listParts(page)
		.main.getByRole("link")
		.evaluateAll((links) =>
			links
				.filter((link) => {
					const { width, height } = link.getBoundingClientRect();
					return width < 44 || height < 44;
				})
				.map((link) => link.textContent.trim()),
		);
}

for (const list of NEWS_LISTS) {
	test(`${list.path} opens on a light hero with its breadcrumb, H1, lead and chips one under another, its card at their right from 1,024 px and under them below, two drawings at the card's corners that reach no word, and a low wave of the next section's white; its second page, and a view narrowed to a Health Topic, have them centred, with drawings around from 1,024 px; each target is 44 px and nothing is past the window`, async ({
		page,
	}) => {
		test.setTimeout(120_000);
		const topic = await createTerm("topic", "โรคไม่ติดต่อเรื้อรัง");
		await publishMany("hero", PAGE_SIZE + 1, topic, {
			data: { featured_image: await pictureOf("ในหัวหน้า", LANDSCAPE) },
		});
		const words = list === HEALTH_LIST ? 5 : 4;
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		const paths: Array<[path: string, withCard: boolean]> = [
			[list.path, true],
			[`${list.path}?page=2`, false],
		];
		if (list === HEALTH_LIST) paths.push([`${list.path}?topic=${topic.slug}`, false]);
		for (const [path, withCard] of paths) {
			await page.goto(path);
			const { hero, title, lead } = listParts(page);
			await expectBreadcrumb(page, list.crumbs, list.crumb);
			seen[path] = {
				title: (await title.allTextContents()).map((text) => text.trim()),
				lead: await lead.allTextContents(),
				deepFields: await deepField(page).count(),
			};
			expected[path] = { title: [list.title], lead: [list.lead], deepFields: 0 };
			const white = await tokenColor(page, "surface-base");
			for (const width of HERO_WIDTHS) {
				await page.setViewportSize({ width, height: 900 });
				await expectNoHorizontalScroll(page, `${path} at ${width} px`);
				const where = `${path} at ${width} px`;
				seen[where] = {
					...(await heroForm(page)),
					wave: (await hero.count()) ? await waveAndNext(hero) : "no hero",
					heights: await heroHeights(page),
					smallTargets: await smallTargets(page),
					size: Math.round((await textStyle(page.getByRole("heading", { level: 1 }))).size),
				};
				expected[where] = {
					words,
					stacked: true,
					// Below 1,024 px the words beside no card fill the column, whose middle is the window's.
					centred: withCard && width >= 1024 ? false : expect.any(Boolean),
					aligned: !withCard,
					card: !withCard ? "none" : width >= 1024 ? "beside" : "under",
					drawings: withCard ? list.drawings.card : width >= 1024 ? list.drawings.centred : [],
					hidden: true,
					covered: [],
					wave: { wave: white, whole: true, next: white },
					// Lower than the Homepage's, whose words start 36 px or more down, over a 48 px wave.
					heights: { over: 12, wave: Math.round(Math.min(84, Math.max(36, width * 0.056))) },
					smallTargets: [],
					// `text-page-title`, 30 to 52 px by the window's width.
					size: Math.round(Math.min(52, Math.max(30, width * 0.044))),
				};
				if (!withCard) (expected[where] as Record<string, unknown>).centred = true;
			}
			await page.setViewportSize(DESKTOP_VIEWPORT);
		}
		expect(seen).toEqual(expected);
	});
}

test("each list offers the two views as chips, the page's own chosen in brand-dark with white words and named as current on every page and view of it; the others turn their edge brand-primary under the pointer, and each opens its list", async ({
	page,
}) => {
	const topic = await createTerm("topic", "อนามัยแม่และเด็ก");
	await publishMany("views", 1, topic);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [path, chosen] of [
		["/news", "ข่าวทั้งหมด"],
		["/news?page=10000", "ข่าวทั้งหมด"],
		["/news/health", "ข่าวสุขภาพ"],
		[`/news/health?topic=${topic.slug}`, "ข่าวสุขภาพ"],
		["/news/health?page=10000", "ข่าวสุขภาพ"],
	] as const) {
		await page.goto(path);
		seen[path] = await chipsOf(listParts(page).views);
		expected[path] = await chipsWith(page, VIEWS, chosen);
	}
	await page.goto("/news");
	const other = listParts(page).views.getByRole("link", { name: "ข่าวสุขภาพ", exact: true });
	const edge = () =>
		other.evaluateAll((links) => links.map((link) => getComputedStyle(link).borderTopColor));
	seen["at rest"] = await edge();
	expected["at rest"] = [await tokenColor(page, "border-default")];
	if (await other.count()) await other.hover();
	const primary = [await tokenColor(page, "brand-primary")];
	seen["under the pointer"] = await settled(edge, primary);
	expected["under the pointer"] = primary;
	if (await other.count()) await other.click();
	seen.opened = shownAddress(page);
	expected.opened = "/news/health";
	expect(seen).toEqual(expected);
});

test("Health News offers ทุกประเด็น and then a chip for each Health Topic that published News carries, in the topics' order, and no topic only a draft or another list carries; each opens the list narrowed to it at ?topic=, where it is the chosen one, and the canonical address and the pager keep it; a topic of no News matches nothing, with no topic chosen; ทุกประเด็น leads back, and the old select is gone", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const vaccine = await createTerm("topic", "ก วัคซีน");
	const dengue = await createTerm("topic", "ข ไข้เลือดออก");
	const draftOnly = await createTerm("topic", "ค สุขภาพช่องปาก");
	const contentOnly = await createTerm("topic", "ง การแพทย์แผนไทย");
	const own = [vaccine, dengue, draftOnly, contentOnly];
	const vaccineNews = await publishMany("health-vaccine", PAGE_SIZE + 1, vaccine);
	const [dengueNews] = await publishMany("health-dengue", 1, dengue);
	const [plainNews] = await publishMany("health-none", 1);
	const draftNews = await createNews("health-draft", {
		taxonomies: { topic: [draftOnly.slug, vaccine.slug] },
	});
	const content = await createSyntheticDraft(admin, "health_content", "ความรู้สุขภาพ", "topics", {
		taxonomies: { topic: [contentOnly.slug] },
	});
	await publishEntryAt(admin, "health_content", content.id);
	const all = [...vaccineNews, dengueNews, plainNews, draftNews];
	const topicPath = (term: SyntheticTerm) => `/news/health?topic=${term.slug}`;

	/** The first chip and the suite's own, since the runtime holds other topics too. */
	const ownChips = async () => {
		const chips = await chipsOf(listParts(page).topics);
		return chips.filter(
			({ label }, index) => index === 0 || own.some((term) => term.label === label),
		);
	};
	const offered = [
		[ANY_TOPIC, "/news/health"],
		[vaccine.label, topicPath(vaccine)],
		[dengue.label, topicPath(dengue)],
	] as const;
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};

	await page.goto("/news/health");
	seen.whole = {
		// The words in sight over the row, whose name alone could come from `aria-label`.
		label: (await listParts(page).topics.innerText()).split("\n")[0].trim(),
		chips: await ownChips(),
		forms: await page.getByRole("main").getByRole("form").count(),
		selects: await page.getByRole("main").getByRole("combobox").count(),
		listed: ownTitles(await listedTitles(page), all).slice(0, 2),
	};
	expected.whole = {
		label: "ประเด็นสุขภาพ",
		chips: await chipsWith(page, offered, ANY_TOPIC),
		forms: 0,
		selects: 0,
		listed: [dengueNews.title, vaccineNews[0].title],
	};

	const chip = listParts(page).topics.getByRole("link", { name: vaccine.label, exact: true });
	if (await chip.count()) await chip.click();
	seen.opened = shownAddress(page);
	expected.opened = topicPath(vaccine);
	await page.goto(topicPath(vaccine));
	seen.narrowed = {
		chips: await ownChips(),
		listed: ownTitles(await listedTitles(page), all),
		canonical: (await headOf(page)).canonical,
		next: await listParts(page)
			.pager.getByRole("link", { name: "หน้าถัดไป" })
			.getAttribute("href", { timeout: 1000 })
			.catch(() => null),
	};
	expected.narrowed = {
		chips: await chipsWith(page, offered, vaccine.label),
		listed: vaccineNews.slice(0, PAGE_SIZE).map(({ title }) => title),
		canonical: `${origin}${topicPath(vaccine)}`,
		next: `${topicPath(vaccine)}&page=2`,
	};
	await page.goto(`${topicPath(vaccine)}&page=2`);
	seen["its second page"] = {
		chips: await ownChips(),
		listed: ownTitles(await listedTitles(page), all),
		canonical: (await headOf(page)).canonical,
	};
	expected["its second page"] = {
		chips: await chipsWith(page, offered, vaccine.label),
		listed: [vaccineNews.at(-1)!.title],
		canonical: `${origin}${topicPath(vaccine)}&page=2`,
	};

	for (const slug of [draftOnly.slug, contentOnly.slug, syntheticSlug("no-such-topic")]) {
		const path = `/news/health?topic=${slug}`;
		await expectFilteredEmpty(page, path, HEALTH_FILTERED_EMPTY);
		seen[path] = {
			chips: await ownChips(),
			look: await emptyLook(listParts(page).message),
			pager: await listParts(page).pager.count(),
		};
		expected[path] = {
			chips: await chipsWith(page, offered, undefined),
			look: await emptyLookAsSpecified(page),
			pager: 0,
		};
	}
	const back = listParts(page).topics.getByRole("link", { name: ANY_TOPIC, exact: true });
	if (await back.count()) await back.click();
	seen.back = shownAddress(page);
	expected.back = "/news/health";
	expect(seen).toEqual(expected);
});

test("a picture card shows a portrait, a square and a landscape picture whole on surface-soft, 12 px inside a 4:3 frame from 640 px and in a 96 px square below, and the same frame with a newspaper where a picture is missing or deleted; its date, on Health News its Health Topic after a dot, and its whole title stand under the picture, or beside it below 640 px; the cards go three, two and one to a row", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const topic = await createTerm("topic", "คุ้มครองผู้บริโภค");
	const unsized = await unsizedPicture(page);
	const taxonomies = { topic: [topic.slug] };
	const summary = "สรุปที่การ์ดไม่แสดง";
	const items: Array<readonly [shape: string, item: DraftFixture, at: string]> = [];
	for (const [shape, size] of [
		["portrait", ONE_PAGE_SIZE],
		["square", { width: 800, height: 800 }],
		["landscape", LANDSCAPE],
		["unsized", unsized],
		["missing", undefined],
		["deleted", LANDSCAPE],
	] as const) {
		const featured_image = size && ("id" in size ? size : await pictureOf(shape, size));
		const item = await createSyntheticDraft(admin, "news", LONGEST_TITLE, `card-${shape}`, {
			data: { summary, ...(featured_image && { featured_image }) },
			taxonomies,
		});
		items.unshift([shape, item, await publish(item)]);
		if (shape === "deleted") {
			const removed = await deleteMedia(admin, featured_image!.id);
			expect(removed.ok, `deleting the picture: ${nativeRefusalOf(removed)}`).toBe(true);
		}
	}
	// The newest is in the hero's card, so every shape is a card under it.
	await publishMany("card-newest", 1, topic);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const soft = await tokenColorAt(page, "surface-soft");
	for (const list of NEWS_LISTS) {
		await page.goto(list.path);
		const { cards, cells } = listParts(page);
		for (const width of CARD_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			await expectNoHorizontalScroll(page, `${list.path} at ${width} px`);
			const rows = await itemsPerRow(cells);
			seen[`${list.path} at ${width} px`] = rows.slice(0, 1);
			expected[`${list.path} at ${width} px`] = [width >= 1024 ? 3 : width >= 640 ? 2 : 1];
			for (const [shape, item, at] of items) {
				const where = `${list.path}, ${shape}, at ${width} px`;
				const card = cards.filter({ hasText: item.title });
				seen[where] = await pictureCardForm(card, item.title);
				expected[where] = {
					frame: width >= 640 ? "4:3" : "96 x 96",
					ground: soft,
					picture:
						shape === "missing" || shape === "deleted"
							? "lucide-newspaper"
							: `whole, ${width >= 640 ? 12 : 0} px inside`,
					words: width >= 640 ? "under" : "beside",
					facts: list === HEALTH_LIST ? `${thaiDate(at)} · ${topic.label}` : thaiDate(at),
					title: true,
					summary: 0,
					links: 1,
				};
			}
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
	expect(seen).toEqual(expected);
});

test("a News of two Health Topics names the first on Health News, and in a view narrowed to either names the one chosen", async ({
	page,
}) => {
	const [one, two] = [await createTerm("topic", "ก หัวใจ"), await createTerm("topic", "ข ไต")];
	const item = await createNews("two-topics", { taxonomies: { topic: [one.slug, two.slug] } });
	await publish(item);
	// The newest is in the hero's card, which names no topic.
	await publishMany("two-topics-newest", 1, one);
	const topicOn = async (path: string) => {
		await page.goto(path);
		const facts = listParts(page).cards.filter({ hasText: item.title }).locator("p").first();
		return (await facts.innerText()).split("·").at(-1)?.trim();
	};
	expect({
		// The first by its name, the order EmDash gives an entry's terms.
		every: await topicOn("/news/health"),
		one: await topicOn(`/news/health?topic=${one.slug}`),
		two: await topicOn(`/news/health?topic=${two.slug}`),
	}).toEqual({ every: one.label, one: one.label, two: two.label });
});

/** A token's colour, read on a page of the site. */
async function tokenColorAt(page: Page, name: string): Promise<string> {
	await page.goto("/news");
	return tokenColor(page, name);
}

/** How a picture card named `title` lies: its frame, its picture, and its words. */
async function pictureCardForm(card: Locator, title: string) {
	const frame = pictureFrame(card);
	const heading = card.getByRole("heading", { name: title, exact: true });
	if ((await frame.count()) !== 1 || (await heading.count()) !== 1) return "missing";
	await card.scrollIntoViewIfNeeded();
	const box = await boxOf(frame, title);
	const words = await boxOf(heading, title);
	const date = await boxOf(card.locator("time"), title);
	const picture = card.locator("img");
	let shown: string | null = await frame
		.locator("svg")
		.evaluateAll(
			(icons) =>
				icons.flatMap((icon) => [...icon.classList]).find((c) => c.startsWith("lucide-")) ?? "",
		);
	if (await picture.count()) {
		await expectPictureWhole(picture, title);
		const inside = await boxOf(picture, title);
		shown = `whole, ${Math.round(inside.x - box.x)} px inside`;
	}
	return {
		frame:
			Math.abs(box.width / box.height - 4 / 3) < 0.02
				? "4:3"
				: `${Math.round(box.width)} x ${Math.round(box.height)}`,
		ground: await frame.evaluate((element) => getComputedStyle(element).backgroundColor),
		picture: shown,
		words:
			date.y >= box.y + box.height && words.y >= date.y + date.height - 1
				? "under"
				: words.x >= box.x + box.width && words.y >= date.y + date.height - 1
					? "beside"
					: "elsewhere",
		facts: (await card.locator("p").first().innerText()).replace(/\s+/g, " ").trim(),
		title: await holdsNoLines(heading),
		summary: await card.getByText("สรุปที่การ์ดไม่แสดง").count(),
		links: await card.getByRole("link", { name: title, exact: true }).count(),
	};
}

/** The box of `picture`, whose shape must be its file's own. */
async function uncroppedBox(picture: Locator) {
	const { width, height, natural } = await picture.evaluate((image: HTMLImageElement) => {
		const { width, height } = image.getBoundingClientRect();
		return { width, height, natural: image.naturalWidth / image.naturalHeight };
	});
	expect(width / height, "the picture's own shape").toBeCloseTo(natural, 1);
	return { width, height };
}

test("the hero's card shows a landscape, a square and a portrait picture whole, 440 px high at most, in at most 45% of the card from 640 px, in 340 px from 1,280 px and across the card below; without a picture it is its words alone", async ({
	page,
}) => {
	test.setTimeout(60_000);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [shape, size] of [
		["landscape", LANDSCAPE],
		["square", { width: 800, height: 800 }],
		["portrait", ONE_PAGE_SIZE],
		["unsized", await unsizedPicture(page)],
		["none", undefined],
	] as const) {
		const featured_image = size && ("id" in size ? size : await pictureOf(`การ์ด ${shape}`, size));
		const data = featured_image ? { featured_image } : {};
		const item = await createNews(`hero-${shape}`, { data });
		await publish(item);
		await page.goto("/news");
		const { card } = listParts(page);
		for (const width of [1440, 1024, 1023, 640, 639, 320]) {
			await page.setViewportSize({ width, height: 900 });
			const where = `${shape} at ${width} px`;
			const picture = card.locator("img");
			expected[where] = size ? { whole: true, high: true, share: true } : "no picture";
			if ((await picture.count()) === 0) {
				seen[where] = "no picture";
				continue;
			}
			// Nothing says how wide an unsized picture shows, so its `sizes` is not read.
			const shown =
				shape === "unsized"
					? await uncroppedBox(picture)
					: await expectPictureWhole(picture, where);
			const box = await boxOf(card, where);
			seen[where] = {
				whole: true,
				high: shown.height <= 440.5,
				share: shown.width <= (width >= 1280 ? 340.5 : box.width * (width >= 640 ? 0.46 : 1)),
			};
		}
		seen[shape] = (await card.getByRole("heading", { level: 2 }).allTextContents()).map((text) =>
			text.trim(),
		);
		expected[shape] = [item.title];
	}
	expect(seen).toEqual(expected);
});

test("under the pointer and on the keyboard's focus a picture card's picture grows by 4 % and its title is underlined, where the hero's card rises 4 px on both; with reduced motion preferred neither moves", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const data = { featured_image: await pictureOf("ใต้ตัวชี้", LANDSCAPE) };
	const [, second] = await publishMany("answers", 2, undefined, { data });
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const motion of ["reduce", "no-preference"] as const) {
		await page.emulateMedia({ reducedMotion: motion });
		await page.goto("/news");
		const { card: hero, cards, newest: heroArticle } = listParts(page);
		const card = cards.filter({ hasText: second.title });
		const heading = card.getByRole("heading");
		const moves = motion === "no-preference";
		for (const [name, part, read, still, answered] of [
			[
				"a picture card",
				card,
				async () => ({
					grown: (await boxOf(card.locator("img"), "its picture")).width,
					underlined: (await textStyle(heading)).underline,
				}),
				(rest: Record<string, unknown>) => ({ ...rest, underlined: false }),
				(rest: Record<string, unknown>) => ({
					grown: expect.closeTo((rest.grown as number) * (moves ? 1.04 : 1), 0),
					underlined: true,
				}),
			],
			[
				"the hero's card",
				heroArticle,
				async () => ({
					top: Math.round(
						(await boxOf(hero, "its surface")).y - (await boxOf(heroArticle, "its place")).y,
					),
				}),
				() => ({ top: 0 }),
				() => ({ top: moves ? -4 : 0 }),
			],
		] as const) {
			const label = `${name}, motion: ${motion}`;
			if ((await part.count()) === 0) {
				seen[label] = "missing";
				continue;
			}
			await page.mouse.move(0, 0);
			await part.scrollIntoViewIfNeeded();
			await expect.poll(() => shownOpacity(part), { message: `${name} has come in` }).toBe(1);
			const rest = await read();
			seen[`${label}, at rest`] = rest;
			expected[`${label}, at rest`] = still(rest);
			await part.hover();
			seen[`${label}, under the pointer`] = await settled(read, answered(rest));
			expected[`${label}, under the pointer`] = answered(rest);
			await page.mouse.move(0, 0);
			await settled(read, rest);
			await page.keyboard.press("Tab");
			await expectFocusRingWhole(part.getByRole("link"), label);
			seen[`${label}, with focus`] = await settled(read, answered(rest));
			expected[`${label}, with focus`] = answered(rest);
		}
	}
	expect(seen).toEqual(expected);
});

test("a page past the last of each list keeps the centred hero and shows ไม่พบข่าวในหน้านี้ with its way back in the empty state's card, and no pager", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const { path } of NEWS_LISTS) {
		await page.goto(`${path}?page=10000`);
		const { message, newest, pager } = listParts(page);
		const back = page.getByRole("main").getByRole("link", { name: "กลับไปหน้าแรกของรายการ" });
		await expect(page.getByText("ไม่พบข่าวในหน้านี้", { exact: true })).toBeVisible();
		await expect(back).toHaveAttribute("href", path);
		await expect(pager).toHaveCount(0);
		seen[path] = {
			look: await emptyLook(message),
			newest: await newest.count(),
			tall: (await boxOf(back, "the way back")).height >= 44,
			centred: (await heroFormOrNone(page))?.centred,
		};
		expected[path] = {
			look: await emptyLookAsSpecified(page),
			newest: 0,
			tall: true,
			centred: true,
		};
	}
	expect(seen).toEqual(expected);
});

/** The hero's form, or undefined where the page has no light hero. */
const heroFormOrNone = async (page: Page) =>
	(await listParts(page).hero.count()) ? heroForm(page) : undefined;

test("on each list every text is whole from 320 to 1,440 px with the longest title and topic, as it is, with SC 1.4.12's spacing and at a text size of 200%; a date stays on one line but at that size, the page never scrolls sideways, no title is held to a number of lines and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(180_000);
	const topic = await createTerm("topic", LONGEST_TOPIC);
	const longest = [];
	for (const index of [1, 2, 3]) {
		const item = await createSyntheticDraft(admin, "news", LONGEST_TITLE, `whole-${index}`, {
			data: { featured_image: await pictureOf(`ชื่อยาว ${index}`, LANDSCAPE) },
			taxonomies: { topic: [topic.slug] },
		});
		await publish(item);
		longest.unshift(item);
	}
	const faults: string[] = [];
	const read = async (view: Page, state: string) => {
		for (const path of [
			"/news",
			"/news/health",
			`/news/health?topic=${topic.slug}`,
			"/news?page=10000",
		]) {
			await view.goto(path);
			if (state === "spacing") await view.addStyleTag({ content: TEXT_SPACING });
			for (const width of HERO_WIDTHS) {
				await view.setViewportSize({ width, height: 900 });
				const where = `${path}, ${state}, at ${width} px`;
				for (const check of [
					() => expectNoHorizontalScroll(view, where),
					() => expectNoTextCutOff(view, where, "main"),
				]) {
					await check().catch((error: Error) => faults.push(error.message.slice(0, 600)));
				}
				const { hero, main } = listParts(view);
				// A date is one line; a text size of 200% may leave its column no room for that.
				const broken = await main
					.locator("time")
					.evaluateAll((dates) => dates.filter((date) => date.getClientRects().length > 1).length);
				if (broken && state !== "200%") faults.push(`${where}: ${broken} dates on two lines`);
				if (await hero.count()) {
					for (const words of await wordsUnderDrawings(hero)) {
						faults.push(`${where}: a drawing over ${words}`);
					}
				}
				for (const [index, title] of (
					await main.getByRole("article").getByRole("heading").all()
				).entries()) {
					if (!(await holdsNoLines(title))) faults.push(`${where}: title ${index + 1} held`);
				}
			}
		}
	};
	await page.goto("/news");
	expect(ownTitles(await listedTitles(page), longest), "the three lead the list").toHaveLength(3);
	await read(page, "as it is");
	await read(page, "spacing");
	await withLargeText({ playwright, baseURL }, (large) => read(large, "200%"));
	expect(faults).toEqual([]);
});

test("under forced colours the hero's card, each chip, a picture card, the pager's button and the empty state's card and button keep an edge, the chosen chip's thicker than another's, and the hero draws no light", async ({
	page,
}) => {
	const topic = await createTerm("topic", "สีบังคับ");
	await publishMany("forced", PAGE_SIZE + 1, topic);
	await page.emulateMedia({ forcedColors: "active" });
	await page.goto("/news/health");
	const { hero, card, cards, views, topics, pager } = listParts(page);
	const edge = (part: Locator) =>
		part.evaluateAll((parts) =>
			parts.map((one) => parseFloat(getComputedStyle(one).borderTopWidth)),
		);
	const chosen = views.getByRole("link", { name: "ข่าวสุขภาพ", exact: true });
	const other = views.getByRole("link", { name: "ข่าวทั้งหมด", exact: true });
	const seen: Record<string, unknown> = {
		"the hero's card": await keepsEdge(card),
		"the chosen view": await keepsEdge(chosen),
		"the other view": await keepsEdge(other),
		"a topic": await keepsEdge(topics.getByRole("link", { name: topic.label, exact: true })),
		"a picture card": await keepsEdge(cards.first()),
		"the pager's button": await keepsEdge(pager.getByRole("link", { name: "หน้าถัดไป" })),
		"the chosen one stands out":
			((await edge(chosen))[0] ?? 0) > ((await edge(other))[0] ?? Number.POSITIVE_INFINITY),
		lights: await hero.evaluateAll((heroes) =>
			heroes.flatMap((one) =>
				[one, ...one.querySelectorAll("*")]
					.map((part) => getComputedStyle(part).backgroundImage)
					.filter((image) => image.includes("gradient")),
			),
		),
	};
	await page.goto("/news?page=10000");
	seen["the empty state's card"] = await keepsEdge(listParts(page).message);
	seen["the empty state's button"] = await keepsEdge(listParts(page).message.getByRole("link"));
	expect(seen).toEqual({
		"the hero's card": true,
		"the chosen view": true,
		"the other view": true,
		"a topic": true,
		"a picture card": true,
		"the pager's button": true,
		"the chosen one stands out": true,
		lights: [],
		"the empty state's card": true,
		"the empty state's button": true,
	});
});

test("each list moves only when motion is allowed: its hero, its pager and an empty state show at once, each drawing plays one round, a card below the window waits and shows as it comes in or takes the keyboard's focus, and nothing moves by itself for more than five seconds; with reduced motion preferred, and on paper, nothing moves, and the page is as high either way", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const topic = await createTerm("topic", "การเคลื่อนไหว");
	await publishMany("motion", PAGE_SIZE + 1, topic, {
		data: { featured_image: await pictureOf("การเคลื่อนไหว", LANDSCAPE) },
	});
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const height = () => page.evaluate(() => document.documentElement.scrollHeight);
	const running = () => page.evaluate(() => document.getAnimations().length);
	for (const list of NEWS_LISTS) {
		const { hero, main, cards, pager, message, title, lead, views } = listParts(page);
		await page.emulateMedia({ reducedMotion: "reduce", media: "screen" });
		await page.goto(list.path);
		if ((await cards.count()) === 0) {
			seen[list.path] = "no card under the hero";
			expected[list.path] = "cards";
			continue;
		}
		const still = { running: await running(), held: await heldBack(main), height: await height() };
		await page.emulateMedia({ reducedMotion: "no-preference", media: "print" });
		await page.goto(list.path);
		const paper = { running: await running(), held: await heldBack(main) };
		await page.emulateMedia({ media: "screen" });
		await page.goto(list.path);
		await pageDrawn(page);
		const last = cards.last();
		const atOnce: Record<string, number> = {};
		for (const [name, part] of Object.entries({ title, lead, views, pager })) {
			atOnce[name] = (await part.count()) === 1 ? await entersAfter(part) : NaN;
		}
		const moving = {
			atOnce,
			drawings: (await hero.count()) ? await drawingRounds(hero) : "no hero",
			waits: await shownOpacity(last),
			height: await height(),
			longest: Math.max(0, ...(await selfRunningEnds(page.locator("html")))) <= 5_000,
		};
		await last.scrollIntoViewIfNeeded();
		const comes = await settled(() => shownOpacity(last), 1);
		await page.goto(list.path);
		const focused = await readFocusBelowWindow(last);
		await page.goto(`${list.path}?page=10000`);
		const empty = {
			enters: (await message.count()) ? await entersAfter(message) : NaN,
			drawings: (await hero.count()) ? await drawingRounds(hero) : "no hero",
		};
		seen[list.path] = { still, paper, moving, comes, focused, empty };
		expected[list.path] = {
			still: { running: 0, held: [], height: still.height },
			paper: { running: 0, held: [] },
			moving: {
				atOnce: { title: -1, lead: -1, views: -1, pager: -1 },
				drawings: roundsOf(list.drawings.card),
				waits: 0,
				height: still.height,
				longest: true,
			},
			comes: 1,
			focused: SHOWN_BY_FOCUS_ALONE,
			empty: { enters: -1, drawings: roundsOf(list.drawings.centred) },
		};
	}
	expect(seen).toEqual(expected);
});

test("on each list the keyboard goes from the breadcrumb to the views, the topics, the hero's card, the other cards and the pager, each stop's ring whole, and axe finds nothing at 375 and 1,440 px, on a first page, a narrowed one and an empty one", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const topic = await createTerm("topic", "ก แป้นพิมพ์");
	const published = await publishMany("keyboard", PAGE_SIZE + 1, topic);
	const narrowed = `/news/health?topic=${topic.slug}`;
	for (const path of ["/news", "/news/health", narrowed, "/news?page=10000"]) {
		await page.goto(path);
		for (const viewport of [PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
			await page.setViewportSize(viewport);
			await expectNoAxeViolations(page, `${path} at ${viewport.width} px`);
			await expectVisibleFocusOnEveryStop(page, `${path} at ${viewport.width} px`);
		}
	}
	const seen: Record<string, unknown> = {};
	const titles = published.map(({ title }) => title);
	for (const path of ["/news", narrowed]) {
		await page.goto(path);
		await page.getByRole("navigation", { name: "เส้นทางนำทาง" }).getByRole("link").last().focus();
		const stops: string[] = [];
		// Well past the stops, whose number grows with the runtime's topics.
		for (let step = 0; step < 100; step += 1) {
			await page.keyboard.press("Tab");
			const stop = await page.evaluate(() => {
				const link = document.activeElement;
				if (!link?.closest("main")) return null;
				const name = link.getAttribute("aria-labelledby");
				const title = name ? document.getElementById(name) : link.querySelector("h2");
				return (title ?? link).textContent?.trim() ?? "";
			});
			if (stop === null) break;
			stops.push(stop);
		}
		// The runtime's own topics are left out.
		const known = [...VIEWS.map(([label]) => label), ANY_TOPIC, topic.label, "หน้าถัดไป"];
		seen[path] = stops.filter((stop) => known.includes(stop) || titles.includes(stop));
	}
	const views = VIEWS.map(([label]) => label);
	const items = titles.slice(0, PAGE_SIZE);
	expect(seen).toEqual({
		"/news": [...views, ...items, "หน้าถัดไป"],
		[narrowed]: [...views, ANY_TOPIC, topic.label, ...items, "หน้าถัดไป"],
	});
});

test.describe("without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("each list shows its hero and its News, and its chips, a topic's too, open the view they name", async ({
		page,
	}) => {
		const topic = await createTerm("topic", "ไม่ใช้สคริปต์");
		const [older, newest] = (await publishMany("no-js", 2, topic)).toReversed();
		await page.goto("/news");
		for (const item of [newest, older]) await expect(listedItem(page, item.title)).toBeVisible();
		await expect(page.getByRole("main").getByText(NEWS_LEAD, { exact: true })).toBeVisible();
		const press = async (row: Locator, name: string) => {
			const chip = row.getByRole("link", { name, exact: true });
			if (await chip.count()) await chip.click();
			return shownAddress(page);
		};
		expect([
			await press(listParts(page).views, "ข่าวสุขภาพ"),
			await press(listParts(page).topics, topic.label),
			ownTitles(await listedTitles(page), [older, newest]),
			await press(listParts(page).topics, ANY_TOPIC),
			await press(listParts(page).views, "ข่าวทั้งหมด"),
		]).toEqual([
			"/news/health",
			`/news/health?topic=${topic.slug}`,
			[newest.title, older.title],
			"/news/health",
			"/news",
		]);
	});
});

test("a News page shows its title, Thai date, topics, image with its alt text, body and breadcrumb, and not its category", async ({
	page,
}) => {
	const category = await createTerm("news_category", "ประชาสัมพันธ์");
	const topic = await createTerm("topic", "สุขภาพจิต");
	const media = await uploadSyntheticMedia(admin);
	expect(media.mediaId, "the synthetic image must upload").toBeDefined();
	const alt = `${SYNTHETIC_FIXTURE_MARK} ภาพกิจกรรมรณรงค์`;
	const described = await setMediaAlt(admin, media.mediaId!, alt);
	expect(described.ok, `the media alt text: ${nativeRefusalOf(described)}`).toBe(true);
	const bodyText = `${SYNTHETIC_FIXTURE_MARK} เนื้อหาข่าวย่อหน้าแรก`;
	const news = await createNews("detail", {
		data: {
			summary: `${SYNTHETIC_FIXTURE_MARK} สรุปข่าว`,
			body: [portableTextBlock(bodyText)],
			featured_image: { id: media.mediaId },
		},
		taxonomies: { topic: [topic.slug], news_category: [category.slug] },
	});
	// 23 Sep 2026 17:30 UTC is already 24 Sep in Bangkok.
	await publish(news, "2026-09-23T17:30:00.000Z");

	const response = await page.goto(`/news/${news.slug}`);
	expect(response?.status(), "GET the News page").toBe(200);
	const main = page.getByRole("main");
	await expect(main.getByRole("heading", { level: 1 })).toHaveText(news.title);
	await expect(main.locator("time").first()).toHaveText("24 ก.ย. 2569");
	await expect(main.getByRole("link", { name: topic.label })).toHaveAttribute(
		"href",
		`/news/health?topic=${topic.slug}`,
	);
	await expect(main.getByText(bodyText)).toBeVisible();

	const image = main.getByRole("img", { name: alt });
	await expectImageLoaded(image, "the image");
	const sizing = await image.evaluate((element: HTMLImageElement) => ({
		width: element.getAttribute("width"),
		height: element.getAttribute("height"),
		fits: element.getBoundingClientRect().width <= (element.closest("main")?.clientWidth ?? 0),
	}));
	expect(sizing.width, "the image declares its width").toBeTruthy();
	expect(sizing.height, "the image declares its height").toBeTruthy();
	expect(sizing.fits, "the image fits the page").toBe(true);

	await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.news], news.title);
	await expect(menuEntry(page, "ข่าวสาร")).toHaveAttribute("aria-current", "true");
	await expect(main.getByText(category.label), "the News category").toHaveCount(0);
});

test("a News item whose featured image was deleted from the media library shows no broken image on the lists or its page", async ({
	page,
}) => {
	const topic = await createTerm("topic", "อนามัยแม่และเด็ก");
	const media = await uploadSyntheticMedia(admin);
	expect(media.mediaId, "the synthetic image must upload").toBeDefined();
	const news = await createNews("image-gone", {
		data: { featured_image: { id: media.mediaId } },
		taxonomies: { topic: [topic.slug] },
	});
	await publish(news);
	const removed = await deleteMedia(admin, media.mediaId!);
	expect(removed.ok, `deleting the media item: ${nativeRefusalOf(removed)}`).toBe(true);

	const icons: Record<string, number> = {};
	for (const list of ["/news", `/news/health?topic=${topic.slug}`]) {
		await page.goto(list);
		const card = page.getByRole("article").filter({ hasText: news.title });
		await expect(card, `${list} still lists the News`).toHaveCount(1);
		await expect(card.locator("img"), `${list} shows no picture for it`).toHaveCount(0);
		icons[list] = await card.locator("svg.lucide-newspaper").count();
	}

	const response = await page.goto(`/news/${news.slug}`);
	expect(response?.status(), "the News page still renders").toBe(200);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(news.title);
	await expect(
		page.getByRole("main").getByTestId("page-hero").locator("img"),
		"the page leaves the image out",
	).toHaveCount(0);
	// The newest News is the words alone of the hero's card; a picture card keeps its frame.
	expect(icons).toEqual({ "/news": 0, [`/news/health?topic=${topic.slug}`]: 1 });
});

test("an image in a News body whose media item was deleted is left out, and the body's other image still shows", async ({
	page,
}) => {
	const keptAlt = `${SYNTHETIC_FIXTURE_MARK} ภาพในเนื้อหาข่าวที่ยังอยู่`;
	const goneAlt = `${SYNTHETIC_FIXTURE_MARK} ภาพในเนื้อหาข่าวที่ถูกลบ`;
	const gone = await uploadSyntheticMedia(admin);
	const kept = await uploadSyntheticMedia(admin);
	const bodyText = `${SYNTHETIC_FIXTURE_MARK} เนื้อหาข่าวระหว่างภาพ`;
	const news = await createNews("body-image-gone", {
		data: {
			body: [
				portableTextImage(gone, goneAlt),
				portableTextBlock(bodyText),
				portableTextImage(kept, keptAlt),
			],
		},
	});
	await publish(news);
	const removed = await deleteMedia(admin, gone.mediaId!);
	expect(removed.ok, `deleting the media item: ${nativeRefusalOf(removed)}`).toBe(true);

	const response = await page.goto(`/news/${news.slug}`);
	expect(response?.status(), "the News page still renders").toBe(200);
	const main = page.getByRole("main");
	await expect(main.getByText(bodyText)).toBeVisible();
	await expectImageLoaded(main.getByRole("img", { name: keptAlt }), "the body image that remains");
	await expect(
		main.getByRole("img", { name: goneAlt }),
		"the deleted image is left out",
	).toHaveCount(0);
	await expect(
		main.locator('article:has([data-testid="page-hero"]) img'),
		"no other picture stands in for it",
	).toHaveCount(1);
});

test("a draft, unpublished or trashed News item answers the site 404 and stays out of every list", async ({
	page,
}) => {
	const topic = await createTerm("topic", "โภชนาการ");
	const tagged = { taxonomies: { topic: [topic.slug] } };
	const draft = await createNews("hidden-draft", tagged);
	const unpublished = await createNews("hidden-unpublished", tagged);
	const trashed = await createNews("hidden-trashed", tagged);
	await publish(unpublished);
	await publish(trashed);
	expect((await unpublishEntry(admin, "news", unpublished.id)).ok, "unpublish").toBe(true);
	expect((await trashEntry(admin, "news", trashed.id)).ok, "trash").toBe(true);
	const hidden = [draft, unpublished, trashed];

	for (const news of hidden) {
		await expectSiteNotFound(page, `/news/${news.slug}`, news.title);
	}
	for (const list of ["/news", "/news/health", `/news/health?topic=${topic.slug}`]) {
		await page.goto(list);
		expect(ownTitles(await listedTitles(page), hidden), `${list} hides them`).toEqual([]);
	}
});

test("a signed preview link renders a draft, and the same address without a valid token answers 404", async ({
	page,
}) => {
	const draft = await createNews("preview");
	const link = await expectPreviewRenders(page, admin, "news", draft, `/news/${draft.slug}`);

	await expectSiteNotFound(page, link.pathname, "the draft without a token");
	const forged = new URL(link);
	forged.searchParams.set("_preview", "forged");
	await expectSiteNotFound(
		page,
		`${forged.pathname}${forged.search}`,
		"the draft with a forged token",
	);
});

test("after a slug change, the old address redirects with a 301 and the new address renders", async ({
	page,
	request,
}) => {
	const news = await createNews("renamed");
	await publish(news);
	const newSlug = syntheticSlug("renamed-new");
	movedSlugs.push(news.slug);
	const renamed = await updateEntry(admin, "news", news.id, { slug: newSlug });
	expect(renamed.ok, nativeRefusalOf(renamed)).toBe(true);
	await publish(news);

	// The native redirect list shows the move before the old address is requested, so a missing
	// redirect never leaves a synthetic path in the 404 log.
	const listed = await cmsRequest(admin, "/_emdash/api/redirects", {
		searchParams: { search: news.slug },
	});
	expect((nativeItemsOf(listed) as Array<{ source: string }>).map(({ source }) => source)).toEqual([
		`/news/${news.slug}`,
	]);

	const old = await request.get(`/news/${news.slug}`, { maxRedirects: 0 });
	expect(old.status(), "the old address").toBe(301);
	expect(old.headers().location).toBe(`/news/${newSlug}`);

	const response = await page.goto(`/news/${news.slug}`);
	expect(response?.status(), "the redirect lands on the new address").toBe(200);
	await expect(page).toHaveURL(`/news/${newSlug}`);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(news.title);
	expect((await headOf(page)).canonical).toBe(`${origin}/news/${newSlug}`);
});

/** The section at the foot of a News page. */
const LATEST = "ข่าวล่าสุด";
const latestOf = (page: Page) => {
	const region = page.getByRole("main").getByRole("region", { name: LATEST, exact: true });
	return {
		region,
		cards: region.getByRole("article"),
		titles: region.getByRole("heading", { level: 3 }),
	};
};

test("at a News page's foot ข่าวล่าสุด shows the four newest other News in the list's order, also where the page's own is among them, each once with its date and one link named by its title, under a link to the whole list, on white outside the article: four to a row from 1,024 px, two from 640 px and rows beside a 96 px picture below, every picture whole whatever its shape and a newspaper where there is none", async ({
	page,
}) => {
	const landscape = { featured_image: await pictureOf("แนวนอน", LANDSCAPE) };
	const portrait = { featured_image: await pictureOf("แนวตั้ง", { width: 600, height: 848 }) };
	const unsized = { featured_image: await unsizedPicture(page) };
	const items: DraftFixture[] = [];
	for (const [index, data] of [{}, {}, unsized, portrait, landscape].entries()) {
		const item = await createNews(`foot-${index}`, { data });
		await publish(item);
		items.unshift(item);
	}
	const [newest, second, third, fourth, oldest] = items;
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [own, others] of [
		[oldest, [newest, second, third, fourth]],
		[second, [newest, third, fourth, oldest]],
	] as const) {
		await page.goto(`/news/${own.slug}`);
		const { region, cards } = latestOf(page);
		seen[own.title] = await cards.evaluateAll((articles) =>
			articles.map((article) => ({
				title: article.querySelector("h3")?.textContent?.trim(),
				links: [...article.querySelectorAll("a")].map((link) => link.getAttribute("href")),
				dated: article.querySelectorAll("time").length,
			})),
		);
		expected[own.title] = others.map(({ title, slug }) => ({
			title,
			links: [`/news/${slug}`],
			dated: 1,
		}));
		seen[`${own.title}: the list`] = await region
			.getByRole("link", { name: "ข่าวทั้งหมด", exact: true })
			.evaluateAll((links) => links.map((link) => link.getAttribute("href")));
		expected[`${own.title}: the list`] = ["/news"];
	}

	await page.goto(`/news/${oldest.slug}`);
	const { region, cards } = latestOf(page);
	seen.place = await region.evaluate((element) => ({
		inArticle: element.closest("article") !== null,
		last: element.closest("main")!.lastElementChild!.contains(element),
		ground: getComputedStyle(element).backgroundColor,
	}));
	expected.place = {
		inArticle: false,
		last: true,
		ground: await tokenColor(page, "surface-base"),
	};
	for (const width of [320, 639, 640, 767, 768, 1023, 1024, 1099, 1100, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const first = await boxOf(cards.first(), `the first card at ${width} px`);
		const next = await boxOf(cards.nth(1), `the second card at ${width} px`);
		const frame = await boxOf(pictureFrame(cards.first()), `the first picture at ${width} px`);
		seen[width] = {
			rows: await itemsPerRow(cards),
			apart: Math.round(
				width < 640 ? next.y - first.y - first.height : next.x - first.x - first.width,
			),
			frame:
				width < 640
					? [Math.round(frame.width), Math.round(frame.height)]
					: (frame.width / frame.height).toFixed(2),
		};
		expected[width] = {
			rows: width < 640 ? [1, 1, 1, 1] : width < 1024 ? [2, 2] : [4],
			apart: width >= 1100 ? 24 : width >= 768 ? 16 : 12,
			frame: width < 640 ? [96, 96] : (4 / 3).toFixed(2),
		};
	}
	for (const width of [1440, 375]) {
		await page.setViewportSize({ width, height: 900 });
		for (const [index, natural] of [
			LANDSCAPE,
			{ width: 600, height: 848 },
			{ width: 400, height: 600 },
		].entries()) {
			const picture = cards.nth(index).locator("img");
			const frame = await boxOf(pictureFrame(cards.nth(index)), "its frame");
			const shown = await expectPictureWhole(picture, `picture ${index + 1} at ${width} px`);
			const scale = Math.min(frame.width / natural.width, frame.height / natural.height);
			const key = `picture ${index + 1} at ${width} px`;
			seen[key] = [Math.round(shown.width), Math.round(shown.height)];
			expected[key] = [Math.round(natural.width * scale), Math.round(natural.height * scale)];
		}
	}
	seen.none = [
		await cards.nth(3).locator("img").count(),
		await cards.nth(3).locator("svg.lucide-newspaper").count(),
	];
	expected.none = [0, 1];
	expect(seen).toEqual(expected);
});

test("ข่าวล่าสุด shows fewer than four in their places from the left, at the size four have, and is left out where no other News is published, with room under the page's last part", async ({
	page,
}) => {
	await whileNonePublished(admin, "news", async () => {
		const own = await createNews("foot-alone");
		await publish(own);
		// A window this low leaves no room under the hero by itself.
		await page.setViewportSize({ width: 1440, height: 300 });
		await page.goto(`/news/${own.slug}`);
		const { region, cards } = latestOf(page);
		const hero = page.getByRole("main").getByTestId("page-hero");
		const seen: Record<string, unknown> = {
			alone: await region.count(),
			wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
			room: await roomUnderHero(page),
		};
		const others: DraftFixture[] = [];
		for (const index of [1, 2]) {
			const other = await createNews(`foot-other-${index}`);
			await publish(other);
			others.unshift(other);
		}
		await page.goto(`/news/${own.slug}`);
		await expect(cards, "the two others").toHaveCount(2);
		const [first, second] = [
			await boxOf(cards.first(), "first"),
			await boxOf(cards.last(), "second"),
		];
		seen.two = {
			titles: await latestOf(page)
				.titles.allTextContents()
				.then((all) => all.map((one) => one.trim())),
			widths: [Math.round(first.width), Math.round(second.width)],
			left: Math.round(first.x),
		};
		const tint = await tokenColor(page, "bg-page");
		expect(seen).toEqual({
			alone: 0,
			wave: { wave: tint, whole: true, next: tint },
			room: 56,
			two: { titles: others.map(({ title }) => title), widths: [282, 282], left: 120 },
		});
	});
});

test("the cards of ข่าวล่าสุด wait below the window and show as they come in or take the keyboard's focus, where motion is allowed; with reduced motion preferred they show at once; under forced colours each keeps an edge", async ({
	page,
}) => {
	const items = await publishMany("foot-motion", 3);
	const path = `/news/${items[0].slug}`;
	await page.setViewportSize({ width: 1440, height: 300 });
	await page.goto(path);
	const { region, cards } = latestOf(page);
	await expect(cards.first(), "a card").toBeVisible();
	const still = await heldBack(region);
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(path);
	await pageDrawn(page);
	const waits = await shownOpacity(cards.last());
	await cards.last().scrollIntoViewIfNeeded();
	const comes = await settled(() => shownOpacity(cards.last()), 1);
	await page.goto(path);
	const focused = await readFocusBelowWindow(cards.last());
	await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
	await page.goto(path);
	expect({ still, waits, comes, focused, edge: await keepsEdge(cards.first()) }).toEqual({
		still: [],
		waits: 0,
		comes: 1,
		focused: SHOWN_BY_FOCUS_ALONE,
		edge: true,
	});
});

test.describe("the head of each News page", () => {
	test("a News page carries its title, description, absolute canonical address and OG tags, with the SEO fields first and the summary as the fallback, while its breadcrumb keeps its own title", async ({
		page,
	}) => {
		const { siteTitle, separator } = await siteTitleParts(admin);
		const summary = `${SYNTHETIC_FIXTURE_MARK} สรุปข่าวสำหรับเครื่องมือค้นหา`;
		const plain = await createNews("seo-plain", { data: { summary } });
		const seoTitle = `${SYNTHETIC_FIXTURE_MARK} ชื่อสำหรับเครื่องมือค้นหา`;
		const seoDescription = `${SYNTHETIC_FIXTURE_MARK} คำอธิบายจากช่อง SEO`;
		const tuned = await createNews("seo-tuned", {
			data: { summary },
			seo: { title: seoTitle, description: seoDescription },
		});
		await publish(plain);
		await publish(tuned);

		await page.goto(`/news/${plain.slug}`);
		const plainHead = await headOf(page);
		expect(plainHead).toMatchObject({
			title: `${plain.title}${separator}${siteTitle}`,
			description: summary,
			canonical: `${origin}/news/${plain.slug}`,
			ogTitle: plain.title,
			ogDescription: summary,
			ogUrl: `${origin}/news/${plain.slug}`,
			ogType: "article",
		});
		expect(plainHead.robots, "a published News page is indexable").toBeNull();

		await page.goto(`/news/${tuned.slug}`);
		expect(await headOf(page)).toMatchObject({
			title: `${seoTitle}${separator}${siteTitle}`,
			description: seoDescription,
			canonical: `${origin}/news/${tuned.slug}`,
			ogTitle: seoTitle,
			ogDescription: seoDescription,
		});
		await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.news], tuned.title);
	});

	test("the lists carry their title, a description, an absolute canonical address and the default OG image from settings", async ({
		page,
	}) => {
		const { siteTitle, separator } = await siteTitleParts(admin);
		const saved = await cmsRequest(admin, "/_emdash/api/settings");
		expect(saved.ok, "the native settings read").toBe(true);
		const before = (nativeDataOf(saved) ?? {}) as {
			seo?: { defaultOgImage?: { mediaId: string; alt?: string } };
		};
		const media = await uploadSyntheticMedia(admin);
		expect(media.mediaId, "the synthetic OG image must upload").toBeDefined();
		try {
			const written = await cmsRequest(admin, "/_emdash/api/settings", {
				method: "POST",
				body: { seo: { defaultOgImage: { mediaId: media.mediaId } } },
			});
			expect(written.ok, nativeRefusalOf(written)).toBe(true);
			const ogImageUrl = (nativeDataOf(written) as { seo?: { defaultOgImage?: { url?: string } } })
				?.seo?.defaultOgImage?.url;
			expect(ogImageUrl, "the settings resolve the OG image").toBeTruthy();
			const absoluteOgImage = new URL(ogImageUrl!, origin).toString();

			for (const [path, title, description] of [
				["/news", "ข่าวสาร", NEWS_LEAD],
				["/news/health", "ข่าวสุขภาพ", HEALTH_NEWS_LEAD],
			]) {
				await page.goto(path);
				const head = await headOf(page);
				expect(head).toMatchObject({
					title: `${title}${separator}${siteTitle}`,
					description,
					canonical: `${origin}${path}`,
					ogUrl: `${origin}${path}`,
					ogTitle: title,
					ogType: "website",
					ogImage: absoluteOgImage,
				});
			}
			await page.goto("/news?page=2");
			expect((await headOf(page)).canonical).toBe(`${origin}/news?page=2`);
		} finally {
			const restored = await cmsRequest(admin, "/_emdash/api/settings", {
				method: "POST",
				body: {
					seo: {
						defaultOgImage:
							before.seo?.defaultOgImage === undefined
								? null
								: {
										mediaId: before.seo.defaultOgImage.mediaId,
										alt: before.seo.defaultOgImage.alt,
									},
					},
				},
			});
			expect(restored.ok, `restoring the default OG image: ${nativeRefusalOf(restored)}`).toBe(
				true,
			);
		}
	});
});

test.describe("accessibility and reflow", () => {
	let news: DraftFixture;

	test.beforeAll(async () => {
		const topic = await createTerm("topic", "ผู้สูงอายุ");
		const category = await createTerm("news_category", "กิจกรรม");
		const media = await uploadSyntheticMedia(admin);
		expect(media.mediaId, "the synthetic image must upload").toBeDefined();
		const described = await cmsRequest(
			admin,
			`/_emdash/api/media/${encodeURIComponent(media.mediaId!)}`,
			{ method: "PUT", body: { alt: `${SYNTHETIC_FIXTURE_MARK} ภาพประกอบข่าว` } },
		);
		expect(described.ok, `the media alt text: ${nativeRefusalOf(described)}`).toBe(true);
		news = await createNews("a11y", {
			data: {
				summary: `${SYNTHETIC_FIXTURE_MARK} สรุปข่าวสำหรับตรวจการเข้าถึง`,
				body: [portableTextBlock(`${SYNTHETIC_FIXTURE_MARK} เนื้อหาข่าว`)],
				featured_image: { id: media.mediaId },
			},
			taxonomies: { topic: [topic.slug], news_category: [category.slug] },
		});
		await publish(news);
	});

	testAccessibilityAndReflow("the News pages", () => [
		"/news",
		"/news/health",
		`/news/${news.slug}`,
	]);
});
