// Activities (#56; spec #51 "Public reads" (Activities) and "Errors, redirects, preview and SEO").
//
// A citizen reads published Activities at /activities, the most recently held first, where an
// Activity without an Activity date takes its place by its publication (`04` §10). Drafts,
// unpublished and trashed Activities never show, and their addresses answer the site 404.
//
// The list opens on the light hero (Feature 021 #701; spec #692 "Activities"). A first page has its
// newest Activity in the hero's card and the others under กิจกรรมก่อนหน้านี้ as photo cards; any other
// page has the hero centred and every Activity as a card. An Activity's page at
// /activities/{slug} opens on the hero with its title, when and where it was held and its picture;
// its story and its participants follow in one column, then its photos
// (public-activity-photos.spec.ts), then the newest others under กิจกรรมล่าสุด. The pager's look is
// public-pagination.spec.ts's, and the breadcrumb's one line public-breadcrumb.spec.ts's.
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness (third-party request guard, axe with the WCAG 2.2 AA tag set, desktop and 320 px
// widths). Fixtures are synthetic Activities and media made through the native API and removed
// afterwards. The runtime may hold other Activities (the demo dataset, the Product Owner's own),
// so assertions look only at this suite's uniquely titled fixtures. Fixtures that must lead the
// list are held in 2040, each after the one before it, and return to draft as their test ends
// (`LeadingEntries`). Tests about an empty list or a count return the runtime's own Activities to
// draft and publish each again at its own date (`whileNonePublished`).
//
// Platform behaviour relied on (emdash 1.1.0):
// - POST …/publish accepts `publishedAt` to backdate a publication
//   (src/astro/routes/api/content/[collection]/[id]/publish.ts).
// - An image saved with only a media id, in an image field or inside a repeater item, takes its
//   alt text from the media library (src/emdash-runtime.ts, src/media/normalize.ts).
// - Deleting a media item removes its stored file and leaves the Activity that uses it unchanged
//   (src/api/handlers/media.ts handleMediaDelete).

import type { Locator, Page } from "@playwright/test";

import {
	createSyntheticDraft,
	deleteMedia,
	devAdminActor,
	gradientPng,
	nativeRefusalOf,
	ONE_PAGE_SIZE,
	publishEntryAt,
	removeSuiteFixtures,
	SYNTHETIC_FIXTURE_MARK,
	trashEntry,
	unpublishEntry,
	uploadSyntheticPicture,
	type CmsActor,
	type DraftFields,
	type DraftFixture,
} from "./cms.helpers";
import {
	boxOf,
	DESKTOP_VIEWPORT,
	detailOf,
	drawingRounds,
	emptyLook,
	emptyLookAsSpecified,
	entersAfter,
	expect,
	expectBreadcrumb,
	expectFocusRingWhole,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	expectPictureWhole,
	expectPreviewRenders,
	expectSiteNotFound,
	expectTextsWhole,
	expectVisibleFocusOnEveryStop,
	fluid,
	footCardsLie,
	gutterAt,
	heldBack,
	HERO_WIDTHS,
	heroFormOf,
	holdsNoLines,
	HOME_CRUMB,
	itemsPerRow,
	keepsEdge,
	keyboardHrefsFrom,
	LeadingEntries,
	lightsOf,
	listedItem,
	listedTitles,
	listMotion,
	LONGEST_TITLE,
	menuEntry,
	OFF_CENTRE_CROP,
	OFF_CENTRE_FOCAL_POINT,
	ownTitles,
	pageDrawn,
	PHONE_VIEWPORT,
	pictureFrame,
	readFocusBelowWindow,
	roomUnderHero,
	roundsOf,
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
	test,
	testAccessibilityAndReflow,
	textStyle,
	thaiDate,
	tokenColor,
	unsizedPicture,
	waveAndNext,
	whileNonePublished,
} from "./public.helpers";

/** The fixed number of Activities a list page shows. */
const PAGE_SIZE = 12;

/** The lead of /activities, under its heading. */
const ACTIVITIES_LEAD = "กิจกรรม การประชุม และการลงพื้นที่ของสำนักงานสาธารณสุขอำเภอสองและเครือข่าย";

/** The heading over the Activities that follow the one in the hero's card. */
const EARLIER = "กิจกรรมก่อนหน้านี้";

/** The section at the foot of an Activity's page. */
const LATEST = "กิจกรรมล่าสุด";

/** The drawings at the corners of the hero's card, and around the centred list's and page's. */
const DRAWINGS = {
	card: ["camera", "heart"],
	list: ["heart", "leaf", "camera", "people"],
	page: ["heart", "camera"],
};

/** The labels of when and where an Activity was held. */
const [HELD, PLACE] = ["วันที่จัดกิจกรรม", "สถานที่จัดกิจกรรม"];

const LANDSCAPE = { width: 1200, height: 750 };

/** A story longer than two lines of any card. */
const LONG_STORY = `${SYNTHETIC_FIXTURE_MARK} ${"เจ้าหน้าที่และอาสาสมัครลงพื้นที่ให้ความรู้เรื่องการป้องกันโรคไข้เลือดออก ".repeat(5).trim()}`;

/** A place longer than a line of any card, and of the hero's words beside its card. */
const LONG_PLACE = `${SYNTHETIC_FIXTURE_MARK} ห้องประชุมใหญ่ชั้นสองของอาคารอเนกประสงค์ ที่ทำการองค์การบริหารส่วนตำบล ซึ่งอยู่ติดกับโรงเรียนประจำหมู่บ้านและศาลาประชาคม`;

let admin: CmsActor;
let origin: string;
const leading = new LeadingEntries();
/** When the last Activity that leads the list was held: after any real one. */
let heldAt = Date.parse("2040-01-01T03:00:00.000Z");

/** A synthetic Activity draft. Its title is unique, so a page shows it or does not. */
const createActivity = (label: string, fields: DraftFields = {}) =>
	createSyntheticDraft(admin, "activities", "กิจกรรม", label, fields);

/** Publish now, or backdated to `publishedAt`. Returns the stored publication instant. */
function publish(activity: DraftFixture, publishedAt?: string): Promise<string> {
	return publishEntryAt(admin, "activities", activity.id, publishedAt);
}

/** An Activity that leads the list until its test ends, and when it was held. */
type Leader = DraftFixture & { at: string };

/** Publish an Activity with `data`, held after every one before it, titled `kind` and its label. */
async function publishLeading(label: string, data: object = {}, kind = "กิจกรรม"): Promise<Leader> {
	const at = new Date((heldAt += 60_000)).toISOString();
	const activity = await createSyntheticDraft(admin, "activities", kind, label, {
		data: { activity_at: at, ...data },
	});
	await publish(activity);
	leading.hold("activities", activity);
	return { ...activity, at };
}

/** Publish `count` Activities with `data` that lead the list, and give them the latest first. */
async function publishMany(label: string, count: number, data: object = {}): Promise<Leader[]> {
	const published: Leader[] = [];
	for (let index = 0; index < count; index += 1) {
		published.unshift(await publishLeading(`${label}-${String(index).padStart(2, "0")}`, data));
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

/** The parts of the list, as the page shows them now. */
function listParts(page: Page) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	const newest = hero.getByRole("article");
	const under = main.locator('[data-testid="page-hero"] ~ *');
	return {
		main,
		hero,
		breadcrumb: hero.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		title: hero.getByRole("heading", { level: 1, name: "กิจกรรม", exact: true }),
		lead: hero.getByText(ACTIVITIES_LEAD, { exact: true }),
		newest,
		card: newest.getByTestId("hero-card-surface"),
		earlier: main.getByRole("region", { name: EARLIER, exact: true }),
		cards: under.getByRole("article"),
		cells: under.getByRole("listitem").filter({ has: page.getByRole("article") }),
		pager: page.getByRole("navigation", { name: "การแบ่งหน้า" }),
		message: main.getByTestId("empty-panel"),
	};
}

/** How the hero of the list lies as the page is laid out now. */
function listForm(page: Page) {
	const { hero, breadcrumb, title, lead, card } = listParts(page);
	return heroFormOf(page, { hero, words: [breadcrumb, title, lead], title, card });
}

/** The words of each heading of `scope`, in order. */
const headingsOf = async (scope: Locator) =>
	(await scope.getByRole("heading").allTextContents()).map((text) => text.trim());

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
	origin = admin.baseUrl;
});

test.afterEach(() => leading.release(admin));
test.afterAll(() => removeSuiteFixtures(admin));

test("with no published Activity the list opens on the centred hero over a white card with a dashed edge that holds a camera and ยังไม่มีกิจกรรม, with no way back, no card and no pager; a page past the last says ไม่พบกิจกรรมในหน้านี้ in the same card, with a way back to the first", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const read = async (path: string) => {
		const response = await page.goto(path);
		const { main, message, pager } = listParts(page);
		const { words, centred, card, covered } = await listForm(page);
		return {
			status: response?.status(),
			articles: await main.getByRole("article").count(),
			pager: await pager.count(),
			hero: { words, centred, card, covered },
			message: (await message.locator("p").allTextContents()).map((text) => text.trim()),
			links: await message
				.getByRole("link")
				.evaluateAll((links) =>
					links.map((link) => [link.textContent.trim(), link.getAttribute("href")]),
				),
			look: await emptyLook(message),
		};
	};
	const seen: Record<string, unknown> = { past: await read("/activities?page=10000") };
	await whileNonePublished(admin, "activities", async () => {
		seen.none = await read("/activities");
	});
	const empty = {
		status: 200,
		articles: 0,
		pager: 0,
		hero: { words: 3, centred: true, card: "none", covered: [] },
		look: await emptyLookAsSpecified(page, "camera"),
	};
	expect(seen).toEqual({
		past: {
			...empty,
			message: ["ไม่พบกิจกรรมในหน้านี้"],
			links: [["กลับไปหน้าแรกของรายการ", "/activities"]],
		},
		none: { ...empty, message: ["ยังไม่มีกิจกรรม"], links: [] },
	});
});

test("on a first page the newest Activity is in the hero's card with ล่าสุด, when it was held, its title, ดูกิจกรรมนี้ and its picture, without its place, and is not repeated; the others follow under กิจกรรมก่อนหน้านี้, twelve in all, and with one Activity alone no heading follows, only 28 px of room over the footer on a phone; a second page shows the centred hero and every Activity as a card with no heading over them", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const read = async (path: string) => {
		await page.goto(path);
		const { main, hero, newest, card, cards, earlier } = listParts(page);
		return {
			newest: await headingsOf(newest),
			words: (await card.count())
				? (await card.innerText()).split("\n").filter((line) => line.trim())
				: [],
			picture: await card.locator("img").count(),
			// A card's picture is decoration beside its title, so assistive technology reads none.
			read: await main.getByRole("img").count(),
			link: await hero
				.getByRole("article")
				.getByRole("link")
				.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
			// The heading names the region that holds the cards, and comes first in it.
			earlier: (await headingsOf(earlier)).slice(0, 1),
			under: (await headingsOf(earlier)).length - (await earlier.count()),
			level: await cards
				.getByRole("heading")
				.evaluateAll((all) => [...new Set(all.map((heading) => heading.localName))]),
			cards: await headingsOf(cards),
		};
	};
	const data = {
		featured_image: await pictureOf("กิจกรรมล่าสุด", LANDSCAPE),
		location_text: `${SYNTHETIC_FIXTURE_MARK} ศาลาประชาคม`,
	};
	await whileNonePublished(admin, "activities", async () => {
		const published: Leader[] = [];
		for (const count of [1, 2, PAGE_SIZE, PAGE_SIZE + 1]) {
			published.unshift(...(await publishMany(`count-${count}`, count - published.length, data)));
			const [newest] = published;
			const others = published.slice(1, PAGE_SIZE).map(({ title }) => title);
			seen[count] = await read("/activities");
			expected[count] = {
				newest: [newest.title],
				words: ["ล่าสุด", thaiDate(newest.at), newest.title, "ดูกิจกรรมนี้"],
				picture: 1,
				read: 0,
				link: [`/activities/${newest.slug}`],
				earlier: count > 1 ? [EARLIER] : [],
				under: others.length,
				level: count > 1 ? ["h3"] : [],
				cards: others,
			};
			if (count === 1) {
				// On a phone the window's height leaves no room by itself.
				await page.setViewportSize({ width: 375, height: 667 });
				const opens = (await listParts(page).hero.count()) > 0;
				seen["room over the footer"] = opens ? await roomUnderHero(page) : "no hero";
				expected["room over the footer"] = 28;
				await page.setViewportSize(DESKTOP_VIEWPORT);
			}
		}
		seen["page 2"] = await read("/activities?page=2");
		expected["page 2"] = {
			newest: [],
			words: [],
			picture: 0,
			read: 0,
			link: [],
			earlier: [],
			under: 0,
			level: ["h2"],
			cards: [published.at(-1)!.title],
		};
	});
	expect(seen).toEqual(expected);
});

test("the list opens on a light hero with its breadcrumb, H1 and lead one under another, its card at their right from 1,024 px and under them below, a camera and a heart at the card's corners that reach no word, and a wave of the next section's white; its second page has them centred, with four drawings around from 1,024 px; the H1 is 52 px at most, each target is 44 px and nothing is past the window", async ({
	page,
}) => {
	test.setTimeout(60_000);
	await publishMany("hero", PAGE_SIZE + 1, {
		featured_image: await pictureOf("ในหัวหน้า", LANDSCAPE),
	});
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [path, withCard] of [
		["/activities", true],
		["/activities?page=2", false],
	] as const) {
		await page.goto(path);
		await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.news], "กิจกรรม");
		const { main, hero, title } = listParts(page);
		const white = await tokenColor(page, "surface-base");
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			const where = `${path} at ${width} px`;
			await expectNoHorizontalScroll(page, where);
			seen[where] = {
				...(await listForm(page)),
				wave: (await hero.count()) ? await waveAndNext(hero) : "no hero",
				small: await smallTargets(main),
				size: (await title.count()) ? Math.round((await textStyle(title)).size) : "no title",
			};
			expected[where] = {
				words: 3,
				stacked: true,
				// Below 1,024 px words beside no card fill the column, whose middle is the window's.
				centred: !withCard || (width < 1024 ? (expect.any(Boolean) as unknown) : false),
				aligned: !withCard,
				card: !withCard ? "none" : width >= 1024 ? "beside" : "under",
				drawings: withCard ? DRAWINGS.card : width >= 1024 ? DRAWINGS.list : [],
				hidden: true,
				covered: [],
				wave: { wave: white, whole: true, next: white },
				small: [],
				size: Math.round(fluid(width, 30, 0.044, 52)),
			};
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
	expect(seen).toEqual(expected);
});

test("/activities lists only published Activities, the most recently held first, an undated one placed by its publication", async ({
	page,
}) => {
	const heldInSeptember = await createActivity("held-september", {
		data: { activity_at: "2026-09-02T03:00:00.000Z" },
	});
	const undatedAugust = await createActivity("undated-august");
	// Held in July, published long after it: the Activity date places it, not the publication.
	const heldInJuly = await createActivity("held-july", {
		data: { activity_at: "2026-07-15T03:00:00.000Z" },
	});
	const undatedMay = await createActivity("undated-may");
	const draft = await createActivity("draft", {
		data: { activity_at: "2026-09-01T03:00:00.000Z" },
	});
	const unpublished = await createActivity("unpublished");
	const trashed = await createActivity("trashed");
	await publish(unpublished);
	await publish(trashed);
	expect((await unpublishEntry(admin, "activities", unpublished.id)).ok, "unpublish").toBe(true);
	expect((await trashEntry(admin, "activities", trashed.id)).ok, "trash").toBe(true);
	const mayAt = await publish(undatedMay, "2026-05-20T03:00:00.000Z");
	await publish(heldInJuly);
	const augustAt = await publish(undatedAugust, "2026-08-10T03:00:00.000Z");
	await publish(heldInSeptember, "2026-06-01T03:00:00.000Z");

	const response = await page.goto("/activities");
	expect(response?.status(), "GET /activities").toBe(200);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("กิจกรรม");
	await expect(menuEntry(page, "ข่าวสาร")).toHaveAttribute("aria-current", "true");
	await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.news], "กิจกรรม");

	expect(
		ownTitles(await listedTitles(page), [
			heldInSeptember,
			undatedAugust,
			heldInJuly,
			undatedMay,
			draft,
			unpublished,
			trashed,
		]),
		"published only, by Activity date, else by publication",
	).toEqual([heldInSeptember.title, undatedAugust.title, heldInJuly.title, undatedMay.title]);

	for (const [activity, shown] of [
		[heldInSeptember, "2026-09-02T03:00:00.000Z"],
		[undatedAugust, augustAt],
		[heldInJuly, "2026-07-15T03:00:00.000Z"],
		[undatedMay, mayAt],
	] as const) {
		const card = listedItem(page, activity.title);
		await expect(card.getByRole("link", { name: activity.title })).toHaveAttribute(
			"href",
			`/activities/${activity.slug}`,
		);
		await expect(card.locator("time"), `${activity.title} is dated`).toHaveText(thaiDate(shown));
	}
});

test("/activities pages through older Activities in the same order, with the page number in the address", async ({
	page,
}) => {
	const fixtures: DraftFixture[] = [];
	for (let index = 0; index <= PAGE_SIZE; index += 1) {
		const day = String(index + 1).padStart(2, "0");
		fixtures.push(
			await createActivity(`page-${day}`, {
				data: { activity_at: `2031-01-${day}T03:00:00.000Z` },
			}),
		);
	}
	// Published newest-held first, so the publication order is the reverse of the Activity order.
	for (const activity of fixtures.toReversed()) await publish(activity);
	const heldLatestFirst = fixtures.toReversed().map((activity) => activity.title);

	await page.goto("/activities");
	expect(ownTitles(await listedTitles(page), fixtures), "the first page").toEqual(
		heldLatestFirst.slice(0, PAGE_SIZE),
	);
	const pagination = page.getByRole("navigation", { name: "การแบ่งหน้า" });
	await expect(pagination.getByRole("link", { name: "หน้าก่อนหน้า" })).toHaveCount(0);
	await pagination.getByRole("link", { name: "หน้าถัดไป" }).click();
	await expect(page).toHaveURL(/\/activities\?page=2$/);
	expect(ownTitles(await listedTitles(page), fixtures), "the second page").toEqual(
		heldLatestFirst.slice(PAGE_SIZE),
	);
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}/activities?page=2`,
	);
	await expect(
		page
			.getByRole("navigation", { name: "การแบ่งหน้า" })
			.getByRole("link", { name: "หน้าก่อนหน้า" }),
	).toHaveAttribute("href", "/activities");

	const invalid = await page.goto("/activities?page=abc");
	expect(invalid?.status(), "a page number that is not one is ignored").toBe(200);
	expect(ownTitles(await listedTitles(page), fixtures)[0]).toBe(heldLatestFirst[0]);

	const beyond = await page.goto("/activities?page=10000");
	expect(beyond?.status(), "a page past the end is not an error").toBe(200);
	await expect(page.getByRole("main").getByRole("article")).toHaveCount(0);
	await expect(page.getByRole("main").getByText("ไม่พบกิจกรรมในหน้านี้")).toBeVisible();
	await expect(
		page.getByRole("main").getByRole("link", { name: "กลับไปหน้าแรกของรายการ" }),
	).toHaveAttribute("href", "/activities");
});

/** The widths the photo cards are read at, on both sides of each change. */
const CARD_WIDTHS = [1440, 1100, 1099, 1024, 1023, 768, 767, 640, 639, 375, 320];

/** How a photo card titled `title` lies: its frame, its picture, and its words under it. */
async function photoCardForm(card: Locator, title: string) {
	const frame = pictureFrame(card);
	const heading = card.getByRole("heading", { name: title, exact: true });
	if ((await frame.count()) !== 1 || (await heading.count()) !== 1) return "missing";
	await card.scrollIntoViewIfNeeded();
	const place = await boxOf(card, title);
	const box = await boxOf(frame, title);
	const facts = card.locator("p").filter({ has: card.page().locator("time") });
	const line = await boxOf(facts, title);
	const words = await boxOf(heading, title);
	const story = card.getByText(LONG_STORY, { exact: true });
	const told = await shownBox(story);
	const picture = card.locator("img");
	return {
		frame: [(box.width / box.height).toFixed(2), Math.round(place.width - box.width)],
		look: await frame.evaluate((element) => {
			const { backgroundColor, borderTopLeftRadius } = getComputedStyle(element);
			return [borderTopLeftRadius, backgroundColor];
		}),
		picture: (await picture.count())
			? await picture.evaluate((image) => {
					const { objectFit, objectPosition } = getComputedStyle(image);
					const { width, height } = image.getBoundingClientRect();
					const holder = image.parentElement!.getBoundingClientRect();
					const fills = Math.abs(width - holder.width) < 1 && Math.abs(height - holder.height) < 1;
					return [objectFit, objectPosition, fills];
				})
			: await frame.locator("svg.lucide-camera").count(),
		facts: (await facts.innerText()).replace(/\s+/g, " ").trim(),
		// The place wraps whole, and the date stays on its line.
		whole: [
			await holdsNoLines(facts),
			await holdsNoLines(heading),
			await facts.locator("time").evaluate((date) => date.getClientRects().length),
		],
		under: Math.round(line.y - box.y - box.height),
		stacked: words.y >= line.y + line.height - 1,
		size: (await textStyle(heading)).size,
		story: told && {
			...(await shownLines(story)),
			size: (await textStyle(story)).size,
			under: Math.round(told.y - words.y - words.height),
		},
		links: await card.getByRole("link").evaluateAll((links) =>
			links.map((link) => {
				const [own, article] = [link, link.closest("article")!].map((one) =>
					one.getBoundingClientRect(),
				);
				return own.width >= article.width - 1 && own.height >= article.height - 1;
			}),
		),
	};
}

test("a photo card shows its picture across a 3:2 frame with corners of 20 px, a landscape and a square one cropped around its focal point, an unsized one around its middle, a portrait one whole on surface-soft, and a camera where a picture is missing or deleted; under it its date and, after a dot, its place, then its whole title, and from 640 px the first two lines of its story; the cards go three, two and one to a row, 28 px apart below 640 px and 36 px from it, and the pictures of the first three load at once", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const deleted = await pictureOf("ที่ถูกลบ", LANDSCAPE);
	const full = { location_text: LONG_PLACE, summary: LONG_STORY };
	const items: Array<readonly [shape: string, item: Leader, data: Record<string, unknown>]> = [];
	for (const [shape, data] of [
		["missing", {}],
		["deleted", { summary: LONG_STORY, featured_image: deleted }],
		["landscape", { ...full, featured_image: await pictureOf("แนวนอน", LANDSCAPE) }],
		[
			"square",
			{ ...full, featured_image: await pictureOf("จัตุรัส", { width: 800, height: 800 }) },
		],
		["portrait", { ...full, featured_image: await pictureOf("แนวตั้ง", ONE_PAGE_SIZE) }],
		["unsized", { ...full, featured_image: await unsizedPicture(admin, page) }],
	] as const) {
		items.unshift([shape, await publishLeading(`card-${shape}`, data, LONGEST_TITLE), data]);
	}
	const removed = await deleteMedia(admin, deleted.id);
	expect(removed.ok, `deleting the picture: ${nativeRefusalOf(removed)}`).toBe(true);
	// The newest is in the hero's card, so every shape is a card under it.
	await publishLeading("card-newest");
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await page.goto("/activities");
	const { cards, cells } = listParts(page);
	seen.loads = await cards
		.locator("img")
		.evaluateAll((all) => all.slice(0, 4).map((image) => (image as HTMLImageElement).loading));
	expected.loads = ["eager", "eager", "eager", "lazy"];
	const soft = await tokenColor(page, "surface-soft");
	for (const width of CARD_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		await expectNoHorizontalScroll(page, `/activities at ${width} px`);
		const wide = width >= 640;
		const perRow = width >= 1024 ? 3 : wide ? 2 : 1;
		const [first, next, below] = [0, 1, perRow].map((index) => cells.nth(index));
		const drawn = (await cells.count()) > perRow;
		const at = drawn && (await boxOf(first, `the first card at ${width} px`));
		seen[width] = at && {
			row: (await itemsPerRow(cells))[0],
			across: wide && Math.round((await boxOf(next, "the next card")).x - at.x - at.width),
			down: await (async () => {
				const row = await cells.evaluateAll(
					(all, count) =>
						Math.max(...all.slice(0, count).map((one) => one.getBoundingClientRect().bottom)),
					perRow,
				);
				const { y } = await below.evaluate((one) => one.getBoundingClientRect());
				return Math.round(y - row);
			})(),
		};
		expected[width] = {
			row: perRow,
			across: wide && (width >= 1100 ? 24 : width >= 768 ? 16 : 12),
			down: wide ? 36 : 28,
		};
		for (const [shape, item, data] of items) {
			const where = `${shape} at ${width} px`;
			seen[where] = await photoCardForm(cards.filter({ hasText: item.title }), item.title);
			const whole = shape === "portrait";
			expected[where] = {
				frame: ["1.50", 0],
				look: [
					"20px",
					whole || !data.featured_image || shape === "deleted" ? soft : expect.any(String),
				],
				picture:
					shape === "missing" || shape === "deleted"
						? 1
						: [
								whole ? "contain" : "cover",
								whole || shape === "unsized" ? "50% 50%" : OFF_CENTRE_CROP,
								true,
							],
				facts: data.location_text ? `${thaiDate(item.at)} · ${LONG_PLACE}` : thaiDate(item.at),
				whole: [true, true, 1],
				under: 12,
				stacked: true,
				size: wide ? 18 : 17,
				story: data.summary && wide ? { lines: 2, clamped: true, size: 15, under: 6 } : undefined,
				links: [true],
			};
		}
	}
	expect(seen).toEqual(expected);
});

test("under the pointer and on the keyboard's focus a photo card's picture grows by 4 % inside its frame and its title is underlined, and the card keeps its place; with reduced motion preferred nothing grows", async ({
	page,
}) => {
	const [, second] = await publishMany("answers", 2, {
		featured_image: await pictureOf("ใต้ตัวชี้", LANDSCAPE),
	});
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const motion of ["reduce", "no-preference"] as const) {
		await page.emulateMedia({ reducedMotion: motion });
		await page.goto("/activities");
		const card = listParts(page).cards.filter({ hasText: second.title });
		if ((await card.count()) === 0) {
			seen[motion] = "no photo card";
			expected[motion] = "a photo card";
			continue;
		}
		await card.scrollIntoViewIfNeeded();
		await expect.poll(() => shownOpacity(card), { message: "the card has come in" }).toBe(1);
		const state = async () => {
			const [place, frame] = [await boxOf(card, motion), await boxOf(pictureFrame(card), motion)];
			return {
				grown: ((await boxOf(card.locator("img"), motion)).width / frame.width).toFixed(2),
				inside: await pictureFrame(card).evaluate((part) => getComputedStyle(part).overflow),
				underlined: (await textStyle(card.getByRole("heading"))).underline,
				place: Math.round(place.y - frame.y),
			};
		};
		const still = { grown: "1.00", inside: "hidden", underlined: false, place: 0 };
		const answered = {
			grown: motion === "reduce" ? "1.00" : "1.04",
			inside: "hidden",
			underlined: true,
			place: 0,
		};
		await page.mouse.move(0, 0);
		const rest = await settled(state, still);
		await card.hover();
		const pointed = await settled(state, answered);
		await page.mouse.move(0, 0);
		const left = await settled(state, still);
		await page.keyboard.press("Tab");
		await expectFocusRingWhole(card.getByRole("link"), "a photo card");
		seen[motion] = { rest, pointed, left, focused: await settled(state, answered) };
		expected[motion] = { rest: still, pointed: answered, left: still, focused: answered };
	}
	expect(seen).toEqual(expected);
});

test("the list moves only when motion is allowed: its hero, its pager and an empty state show at once, each drawing plays one round, a card below the window waits and shows as it comes in or takes the keyboard's focus; with reduced motion preferred, and on paper, nothing moves, and the page is as high either way", async ({
	page,
}) => {
	test.setTimeout(60_000);
	await publishMany("motion", PAGE_SIZE + 1, {
		featured_image: await pictureOf("การเคลื่อนไหว", LANDSCAPE),
	});
	const { hero, cards, title, lead, pager, message } = listParts(page);
	const { seen, expected } = await listMotion(page, {
		path: "/activities",
		hero,
		cards,
		atOnce: { title, lead, pager },
		message,
		// The people stand still: that drawing has no part that moves.
		drawings: {
			card: DRAWINGS.card,
			centred: DRAWINGS.list.filter((name) => name !== "people"),
		},
	});
	expect(seen).toEqual(expected);
});

test("on the list the keyboard goes from the breadcrumb to the hero's card, the other cards and the pager, each stop's ring whole; under forced colours the hero's card, a photo card and the pager's button keep an edge, and the hero draws no light; axe finds nothing at 375 and 1,440 px on a first, a later and an empty page", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const published = await publishMany("keyboard", PAGE_SIZE + 1);
	for (const path of ["/activities", "/activities?page=2", "/activities?page=10000"]) {
		await page.goto(path);
		for (const viewport of [PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
			await page.setViewportSize(viewport);
			await expectNoAxeViolations(page, `${path} at ${viewport.width} px`);
			await expectVisibleFocusOnEveryStop(page, `${path} at ${viewport.width} px`);
		}
	}
	await page.goto("/activities");
	const { hero, breadcrumb, card, cards, pager } = listParts(page);
	const order = await keyboardHrefsFrom(page, breadcrumb.getByRole("link").last(), PAGE_SIZE + 1);
	await page.emulateMedia({ forcedColors: "active" });
	expect({
		order,
		card: await keepsEdge(card),
		photo: await keepsEdge(cards.first()),
		next: await keepsEdge(pager.getByRole("link", { name: "หน้าถัดไป" })),
		lights: await lightsOf(hero),
	}).toEqual({
		order: [
			...published.slice(0, PAGE_SIZE).map(({ slug }) => `/activities/${slug}`),
			"/activities?page=2",
		],
		card: true,
		photo: true,
		next: true,
		lights: [],
	});
});

test("an Activity page shows its date, place, description, participants, picture and a captioned gallery with alt text, under its breadcrumb", async ({
	page,
}) => {
	const featuredAlt = `${SYNTHETIC_FIXTURE_MARK} ภาพบรรยากาศการประชุม`;
	const firstAlt = `${SYNTHETIC_FIXTURE_MARK} ผู้เข้าร่วมลงทะเบียน`;
	const secondAlt = `${SYNTHETIC_FIXTURE_MARK} การบรรยายให้ความรู้`;
	const firstCaption = `${SYNTHETIC_FIXTURE_MARK} ลงทะเบียนผู้เข้าร่วมกิจกรรม`;
	const goneId = await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพที่ถูกลบ`);
	const summary = `${SYNTHETIC_FIXTURE_MARK} ประชุมติดตามงานควบคุมโรคไข้เลือดออก`;
	const location = `${SYNTHETIC_FIXTURE_MARK} ห้องประชุมสำนักงานสาธารณสุขอำเภอสอง`;
	const participants = `${SYNTHETIC_FIXTURE_MARK} อสม. และเจ้าหน้าที่ รพ.สต.`;
	const activity = await createActivity("detail", {
		data: {
			summary,
			// 23 Sep 2026 17:30 UTC is already 24 Sep in Bangkok.
			activity_at: "2026-09-23T17:30:00.000Z",
			location_text: location,
			participants_text: participants,
			featured_image: { id: await uploadSyntheticPicture(admin, featuredAlt) },
			gallery: [
				{ image: { id: await uploadSyntheticPicture(admin, firstAlt) }, caption: firstCaption },
				{ image: { id: goneId }, caption: `${SYNTHETIC_FIXTURE_MARK} ภาพที่ไม่มีแล้ว` },
				{ image: { id: await uploadSyntheticPicture(admin, secondAlt) } },
			],
		},
	});
	await publish(activity);
	expect((await deleteMedia(admin, goneId)).ok, "deleting the media item").toBe(true);

	const response = await page.goto(`/activities/${activity.slug}`);
	expect(response?.status(), "GET the Activity page").toBe(200);
	const main = page.getByRole("main");
	await expect(main.getByRole("heading", { level: 1 })).toHaveText(activity.title);
	await expect(main.getByText(summary)).toBeVisible();
	await expect(detailOf(page, "วันที่จัดกิจกรรม")).toHaveText("24 ก.ย. 2569");
	await expect(detailOf(page, "สถานที่จัดกิจกรรม")).toHaveText(location);
	const tookPart = main.getByRole("term").filter({ hasText: /^ผู้เข้าร่วม$/ });
	await expect(tookPart.locator("+ dd")).toHaveText(participants);
	await expect(main.getByRole("img", { name: featuredAlt })).toBeVisible();

	const gallery = main.getByRole("region", { name: "ภาพกิจกรรม" });
	const figures = gallery.getByRole("figure");
	await expect(figures, "the picture that is gone is left out").toHaveCount(2);
	await expect(figures.nth(0).getByRole("img")).toHaveAttribute("alt", firstAlt);
	await expect(figures.nth(0)).toContainText(firstCaption);
	await expect(page.getByRole("figure", { name: firstCaption })).toHaveCount(1);
	await expect(figures.nth(1).getByRole("img")).toHaveAttribute("alt", secondAlt);
	await expect(figures.nth(1).locator("figcaption")).toHaveCount(0);
	await expect(gallery.getByText("ภาพที่ไม่มีแล้ว")).toHaveCount(0);

	await expectBreadcrumb(
		page,
		[HOME_CRUMB, SECTION_CRUMBS.news, ["กิจกรรม", "/activities"]],
		activity.title,
	);
	await expect(menuEntry(page, "ข่าวสาร")).toHaveAttribute("aria-current", "true");
});

test("an Activity page leaves out the details, picture and gallery it does not have", async ({
	page,
}) => {
	const activity = await createActivity("minimal");
	const publishedAt = await publish(activity);

	await page.goto(`/activities/${activity.slug}`);
	const main = page.getByRole("main");
	await expect(main.getByRole("heading", { level: 1 })).toHaveText(activity.title);
	await expect(main.getByText(`เผยแพร่ ${thaiDate(publishedAt)}`)).toBeVisible();
	for (const name of ["วันที่จัดกิจกรรม", "สถานที่จัดกิจกรรม", "ผู้เข้าร่วม"]) {
		await expect(main.getByRole("term").filter({ hasText: name }), name).toHaveCount(0);
	}
	await expect(main.getByRole("img")).toHaveCount(0);
	await expect(main.getByRole("region", { name: "ภาพกิจกรรม" })).toHaveCount(0);
});

test("a draft, unpublished or trashed Activity answers the site 404 and stays out of the list", async ({
	page,
}) => {
	const draft = await createActivity("hidden-draft");
	const unpublished = await createActivity("hidden-unpublished");
	const trashed = await createActivity("hidden-trashed");
	await publish(unpublished);
	await publish(trashed);
	expect((await unpublishEntry(admin, "activities", unpublished.id)).ok, "unpublish").toBe(true);
	expect((await trashEntry(admin, "activities", trashed.id)).ok, "trash").toBe(true);
	const hidden = [draft, unpublished, trashed];

	for (const activity of hidden) {
		await expectSiteNotFound(page, `/activities/${activity.slug}`, activity.title);
	}
	await page.goto("/activities");
	expect(ownTitles(await listedTitles(page), hidden), "the list hides them").toEqual([]);
});

test("a signed preview link renders a draft Activity, and the same address without a valid token answers 404", async ({
	page,
}) => {
	const draft = await createActivity("preview");
	const link = await expectPreviewRenders(
		page,
		admin,
		"activities",
		draft,
		`/activities/${draft.slug}`,
	);

	// An Activity never published has no publication date to state.
	await page.goto(link.toString());
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(draft.title);
	await expect(page.getByRole("main").getByText(/^เผยแพร่/)).toHaveCount(0);
	await expectSiteNotFound(page, link.pathname, "the draft without a token");
});

test("the Activity pages carry their title, description, absolute canonical address and OG tags, with the SEO fields first and the summary as the fallback", async ({
	page,
}) => {
	const { siteTitle, separator } = await siteTitleParts(admin);
	const meta = (selector: string) => page.locator(selector).first();
	const summary = `${SYNTHETIC_FIXTURE_MARK} สรุปกิจกรรมสำหรับเครื่องมือค้นหา`;
	const plain = await createActivity("seo-plain", { data: { summary } });
	const seoTitle = `${SYNTHETIC_FIXTURE_MARK} ชื่อกิจกรรมสำหรับเครื่องมือค้นหา`;
	const seoDescription = `${SYNTHETIC_FIXTURE_MARK} คำอธิบายกิจกรรมจากช่อง SEO`;
	const tuned = await createActivity("seo-tuned", {
		data: { summary },
		seo: { title: seoTitle, description: seoDescription },
	});
	await publish(plain);
	await publish(tuned);

	await page.goto(`/activities/${plain.slug}`);
	await expect(page).toHaveTitle(`${plain.title}${separator}${siteTitle}`);
	await expect(meta('meta[name="description"]')).toHaveAttribute("content", summary);
	await expect(meta('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}/activities/${plain.slug}`,
	);
	await expect(meta('meta[property="og:title"]')).toHaveAttribute("content", plain.title);
	await expect(meta('meta[property="og:url"]')).toHaveAttribute(
		"content",
		`${origin}/activities/${plain.slug}`,
	);
	await expect(meta('meta[name="robots"]')).toHaveCount(0);

	await page.goto(`/activities/${tuned.slug}`);
	await expect(page).toHaveTitle(`${seoTitle}${separator}${siteTitle}`);
	await expect(meta('meta[name="description"]')).toHaveAttribute("content", seoDescription);
	await expect(meta('meta[property="og:title"]')).toHaveAttribute("content", seoTitle);

	await page.goto("/activities");
	await expect(page).toHaveTitle(`กิจกรรม${separator}${siteTitle}`);
	await expect(meta('meta[name="description"]')).toHaveAttribute("content", /.+/);
	await expect(meta('link[rel="canonical"]')).toHaveAttribute("href", `${origin}/activities`);
	await expect(meta('meta[property="og:type"]')).toHaveAttribute("content", "website");
});

/** The parts of an Activity's page, as the page shows them now. */
function pageParts(page: Page, title: string) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	const latest = main.getByRole("region", { name: LATEST, exact: true });
	return {
		main,
		hero,
		breadcrumb: hero.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		published: hero.getByText(/^เผยแพร่ /),
		title: hero.getByRole("heading", { level: 1, name: title, exact: true }),
		facts: hero.locator("dl"),
		card: hero.getByTestId("picture-frame"),
		latest,
		cards: latest.getByRole("article"),
	};
}

/** When and where the hero says an Activity was held, how it looks and where it stands. */
async function factsForm(page: Page, title: string) {
	const { facts, title: heading } = pageParts(page, title);
	if (!(await shownBox(facts))) return "none";
	const name = await boxOf(heading, "the title");
	const row = await facts.evaluate((list) => {
		const items = [...list.children].map((item) => {
			const style = getComputedStyle(item);
			const [term, value] = [item.querySelector("dt")!, item.querySelector("dd")!];
			const [label, said] = [getComputedStyle(term), getComputedStyle(value)];
			return {
				words: [term.textContent.trim(), value.textContent.replace(/\s+/g, " ").trim()],
				rule: [style.borderLeftWidth, style.borderLeftColor, style.paddingLeft],
				label: label.fontSize,
				value: [said.fontSize, said.fontWeight, said.color],
			};
		});
		const boxes = [...list.children].map((item) => item.getBoundingClientRect());
		const left = Math.min(...boxes.map((box) => box.left));
		const right = Math.max(...boxes.map((box) => box.right));
		const texts = [...list.querySelectorAll("dt, dd")].map((part) => {
			const words = document.createRange();
			words.selectNodeContents(part);
			return [...words.getClientRects()];
		});
		const wraps = texts.some(
			(lines) => new Set(lines.map((line) => Math.round(line.top))).size > 1,
		);
		const end = Math.max(...texts.flat().map((line) => line.right));
		const hugs = wraps || right - end <= 1;
		const edges = new Set(boxes.map((box) => Math.round(box.left))).size;
		return { items, top: boxes[0].top, left, middle: (left + right) / 2, edges, hugs };
	});
	return {
		items: row.items,
		under: Math.round(row.top - name.y - name.height),
		centred: Math.abs(row.middle - page.viewportSize()!.width / 2) <= 1,
		fromTitle: Math.round(row.left - name.x),
		/** How many lines from top to bottom the facts' green rules stand on. */
		edges: row.edges,
		/**
		 * Whether their boxes end with their words, unless a line wraps, so the middle is the words'.
		 */
		hugs: row.hugs,
	};
}

test("an Activity's page opens on the light hero: the breadcrumb, เผยแพร่ and the date, the title as the page's one H1, 44 px at most, then when and where it was held, each behind a green rule and only when it is set, and never its story; with a picture the card stands at their right from 1,024 px and under them below, a camera and a heart at its corners; without one, or with one deleted, the words are centred, the two facts' rules on one line below 640 px, with a heart and a camera at the hero's top corners from 1,024 px", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const day = { activity_at: "2026-09-23T17:30:00.000Z" };
	const place = { location_text: `${SYNTHETIC_FIXTURE_MARK} ศาลาประชาคม` };
	const summary = LONG_STORY;
	const deleted = await pictureOf("หน้ากิจกรรมที่ถูกลบ", LANDSCAPE);
	const HELD_ON = [HELD, "24 ก.ย. 2569"];
	const AT = [PLACE, place.location_text];
	const cases = [
		[
			"a landscape picture",
			{ ...day, ...place, featured_image: await pictureOf("หน้ากิจกรรม", LANDSCAPE) },
			[HELD_ON, AT],
			true,
		],
		[
			"a portrait picture",
			{ ...day, ...place, featured_image: await pictureOf("โปสเตอร์", ONE_PAGE_SIZE) },
			[HELD_ON, AT],
			true,
		],
		["no picture", { ...day, ...place }, [HELD_ON, AT], false],
		["a deleted picture", { ...day, featured_image: deleted }, [HELD_ON], false],
		["its place alone", { ...place }, [AT], false],
		["neither", {}, [], false],
	] as const;
	const pages: Array<[(typeof cases)[number], DraftFixture, string]> = [];
	for (const [index, one] of cases.entries()) {
		const activity = await createActivity(`hero-${index}`, { data: { summary, ...one[1] } });
		pages.push([one, activity, await publish(activity)]);
	}
	expect((await deleteMedia(admin, deleted.id)).ok, "deleting the picture").toBe(true);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [[name, , facts, withCard], activity, at] of pages) {
		await page.goto(`/activities/${activity.slug}`);
		const {
			hero,
			breadcrumb,
			published,
			title,
			facts: row,
			card,
		} = pageParts(page, activity.title);
		const primary = await tokenColor(page, "brand-primary");
		const dark = await tokenColor(page, "brand-dark");
		const white = await tokenColor(page, "surface-base");
		seen[name] = {
			headings: await headingsOf(hero),
			published: (await published.allTextContents()).map((text) =>
				text.replace(/\s+/g, " ").trim(),
			),
			story: await hero.getByText(LONG_STORY, { exact: true }).count(),
			pictures: await hero.locator("img").count(),
		};
		expected[name] = {
			headings: [activity.title],
			published: [`เผยแพร่ ${thaiDate(at)}`],
			story: 0,
			pictures: withCard ? 1 : 0,
		};
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			const where = `${name} at ${width} px`;
			const words = [breadcrumb, published, title];
			seen[where] = {
				// The row of facts starts its words at the left in both forms, so it is read apart.
				form: await heroFormOf(page, {
					hero,
					words: withCard ? [...words, row] : words,
					title,
					card,
				}),
				facts: await factsForm(page, activity.title),
				size: (await title.count()) ? Math.round((await textStyle(title)).size) : "no title",
				wave: (await hero.count()) ? await waveAndNext(hero) : "no hero",
			};
			expected[where] = {
				form: {
					words: withCard ? 4 : 3,
					stacked: true,
					centred: withCard ? (expect.any(Boolean) as unknown) : true,
					aligned: !withCard,
					card: !withCard ? "none" : width >= 1024 ? "beside" : "under",
					drawings: withCard ? DRAWINGS.card : width >= 1024 ? DRAWINGS.page : [],
					hidden: true,
					covered: [],
				},
				facts:
					facts.length === 0
						? "none"
						: {
								items: facts.map((words) => ({
									words,
									rule: ["3px", primary, "14px"],
									label: "14px",
									value: ["16px", "600", dark],
								})),
								under: Math.round(fluid(width, 16, 0.02, 24)),
								centred: withCard ? (expect.any(Boolean) as unknown) : true,
								fromTitle: withCard ? 0 : (expect.any(Number) as unknown),
								hugs: withCard ? (expect.any(Boolean) as unknown) : true,
								edges: withCard ? (expect.any(Number) as unknown) : width < 640 ? 1 : facts.length,
							},
				size: Math.round(fluid(width, 26, 0.034, 44)),
				wave: { wave: white, whole: true, next: white },
			};
		}
		if (!withCard) continue;
		for (const [width, height] of [
			[1440, 900],
			[375, 812],
		]) {
			await page.setViewportSize({ width, height });
			const where = `${name}, whole at ${width} px`;
			const picture = hero.locator("img");
			const tall = name === "a portrait picture";
			seen[where] =
				(await picture.count()) === 1 &&
				(await expectPictureWhole(picture, where)).height <=
					(tall ? Math.min(620, height * 0.78) : Math.min(480, height * 0.66)) + 0.5;
			expected[where] = true;
		}
	}
	expect(seen).toEqual(expected);
});

test("an Activity's story is one centred column on white, 960 px wide at most, at 18 px with its line breaks, 12 to 28 px under the hero; ผู้เข้าร่วม follows it with its own line breaks, or stands there alone, and an Activity with neither has no text section and no gap for one", async ({
	page,
}) => {
	const lines = (words: string) =>
		[1, 2, 3].map((line) => `${SYNTHETIC_FIXTURE_MARK} ${words} ${line}`);
	const [story, people] = [lines("เรื่องบรรทัดที่"), lines("ผู้เข้าร่วมคนที่")];
	const summary = story.join("\n");
	const participants_text = people.join("\n");
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [name, data, texts] of [
		["both", { summary, participants_text }, [story, people]],
		["a story", { summary }, [story]],
		["participants", { participants_text }, [people]],
	] as const) {
		const activity = await createActivity(`text-${name.replaceAll(" ", "-")}`, { data });
		await publish(activity);
		await page.goto(`/activities/${activity.slug}`);
		const { main, hero } = pageParts(page, activity.title);
		const parts = texts.map((text) => main.getByText(new RegExp(`^\\s*${text[0]}`)));
		const label = main.getByRole("term").filter({ hasText: /^ผู้เข้าร่วม$/ });
		seen[name] = {
			lines: await Promise.all(
				parts.map(async (part) =>
					(await part.count()) === 1 ? (await part.innerText()).trim().split("\n") : "missing",
				),
			),
			label: await label.count(),
			sizes: await Promise.all(
				parts.map(async (part) => ((await part.count()) === 1 ? (await textStyle(part)).size : 0)),
			),
		};
		expected[name] = {
			lines: texts,
			label: name === "a story" ? 0 : 1,
			sizes: texts.map((text) => (text === story ? 18 : 16)),
		};
		for (const width of [320, 768, 1007, 1008, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const [band, first, last, over] = [
				await shownBox(hero),
				await shownBox(name === "participants" ? label : parts[0]),
				await shownBox(parts.at(-1)!),
				await shownBox(label),
			];
			const column = Math.min(960, width - 2 * gutterAt(width));
			seen[`${name} at ${width} px`] =
				band && first && last
					? {
							under: Math.round(first.y - band.y - band.height),
							left: Math.round(first.x),
							wide: Math.round(last.width),
							labelOver: over && over.y + over.height <= last.y + 0.5 && over.x === last.x,
							ground: await waveAndNext(hero),
						}
					: "missing";
			const white = await tokenColor(page, "surface-base");
			expected[`${name} at ${width} px`] = {
				under: Math.round(fluid(width, 12, 0.02, 28)),
				left: Math.round((width - column) / 2),
				wide: column,
				labelOver: name === "a story" ? undefined : true,
				ground: { wave: white, whole: true, next: white },
			};
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
	const bare = await createActivity("text-none");
	await publish(bare);
	await page.goto(`/activities/${bare.slug}`);
	const { hero, latest } = pageParts(page, bare.title);
	const [band, foot] = [await shownBox(hero), await shownBox(latest)];
	seen.neither = band && foot && Math.round(foot.y - band.y - band.height);
	expected.neither = 0;
	expect(seen).toEqual(expected);
});

test("at the foot of an Activity's page กิจกรรมล่าสุด shows the four most recently held others, also where the page's own is among them, each once with its date and one link named by its title, under a link to the whole list, on white outside the article: four to a row from 1,024 px, two from 640 px and rows below; a portrait picture is whole, any other fills its frame, and a camera stands where there is none", async ({
	page,
}) => {
	const items: Leader[] = [];
	for (const [index, data] of [
		{},
		{},
		{ featured_image: await pictureOf("ท้ายหน้าแนวตั้ง", ONE_PAGE_SIZE) },
		{ featured_image: await pictureOf("ท้ายหน้าแนวนอน", LANDSCAPE) },
	].entries()) {
		items.unshift(await publishLeading(`foot-${index}`, data));
	}
	// Held before the others and published last: the date it was held places it.
	const oldest = await publishLeading("foot-oldest", { activity_at: "2039-01-01T03:00:00.000Z" });
	items.push({ ...oldest, at: "2039-01-01T03:00:00.000Z" });
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const own of [items[1], items[4]]) {
		await page.goto(`/activities/${own.slug}`);
		const { latest, cards } = pageParts(page, own.title);
		seen[own.title] = {
			list: await latest
				.getByRole("link", { name: "กิจกรรมทั้งหมด", exact: true })
				.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
			cards: await cards.evaluateAll((all) =>
				all.map((card) => [
					card.querySelector("h3")?.textContent.trim(),
					card.querySelector("time")?.textContent.trim(),
					...[...card.querySelectorAll("a")].map((link) => link.getAttribute("href")),
				]),
			),
		};
		expected[own.title] = {
			list: ["/activities"],
			cards: items
				.filter((item) => item !== own)
				.map(({ title, at, slug }) => [title, thaiDate(at), `/activities/${slug}`]),
		};
	}
	const { latest, cards } = pageParts(page, items[4].title);
	if ((await cards.count()) === 4) {
		seen.place = await latest.evaluate((element) => [
			element.closest("article") !== null,
			getComputedStyle(element).backgroundColor,
		]);
		seen.pictures = await cards.evaluateAll((all) =>
			all.map((card) => {
				const image = card.querySelector("img");
				return image
					? getComputedStyle(image).objectFit
					: card.querySelectorAll("svg.lucide-camera").length;
			}),
		);
		const lie = await footCardsLie(page, cards);
		seen.lie = lie.seen;
		expected.lie = lie.expected;
	}
	expected.place = [false, await tokenColor(page, "surface-base")];
	expected.pictures = ["cover", "contain", 1, 1];
	expect(seen).toEqual(expected);
});

test("กิจกรรมล่าสุด shows fewer than four in their places from the left, at the size four have, and is left out where no other Activity is published, with room under the page's last part", async ({
	page,
}) => {
	await whileNonePublished(admin, "activities", async () => {
		const own = await publishLeading("foot-alone");
		// A window this low leaves no room under the hero by itself.
		await page.setViewportSize({ width: 1440, height: 300 });
		await page.goto(`/activities/${own.slug}`);
		const { hero, latest, cards } = pageParts(page, own.title);
		const seen: Record<string, unknown> = {
			alone: await latest.count(),
			wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
			room: (await hero.count()) === 1 && (await roomUnderHero(page)),
		};
		const others = await publishMany("foot-other", 2);
		await page.goto(`/activities/${own.slug}`);
		seen.two = await cards.evaluateAll((all) =>
			all.map((card) => {
				const { left, width } = card.getBoundingClientRect();
				return [card.querySelector("h3")?.textContent.trim(), Math.round(left), Math.round(width)];
			}),
		);
		const tint = await tokenColor(page, "bg-page");
		expect(seen).toEqual({
			alone: 0,
			wave: { wave: tint, whole: true, next: tint },
			room: 56,
			two: others.map(({ title }, index) => [title, 120 + index * 306, 282]),
		});
	});
});

test("nothing of an Activity's hero or story waits as its page opens and its drawings play one round, where the cards of กิจกรรมล่าสุด show as they come into the window or take the keyboard's focus; with reduced motion preferred, and on paper, nothing moves; under forced colours the picture's card, each fact's rule and a card keep an edge", async ({
	page,
}) => {
	const [own] = await publishMany("page-motion", 3, {
		featured_image: await pictureOf("การเคลื่อนไหวของหน้า", LANDSCAPE),
		location_text: `${SYNTHETIC_FIXTURE_MARK} ศาลาประชาคม`,
		summary: LONG_STORY,
	});
	const path = `/activities/${own.slug}`;
	const { main, hero, title, facts, card, cards } = pageParts(page, own.title);
	const running = () => page.evaluate(() => document.getAnimations().length);
	await page.setViewportSize({ width: 1440, height: 300 });
	await page.goto(path);
	const still = [await running(), await heldBack(main)];
	await page.emulateMedia({ reducedMotion: "no-preference", media: "print" });
	await page.goto(path);
	const paper = [await running(), await heldBack(main)];
	await page.emulateMedia({ media: "screen" });
	await page.goto(path);
	await pageDrawn(page);
	const atOnce: unknown[] = [];
	for (const part of [title, facts, main.getByText(LONG_STORY, { exact: true })]) {
		atOnce.push((await part.count()) === 1 ? await entersAfter(part) : "missing");
	}
	const drawings = (await hero.count()) ? await drawingRounds(hero) : "no hero";
	const drawn = (await cards.count()) > 1;
	const waits = drawn && (await shownOpacity(cards.last()));
	if (drawn) await cards.last().scrollIntoViewIfNeeded();
	const comes = drawn && (await settled(() => shownOpacity(cards.last()), 1));
	await page.goto(path);
	const focused = drawn && (await readFocusBelowWindow(cards.last()));
	await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
	await page.goto(path);
	const rules = await facts
		.locator("> div")
		.evaluateAll((all) => all.map((fact) => getComputedStyle(fact).borderLeftWidth));
	expect({
		still,
		paper,
		atOnce,
		drawings,
		waits,
		comes,
		focused,
		edges: [await keepsEdge(card), await keepsEdge(cards.first()), rules],
		lights: await lightsOf(hero),
	}).toEqual({
		still: [0, []],
		paper: [0, []],
		atOnce: [-1, -1, -1],
		drawings: roundsOf(DRAWINGS.card),
		waits: 0,
		comes: 1,
		focused: SHOWN_BY_FOCUS_ALONE,
		edges: [true, true, ["3px", "3px"]],
		lights: [],
	});
});

test("on an Activity's page the keyboard goes from the breadcrumb to the picture's link, the list's link and the cards, each ring whole, and every target is 44 px high and wide at least at 320, 375 and 1,440 px", async ({
	page,
}) => {
	const [own, second, third] = await publishMany("page-keyboard", 3, {
		featured_image: await pictureOf("แป้นพิมพ์", LANDSCAPE),
	});
	await page.goto(`/activities/${own.slug}`);
	const { main, breadcrumb, card, cards } = pageParts(page, own.title);
	const file = await card
		.getByRole("link")
		.evaluateAll((links) => links.map((link) => link.getAttribute("href")));
	const order = await keyboardHrefsFrom(page, breadcrumb.getByRole("link").last(), 4);
	for (const stop of [card.getByRole("link"), cards.getByRole("link").first()]) {
		if ((await stop.count()) === 1) await expectFocusRingWhole(stop, "a stop of the page");
	}
	const small: string[][] = [];
	for (const width of [320, 375, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		small.push(await smallTargets(main));
	}
	expect({ order, small }).toEqual({
		order: [...file, "/activities", ...[second, third].map(({ slug }) => `/activities/${slug}`)],
		small: [[], [], []],
	});
});

test("on the list and an Activity's page every text is whole from 320 to 1,440 px with the longest title, a long place, a long web address and ten captioned photos, as it is, with SC 1.4.12's spacing and at a text size of 200%; a date stays on one line, the pages never scroll sideways, no title is held to a number of lines and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(240_000);
	const address =
		"https://example.invalid/activities/annual-health-service-plan-of-the-district-2570.pdf";
	const words = `${LONG_PLACE} ${address}`;
	const photo = { image: await pictureOf("ภาพกิจกรรม", LANDSCAPE), caption: words };
	const slugs: string[] = [];
	for (const image of [
		{},
		{
			featured_image: await pictureOf("ชื่อยาวแนวนอน", LANDSCAPE),
			gallery: Array.from({ length: 10 }, () => photo),
		},
		{ featured_image: await pictureOf("ชื่อยาวแนวตั้ง", ONE_PAGE_SIZE) },
	]) {
		const data = { location_text: words, summary: words, participants_text: words, ...image };
		slugs.push((await publishLeading("whole", data, LONGEST_TITLE)).slug);
	}
	await expectTextsWhole({ page, playwright, baseURL }, [
		"/activities",
		"/activities?page=10000",
		...slugs.map((slug) => `/activities/${slug}`),
	]);
});

test.describe("without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("the list and an Activity's page show whole, and the hero's card, a photo card and the foot's link each open their page", async ({
		page,
	}) => {
		const [newest, second] = await publishMany("no-js", 2, {
			featured_image: await pictureOf("ไม่ใช้สคริปต์", LANDSCAPE),
			location_text: `${SYNTHETIC_FIXTURE_MARK} ศาลาประชาคม`,
			summary: LONG_STORY,
		});
		const opened: string[] = [];
		for (const { title } of [newest, second]) {
			await page.goto("/activities");
			const { main } = listParts(page);
			await main.getByRole("article").filter({ hasText: title }).getByRole("link").click();
			opened.push(shownAddress(page));
		}
		const { main, facts, latest } = pageParts(page, second.title);
		const parts = [facts, main.getByText(LONG_STORY, { exact: true }), latest];
		const shown: boolean[] = [];
		for (const part of parts) {
			if ((await part.count()) === 1) await part.scrollIntoViewIfNeeded();
			shown.push((await part.count()) === 1 && (await shownWhole(part)));
		}
		const list = latest.getByRole("link", { name: "กิจกรรมทั้งหมด", exact: true });
		if (await list.count()) await list.click();
		expect({ opened, shown, list: shownAddress(page) }).toEqual({
			opened: [newest, second].map(({ slug }) => `/activities/${slug}`),
			shown: [true, true, true],
			list: "/activities",
		});
	});
});

test.describe("accessibility and reflow", () => {
	let paths: string[];

	test.beforeAll(async () => {
		const detailed = await createActivity("a11y", {
			data: {
				summary: `${SYNTHETIC_FIXTURE_MARK} สรุปกิจกรรมสำหรับตรวจการเข้าถึง`,
				activity_at: "2030-02-02T03:00:00.000Z",
				location_text: `${SYNTHETIC_FIXTURE_MARK} ศาลาประชาคมหมู่บ้าน`,
				participants_text: `${SYNTHETIC_FIXTURE_MARK} ผู้สูงอายุและผู้ดูแล`,
				featured_image: {
					id: await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพหลัก`),
				},
				gallery: [
					{
						image: {
							id: await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพที่หนึ่ง`),
						},
						caption: `${SYNTHETIC_FIXTURE_MARK} คำบรรยายภาพที่หนึ่ง`,
					},
					{
						image: {
							id: await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพที่สอง`),
						},
					},
				],
			},
		});
		const plain = await createActivity("a11y-plain", {
			data: { activity_at: "2030-02-01T03:00:00.000Z" },
		});
		await publish(detailed);
		await publish(plain);
		paths = [
			"/activities",
			"/activities?page=10000",
			`/activities/${detailed.slug}`,
			`/activities/${plain.slug}`,
		];
	});

	testAccessibilityAndReflow("the Activity pages", () => paths);
});
