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
// four current Announcements as dated rows, three below 640 px (Feature 008 #245; spec #239
// "Current Announcements"); a chip for each Health Topic the Health Content list's filter offers
// and the latest 4 Health Content items as text cards (Feature 021 #697); the latest five
// Activities by Activity date, one large tile and four small cards (Feature 021 #696); Quick
// Access; and the Contact Summary from Office Contact and the official channels, one panel with its
// heading in it (Feature 021 #697). No Health Service Discovery section shows: the directory stands
// at /health-services.
//
// Each section opens with its H2, with no icon tile and no label between slashes, and a section
// with a list of its own has a link to it at the heading's right. The sections stand on white and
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

import type { Locator, Page, PlaywrightTestOptions, PlaywrightWorkerArgs } from "@playwright/test";
import { SYNTHETIC_REFERRER } from "../../playwright.config";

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
	HOMEPAGE_HEADINGS,
	HOMEPAGE_HEADLINE,
	HOMEPAGE_SUBLINE,
	MOBILE_VIEWPORT,
	OFFICE_SUMMARY,
	OFF_CENTRE_CROP,
	OFF_CENTRE_FOCAL_POINT,
	PHONE_VIEWPORT,
	PUBLISHED_TITLE_LENGTH,
	pressInside,
	VIEWPORTS,
	announcementDateTile,
	announcementDateTileOf,
	announcementDateTilesAcross,
	boxOf,
	canvasJpeg,
	detailOf,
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
	homepageSection,
	itemsPerRow,
	keepsEdge,
	listedTitles,
	ownTitles,
	readFocusBelowWindow,
	settled,
	rowTileStates,
	searchPill,
	searchPillRings,
	selfRunningEnds,
	shownBox,
	shownLines,
	SHOWN_BY_FOCUS_ALONE,
	shownOpacity,
	siteTitleParts,
	test,
	textStyle,
	whatHolds,
	TEXT_SPACING,
	thaiDate,
	tokenColor,
	unchangedTileStates,
	unsizedPhoto,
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
		for (const collection of AUTOMATIC_COLLECTIONS) {
			const entries = await listPublishedEntries(admin, collection);
			await test.step(`${collection}: ${entries.length} entries`, async () => {
				for (const { id } of entries) await borrowed.borrow(admin, collection, id);
			});
		}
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
 * The drawings `scope` shows (src/components/drawings), in order, by name, and whether assistive
 * technology is kept from each.
 */
function drawingsShown(scope: Locator): Promise<{ names: string[]; hidden: boolean }> {
	return scope.evaluate((root) => {
		const shown = [...root.querySelectorAll('[data-testid^="drawing-"]')].filter((drawing) =>
			drawing.checkVisibility(),
		);
		return {
			names: shown.map((drawing) => drawing.getAttribute("data-testid")!.slice("drawing-".length)),
			hidden: shown.every((drawing) => drawing.closest('[aria-hidden="true"]') !== null),
		};
	});
}

/** The hero's words, and its search pill, that a drawing's box reaches as the page is laid out. */
function wordsUnderDrawings(page: Page): Promise<string[]> {
	return heroOf(page).evaluate((hero) => {
		const drawings = [...hero.querySelectorAll('[data-testid^="drawing-"]')]
			.filter((drawing) => drawing.checkVisibility())
			.map((drawing) => drawing.getBoundingClientRect());
		const reached = (box: DOMRect) =>
			drawings.some(
				(drawing) =>
					box.left < drawing.right &&
					box.right > drawing.left &&
					box.top < drawing.bottom &&
					box.bottom > drawing.top,
			);
		const found: string[] = [];
		const walker = document.createTreeWalker(hero, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			const text = walker.currentNode;
			const words = text.textContent?.trim();
			if (!words || text.parentElement?.closest(".sr-only")) continue;
			const range = document.createRange();
			range.selectNodeContents(text);
			if ([...range.getClientRects()].some(reached)) found.push(words);
		}
		const search = hero.querySelector("form");
		if (search && reached(search.getBoundingClientRect())) found.push("the search");
		return found;
	});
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
		covered: await wordsUnderDrawings(page),
	};
}

/**
 * How each drawing of `scope` moves, read from the stylesheet as it applies now: how many rounds,
 * whether its last part ends within five seconds of the page's opening, and the properties its
 * keyframes change. A drawing that stands still is left out.
 */
function drawingRounds(scope: Locator) {
	return scope.evaluate((root) => {
		const properties = new Map<string, string[]>();
		const collect = (rules: CSSRuleList) => {
			for (const rule of rules) {
				if (rule instanceof CSSKeyframesRule) {
					properties.set(
						rule.name,
						[...rule.cssRules].flatMap((frame) => [...(frame as CSSKeyframeRule).style]),
					);
				} else if ("cssRules" in rule) collect(rule.cssRules as CSSRuleList);
			}
		};
		for (const sheet of document.styleSheets) collect(sheet.cssRules);
		const rounds: Record<
			string,
			{ rounds: string[]; waits: string[]; ended: boolean; moves: string[] }
		> = {};
		for (const drawing of root.querySelectorAll('[data-testid^="drawing-"]')) {
			if (!drawing.checkVisibility()) continue;
			const moving = [...drawing.querySelectorAll("*")]
				.map((part) => getComputedStyle(part))
				.filter((style) => style.animationName !== "none");
			if (moving.length === 0) continue;
			rounds[drawing.getAttribute("data-testid")!.slice("drawing-".length)] = {
				rounds: [...new Set(moving.map((style) => style.animationIterationCount))],
				// Before its round starts a part stands as the round's first frame, so it does not jump
				// there.
				waits: [...new Set(moving.map((style) => style.animationFillMode))],
				ended: moving.every(
					(style) => parseFloat(style.animationDelay) + parseFloat(style.animationDuration) <= 5,
				),
				moves: [
					...new Set(moving.flatMap((style) => properties.get(style.animationName) ?? ["unknown"])),
				].sort(),
			};
		}
		return rounds;
	});
}

/** How each drawing moves where motion is allowed: one round of transforms alone. */
const DRAWING_MOVES: Record<string, string[]> = {
	heart: ["scale", "translate"],
	leaf: ["rotate", "translate"],
	shield: ["scale"],
	megaphone: ["scale"],
	bulb: ["scale"],
	folder: ["translate"],
};

/** The one round of each drawing named, as the page opens unless `waits` says otherwise. */
const roundsOf = (names: readonly string[], waits = "backwards") =>
	Object.fromEntries(
		names.map((name) => [
			name,
			{ rounds: ["1"], waits: [waits], ended: true, moves: DRAWING_MOVES[name] },
		]),
	);

/**
 * The colour the hero's wave ends in, whether the wave reaches the hero's lower edge and both
 * sides of the window, and the colour of the section under the hero.
 */
function waveAndNext(page: Page) {
	return heroOf(page).evaluate((hero) => {
		const wave = hero.querySelector('[data-testid="hero-wave"]');
		const last = wave?.querySelector("path:last-of-type");
		const box = wave?.getBoundingClientRect();
		return {
			wave: last ? getComputedStyle(last).fill : "no wave",
			whole:
				!!box &&
				box.bottom >= hero.getBoundingClientRect().bottom &&
				box.left <= 0 &&
				box.right >= document.documentElement.clientWidth,
			next: getComputedStyle(hero.nextElementSibling!).backgroundColor,
		};
	});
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

/**
 * Whether `title` is held to no number of lines and cuts nothing off. Its scroll height says
 * nothing here: Mitr's letters reach past a line of 1.3 to 1.45, so a whole title's is 1 or 2 px
 * over its box.
 */
function holdsNoLines(title: Locator): Promise<boolean> {
	return title.evaluate((element) => {
		const { overflowY, webkitLineClamp } = getComputedStyle(element);
		return overflowY === "visible" && webkitLineClamp === "none";
	});
}

/** The seed's Announcement categories with a colour of their own (seed/seed.json), by slug. */
const ANNOUNCEMENT_CATEGORIES = {
	procurement: "จัดซื้อจัดจ้าง",
	recruitment: "รับสมัครงาน",
} as const;

/** The News, in order: the lead, then its rows. */
function newsCards(page: Page) {
	return homepageSection(page, HOMEPAGE_HEADINGS.news).getByRole("article");
}

/** The frame that holds a News' or an Activity's picture, or what stands in for a missing one. */
const pictureFrame = (item: Locator) => item.getByTestId("card-picture");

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

/** The widths the ticket's screenshots take, and the edges the hero changes its form at. */
const HERO_WIDTHS = [1440, 1280, 1279, 1024, 1023, 768, 640, 639, 375, 320];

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
			forms[width] = { ...(await heroForm(page, card)), wave: await waveAndNext(page) };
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
				seen[key] = { sections: await sectionGrounds(page), wave: await waveAndNext(page) };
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

test("four current Announcements show as rows from 640 px and three below, newest first by announcement date, each with its date on the light tile, the day large in brand-primary over the month and year in brand-dark whatever its status, its title as the row's one link and the status the list states after a dot, and never a fifth, a closed one or a draft", async ({
	page,
}) => {
	const at = (day: number) => `2032-01-${String(day).padStart(2, "0")}T03:00:00.000Z`;
	const fifth = await create("announcements", "fifth", { data: { announcement_at: at(1) } });
	const fourth = await create("announcements", "fourth", { data: { announcement_at: at(2) } });
	const third = await create("announcements", "third", {
		data: { announcement_at: at(3), closes_at: CLOSES_LATER },
	});
	const second = await create("announcements", "second", {
		data: { announcement_at: at(4), opens_at: OPENS_LATER, closes_at: CLOSES_LATER },
	});
	const first = await create("announcements", "first", { data: { announcement_at: at(5) } });
	// Announced last, but closed or a draft: neither shows.
	const closed = await create("announcements", "closed", {
		data: { announcement_at: at(6), closes_at: CLOSED_AT },
	});
	const draft = await create("announcements", "draft", { data: { announcement_at: at(7) } });
	await publish("announcements", first, closed, fifth, second, fourth, third);
	const shown = [first, second, third, fourth];

	await page.goto("/");
	const announcements = announcementsSection(page);
	// The heading's link to the list comes first, then each Announcement's own.
	const sectionLinks = announcements.getByRole("link");
	await expect(sectionLinks.first()).toHaveAccessibleName("ประกาศทั้งหมด");
	await expect(sectionLinks.first()).toHaveAttribute("href", "/announcements");
	for (const hidden of [fifth, closed, draft]) {
		await expect(page.getByRole("main"), hidden.title).not.toContainText(hidden.title);
	}
	const rows = announcementRows(page);
	await expect(rows.getByRole("heading", { level: 3 })).toHaveText(shown.map(({ title }) => title));
	await expect(sectionLinks).toHaveCount(1 + shown.length);
	for (const [index, announcement] of shown.entries()) {
		const row = rows.nth(index);
		await expect(row.getByRole("link")).toHaveAccessibleName(announcement.title);
		await expect(row.getByRole("link")).toHaveAttribute(
			"href",
			`/announcements/${announcement.slug}`,
		);
		// The date tile: the day large, the month and the year under it.
		const date = row.locator("time").first();
		await expect(date).toHaveText(thaiDate(at(5 - index)));
		await expect(date).toHaveAttribute("datetime", at(5 - index));
		const [day, monthAndYear] = await date.locator("span").evaluateAll((parts) =>
			parts.map((part) => ({
				text: part.textContent,
				size: parseFloat(getComputedStyle(part).fontSize),
				top: part.getBoundingClientRect().top,
			})),
		);
		expect(day.text, `row ${index}'s day`).toBe(String(5 - index));
		expect(day.size, `row ${index}'s day is the larger`).toBeGreaterThan(monthAndYear.size);
		expect(day.top, `row ${index}'s day is above the month`).toBeLessThan(monthAndYear.top);
	}
	// Each states its status and dates as the Announcements list does, after a dot, so the status
	// is not told by colour alone; one without dates states none.
	for (const index of [0, 3]) {
		await expect(rows.nth(index)).not.toContainText(/ยังไม่เปิด|เปิดอยู่|วันที่/);
		await expect(rows.nth(index).getByTestId("status-dot")).toHaveCount(0);
	}
	await expect(rows.nth(1)).toContainText("ยังไม่เปิด");
	await expect(rows.nth(1)).toContainText(`วันที่เริ่มต้น ${thaiDate(OPENS_LATER)}`);
	await expect(rows.nth(1)).toContainText(`วันที่สิ้นสุด ${thaiDate(CLOSES_LATER)}`);
	await expect(rows.nth(2)).toContainText("เปิดอยู่");
	await expect(rows.nth(2)).toContainText(`วันที่สิ้นสุด ${thaiDate(CLOSES_LATER)}`);
	for (const [index, label, fill, text] of [
		[1, "ยังไม่เปิด", "accent-warm", "brand-dark"],
		[2, "เปิดอยู่", "brand-primary", "surface-base"],
	] as const) {
		const status = rows.nth(index).getByText(label, { exact: true });
		await expect(status.getByTestId("status-dot")).toBeVisible();
		await expect(status).toHaveCSS("background-color", await tokenColor(page, fill));
		await expect(status).toHaveCSS("color", await tokenColor(page, text));
	}

	// Four rows from 640 px, three below.
	for (const [width, count] of [
		[1024, 4],
		[640, 4],
		[639, 3],
		[375, 3],
	] as const) {
		await page.setViewportSize({ width, height: 900 });
		await expect(announcementLinks(page), `the rows at ${width} px`).toHaveCount(count);
		expect(await itemsPerRow(rows.locator("visible=true")), `one to a row at ${width} px`).toEqual(
			shown.slice(0, count).map(() => 1),
		);
	}
	await expect(
		announcements.getByRole("article", { includeHidden: true }).nth(3),
		"the fourth Announcement below 640 px",
	).toBeHidden();

	// The date tile (spec #417 decisions 1, 3 and 12; #419): the light one for the undated (first
	// and fourth), the not-yet-open (second) and the open (third) Announcement, at the tile's edge
	// (639, 640 px) and at 320 and 1,440 px, the fourth row shown from 640 px; the open one's stays
	// as it is under the pointer and under focus.
	const tiles = await announcementDateTilesAcross(
		page,
		shown.map((_, index) => ({ row: rows.nth(index), shown: thaiDate(at(5 - index)) })),
		(width) => (width >= 640 ? 4 : 3),
	);
	await page.setViewportSize(DESKTOP_VIEWPORT);
	const states = await rowTileStates(
		announcementDateTileOf(rows.nth(2)),
		rows.nth(2).getByRole("link"),
	);
	expect({ tiles: tiles.seen, states }, "the rows' date tiles").toEqual({
		tiles: tiles.expected,
		states: unchangedTileStates(
			await announcementDateTile(page, thaiDate(at(3)), DESKTOP_VIEWPORT.width),
		),
	});
});

test("an Announcement's row shows its category as a badge: procurement in blue on topic-blue, recruitment in brand-dark on accent-warm, any other in brand-primary on surface-soft, and none without a category; a long title keeps to two lines", async ({
	page,
}) => {
	const long =
		"ซึ่งมีชื่อเรื่องยาวเกินกว่าสองบรรทัดของแถวประกาศในทุกความกว้างของหน้าจอ เพื่อดูว่าชื่อเรื่องถูกตัดให้เหลือสองบรรทัดและยังอ่านได้ครบถ้วนในหน้าประกาศเอง ไม่ว่าแถวประกาศจะกว้างเต็มหน้าเพียงใด และไม่มีส่วนใดของชื่อเรื่องล้นออกนอกแถว";
	// A category added later, and one that follows it in label order.
	const other = await createTerm("announcement_type", "ก รับฟังความคิดเห็น");
	const later = await createTerm("announcement_type", "ข แจ้งเตือน");
	const at = (day: number) => `2032-02-${String(day).padStart(2, "0")}T03:00:00.000Z`;
	const none = await create("announcements", "no-category", { data: { announcement_at: at(1) } });
	const added = await create("announcements", "added-category", {
		data: { announcement_at: at(2) },
		// Its first category shows, in the order EmDash gives them, by label.
		taxonomies: { announcement_type: [later.slug, other.slug] },
	});
	const recruitment = await createSyntheticDraft(admin, "announcements", `ประกาศ ${long}`, "long", {
		data: { announcement_at: at(3) },
		taxonomies: { announcement_type: ["recruitment"] },
	});
	const procurement = await create("announcements", "procurement", {
		data: { announcement_at: at(4) },
		taxonomies: { announcement_type: ["procurement"] },
	});
	await publish("announcements", none, added, recruitment, procurement);

	await page.goto("/");
	const rows = announcementRows(page);
	await expect(rows.getByRole("heading", { level: 3 })).toHaveText(
		[procurement, recruitment, added, none].map(({ title }) => title),
	);
	const labels = [ANNOUNCEMENT_CATEGORIES.procurement, ANNOUNCEMENT_CATEGORIES.recruitment];
	await expect(rows.nth(2), "the first category alone").not.toContainText(later.label);
	for (const label of [...labels, other.label]) {
		await expect(rows.nth(3), "a row without a category").not.toContainText(label);
	}
	for (const [index, label, text, fill] of [
		[2, other.label, "brand-primary", "surface-soft"],
		[1, ANNOUNCEMENT_CATEGORIES.recruitment, "brand-dark", "accent-warm"],
		[0, ANNOUNCEMENT_CATEGORIES.procurement, "procurement-text", "topic-blue"],
	] as const) {
		const badge = rows.nth(index).getByText(label, { exact: true });
		await expect(badge, label).toBeVisible();
		await expect(badge, label).toHaveCSS("color", await tokenColor(page, text));
		await expect(badge, label).toHaveCSS("background-color", await tokenColor(page, fill));
		if (index === 0) {
			// The procurement badge alone has an edge, a 1 px line inside it.
			const edge = await tokenColor(page, "procurement-border");
			await expect(badge, label).toHaveCSS("box-shadow", new RegExp(RegExp.escape(edge)));
		}
		// The category stays outside the link's name.
		await expect(rows.nth(index).getByRole("link")).toHaveAccessibleName(
			[procurement, recruitment, added][index].title,
		);
	}
	for (const width of [1440, 1024, 768, 375, 320]) {
		await page.setViewportSize({ width, height: 900 });
		expect(
			await shownLines(rows.nth(1).getByRole("heading", { level: 3 })),
			`a long title at ${width} px`,
		).toEqual({ lines: 2, clamped: true });
		await expectNoHorizontalScroll(page, `/ with a long Announcement title at ${width} px`);
	}
});

test("the Announcements' heading and its link stand above the rows at every width, with no lead beside or under them, and the rows take the section's whole width", async ({
	page,
}) => {
	for (const day of [1, 2, 3, 4]) {
		await publish(
			"announcements",
			await create("announcements", `in-view-${day}`, {
				data: {
					announcement_at: `2032-03-0${day}T03:00:00.000Z`,
					closes_at: CLOSES_LATER,
				},
			}),
		);
	}
	await page.goto("/");
	const announcements = announcementsSection(page);
	await expect(announcementRows(page)).toHaveCount(4);
	const seen: Record<number, unknown> = {};
	const widths = [1440, 1024, 1023, 640, 639, 375, 320];
	for (const width of widths) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = await announcements.evaluate((section) => {
			const box = (selector: string) => section.querySelector(selector)!.getBoundingClientRect();
			const column = section.firstElementChild!;
			const { paddingLeft, paddingRight } = getComputedStyle(column);
			const [heading, link, list] = [box("h2"), box("a"), box("ul")];
			return {
				headingAbove: heading.bottom <= list.top && link.bottom <= list.top,
				room: Math.round(
					column.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight) - list.width,
				),
				words: section.querySelectorAll("p").length - section.querySelectorAll("li p").length,
				stays: [...section.querySelectorAll("*")].some(
					(part) => getComputedStyle(part).position === "sticky",
				),
			};
		});
	}
	expect(seen).toEqual(
		Object.fromEntries(
			widths.map((width) => [width, { headingAbove: true, room: 0, words: 0, stays: false }]),
		),
	);
});

test("under the pointer an Announcement's row moves 10 px to the right, and a press on the strip it left still opens the Announcement", async ({
	page,
}) => {
	const announcement = await create("announcements", "hover", {
		data: { announcement_at: "2032-04-01T03:00:00.000Z" },
	});
	await publish("announcements", announcement);
	// The row moves only where motion is allowed.
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	const row = announcementRows(page).first();
	await expect(row.getByRole("heading", { level: 3 })).toHaveText(announcement.title);
	// The row's white surface, a box with no role of its own.
	const surface = row.getByTestId("announcement-surface");
	await row.scrollIntoViewIfNeeded();
	// With motion the row's reveal is over a frame after the scroll.
	await expect.poll(() => shownOpacity(row), { message: "the row has come in" }).toBe(1);
	const place = await boxOf(row, "the row's place");
	expect((await boxOf(surface, "the row's surface")).x, "the row at rest").toBeCloseTo(place.x, 0);
	const edge = { x: place.x + 3, y: place.y + place.height / 2 };
	await page.mouse.move(edge.x, edge.y);
	await expect
		.poll(async () => (await boxOf(surface, "the row's surface")).x, {
			message: "the row under the pointer has moved 10 px",
		})
		.toBeCloseTo(place.x + 10, 0);
	await pressInside(page, row, edge, "the part the row left");
	await expect(page).toHaveURL(`/announcements/${announcement.slug}`);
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

test("a chip shows for each Health Topic the Health Content list's filter offers, in the filter's order, and each opens the list narrowed to its topic, which shows only that topic's items", async ({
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
	// A Health Topic that only a News carries is not in the Health Content list's filter.
	await publish(
		"news",
		await create("news", "chip-news-only", { taxonomies: { topic: [newsOnly.slug] } }),
	);

	await page.goto("/health/content");
	const offered = (
		await page.getByLabel("ประเด็นสุขภาพ").locator("option:not([value=''])").allTextContents()
	).map((label) => label.trim());
	expect(offered, "the list's filter offers both topics").toEqual(
		expect.arrayContaining([dengue.label, diabetes.label]),
	);
	expect(offered, "and not the News' topic").not.toContain(newsOnly.label);

	await page.goto("/");
	const chips = healthSection(page).getByRole("list", { name: "ประเด็นสุขภาพ" }).getByRole("link");
	await expect(chips).toHaveText(offered);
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
		await expect(page.getByLabel("ประเด็นสุขภาพ")).toHaveValue(topic.slug);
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

	test("the page shows every section, the Featured card, the hero's drawings, the text cards under their chips and both halves of the Contact panel", async ({
		page,
	}) => {
		await withEverySection("plain-page", async ({ featured, order }) => {
			await page.goto("/");
			await expect(sectionHeadings(page)).toHaveText(order);
			for (const heading of order) await expect(homepageSection(page, heading)).toBeVisible();
			await expect(homepageSection(page, featured.title).getByRole("link")).toBeVisible();
			await expect(heroWords(page).search).toBeVisible();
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
		await publish("announcements", await create("announcements", label));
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
		await test.step("Axe at 375 px", () =>
			expectNoAxeViolations(page, "/ with every section at 375 px"));
		await test.step("Reflow at 320 px", async () => {
			await page.setViewportSize(MOBILE_VIEWPORT);
			await expectNoHorizontalScroll(page, "/ with every section");
		});
	});
});

/** Each section's link to its list, in its heading: its words and its address. */
const HEADING_LINKS: Record<string, [name: string, href: string] | undefined> = {
	[HOMEPAGE_HEADINGS.leadership]: ["ผู้บริหารทั้งหมด", "/about/leadership"],
	[HOMEPAGE_HEADINGS.services]: ["บริการทั้งหมด", "/services"],
	[HOMEPAGE_HEADINGS.news]: ["ข่าวทั้งหมด", "/news"],
	[HOMEPAGE_HEADINGS.announcements]: ["ประกาศทั้งหมด", "/announcements"],
	[HOMEPAGE_HEADINGS.health]: ["ความรู้สุขภาพทั้งหมด", "/health/content"],
	[HOMEPAGE_HEADINGS.activities]: ["กิจกรรมทั้งหมด", "/activities"],
};

test("each section opens with its H2, with no icon tile, label or typed slash, and with a link to its list at the heading's right that ends in arrow-right, 44 px high at every width", async ({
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
			// The heading's own link: the one that is no card's, tile's or row's, nor the lead News'.
			const link = section.locator("a:not(li a, article a, [data-testid='contact-card'] a)");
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
				.getByTestId("featured-surface")
				.first(),
			"the search": form,
			"the search's button": button,
			"a Service card": page.getByTestId("service-surface").first(),
			"the lead News": newsCards(page).first(),
			"a News row": newsCards(page).nth(1),
			"an Announcement's row": announcementRows(page).first().getByTestId("announcement-surface"),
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

/** A title as long as the longest the office has published, in words a title can hold. */
const LONGEST_TITLE =
	"การประชุมเชิงปฏิบัติการพัฒนาศักยภาพอาสาสมัครสาธารณสุขประจำหมู่บ้านเพื่อการคัดกรองความดันโลหิตสูงและเบาหวานในชุมชน "
		.repeat(3)
		.slice(0, PUBLISHED_TITLE_LENGTH)
		.trim();

/**
 * Run `use` with a page of a second browser whose text size is 32 px, 200% of the usual one: the
 * visitor's own text size, which the breakpoints follow too, as the header's case reads it
 * (public-shell.spec.ts). A style on the page would leave them at 16 px.
 */
async function withLargeText(
	{
		playwright,
		baseURL,
	}: Pick<PlaywrightWorkerArgs & PlaywrightTestOptions, "playwright" | "baseURL">,
	use: (large: Page) => Promise<void>,
): Promise<void> {
	const enlarged = await playwright.chromium.launch({
		args: ["--blink-settings=defaultFontSize=32"],
	});
	try {
		const large = await enlarged.newPage({
			baseURL,
			reducedMotion: "reduce",
			extraHTTPHeaders: { referer: SYNTHETIC_REFERRER },
		});
		await large.goto("/");
		expect(
			await large.evaluate(() => getComputedStyle(document.documentElement).fontSize),
			"the second browser's text size",
		).toBe("32px");
		await use(large);
	} finally {
		await enlarged.close();
	}
}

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
		covered[where] = await wordsUnderDrawings(view);
	}
	expect(covered, "the words a drawing reaches").toEqual(
		Object.fromEntries(Object.keys(covered).map((where) => [where, []])),
	);
}

/**
 * Fail when the title of a News, a Health Content or an Activity on `view`, the Homepage in the
 * state `state` names, is held to a number of lines or ends under its item's foot at a width from
 * 320 to 1440 px, or when the large tile's gradient leaves less than 80 px of its picture clear
 * above it.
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
	expect(faults, "the titles of News, Health Content and the Activities").toEqual([]);
}

/** A Health Topic longer than any the office has. */
const LONGEST_TOPIC =
	"ก การส่งเสริมสุขภาพและป้องกันโรคไม่ติดต่อเรื้อรังในผู้สูงอายุและผู้มีภาวะพึ่งพิงในชุมชน";

/** The hero, the first section of the page. */
const HERO = "main > section:first-child";

test("with the longest title in every section nothing is past the window or cut off from 320 to 1440 px and no drawing reaches the hero's words; with the text spacing of WCAG 2.2 SC 1.4.12 the page still does not scroll sideways, and then and at a browser text size of 200% the hero, each section's heading, the Leadership strip, the Service cards, News, Health Information, the Activities, Quick Access and the Contact panel are whole", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(180_000);
	// At that text size and with SC 1.4.12's spacing the case reads the hero and the section
	// headings (#694), the Leadership strip, the Service cards and Quick Access (#695), News and the
	// Activities (#696), Health Information and the Contact panel (#697): Feature 008's Announcement
	// rows wait for their ticket (#703).
	const own = [
		HERO,
		'[data-testid="section-title"]',
		'section[aria-labelledby="home-leadership"]',
		'section[aria-labelledby="home-services"]',
		'section[aria-labelledby="home-news"]',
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
	await longest("announcements", { announcement_at: "2033-01-01T03:00:00.000Z" });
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
			await expect(page.getByTestId("featured-surface"), hero).toHaveCount(cards);
			await expect(page.getByTestId("featured-surface").locator("img"), hero).toHaveCount(0);
			await expectPartsWhole(page, hero, [HERO]);
			await page.addStyleTag({ content: TEXT_SPACING });
			await expectPartsWhole(page, `${hero}, with SC 1.4.12's spacing`, [HERO]);
			await withLargeText({ playwright, baseURL }, async (large) => {
				await expect(large.getByTestId("featured-surface"), hero).toHaveCount(cards);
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
			// An item shows in a list, but for the lead News, which stands beside its own.
			const itemsOf = (heading: string) =>
				heading === HOMEPAGE_HEADINGS.news
					? newsCards(page)
					: homepageSection(page, heading).getByRole("listitem");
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
