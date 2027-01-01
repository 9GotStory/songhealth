// Shared single-destination cards (#193; spec #190, PO comment 6707205912), and the Service card
// (Feature 021 #695, #707), the Homepage's News, Activities and Announcement rows, which open from
// their whole surface as they do (Feature 008 #242; Feature 021 #696, #703). The News lists and the
// Activities list have the hero's card and cards with a picture since Feature 021 (#698, #701), and
// the Health Content list text cards since #700: their links are read here, and their look in
// public-news.spec.ts, public-activities.spec.ts and public-health.spec.ts.
// The public HTTP/browser seam checks native activation across each card's surface, independent
// of its markup/classes. Fixtures belong to this suite; Homepage menus restore in finally.
import type { Locator, Page } from "@playwright/test";

import {
	createOwnedTerm,
	createSyntheticDraft,
	createSyntheticPerson,
	createSyntheticService,
	devAdminActor,
	publishEntryAt,
	removeSuiteFixtures,
	pickedMenuItem,
	uploadSyntheticPicture,
	withHomepageMenus,
	type CmsActor,
	type DraftFixture,
	type SyntheticTerm,
} from "./cms.helpers";
import {
	BorrowedEntries,
	borrowPersonnel,
	boxOf,
	expect,
	expectImageLoaded,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	expectRisesUnderPointer,
	expectVisibleFocusOnEveryStop,
	expectWholeCardLink,
	fluid,
	HOMEPAGE_HEADINGS,
	homepageSection,
	listedItem,
	pressLowerCorner,
	test,
	tokenShadow,
	unsizedPicture,
} from "./public.helpers";

let admin: CmsActor;
let news: DraftFixture;
let service: DraftFixture;
let activity: DraftFixture;
let health: DraftFixture;
let announcement: DraftFixture;
/** An Announcement with a type and a closing date, whose row on the list shows every part. */
let datedAnnouncement: DraftFixture;
const SUMMARY = "สรุปสำหรับทดสอบพื้นที่ลิงก์ โดยไม่ใช้สรุปเป็นชื่อลิงก์";
const ownedTerms: SyntheticTerm[] = [];
const extraActivities: DraftFixture[] = [];
const pictureEntries: Partial<Record<"news" | "health_content" | "activities", DraftFixture>> = {};

test.beforeAll(async () => {
	admin = await devAdminActor();
	const topic = await createOwnedTerm(admin, "topic", "หัวข้อทดสอบการ์ด", ownedTerms);
	news = await createSyntheticDraft(admin, "news", "ข่าว", "whole-card", {
		data: { summary: SUMMARY },
		taxonomies: { topic: [topic.slug] },
	});
	await publishEntryAt(admin, "news", news.id, "2035-01-01T03:00:00.000Z");
	service = await createSyntheticService(admin, "whole-card", {
		data: { summary: SUMMARY },
	});
	await publishEntryAt(admin, "services", service.id);
	activity = await createSyntheticDraft(admin, "activities", "กิจกรรม", "whole-card", {
		data: { activity_at: "2035-01-04T03:00:00.000Z", summary: SUMMARY },
	});
	await publishEntryAt(admin, "activities", activity.id);
	announcement = await createSyntheticDraft(admin, "announcements", "ประกาศ", "whole-card", {
		data: { announcement_at: "2035-01-01T03:00:00.000Z" },
	});
	await publishEntryAt(admin, "announcements", announcement.id);
	datedAnnouncement = await createSyntheticDraft(admin, "announcements", "ประกาศ", "whole-row", {
		data: {
			announcement_at: "2034-12-31T03:00:00.000Z",
			opens_at: "2026-01-05T03:00:00.000Z",
			closes_at: "2036-03-31T03:00:00.000Z",
		},
		taxonomies: { announcement_type: ["general"] },
	});
	await publishEntryAt(admin, "announcements", datedAnnouncement.id);
	health = await createSyntheticDraft(admin, "health_content", "ความรู้สุขภาพ", "whole-card", {
		data: { summary: SUMMARY },
	});
	await publishEntryAt(admin, "health_content", health.id, "2035-01-01T03:00:00.000Z");
	const imageId = await uploadSyntheticPicture(admin, "ภาพสังเคราะห์สำหรับทดสอบการ์ด");
	for (const collection of ["news", "health_content", "activities"] as const) {
		const entry = await createSyntheticDraft(admin, collection, "ทดสอบภาพ", "whole-card-picture", {
			data: {
				summary: SUMMARY,
				featured_image: { id: imageId },
				...(collection === "activities" ? { activity_at: "2035-01-03T03:00:00.000Z" } : {}),
			},
			...(collection === "activities" ? {} : { taxonomies: { topic: [topic.slug] } }),
		});
		pictureEntries[collection] = entry;
		await publishEntryAt(admin, collection, entry.id, "2034-01-01T03:00:00.000Z");
	}
	extraActivities.push(pictureEntries.activities!);
	for (const day of [2, 1]) {
		const entry = await createSyntheticDraft(admin, "activities", "กิจกรรม", `whole-card-${day}`, {
			data: { activity_at: `2035-01-0${day}T03:00:00.000Z` },
		});
		await publishEntryAt(admin, "activities", entry.id);
		extraActivities.push(entry);
	}
});

test.afterAll(() => removeSuiteFixtures(admin, { terms: ownedTerms }));

/** Click the visible part a citizen points at, whether the link wraps it or covers it. */
async function clickCardSurface(page: Page, target: Locator) {
	await target.scrollIntoViewIfNeeded();
	const box = await target.boundingBox();
	expect(box).not.toBeNull();
	await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
}

/** Every changed card surface must perform real native navigation to the complete titled page. */
async function expectCardDestination(page: Page, path: string, fixture: DraftFixture) {
	await expect(page).toHaveURL(path);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(fixture.title);
	await expect(
		page.getByRole("navigation", { name: "เส้นทางนำทาง" }).locator('[aria-current="page"]'),
	).toHaveText(fixture.title);
	await expect(
		page
			.getByRole("navigation", { name: "เส้นทางนำทาง" })
			.getByRole("link", { name: "หน้าแรก", exact: true }),
	).toHaveAttribute("href", "/");
}

/** The part of a Service card a citizen points at, in a picture's place. */
const drawingOf = (card: Locator) => card.locator('[data-testid^="drawing-"]');

for (const width of [320, 375, 1440]) {
	test(`Services whole-card links preserve navigation, hover and focus at ${width}px`, async ({
		page,
	}, testInfo) => {
		await page.setViewportSize({ width, height: 900 });
		const path = `/services/${service.slug}`;
		await page.goto("/services");
		const card = listedItem(page, service.title);
		const link = card.getByRole("link", { name: service.title, exact: true });
		await expect(card.getByText(SUMMARY, { exact: true })).toBeVisible();
		await expect(drawingOf(card)).toBeVisible();
		await expectNoAxeViolations(page, `Services ${width}`);
		await expectNoHorizontalScroll(page, "Services");
		await page.screenshot({
			path: testInfo.outputPath(`Services-${width}.png`),
			fullPage: true,
		});
		await link.press("Enter");
		await expectCardDestination(page, path, service);
		for (const target of ["visual", "summary", "padding", "title"]) {
			await page.goto("/services");
			if (target === "visual") await clickCardSurface(page, drawingOf(card));
			else if (target === "title")
				await clickCardSurface(page, card.getByRole("heading", { level: 2 }));
			else if (target === "summary")
				await clickCardSurface(page, card.getByText(SUMMARY, { exact: true }));
			else await pressLowerCorner(page, card, "the card");
			await expectCardDestination(page, path, service);
		}
		await page.goto("/services");
		await expectWholeCardLink(page, card, service.title, 2);
	});
}

test("under the pointer the catalog's Service card rises 4 px when motion is allowed, and a press on the part it left opens the Service", async ({
	page,
}) => {
	await page.goto("/services");
	const card = listedItem(page, service.title);
	await expectRisesUnderPointer(page, card, card.getByTestId("service-surface"), 4);
	await expectCardDestination(page, `/services/${service.slug}`, service);
});

test("the catalog's Service card takes the lifted shadow under the pointer and on the keyboard's focus", async ({
	page,
}) => {
	await page.goto("/services");
	const card = listedItem(page, service.title);
	const surface = card.getByTestId("service-surface");
	const link = card.getByRole("link", { name: service.title, exact: true });
	const shadow = () => surface.evaluate((element) => getComputedStyle(element).boxShadow);
	await page.mouse.move(0, 0);
	const atRest = await shadow();
	await link.hover();
	const pointed = await shadow();
	await page.mouse.move(0, 0);
	await page.keyboard.press("Tab");
	await link.focus();
	const focused = await shadow();
	const lifted = await tokenShadow(page, "lift");
	expect({ atRest, pointed, focused }).toEqual({
		atRest: "none",
		pointed: lifted,
		focused: lifted,
	});
});

for (const width of [320, 375, 639, 640, 768, 1023, 1024, 1440]) {
	test(`Homepage cards open from their whole surface and keep compact content, with five Activities, at ${width}px`, async ({
		page,
	}, testInfo) => {
		// Nine cards, each opened three ways: 15 to 24 seconds on a quiet host, and past the 30 of a
		// test while the host is busy (#247: three widths failed that way in one run).
		test.setTimeout(90_000);
		await withHomepageMenus(
			admin,
			{ services: [pickedMenuItem("services", service)], featured: [] },
			async () => {
				await page.setViewportSize({ width, height: 900 });
				await page.goto("/");
				const services = homepageSection(page, HOMEPAGE_HEADINGS.services);
				const activities = homepageSection(page, HOMEPAGE_HEADINGS.activities);
				const serviceCard = services.getByRole("article").filter({ hasText: service.title });
				const activityCard = activities.getByRole("article").filter({ hasText: activity.title });
				// The Service card (Feature 021 #695): its hover and focus ring are in
				// public-homepage-curation.spec.ts.
				await expectWholeCardLink(page, serviceCard, service.title, 3);
				// News' own parts (Feature 021 #696): the newest News, without a picture, is the
				// lead, and the pictured one after it a row.
				const latestNews = homepageSection(page, HOMEPAGE_HEADINGS.news).getByRole("article");
				const leadNews = latestNews.filter({ hasText: news.title });
				const newsRow = latestNews.filter({ hasText: pictureEntries.news!.title });
				await expect(latestNews.getByRole("heading", { level: 3 }).first()).toHaveText(news.title);
				await expectWholeCardLink(page, leadNews, news.title, 3);
				await expectWholeCardLink(page, newsRow, pictureEntries.news!.title, 3);
				// The Announcements' date-tile rows (Feature 021 #703), titled under their group's H3.
				const announcementRow = homepageSection(page, HOMEPAGE_HEADINGS.announcements)
					.getByRole("article")
					.filter({ hasText: announcement.title });
				await expectWholeCardLink(page, announcementRow, announcement.title, 4);
				// Health Information's text cards (Feature 021 #697): the newest Health Content, and
				// the one after it, whose picture the card leaves out.
				const healthCards = homepageSection(page, HOMEPAGE_HEADINGS.health).getByRole("article");
				const healthCard = healthCards.filter({ hasText: health.title });
				const pictureHealthCard = healthCards.filter({
					hasText: pictureEntries.health_content!.title,
				});
				await expectWholeCardLink(page, healthCard, health.title, 3);
				await expectWholeCardLink(page, pictureHealthCard, pictureEntries.health_content!.title, 3);
				// The Activities' large tile and small cards (Feature 021 #696): five at every width,
				// this suite's four leading them.
				await expectWholeCardLink(page, activityCard, activity.title, 3);
				await expect(activities.getByRole("article").getByRole("link")).toHaveCount(5);
				for (const [index, item] of [activity, ...extraActivities].entries()) {
					await expect(
						activities.getByRole("heading", { level: 3 }).nth(index),
						`the Activity in place ${index + 1}`,
					).toHaveText(item.title);
				}
				await expect(serviceCard.getByText(SUMMARY, { exact: true })).toBeVisible();
				await expect(activityCard.getByText(SUMMARY, { exact: true })).toHaveCount(0);
				if ([320, 375, 1440].includes(width)) {
					await expectNoAxeViolations(page, `Homepage ${width}`);
					await page.goto("/");
					await expectVisibleFocusOnEveryStop(page, `Homepage ${width}`);
					await page.screenshot({
						path: testInfo.outputPath(`Homepage-${width}.png`),
						fullPage: true,
					});
				}
				await expectNoHorizontalScroll(page, "Homepage cards");
				// Each card with the part of it a citizen points at: a drawing, a picture or its tile, a
				// date, a title.
				for (const [fixture, card, part, path] of [
					[service, serviceCard, drawingOf(serviceCard), "/services/"],
					[activity, activityCard, activityCard.locator("svg.lucide-camera"), "/activities/"],
					[news, leadNews, leadNews.locator("svg.lucide-newspaper"), "/news/"],
					[pictureEntries.news!, newsRow, newsRow.locator("img"), "/news/"],
					[announcement, announcementRow, announcementRow.locator("time"), "/announcements/"],
					[health, healthCard, healthCard.getByRole("heading", { level: 3 }), "/health/content/"],
					[
						pictureEntries.health_content!,
						pictureHealthCard,
						pictureHealthCard.getByRole("heading", { level: 3 }),
						"/health/content/",
					],
				] as const) {
					const destination = `${path}${fixture.slug}`;
					await page.goto("/");
					await clickCardSurface(page, part);
					await expectCardDestination(page, destination, fixture);
					await page.goto("/");
					const link = card.getByRole("link", { name: fixture.title, exact: true });
					await link.focus();
					await link.press("Enter");
					await expectCardDestination(page, destination, fixture);
					await page.goto("/");
					await pressLowerCorner(page, card, "the card");
					await expectCardDestination(page, destination, fixture);
				}
				await page.goto("/");
				const pictureCard = activities
					.getByRole("article")
					.filter({ hasText: extraActivities[0].title });
				await expectImageLoaded(pictureCard.locator("img"), "Homepage Activity picture");
				await clickCardSurface(page, pictureCard.locator("img"));
				await expectCardDestination(
					page,
					`/activities/${extraActivities[0].slug}`,
					extraActivities[0],
				);
			},
		);
	});
}

/**
 * The News lists and the Activities list show their newest item in the hero's card, and the others
 * as cards with a picture. The suite's newest of each has no picture, so its card in the hero is
 * its words.
 */
const heroLists = [
	["/news", "news", () => news],
	["/news/health", "news", () => news],
	["/activities", "activities", () => activity],
] as const;

for (const width of [375, 1440]) {
	for (const [list, collection, newest] of heroLists) {
		test(`the hero's card and a card under it on ${list} each open by one link from its date, its picture or its title, its lower corner and Enter, the lower card's named by its title, at ${width} px`, async ({
			page,
		}) => {
			test.setTimeout(120_000);
			await page.setViewportSize({ width, height: 900 });
			const inHero = page.getByTestId("page-hero").getByRole("article");
			const pictured = pictureEntries[collection]!;
			for (const [fixture, parts] of [
				[pictured, ["img", "time"]],
				[newest(), ["h2", "time"]],
			] as const) {
				const path = `/${collection}/${fixture.slug}`;
				const card = listedItem(page, fixture.title);
				for (const part of parts) {
					await page.goto(list);
					await clickCardSurface(page, card.locator(part));
					await expectCardDestination(page, path, fixture);
				}
				await expectLowerCornerAndEnter(page, list, card, fixture, path);
			}
			await page.goto(list);
			const small = listedItem(page, pictured.title);
			const asH3 = await small.getByRole("heading", { level: 3, name: pictured.title }).count();
			await expectWholeCardLink(page, small, pictured.title, asH3 ? 3 : 2);
			expect({
				inHero: (await inHero.getByRole("heading").allTextContents()).map((text) => text.trim()),
				links: await inHero.getByRole("link").count(),
				small: asH3,
			}).toEqual({ inHero: [newest().title], links: 1, small: 1 });
		});
	}
}

/** The Health Content list shows its items as text cards, with no picture. */
for (const width of [375, 1440]) {
	test(`a text card of /health/content opens by one link named by its title from its Health Topic's line, its title, its summary, its lower corner and Enter, at ${width} px`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 900 });
		const list = "/health/content";
		const fixture = pictureEntries.health_content!;
		const path = `${list}/${fixture.slug}`;
		const card = listedItem(page, fixture.title);
		for (const part of [
			card.locator("time"),
			card.getByRole("heading", { level: 2 }),
			card.getByText(SUMMARY, { exact: true }),
		]) {
			await page.goto(list);
			await clickCardSurface(page, part);
			await expectCardDestination(page, path, fixture);
		}
		await expectLowerCornerAndEnter(page, list, card, fixture, path);
		await page.goto(list);
		await expectWholeCardLink(page, card, fixture.title, 2);
		expect(await card.locator("img, svg").count(), "no picture, though the item has one").toBe(0);
	});
}

/** The Announcements list shows its items as date-tile rows in one panel. */
for (const width of [375, 1440]) {
	test(`a row of /announcements opens by one link named by its title from its date tile, its type, its title, its state, its lower corner and Enter, at ${width} px`, async ({
		page,
	}) => {
		test.setTimeout(90_000);
		await page.setViewportSize({ width, height: 900 });
		const list = "/announcements";
		const path = `${list}/${datedAnnouncement.slug}`;
		const row = listedItem(page, datedAnnouncement.title);
		for (const part of [
			row.locator("time").first(),
			row.getByText("ประกาศทั่วไป", { exact: true }),
			row.getByRole("heading", { level: 2 }),
			row.getByText("เปิดอยู่", { exact: true }),
		]) {
			await page.goto(list);
			await clickCardSurface(page, part);
			await expectCardDestination(page, path, datedAnnouncement);
		}
		await expectLowerCornerAndEnter(page, list, row, datedAnnouncement, path);
		await page.goto(list);
		await expectWholeCardLink(page, row, datedAnnouncement.title, 2);
	});
}

test("native modified click opens a card in a new tab", async ({ page }) => {
	for (const [list, fixture, path] of [
		["/services", service, `/services/${service.slug}`],
		["/news", news, `/news/${news.slug}`],
		["/news/health", news, `/news/${news.slug}`],
		["/health/content", health, `/health/content/${health.slug}`],
		["/activities", activity, `/activities/${activity.slug}`],
		["/announcements", announcement, `/announcements/${announcement.slug}`],
	] as const) {
		await page.goto(list);
		const link = listedItem(page, fixture.title).getByRole("link");
		const [opened] = await Promise.all([
			page.context().waitForEvent("page"),
			link.click({ modifiers: ["ControlOrMeta"] }),
		]);
		try {
			await expectCardDestination(opened, path, fixture);
			await expect(page).toHaveURL(list);
		} finally {
			await opened.close();
		}
	}
});

test.describe("native navigation without JavaScript", () => {
	test.use({ javaScriptEnabled: false });
	test("a Service card opens by its drawing and its keyboard, and the Homepage's cards from their lower corner", async ({
		page,
	}) => {
		const path = `/services/${service.slug}`;
		const listed = listedItem(page, service.title);
		await page.goto("/services");
		await clickCardSurface(page, drawingOf(listed));
		await expectCardDestination(page, path, service);
		await page.goto("/services");
		await listed.getByRole("link", { name: service.title, exact: true }).press("Enter");
		await expectCardDestination(page, path, service);
		await withHomepageMenus(
			admin,
			{ services: [pickedMenuItem("services", service)] },
			async () => {
				for (const [fixture, heading, path] of [
					[service, HOMEPAGE_HEADINGS.services, `/services/${service.slug}`],
					[activity, HOMEPAGE_HEADINGS.activities, `/activities/${activity.slug}`],
				] as const) {
					await page.goto("/");
					const card = homepageSection(page, heading)
						.getByRole("article")
						.filter({ hasText: fixture.title });
					await pressLowerCorner(page, card, "the card");
					await expectCardDestination(page, path, fixture);
				}
			},
		);
	});
});

/**
 * Fail unless a press on `card`'s lower corner, and Enter on its link, each open `fixture` at
 * `path`, from the page at `list`.
 */
async function expectLowerCornerAndEnter(
	page: Page,
	list: string,
	card: Locator,
	fixture: DraftFixture,
	path: string,
) {
	await page.goto(list);
	await pressLowerCorner(page, card, "the card");
	await expectCardDestination(page, path, fixture);
	await page.goto(list);
	await card.getByRole("link").press("Enter");
	await expectCardDestination(page, path, fixture);
}

test("a picture whose size EmDash could not record keeps to a person's circle in the Homepage's strip, and to the 4:5 frame of their card in the Leadership page's hero and on the Personnel page (#696 retro, #713)", async ({
	page,
}) => {
	const borrowed = new BorrowedEntries();
	try {
		await borrowPersonnel(admin, borrowed);
		const person = await createSyntheticPerson(admin, "ภาพไม่มีขนาด", {
			leadership_order: 1,
			profile_image: await unsizedPicture(admin, page),
		});
		await publishEntryAt(admin, "personnel", person.id);
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const width of [1440, 320]) {
			await page.setViewportSize({ width, height: 900 });
			const hero = fluid(width, 120, 0.15, 176);
			for (const [path, box] of [
				["/", [64, 64]],
				["/about/leadership", [hero, hero * 1.25]],
				["/about/personnel", [84, 105]],
			] as const) {
				await page.goto(path);
				const where = `${path} at ${width} px`;
				const picture = page.getByRole("main").getByTestId("person-picture").locator("img");
				await expectImageLoaded(picture, where);
				await expect(picture, `${where}: no size recorded`).not.toHaveAttribute("width");
				// A frame may take its height from the picture, so the picture is read by itself.
				const { width: wide, height } = await boxOf(picture, where);
				seen[where] = [Math.round(wide), Math.round(height)];
				expected[where] = box.map(Math.round);
			}
		}
		expect(seen).toEqual(expected);
	} finally {
		await borrowed.giveBack(admin);
	}
});
