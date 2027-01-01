// Diagnostic phases for the all-sections case distinguish fixture, rendering and accessibility
// time (#192 retro; Product Owner comment 6719407526). The normal timeout and cleanup remain.
//
// The Homepage's hero, its order and its automatic sections (#64; spec #51 "Homepage (`04`, Figma
// order)", `04` §3, §7, §8, §10, §11 and §17; Feature 021 #694, spec #692 "The hero (every page)"
// and "The Homepage").
//
// A citizen opening / sees, in this order: the hero, a light band with the headline, the subline
// and the site search, the site title being the page's H1 out of sight, and the Featured item as a
// card with two drawings at its corners, at the words' right from 1,024 px and under them below;
// with nothing Featured, one centred column with four drawings around it from 1,024 px (what the
// card holds is in public-homepage-curation.spec.ts); the Leadership strip, the first three
// Leadership in Leadership order (Feature 021 #695); the Frequently Used Services; the five newest
// published News, the newest as the lead with its picture whole and four rows (Feature 021 #696);
// the current Announcements in two groups of three rows at most, procurement and every other
// category (Feature 021 #703; spec #692 "New rules" 1); a chip for each Health Topic the Health
// Content list has a chip for and the latest 4 Health Content items as text cards (Feature 021
// #697); the latest five Activities by Activity date, one large tile and four small cards (Feature
// 021 #696); Quick Access; and the Contact Summary from Office Contact and the official channels,
// one panel with its heading in it (Feature 021 #697). No Health Service Discovery section shows:
// the directory stands at /health-services.
//
// Each section opens with its H2, with no icon tile and no label between slashes, and a section
// with a list of its own has a link to it at the heading's right, each group of Announcements its
// own. The sections stand on white and
// on the page's colour in turn, whichever of them show, and the hero's wave takes the first one's
// colour. The hero's search shows a spinner after submit (spec #239 "Motion and loading"), and the
// hero's drawings play one round as the page opens, where motion is allowed. An optional section
// with nothing to show disappears. The hero and the Contact Summary always render, and the page
// answers with no content at all. Closed Announcements, drafts, unpublished and trashed entries
// never show. The curated sections have their own suite (public-homepage-curation.spec.ts); the
// tests here that look at the whole page set the Homepage menus they need and put back what the
// menus held.
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness (third-party request guard, axe with the WCAG 2.2 AA tag set, desktop and 320 px
// widths). Fixtures are synthetic entries, terms and pictures made through the native API and
// removed afterwards. Office Contact and the site title and tagline are saved first and restored.
// The runtime may hold its own published content (the demo dataset, the Product Owner's own). The
// tests of empty sections return all of it to draft (public.helpers.ts BorrowedEntries) and give
// it back afterwards; the others look only at their own uniquely titled fixtures, which lead their
// section: News and Health Content are published last, and Activities and Announcements are dated
// from 2032 on. A suite's fixtures stay until it ends, so a later test dates its own after the
// earlier tests'.

import type { Locator, Page } from "@playwright/test";

import {
	cmsRequest,
	createOwnedTerm,
	createSyntheticPerson,
	createSyntheticDraft,
	createSyntheticHealthService,
	createSyntheticService,
	deleteMedia,
	devAdminActor,
	gradientPng,
	listPublishedEntries,
	nativeDataOf,
	nativeRefusalOf,
	ONE_PAGE_SIZE,
	pickedMenuItem,
	publishEntryAt,
	removeSuiteFixtures,
	withOfficeContact,
	SYNTHETIC_FIXTURE_MARK,
	trashEntry,
	unpublishEntry,
	uploadSyntheticMedia,
	uploadSyntheticPicture,
	visiblePublishedPersonnel,
	withHomepageMenus,
	writeSiteSettings,
	type CmsActor,
	type DraftFields,
	type DraftFixture,
	type SyntheticTerm,
} from "./cms.helpers";
import {
	BorrowedEntries,
	DESKTOP_VIEWPORT,
	HERO_WIDTHS,
	HOMEPAGE_HEADINGS,
	HOMEPAGE_HEADLINE,
	HOMEPAGE_SUBLINE,
	MOBILE_VIEWPORT,
	OFFICE_SUMMARY,
	OFF_CENTRE_CROP,
	LONGEST_TITLE,
	LONGEST_TOPIC,
	OFF_CENTRE_FOCAL_POINT,
	PHONE_VIEWPORT,
	pressInside,
	VIEWPORTS,
	announcementDateTileOf,
	boxOf,
	canvasJpeg,
	dateTile,
	dateTileRowAnswers,
	dateTileRowLies,
	dateTileRowLiesAsSpecified,
	detailOf,
	drawingRounds,
	drawingsShown,
	entersAfter,
	expect,
	expectAccessibleAtEachWidth,
	expectCrop,
	expectFocusRingWhole,
	expectImageLoaded,
	expectLiftsAlike,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	expectNoTextCutOff,
	expectPictureWhole,
	expectRisesUnderPointer,
	expectVisibleFocusOnEveryStop,
	expectVisuallyHidden,
	heldBack,
	holdsNoLines,
	homepageSection,
	itemsPerRow,
	keepsEdge,
	linkCoversRow,
	listedTitles,
	ownTitles,
	pictureFrame,
	readFocusBelowWindow,
	roundsOf,
	settled,
	rowTileLook,
	searchPill,
	SEARCH_AT_LARGE_TEXT,
	searchAtLargeText,
	searchPillRings,
	selfRunningEnds,
	shownBox,
	shownLines,
	SHOWN_BY_FOCUS_ALONE,
	shownOpacity,
	smallTargets,
	siteTitleParts,
	test,
	textStyle,
	whatHolds,
	TEXT_SPACING,
	thaiDate,
	tokenColor,
	tokenShadow,
	unsizedPhoto,
	waveAndNext,
	withLargeText,
	wordsUnderDrawings,
} from "./public.helpers";

/** The Homepage menus with nothing in them, so no curated section shows. */
const EMPTY_MENUS = { featured: [], services: [], quickAccess: [] };

/** The Contact Summary's buttons to the feedback page and to /contact. */
const FEEDBACK_LINK = "ร้องเรียนและเสนอแนะ";
const CONTACT_PAGE_LINK = "ข้อมูลติดต่อทั้งหมด";

/** What assistive technology hears after an official channel's name. */
const LEAVES_THE_SITE = "(เว็บไซต์ภายนอก) (เปิดในแท็บใหม่)";

/** The collections whose latest content the Homepage shows by itself. */
const AUTOMATIC_COLLECTIONS = [
	"news",
	"announcements",
	"health_content",
	"health_services",
	"activities",
] as const;

type Collection = (typeof AUTOMATIC_COLLECTIONS)[number];

/** A close date long past, and one far ahead, on any calendar. */
const CLOSED_AT = "2026-01-31T10:00:00.000Z";
const CLOSES_LATER = "2034-12-31T10:00:00.000Z";
/** What puts an Announcement in the procurement group: the seed's category (seed/seed.json). */
const OF_PROCUREMENT = { taxonomies: { announcement_type: ["procurement"] } };
/** An open date far ahead, so the Announcement is not open yet. */
const OPENS_LATER = "2033-06-01T03:00:00.000Z";

let admin: CmsActor;
let origin: string;
/** The site title the settings name, the page's H1, which also heads the Contact Summary. */
let siteTitle: string;
/** Synthetic terms this suite created, removed at the end. */
const ownedTerms: SyntheticTerm[] = [];
/** The runtime's own published entries a test returned to draft; afterEach gives them back. */
const borrowed = new BorrowedEntries();

/** Thai names of each kind of content, for the fixtures' titles. */
const KIND: Record<Exclude<Collection, "health_services">, string> = {
	news: "ข่าว",
	announcements: "ประกาศ",
	health_content: "ความรู้สุขภาพ",
	activities: "กิจกรรม",
};

/** A synthetic draft of `collection`. Its title is unique, so the page shows it or does not. */
const create = (
	collection: Exclude<Collection, "health_services">,
	label: string,
	fields?: DraftFields,
) => createSyntheticDraft(admin, collection, KIND[collection], label, fields);

/** Publish a fixture now. */
async function publish(
	collection: Collection | "personnel",
	...fixtures: DraftFixture[]
): Promise<void> {
	for (const fixture of fixtures) await publishEntryAt(admin, collection, fixture.id);
}

/** A synthetic Health Topic, Area or News category, labelled like a real one. */
const createTerm = (taxonomy: string, label: string) =>
	createOwnedTerm(admin, taxonomy, label, ownedTerms);

/** Return the runtime's own publicly visible Personnel to draft, for the running test. */
async function borrowPersonnel(): Promise<void> {
	for (const id of await visiblePublishedPersonnel(admin)) {
		await borrowed.borrow(admin, "personnel", id);
	}
}

/**
 * Return every published entry the Homepage shows by itself to draft, for the running test. Each
 * collection is a step named with its number of entries, so a run that is slow here says so
 * (tests/browser/near-timeout-reporter.ts; #249 retro: two full runs timed out in this, unseen).
 */
async function borrowAllContent(): Promise<void> {
	await test.step("Return the runtime's content to draft", async () => {
		await borrowPersonnel();
		for (const collection of AUTOMATIC_COLLECTIONS) await borrowPublished(collection);
	});
}

/** Return every published entry of `collection` to draft, for the running test. */
async function borrowPublished(collection: Collection): Promise<void> {
	const entries = await listPublishedEntries(admin, collection);
	await test.step(`${collection}: ${entries.length} entries`, async () => {
		for (const { id } of entries) await borrowed.borrow(admin, collection, id);
	});
}

/** Run `body` with the site title and tagline set as given, then put back what was there. */
async function withSiteIdentity(
	identity: { title: string; tagline: string },
	body: () => Promise<void>,
): Promise<void> {
	const read = await cmsRequest(admin, "/_emdash/api/settings");
	expect(read.ok, `the native settings read: ${nativeRefusalOf(read)}`).toBe(true);
	const before = (nativeDataOf(read) ?? {}) as { title?: string; tagline?: string };
	try {
		const written = await writeSiteSettings(admin, identity);
		expect(written.ok, `the native settings write: ${nativeRefusalOf(written)}`).toBe(true);
		await body();
	} finally {
		// The native API cannot delete a title or tagline, only empty it, which the site shows the
		// same way as unset (src/lib/site-identity.ts).
		const restored = await writeSiteSettings(admin, {
			title: before.title ?? "",
			tagline: before.tagline ?? "",
		});
		expect(restored.ok, `restoring the site identity: ${nativeRefusalOf(restored)}`).toBe(true);
	}
}

/** The headings of the Homepage's sections, in order. */
function sectionHeadings(page: Page) {
	return page.getByRole("main").getByRole("heading", { level: 2 });
}

/** The Leadership strip. */
function leadershipStrip(page: Page) {
	return homepageSection(page, HOMEPAGE_HEADINGS.leadership);
}

/** The Contact Summary. */
function contactSection(page: Page) {
	return homepageSection(page, HOMEPAGE_HEADINGS.contact);
}

/** The Activities' section. */
function activitiesSection(page: Page) {
	return homepageSection(page, HOMEPAGE_HEADINGS.activities);
}

/** The Activities, in order, the newest first: with five, the large tile, then the small cards. */
function activityTiles(page: Page) {
	return activitiesSection(page).getByRole("article");
}

/** The current Announcements' section. */
function announcementsSection(page: Page) {
	return homepageSection(page, HOMEPAGE_HEADINGS.announcements);
}

/** The groups the current Announcements stand in, each a white panel with no role of its own. */
function announcementGroups(page: Page) {
	return announcementsSection(page).getByTestId("announcement-group");
}

/** The current Announcements' rows, in order. */
function announcementRows(page: Page) {
	return announcementsSection(page).getByRole("article");
}

/** The current Announcements' links, in order. */
function announcementLinks(page: Page) {
	return announcementRows(page).getByRole("link");
}

/** Health Information. */
function healthSection(page: Page) {
	return homepageSection(page, HOMEPAGE_HEADINGS.health);
}

/** The drawings the hero shows in its two forms, in their order on the page. */
const HERO_DRAWINGS = {
	card: ["megaphone", "heart"],
	centred: ["heart", "leaf", "shield", "megaphone"],
} as const;

/** The hero, the region its headline names. */
function heroOf(page: Page) {
	return homepageSection(page, HOMEPAGE_HEADLINE);
}

/** The hero's headline and subline, by their words, and its search. */
function heroWords(page: Page) {
	const hero = heroOf(page);
	return {
		headline: hero.getByText(HOMEPAGE_HEADLINE, { exact: true }),
		subline: hero.getByText(HOMEPAGE_SUBLINE, { exact: true }),
		search: hero.getByRole("search"),
	};
}

/**
 * How the hero lies as the page is laid out now: its words one under another, the headline's
 * lines, where the Featured item's `card` stands, and its drawings. The card is "beside" the words
 * when it starts right of all three, "under" when it starts below the search, else "none".
 */
async function heroForm(page: Page, card?: Locator) {
	const { headline, subline, search } = heroWords(page);
	const [first, second, third, shown] = [
		await shownBox(headline),
		await shownBox(subline),
		await shownBox(search),
		card && (await shownBox(card)),
	];
	const words = [first, second, third].filter((box) => box !== undefined);
	const bottom = (box: { y: number; height: number }) => box.y + box.height - 0.5;
	const drawings = await drawingsShown(heroOf(page));
	return {
		stacked:
			!!first && !!second && !!third && second.y >= bottom(first) && third.y >= bottom(second),
		lines: first ? (await shownLines(headline)).lines : 0,
		card: !shown
			? "none"
			: words.length === 3 && words.every((box) => shown.x >= box.x + box.width)
				? "beside"
				: third && shown.y >= bottom(third)
					? "under"
					: "over",
		drawings: drawings.names,
		covered: await wordsUnderDrawings(heroOf(page)),
	};
}

/**
 * Each section under the hero, in order: its heading, the colour it stands on, and its own space
 * above and below.
 */
function sectionGrounds(page: Page) {
	return page
		.getByRole("main")
		.locator(":scope > section:not(:first-of-type)")
		.evaluateAll((sections) =>
			sections.map((section) => {
				const style = getComputedStyle(section);
				return {
					heading: section.querySelector("h2")?.textContent?.trim(),
					ground: style.backgroundColor,
					space: [style.paddingTop, style.paddingBottom],
				};
			}),
		);
}

/** The News, in order: the lead, then its rows. */
function newsCards(page: Page) {
	return homepageSection(page, HOMEPAGE_HEADINGS.news).getByRole("article");
}

/** The size of a picture of each shape, a portrait one last. */
const PICTURE_SHAPES = {
	landscape: { width: 1200, height: 750 },
	square: { width: 800, height: 800 },
	portrait: ONE_PAGE_SIZE,
};

/**
 * A new picture of `size` as an image field's value. A landscape one and a portrait one have a
 * focal point off their middle, which moves the crop of a picture that fills its frame alone.
 */
async function shapedPicture(shape: string, size: { width: number; height: number }) {
	const png = gradientPng("#0b6b57", "#f2d17a", size);
	return {
		id: await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพ ${shape}`, png),
		...(shape !== "square" && OFF_CENTRE_FOCAL_POINT),
	};
}

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
	origin = admin.baseUrl;
	({ siteTitle } = await siteTitleParts(admin));
});

// Giving back everything a test of an empty Homepage borrowed publishes some 60 entries one by one,
// which under a full run's load outlasts the test's own 30 seconds and leaves the rest as drafts
// (#244 retro). The hook has two minutes more.
test.afterEach(async ({}, testInfo) => {
	testInfo.setTimeout(testInfo.timeout + 120_000);
	await borrowed.giveBack(admin);
});

test.afterAll(() => removeSuiteFixtures(admin, { terms: ownedTerms }));

test("with no published content at all, the Homepage still answers with the hero and the Contact Summary only", async ({
	page,
}) => {
	// Returning the runtime's content to draft took 28.6 of a test's 30 seconds with the suite run
	// alone (near-timeout-reporter, #249).
	test.setTimeout(60_000);
	await borrowAllContent();
	await withHomepageMenus(admin, EMPTY_MENUS, async () => {
		await withOfficeContact(admin, {}, {}, async () => {
			const response = await page.goto("/");
			expect(response?.status(), "GET / with no content").toBe(200);
			await expect(page.getByRole("heading", { level: 1 })).toHaveText(siteTitle);
			await expect(page.getByRole("main").getByRole("article")).toHaveCount(0);
			await expect(page.getByRole("main").getByRole("search")).toBeVisible();
			await expect(heroWords(page).headline).toBeVisible();
			await expect(heroWords(page).subline).toBeVisible();

			const contact = contactSection(page);
			await expect(contact.getByText(OFFICE_SUMMARY)).toHaveCount(0);
			await expect(contact.getByRole("term")).toHaveCount(0);
			await expect(
				contact.getByRole("link", { name: CONTACT_PAGE_LINK, exact: true }),
			).toHaveAttribute("href", "/contact");

			await expectAccessibleAtEachWidth(page, "/ with no content");
			await page.setViewportSize(MOBILE_VIEWPORT);
			await expectNoHorizontalScroll(page, "/ with no content");
			await expect(contact.getByRole("link")).toHaveText([FEEDBACK_LINK, CONTACT_PAGE_LINK]);
		});
	});
});

test("closed Announcements alone leave the Announcements section out, and a current one brings it back without Latest News", async ({
	page,
}) => {
	await borrowAllContent();
	await publish("personnel", await createSyntheticPerson(admin, "วันดี", { leadership_order: 1 }));
	const closed = await create("announcements", "closed-only", {
		data: { closes_at: CLOSED_AT },
	});
	await publish("announcements", closed);
	await page.goto("/");
	await expect(announcementsSection(page)).toHaveCount(0);
	await expect(page.getByRole("main")).not.toContainText(closed.title);

	const current = await create("announcements", "current-only", {
		data: { closes_at: CLOSES_LATER },
	});
	await publish("announcements", current);
	await page.goto("/");
	await expect(homepageSection(page, HOMEPAGE_HEADINGS.news)).toHaveCount(0);
	await expect(page.getByRole("main")).not.toContainText(closed.title);
	await expect(announcementLinks(page)).toHaveCount(1);
	await expect(announcementLinks(page)).toHaveAttribute("href", `/announcements/${current.slug}`);
	await expect(announcementLinks(page)).toHaveAccessibleName(current.title);
});

test("with fewer than five News the lead keeps its place and has as many rows as there are, at its right from 1,024 px and under it below: none with one News alone, then one, two and three; and with no News the section is left out", async ({
	page,
}) => {
	test.setTimeout(60_000);
	await borrowAllContent();
	await page.goto("/");
	await expect(homepageSection(page, HOMEPAGE_HEADINGS.news)).toHaveCount(0);

	const published: DraftFixture[] = [];
	const cards = newsCards(page);
	const section = homepageSection(page, HOMEPAGE_HEADINGS.news);
	for (const count of [1, 2, 3, 4]) {
		const next = await create("news", `fewer-than-five-${count}`);
		await publish("news", next);
		published.unshift(next);
		await page.goto("/");
		await expect(cards.getByRole("heading", { level: 3 }), `${count} News`).toHaveText(
			published.map(({ title }) => title),
		);
		await expect(section.getByRole("listitem"), `${count} News: the rows`).toHaveCount(count - 1);
		// The free places stay empty (Product Owner, 2026-12-27: #696 comment 8120680399, item 3).
		await expect(section.getByRole("list"), `${count} News: the list`).toHaveCount(
			count === 1 ? 0 : 1,
		);
		const layouts: Record<number, unknown> = {};
		for (const width of [1440, 1024, 1023, 640, 639, 375]) {
			await page.setViewportSize({ width, height: 900 });
			const heading = await boxOf(page.getByTestId("section-title").first(), "a section's heading");
			const lead = await boxOf(cards.first(), "the lead");
			layouts[width] = {
				rows: await itemsPerRow(cards),
				share: Math.round((100 * lead.width) / (heading.width - (width >= 1024 ? 48 : 0))),
			};
		}
		const under = { rows: published.map(() => 1), share: 100 };
		const beside = { rows: [Math.min(count, 2), ...published.slice(2).map(() => 1)], share: 60 };
		expect(layouts, `${count} News: the items in each row, and the lead's share of it`).toEqual({
			1440: beside,
			1024: beside,
			1023: under,
			640: under,
			639: under,
			375: under,
		});
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
	await expect(announcementsSection(page)).toHaveCount(0);
});

test("the page's H1 is the site title from the site settings, and the hero shows neither it nor the tagline", async ({
	page,
}) => {
	const marker = crypto.randomUUID().slice(0, 8);
	const title = `${SYNTHETIC_FIXTURE_MARK} ชื่อเว็บไซต์ ${marker}`;
	const tagline = `${SYNTHETIC_FIXTURE_MARK} คำโปรย ${marker}`;
	await withHomepageMenus(admin, { featured: [] }, async () => {
		await withSiteIdentity({ title, tagline }, async () => {
			await page.goto("/");
			await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
			await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${origin}/`);
			await expect(page.locator('meta[name="description"]')).toHaveAttribute(
				"content",
				OFFICE_SUMMARY,
			);
			await expectVisuallyHidden(page.getByRole("heading", { level: 1 }), "the site title");
			await expect(homepageSection(page, HOMEPAGE_HEADLINE)).not.toContainText(tagline);
		});
	});
});

/** A landscape banner of the size staff upload. */
const LANDSCAPE = gradientPng("#0b6b57", "#f2d17a");

test("with a Featured item the hero is a light band with the headline on three lines, the subline and the search one under another, the card at their right from 1,024 px and under them below, wider from 1,280 px, with two drawings at its corners that reach no word, and it ends in a wave of the next section's colour", async ({
	page,
}) => {
	const featured = await create("news", "hero-card", {
		data: {
			featured_image: {
				id: await uploadSyntheticPicture(
					admin,
					`${SYNTHETIC_FIXTURE_MARK} ภาพเรื่องเด่น`,
					LANDSCAPE,
				),
			},
		},
	});
	await publish("news", featured);
	await withHomepageMenus(admin, { featured: [pickedMenuItem("news", featured)] }, async () => {
		await page.goto("/");
		const hero = heroOf(page);
		const card = homepageSection(page, featured.title).getByRole("link");
		await expect(card).toBeVisible();
		await expect(page.getByRole("main").getByRole("navigation"), "no breadcrumb").toHaveCount(0);
		const forms: Record<number, unknown> = {};
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			await expectNoHorizontalScroll(page, `/ with a Featured item at ${width} px`);
			forms[width] = { ...(await heroForm(page, card)), wave: await waveAndNext(heroOf(page)) };
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
		await expectAccessibleAtEachWidth(page, "/ with a Featured item");
		const white = await tokenColor(page, "surface-base");
		const picture = async (width: number) => {
			await page.setViewportSize({ width, height: 900 });
			return Math.round((await boxOf(card.locator("img"), `the picture at ${width} px`)).width);
		};
		const [below, from] = [await picture(1279), await picture(1280)];
		expect(from, "the card's picture is wider from 1,280 px").toBeGreaterThan(below + 40);
		// The band's own colour, with the three lights drawn over it: a gradient the browser rejects
		// draws none (#241 retro).
		const lights = await hero.evaluate((section) => {
			const band = [section, ...section.querySelectorAll("*")].find(
				(part) => getComputedStyle(part).backgroundImage !== "none",
			);
			const style = band && getComputedStyle(band);
			return { ground: style?.backgroundColor, image: style?.backgroundImage ?? "none" };
		});
		expect(lights.ground, "the band's ground").toBe(await tokenColor(page, "surface-soft"));
		for (const light of ["sky", "peach", "plain-visual-to"]) {
			expect(lights.image, `the ${light} light`).toContain(await tokenColor(page, light));
		}
		expect((await drawingsShown(hero)).hidden, "each drawing is hidden").toBe(true);
		expect(forms, "the hero at each width").toEqual(
			Object.fromEntries(
				HERO_WIDTHS.map((width) => [
					width,
					{
						stacked: true,
						lines: 3,
						card: width >= 1024 ? "beside" : "under",
						drawings: [...HERO_DRAWINGS.card],
						covered: [],
						wave: { wave: white, whole: true, next: white },
					},
				]),
			),
		);
	});
});

test("with nothing Featured the hero is one centred column, with four drawings around it from 1,024 px and none below, which reach no word and play one round only where motion is allowed", async ({
	page,
}) => {
	await withHomepageMenus(admin, { featured: [] }, async () => {
		await page.goto("/");
		const hero = heroOf(page);
		await expect(hero).toBeVisible();
		const forms: Record<number, unknown> = {};
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			await expectNoHorizontalScroll(page, `/ with nothing Featured at ${width} px`);
			const middles = [];
			for (const part of Object.values(heroWords(page))) {
				const box = await shownBox(part);
				middles.push(box && Math.abs(box.x + box.width / 2 - width / 2) <= 1);
			}
			forms[width] = {
				...(await heroForm(page)),
				centred: middles,
				aligned: await hero
					.getByText(HOMEPAGE_SUBLINE, { exact: true })
					.evaluateAll((parts) => parts.map((part) => getComputedStyle(part).textAlign)),
			};
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
		await expectAccessibleAtEachWidth(page, "/ with nothing Featured");
		await page.setViewportSize(DESKTOP_VIEWPORT);
		const rounds = { reduced: await drawingRounds(hero), allowed: {} };
		await page.emulateMedia({ reducedMotion: "no-preference" });
		rounds.allowed = await drawingRounds(hero);
		expect({ forms, rounds, hidden: (await drawingsShown(hero)).hidden }).toEqual({
			forms: Object.fromEntries(
				HERO_WIDTHS.map((width) => [
					width,
					{
						stacked: true,
						lines: 3,
						card: "none",
						drawings: width >= 1024 ? [...HERO_DRAWINGS.centred] : [],
						covered: [],
						centred: [true, true, true],
						aligned: ["center"],
					},
				]),
			),
			rounds: { reduced: {}, allowed: roundsOf(HERO_DRAWINGS.centred) },
			hidden: true,
		});
	});
});

test("the hero's search has its name, its placeholder, a border-input edge and a 44 px field and button at each width, opens the site search with its query, and under focus shows a brand-primary ring around the whole pill for its field and the button's own for the button", async ({
	page,
}) => {
	await page.goto("/");
	const { form, field, button } = searchPill(page);
	await expect(field).toHaveAccessibleName("ค้นหาในเว็บไซต์");
	for (const width of [1440, 640, 639, 320]) {
		await page.setViewportSize({ width, height: 900 });
		const [target, box] = [
			await boxOf(button, `the button at ${width} px`),
			await boxOf(field, `the field at ${width} px`),
		];
		expect(
			Math.min(target.width, target.height, box.height),
			`the smallest side of the search's targets at ${width} px`,
		).toBeGreaterThanOrEqual(44);
	}
	// The pill is one field to the eye, so a press on its icon starts typing too.
	await form.locator("svg").first().click();
	await expect.soft(field, "the field after a press on the icon").toBeFocused();
	await field.fill("วัคซีน");
	await button.click();
	await expect(page).toHaveURL(`/search?q=${encodeURIComponent("วัคซีน")}`);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("ค้นหาข้อมูล");

	await page.goto("/");
	const brand = await tokenColor(page, "brand-primary");
	const ring = { colour: brand, width: "3px", offset: "2px" };
	expect({
		edge: await form.evaluate((pill) => {
			const { borderTopWidth, borderTopColor } = getComputedStyle(pill);
			return `${borderTopWidth} ${borderTopColor}`;
		}),
		rings: await searchPillRings(page),
		placeholder: await field.getAttribute("placeholder"),
		word: await button
			.getByText("ค้นหา", { exact: true })
			.evaluateAll((words) => words.map((word) => word.getBoundingClientRect().width > 20)),
		inHero: await heroOf(page).getByRole("search").count(),
		forms: await form.count(),
	}).toEqual({
		edge: `1px ${await tokenColor(page, "border-input")}`,
		rings: { field: { field: "none", pill: ring }, button: { button: ring, pill: "none" } },
		placeholder: "ค้นหาในเว็บไซต์",
		word: [true],
		inHero: 1,
		forms: 1,
	});
});

test("at a text size of 200% the button of the hero's search stands under its field on a phone, so the query can be read, and beside it in a window", async ({
	playwright,
	baseURL,
}) => {
	expect(await searchAtLargeText({ playwright, baseURL }, "/")).toEqual(SEARCH_AT_LARGE_TEXT);
});

test("the skip link shows over the hero when it takes focus", async ({ page }) => {
	await page.goto("/");
	await page.keyboard.press("Tab");
	const skipLink = page.getByRole("link", { name: "ข้ามไปยังเนื้อหาหลัก" });
	await expect(skipLink).toBeFocused();
	await expect(skipLink).toBeInViewport();
	await expect(skipLink).toHaveCSS("background-color", await tokenColor(page, "accent-warm"));
	const shown = await boxOf(skipLink, "the skip link");
	const hero = await boxOf(heroOf(page), "the hero");
	expect(shown.y, "the skip link lies on the hero").toBeGreaterThanOrEqual(hero.y);
	expect(shown.y + shown.height, "the skip link ends inside the hero").toBeLessThanOrEqual(
		hero.y + hero.height,
	);
});

test("whichever sections show, they stand on white and on the page's colour in turn from white under the hero, whose wave is white, each with the same space above and below: 36 px, 64 from 768 px and 80 from 1,100 px, the Leadership strip's 20 and 32 px", async ({
	page,
}) => {
	// Returning the runtime's content to draft outlasted a test's 30 seconds in two full runs of
	// #249.
	test.setTimeout(90_000);
	await borrowAllContent();
	const { leadership, news, activities, contact } = HOMEPAGE_HEADINGS;
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	await withHomepageMenus(admin, EMPTY_MENUS, async () => {
		await page.goto("/");
		const white = await tokenColor(page, "surface-base");
		const tint = await tokenColor(page, "bg-page");
		/** Read the page's sections at both sides of each width the space changes at. */
		const read = async (state: string, headings: string[]) => {
			await page.goto("/");
			for (const [width, space, strip] of [
				[1100, 80, 32],
				[1099, 64, 32],
				[768, 64, 32],
				[767, 36, 20],
				[320, 36, 20],
			] as const) {
				await page.setViewportSize({ width, height: 900 });
				const key = `${state} at ${width} px`;
				seen[key] = { sections: await sectionGrounds(page), wave: await waveAndNext(heroOf(page)) };
				expected[key] = {
					sections: headings.map((heading, index) => {
						const own = `${heading === leadership ? strip : space}px`;
						return { heading, ground: index % 2 === 0 ? white : tint, space: [own, own] };
					}),
					wave: { wave: white, whole: true, next: white },
				};
			}
		};
		await read("nothing published", [contact]);
		await publish("activities", await create("activities", "grounds"));
		await read("Activities", [activities, contact]);
		await publish("news", await create("news", "grounds"));
		await read("News and Activities", [news, activities, contact]);
		await publish(
			"personnel",
			await createSyntheticPerson(admin, "วันดี", { leadership_order: 1 }),
		);
		await read("Leadership, News and Activities", [leadership, news, activities, contact]);
	});
	expect(seen).toEqual(expected);
});

test("the Leadership strip shows the first three Leadership in Leadership order with ties by name, each by shown name, current assignment and a round picture cropped around its top or around its focal point, and links to the Leadership page alone", async ({
	page,
}) => {
	await borrowPersonnel();
	const run = crypto.randomUUID().slice(0, 6);
	const marked = (words: string) => `${SYNTHETIC_FIXTURE_MARK} ${words} ${run}`;
	const position = marked("สาธารณสุขอำเภอ");
	const unit = marked("หน่วยบริหาร");
	const contact = marked("โทร 000-000-0000");
	const chief = await createSyntheticPerson(admin, "สมหญิง", {
		prefix: "นาง",
		profile_image: {
			id: await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพผู้บริหาร`),
		},
		current_assignment: position,
		organizational_unit: unit,
		public_contact: contact,
		leadership_order: 1,
	});
	const khwan = await createSyntheticPerson(admin, "ขวัญ", {
		profile_image: {
			id: await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพที่มีจุดโฟกัส`),
			...OFF_CENTRE_FOCAL_POINT,
		},
		leadership_order: 2,
	});
	const ked = await createSyntheticPerson(admin, "เกด", { leadership_order: 2 });
	const fourth = await createSyntheticPerson(admin, "กมล", { leadership_order: 3 });
	const staff = await createSyntheticPerson(admin, "อรุณ");
	const hidden = await createSyntheticPerson(admin, "ซ่อน", {
		public_visible: false,
		leadership_order: 1,
	});
	// Published in an order the Leadership order must overturn.
	await publish("personnel", fourth, khwan, staff, hidden, chief, ked);

	await page.goto("/");
	const strip = leadershipStrip(page);
	const people = strip.getByRole("listitem");
	await expect(
		strip.getByRole("heading", { level: 3 }),
		"the first three by Leadership order, เกด before ขวัญ at the same order",
	).toHaveText([chief.title, ked.title, khwan.title]);
	await expect(people).toHaveCount(3);
	for (const absent of [fourth, staff, hidden]) {
		await expect(strip, `no place for ${absent.displayName}`).not.toContainText(absent.displayName);
	}

	const first = people.first();
	await expect(first, "the current assignment").toContainText(position);
	await expect(strip, "no unit").not.toContainText(unit);
	await expect(strip, "no public contact").not.toContainText(contact);
	await expectImageLoaded(first.locator("img"), "the first person's picture");
	await expectCrop(first.locator("img"), "50% 0%", "a portrait without a focal point");
	const plain = people.nth(1);
	await expect(plain.locator("img"), "no picture without an image").toHaveCount(0);
	await expect(plain.getByTestId("person-visual"), "the plain visual").toHaveCount(1);
	await expectAccessibleAtEachWidth(page, "/ with three Leadership");
	await page.setViewportSize(MOBILE_VIEWPORT);
	await expectNoHorizontalScroll(page, "/ with three Leadership");
	await expectCrop(people.nth(2).locator("img"), OFF_CENTRE_CROP, "a portrait with a focal point");

	const links = strip.getByRole("link");
	await expect(links, "no person is a link").toHaveCount(1);
	await expect(links).toHaveAttribute("href", "/about/leadership");
	await expect(links, "the link's words are its name").toHaveText(LEADERSHIP_LINK);
	await expect(links).toHaveAccessibleName(LEADERSHIP_LINK);
	await expect(links.locator("svg.lucide-arrow-right"), "arrow-right").toHaveCount(1);

	// Each person's picture is a circle of 64 px with no ring, and their name is set in Mitr.
	const looks = await people.evaluateAll((items) =>
		items.map((item) => {
			const frame = item.querySelector('[data-testid="person-picture"]')!;
			const circle = frame.firstElementChild!;
			const { width, height } = circle.getBoundingClientRect();
			const name = getComputedStyle(item.querySelector("h3")!);
			return {
				circle: [width, height],
				round: Number.parseFloat(getComputedStyle(circle).borderTopLeftRadius) >= 32,
				ring: getComputedStyle(frame).boxShadow,
				name: [name.fontSize, name.fontWeight, /^"?Mitr/.test(name.fontFamily)],
			};
		}),
	);
	expect(looks).toEqual(
		[0, 1, 2].map(() => ({
			circle: [64, 64],
			round: true,
			ring: "none",
			name: ["16px", "500", true],
		})),
	);
});

/** The strip's link to the Leadership page. */
const LEADERSHIP_LINK = `${HOMEPAGE_HEADINGS.leadership}ทั้งหมด`;

/**
 * How the Leadership strip lies at `width`: its people's rows, whether they share the row's width
 * equally, and whether its heading, its people and its link stand in one row, from left to right,
 * or one under another. The link is a target of 44 px or more.
 */
async function stripForm(page: Page, width: number) {
	await page.setViewportSize({ width, height: 900 });
	const strip = leadershipStrip(page);
	const people = strip.getByRole("listitem");
	const parts = [
		await boxOf(strip.getByRole("heading", { level: 2 }), `the heading at ${width} px`),
		await boxOf(strip.getByRole("list"), `the people at ${width} px`),
		await boxOf(strip.getByRole("link"), `the link at ${width} px`),
	];
	const follow = (
		ends: (box: { x: number; y: number; width: number; height: number }) => number[],
	) =>
		parts.every((part, index) => index === 0 || ends(parts[index - 1])[1] <= ends(part)[0] + 0.5);
	const middles = parts.map(({ y, height }) => y + height / 2);
	const inRow = Math.max(...middles) - Math.min(...middles) <= 1;
	const widths = await people.evaluateAll((items) =>
		items.map((item) => item.getBoundingClientRect().width),
	);
	return {
		people: await itemsPerRow(people),
		equal: Math.max(...widths) - Math.min(...widths) <= 1,
		parts:
			inRow && follow(({ x, width }) => [x, x + width])
				? "one row"
				: follow(({ y, height }) => [y, y + height])
					? "stacked"
					: "mixed",
		target: parts[2].height >= 44,
	};
}

/** The strip's form at each width, by how many people it shows (spec #692 "The Homepage"). */
const stripFormsOf = (count: number) => {
	const beside = { people: [count], equal: true, target: true };
	return {
		320: { ...beside, people: Array.from({ length: count }, () => 1), parts: "stacked" },
		639: { ...beside, people: Array.from({ length: count }, () => 1), parts: "stacked" },
		640: { ...beside, parts: "stacked" },
		1099: { ...beside, parts: "stacked" },
		1100: { ...beside, parts: "one row" },
		1440: { ...beside, parts: "one row" },
	};
};

test("the Leadership strip's people stand side by side from 640 px, in one row with the heading and the link from 1,100 px; two share the row and one takes it whole; with no Leadership the strip is left out", async ({
	page,
}) => {
	await borrowPersonnel();
	const people = [
		await createSyntheticPerson(admin, "สมหญิง", {
			leadership_order: 1,
			current_assignment: "สาธารณสุขอำเภอสอง",
		}),
		await createSyntheticPerson(admin, "สมชาย", { leadership_order: 5 }),
		await createSyntheticPerson(admin, "สมศรี", { leadership_order: 6 }),
	];
	await publish("personnel", ...people, await createSyntheticPerson(admin, "อรุณ"));
	const names = leadershipStrip(page).getByRole("heading", { level: 3 });
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	for (let count = people.length; count > 0; count -= 1) {
		await page.goto("/");
		await expect(names).toHaveText(people.slice(0, count).map(({ title }) => title));
		const widths = Object.keys(stripFormsOf(count)).map(Number);
		const forms: Record<number, unknown> = {};
		for (const width of widths) forms[width] = await stripForm(page, width);
		seen[`${count} people`] = forms;
		expected[`${count} people`] = stripFormsOf(count);
		const { id, slug } = people[count - 1];
		const unpublished = await unpublishEntry(admin, "personnel", id);
		expect(unpublished.ok, `unpublish ${slug}: ${nativeRefusalOf(unpublished)}`).toBe(true);
	}

	// Staff without a Leadership order stay published: they make no Leadership.
	await page.goto("/");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(siteTitle);
	await expect(leadershipStrip(page), "no strip without Leadership").toHaveCount(0);
	expect(seen).toEqual(expected);
});

/**
 * Scroll until the middle of `link` lies `above` px over the window's lower edge as it shows there,
 * mid-reveal or not, and return its box. The reveal follows a scroll a frame later and moves the
 * link with it, so this reads and scrolls again until the link keeps its place.
 */
async function placeAboveLowerEdge(page: Page, link: Locator, above: number) {
	const { height } = page.viewportSize()!;
	const off = async () => {
		const box = await boxOf(link, "the link");
		return box.y + box.height / 2 - (height - above);
	};
	await expect(async () => {
		const distance = await off();
		await page.evaluate(async (top) => {
			scrollBy({ top, behavior: "instant" });
			for (let frame = 0; frame < 2; frame += 1) await new Promise(requestAnimationFrame);
		}, distance);
		expect(Math.abs(await off()), "px from its place").toBeLessThan(1);
	}).toPass({ timeout: 5_000 });
	return boxOf(link, "the link");
}

// A press focuses the link before it is let go: a reveal that ended there would move the link from
// under the release, and no click would reach it (#555). The Contact panel is the Homepage's one
// tall piece with a link near its top: a press there lands while the card is still coming in.
for (const kind of ["mouse", "touch"] as const) {
	test.describe(`the Contact panel's telephone by ${kind} on a phone`, () => {
		test.use({ viewport: PHONE_VIEWPORT, hasTouch: kind === "touch" });

		test("while the card is still revealing near the window's lower edge, one press near the link's own lower edge reaches the link", async ({
			page,
		}) => {
			test.setTimeout(90_000);
			const office = {
				address: `${SYNTHETIC_FIXTURE_MARK} 99 หมู่ 1\nอำเภอสอง จังหวัดแพร่ 54120`,
				telephone: "054 591 234",
				opening_hours: "จันทร์–ศุกร์ 08:30–16:30 น.",
				coordinates: "18.4686, 100.1834",
			};
			await withOfficeContact(admin, office, {}, async () => {
				await page.emulateMedia({ reducedMotion: "no-preference" });
				const link = contactSection(page).getByRole("link", { name: office.telephone });
				const seen: Record<string, { revealing: boolean; reached: number }> = {};
				const expected: typeof seen = {};
				for (const above of [30, 40, 60, 80]) {
					for (const inside of [4, 10]) {
						await page.goto("/");
						// The click is counted and goes no further: a browser has nothing to call with.
						await link.evaluate((element) =>
							element.addEventListener("click", (event) => {
								event.preventDefault();
								const { dataset } = element as HTMLElement;
								dataset.reached = String(Number(dataset.reached ?? 0) + 1);
							}),
						);
						const box = await placeAboveLowerEdge(page, link, above);
						const revealing = (await shownOpacity(link)) < 1;
						const x = box.x + box.width / 2;
						const y = box.y + box.height - inside;
						if (kind === "touch") {
							await page.touchscreen.tap(x, y);
						} else {
							await page.mouse.move(x, y);
							await page.mouse.down();
							// As long as a person's press lasts, so what focus changes has been drawn.
							await page.waitForTimeout(90);
							await page.mouse.up();
						}
						await expect(link)
							.toHaveAttribute("data-reached", "1", { timeout: 2_500 })
							.catch(() => undefined);
						const place = `middle ${above} px above the window's edge, pressed ${inside} px inside`;
						seen[place] = {
							revealing,
							reached: Number((await link.getAttribute("data-reached")) ?? 0),
						};
						expected[place] = { revealing: true, reached: 1 };
					}
				}
				expect(seen, "each press on the link").toEqual(expected);
			});
		});
	});
}

test("the Leadership strip, a text card and the Contact panel each show whole while a link in them holds the keyboard's focus below the window, with motion allowed", async ({
	page,
}) => {
	await publish("personnel", await createSyntheticPerson(admin, "โฟกัส", { leadership_order: 1 }));
	await publish("health_content", await create("health_content", "focus-below"));
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.setViewportSize({ width: 1440, height: 200 });
	const parts = {
		"the Leadership strip": leadershipStrip(page),
		"a text card": healthSection(page).getByRole("article").first(),
		"the Contact panel": contactSection(page).getByTestId("contact-card"),
	};
	const seen: Record<string, unknown> = {};
	for (const [name, part] of Object.entries(parts)) {
		await page.goto("/");
		seen[name] = await readFocusBelowWindow(part);
	}
	expect(seen).toEqual(
		Object.fromEntries(Object.keys(parts).map((name) => [name, SHOWN_BY_FOCUS_ALONE])),
	);
});

test("News shows the five newest published News, newest first, each with its date and one link named by its title, a newspaper on surface-soft in the place of a missing or deleted picture, and never a sixth, a draft, an unpublished or a trashed one", async ({
	page,
}) => {
	const pictured = async () => ({
		data: {
			featured_image: {
				id: await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพข่าว`),
			},
		},
	});
	const deleted = await pictured();
	const sixth = await create("news", "sixth");
	const fifth = await create("news", "fifth");
	const fourth = await create("news", "fourth", deleted);
	const third = await create("news", "third", await pictured());
	const second = await create("news", "second", await pictured());
	const newest = await create("news", "newest");
	const draft = await create("news", "draft");
	const unpublished = await create("news", "unpublished");
	const trashed = await create("news", "trashed");
	await publish("news", sixth, fifth, fourth, third, second, newest, unpublished, trashed);
	expect((await unpublishEntry(admin, "news", unpublished.id)).ok, "unpublish").toBe(true);
	expect((await trashEntry(admin, "news", trashed.id)).ok, "trash").toBe(true);
	expect((await deleteMedia(admin, deleted.data.featured_image.id)).ok, "delete").toBe(true);
	const today = thaiDate(new Date().toISOString());

	await page.goto("/");
	const news = homepageSection(page, HOMEPAGE_HEADINGS.news);
	const cards = newsCards(page);
	const shown = [newest, second, third, fourth, fifth];
	await expect(cards.getByRole("heading", { level: 3 })).toHaveText(
		shown.map(({ title }) => title),
	);
	const soft = await tokenColor(page, "surface-soft");
	for (const [index, item] of shown.entries()) {
		const card = cards.nth(index);
		await expect(card.locator("time"), item.title).toHaveText(today);
		await expect(card.getByRole("link"), item.title).toHaveCount(1);
		await expect(card.getByRole("link", { name: item.title, exact: true })).toHaveAttribute(
			"href",
			`/news/${item.slug}`,
		);
		if (item === second || item === third) {
			await expectImageLoaded(card.locator("img"), `the picture of ${item.title}`);
		} else {
			await expect(card.locator("img"), item.title).toHaveCount(0);
		}
		await expectFocusRingWhole(card.getByRole("link"), `the News in place ${index + 1}`);
	}
	await expect(news.getByRole("link", { name: "ข่าวทั้งหมด" })).toHaveAttribute("href", "/news");
	for (const hidden of [sixth, draft, unpublished, trashed]) {
		await expect(page.getByRole("main"), hidden.title).not.toContainText(hidden.title);
	}
	const standIns = await Promise.all(
		shown.map(async (_, index) => ({
			icons: await cards.nth(index).locator("svg.lucide-newspaper").count(),
			ground: await pictureFrame(cards.nth(index)).evaluateAll((frames) =>
				frames.map((frame) => getComputedStyle(frame).backgroundColor),
			),
		})),
	);
	expect(
		[1, 2].map((index) => standIns[index].icons),
		"no stand-in beside a picture",
	).toEqual([0, 0]);
	const none = { icons: 1, ground: [soft] };
	expect(
		[0, 3, 4].map((index) => standIns[index]),
		"what stands in for a missing or deleted picture",
	).toEqual([none, none, none]);
});

test("the lead News shows a landscape, a square and a portrait picture whole in its frame on surface-soft; in a row a landscape and a square one fill the 96 px frame, around a focal point where staff set one, and a portrait one shows whole in its middle", async ({
	page,
}) => {
	test.setTimeout(60_000);
	const lead = newsCards(page).first();
	for (const [shape, size] of Object.entries(PICTURE_SHAPES)) {
		const item = await create("news", `shape-${shape}`, {
			data: { featured_image: await shapedPicture(shape, size) },
		});
		await publish("news", item);
		await page.goto("/");
		await expect(lead.getByRole("heading", { level: 3 })).toHaveText(item.title);
		for (const [width, height] of [
			[1440, 440],
			[1024, 369],
			[1023, 368],
			[768, 276],
			[639, 260],
			[320, 260],
		]) {
			await page.setViewportSize({ width, height: 900 });
			const where = `a ${shape} picture in the lead at ${width} px`;
			const picture = await expectPictureWhole(lead.locator("img"), where);
			const frame = await boxOf(pictureFrame(lead), where);
			expect(Math.round(frame.height), `${where}: the frame's height`).toBe(height);
			expect(picture.width, `${where}: 14 px from the frame's sides`).toBeLessThanOrEqual(
				frame.width - 28,
			);
			expect(picture.height, `${where}: and from its top and foot`).toBeLessThanOrEqual(
				frame.height - 28,
			);
		}
		await expect(pictureFrame(lead)).toHaveCSS(
			"background-color",
			await tokenColor(page, "surface-soft"),
		);
	}
	// Then in the rows, under a newer News.
	await publish("news", await create("news", "shape-none"));
	await page.goto("/");
	const row = (index: number) => newsCards(page).nth(index).locator("img");
	for (const width of [1440, 1024, 1023, 639, 320]) {
		await page.setViewportSize({ width, height: 900 });
		for (const [index, shape] of [
			[1, "portrait"],
			[2, "square"],
			[3, "landscape"],
		] as const) {
			const where = `a ${shape} picture in a row at ${width} px`;
			await expectImageLoaded(row(index), where);
			const { width: across, height } = await boxOf(row(index), where);
			expect([across, height], where).toEqual([96, 96]);
		}
	}
	await expectPictureWhole(row(1), "a portrait picture in a row");
	await expect(row(1), "a whole picture stands in the middle").toHaveCSS(
		"object-position",
		"50% 50%",
	);
	await expectCrop(row(2), "50% 50%", "a square picture without a focal point");
	await expectCrop(row(3), OFF_CENTRE_CROP, "a landscape picture with a focal point");
});

test("a picture whose size EmDash could not record keeps to its frame: whole in the lead News, and filling a News row, a small Activity card and the large tile", async ({
	page,
}) => {
	const { mediaId } = await uploadSyntheticMedia(admin, {
		filename: "homepage-unsized.jpg",
		file: {
			bytes: new Uint8Array(unsizedPhoto(await canvasJpeg(page, { width: 400, height: 600 }))),
			type: "image/jpeg",
		},
	});
	const featured_image = { id: mediaId };
	for (const label of ["unsized-row", "unsized-lead"]) {
		await publish("news", await create("news", label, { data: { featured_image } }));
	}
	for (const day of [1, 2]) {
		await publish(
			"activities",
			await create("activities", `unsized-${day}`, {
				data: { featured_image, activity_at: `2032-01-0${day}T03:00:00.000Z` },
			}),
		);
	}
	await page.goto("/");
	await expect(activityTiles(page), "five Activities, so the newest is the large tile").toHaveCount(
		5,
	);
	for (const width of [1440, 320]) {
		await page.setViewportSize({ width, height: 900 });
		for (const [name, item, inset] of [
			["the lead News", newsCards(page).first(), 14],
			["a News row", newsCards(page).nth(1), 0],
			["the large Activity tile", activityTiles(page).first(), 0],
			["a small Activity card", activityTiles(page).nth(1), 0],
		] as const) {
			const where = `${name} at ${width} px`;
			const picture = item.locator("img");
			await expectImageLoaded(picture, where);
			await expect(picture, `${where}: no size recorded`).not.toHaveAttribute("width");
			const frame = await boxOf(pictureFrame(item), where);
			const box = await boxOf(picture, where);
			expect([box.width, box.height].map(Math.round), where).toEqual(
				[frame.width - 2 * inset, frame.height - 2 * inset].map(Math.round),
			);
			await expect(picture, where).toHaveCSS("object-fit", inset > 0 ? "contain" : "cover");
		}
	}
});

test("from 1,024 px the lead News stands at the left of its four rows and below above them, every one of the five shows at every width, a row is a 96 px picture beside its date and title under a line, and a title of the published length is whole", async ({
	page,
}) => {
	for (const label of ["layout-5", "layout-4", "layout-3", "layout-2", "layout-1"]) {
		const item = await createSyntheticDraft(admin, "news", LONGEST_TITLE, label);
		await publish("news", item);
	}
	await page.goto("/");
	const cards = newsCards(page);
	const rows = homepageSection(page, HOMEPAGE_HEADINGS.news).getByRole("listitem");
	await expect(cards).toHaveCount(5);
	await expect(rows).toHaveCount(4);
	for (const width of [1440, 1024, 1023, 768, 640, 639, 375, 320]) {
		await page.setViewportSize({ width, height: 900 });
		const at = `at ${width} px`;
		const boxes = await Promise.all(
			[0, 1, 2, 3, 4].map((index) => boxOf(cards.nth(index), `the News in place ${index + 1}`)),
		);
		const [lead, ...others] = boxes;
		if (width >= 1024) {
			expect(others[0].x - (lead.x + lead.width), `48 px beside the lead ${at}`).toBeCloseTo(48, 0);
			expect(others[0].y, `the rows start with the lead ${at}`).toBeCloseTo(lead.y, 0);
		} else {
			expect(others[0].y - (lead.y + lead.height), `24 px under the lead ${at}`).toBeCloseTo(24, 0);
		}
		for (const [index, other] of others.entries()) {
			const card = cards.nth(index + 1);
			expect(other.x, `the rows share an edge ${at}`).toBeCloseTo(others[0].x, 0);
			const frame = await boxOf(pictureFrame(card), "a row's picture");
			const title = await boxOf(card.getByRole("heading", { level: 3 }), "a row's title");
			const date = await boxOf(card.locator("time"), "a row's date");
			expect([frame.width, frame.height], `row ${index + 1}'s picture ${at}`).toEqual([96, 96]);
			expect(title.x - (frame.x + frame.width), `row ${index + 1}'s words beside it ${at}`).toBe(
				16,
			);
			expect(date.y, `row ${index + 1}'s date over its title ${at}`).toBeLessThan(title.y);
		}
		for (const [index, heading] of (
			await cards.getByRole("heading", { level: 3 }).all()
		).entries()) {
			await expect(heading, `the title in place ${index + 1} ${at}`).toContainText(LONGEST_TITLE);
			expect(await holdsNoLines(heading), `the title in place ${index + 1} ${at}`).toBe(true);
		}
		await expectNoTextCutOff(page, `News ${at}`, 'section[aria-labelledby="home-news"]');
	}
	expect(
		await rows.evaluateAll((items) =>
			items.map((item) => {
				const { borderTopWidth, paddingTop, paddingBottom } = getComputedStyle(item);
				return [borderTopWidth, paddingTop, paddingBottom];
			}),
		),
		"a line over each row but the first, and 14 px on either side of it",
	).toEqual([
		["0px", "0px", "14px"],
		["1px", "14px", "14px"],
		["1px", "14px", "14px"],
		["1px", "14px", "14px"],
	]);
});

test("under the pointer and on the keyboard's focus a News' and an Activity's picture grows by 4 % and its title is underlined where the item stands, with reduced motion preferred the picture stays, and a press on it opens the item", async ({
	page,
}) => {
	// Four items in three states, with motion and without, take a test's 30 seconds.
	test.setTimeout(60_000);
	const pictured = async (data: Record<string, unknown> = {}) => ({
		data: {
			...data,
			featured_image: {
				id: await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพ`, LANDSCAPE),
			},
		},
	});
	const row = await create("news", "hover-row", await pictured());
	const lead = await create("news", "hover-lead", await pictured());
	await publish("news", row, lead);
	const small = await create(
		"activities",
		"hover-small",
		await pictured({ activity_at: "2032-02-01T03:00:00.000Z" }),
	);
	const large = await create(
		"activities",
		"hover-large",
		await pictured({ activity_at: "2032-02-02T03:00:00.000Z" }),
	);
	await publish("activities", small, large);
	const parts: Array<[string, Locator, string]> = [
		["the lead News", newsCards(page).first(), `/news/${lead.slug}`],
		["a News row", newsCards(page).nth(1), `/news/${row.slug}`],
		["the large Activity tile", activityTiles(page).first(), `/activities/${large.slug}`],
		["a small Activity card", activityTiles(page).nth(1), `/activities/${small.slug}`],
	];
	const focused: Record<string, unknown> = {};
	const wanted: typeof focused = {};
	for (const motion of ["reduce", "no-preference"] as const) {
		await page.emulateMedia({ reducedMotion: motion });
		await page.goto("/");
		for (const [name, item] of parts) {
			// Off the page's items before the scroll, which would bring this one under the pointer.
			await page.mouse.move(0, 0);
			await item.scrollIntoViewIfNeeded();
			await expect.poll(() => shownOpacity(item), { message: `${name} has come in` }).toBe(1);
			const picture = item.locator("img");
			await expectImageLoaded(picture, name);
			// Its place in its section: the key before the focus can scroll the page.
			const section = item.locator("xpath=ancestor::section[1]");
			const placeOf = async () => {
				const { x, y, width: across, height } = await boxOf(item, name);
				return { x, y: Math.round(y - (await boxOf(section, name)).y), across, height };
			};
			const place = await placeOf();
			const width = async () => (await boxOf(picture, name)).width;
			const rest = await width();
			const title = item.getByRole("heading", { level: 3 });
			const answer = async () => ({
				underlined: (await textStyle(title)).underline,
				grown: Math.round(((await width()) / rest) * 1000) / 1000,
				place: await placeOf(),
			});
			const still = { underlined: false, grown: 1, place };
			const answered = { underlined: true, grown: motion === "reduce" ? 1 : 1.04, place };
			expect(await answer(), `${name} at rest`).toEqual(still);
			await item.hover();
			await expect
				.poll(answer, { message: `${name} under the pointer, motion: ${motion}` })
				.toEqual(answered);
			await page.mouse.move(0, 0);
			await expect
				.poll(answer, { message: `${name} without the pointer, motion: ${motion}` })
				.toEqual(still);
			await page.keyboard.press("Tab");
			await item.getByRole("link").evaluate((link) => {
				(link as HTMLElement).focus({ preventScroll: true });
			});
			focused[`${name}, motion: ${motion}`] = await settled(answer, answered);
			wanted[`${name}, motion: ${motion}`] = answered;
		}
	}
	for (const [name, item, address] of parts) {
		await page.goto("/");
		await item.scrollIntoViewIfNeeded();
		const { x, y, width, height } = await boxOf(pictureFrame(item), name);
		await pressInside(page, item, { x: x + width / 2, y: y + height / 2 }, name);
		await expect(page, name).toHaveURL(address);
	}
	expect(focused, "each with the keyboard's focus").toEqual(wanted);
});

/** The Announcements' two groups in the page's order: the name and the list its link opens. */
const ANNOUNCEMENT_GROUPS = {
	others: ["รับสมัครงานและประกาศทั่วไป", "/announcements"],
	procurement: ["จัดซื้อจัดจ้าง", "/announcements?type=procurement"],
} as const;

/** What the Announcements show: each group's names, its links by name and address, and its rows. */
async function groupsShown(page: Page) {
	const shown = [];
	for (const group of await announcementGroups(page).all()) {
		const links = [];
		for (const link of await group.getByRole("link").all()) {
			links.push([
				(await link.ariaSnapshot()).match(/link "([^"]+)"/)?.[1],
				await link.getAttribute("href"),
			]);
		}
		shown.push({
			names: await group.getByRole("heading", { level: 3 }).allTextContents(),
			links,
			rows: await group.getByRole("article").getByRole("heading", { level: 4 }).allTextContents(),
		});
	}
	return shown.map(({ names, links, rows }) => ({
		names: names.map((name) => name.trim()),
		links,
		rows: rows.map((title) => title.trim()),
	}));
}

/** The same as spec #692 has it, for a group that shows `items`. */
const groupWith = (group: keyof typeof ANNOUNCEMENT_GROUPS, items: readonly DraftFixture[]) => {
	const [name, href] = ANNOUNCEMENT_GROUPS[group];
	return {
		names: [name],
		links: [
			[`ดูทั้งหมด ${name}`, href],
			...items.map(({ title, slug }) => [title, `/announcements/${slug}`]),
		],
		rows: items.map(({ title }) => title),
	};
};

test("the current Announcements stand in two groups, จัดซื้อจัดจ้าง with those whose first category is procurement and before it รับสมัครงานและประกาศทั่วไป with every other one, each with its three newest by announcement date and a link to its own list: newer procurement pushes no other off the page, and a fourth, a closed one and a draft never show", async ({
	page,
}) => {
	await borrowPublished("announcements");
	const at = (day: number) => `2032-01-${String(day).padStart(2, "0")}T03:00:00.000Z`;
	// EmDash gives an entry's categories by label (emdash 1.1.0 src/loader.ts; src/lib/terms.ts): one
	// marked as synthetic comes before "จัดซื้อจัดจ้าง", and "รับสมัครงาน" after it.
	const added = await createTerm("announcement_type", "รับฟังความคิดเห็น");
	const make = (label: string, day: number, categories: string[], dates = {}) =>
		create("announcements", label, {
			data: { announcement_at: at(day), ...dates },
			...(categories.length > 0 ? { taxonomies: { announcement_type: categories } } : {}),
		});
	const closed = await make("closed", 30, ["procurement"], { closes_at: CLOSED_AT });
	const draft = await make("draft", 29, ["procurement"]);
	const procurement = [
		await make("p1", 28, ["procurement"]),
		await make("p2", 27, ["recruitment", "procurement"]),
		await make("p3", 26, ["procurement"], { closes_at: CLOSES_LATER }),
		await make("p4", 25, ["procurement"]),
		await make("p5", 24, ["procurement"]),
	];
	const others = [
		await make("o1", 10, ["recruitment"]),
		await make("o2", 9, []),
		await make("o3", 8, ["procurement", added.slug]),
		await make("o4", 7, ["general"]),
	];
	// Published in an order the announcement date must overturn.
	await publish("announcements", procurement[1], others[2], others[0], others[3], others[1]);
	await publish("announcements", procurement[0], procurement[4], closed);
	await publish("announcements", procurement[2], procurement[3]);

	await page.goto("/");
	const text = await page.getByRole("main").innerText();
	const beyond = [closed, draft, procurement[3], others[3]].filter(({ title }) =>
		text.includes(title),
	);
	const shown = await groupsShown(page);
	// Each group's link opens its list: every type, or procurement alone, its chip the chosen one.
	const opened: unknown[] = [];
	for (const index of [0, 1]) {
		await page.goto("/");
		const link = announcementGroups(page).nth(index).getByRole("link").first();
		if ((await link.count()) === 1) await link.click();
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
		const listed = page.getByRole("main").getByRole("article").getByRole("heading", { level: 2 });
		const titles = await listed.allTextContents();
		opened.push({
			address: new URL(page.url()).pathname + new URL(page.url()).search,
			chosen: await page.locator('main [aria-current="true"]').allTextContents(),
			others: others.filter(({ title }) => titles.includes(title)).length,
			procurement: procurement.filter(({ title }) => titles.includes(title)).length,
		});
	}
	const { others: other, procurement: buying } = ANNOUNCEMENT_GROUPS;
	expect({ beyond, shown, opened }).toEqual({
		beyond: [],
		shown: [
			groupWith("others", others.slice(0, 3)),
			groupWith("procurement", procurement.slice(0, 3)),
		],
		opened: [
			{ address: other[1], chosen: ["ทั้งหมด"], others: 4, procurement: 5 },
			// The list's own rule: an Announcement of two categories is in the view of each (#702).
			{ address: buying[1], chosen: [buying[0]], others: 1, procurement: 5 },
		],
	});
});

test("whatever the counts, a group with no current Announcement is left out and the other takes the whole row, two stand side by side from 1,024 px and one under the other below, and with neither the section is left out; on white each panel has a 1 px edge, and on the page's colour none", async ({
	page,
}) => {
	test.setTimeout(120_000);
	await borrowAllContent();
	const made = { others: [] as DraftFixture[], procurement: [] as DraftFixture[] };
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await withHomepageMenus(admin, EMPTY_MENUS, async () => {
		await page.goto("/");
		const line = `1px solid ${await tokenColor(page, "border-default")}`;
		const grounds = {
			white: { section: await tokenColor(page, "surface-base"), edge: line },
			tint: { section: await tokenColor(page, "bg-page"), edge: "none" },
		};
		const read = async (state: string, on: keyof typeof grounds) => {
			await page.goto("/");
			const section = announcementsSection(page);
			const groups = announcementGroups(page);
			const places: Record<number, unknown> = {};
			const wanted: typeof places = {};
			const kept = (["others", "procurement"] as const).filter((group) => made[group].length > 0);
			for (const width of [1440, 1024, 1023, 375]) {
				await page.setViewportSize({ width, height: 900 });
				const room = await section.evaluateAll((sections) =>
					sections.map((part) => {
						const { paddingLeft, paddingRight } = getComputedStyle(part.firstElementChild!);
						return (
							part.firstElementChild!.clientWidth -
							Number.parseFloat(paddingLeft) -
							Number.parseFloat(paddingRight)
						);
					}),
				);
				const boxes = await groups.evaluateAll((panels) =>
					panels.map((panel) => panel.getBoundingClientRect().width),
				);
				places[width] = {
					perRow: await itemsPerRow(groups),
					// Each takes the row, or half of it but for the space between the two.
					share: boxes.map((box) => Math.round((100 * box) / (room[0] ?? 0) / 10) * 10),
				};
				const beside = kept.length === 2 && width >= 1024;
				wanted[width] = {
					perRow: beside ? [2] : kept.map(() => 1),
					share: kept.map(() => (beside ? 50 : 100)),
				};
			}
			await page.setViewportSize(DESKTOP_VIEWPORT);
			seen[state] = {
				groups: await groupsShown(page),
				places,
				section: await section.evaluateAll((parts) =>
					parts.map((part) => getComputedStyle(part).backgroundColor),
				),
				edges: await groups.evaluateAll((panels) =>
					panels.map((panel) => {
						const { borderTopWidth, borderTopStyle, borderTopColor } = getComputedStyle(panel);
						return borderTopWidth === "0px"
							? "none"
							: `${borderTopWidth} ${borderTopStyle} ${borderTopColor}`;
					}),
				),
			};
			expected[state] = {
				groups: kept.map((group) => groupWith(group, made[group].slice(0, 3))),
				places: wanted,
				section: kept.length > 0 ? [grounds[on].section] : [],
				edges: kept.map(() => grounds[on].edge),
			};
		};
		/** Publish one more in `group`, newer than those before it. */
		const add = async (group: keyof typeof made) => {
			const count = made.others.length + made.procurement.length;
			const next = await create("announcements", `${group}-${made[group].length + 1}`, {
				data: { announcement_at: `2032-02-${String(count + 1).padStart(2, "0")}T03:00:00.000Z` },
				...(group === "procurement" ? OF_PROCUREMENT : {}),
			});
			await publish("announcements", next);
			made[group].unshift(next);
		};
		const clear = async (group: keyof typeof made) => {
			for (const { id } of made[group].splice(0)) await unpublishEntry(admin, "announcements", id);
		};
		await read("none", "white");
		await add("procurement");
		await read("one of procurement", "white");
		await add("others");
		await read("one and one", "white");
		await clear("procurement");
		await read("one of the others", "white");
		// News before the section puts it on the page's colour.
		await publish("news", await create("news", "announcement-counts"));
		await add("others");
		await read("two of the others", "tint");
		await add("procurement");
		await read("two and one", "tint");
		await add("others");
		await add("procurement");
		await add("procurement");
		await read("three and three", "tint");
		await add("others");
		await add("procurement");
		await read("four and four", "tint");
		await clear("others");
		await read("four of procurement", "tint");
	});
	expect(seen).toEqual(expected);
});

test("a group of Announcements is a white panel, radius 24 with the soft shadow, that opens with its name at 20 px and its link at the name's right or under it, over date-tile rows with a line above each; both panels are as tall as the longer; a row says เปิดอยู่ with ปิดรับ, or ยังไม่เปิด with เปิดรับ and ปิดรับ, or nothing without dates, and never its category", async ({
	page,
}) => {
	await borrowPublished("announcements");
	const at = (day: number) => `2032-03-${String(day).padStart(2, "0")}T03:00:00.000Z`;
	const past = "2026-01-05T03:00:00.000Z";
	const long = `ประกาศ ${"ซึ่งมีชื่อเรื่องยาวเกินกว่าสองบรรทัดของแถวประกาศในทุกความกว้างของหน้าจอ ".repeat(3).trim()}`;
	const make = (title: string, day: number, category: string, dates = {}) =>
		createSyntheticDraft(admin, "announcements", title, "group-row", {
			data: { announcement_at: at(day), ...dates },
			taxonomies: { announcement_type: [category] },
		});
	const [closing, coming] = [
		`ปิดรับ ${thaiDate(CLOSES_LATER)}`,
		`เปิดรับ ${thaiDate(OPENS_LATER)}`,
	];
	const rows: [item: DraftFixture, day: number, state: string | undefined][] = [
		[await make(long, 9, "recruitment", { closes_at: CLOSES_LATER }), 9, `เปิดอยู่ ${closing}`],
		[
			await make("ประกาศ", 8, "general", { opens_at: OPENS_LATER, closes_at: CLOSES_LATER }),
			8,
			`ยังไม่เปิด ${coming} ${closing}`,
		],
		[await make("ประกาศ", 7, "recruitment"), 7, undefined],
		[await make("ประกาศ", 6, "procurement", { opens_at: past }), 6, "เปิดอยู่"],
	];
	await publish("announcements", ...rows.map(([item]) => item));

	await page.goto("/");
	const groups = announcementGroups(page);
	const rowOf = ({ title }: DraftFixture) =>
		announcementsSection(page).getByRole("article").filter({ hasText: title });
	const line = `1px ${await tokenColor(page, "border-default")}`;
	const dark = await tokenColor(page, "brand-dark");
	const words = (text: string) => text.replace(/\s+/g, " ").trim();
	const seen: Record<string, unknown> = {
		panels: await groups.evaluateAll((panels) =>
			panels.map((panel) => {
				const style = getComputedStyle(panel);
				return [style.backgroundColor, style.borderTopLeftRadius, style.boxShadow, style.overflow];
			}),
		),
		lines: await groups.getByRole("listitem").evaluateAll((items) =>
			items.map((item) => {
				const { borderTopWidth, borderTopColor, borderBottomWidth } = getComputedStyle(item);
				return `${borderTopWidth} ${borderTopColor}, under: ${borderBottomWidth}`;
			}),
		),
		// Every word of a row outside its tile and its title.
		words: await Promise.all(
			rows.map(async ([item]) =>
				(await rowOf(item).locator("p:not(:has(> time)), h4 ~ *").allTextContents())
					.map(words)
					.filter((text, index, all) => all.indexOf(text) === index),
			),
		),
		tiles: await Promise.all(
			rows.map(([item]) => rowTileLook(announcementDateTileOf(rowOf(item)))),
		),
		arrows: await groups
			.locator("svg")
			.evaluateAll((icons) =>
				icons.map((icon) => [
					icon.classList.contains("lucide-arrow-right"),
					icon.getBoundingClientRect().width,
					icon.closest("article") === null && icon.getAttribute("aria-hidden") === "true",
				]),
			),
	};
	const expected: typeof seen = {
		panels: Array(2).fill([
			await tokenColor(page, "surface-base"),
			"24px",
			await tokenShadow(page, "soft"),
			"clip",
		]),
		lines: rows.map(() => `${line}, under: 0px`),
		words: rows.map(([, , state]) => (state ? [state] : [])),
		tiles: await Promise.all(rows.map(([, day]) => dateTile(page, thaiDate(at(day))))),
		arrows: Array(2).fill([true, 16, true]),
	};
	for (const [width, gap] of [
		[1440, 24],
		[1100, 24],
		[1099, 16],
		[1024, 16],
		[1023, 16],
		[768, 16],
		[767, 12],
		[640, 12],
		[639, 12],
		[375, 12],
		[320, 12],
	] as const) {
		await page.setViewportSize({ width, height: 900 });
		const [beside, wide] = [width >= 1024, width >= 768];
		const panels = await groups.evaluateAll((parts) =>
			parts.map((part) => {
				const { left, right, top, bottom } = part.getBoundingClientRect();
				return { left, right, top, bottom };
			}),
		);
		const [first, second] = panels;
		seen[`at ${width} px`] = {
			gap: second && Math.round(beside ? second.left - first.right : second.top - first.bottom),
			together:
				second &&
				(beside
					? first.top === second.top &&
						Math.abs(first.bottom - second.bottom) < 1 &&
						Math.abs(first.right - first.left - (second.right - second.left)) < 1
					: first.left === second.left && first.right === second.right),
			heads: await groups.evaluateAll((parts) =>
				parts.map((part) => {
					const title = part.querySelector("h3")!;
					const head = title.parentElement!;
					const { paddingTop, paddingRight, paddingBottom, paddingLeft } = getComputedStyle(head);
					const [name, link] = [title, head.querySelector("a")!].map((element) =>
						element.getBoundingClientRect(),
					);
					const right = part.getBoundingClientRect().right - Number.parseFloat(paddingRight);
					const centred = Math.abs(name.top + name.height / 2 - link.top - link.height / 2) <= 1;
					return {
						inside: [paddingTop, paddingRight, paddingBottom, paddingLeft],
						link:
							link.top >= name.bottom && Math.abs(link.left - name.left) <= 1
								? "under"
								: centred && Math.abs(link.right - right) <= 1 && link.left - name.right >= 16
									? "at the right"
									: "elsewhere",
					};
				}),
			),
			names: await Promise.all(
				(await groups.getByRole("heading", { level: 3 }).all()).map((name) => textStyle(name)),
			),
			rows: await Promise.all(
				rows.map(async ([item]) =>
					(await rowOf(item).count()) === 1 ? dateTileRowLies(rowOf(item), undefined) : "no row",
				),
			),
			covers: await Promise.all(
				rows.map(async ([item]) => (await rowOf(item).count()) === 1 && linkCoversRow(rowOf(item))),
			),
			small: await smallTargets(announcementsSection(page)),
		};
		const inside = wide ? ["18px", "24px", "12px", "24px"] : ["14px", "16px", "10px", "16px"];
		expected[`at ${width} px`] = {
			gap,
			together: true,
			heads: [
				{ inside, link: width >= 639 ? "at the right" : "under" },
				{ inside, link: "at the right" },
			],
			names: Array(2).fill({ size: 20, weight: "500", colour: dark, underline: false }),
			rows: rows.map(([, , state]) =>
				dateTileRowLiesAsSpecified(width, { type: false, state: state !== undefined }),
			),
			covers: rows.map(() => true),
			small: [],
		};
		if (width === 320) await expectNoHorizontalScroll(page, "/ with a long Announcement title");
	}
	expect(seen).toEqual(expected);
});

test("under the pointer and on the keyboard's focus an Announcement's row takes the page's tint and its title is underlined, and it keeps its place with motion allowed; the focus ring of the first row, the last and each group's link lies whole inside the panel", async ({
	page,
}) => {
	const of = async (label: string, day: number, fields: DraftFields = {}) => {
		const item = await create("announcements", label, {
			data: { announcement_at: `2032-04-0${day}T03:00:00.000Z` },
			...fields,
		});
		await publish("announcements", item);
		return item;
	};
	const [last, , first] = [
		await of("answers-1", 1),
		await of("answers-2", 2),
		await of("answers-3", 3),
	];
	const bought = await of("answers-procurement", 4, OF_PROCUREMENT);
	const rows = Object.entries({ "the first row": first, "the last row": last, bought }).map(
		([name, { title }]) => ({ name, row: announcementRows(page).filter({ hasText: title }) }),
	);
	const { seen, expected } = await dateTileRowAnswers(page, () => page.goto("/"), rows);
	for (const group of await announcementGroups(page).all()) {
		await expectFocusRingWhole(group.getByRole("link").first(), "a group's link");
	}
	expect(seen).toEqual(expected);
});

test("Health Information shows the latest 4 published Health Content as text cards without a picture: from 768 px two to a row, each with its first Health Topic and its date on one line, its title and its summary, and below 768 px one to a row with the topic and the title alone", async ({
	page,
}) => {
	const firstTopic = await createTerm("topic", "ก วัคซีนและการสร้างเสริมภูมิคุ้มกันโรค");
	const secondTopic = await createTerm("topic", "ข เบาหวาน");
	const oldest = await create("health_content", "oldest", {
		taxonomies: { topic: [secondTopic.slug] },
	});
	const fourth = await create("health_content", "fourth", {
		taxonomies: { topic: [secondTopic.slug] },
	});
	const third = await create("health_content", "third", {
		taxonomies: { topic: [firstTopic.slug] },
	});
	const untopical = await create("health_content", "no-topic");
	const summary = `${SYNTHETIC_FIXTURE_MARK} สรุปความรู้ ${crypto.randomUUID().slice(0, 6)}`;
	const newest = await create("health_content", "newest", {
		data: {
			summary,
			featured_image: {
				id: await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพความรู้สุขภาพ`),
			},
		},
		taxonomies: { topic: [secondTopic.slug, firstTopic.slug] },
	});
	const draft = await create("health_content", "draft", {
		taxonomies: { topic: [firstTopic.slug] },
	});
	await publish("health_content", oldest, fourth, third, untopical, newest);
	const today = thaiDate(new Date().toISOString());

	await page.goto("/");
	const health = healthSection(page);
	const cards = health.getByRole("article");
	await expect(cards.getByRole("heading", { level: 3 })).toHaveText([
		newest.title,
		untopical.title,
		third.title,
		fourth.title,
	]);
	const card = (fixture: DraftFixture) => cards.filter({ hasText: fixture.title });
	for (const fixture of [newest, untopical, third, fourth]) {
		await expect(card(fixture).getByRole("link")).toHaveAccessibleName(fixture.title);
		await expect(card(fixture).getByRole("link")).toHaveAttribute(
			"href",
			`/health/content/${fixture.slug}`,
		);
	}
	await expect(card(third).getByText(firstTopic.label)).toBeVisible();
	await expect(card(newest)).not.toContainText(secondTopic.label);
	for (const topic of [firstTopic, secondTopic]) {
		await expect(card(untopical)).not.toContainText(topic.label);
	}
	await expect(health.getByRole("link", { name: "ความรู้สุขภาพทั้งหมด" })).toHaveAttribute(
		"href",
		"/health/content",
	);
	for (const hidden of [oldest, draft]) {
		await expect(page.getByRole("main"), hidden.title).not.toContainText(hidden.title);
	}

	const seen: Record<string, unknown> = {
		"a picture, an icon or a drawing": await cards.locator("img, svg").count(),
	};
	const expected: typeof seen = { "a picture, an icon or a drawing": 0 };
	// White on the page's colour, or the page's colour on white: the ground its section has not.
	const groundOf = (part: Locator) =>
		part.evaluate((element) => getComputedStyle(element).backgroundColor);
	expect(
		[await groundOf(cards.first().getByTestId("text-card-surface")), await groundOf(health)].sort(),
		"the card's ground and its section's",
	).toEqual([await tokenColor(page, "surface-base"), await tokenColor(page, "bg-page")].sort());
	for (const width of [1440, 1100, 1099, 1024, 1023, 768, 767, 640, 375, 320]) {
		await page.setViewportSize({ width, height: 900 });
		const wide = width >= 768;
		/** What a card shows, from its top down. */
		const lines = (fixture: DraftFixture) =>
			card(fixture).evaluate((element) =>
				[...element.querySelectorAll("p, h3")]
					.filter((line) => line.checkVisibility())
					.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
					.map((line) => (line as HTMLElement).innerText.replace(/\s+/g, " ").trim()),
			);
		const [first, beside, under] = [
			await boxOf(cards.nth(0), "the first card"),
			await boxOf(cards.nth(1), "the second card"),
			await boxOf(cards.nth(wide ? 2 : 1), "the card under the first"),
		];
		const gap = width >= 1100 ? 24 : wide ? 16 : 12;
		seen[width] = {
			rows: await itemsPerRow(cards),
			gaps: [
				wide ? Math.round(beside.x - first.x - first.width) : gap,
				Math.round(under.y - first.y - first.height),
			],
			newest: await lines(newest),
			"no topic": await lines(untopical),
		};
		expected[width] = {
			rows: wide ? [2, 2] : [1, 1, 1, 1],
			gaps: [gap, gap],
			newest: wide
				? [`${firstTopic.label} · ${today}`, newest.title, summary]
				: [firstTopic.label, newest.title],
			"no topic": wide ? [today, untopical.title] : [untopical.title],
		};
	}
	await expectNoHorizontalScroll(page, "/ with a long Health Topic at 320 px");
	expect(seen, "the cards at each width").toEqual(expected);
	// The synthetic mark makes every topic here long, so the line is read where it has the room.
	await page.setViewportSize({ width: 1440, height: 900 });
	const topicAndDate = card(fourth).getByRole("paragraph").first();
	await expect(topicAndDate).toContainText(today);
	expect((await shownLines(topicAndDate)).lines, "the lines of the topic and the date").toBe(1);
});

test("one, two or three published Health Content show as many text cards at one width, the free place at the right left empty, and with none the section is left out, as the chips are while no Health Content has a Health Topic", async ({
	page,
}) => {
	for (const { id } of await listPublishedEntries(admin, "health_content")) {
		await borrowed.borrow(admin, "health_content", id);
	}
	const items = [
		await create("health_content", "few-1"),
		await create("health_content", "few-2"),
		await create("health_content", "few-3"),
	];
	await page.goto("/");
	await expect(healthSection(page), "with no Health Content").toHaveCount(0);
	const seen: Record<string, unknown> = {};
	const cards = healthSection(page).getByRole("article");
	const chips = healthSection(page).getByRole("list", { name: "ประเด็นสุขภาพ" });
	try {
		for (const [index, item] of items.entries()) {
			await publish("health_content", item);
			await page.goto("/");
			await expect(cards.first().getByRole("heading")).toHaveText(item.title);
			await expect(chips, "no Health Content has a topic, so no row of chips").toHaveCount(0);
			const widths = await cards.evaluateAll((all) =>
				all.map((card) => Math.round(card.getBoundingClientRect().width)),
			);
			const across = await healthSection(page)
				.locator("ul:has(article)")
				.evaluate((list) => list.getBoundingClientRect().width);
			seen[index + 1] = {
				rows: await itemsPerRow(cards),
				"each under half the row": widths.every((width) => width < across / 2),
				"one width": new Set(widths).size,
			};
		}
	} finally {
		for (const item of items) await unpublishEntry(admin, "health_content", item.id);
	}
	const place = { "each under half the row": true, "one width": 1 };
	expect(seen, "the cards at 1440 px, by how many there are").toEqual({
		1: { rows: [1], ...place },
		2: { rows: [2], ...place },
		3: { rows: [2, 1], ...place },
	});
});

test("a text card's date stays whole on one line with the dot before it, under the longest Health Topic", async ({
	page,
}) => {
	const topic = await createTerm("topic", LONGEST_TOPIC);
	const item = await create("health_content", "long-topic", {
		taxonomies: { topic: [topic.slug] },
	});
	await publish("health_content", item);
	await page.goto("/");
	const card = healthSection(page).getByRole("article").filter({ hasText: item.title });
	// Every 16 px, so that at some widths the topic ends where the date alone would not fit.
	const widths = Array.from({ length: 43 }, (_, step) => 768 + 16 * step);
	const seen: Record<number, unknown> = {};
	for (const width of widths) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = await card.evaluate((element) => {
			const date = element.querySelector("time");
			if (!date) return "no date";
			const range = document.createRange();
			range.selectNodeContents(date.parentElement!);
			return {
				"after a dot": date.parentElement!.textContent.replace(/\s+/g, " ").trim().startsWith("· "),
				lines: new Set([...range.getClientRects()].map(({ bottom }) => Math.round(bottom))).size,
			};
		});
	}
	const whole = { "after a dot": true, lines: 1 };
	expect(seen, "the dot and the date").toEqual(
		Object.fromEntries(widths.map((width) => [width, whole])),
	);
});

test("a chip shows for each Health Topic the Health Content list offers, in the list's order, and each opens the list narrowed to its topic, which shows only that topic's items", async ({
	page,
}) => {
	const dengue = await createTerm("topic", "ก ไข้เลือดออก");
	const diabetes = await createTerm("topic", "ข เบาหวาน");
	const newsOnly = await createTerm("topic", "ค ฝุ่นควัน");
	const aboutDengue = await create("health_content", "chip-dengue", {
		taxonomies: { topic: [dengue.slug] },
	});
	const aboutDiabetes = await create("health_content", "chip-diabetes", {
		taxonomies: { topic: [diabetes.slug] },
	});
	await publish("health_content", aboutDengue, aboutDiabetes);
	// A Health Topic that only a News carries is not among the Health Content list's.
	await publish(
		"news",
		await create("news", "chip-news-only", { taxonomies: { topic: [newsOnly.slug] } }),
	);

	await page.goto("/");
	const chips = healthSection(page).getByRole("list", { name: "ประเด็นสุขภาพ" }).getByRole("link");
	const labelsOf = async (links: Locator) =>
		(await links.allTextContents()).map((label) => label.trim());
	const onHomepage = await labelsOf(chips);
	expect(onHomepage, "a chip for each of the two topics").toEqual(
		expect.arrayContaining([dengue.label, diabetes.label]),
	);
	expect(onHomepage, "and not for the News' topic").not.toContain(newsOnly.label);
	const listChips = page.getByRole("main").getByRole("navigation", { name: "ประเด็นสุขภาพ" });
	const chosen: string[][] = [];
	for (const [topic, shown, other] of [
		[dengue, aboutDengue, aboutDiabetes],
		[diabetes, aboutDiabetes, aboutDengue],
	] as const) {
		await page.goto("/");
		const chip = chips.filter({ hasText: topic.label });
		await expect(chip).toHaveAttribute("href", `/health/content?topic=${topic.slug}`);
		await chip.click();
		await expect(page).toHaveURL(`/health/content?topic=${topic.slug}`);
		expect(
			ownTitles(await listedTitles(page), [shown, other]),
			`the list narrowed to ${topic.label}`,
		).toEqual([shown.title]);
		chosen.push(await labelsOf(listChips.locator('[aria-current="true"]')));
	}
	// A pill on surface-soft whose edge turns green under the pointer.
	await page.goto("/");
	const pill = chips.first();
	const look = () =>
		pill.evaluate((element) => {
			const { backgroundColor, borderTopColor, borderTopLeftRadius, height } =
				getComputedStyle(element);
			return {
				ground: backgroundColor,
				edge: borderTopColor,
				round: parseFloat(borderTopLeftRadius) >= parseFloat(height) / 2,
			};
		});
	const ground = await tokenColor(page, "surface-soft");
	const atRest = { ground, edge: await tokenColor(page, "border-default"), round: true };
	const pointedAt = { ...atRest, edge: await tokenColor(page, "brand-primary") };
	const looks = { "at rest": await look(), "under the pointer": {} as unknown };
	await pill.hover();
	looks["under the pointer"] = await settled(look, pointedAt);
	await page.mouse.move(0, 0);
	// A chip is 44 px high or more at every width, and the row wraps inside the page.
	const short: Record<number, number[]> = {};
	for (const width of [1440, 768, 375, 320]) {
		await page.setViewportSize({ width, height: 900 });
		const heights = await chips.evaluateAll((links) =>
			links.map((link) => link.getBoundingClientRect().height),
		);
		short[width] = heights.filter((height) => height < 44);
	}
	await expectNoHorizontalScroll(page, "/ with the Health Topic chips at 320 px");
	expect({ ...looks, "under 44 px high": short }, "a chip").toEqual({
		"at rest": atRest,
		"under the pointer": pointedAt,
		"under 44 px high": { 1440: [], 768: [], 375: [], 320: [] },
	});
	// The list's chips open with ทุกประเด็น, which the Homepage has not.
	await page.goto("/health/content");
	expect(
		{ offered: await labelsOf(listChips.getByRole("link")), chosen },
		"the list's chips, and the one chosen after each of the two was pressed",
	).toEqual({
		offered: ["ทุกประเด็น", ...onHomepage],
		chosen: [[dengue.label], [diabetes.label]],
	});
});

test("under the pointer and on the keyboard's focus a text card rises 4 px with the lifted shadow, a green edge and its title underlined, its whole focus ring with it, and stays in its place with reduced motion preferred", async ({
	page,
}) => {
	const item = await create("health_content", "hover");
	await publish("health_content", item);
	await page.goto("/");
	const card = healthSection(page).getByRole("article").first();
	const title = card.getByRole("heading", { level: 3 });
	await expect(title).toHaveText(item.title);
	const surface = card.getByTestId("text-card-surface");
	await expectLiftsAlike(
		page,
		{ card, surface, link: card.getByRole("link"), title },
		"the text card",
	);
});

test("a risen text card opens its Health Content from the strip it left", async ({ page }) => {
	const item = await create("health_content", "strip");
	await publish("health_content", item);
	await page.goto("/");
	const card = healthSection(page).getByRole("article").first();
	await expect(card.getByRole("heading", { level: 3 })).toHaveText(item.title);
	await expectRisesUnderPointer(page, card, card.getByTestId("text-card-surface"), 4);
	await expect(page).toHaveURL(`/health/content/${item.slug}`);
});

/** The hero's site search as its submit state shows (spec #239 "Motion and loading"). */
function submitParts(page: Page) {
	const found = page.getByRole("main").getByRole("search");
	const button = found.getByRole("button", { name: "ค้นหา", exact: true });
	return {
		field: found.getByRole("searchbox"),
		button,
		spinner: button.getByTestId("submit-spinner"),
		word: button.getByText("ค้นหา", { exact: true }),
	};
}

/** The request the hero's search sends. */
const searchResult = (url: URL) => url.pathname === "/search";

test("after submit, the button of the hero's site search shows a spinner in place of its word and a second press sends nothing more, and it shows its word again when the page is shown from history, after ten seconds, and back from the result", async ({
	page,
}) => {
	// The page's timers run on a clock the test can move.
	await page.clock.install();
	await page.goto("/");
	const { field, button, spinner, word } = submitParts(page);
	/**
	 * The word keeps its place and its button's name, and is out of sight while the spinner shows.
	 */
	const expectState = async (state: "at rest" | "submitting", when: string) => {
		await expect(spinner, `the spinner ${when}`).toBeVisible({ visible: state === "submitting" });
		await expect(word, `the word ${when}`).toHaveCSS("opacity", state === "submitting" ? "0" : "1");
	};
	await expectState("at rest", "as the page opens");
	const atRest = await boxOf(button, "the button at rest");

	// The result answers 204 No Content, so the browser keeps the page in sight after submit.
	const sent: string[] = [];
	await page.route(searchResult, async (route) => {
		sent.push(route.request().url());
		await route.fulfill({ status: 204 });
	});
	await field.fill("วัคซีน");
	await button.click();
	await expectState("submitting", "after submit");
	expect(await boxOf(button, "the button after submit"), "the button keeps its size").toEqual(
		atRest,
	);
	await button.click({ force: true });
	await field.press("Enter");
	await expectState("submitting", "after a second press");
	// A second request would have reached the route by now.
	await page.waitForTimeout(500);
	expect(sent, "one request for the result").toHaveLength(1);
	// The spinner stands still when reduced motion is preferred, and turns otherwise.
	await expect(spinner).toHaveCSS("animation-name", "none");
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect(spinner).toBeVisible();
	await expect(spinner).not.toHaveCSS("animation-name", "none");
	await page.emulateMedia({ reducedMotion: "reduce" });
	// A page the browser kept and shows again from history gets `pageshow`. Playwright's Chromium
	// keeps no page that way, so the event is sent here.
	await page.evaluate(() =>
		window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
	);
	await expectState("at rest", "from history");

	// A result that never opens here leaves the form shut for ten seconds, no longer: counted
	// from this submit, six seconds after the first one, whose own ten seconds no longer count.
	await page.clock.fastForward(6_000);
	await button.click();
	await expectState("submitting", "after another submit");
	expect(sent, "a second request once the state has cleared").toHaveLength(2);
	await page.clock.fastForward(5_000);
	await expectState("submitting", "five seconds after the second submit");
	await page.clock.fastForward(6_000);
	await expectState("at rest", "eleven seconds after the second submit");

	// The real way there and back: the result opens, and the browser's back button returns.
	await page.unroute(searchResult);
	await button.click();
	await expect(page).toHaveURL(searchResult);
	await page.goBack();
	await expect(page).toHaveURL("/");
	await expectState("at rest", "back from the result");
});

test.describe("without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("the hero's site search opens its result as a plain form, its button showing its word", async ({
		page,
	}) => {
		await page.goto("/");
		const { field, button, spinner, word } = submitParts(page);
		await expect(word).toHaveCSS("opacity", "1");
		await expect(spinner).toBeHidden();
		await field.fill("วัคซีน");
		await button.click();
		await expect(page).toHaveURL(searchResult);
	});

	test("the page shows every section, the Featured card, the hero's drawings, both groups of Announcements, the text cards under their chips and both halves of the Contact panel", async ({
		page,
	}) => {
		await withEverySection("plain-page", async ({ featured, order }) => {
			await page.goto("/");
			await expect(sectionHeadings(page)).toHaveText(order);
			for (const heading of order) await expect(homepageSection(page, heading)).toBeVisible();
			await expect(homepageSection(page, featured.title).getByRole("link")).toBeVisible();
			await expect(heroWords(page).search).toBeVisible();
			const groups = announcementGroups(page);
			await expect(groups).toHaveCount(2);
			for (const part of await groups.getByRole("heading").or(groups.getByRole("link")).all()) {
				await expect(part).toBeVisible();
			}
			await expect(groups.getByRole("article").getByRole("link")).not.toHaveCount(0);
			const health = healthSection(page);
			await expect(health.getByRole("list", { name: "ประเด็นสุขภาพ" })).toBeVisible();
			for (const card of await health.getByRole("article").all()) await expect(card).toBeVisible();
			const { halves } = contactPanel(page);
			await expect(halves.first().getByRole("link", { name: /^โทรศัพท์ / })).toBeVisible();
			await expect(halves.last().getByRole("term")).toHaveText([
				"ที่ตั้ง",
				"อีเมล",
				"ช่องทางทางการ",
			]);
			for (const name of HERO_DRAWINGS.card) {
				await expect(heroOf(page).getByTestId(`drawing-${name}`)).toBeVisible();
			}
			for (const heading of [HOMEPAGE_HEADINGS.services, HOMEPAGE_HEADINGS.quickAccess]) {
				await expect(
					homepageSection(page, heading)
						.getByTestId(/^drawing-/)
						.first(),
					`a drawing under ${heading}`,
				).toBeVisible();
			}
		});
	});
});

test("the Activities show the latest five by Activity date at every width, each with its date and one link named by its title: the newest as one large tile, its words over the lower part of its picture, at the right of the others two by two from 1,024 px and across the row above them below; the others as small cards, their words under a 4:3 picture and beside a 96 px one under 640 px", async ({
	page,
}) => {
	const heldAt = (day: number) => `2032-03-${String(day).padStart(2, "0")}T03:00:00.000Z`;
	const activitySummary = `${SYNTHETIC_FIXTURE_MARK} สรุปกิจกรรมที่หน้าแรกไม่แสดง`;
	const { landscape, square, portrait } = PICTURE_SHAPES;
	const pictures: Record<number, unknown> = {
		6: { id: await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพ`, LANDSCAPE) },
		5: await shapedPicture("portrait", portrait),
		4: await shapedPicture("square", square),
		2: await shapedPicture("landscape", landscape),
	};
	const held: DraftFixture[] = [];
	for (const day of [6, 5, 4, 3, 2, 1]) {
		held.push(
			await create("activities", `day-${day}`, {
				data: {
					activity_at: heldAt(day),
					...(day === 6 && { summary: activitySummary }),
					...(pictures[day] !== undefined && { featured_image: pictures[day] }),
				},
			}),
		);
	}
	const shown = held.slice(0, 5);
	const sixth = held[5];
	// Published last, without an Activity date: placed by its publication, today, behind 2032.
	const undated = await create("activities", "undated");
	const draft = await create("activities", "draft", { data: { activity_at: heldAt(7) } });
	await publish("activities", ...held.toReversed(), undated);

	await page.goto("/");
	const activities = activitiesSection(page);
	const tiles = activityTiles(page);
	await expect(tiles.getByRole("heading", { level: 3 })).toHaveText(
		shown.map(({ title }) => title),
	);
	for (const [index, activity] of shown.entries()) {
		const tile = tiles.nth(index);
		await expect(tile.locator("time")).toHaveText(thaiDate(heldAt(6 - index)));
		await expect(tile.getByRole("link")).toHaveCount(1);
		await expect(tile.getByRole("link")).toHaveAccessibleName(activity.title);
		await expect(tile.getByRole("link")).toHaveAttribute("href", `/activities/${activity.slug}`);
		await expectFocusRingWhole(tile.getByRole("link"), `the Activity in place ${index + 1}`);
	}
	await expect(activities, "the Homepage leaves the summary out").not.toContainText(
		activitySummary,
	);
	await expect(activities.getByRole("link", { name: "กิจกรรมทั้งหมด" })).toHaveAttribute(
		"href",
		"/activities",
	);
	for (const hidden of [sixth, undated, draft]) {
		await expect(page.getByRole("main"), hidden.title).not.toContainText(hidden.title);
	}

	// A portrait picture shows whole on surface-soft, a square and a landscape one fill the frame,
	// and a camera stands in for a missing one (#696 comment 8120680399, item 2).
	const picture = (index: number) => tiles.nth(index).locator("img");
	await expectImageLoaded(picture(0), "the large tile's picture");
	await expectCrop(picture(0), "50% 50%", "the large tile's picture");
	await expectPictureWhole(picture(1), "a small card's portrait picture");
	await expect(picture(1)).toHaveCSS("object-position", "50% 50%");
	await expectCrop(picture(2), "50% 50%", "a small card's square picture");
	await expect(picture(3)).toHaveCount(0);
	await expect(tiles.nth(3).locator("svg.lucide-camera")).toBeVisible();
	await expectCrop(picture(4), OFF_CENTRE_CROP, "a small card's picture with a focal point");
	const soft = await tokenColor(page, "surface-soft");
	for (const index of [1, 3]) {
		await expect(pictureFrame(tiles.nth(index))).toHaveCSS("background-color", soft);
	}

	const list = activities.getByRole("list");
	const large = tiles.first();
	for (const width of [1440, 1024, 1023, 640, 639, 375, 320]) {
		await page.setViewportSize({ width, height: 900 });
		const at = `at ${width} px`;
		const listBox = await boxOf(list, "the list");
		const tile = await boxOf(large, "the large tile");
		const words = await boxOf(large.getByRole("heading"), "the large tile's title");
		const date = await boxOf(large.locator("time"), "the large tile's date");
		expect(date.y, `the large tile's words lie in its lower half ${at}`).toBeGreaterThan(
			tile.y + tile.height / 2,
		);
		expect(words.y + words.height, `and over its picture ${at}`).toBeLessThan(tile.y + tile.height);
		expect(tile.height, `the large tile ${at}`).toBeGreaterThanOrEqual(260);
		if (width >= 1024) {
			expect(await itemsPerRow(tiles), `the items in rows ${at}`).toEqual([3, 2]);
			expect(tile.x + tile.width, `the large tile at the right ${at}`).toBeCloseTo(
				listBox.x + listBox.width,
				0,
			);
			expect(tile.height, `the large tile as high as the list ${at}`).toBeCloseTo(
				listBox.height,
				0,
			);
		} else {
			expect(await itemsPerRow(tiles), `the items in rows ${at}`).toEqual(
				width >= 640 ? [1, 2, 2] : [1, 1, 1, 1, 1],
			);
			expect(tile.width, `the large tile across the row ${at}`).toBeCloseTo(listBox.width, 0);
		}
		for (const index of [1, 2, 3, 4]) {
			const card = tiles.nth(index);
			const where = `the small card in place ${index + 1} ${at}`;
			const frame = await boxOf(pictureFrame(card), where);
			const title = await boxOf(card.getByRole("heading"), where);
			await expect(card.locator("time"), where).toBeVisible();
			if (width >= 640) {
				expect(frame.width / frame.height, `${where}: its picture`).toBeCloseTo(4 / 3, 2);
				expect(title.y, `${where}: its words under it`).toBeGreaterThan(frame.y + frame.height);
			} else {
				expect([frame.width, frame.height], `${where}: its picture`).toEqual([96, 96]);
				expect(title.x - (frame.x + frame.width), `${where}: its words beside it`).toBe(16);
			}
		}
		for (const index of [0, 1, 2, 4]) {
			await expectImageLoaded(picture(index), `the picture in place ${index + 1} ${at}`);
		}
	}
	await expectNoHorizontalScroll(page, "/ with five Activities at 320 px");
});

test("the large Activity tile shows a portrait picture whole on surface-soft without growing past the cards beside it, and has a brand-dark ground with a camera where its picture is missing", async ({
	page,
}) => {
	const tiles = activityTiles(page);
	const large = tiles.first();
	const list = activitiesSection(page).getByRole("list");
	const add = async (day: number, data: Record<string, unknown> = {}) => {
		const item = await create("activities", `large-${day}`, {
			data: { activity_at: `2032-04-0${day}T03:00:00.000Z`, ...data },
		});
		await publish("activities", item);
		await page.goto("/");
		await expect(large.getByRole("heading")).toHaveText(item.title);
	};
	await add(1, { featured_image: await shapedPicture("portrait", PICTURE_SHAPES.portrait) });
	for (const width of [1440, 1024, 1023, 320]) {
		await page.setViewportSize({ width, height: 900 });
		await expectPictureWhole(large.locator("img"), `the large tile's portrait at ${width} px`);
		if (width >= 1024) {
			// The tile is as high as the two rows of cards, which their own words end.
			const { y, height } = await boxOf(list, "the list");
			const feet = await tiles.evaluateAll((cards) =>
				cards.slice(1).map((card) => card.getBoundingClientRect().bottom),
			);
			expect(Math.max(...feet), `the last card's foot at ${width} px`).toBeCloseTo(y + height, 0);
		} else {
			expect((await boxOf(large, "the large tile")).height, `at ${width} px`).toBeLessThan(400);
		}
	}
	await expect(pictureFrame(large)).toHaveCSS(
		"background-color",
		await tokenColor(page, "surface-soft"),
	);
	await page.setViewportSize(DESKTOP_VIEWPORT);
	await add(2);
	await expect(large.locator("img")).toHaveCount(0);
	await expect(large.locator("svg.lucide-camera")).toBeVisible();
	await expect(pictureFrame(large)).toHaveCSS(
		"background-color",
		await tokenColor(page, "brand-dark"),
	);
});

test("with fewer than five Activities all are small cards of one size with no large tile, four places to a row from 1,024 px, two from 640 px and rows below, the free places empty at the right; and with none the section is left out", async ({
	page,
}) => {
	// Four counts, each at six widths and the last at ten, after returning the runtime's content to
	// draft: 24 of a test's 30 seconds with four widths (near-timeout-reporter, #247 retro).
	test.setTimeout(60_000);
	await borrowAllContent();
	await page.goto("/");
	await expect(activitiesSection(page)).toHaveCount(0);

	const tiles = activityTiles(page);
	const list = activitiesSection(page).getByRole("list");
	const published: DraftFixture[] = [];
	for (const count of [1, 2, 3, 4]) {
		const next = await create("activities", `fewer-than-five-${count}`, {
			data: { activity_at: `2033-05-0${count}T03:00:00.000Z` },
		});
		await publish("activities", next);
		published.unshift(next);
		await page.goto("/");
		await expect(tiles.getByRole("heading", { level: 3 }), `${count} Activities`).toHaveText(
			published.map(({ title }) => title),
		);
		const layouts: Record<number, unknown> = {};
		// Four places also on both sides of the widths where the gap alone changes.
		const gapWidths = count === 4 ? [1100, 1099, 768, 767] : [];
		for (const width of [1440, ...gapWidths, 1024, 1023, 640, 639, 375]) {
			await page.setViewportSize({ width, height: 900 });
			const { x, width: across } = await boxOf(list, "the list");
			const columns = width >= 1024 ? 4 : width >= 640 ? 2 : 1;
			const gap = width >= 1100 ? 24 : width >= 768 ? 16 : 12;
			const place = (across - gap * (columns - 1)) / columns;
			const boxes = await tiles.evaluateAll((cards) =>
				cards.map((card) => {
					const { left, width } = card.getBoundingClientRect();
					return { left, width };
				}),
			);
			layouts[width] = {
				rows: await itemsPerRow(tiles),
				inPlace: boxes.every(
					(box, index) =>
						Math.abs(box.width - place) < 1 &&
						Math.abs(box.left - x - (index % columns) * (place + gap)) < 1,
				),
				dates: await tiles.locator("time").locator("visible=true").count(),
			};
			// No card's words lie over its picture.
			for (const card of await tiles.all()) {
				const frame = await boxOf(pictureFrame(card), "a card's picture");
				const title = await boxOf(card.getByRole("heading"), "a card's title");
				expect(
					title.y > frame.y + frame.height || title.x > frame.x + frame.width,
					`${count} Activities at ${width} px: the words lie clear of the picture`,
				).toBe(true);
			}
		}
		const rowsOf = (columns: number) =>
			Array.from({ length: Math.ceil(count / columns) }, (_, row) =>
				Math.min(columns, count - row * columns),
			);
		const seen = (columns: number) => ({ rows: rowsOf(columns), inPlace: true, dates: count });
		expect(layouts, `${count} Activities`).toEqual({
			1440: seen(4),
			...(count === 4 && { 1100: seen(4), 1099: seen(4), 768: seen(2), 767: seen(2) }),
			1024: seen(4),
			1023: seen(2),
			640: seen(2),
			639: seen(1),
			375: seen(1),
		});
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
});

/** The Contact panel, and its halves in order: one or two. */
function contactPanel(page: Page) {
	const panel = contactSection(page).getByTestId("contact-card");
	return { panel, halves: panel.locator(":scope > div") };
}

test("the Contact Summary is one panel: on light green the heading ติดต่อสำนักงาน, Office Contact's telephone as a link of 34 to 52 px, its opening hours and the buttons to the feedback page and to /contact; on white a row for the address with its map link, one for the email and one for the official channels after a single globe, a line between two rows; the halves side by side from 1,024 px and one over the other below", async ({
	page,
}) => {
	const marker = crypto.randomUUID().slice(0, 8);
	const values = {
		address: `${SYNTHETIC_FIXTURE_MARK} 99 หมู่ 1 ${marker}\nอำเภอสอง จังหวัดแพร่ 54120`,
		telephone: "054 591 234",
		email: `contact-${marker}@example.invalid`,
		opening_hours: `จันทร์–ศุกร์ 08:30–16:30 น. ${marker}`,
		coordinates: "18.4686, 100.1834",
		line_url: "https://lin.ee/example",
	};
	const social = { facebook: "example.songhealth", youtube: "@example-songhealth" };
	await withOfficeContact(admin, values, social, async () => {
		await page.goto("/");
		const contact = contactSection(page);
		const { panel, halves } = contactPanel(page);
		await expect(contact.getByRole("heading")).toHaveText([HOMEPAGE_HEADINGS.contact]);
		await expect(halves, "the panel's halves").toHaveCount(2);
		const [call, details] = [halves.first(), halves.last()];

		// The first half, from its top down.
		const telephone = call.getByRole("link", { name: `โทรศัพท์ ${values.telephone}`, exact: true });
		await expect(telephone).toHaveAttribute("href", "tel:054591234");
		await expectVisuallyHidden(telephone.getByText("โทรศัพท์"), "the number's name");
		await expect(telephone).toHaveCSS("color", await tokenColor(page, "brand-dark"));
		await expect(telephone).toHaveCSS("font-family", /^"?Anuphan/);
		const hours = call.getByRole("paragraph").filter({ hasText: values.opening_hours });
		await expectVisuallyHidden(hours.getByText("เวลาทำการ"), "the hours' name");
		const feedback = call.getByRole("link", { name: FEEDBACK_LINK, exact: true });
		await expect(feedback).toHaveAttribute("href", "/contact/feedback");
		const more = call.getByRole("link", { name: CONTACT_PAGE_LINK, exact: true });
		await expect(more).toHaveAttribute("href", "/contact");
		for (const button of [feedback, more]) {
			await expect(button.locator("svg")).toHaveCount(1);
			await expect(button.locator("svg.lucide-arrow-right")).toHaveAttribute("width", "20");
		}

		// The second half: a row each for the place, the email and the channels.
		await expect(details.getByRole("term")).toHaveText(["ที่ตั้ง", "อีเมล", "ช่องทางทางการ"]);
		for (const term of await details.getByRole("term").all()) {
			await expectVisuallyHidden(term, "a row's name");
		}
		const location = detailOf(page, "ที่ตั้ง");
		await expect(location).toContainText(values.address.split("\n")[0]);
		await expect(location).toContainText("อำเภอสอง จังหวัดแพร่ 54120");
		const map = location.getByRole("link", { name: "เปิดแผนที่ (เปิดในแท็บใหม่)", exact: true });
		await expect(map).toHaveAttribute(
			"href",
			"https://www.google.com/maps/search/?api=1&query=18.4686%2C100.1834",
		);
		await expect(map).toHaveAttribute("rel", "noopener");
		const email = detailOf(page, "อีเมล").getByRole("link", { name: values.email, exact: true });
		await expect(email).toHaveAttribute("href", `mailto:${values.email}`);
		const channels = detailOf(page, "ช่องทางทางการ").getByRole("link");
		await expect(channels).toHaveCount(3);
		for (const [index, [name, href]] of [
			["Facebook", "https://www.facebook.com/example.songhealth"],
			["LINE", values.line_url],
			["YouTube", "https://www.youtube.com/@example-songhealth"],
		].entries()) {
			const channel = channels.nth(index);
			await expect(channel).toHaveAccessibleName(`${name} ${LEAVES_THE_SITE}`);
			await expect(channel).toHaveAttribute("href", href);
			await expect(channel).toHaveAttribute("rel", "noopener");
			await expect(channel.locator("svg"), `${name} has no mark of its own`).toHaveCount(1);
			await expect(channel.locator("svg.lucide-arrow-up-right")).toBeVisible();
		}
		const icons = { globe: 1, "map-pin": 1, mail: 1 };
		for (const [icon, count] of Object.entries(icons)) {
			await expect(details.locator(`svg.lucide-${icon}`), icon).toHaveCount(count);
		}
		await expect(page.locator("iframe, embed, object"), "no map is embedded").toHaveCount(0);
		await expect(contact, "the office summary is not repeated").not.toContainText(OFFICE_SUMMARY);

		const grounds = await panel.evaluate((element) => {
			const [first, second] = [...element.children].map((half) => getComputedStyle(half));
			return {
				panel: getComputedStyle(element).backgroundColor,
				first: first.backgroundImage,
				second: second.backgroundImage,
				lines: [...element.querySelectorAll("dl > div")].map(
					(row) => getComputedStyle(row).borderTopWidth,
				),
			};
		});
		expect(grounds, "the halves' grounds and the lines between the rows").toEqual({
			panel: await tokenColor(page, "surface-base"),
			first: `linear-gradient(135deg, ${await tokenColor(page, "surface-soft")} 0%, ${await tokenColor(page, "plain-visual-to")} 100%)`,
			second: "none",
			lines: ["0px", "1px", "1px"],
		});

		const tenths = (size: number) => Math.round(size * 10) / 10;
		const targets = [telephone, feedback, more, map, email, ...(await channels.all())];
		const seen: Record<number, unknown> = {};
		const expected: typeof seen = {};
		for (const width of [1440, 1024, 1023, 768, 375, 320]) {
			await page.setViewportSize({ width, height: 900 });
			const first = await boxOf(call, "the first half");
			const second = await boxOf(details, "the second half");
			const tops: number[] = [];
			for (const part of [contact.getByRole("heading"), telephone, hours, feedback]) {
				tops.push((await boxOf(part, "a part of the first half")).y);
			}
			const heights: number[] = [];
			for (const target of targets) heights.push((await boxOf(target, "a link")).height);
			seen[width] = {
				beside: second.x >= first.x + first.width - 1 && Math.abs(second.y - first.y) < 1,
				under: second.y >= first.y + first.height - 1,
				inOrder: tops.every((top, index) => index === 0 || top > tops[index - 1]),
				small: heights.filter((height) => height < 44),
				size: tenths(
					parseFloat(await telephone.evaluate((link) => getComputedStyle(link).fontSize)),
				),
			};
			const wide = width >= 1024;
			// 4.6 % of the window's width, from 34 to 52 px.
			const size = tenths(Math.min(52, Math.max(34, width * 0.046)));
			expected[width] = { beside: wide, under: !wide, inOrder: true, small: [], size };
		}
		await expectNoHorizontalScroll(page, "/ with the Contact panel at 320 px");
		expect(seen, "the panel at each width").toEqual(expected);
		await page.setViewportSize(DESKTOP_VIEWPORT);
		const line = await channels.evaluateAll((links) =>
			links.map((link) => Math.round(link.getBoundingClientRect().top)),
		);
		expect(new Set(line).size, "the channels stand side by side").toBe(1);
		await more.click();
		await expect(page).toHaveURL("/contact");
	});
});

test("the telephone number and the address each stand once on the Homepage, with the menu's panel and the footer read too", async ({
	page,
}) => {
	const address = `${SYNTHETIC_FIXTURE_MARK} 99 หมู่ 1 ${crypto.randomUUID().slice(0, 8)}`;
	await withOfficeContact(admin, { address, telephone: "054 591 234" }, {}, async () => {
		await page.goto("/");
		const times = await page.evaluate(
			(texts) => texts.map((text) => document.body.textContent.split(text).length - 1),
			["054 591 234", address],
		);
		expect(times, "the number and the address in the whole page").toEqual([1, 1]);
	});
});

test("each part of the Contact panel shows only when Office Contact or the site's settings hold it, a number or an email no link can use is plain text, and with no address, email or channel the first half has the panel to itself", async ({
	page,
}) => {
	const address = `${SYNTHETIC_FIXTURE_MARK} 99 หมู่ 1`;
	const buttons = [FEEDBACK_LINK, CONTACT_PAGE_LINK];
	const map = "เปิดแผนที่ (เปิดในแท็บใหม่)";
	const facebook = { facebook: "example.songhealth" };
	const states: Array<{
		state: string;
		values: Parameters<typeof withOfficeContact>[1];
		social?: Record<string, string>;
		halves: number;
		terms: string[];
		links: string[];
		words: string[];
	}> = [
		{ state: "nothing", values: {}, halves: 1, terms: [], links: buttons, words: [] },
		{
			state: "the telephone alone",
			values: { telephone: "054 591 234" },
			halves: 1,
			terms: [],
			links: ["โทรศัพท์ 054 591 234", ...buttons],
			words: [],
		},
		{
			state: "a telephone text no link can dial, and half a coordinate",
			values: { telephone: "054 591 234 ต่อ 12", coordinates: "18.4686" },
			halves: 1,
			terms: [],
			links: buttons,
			words: ["054 591 234 ต่อ 12"],
		},
		{
			state: "the hours alone",
			values: { opening_hours: "จันทร์–ศุกร์ 08:30–16:30 น." },
			halves: 1,
			terms: [],
			links: buttons,
			words: ["จันทร์–ศุกร์ 08:30–16:30 น."],
		},
		{
			state: "the address alone",
			values: { address },
			halves: 2,
			terms: ["ที่ตั้ง"],
			links: buttons,
			words: [address],
		},
		{
			state: "the coordinates alone",
			values: { coordinates: "18.4686, 100.1834" },
			halves: 2,
			terms: ["ที่ตั้ง"],
			links: [...buttons, map],
			words: [],
		},
		{
			state: "the email alone",
			values: { email: "contact@example.invalid" },
			halves: 2,
			terms: ["อีเมล"],
			links: [...buttons, "contact@example.invalid"],
			words: [],
		},
		{
			state: "an email no link can use",
			values: { email: "contact@example.invalid, office@example.invalid" },
			halves: 2,
			terms: ["อีเมล"],
			links: buttons,
			words: ["contact@example.invalid, office@example.invalid"],
		},
		{
			state: "one channel alone",
			values: {},
			social: facebook,
			halves: 2,
			terms: ["ช่องทางทางการ"],
			links: [...buttons, `Facebook ${LEAVES_THE_SITE}`],
			words: [],
		},
	];
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const { state, values, social = {}, halves, terms, links, words } of states) {
		await withOfficeContact(admin, values, social, async () => {
			await page.setViewportSize(DESKTOP_VIEWPORT);
			await page.goto("/");
			const contact = contactSection(page);
			const { panel, halves: shown } = contactPanel(page);
			const text = await contact.innerText();
			const across = {
				panel: (await boxOf(panel, "the panel")).width,
				first: (await shown.count()) ? (await boxOf(shown.first(), "its first half")).width : 0,
			};
			seen[state] = {
				halves: await shown.count(),
				alone: across.first > across.panel - 3,
				terms: await contact.getByRole("term").allTextContents(),
				links: (await contact.getByRole("link").allTextContents()).map((link) =>
					link.replace(/\s+/g, " ").replace(/\s*\(/g, " (").trim(),
				),
				words: words.filter((word) => text.includes(word)),
			};
			expected[state] = { halves, alone: halves === 1, terms, links, words };
			await page.setViewportSize(MOBILE_VIEWPORT);
			await expectNoHorizontalScroll(page, `/ at 320 px with ${state}`);
		});
	}
	expect(seen, "the panel, by what is set").toEqual(expected);
});

test("with one shortcut Quick Access shows it as a tile on the ground its section does not stand on, before the Contact Summary, and with an empty menu the section is left out", async ({
	page,
}) => {
	await publish("activities", await create("activities", "before-quick-access"));
	const shortcut = { label: "เอกสารเผยแพร่", url: "/documents" };
	await withHomepageMenus(admin, { quickAccess: [shortcut] }, async () => {
		await page.goto("/");
		const quickAccess = homepageSection(page, HOMEPAGE_HEADINGS.quickAccess);
		const link = quickAccess.getByRole("link");
		await expect(link).toHaveCount(1);
		await expect(link).toHaveAccessibleName(shortcut.label);
		await expect(link).toHaveAttribute("href", shortcut.url);
		// Its label is no heading (#339 comment 6941979791).
		await expect(link.getByRole("heading"), "the shortcut's label").toHaveCount(0);
		expect(
			(await sectionHeadings(page).allTextContents()).map((text) => text.trim()).slice(-3),
			"the last three sections",
		).toEqual([
			HOMEPAGE_HEADINGS.activities,
			HOMEPAGE_HEADINGS.quickAccess,
			HOMEPAGE_HEADINGS.contact,
		]);
		// White on the page's colour, and the page's colour on white, so the tile shows on either.
		const grounds = [await tokenColor(page, "surface-base"), await tokenColor(page, "bg-page")];
		const groundOf = (part: Locator) =>
			part.evaluate((element) => getComputedStyle(element).backgroundColor);
		const [tile, section] = [await groundOf(link), await groundOf(quickAccess)];
		expect([tile, section].sort(), "the tile's ground and its section's").toEqual(grounds.sort());
		await expect(link).toHaveCSS("border-top-width", "1px");
		await expect(link).toHaveCSS("box-shadow", "none");
		await expectFocusRingWhole(link, "the shortcut");
	});
	await withHomepageMenus(admin, { quickAccess: [] }, async () => {
		await page.goto("/");
		await expect(homepageSection(page, HOMEPAGE_HEADINGS.quickAccess)).toHaveCount(0);
		await expect(sectionHeadings(page).last()).toHaveText(HOMEPAGE_HEADINGS.contact);
	});
});

/**
 * Run `body` on a runtime whose Homepage shows every section: published entries of each kind,
 * labelled with `label`, so every section shows whichever tests ran before, and three of each
 * card, so a row of two shows as two and not as more. The Featured News is published first, so
 * News leads with another one. The Homepage menus and Office Contact are put back
 * afterwards. `body` gets the Featured item and the headings of the page's sections in order.
 */
async function withEverySection(
	label: string,
	body: (shown: { featured: DraftFixture; order: string[] }) => Promise<void>,
): Promise<void> {
	const { featured, services } = await test.step("Prepare native fixtures", async () => {
		const featured = await create("news", `${label}-featured`, {
			data: {
				summary: `${SYNTHETIC_FIXTURE_MARK} สรุปเรื่องเด่น`,
				featured_image: {
					id: await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพเรื่องเด่น`),
				},
			},
		});
		// A second News has a picture too, whose box in its row shimmers as the page opens; the lead,
		// published after it, has none.
		const pictured = await create("news", `${label}-row`, {
			data: {
				featured_image: {
					id: await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพข่าว`),
				},
			},
		});
		await publish("news", featured, pictured, await create("news", label));
		await publish(
			"announcements",
			await create("announcements", label),
			await create("announcements", `${label}-procurement`, OF_PROCUREMENT),
		);
		await publish("health_services", await createSyntheticHealthService(admin, label));
		await publish(
			"personnel",
			await createSyntheticPerson(admin, "ทุกส่วน", { leadership_order: 1 }),
		);
		const services: DraftFixture[] = [];
		const topic = await createTerm("topic", "ก ทุกส่วน");
		for (const name of [label, `${label}-second`, `${label}-third`]) {
			await publish(
				"health_content",
				await create("health_content", name, {
					data: { summary: `${SYNTHETIC_FIXTURE_MARK} สรุปความรู้` },
					taxonomies: { topic: [topic.slug] },
				}),
			);
			await publish("activities", await create("activities", name));
			const service = await createSyntheticService(admin, name, {
				data: { summary: `${SYNTHETIC_FIXTURE_MARK} สรุปบริการ` },
			});
			await publishEntryAt(admin, "services", service.id);
			services.push(service);
		}
		return { featured, services };
	});
	const menus = {
		featured: [pickedMenuItem("news", featured)],
		services: services.map((service) => pickedMenuItem("services", service)),
		quickAccess: [
			{ label: "เอกสารเผยแพร่", url: "/documents" },
			{ label: "ข้อมูลสุขภาพ", url: "/health" },
			{ label: "ข่าวสุขภาพ", url: "/news/health" },
		],
	};
	const order = [
		featured.title,
		HOMEPAGE_HEADINGS.leadership,
		HOMEPAGE_HEADINGS.services,
		HOMEPAGE_HEADINGS.news,
		HOMEPAGE_HEADINGS.announcements,
		HOMEPAGE_HEADINGS.health,
		HOMEPAGE_HEADINGS.activities,
		HOMEPAGE_HEADINGS.quickAccess,
		HOMEPAGE_HEADINGS.contact,
	];
	await test.step("Apply and restore Homepage menus and Office Contact", async () => {
		await withHomepageMenus(admin, menus, async () => {
			await withOfficeContact(
				admin,
				{
					address: `${SYNTHETIC_FIXTURE_MARK} 99 หมู่ 1\nอำเภอสอง จังหวัดแพร่ 54120`,
					telephone: "054 591 234",
					email: "contact@example.invalid",
					opening_hours: "จันทร์–ศุกร์ 08:30–16:30 น.",
					coordinates: "18.4686, 100.1834",
				},
				{ facebook: "example.songhealth" },
				() => body({ featured, order }),
			);
		});
	});
}

test("with every section showing, the sections follow the Homepage's order on a desktop and a phone, the Contact Summary last, none of them the Health Service Discovery section or on the deep field, a phone shows Quick Access one to a row, and the page is accessible and reflows at 320 px", async ({
	page,
}) => {
	await withEverySection("every-section", async ({ order }) => {
		await test.step("Render Homepage", async () => {
			await page.goto("/");
			await expect(page.getByRole("heading", { level: 1 })).toHaveText(siteTitle);
			await expect(sectionHeadings(page)).toHaveText(order);
			const main = page.getByRole("main");
			// The directory stands at /health-services: no form of it, and no link to it, is left.
			await expect(main.getByRole("form")).toHaveCount(0);
			await expect(main.locator('a[href^="/health-services"]')).toHaveCount(0);
			await expect(page.getByTestId("deep-field")).toHaveCount(0);
		});
		// Keep the shared viewport order while naming axe and focus time separately.
		for (const [width, viewport] of Object.entries(VIEWPORTS)) {
			await page.setViewportSize(viewport);
			await test.step(`Axe at ${width}`, () =>
				expectNoAxeViolations(page, `/ with every section at ${width}`));
			await test.step(`Keyboard focus at ${width}`, () =>
				expectVisibleFocusOnEveryStop(page, `/ with every section at ${width}`));
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);

		// A phone keeps every section in order, with Quick Access one to a row (`04`
		// §15; #695).
		await test.step("Phone layout at 375 px", async () => {
			await page.setViewportSize(PHONE_VIEWPORT);
			await expect(sectionHeadings(page)).toHaveText(order);
			const [firstRow] = await itemsPerRow(
				homepageSection(page, HOMEPAGE_HEADINGS.quickAccess).getByRole("listitem"),
			);
			expect(firstRow, "the Quick Access tiles side by side at 375 px").toBe(1);
		});
		await test.step("Reflow at 320 px", async () => {
			await page.setViewportSize(MOBILE_VIEWPORT);
			await expectNoHorizontalScroll(page, "/ with every section");
		});
	});
});

/**
 * Each section's link to its list, in its heading: its words and its address. The Announcements
 * have none: each of their groups has its own.
 */
const HEADING_LINKS: Record<string, [name: string, href: string] | undefined> = {
	[HOMEPAGE_HEADINGS.leadership]: ["ผู้บริหารทั้งหมด", "/about/leadership"],
	[HOMEPAGE_HEADINGS.services]: ["บริการทั้งหมด", "/services"],
	[HOMEPAGE_HEADINGS.news]: ["ข่าวทั้งหมด", "/news"],
	[HOMEPAGE_HEADINGS.health]: ["ความรู้สุขภาพทั้งหมด", "/health/content"],
	[HOMEPAGE_HEADINGS.activities]: ["กิจกรรมทั้งหมด", "/activities"],
};

test("each section opens with its H2, with no icon tile, label or typed slash, and with a link to its list at the heading's right that ends in arrow-right, 44 px high at every width, but for the Announcements, whose groups have their own", async ({
	page,
}) => {
	await withEverySection("headings", async ({ order }) => {
		await page.goto("/");
		await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
		await expect(sectionHeadings(page)).toHaveText(order);
		const headings = order.slice(1);
		const seen: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};
		for (const heading of headings) {
			const section = homepageSection(page, heading);
			const wanted = HEADING_LINKS[heading];
			// The heading's own link: the one that is no card's, tile's, row's or group's, nor the lead
			// News'.
			const link = section.locator(
				"a:not(li a, article a, [data-testid='contact-card'] a, [data-testid='announcement-group'] a)",
			);
			const shown = (await link.count()) === 1;
			const places: Record<number, unknown> = {};
			for (const width of [1440, 640, 375, 320]) {
				await page.setViewportSize({ width, height: 900 });
				if (!shown) continue;
				const title = await boxOf(section.getByRole("heading", { level: 2 }), heading);
				const box = await boxOf(link, `${heading}'s link at ${width} px`);
				places[width] = {
					high: box.height >= 44,
					// At the right on the heading's line, or under it where both do not fit one line.
					clear: box.x >= title.x + title.width || box.y >= title.y + title.height,
					inside: box.x + box.width <= width,
				};
				if (width === 1440 && heading !== HOMEPAGE_HEADINGS.leadership) {
					places[width] = { ...(places[width] as object), right: box.x > width / 2 };
				}
			}
			seen[heading] = {
				link: shown
					? {
							name: (await link.ariaSnapshot()).match(/link "([^"]+)"/)?.[1],
							href: await link.getAttribute("href"),
							arrow: await link
								.locator("svg.lucide-arrow-right")
								.evaluateAll((icons) => icons.map((icon) => icon.getBoundingClientRect().width)),
							places,
						}
					: "none",
				...(await section.evaluate((root) => {
					const title = root.querySelector("h2")!;
					const all = [...root.querySelectorAll("*")];
					return {
						// What the section shows before its heading: an icon tile and a label did.
						before: all
							.filter((part) => !part.contains(title))
							.filter(
								(part) => part.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING,
							)
							.map((part) => part.localName),
						slashes: all.flatMap((part) =>
							["::before", "::after"]
								.map((side) => getComputedStyle(part, side).content)
								.filter((content) => content.includes("/")),
						),
						typed: title.parentElement!.textContent.includes("/"),
					};
				})),
			};
			const place = { high: true, clear: true, inside: true };
			expected[heading] = {
				link: wanted
					? {
							name: wanted[0],
							href: wanted[1],
							arrow: [16],
							places: {
								1440: heading === HOMEPAGE_HEADINGS.leadership ? place : { ...place, right: true },
								640: place,
								375: place,
								320: place,
							},
						}
					: "none",
				before: [],
				slashes: [],
				typed: false,
			};
		}
		expect(seen, "each section's heading").toEqual(expected);
	});
});

test("under forced colours each card, row, tile and button of the page keeps an edge, and the hero draws no light behind its words", async ({
	page,
}) => {
	await withEverySection("forced-colours", async ({ featured }) => {
		await page.emulateMedia({ forcedColors: "active" });
		await page.goto("/");
		const { form, button } = searchPill(page);
		const contact = contactSection(page);
		const parts: Record<string, Locator> = {
			"the Featured card": homepageSection(page, featured.title)
				.getByTestId("hero-card-surface")
				.first(),
			"the search": form,
			"the search's button": button,
			"a Service card": page.getByTestId("service-surface").first(),
			"the lead News": newsCards(page).first(),
			"a News row": newsCards(page).nth(1),
			"a group of Announcements": announcementGroups(page).first(),
			"an Announcement's date tile": announcementDateTileOf(announcementRows(page).first()),
			"a Health Topic chip": healthSection(page)
				.getByRole("list")
				.first()
				.getByRole("link")
				.first(),
			"a Health Content card": healthSection(page).getByTestId("text-card-surface").first(),
			"the large Activity tile": activityTiles(page).first().locator(":scope > div"),
			"a small Activity card": activityTiles(page).nth(1),
			"a shortcut": homepageSection(page, HOMEPAGE_HEADINGS.quickAccess).getByRole("link").first(),
			"the Contact panel": contact.getByTestId("contact-card"),
			"the Contact panel's feedback button": contact.getByRole("link", {
				name: FEEDBACK_LINK,
				exact: true,
			}),
			"the Contact panel's button to /contact": contact.getByRole("link", {
				name: CONTACT_PAGE_LINK,
				exact: true,
			}),
		};
		const seen: Record<string, unknown> = {};
		for (const [name, part] of Object.entries(parts)) seen[name] = await keepsEdge(part);
		seen["the hero's lights"] = await heroOf(page).evaluate((hero) =>
			[hero, ...hero.querySelectorAll("*")]
				.map((part) => getComputedStyle(part).backgroundImage)
				.filter((image) => image.includes("gradient")),
		);
		expect(seen).toEqual({
			...Object.fromEntries(Object.keys(parts).map((name) => [name, true])),
			"the hero's lights": [],
		});
	});
});

/**
 * Fail when a text of `parts` is cut off or past the window at a width from 320 to 1440 px, or a
 * drawing reaches one of the hero's words. `view` shows the Homepage in the state `state` names.
 */
async function expectPartsWhole(view: Page, state: string, parts: readonly string[]) {
	const covered: Record<string, string[]> = {};
	for (const width of HERO_WIDTHS) {
		await view.setViewportSize({ width, height: 900 });
		const where = `the page ${state} at ${width} px`;
		for (const part of parts) await expectNoTextCutOff(view, `${where}, ${part}`, part);
		covered[where] = await wordsUnderDrawings(heroOf(view));
	}
	expect(covered, "the words a drawing reaches").toEqual(
		Object.fromEntries(Object.keys(covered).map((where) => [where, []])),
	);
}

/**
 * Fail when the title of a News, a Health Content, an Activity or an Announcement on `view`, the
 * Homepage in the state `state` names, is held to a number of lines or ends under its item's foot
 * at a width from 320 to 1440 px, or when the large tile's gradient leaves less than 80 px of its
 * picture clear above it.
 */
async function expectOwnTitlesWhole(view: Page, state: string) {
	const faults: string[] = [];
	await expect(activityTiles(view), "five Activities, so the newest is the large tile").toHaveCount(
		5,
	);
	for (const width of HERO_WIDTHS) {
		await view.setViewportSize({ width, height: 900 });
		for (const [name, items] of [
			["News", newsCards(view)],
			["Health Content", healthSection(view).getByRole("article")],
			["Activity", activityTiles(view)],
			["Announcement", announcementRows(view)],
		] as const) {
			for (const [index, item] of (await items.all()).entries()) {
				const where = `the ${name} in place ${index + 1} ${state} at ${width} px`;
				const title = item.getByRole("heading");
				const box = await boxOf(item, where);
				const words = await boxOf(title, where);
				if (!(await holdsNoLines(title))) faults.push(`${where}: held to its lines`);
				if (name === "Health Content") {
					for (const line of await item.getByRole("paragraph").all()) {
						if (!(await holdsNoLines(line))) faults.push(`${where}: a text held to its lines`);
					}
				}
				if (words.y + words.height > box.y + box.height) faults.push(`${where}: under its foot`);
				if (name === "Activity" && index === 0) {
					const clear = await item.locator("time").evaluate((time, top) => {
						let ground: Element | null = time;
						while (ground && getComputedStyle(ground).backgroundImage === "none") {
							ground = ground.parentElement;
						}
						return ground ? ground.getBoundingClientRect().top - top : 0;
					}, box.y);
					if (clear < 79.5) faults.push(`${where}: ${clear} px of its picture clear`);
				}
			}
		}
	}
	expect(
		faults,
		"the titles of News, Health Content, the Activities and the Announcements",
	).toEqual([]);
}

/** The hero, the first section of the page. */
const HERO = "main > section:first-child";

test("with the longest title in every section nothing is past the window or cut off from 320 to 1440 px and no drawing reaches the hero's words; with the text spacing of WCAG 2.2 SC 1.4.12 the page still does not scroll sideways, and then and at a browser text size of 200% the hero, each section's heading, the Leadership strip, the Service cards, News, the Announcements, Health Information, the Activities, Quick Access and the Contact panel are whole", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(180_000);
	// What the case reads at that text size and with SC 1.4.12's spacing.
	const own = [
		HERO,
		'[data-testid="section-title"]',
		'section[aria-labelledby="home-leadership"]',
		'section[aria-labelledby="home-services"]',
		'section[aria-labelledby="home-news"]',
		'section[aria-labelledby="home-announcements"]',
		'section[aria-labelledby="home-health"]',
		'section[aria-labelledby="home-activities"]',
		'section[aria-labelledby="home-quick-access"]',
		'section[aria-labelledby="home-contact"]',
	];
	const longest = async (
		collection: string,
		data: Record<string, unknown> = {},
		taxonomies?: Record<string, string[]>,
	) => {
		const fixture = await createSyntheticDraft(admin, collection, LONGEST_TITLE, "longest", {
			data,
			...(taxonomies ? { taxonomies } : {}),
		});
		await publishEntryAt(admin, collection, fixture.id);
		return fixture;
	};
	const featured = await longest("news", {
		featured_image: {
			id: await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพเรื่องเด่น`, LANDSCAPE),
		},
	});
	// Two of each, so the lead, a row, the large tile and a small card all hold it.
	await longest("news");
	await longest("news");
	// One in each group, with the longest state line.
	const dates = { opens_at: OPENS_LATER, closes_at: CLOSES_LATER };
	for (const types of [undefined, OF_PROCUREMENT.taxonomies]) {
		await longest(
			"announcements",
			{ announcement_at: "2033-01-01T03:00:00.000Z", ...dates },
			types,
		);
	}
	await longest(
		"health_content",
		{ summary: LONGEST_TITLE },
		{ topic: [(await createTerm("topic", LONGEST_TOPIC)).slug] },
	);
	await longest("activities", { activity_at: "2033-06-01T03:00:00.000Z" });
	await longest("activities", { activity_at: "2033-06-02T03:00:00.000Z" });
	const service = await longest("services", { summary: LONGEST_TITLE });
	await publish(
		"personnel",
		await createSyntheticPerson(admin, LONGEST_TITLE, {
			leadership_order: 1,
			current_assignment: LONGEST_TITLE,
		}),
	);
	const office = {
		address: LONGEST_TITLE,
		telephone: "054 591 234 ต่อ 12 หรือ 054 591 235 ต่อ 34",
		email: "songhealth.district.office.contact@public-health.example.invalid",
		opening_hours: LONGEST_TITLE,
		coordinates: "18.4686, 100.1834",
		line_url: "https://lin.ee/example",
	};
	const social = {
		facebook: "example.songhealth",
		youtube: "@example-songhealth",
		twitter: "example",
		instagram: "example",
		linkedin: "company/example",
	};
	await withOfficeContact(admin, office, social, async () => {
		await withHomepageMenus(
			admin,
			{
				featured: [pickedMenuItem("news", featured)],
				services: [pickedMenuItem("services", service)],
				quickAccess: [
					{ label: LONGEST_TITLE, url: "/documents" },
					{ label: LONGEST_TITLE, url: "https://example.org" },
					{ label: "ข้อมูลสุขภาพ", url: "/health" },
				],
			},
			async () => {
				await page.goto("/");
				await expect(homepageSection(page, featured.title)).toBeVisible();
				const noScroll = async (state: string) => {
					for (const width of HERO_WIDTHS) {
						await page.setViewportSize({ width, height: 900 });
						await expectNoHorizontalScroll(page, `the page ${state} at ${width} px`);
					}
				};
				await noScroll("as it is");
				await expectPartsWhole(page, "as it is", ["main"]);
				await expectOwnTitlesWhole(page, "as it is");
				await page.addStyleTag({ content: TEXT_SPACING });
				await noScroll("with SC 1.4.12's spacing");
				await expectPartsWhole(page, "with SC 1.4.12's spacing", own);
				await expectOwnTitlesWhole(page, "with SC 1.4.12's spacing");
				await withLargeText({ playwright, baseURL }, async (large) => {
					await expect(homepageSection(large, featured.title)).toBeVisible();
					await expectPartsWhole(large, "at a text size of 32 px", own);
					await expectOwnTitlesWhole(large, "at a text size of 32 px");
					// A Service card under 14 rem, 448 px here, has its drawing under its words.
					const card = homepageSection(large, HOMEPAGE_HEADINGS.services).getByRole("article");
					const places: Record<number, string> = {};
					for (const width of [479, 480]) {
						await large.setViewportSize({ width, height: 900 });
						const name = await boxOf(card.getByRole("heading"), "the Service's name");
						const drawing = await boxOf(card.getByTestId("drawing-care"), "its drawing");
						places[width] = drawing.x >= name.x + name.width ? "beside" : "not beside";
					}
					expect(places, "a Service card's drawing at a text size of 32 px").toEqual({
						479: "not beside",
						480: "beside",
					});
				});
			},
		);
	});
});

test("a telephone number that is a link is whole in the Contact panel from 320 to 1440 px, also with the text spacing of SC 1.4.12 and at a browser text size of 200%", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(120_000);
	const part = ['section[aria-labelledby="home-contact"]'];
	const telephone = "+66 5459 1234 5678";
	const link = (view: Page) =>
		contactSection(view).getByRole("link", { name: `โทรศัพท์ ${telephone}`, exact: true });
	await withOfficeContact(admin, { telephone }, {}, async () => {
		await page.goto("/");
		await expect(link(page)).toHaveAttribute("href", "tel:+66545912345678");
		await expectPartsWhole(page, "as it is", part);
		await page.addStyleTag({ content: TEXT_SPACING });
		await expectPartsWhole(page, "with SC 1.4.12's spacing", part);
		await withLargeText({ playwright, baseURL }, async (large) => {
			await expect(link(large)).toBeVisible();
			await expectPartsWhole(large, "at a text size of 32 px", part);
		});
	});
});

test("the hero's words are whole at a browser text size of 200% and with the text spacing of SC 1.4.12 also with nothing Featured, and with a Featured item without a picture under the longest title", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(180_000);
	const plain = await createSyntheticDraft(admin, "news", LONGEST_TITLE, "longest-plain", {});
	await publishEntryAt(admin, "news", plain.id);
	for (const [hero, items, cards] of [
		["with nothing Featured", [], 0],
		["with a card of words alone", [pickedMenuItem("news", plain)], 1],
	] as const) {
		await withHomepageMenus(admin, { featured: [...items] }, async () => {
			await page.goto("/");
			await expect(page.getByTestId("hero-card-surface"), hero).toHaveCount(cards);
			await expect(page.getByTestId("hero-card-surface").locator("img"), hero).toHaveCount(0);
			await expectPartsWhole(page, hero, [HERO]);
			await page.addStyleTag({ content: TEXT_SPACING });
			await expectPartsWhole(page, `${hero}, with SC 1.4.12's spacing`, [HERO]);
			await withLargeText({ playwright, baseURL }, async (large) => {
				await expect(large.getByTestId("hero-card-surface"), hero).toHaveCount(cards);
				await expectPartsWhole(large, `${hero}, at a text size of 32 px`, [HERO]);
			});
		});
	}
});

test("a Service card's drawing and a Quick Access tile's stand still as the page opens, and play one round under the pointer and on the keyboard's focus, where motion is allowed", async ({
	page,
}) => {
	const service = await createSyntheticService(admin, "drawing-motion", {
		data: { icon: "หลอดไฟ" },
	});
	await publishEntryAt(admin, "services", service.id);
	const menus = {
		services: [pickedMenuItem("services", service)],
		quickAccess: [{ label: "คลังเอกสาร", url: "/documents" }],
	};
	await withHomepageMenus(admin, menus, async () => {
		const seen: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};
		for (const reducedMotion of ["reduce", "no-preference"] as const) {
			await page.emulateMedia({ reducedMotion });
			await page.goto("/");
			for (const [drawing, link] of [
				["bulb", homepageSection(page, HOMEPAGE_HEADINGS.services).getByRole("listitem")],
				["folder", homepageSection(page, HOMEPAGE_HEADINGS.quickAccess).getByRole("listitem")],
			] as const) {
				const plays = reducedMotion === "reduce" ? {} : roundsOf([drawing], "none");
				const where = `${drawing}, motion ${reducedMotion}`;
				await link.scrollIntoViewIfNeeded();
				await page.mouse.move(0, 0);
				const states: Record<string, unknown> = { still: await drawingRounds(link) };
				await link.getByRole("link").hover();
				states.pointed = await drawingRounds(link);
				await page.mouse.move(0, 0);
				states.left = await drawingRounds(link);
				// A key first, so the focus is the keyboard's.
				await page.keyboard.press("Tab");
				await link.getByRole("link").focus();
				states.focused = await drawingRounds(link);
				seen[where] = states;
				expected[where] = { still: {}, pointed: plays, left: {}, focused: plays };
			}
		}
		expect(seen).toEqual(expected);
	});
});

/**
 * The page's height and each section's place and size at the desktop width, 375 px and 320 px, at
 * the page's top. The viewport ends at the desktop width.
 */
async function pageLayouts(page: Page) {
	const layouts = [];
	for (const viewport of [PHONE_VIEWPORT, MOBILE_VIEWPORT, DESKTOP_VIEWPORT]) {
		await page.setViewportSize(viewport);
		await page.evaluate(() => window.scrollTo(0, 0));
		layouts.push(
			await page.getByRole("main").evaluate((main) => ({
				width: window.innerWidth,
				height: document.documentElement.scrollHeight,
				sections: [...main.querySelectorAll("section")].map((section) => {
					const { top, height } = section.getBoundingClientRect();
					return { top: top + window.scrollY, height };
				}),
			})),
		);
	}
	return layouts;
}

/** Scroll to each of the Homepage's sections in turn and fail on any part of it held back. */
async function expectEverySectionWhole(page: Page, order: string[], label: string): Promise<void> {
	// The first heading is the Featured card's, in the hero.
	for (const heading of order.slice(1)) {
		const section = homepageSection(page, heading);
		await section.scrollIntoViewIfNeeded();
		expect(await heldBack(section), `${label}: ${heading}, scrolled to, shows whole`).toEqual([]);
	}
}

test("the page moves only when motion is allowed: the hero's drawings play one round while its words stand still, each section shows as it comes into the window and nothing moves by itself for more than five seconds, while with reduced motion preferred, on paper, and where the browser has no scroll-driven animation, every section shows whole at once; the page's height and each section's place are the same either way", async ({
	page,
}) => {
	test.setTimeout(120_000);
	await withEverySection("motion", async ({ featured, order }) => {
		const main = page.getByRole("main");
		const hero = heroOf(page);
		const running = () => page.evaluate(() => document.getAnimations().length);

		const still = await test.step("Reduced motion", async () => {
			await page.emulateMedia({ reducedMotion: "reduce" });
			await page.goto("/");
			await expect(sectionHeadings(page)).toHaveText(order);
			expect(await running(), "nothing is mid-animation").toBe(0);
			expect(await heldBack(main), "nothing waits for an effect").toEqual([]);
			await expectEverySectionWhole(page, order, "reduced motion");
			expect(await running(), "nothing is mid-animation after scrolling").toBe(0);
			return pageLayouts(page);
		});

		await test.step("The same layout with motion", async () => {
			await page.emulateMedia({ reducedMotion: "no-preference" });
			await page.goto("/");
			await expect(sectionHeadings(page)).toHaveText(order);
			expect(await pageLayouts(page), "the page with motion").toEqual(still);
		});

		await test.step("The hero's drawings", async () => {
			await expect
				.poll(() => heldBack(hero), { message: "the hero shows whole as the page opens" })
				.toEqual([]);
			expect(
				{
					entrances: [
						await entersAfter(heroWords(page).headline),
						await entersAfter(heroWords(page).search),
						await entersAfter(hero.getByRole("heading", { name: featured.title })),
					],
					rounds: await drawingRounds(hero),
				},
				"the words stand still and each drawing plays one round",
			).toEqual({ entrances: [-1, -1, -1], rounds: roundsOf(HERO_DRAWINGS.card) });
		});

		await test.step("Each section's reveal", async () => {
			const titles = order
				.slice(1)
				.map((heading) => page.getByRole("heading", { level: 2, name: heading, exact: true }));
			// An item shows in a list, but for the lead News, which stands beside its own, and a group
			// of Announcements, which comes in whole.
			const itemsOf = (heading: string) => {
				if (heading === HOMEPAGE_HEADINGS.news) return newsCards(page);
				if (heading === HOMEPAGE_HEADINGS.announcements) return announcementGroups(page);
				return homepageSection(page, heading).getByRole("listitem");
			};
			// The page is at its top: every section below the window waits there, the last one too.
			const waiting: string[] = [];
			for (const [index, title] of titles.entries()) {
				const heading = order[index + 1];
				if ((await boxOf(title, heading)).y <= DESKTOP_VIEWPORT.height + 40) continue;
				expect(await shownOpacity(title), `${heading}, below the window, waits`).toBe(0);
				for (const item of await itemsOf(heading).all()) {
					expect(await shownOpacity(item), `an item of ${heading} waits`).toBe(0);
				}
				waiting.push(heading);
			}
			expect(waiting, "the Contact Summary lies below the window").toContain(order.at(-1));
			for (const [index, title] of titles.entries()) {
				// To the window's middle: a heading already in the window would not scroll, and a section
				// that ends under it, such as the strip with a long name, has not come in whole.
				await title.evaluate((heading) => heading.scrollIntoView({ block: "center" }));
				await expect
					.poll(() => whatHolds(title), {
						message: `${order[index + 1]}, in the window, shows`,
					})
					.toBe("nothing");
				for (const item of await itemsOf(order[index + 1]).all()) {
					await item.scrollIntoViewIfNeeded();
					await expect
						.poll(() => whatHolds(item), {
							message: `an item of ${order[index + 1]}, in the window, shows`,
						})
						.toBe("nothing");
				}
			}
		});

		await test.step("Nothing moves by itself for long", async () => {
			// Read as the page opens, while the hero's drawings and a loading picture's shimmer run: each
			// is over within five seconds (WCAG 2.2 SC 2.2.2), and the other decorations stand still.
			await page.goto("/", { waitUntil: "commit" });
			await expect(sectionHeadings(page)).toHaveText(order);
			const news = homepageSection(page, HOMEPAGE_HEADINGS.news);
			expect(
				(await selfRunningEnds(news)).length,
				"the box of a News picture shimmers as the page opens",
			).toBeGreaterThan(0);
			const ends = await selfRunningEnds(page.locator("html"));
			expect(Math.max(...ends), "the last effect to end, in ms").toBeLessThanOrEqual(5_000);
		});

		await test.step("Focus on every stop with motion", async () => {
			for (const [width, viewport] of Object.entries(VIEWPORTS)) {
				await page.setViewportSize(viewport);
				await page.goto("/");
				await expectVisibleFocusOnEveryStop(page, `/ with motion at ${width}`);
			}
			// What takes focus shows whole, also where it is the first of a tall piece to come into the
			// window: on a phone the Leadership strip's link was focused at half its strength.
			for (const viewport of [DESKTOP_VIEWPORT, PHONE_VIEWPORT, MOBILE_VIEWPORT]) {
				await page.setViewportSize(viewport);
				await page.goto("/");
				for (let step = 0; step < 100; step += 1) {
					await page.keyboard.press("Tab");
					const focused = page.locator(":focus");
					if ((await focused.count()) === 0) break;
					const name = await focused.evaluate(
						(element) => element.textContent?.trim() || element.getAttribute("aria-labelledby"),
					);
					await expect
						.poll(() => whatHolds(focused), {
							message: `${name}, focused at ${viewport.width} px, shows whole`,
							timeout: 3_000,
						})
						.toBe("nothing");
				}
			}
			await page.setViewportSize(DESKTOP_VIEWPORT);
		});

		await test.step("On paper", async () => {
			await page.emulateMedia({ media: "print", reducedMotion: "no-preference" });
			await page.goto("/");
			await expect(sectionHeadings(page)).toHaveText(order);
			expect(await running(), "nothing is mid-animation").toBe(0);
			expect(await heldBack(main), "nothing waits for an effect").toEqual([]);
			expect((await drawingsShown(hero)).names, "the drawings print").toEqual([
				...HERO_DRAWINGS.card,
			]);
			await page.emulateMedia({ media: "screen" });
		});

		await test.step("Without scroll-driven animation", async () => {
			// Chromium has scroll-driven animation and no switch for it, so the page's stylesheets are
			// served with their support queries naming a timeline no browser has: what such a browser
			// makes of them. The development runtime's page loads each stylesheet as a module that
			// replaces the copy in the page. The page itself is served as it is: Chromium keeps a page
			// the test fulfilled from opening the runtime's socket, which then tries another host.
			let queries = 0;
			await page.route("**/*.css", async (route) => {
				const response = await route.fetch();
				const body = (await response.text()).replace(
					/@supports\s*\(\s*animation-timeline\s*:\s*view\(\)\s*\)/g,
					() => {
						queries += 1;
						return "@supports (animation-timeline: no-such-timeline())";
					},
				);
				await route.fulfill({ response, body });
			});
			await page.goto("/");
			await expect(sectionHeadings(page)).toHaveText(order);
			expect(queries, "the page asks whether the browser has the timeline").toBeGreaterThan(0);
			await expect
				.poll(() => heldBack(main), {
					message: "nothing waits as the page opens, the sections below the window too",
				})
				.toEqual([]);
			await expectEverySectionWhole(page, order, "without scroll-driven animation");
			await page.unrouteAll({ behavior: "ignoreErrors" });
		});
	});
});
