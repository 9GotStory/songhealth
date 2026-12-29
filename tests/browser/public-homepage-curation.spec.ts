// The Homepage's curated sections (#65; spec #51 "Homepage (`04`, Figma order)", approved Q11;
// `04` §5, §6, §10.1 and §17; docs/design/homepage-concept-v1.md §3, §5 and §10).
//
// Staff curate three native menus, and a citizen opening / sees:
//
// - the Featured card in the hero (Feature 021 #694; spec #692 "The Homepage"): the first item of
//   the Featured menu that is published content of a kind that can be Featured, as a white card
//   with "เรื่องเด่น", the date its list shows it by, its title, "อ่านรายละเอียด" and its whole
//   picture, the whole card a link to it. One without a picture is its words alone, across the
//   card's whole width (Product Owner, 2026-12-27: #694 comment 8110346911). A closed Announcement
//   is not Featured. With no such item the hero shows no card. The Featured item is not repeated in
//   Latest News or among the current Announcements. The picture shows whole, a landscape banner
//   and a portrait One Page alike (Feature 006 #146; spec #144 "Homepage (`04`)"), and a title
//   that keeps a long word whole stays inside the card. The hero's layout is in
//   public-homepage.spec.ts;
// - the Frequently Used Services (Feature 021 #695; spec #692 "Service card"): the published
//   Services of their menu, in menu order, at most 6, each a card in one of six tints in turn, with
//   a wave, the drawing of the icon name staff chose or the standard one, the name, the whole
//   summary and arrow-right, one link named by the name, and บริการทั้งหมด to /services. They go
//   three to a row from 1,024 px, two from 640 px and one below; four go two to a row;
// - Quick Access (Feature 021 #695): up to 4 items of its menu, in menu order, each to a page of
//   the site, a published entry or another website, each a tile with the drawing of where it leads
//   and its label alone. One to a row below 640 px and three from it; two go two to a row, and four
//   two to a row and four from 1,024 px. One that leaves the site shows arrow-up-right and says so
//   to assistive technology.
//
// An item whose entry is a draft, unpublished or trashed is skipped, so unpublishing an entry takes
// it off the Homepage without a menu edit. So is an item of another kind, and a Quick Access item
// that leads nowhere.
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness (third-party request guard, axe with the WCAG 2.2 AA tag set). Each test sets the menus
// it reads through the native menu API and puts back what they held (cms.helpers.ts
// withHomepageMenus). Fixtures are synthetic entries and pictures, removed afterwards. A test that
// needs its News to be the newest publishes it after every earlier test's fixtures.

import type { Locator, Page } from "@playwright/test";

import {
	SYNTHETIC_FIXTURE_MARK,
	createSyntheticDocument,
	createSyntheticDraft,
	createSyntheticHealthReport,
	createSyntheticHealthService,
	createSyntheticService,
	devAdminActor,
	gradientPng,
	ONE_PAGE_SIZE,
	pickedMenuItem,
	portableTextBlock,
	publishEntryAt,
	removeSuiteFixtures,
	trashEntry,
	unpublishEntry,
	uploadSyntheticPicture,
	withHomepageMenus,
	withOfficeContact,
	type CmsActor,
	type DraftFields,
	type DraftFixture,
} from "./cms.helpers";
import {
	DESKTOP_VIEWPORT,
	HOMEPAGE_HEADINGS,
	HOMEPAGE_HEADLINE,
	MOBILE_VIEWPORT,
	PHONE_VIEWPORT,
	expect,
	expectAccessibleAtEachWidth,
	expectFocusRingWhole,
	expectImageLoaded,
	expectLiftsAlike,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	boxOf,
	expectPictureWhole,
	expectRisesUnderPointer,
	expectVisibleFocusOnEveryStop,
	expectVisuallyHidden,
	homepageSection,
	itemsPerRow,
	linkFacts,
	occurrencesOf,
	pressInside,
	searchPill,
	siteTitleParts,
	test,
	TEXT_SPACING,
	thaiDate,
	tokenColor,
	tokenShadow,
} from "./public.helpers";

/** The Featured card's label, over its date and its title (spec #692 "The hero (every page)"). */
const FEATURED_LABEL = "เรื่องเด่น";
/** A close date long past, on any calendar. */
const CLOSED_AT = "2026-01-31T10:00:00.000Z";

let admin: CmsActor;
/** The site's origin, the one the runtime's EMDASH_SITE_URL gives. */
let origin: string;
/** The site title the settings name, the page's H1. */
let siteTitle: string;

/** Thai names of each kind of content, for the fixtures' titles. */
const KIND = {
	news: "ข่าว",
	announcements: "ประกาศ",
	health_content: "ความรู้สุขภาพ",
} as const;

/** A synthetic draft of `collection`. Its title is unique, so the page shows it or does not. */
const create = (collection: keyof typeof KIND, label: string, fields?: DraftFields) =>
	createSyntheticDraft(admin, collection, KIND[collection], label, fields);

/** Publish fixtures now, in order. */
async function publish(collection: string, ...fixtures: DraftFixture[]): Promise<void> {
	for (const fixture of fixtures) await publishEntryAt(admin, collection, fixture.id);
}

/** The Featured card, named by the Featured item's title. */
function featuredCard(page: Page, fixture: DraftFixture) {
	return homepageSection(page, fixture.title);
}

/** The words that end the Featured card, by which it says where it leads. */
const FEATURED_GO = "อ่านรายละเอียด";

/** The Featured picture in `card`. */
function featuredPicture(card: Locator) {
	return card.locator("img");
}

/** The hero's headline. */
function headline(page: Page) {
	return homepageSection(page, HOMEPAGE_HEADLINE).getByText(HOMEPAGE_HEADLINE, { exact: true });
}

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
	origin = admin.baseUrl;
	({ siteTitle } = await siteTitleParts(admin));
});

test.afterAll(() => removeSuiteFixtures(admin));

test("Featured shows the first menu item that is published content of a Featured kind as a card: เรื่องเด่น with its date, its title and its picture, the whole card a link to it", async ({
	page,
}) => {
	const summary = `${SYNTHETIC_FIXTURE_MARK} สรุปเรื่องเด่น ${crypto.randomUUID().slice(0, 6)}`;
	const draft = await create("news", "featured-draft");
	const trashed = await create("news", "featured-trashed");
	const document = await createSyntheticDocument(admin, "featured-wrong-kind");
	const featured = await create("news", "featured", {
		data: {
			summary,
			featured_image: {
				id: await uploadSyntheticPicture(
					admin,
					`${SYNTHETIC_FIXTURE_MARK} ภาพเรื่องเด่น`,
					gradientPng("#0b6b57", "#f2d17a"),
				),
			},
		},
	});
	await publish("news", trashed);
	const publishedAt = await publishEntryAt(admin, "news", featured.id);
	await publish("documents", document);
	expect((await trashEntry(admin, "news", trashed.id)).ok, "trash").toBe(true);

	await withHomepageMenus(
		admin,
		{
			featured: [
				pickedMenuItem("news", draft),
				pickedMenuItem("news", trashed),
				pickedMenuItem("documents", document),
				pickedMenuItem("news", featured),
			],
		},
		async () => {
			await page.goto("/");
			await expect(page.getByRole("heading", { level: 1 })).toHaveText(siteTitle);
			const shown = featuredCard(page, featured);
			await expect(shown.getByRole("heading", { level: 2 })).toHaveText(featured.title);
			await expectImageLoaded(featuredPicture(shown), "the Featured picture");
			for (const hidden of [draft, trashed, document]) {
				await expect(page.getByRole("main"), hidden.title).not.toContainText(hidden.title);
			}
			await expectVisuallyHidden(page.getByRole("heading", { level: 1 }), "the site title");
			await expect(headline(page)).toBeVisible();
			await expect(shown.getByText(FEATURED_LABEL, { exact: true })).toBeVisible();
			await expect(shown.getByText(thaiDate(publishedAt), { exact: true })).toBeVisible();
			await expect(shown.getByText(FEATURED_GO, { exact: true })).toBeVisible();
			await expect(shown.getByRole("link")).toHaveAccessibleName(
				`${FEATURED_LABEL} ${thaiDate(publishedAt)} ${featured.title} ${FEATURED_GO}`,
			);
			await expect(shown.getByRole("link")).toHaveAttribute("href", `/news/${featured.slug}`);
			await expect(shown, "the card leaves the summary to the item's page").not.toContainText(
				summary,
			);
		},
	);
});

test("the Featured picture shows whole inside the card, a landscape banner and a portrait One Page alike, at 375 and 1440 px, and the title names the item", async ({
	page,
}) => {
	const pictures = {
		landscape: gradientPng("#0b6b57", "#f2d17a"),
		portrait: gradientPng("#123c33", "#bae0cf", ONE_PAGE_SIZE),
	};
	for (const [shape, png] of Object.entries(pictures)) {
		const alt = `${SYNTHETIC_FIXTURE_MARK} ภาพเรื่องเด่น ${shape}`;
		const featured = await create("news", `featured-${shape}`, {
			data: { featured_image: { id: await uploadSyntheticPicture(admin, alt, png) } },
		});
		await publish("news", featured);
		await withHomepageMenus(admin, { featured: [pickedMenuItem("news", featured)] }, async () => {
			for (const viewport of [PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
				const label = `the ${shape} Featured picture at ${viewport.width} px`;
				await page.setViewportSize(viewport);
				await page.goto("/");
				const shown = featuredCard(page, featured);
				await expect(shown.getByRole("heading", { level: 2 }), label).toHaveText(featured.title);
				await expectPictureWhole(featuredPicture(shown), label);
				// The card holds the picture: neither a banner nor a One Page reaches past its edges.
				const card = await boxOf(shown.getByRole("link"), `${label}: the card`);
				const picture = await boxOf(featuredPicture(shown), label);
				expect(picture.x, `${label}: inside the card's left edge`).toBeGreaterThanOrEqual(card.x);
				expect(
					picture.x + picture.width,
					`${label}: inside the card's right edge`,
				).toBeLessThanOrEqual(card.x + card.width);
			}
		});
	}
});

/**
 * Where the card is narrowest: on the smallest phone, from 640 px, where its picture first stands
 * beside its words, and from 1,024 px, where the card itself first stands beside the headline.
 */
const NARROW_CARD_WIDTHS = [320, 328, 639, 640, 648, 656, 664, 672, 1024, 1032, 1040, 1048, 1056];

test("where the card is narrowest, on the smallest phone and from 640 and 1,024 px, a Featured title keeps ความดันโลหิตสูง whole, inside its card", async ({
	page,
}) => {
	// The longest listed word, which a line keeps whole (src/lib/thai-title.ts), in the card at its
	// narrowest (#146 comment 6625101174).
	const alt = `${SYNTHETIC_FIXTURE_MARK} ภาพเรื่องเด่น`;
	const featured = await create("news", "ความดันโลหิตสูง", {
		data: {
			featured_image: {
				id: await uploadSyntheticPicture(admin, alt, gradientPng("#0b6b57", "#f2d17a")),
			},
		},
	});
	await publish("news", featured);
	await withHomepageMenus(admin, { featured: [pickedMenuItem("news", featured)] }, async () => {
		await page.goto("/");
		const title = featuredCard(page, featured).getByRole("heading", { level: 2 });
		await expect(title).toHaveText(featured.title);
		const misplaced: string[] = [];
		for (const width of NARROW_CARD_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			const { found, split, outside } = await occurrencesOf(title, "ความดันโลหิตสูง");
			if (found !== 1 || split > 0 || outside > 0) {
				misplaced.push(`at ${width} px: found ${found}, split ${split}, outside ${outside}`);
			}
		}
		expect(misplaced, "ความดันโลหิตสูง in the Featured title").toEqual([]);
	});
});

test("a Featured Announcement is left out of its own group of the Announcements before the group's three are counted, in รับสมัครงานและประกาศทั่วไป and in จัดซื้อจัดจ้าง alike", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [group, category, month] of [
		["รับสมัครงานและประกาศทั่วไป", "recruitment", "03"],
		["จัดซื้อจัดจ้าง", "procurement", "04"],
	] as const) {
		const items: DraftFixture[] = [];
		for (const day of [4, 3, 2, 1]) {
			const item = await create("announcements", `${category}-${day}`, {
				data: { announcement_at: `2036-${month}-0${day}T03:00:00.000Z` },
				taxonomies: { announcement_type: [category] },
			});
			await publish("announcements", item);
			items.push(item);
		}
		const [first, featured, ...later] = items;
		await withHomepageMenus(
			admin,
			{ featured: [pickedMenuItem("announcements", featured)] },
			async () => {
				await page.goto("/");
				await expect(featuredCard(page, featured)).toBeVisible();
				seen[group] = await homepageSection(page, HOMEPAGE_HEADINGS.announcements)
					.getByTestId("announcement-group")
					.filter({ has: page.getByRole("heading", { level: 3, name: group, exact: true }) })
					.getByRole("article")
					.getByRole("heading", { level: 4 })
					.allTextContents();
				expected[group] = [first, ...later].map(({ title }) => title);
			},
		);
	}
	expect(seen).toEqual(expected);
});

test("an Announcement without a picture is Featured as its words alone across the card, with its announcement date, is not repeated among the current Announcements, and its Thai address opens it", async ({
	page,
}) => {
	const ending = "ท้ายรายละเอียด";
	const announcedAt = "2026-09-24T03:00:00.000Z";
	const announcement = await create("announcements", "เรื่องเด่น", {
		data: {
			announcement_at: announcedAt,
			details: [portableTextBlock(`${SYNTHETIC_FIXTURE_MARK} เปิดรับสมัคร ${ending}`)],
		},
	});
	await publish("announcements", announcement);

	await withHomepageMenus(
		admin,
		{ featured: [pickedMenuItem("announcements", announcement)] },
		async () => {
			await page.goto("/");
			const shown = featuredCard(page, announcement);
			await expect(shown.getByRole("heading", { level: 2 })).toHaveText(announcement.title);
			await expect(shown.getByText(FEATURED_LABEL, { exact: true })).toBeVisible();
			await expect(shown.getByText(FEATURED_GO, { exact: true })).toBeVisible();
			await expect(shown.locator("img")).toHaveCount(0);
			// The newest current Announcement, so the Announcements section would lead with it.
			await expect(
				homepageSection(page, HOMEPAGE_HEADINGS.announcements).getByRole("link", {
					name: announcement.title,
				}),
			).toHaveCount(0);
			await expect(
				shown.getByText(thaiDate(announcedAt), { exact: true }),
				"the date the Announcements list shows it by, not its publication",
			).toBeVisible();
			await expect(shown, "the card leaves the details out").not.toContainText(ending);
			// The words take the card's whole width, its padding aside.
			const wordsShare = await shown.getByRole("heading", { level: 2 }).evaluate((title) => {
				const words = title.parentElement!.getBoundingClientRect().width;
				return words / title.closest("a")!.getBoundingClientRect().width;
			});
			expect(wordsShare, "the words' share of the card's width").toBeGreaterThan(0.8);
			await expectAccessibleAtEachWidth(page, "/ with a Featured item without a picture");
			await page.setViewportSize(MOBILE_VIEWPORT);
			await expectNoHorizontalScroll(page, "/ with a Featured item without a picture");
			await page.setViewportSize(DESKTOP_VIEWPORT);
			const link = shown.getByRole("link", { name: announcement.title });
			await expect(link).toHaveAttribute(
				"href",
				`/announcements/${encodeURIComponent(announcement.slug)}`,
			);
			await link.click();
			await expect(page.getByRole("heading", { level: 1 })).toHaveText(announcement.title);
		},
	);
});

test("a Featured Service shows เรื่องเด่น without a date", async ({ page }) => {
	const service = await createSyntheticService(admin, "featured-undated");
	await publish("services", service);
	await withHomepageMenus(admin, { featured: [pickedMenuItem("services", service)] }, async () => {
		await page.goto("/");
		const shown = featuredCard(page, service);
		await expect(shown.getByRole("heading", { level: 2 })).toHaveText(service.title);
		await expect(shown.getByText(FEATURED_LABEL, { exact: true })).toBeVisible();
		await expect(shown.getByRole("time")).toHaveCount(0);
	});
});

/**
 * Fail when `surface` moves under the pointer or on `link`'s focus with reduced motion preferred.
 */
async function expectKeepsItsPlace(page: Page, card: Locator, surface: Locator, link: Locator) {
	await page.emulateMedia({ reducedMotion: "reduce" });
	// Its place on the page, which a scroll leaves as it is.
	const top = () =>
		surface.evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
	const rest = await top();
	const places: Record<string, number> = {};
	await card.hover();
	await page.waitForTimeout(400);
	places.pointer = Math.round(rest - (await top()));
	await page.mouse.move(0, 0);
	// A key first, so the focus is the keyboard's.
	await page.keyboard.press("Tab");
	await link.focus();
	await page.waitForTimeout(400);
	places.focus = Math.round(rest - (await top()));
	expect(places, "how far the card has risen with reduced motion preferred").toEqual({
		pointer: 0,
		focus: 0,
	});
}

test("the Featured card rises 4 px under the pointer and while it has focus, its focus ring with it, a press on the strip it left opens the item, and it keeps its place with reduced motion preferred", async ({
	page,
}) => {
	const featured = await create("news", "hover-featured");
	await publish("news", featured);
	await withHomepageMenus(admin, { featured: [pickedMenuItem("news", featured)] }, async () => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto("/");
		const card = featuredCard(page, featured).getByRole("link");
		const surface = card.getByTestId("hero-card-surface");
		const place = await boxOf(card, "the card's place");
		// The card comes just after the search in the keyboard's order.
		await searchPill(page).button.focus();
		await page.keyboard.press("Tab");
		await expect(card).toBeFocused();
		await expect
			.poll(async () => (await boxOf(surface, "the card's surface")).y, {
				message: "the focused card has risen 4 px",
			})
			.toBeCloseTo(place.y - 4, 0);
		// The ring is the link's: a surface that rose inside it would cover the ring's upper side. The
		// pointer over the focused card moves neither.
		const lift = async () =>
			(await boxOf(card, "the ring's box")).y - (await boxOf(surface, "the card's surface")).y;
		expect.soft(await lift(), "the ring's box against the risen card").toBeCloseTo(0, 0);
		await card.hover();
		await page.waitForTimeout(400);
		expect.soft(await lift(), "the same with the pointer over it").toBeCloseTo(0, 0);
		await page.mouse.move(0, 0);
		await card.evaluate((link) => (link as HTMLElement).blur());
		await expect
			.poll(async () => (await boxOf(surface, "the card's surface")).y)
			.toBeCloseTo(place.y, 0);
		await expectRisesUnderPointer(page, card, surface, 4);
		await expect(page).toHaveURL(`/news/${featured.slug}`);
		await page.goto("/");
		await expectKeepsItsPlace(page, card, surface, card);
	});
});

test("with nothing in the Featured menu to show, the hero shows its headline alone, with no card", async ({
	page,
}) => {
	const draft = await create("news", "band-draft");
	const facility = await createSyntheticHealthService(admin, "band-wrong-kind");
	await publish("health_services", facility);

	await withHomepageMenus(
		admin,
		{
			featured: [
				pickedMenuItem("news", draft),
				pickedMenuItem("health_services", facility),
				{ label: "เอกสารเผยแพร่", url: "/documents" },
			],
		},
		async () => {
			await page.goto("/");
			await expect(page.getByRole("heading", { level: 1 })).toHaveText(siteTitle);
			const shown = homepageSection(page, HOMEPAGE_HEADLINE);
			await expectVisuallyHidden(page.getByRole("heading", { level: 1 }), "the site title");
			await expect(headline(page)).toBeVisible();
			await expect(shown.getByText(FEATURED_LABEL)).toHaveCount(0);
			await expect(shown.getByRole("link")).toHaveCount(0);
			await expect(shown.getByRole("heading", { level: 2 })).toHaveCount(0);
		},
	);
});

test("a closed Announcement is not Featured, and the next item in the menu is", async ({
	page,
}) => {
	const closed = await create("announcements", "featured-closed", {
		data: { closes_at: CLOSED_AT },
	});
	const service = await createSyntheticService(admin, "featured-after-closed");
	await publish("announcements", closed);
	await publish("services", service);

	await withHomepageMenus(
		admin,
		{
			featured: [pickedMenuItem("announcements", closed), pickedMenuItem("services", service)],
		},
		async () => {
			await page.goto("/");
			await expect(featuredCard(page, service).getByRole("heading", { level: 2 })).toHaveText(
				service.title,
			);
			await expect(page.getByRole("main")).not.toContainText(closed.title);
		},
	);
});

test("unpublishing the Featured entry takes it off the Homepage without a menu edit, and the hero shows its headline alone", async ({
	page,
}) => {
	const report = await createSyntheticHealthReport(admin, "featured-then-unpublished", {
		data: { summary: `${SYNTHETIC_FIXTURE_MARK} สรุปรายงานสุขภาพ` },
	});
	await publish("health_reports", report);

	await withHomepageMenus(
		admin,
		{ featured: [pickedMenuItem("health_reports", report)] },
		async () => {
			await page.goto("/");
			await expect(featuredCard(page, report).getByRole("heading", { level: 2 })).toHaveText(
				report.title,
			);

			expect((await unpublishEntry(admin, "health_reports", report.id)).ok, "unpublish").toBe(true);
			await page.goto("/");
			await expect(page.getByRole("main")).not.toContainText(report.title);
			await expect(headline(page)).toBeVisible();
		},
	);
});

test("the Featured News is not repeated in Latest News, which still shows five: the next five newest News", async ({
	page,
}) => {
	const older: DraftFixture[] = [];
	for (const label of ["sixth-newest", "fifth-newest", "fourth-newest", "third-newest"]) {
		older.unshift(await create("news", label));
		await publish("news", older[0]);
	}
	const next = await create("news", "next-newest");
	const featured = await create("news", "featured-newest");
	await publish("news", next, featured);

	await withHomepageMenus(admin, { featured: [pickedMenuItem("news", featured)] }, async () => {
		await page.goto("/");
		await expect(featuredCard(page, featured).getByRole("heading", { level: 2 })).toHaveText(
			featured.title,
		);
		const news = homepageSection(page, HOMEPAGE_HEADINGS.news);
		await expect(news.getByRole("article").getByRole("heading", { level: 3 })).toHaveText(
			[next, ...older].map(({ title }) => title),
		);
		await expect(news).not.toContainText(featured.title);
	});
});

test("the hero shows no telephone number and no hours, with or without a Featured card", async ({
	page,
}) => {
	const telephone = "054 591 234";
	// The mark lets the residue count find these values if the test leaves them (#316 retro).
	const hours = `จันทร์–ศุกร์ 08:30–16:30 น. ${SYNTHETIC_FIXTURE_MARK}`;
	const featured = await create("news", "hero-without-contact");
	await publish("news", featured);
	await withOfficeContact(admin, { telephone, opening_hours: hours }, {}, async () => {
		for (const menu of [[pickedMenuItem("news", featured)], []]) {
			await withHomepageMenus(admin, { featured: menu }, async () => {
				await page.goto("/");
				await expect(page.getByRole("main"), "the Contact Summary").toContainText(telephone);
				const shown = homepageSection(page, HOMEPAGE_HEADLINE);
				await expect(shown).toBeVisible();
				await expect(shown).not.toContainText(telephone);
				await expect(shown).not.toContainText(hours);
			});
		}
	});
});

test("the Frequently Used Services are the menu's published Services, in menu order, at most 6, each a card with its name and summary, one link named by the name alone", async ({
	page,
}) => {
	const summary = `${SYNTHETIC_FIXTURE_MARK} สรุปบริการที่ใช้บ่อย`;
	const services: DraftFixture[] = [];
	for (let index = 1; index <= 7; index++) {
		services.push(
			await createSyntheticService(admin, `frequent-${index}`, {
				data: index === 1 ? { summary } : {},
			}),
		);
	}
	const draft = await createSyntheticService(admin, "frequent-draft");
	const trashed = await createSyntheticService(admin, "frequent-trashed");
	const news = await create("news", "frequent-wrong-kind");
	await publish("services", ...services, trashed);
	await publish("news", news);
	expect((await trashEntry(admin, "services", trashed.id)).ok, "trash").toBe(true);
	const [first, second, ...others] = services;
	const seventh = others.pop()!;

	await withHomepageMenus(
		admin,
		{
			services: [
				pickedMenuItem("services", first),
				pickedMenuItem("news", news),
				pickedMenuItem("services", draft),
				pickedMenuItem("services", second),
				pickedMenuItem("services", trashed),
				...[...others, seventh].map((service) => pickedMenuItem("services", service)),
			],
		},
		async () => {
			await page.goto("/");
			const frequent = homepageSection(page, HOMEPAGE_HEADINGS.services);
			const shown = [first, second, ...others];
			await expect(frequent.getByRole("heading", { level: 3 })).toHaveText(
				shown.map(({ title }) => title),
			);
			for (const service of shown) {
				await expect(
					frequent.getByRole("link", { name: service.title, exact: true }),
				).toHaveAttribute("href", `/services/${service.slug}`);
			}
			const cards = frequent.getByRole("article");
			await expect(cards.getByRole("link"), "one link a card").toHaveCount(6);
			await expect(cards.first().getByText(summary)).toBeVisible();
			await expect(cards.nth(1).locator("p"), "a card without a summary").toHaveCount(0);
			await expect(
				frequent.getByRole("link", { name: "บริการทั้งหมด", exact: true }),
			).toHaveAttribute("href", "/services");
			for (const hidden of [seventh, draft, trashed, news]) {
				await expect(frequent, hidden.title).not.toContainText(hidden.title);
			}
		},
	);
});

/**
 * How many Service cards sit in each row from 1,024 px and from 640 px, by how many Services show
 * (spec #692 "The Homepage"). Four comes last: it is the count that goes two to a row where the
 * others go three.
 */
const SERVICE_ROWS = [
	[6, [3, 3], [2, 2, 2]],
	[5, [3, 2], [2, 2, 1]],
	[3, [3], [2, 1]],
	[4, [2, 2], [2, 2]],
] as const;

test("the Service cards go three to a row from 1,024 px, two from 640 px and one below, and four go two to a row from 640 px with no empty cell, each with its whole summary at every width", async ({
	page,
}) => {
	const summary = `${SYNTHETIC_FIXTURE_MARK} สรุปบริการในแถวที่ยาวกว่าสามบรรทัดของการ์ด เพื่อให้ผู้อ่านเห็นครบทุกคำที่เจ้าหน้าที่เขียนไว้ ไม่ว่าหน้าจอจะกว้างหรือแคบเพียงใดก็ตาม`;
	const services: DraftFixture[] = [];
	for (let index = 1; index <= 6; index++) {
		services.push(await createSyntheticService(admin, `rows-${index}`, { data: { summary } }));
	}
	await publish("services", ...services);
	/** Whether each card's summary shows, and shows every line it takes. */
	const summaries: Record<string, unknown> = {};
	for (const [count, fromDesktop, fromTablet] of SERVICE_ROWS) {
		const menu = services.slice(0, count).map((service) => pickedMenuItem("services", service));
		await withHomepageMenus(admin, { services: menu }, async () => {
			await page.goto("/");
			const frequent = homepageSection(page, HOMEPAGE_HEADINGS.services);
			const cards = frequent.getByRole("listitem");
			await expect(cards).toHaveCount(count);
			for (const [width, rows] of [
				[1440, fromDesktop],
				[1024, fromDesktop],
				[1023, fromTablet],
				[640, fromTablet],
				[639, services.slice(0, count).map(() => 1)],
				[320, services.slice(0, count).map(() => 1)],
			] as const) {
				await page.setViewportSize({ width, height: 900 });
				expect(await itemsPerRow(cards), `${count} Services at ${width} px`).toEqual([...rows]);
				const list = await boxOf(frequent.getByRole("list"), `the Services at ${width} px`);
				const ending = await boxOf(
					cards.nth(rows[0] - 1),
					`the first row's last card of ${count} at ${width} px`,
				);
				expect(
					ending.x + ending.width,
					`the first row of ${count} Services fills the grid at ${width} px`,
				).toBeCloseTo(list.x + list.width, 0);
				summaries[`${count} at ${width}`] = await cards.evaluateAll((items) =>
					items.every((item) => {
						const text = item.querySelector("p");
						return (
							text !== null && text.checkVisibility() && text.scrollHeight <= text.clientHeight + 1
						);
					}),
				);
			}
		});
	}
	expect(summaries, "the cards' summaries").toEqual(
		Object.fromEntries(Object.keys(summaries).map((where) => [where, true])),
	);
});

test("a Service card shows the drawing of the icon name staff chose, or the standard one without a choice, out of assistive technology's reach, and arrow-right", async ({
	page,
}) => {
	// Staff choose an icon by the Thai name of its picture (#248 comment 6826430670). Every name's
	// drawing is in tests/node/public-drawing-choice.test.ts.
	const chosen = [
		[undefined, "care"],
		["หลอดไฟ", "bulb"],
		["เข็มฉีดยา", "syringe"],
	] as const;
	const services: DraftFixture[] = [];
	for (const [icon, drawing] of chosen) {
		services.push(
			await createSyntheticService(admin, `drawing-${drawing}`, { data: icon ? { icon } : {} }),
		);
	}
	await publish("services", ...services);
	const menu = services.map((service) => pickedMenuItem("services", service));
	await withHomepageMenus(admin, { services: menu }, async () => {
		await page.goto("/");
		const cards = homepageSection(page, HOMEPAGE_HEADINGS.services).getByRole("article");
		await expect(cards).toHaveCount(chosen.length);
		const seen = await cards.evaluateAll((articles) =>
			articles.map((article) => ({
				drawings: [...article.querySelectorAll('[data-testid^="drawing-"]')].map((drawing) =>
					drawing.getAttribute("data-testid"),
				),
				arrows: [...article.querySelectorAll('svg[class*="lucide-"]')].map((icon) =>
					[...icon.classList].find((name) => name.startsWith("lucide-")),
				),
				hidden: [...article.querySelectorAll("svg")].every(
					(svg) => svg.closest('[aria-hidden="true"]') !== null,
				),
			})),
		);
		expect(seen).toEqual(
			chosen.map(([, drawing]) => ({
				drawings: [`drawing-${drawing}`],
				arrows: ["lucide-arrow-right"],
				hidden: true,
			})),
		);
	});
});

/** The tokens of the Service cards' six tints, by a card's place (spec #692 "Colours"). */
const TINTS = [
	"plain-visual-to",
	"sky",
	"peach",
	"procurement-border",
	"accent-warm",
	"sage",
] as const;

test("the Service cards take the six tints in turn by their place, each ground running from its tint to a lighter mix of it with white, under a wave", async ({
	page,
}) => {
	const services: DraftFixture[] = [];
	for (let index = 1; index <= TINTS.length; index++) {
		services.push(await createSyntheticService(admin, `tint-${index}`));
	}
	await publish("services", ...services);
	const menu = services.map((service) => pickedMenuItem("services", service));
	await withHomepageMenus(admin, { services: menu }, async () => {
		await page.goto("/");
		const surfaces = homepageSection(page, HOMEPAGE_HEADINGS.services).getByTestId(
			"service-surface",
		);
		await expect(surfaces).toHaveCount(TINTS.length);
		const white = await tokenColor(page, "surface-base");
		const seen = [];
		const expected = [];
		for (const [index, name] of TINTS.entries()) {
			const surface = surfaces.nth(index);
			const { image, under, wave } = await surface.evaluate((element) => ({
				image: getComputedStyle(element).backgroundImage,
				under: getComputedStyle(element).backgroundColor,
				wave: element.querySelector('[data-testid="card-wave"]') !== null,
			}));
			const tint = await tokenColor(page, name);
			// The tint at 42 %, over the white under it: its lighter mix.
			const lighter = await surface.evaluate((element, token) => {
				const probe = document.createElement("span");
				probe.style.backgroundImage = `linear-gradient(color-mix(in oklab, var(--color-${token}) 42%, transparent) 100%)`;
				element.append(probe);
				const drawn = getComputedStyle(probe).backgroundImage;
				probe.remove();
				return drawn.slice("linear-gradient(".length, -1);
			}, name);
			seen.push({
				name,
				from: image.startsWith("linear-gradient(135deg") && image.includes(`${tint} 0%`),
				to: image.endsWith(`, ${lighter})`),
				under,
				wave,
			});
			expected.push({ name, from: true, to: true, under: white, wave: true });
		}
		expect(seen).toEqual(expected);
		await expectAccessibleAtEachWidth(page, "/ with a Service card of each tint");
	});
});

test("under the pointer and on the keyboard's focus a Service card rises 4 px with the lifted shadow, its whole focus ring with it, it opens from the strip it left, and it keeps its place with reduced motion preferred", async ({
	page,
}) => {
	const service = await createSyntheticService(admin, "hover");
	await publish("services", service);
	await withHomepageMenus(admin, { services: [pickedMenuItem("services", service)] }, async () => {
		await page.goto("/");
		const card = homepageSection(page, HOMEPAGE_HEADINGS.services).getByRole("article");
		const surface = card.getByTestId("service-surface");
		const link = card.getByRole("link", { name: service.title, exact: true });
		const shadow = () => surface.evaluate((element) => getComputedStyle(element).boxShadow);
		await page.mouse.move(0, 0);
		const rest = await shadow();
		// The surface moves inside the article, which keeps its place, so the hover never ends itself.
		await expectRisesUnderPointer(page, card, surface, 4);
		await expect(page).toHaveURL(`/services/${service.slug}`);
		await page.goto("/");
		await link.hover();
		await expect.poll(shadow, "under the pointer").toEqual(await tokenShadow(page, "lift"));
		await page.mouse.move(0, 0);
		await expect.poll(shadow, "without the pointer").toBe(rest);
		// The section heading's link comes just before the card in the keyboard's order.
		await page.getByRole("link", { name: "บริการทั้งหมด", exact: true }).focus();
		await page.keyboard.press("Tab");
		await expect(link).toBeFocused();
		await expect(link, "the focus ring").toHaveCSS(
			"outline-color",
			await tokenColor(page, "brand-primary"),
		);
		await expectFocusRingWhole(link, "the Service card");
		await expect.poll(shadow, "with focus").toEqual(await tokenShadow(page, "lift"));
		const place = await boxOf(card, "the card's place");
		for (const [name, part] of [
			["the surface", surface],
			["the link and its ring", link],
		] as const) {
			await expect
				.poll(async () => (await boxOf(part, name)).y, { message: `${name}, focused, has risen` })
				.toBeCloseTo(place.y - 4, 0);
		}
		await page.goto("/");
		await expectKeepsItsPlace(page, card, surface, link);
	});
});

/** The demo dataset's longest Service name (scripts/demo-dataset/content.ts), without its mark. */
const LONGEST_SERVICE_NAME = "ร้องเรียนการปฏิบัติงานหรือการให้บริการ";

test("the demo dataset's longest Service name and ความดันโลหิตสูง stay inside their cards and clear of their drawings, with the word whole, also with the text spacing of WCAG 2.2 SC 1.4.12", async ({
	page,
}) => {
	const services = [
		await createSyntheticService(admin, "fit", { name: LONGEST_SERVICE_NAME }),
		await createSyntheticService(admin, "ความดันโลหิตสูง"),
		await createSyntheticService(admin, "fit-third"),
	];
	await publish("services", ...services);
	await withHomepageMenus(
		admin,
		{ services: services.map((service) => pickedMenuItem("services", service)) },
		async () => {
			await page.goto("/");
			const frequent = homepageSection(page, HOMEPAGE_HEADINGS.services);
			for (const spacing of ["as it is", "spaced"]) {
				if (spacing === "spaced") await page.addStyleTag({ content: TEXT_SPACING });
				for (const width of [1440, 1100, 1024, 768, 640, 375, 320]) {
					const where = `at ${width} px, ${spacing}`;
					await page.setViewportSize({ width, height: 900 });
					await expectNoHorizontalScroll(page, `/ with long Service names ${where}`);
					for (const { title } of services) {
						const card = frequent.getByRole("article").filter({ hasText: title });
						const name = card.getByRole("heading", { level: 3 });
						const text = await boxOf(name, `the name ${title} ${where}`);
						const drawing = await boxOf(
							card.locator('[data-testid^="drawing-"]'),
							`its drawing ${where}`,
						);
						expect(
							await name.evaluate((element) => element.scrollWidth - element.clientWidth),
							`${title} stays inside its column ${where}`,
						).toBeLessThanOrEqual(0);
						expect(
							text.x + text.width,
							`${title} ends before its drawing ${where}`,
						).toBeLessThanOrEqual(drawing.x);
					}
					expect(
						await occurrencesOf(
							frequent.getByRole("heading", { level: 3 }).nth(1),
							"ความดันโลหิตสูง",
						),
						`ความดันโลหิตสูง in a Service name ${where}`,
					).toEqual({ found: 1, split: 0, outside: 0 });
				}
			}
		},
	);
});

/** What assistive technology alone hears after the label of a tile that leaves the site. */
const OTHER_WEBSITE = "(เว็บไซต์อื่น)";

test("Quick Access shows up to 4 items in menu order, each to a page of the site, a published entry or another website, as one link with a drawing of where it leads and its label alone; one that leaves the site shows arrow-up-right and says so to assistive technology", async ({
	page,
}) => {
	const document = await createSyntheticDocument(admin, "quick-access");
	const withdrawn = await create("health_content", "quick-access-unpublished");
	await publish("documents", document);
	await publish("health_content", withdrawn);
	expect((await unpublishEntry(admin, "health_content", withdrawn.id)).ok, "unpublish").toBe(true);

	await withHomepageMenus(
		admin,
		{
			quickAccess: [
				{ label: "ข่าวสุขภาพ", url: "/news/health" },
				pickedMenuItem("health_content", withdrawn),
				pickedMenuItem("documents", document),
				{ label: "หน้าที่ไม่มีอยู่", url: "/songhealth-unknown-quick-access" },
				{ label: "ระบบภายนอก", url: "https://example.org/eservice" },
				{ label: "ข้อมูลสุขภาพ", url: "/health" },
				{ label: "ติดต่อเรา", url: "/contact" },
			],
		},
		async () => {
			await page.goto("/");
			const quickAccess = homepageSection(page, HOMEPAGE_HEADINGS.quickAccess);
			for (const hidden of [withdrawn.title, "หน้าที่ไม่มีอยู่"]) {
				await expect(quickAccess, hidden).not.toContainText(hidden);
			}
			const expected = [
				["ข่าวสุขภาพ", "/news/health", "news"],
				[document.title, `/documents/${document.slug}`, "folder"],
				["ระบบภายนอก", "https://example.org/eservice", "globe"],
				["ข้อมูลสุขภาพ", "/health", "heart"],
			] as const;
			const links = quickAccess.getByRole("link");
			const seen = await links.evaluateAll((tiles) =>
				tiles.map((tile) => ({
					href: tile.getAttribute("href"),
					target: tile.getAttribute("target"),
					text: tile.textContent?.replace(/\s+/g, " ").trim(),
					drawings: [...tile.querySelectorAll('[data-testid^="drawing-"]')].map((drawing) =>
						drawing.getAttribute("data-testid"),
					),
					icons: [...tile.querySelectorAll('svg[class*="lucide-"]')].map((icon) =>
						[...icon.classList].find((name) => name.startsWith("lucide-")),
					),
				})),
			);
			expect(seen).toEqual(
				expected.map(([label, href, drawing]) => ({
					href,
					target: null,
					text: drawing === "globe" ? `${label} ${OTHER_WEBSITE}` : label,
					drawings: [`drawing-${drawing}`],
					icons: drawing === "globe" ? ["lucide-arrow-up-right"] : [],
				})),
			);
			await expect(links.nth(0)).toHaveAccessibleName("ข่าวสุขภาพ");
			await expect(links.nth(2)).toHaveAccessibleName(`ระบบภายนอก ${OTHER_WEBSITE}`);
			await expectVisuallyHidden(links.nth(2).getByText(OTHER_WEBSITE), "the note");
		},
	);
});

test("a Quick Access item at the site's own full address is a page of the site", async ({
	page,
}) => {
	// Without an entry, so the production image's read-only media takes it too (#610).
	await withHomepageMenus(
		admin,
		{
			quickAccess: [
				{ label: "ข้อมูลสุขภาพ", url: `${origin}/health` },
				{ label: "ติดต่อเรา", url: "/contact" },
			],
		},
		async () => {
			await page.goto("/");
			const links = homepageSection(page, HOMEPAGE_HEADINGS.quickAccess).getByRole("link");
			const seen = await Promise.all((await links.all()).map(linkFacts));
			expect(seen).toEqual([
				{ href: `${origin}/health`, text: "ข้อมูลสุขภาพ", target: null },
				{ href: "/contact", text: "ติดต่อเรา", target: null },
			]);
		},
	);
});

/** Shortcuts of the kind staff pick, each to a page of the site headed by its label. */
const SHORTCUTS = [
	{ label: "เอกสารเผยแพร่", url: "/documents" },
	{ label: "ข้อมูลสุขภาพ", url: "/health" },
	{ label: "ข่าวสุขภาพ", url: "/news/health" },
	{ label: "ติดต่อเรา", url: "/contact" },
];

/** The Homepage's Quick Access tiles, in the order they show. */
function quickAccessTiles(page: Page) {
	return homepageSection(page, HOMEPAGE_HEADINGS.quickAccess).getByRole("link");
}

/**
 * How a Quick Access tile lies as the page is laid out now: its drawing's size, where its label
 * stands to the drawing, whether both are inside the tile's content box, and whether the tile is a
 * target of 44 px or more.
 */
function tileForm(tile: Locator) {
	return tile.evaluate((element) => {
		const outer = element.getBoundingClientRect();
		const style = getComputedStyle(element);
		const drawing = element.querySelector('[data-testid^="drawing-"]')?.getBoundingClientRect();
		const label = element.querySelector(":scope > span")?.getBoundingClientRect();
		if (!drawing || !label) return "no drawing with a label";
		const inside = (box: DOMRect) =>
			box.left >= outer.left + parseFloat(style.paddingLeft) - 0.5 &&
			box.right <= outer.right - parseFloat(style.paddingRight) + 0.5 &&
			box.top >= outer.top + parseFloat(style.paddingTop) - 0.5 &&
			box.bottom <= outer.bottom - parseFloat(style.paddingBottom) + 0.5;
		return {
			drawing: [Math.round(drawing.width), Math.round(drawing.height)],
			label:
				label.left >= drawing.right ? "beside" : label.top >= drawing.bottom ? "under" : "over",
			inside: inside(drawing) && inside(label),
			target: outer.height >= 44 && outer.width >= 44,
		};
	});
}

/**
 * How many tiles sit in each row and where a tile's label stands, by how many shortcuts show and
 * the window's width (spec #692 "With fewer items"; #695 comment 8115974934, item 3). A tile under
 * 256 px wide has its label under its drawing.
 */
const TILE_ROWS = [
	[1, 1440, [1], "beside"],
	[1, 640, [1], "under"],
	[1, 320, [1], "beside"],
	[2, 1440, [2], "beside"],
	[2, 640, [2], "beside"],
	[2, 639, [1, 1], "beside"],
	[3, 1440, [3], "beside"],
	[3, 1024, [3], "beside"],
	// 256 px and a third of a pixel less.
	[3, 848, [3], "beside"],
	[3, 847, [3], "under"],
	[3, 768, [3], "under"],
	[3, 640, [3], "under"],
	[3, 639, [1, 1, 1], "beside"],
	[3, 320, [1, 1, 1], "beside"],
	[4, 1440, [4], "beside"],
	[4, 1024, [4], "under"],
	[4, 1023, [2, 2], "beside"],
	[4, 640, [2, 2], "beside"],
	[4, 639, [1, 1, 1, 1], "beside"],
	[4, 320, [1, 1, 1, 1], "beside"],
] as const;

test("Quick Access goes one to a row below 640 px; from it three go three to a row, two two to a row, and four two to a row and four from 1,024 px; a narrow tile has its label under its drawing", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	for (const count of [1, 2, 3, 4]) {
		await withHomepageMenus(admin, { quickAccess: SHORTCUTS.slice(0, count) }, async () => {
			await page.goto("/");
			const tiles = quickAccessTiles(page);
			await expect(tiles).toHaveCount(count);
			const items = homepageSection(page, HOMEPAGE_HEADINGS.quickAccess).getByRole("listitem");
			for (const [shown, width, rows, label] of TILE_ROWS) {
				if (shown !== count) continue;
				await page.setViewportSize({ width, height: 900 });
				const where = `${count} at ${width}`;
				const forms = [];
				for (const tile of await tiles.all()) forms.push(await tileForm(tile));
				seen[where] = { rows: await itemsPerRow(items), forms };
				expected[where] = {
					rows: [...rows],
					forms: forms.map(() => ({ drawing: [56, 56], label, inside: true, target: true })),
				};
			}
		});
	}
	expect(seen).toEqual(expected);
});

/**
 * Six words titles keep whole, the widest at body size, semibold
 * (scripts/thai-title-widths.ts), as labels of real pages. The Homepage shows 4 shortcuts at most,
 * so they take two menus, the widest in both.
 */
const LONG_WORD_MENUS = [
	[
		{ label: "ความดันโลหิตสูง", url: "/health" },
		{ label: "ตรวจคัดกรอง", url: "/services" },
		{ label: "ออกกำลังกาย", url: "/news/health" },
		{ label: "ประชาสัมพันธ์", url: "/news" },
	],
	[
		{ label: "ความดันโลหิต", url: "/health" },
		{ label: "ประจำหมู่บ้าน", url: "/services" },
		{ label: "ความดันโลหิตสูง", url: "/news" },
	],
];

test("a Quick Access label keeps the widest listed words whole, inside its tile and clear of its drawing, also with the text spacing of WCAG 2.2 SC 1.4.12", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	for (const [menu, quickAccess] of LONG_WORD_MENUS.entries()) {
		await withHomepageMenus(admin, { quickAccess }, async () => {
			await page.goto("/");
			const tiles = quickAccessTiles(page);
			await expect(tiles).toHaveCount(quickAccess.length);
			for (const spacing of ["as it is", "spaced"]) {
				if (spacing === "spaced") await page.addStyleTag({ content: TEXT_SPACING });
				// 1,180 px is where four tiles first have their labels beside their drawings.
				for (const width of [320, 375, 639, 640, 768, 1024, 1180, 1440]) {
					await page.setViewportSize({ width, height: 900 });
					await expectNoHorizontalScroll(page, `long labels at ${width} px, ${spacing}`);
					for (const [index, { label }] of quickAccess.entries()) {
						const tile = tiles.nth(index);
						const form = await tileForm(tile);
						seen[`${label} of menu ${menu + 1} at ${width} px, ${spacing}`] = {
							// Its holder is the tile, so "outside" is measured against the tile's content box.
							word: await occurrencesOf(tile.locator(":scope > span"), label),
							clear: typeof form !== "string" && form.label !== "over" && form.inside,
						};
					}
				}
			}
		});
	}
	expect(seen).toEqual(
		Object.fromEntries(
			Object.keys(seen).map((where) => [
				where,
				{ word: { found: 1, split: 0, outside: 0 }, clear: true },
			]),
		),
	);
});

test("a Quick Access label that wraps makes its whole row of tiles taller, with no one fixed height", async ({
	page,
}) => {
	const quickAccess = [
		SHORTCUTS[0],
		SHORTCUTS[1],
		{
			label: "คลินิกความดันโลหิตสูงประจำหมู่บ้านและการตรวจคัดกรองเบาหวานสำหรับผู้สูงอายุในชุมชน",
			url: "/services",
		},
		SHORTCUTS[3],
	];
	await withHomepageMenus(admin, { quickAccess }, async () => {
		await page.setViewportSize({ width: 640, height: 900 });
		await page.goto("/");
		const tiles = quickAccessTiles(page);
		await expect(tiles).toHaveCount(quickAccess.length);
		const heights = await tiles.evaluateAll((links) =>
			links.map((link) => link.getBoundingClientRect().height),
		);
		expect(heights[1], "the tiles of a row are one height").toBeCloseTo(heights[0], 0);
		expect(heights[3], "the tiles of a row are one height").toBeCloseTo(heights[2], 0);
		expect(heights[2] - heights[0], "the wrapped label's row is taller").toBeGreaterThan(20);
	});
});

test("under the pointer and on the keyboard's focus a Quick Access tile rises 4 px with the lifted shadow and a green edge, its whole ring with it, and stays in its place with reduced motion preferred; each tile is one keyboard stop", async ({
	page,
}) => {
	// Four widths with axe, then each state with motion and without, take a test's 30 seconds.
	test.setTimeout(60_000);
	await withHomepageMenus(admin, { quickAccess: SHORTCUTS }, async () => {
		for (const width of [320, 375, 640, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			await page.goto("/");
			const label = `Quick Access at ${width} px`;
			await expectNoAxeViolations(page, label);
			await expectVisibleFocusOnEveryStop(page, label);
			await expectNoHorizontalScroll(page, label);
		}
		const tiles = quickAccessTiles(page);
		await tiles.first().focus();
		await page.keyboard.press("Tab");
		await expect(tiles.nth(1), "a tile is one keyboard stop").toBeFocused();
		await expectFocusRingWhole(tiles.nth(1), "a tile");
		const card = homepageSection(page, HOMEPAGE_HEADINGS.quickAccess).getByRole("listitem").first();
		const tile = tiles.first();
		await expect(tile).toHaveCSS("border-top-width", "1px");
		await expect(tile).toHaveCSS("border-top-color", await tokenColor(page, "border-default"));
		await expectLiftsAlike(page, { card, surface: tile, link: tile }, "a Quick Access tile");
	});
});

test("a risen Quick Access tile opens its page from the strip it left", async ({ page }) => {
	await withHomepageMenus(admin, { quickAccess: SHORTCUTS }, async () => {
		await page.goto("/");
		const card = homepageSection(page, HOMEPAGE_HEADINGS.quickAccess).getByRole("listitem").first();
		await expectRisesUnderPointer(page, card, quickAccessTiles(page).first(), 4);
		await expect(page).toHaveURL(SHORTCUTS[0].url);
	});
});

/** Fail unless every shortcut opens its page natively, from its drawing and by Enter. */
async function expectShortcutsOpen(page: Page): Promise<void> {
	await page.setViewportSize(MOBILE_VIEWPORT);
	for (const { label, url } of SHORTCUTS) {
		for (const open of [
			async (tile: Locator) => {
				await tile.scrollIntoViewIfNeeded();
				const { x, y, width, height } = await boxOf(tile.locator("svg").first(), "the drawing");
				await pressInside(page, tile, { x: x + width / 2, y: y + height / 2 }, label);
			},
			(tile: Locator) => tile.press("Enter"),
		]) {
			await page.goto("/");
			await open(
				homepageSection(page, HOMEPAGE_HEADINGS.quickAccess).getByRole("link", {
					name: label,
					exact: true,
				}),
			);
			await expect(page).toHaveURL(url);
			await expect(page.getByRole("heading", { level: 1 })).toHaveText(label);
		}
	}
}

test("at 320 px each Quick Access tile opens its page from its drawing and by Enter", async ({
	page,
}) => {
	await withHomepageMenus(admin, { quickAccess: SHORTCUTS }, () => expectShortcutsOpen(page));
});

test.describe("without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("at 320 px each Quick Access tile opens its page from its drawing and by Enter", async ({
		page,
	}) => {
		await withHomepageMenus(admin, { quickAccess: SHORTCUTS }, () => expectShortcutsOpen(page));
	});
});
