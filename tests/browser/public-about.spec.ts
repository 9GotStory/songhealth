// About pages, Basic Pages and About Document pages (#60; spec #51 "Public reads" (Basic Pages,
// About), `03` §3, §5, §14 and §17).
//
// A citizen reads a published Basic Page at /pages/{slug}; a draft, unpublished or unknown one
// answers the site 404. The reserved Basic Pages `about` and `organization` render at /about and
// /about/organization, and their /pages/ addresses redirect there permanently. /about links to
// every About sub-page whether or not its own Basic Page exists. The footer links to the reserved
// Basic Pages `privacy` and `accessibility` only while they are published. /about/policies,
// /about/plans and /about/results list the published Documents of the Document Type `policy`,
// `plan` and `result`, newest publication first. Each opens on the deep field under the label
// เกี่ยวกับเรา, with Document rows and their downloads, its pager and its empty states over the
// field's lower edge (Feature 012 #366; spec #365 decisions 4 and 5; public.helpers.ts
// testListOnField).
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness (third-party request guard, axe with the WCAG 2.2 AA tag set, desktop and 320 px
// widths). Fixtures are synthetic Basic Pages and Documents made through the native API the way
// the Admin makes them, and removed afterwards. The Document Types are the reference terms the
// model-update step adds; the suite uses them and leaves them.
//
// The runtime may already hold its own Basic Pages at the reserved slugs, and its own Documents of
// the About types (the demo dataset, the Product Owner's). A test that needs one of them in draft
// borrows it (public.helpers.ts BorrowedEntries), and afterEach publishes it again at its own
// publication date. /about/organization is requested only while a Basic Page is published there,
// so the suite leaves no real address in EmDash's 404 log.
//
// Platform behaviour relied on (emdash 1.1.0):
// - POST …/preview-url mints a draft's signed preview link at its URL pattern, /pages/{slug}
//   (src/astro/routes/api/content/[collection]/[id]/preview-url.ts), and the preview token travels
//   in the query string (src/preview/tokens.ts).

import type { Locator, Page } from "@playwright/test";

import {
	createSyntheticDocument,
	createSyntheticEntry,
	devAdminActor,
	mintPreviewLink,
	nativeItemOf,
	nativeRefusalOf,
	portableTextBlock,
	publishEntryAt,
	readEntry,
	removeSuiteFixtures,
	SYNTHETIC_FIXTURE_MARK,
	syntheticSlug,
	unpublishEntry,
	uploadSyntheticPdf,
	type CmsActor,
	type DraftFields,
	type DraftFixture,
} from "./cms.helpers";
import {
	BorrowedEntries,
	DESKTOP_VIEWPORT,
	type DestinationCard,
	HEADER_WIDEST,
	HOME_CRUMB,
	LeadingEntries,
	HERO_WIDTHS,
	LIST_END,
	LIST_FIELD_LOOK,
	LONGEST_TITLE,
	SECTION_CRUMBS,
	fileRowsAsSpecified,
	fileRowsLie,
	fileRowsOf,
	keepsEdge,
	fileTileLines,
	lightRowTile,
	rowTileLook,
	rowTileShapeAcross,
	rowTileShapeAcrossAsSpecified,
	selfRunningEnds,
	boxOf,
	documentRowParts,
	drawingRounds,
	drawingsShown,
	entersAfter,
	expect,
	expectAboutSubpage,
	expectAccessibleAtEachWidth,
	expectAttentionLabelsOnOwnLine,
	expectBreadcrumb,
	expectDestinationCardsUnderPointer,
	expectNoHorizontalScroll,
	expectNoTextCutOff,
	expectSecondLinkPlaces,
	expectSiteNotFound,
	fieldEdge,
	FIELD_EDGE,
	fieldParts,
	gutterAt,
	heldBack,
	heroFormOf,
	keyboardHrefsFrom,
	listedItem,
	listedTitles,
	ownTitles,
	pageDrawn,
	readFocusBelowWindow,
	readHeaderMotion,
	readDestinationCards,
	readHeaderOnField,
	readListField,
	readWholeAtTwoWidths,
	ringsOverFieldUnbanded,
	roundsOf,
	shownBox,
	shownLines,
	SHOWN_BY_FOCUS_ALONE,
	shownOpacity,
	siteTitleParts,
	smallTargets,
	test,
	testAccessibilityAndReflow,
	testListOnField,
	textStyle,
	TEXT_SPACING,
	thaiDate,
	tokenColor,
	menuEntry,
	nameOnOwnLine,
	waveAndNext,
	withLargeText,
	wordsUnderDrawings,
} from "./public.helpers";

/** The H1's sizes on the deep field on both sides of `sm` and `lg` (docs/design/DESIGN.md §4.1). */
const TITLE_SIZES = { 639: "24px", 640: "34px", 1023: "34px", 1024: "46px" };

/** The page's one H1's size at those widths; the page is left at the desktop width. */
async function titleSizes(page: Page) {
	const sizes: Record<string, string> = {};
	for (const width of Object.keys(TITLE_SIZES).map(Number)) {
		await page.setViewportSize({ width, height: 900 });
		sizes[width] = await page
			.getByRole("heading", { level: 1 })
			.evaluate((title) => getComputedStyle(title).fontSize);
	}
	await page.setViewportSize(DESKTOP_VIEWPORT);
	return sizes;
}

/**
 * How the words of a row's download lie in it, on one line or two: centred, their type and size
 * unbroken, 8 px or more from its upper and lower edges (docs/design/DESIGN.md §7.3; #317).
 */
const downloadWords = (download: Locator) =>
	download.evaluate((link) => {
		const size = [...link.querySelectorAll("span")].find((span) =>
			span.textContent.trim().startsWith("("),
		);
		const words = size?.parentElement;
		if (!size || !words) return "no type and size";
		const [box, text] = [link.getBoundingClientRect(), words.getBoundingClientRect()];
		return {
			align: getComputedStyle(words).textAlign,
			sizeLines: size.getClientRects().length,
			inset: Math.min(text.top - box.top, box.bottom - text.bottom) >= 7.5,
		};
	});

/**
 * The About Document pages, each with the Document Type it lists (spec #51), its lead and the icon
 * of its heading on the deep field (Feature 012 #366; spec #365 decision 4).
 */
const ABOUT_DOCUMENT_PAGES = [
	{
		path: "/about/policies",
		type: "policy",
		title: "นโยบาย",
		lead: "เอกสารนโยบายของสำนักงานสาธารณสุขอำเภอสอง",
		icon: "scroll-text",
	},
	{
		path: "/about/plans",
		type: "plan",
		title: "แผนงาน",
		lead: "เอกสารแผนงานของสำนักงานสาธารณสุขอำเภอสอง",
		icon: "clipboard-list",
	},
	{
		path: "/about/results",
		type: "result",
		title: "ผลการดำเนินงาน",
		lead: "เอกสารผลการดำเนินงานของสำนักงานสาธารณสุขอำเภอสอง",
		icon: "chart-column",
	},
] as const;

/**
 * The About sub-pages /about shows as cards, in `01` §3 order, each with its page's heading icon
 * and its page's lead (Feature 014 #420; spec #417 decisions 4 and 5): first โครงสร้างองค์กร, with
 * `network` and the published `organization` page's summary, `organization`, none while that page
 * is not published. No summary takes more than three lines from 640 px (spec #417 "The cards").
 */
const aboutCards = (organization: string | undefined): DestinationCard[] => [
	{
		title: "โครงสร้างองค์กร",
		href: "/about/organization",
		icon: "network",
		summary: organization,
	},
	{
		title: "ผู้บริหาร",
		href: "/about/leadership",
		icon: "user-round",
		summary: "ผู้บริหารของสำนักงานสาธารณสุขอำเภอสอง",
	},
	{
		title: "บุคลากร",
		href: "/about/personnel",
		icon: "users-round",
		summary: "บุคลากรของสำนักงานสาธารณสุขอำเภอสอง แยกตามหน่วยงาน",
	},
	...ABOUT_DOCUMENT_PAGES.map(({ path, title, lead, icon }) => ({
		title,
		href: path,
		icon,
		summary: lead,
	})),
];

/** The About sub-pages /about links to, in `01` §3 order, by their names. */
const ABOUT_SUBPAGES = aboutCards(undefined).map(({ title }) => title);

/** A title longer than two lines at every width, as a long row title. */
const LONG_TITLE =
	"ซึ่งมีชื่อเรื่องยาวเกินกว่าสองบรรทัดของหน้าทุกความกว้างของหน้าจอ แม้บนจอกว้างที่สุดที่หัวเรื่องมีพื้นที่มากที่สุด เพื่อดูว่าชื่อเรื่องยังอ่านได้ครบถ้วนและไม่ล้นขอบหน้าจอ พร้อมสรุป เนื้อหา และเอกสารที่เกี่ยวข้องทั้งหมด";

/** The fixed number of Documents an About Document page shows. */
const DOCUMENT_PAGE_SIZE = 20;

/** The footer's Basic Page links, in footer order (docs/design/homepage-concept-v1.md §12). */
const FOOTER_PAGES = [
	{ slug: "privacy", label: "นโยบายความเป็นส่วนตัว" },
	{ slug: "accessibility", label: "การเข้าถึงเว็บไซต์" },
] as const;

let admin: CmsActor;
let origin: string;

/** A synthetic Basic Page draft titled `${mark} หน้า ${label} ${ending}`, under `slug` if given. */
async function createPage(
	label: string,
	{ slug = syntheticSlug(label), data, ...fields }: DraftFields & { slug?: string } = {},
): Promise<DraftFixture> {
	const title = `${SYNTHETIC_FIXTURE_MARK} หน้า ${label} ${crypto.randomUUID().slice(0, 6)}`;
	const created = await createSyntheticEntry(admin, "pages", {
		data: { title, ...data },
		slug,
		...fields,
	});
	expect(created.result.ok, `Basic Page ${slug}: ${nativeRefusalOf(created.result)}`).toBe(true);
	return { id: created.entryId!, slug, title };
}

type Collection = "pages" | "documents";

/** What the running test borrowed; afterEach gives it back. */
const borrowed = new BorrowedEntries();

/** The runtime's own entry at `slug`, returned to draft for the running test. */
const borrow = (collection: Collection, slug: string) => borrowed.borrow(admin, collection, slug);

/**
 * The Basic Page at a reserved slug, as a draft for the running test: the runtime's own, borrowed,
 * or else a synthetic one showing `content`. A borrowed page comes without `content`: the suite
 * does not know its body.
 */
async function reservedPage(
	slug: string,
	content?: ReturnType<typeof pageContent>,
): Promise<{ fixture: DraftFixture; content?: ReturnType<typeof pageContent> }> {
	const own = await borrow("pages", slug);
	if (own) return { fixture: own };
	return { fixture: await createPage(slug, { slug, data: content && pageData(content) }), content };
}

/** A synthetic Document draft of the given Document Type, or of none. */
const createDocument = (label: string, type?: string) =>
	createSyntheticDocument(admin, label, type ? { taxonomies: { document_type: [type] } } : {});

/** Publish now, or a borrowed entry at its own publication date. */
async function publish(collection: Collection, fixture: DraftFixture): Promise<void> {
	await publishEntryAt(admin, collection, fixture.id, borrowed.publishedAtOf(fixture.id));
}

/** Return a published fixture to draft. */
async function unpublish(collection: Collection, fixture: DraftFixture): Promise<void> {
	const result = await unpublishEntry(admin, collection, fixture.id);
	expect(result.ok, `unpublish ${fixture.slug}: ${nativeRefusalOf(result)}`).toBe(true);
}

/** The summary saved on the Basic Page `id`, as the Admin reads it back. */
async function savedSummary(id: string): Promise<string> {
	const data = nativeItemOf(await readEntry(admin, "pages", id))?.data as { summary?: string };
	return String(data?.summary);
}

/** A summary and a body with a heading, as staff write a Basic Page. */
function pageContent(label: string) {
	return {
		summary: `${SYNTHETIC_FIXTURE_MARK} สรุปหน้า ${label}`,
		heading: `${SYNTHETIC_FIXTURE_MARK} หัวข้อในหน้า ${label}`,
		paragraph: `${SYNTHETIC_FIXTURE_MARK} เนื้อหาของหน้า ${label}`,
	};
}

function pageData(content: ReturnType<typeof pageContent>): Record<string, unknown> {
	return {
		summary: content.summary,
		body: [portableTextBlock(content.heading, "h2"), portableTextBlock(content.paragraph)],
	};
}

/** Fail unless the page shows the Basic Page's title, and its summary and body when known. */
async function expectBasicPage(
	page: Page,
	fixture: DraftFixture,
	content: ReturnType<typeof pageContent> | undefined,
): Promise<void> {
	const main = page.getByRole("main");
	await expect(main.getByRole("heading", { level: 1 })).toHaveText(fixture.title);
	if (content === undefined) return;
	await expect(main.getByText(content.summary)).toBeVisible();
	await expect(main.getByRole("heading", { level: 2, name: content.heading })).toBeVisible();
	await expect(main.getByText(content.paragraph)).toBeVisible();
}

/** The main-navigation link to `label`. */
function navigationLink(page: Page, label: string) {
	return menuEntry(page, label);
}

/** The footer's page links, by their text. */
async function footerLinks(page: Page): Promise<string[]> {
	const links = page.getByRole("contentinfo").getByRole("link");
	return (await links.allTextContents()).map((text) => text.trim());
}

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
	origin = admin.baseUrl;
});

test.afterEach(async () => {
	await borrowed.giveBack(admin);
});

test.afterAll(() => removeSuiteFixtures(admin));

// First in the suite, while the runtime holds only its own Documents (Feature 012 #366; spec #365
// decision 5): each About Document page opens on the deep field under the label เกี่ยวกับเรา, with
// its Document rows, its pager and its empty states over the field's lower edge, with no filter
// form (public.helpers.ts testListOnField).
for (const { path, type, title, lead, icon } of ABOUT_DOCUMENT_PAGES) {
	testListOnField({
		path,
		crumbs: [HOME_CRUMB, SECTION_CRUMBS.about],
		heading: { label: "เกี่ยวกับเรา", title, lead },
		icon,
		collection: "documents",
		pageSize: DOCUMENT_PAGE_SIZE,
		noneYet: `ยังไม่มีเอกสาร${title}`,
		pastLast: "ไม่พบเอกสารในหน้านี้",
		admin: () => admin,
		publishItem: async (label) => {
			const document = await createDocument(label, type);
			await publishEntryAt(admin, "documents", document.id, LIST_END);
			return document;
		},
		itemsMove: "rows",
	});
}

test("/about/policies, /about/plans and /about/results list only the published Documents of their own type, newest first", async ({
	page,
}) => {
	const { siteTitle, separator } = await siteTitleParts(admin);
	const policyOlder = await createDocument("policy-older", "policy");
	const policyNewer = await createDocument("policy-newer", "policy");
	const policyDraft = await createDocument("policy-draft", "policy");
	const plan = await createDocument("plan", "plan");
	const result = await createDocument("result", "result");
	const untyped = await createDocument("untyped");
	for (const document of [policyOlder, plan, result, untyped, policyNewer]) {
		await publish("documents", document);
	}
	const all = [policyOlder, policyNewer, policyDraft, plan, result, untyped];
	const expected: Record<string, DraftFixture[]> = {
		policy: [policyNewer, policyOlder],
		plan: [plan],
		result: [result],
	};

	for (const { path, type, title } of ABOUT_DOCUMENT_PAGES) {
		const response = await page.goto(path);
		expect(response?.status(), `GET ${path}`).toBe(200);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
		await expect(page).toHaveTitle(`${title}${separator}${siteTitle}`);
		await expectAboutSubpage(page, path, title);
		expect(ownTitles(await listedTitles(page), all), `${path}: its own type, newest first`).toEqual(
			expected[type].map((document) => document.title),
		);
		const first = expected[type][0];
		await expect(
			listedItem(page, first.title).getByRole("link", { name: first.title, exact: true }),
		).toHaveAttribute("href", `/documents/${first.slug}`);
		await expect(listedItem(page, first.title)).toContainText(title);
	}
});

/** A summary longer than two lines of a row at every width from 640 px. */
const LONG_SUMMARY = `${SYNTHETIC_FIXTURE_MARK} ${"สรุปเอกสารของสำนักงานสาธารณสุขอำเภอสองสำหรับประชาชนและเครือข่ายบริการสุขภาพทุกตำบล ".repeat(6)}`;

/** When a Document of the rows' cases was written, as its facts line shows it. */
const DOCUMENT_AT = "2026-09-23T17:30:00.000Z";

// Feature 012 #366 (spec #365 "The About Document pages"): each page's rows are Document rows
// with their downloads (DocumentDownloadRow), titles H2, 14 px apart.
test.describe("an About Document page's rows", () => {
	/** Each page's three Documents, newest first: superseded, expired and current. */
	const rows = new Map<string, Array<DraftFixture & { file: { storageKey: string } }>>();
	/**
	 * They lead their lists until the block ends, then go back to draft (CODING_STANDARDS "Tests").
	 */
	const leading = new LeadingEntries();

	test.beforeAll(async () => {
		for (const { type } of ABOUT_DOCUMENT_PAGES) {
			const made = [];
			for (const status of ["superseded", "expired", "current"]) {
				made.push(
					await createSyntheticDocument(admin, `row-${type}-${status}`, {
						// 11.8 KB, a size whose words take two lines of the download at 320 px.
						file: await uploadSyntheticPdf(admin, undefined, 12_083),
						data: {
							summary: LONG_SUMMARY,
							document_at: DOCUMENT_AT,
							fiscal_year: 2569,
							domain_status: status,
						},
						taxonomies: { document_type: [type] },
					}),
				);
			}
			// The current one first, so the superseded one is the newest.
			for (const document of made.toReversed()) {
				await publishEntryAt(admin, "documents", document.id);
				leading.hold("documents", document);
			}
			rows.set(type, made);
		}
	});

	test.afterAll(() => leading.release(admin));

	test("the field of each About Document page has the corner glow and, from 1,024 px only, the large ring", async ({
		page,
	}) => {
		const seen: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};
		for (const { path } of ABOUT_DOCUMENT_PAGES) {
			await page.goto(path);
			seen[path] = await readListField(page);
			expected[path] = LIST_FIELD_LOOK;
		}
		expect(seen, "the field's glow and ring").toEqual(expected);
	});

	test("each row on an About Document page: the light file tile, surface-soft with file-text in brand-primary over PDF in brand-dark; the facts line with the Document Type, the date and the fiscal year; the title as an H2 linking to its page; from 640 px the summary in two lines at most; the download named ดาวน์โหลด, the file's type and size and the title, linking to the file; exactly two links; rows 14 px apart", async ({
		page,
	}) => {
		const seen: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};
		for (const { path, type, title } of ABOUT_DOCUMENT_PAGES) {
			const [first, second] = rows.get(type)!;
			await page.setViewportSize(DESKTOP_VIEWPORT);
			await page.goto(path);
			const row = listedItem(page, first.title);
			const parts = documentRowParts(row);
			const summary = row.getByText(LONG_SUMMARY.trim());
			const facts = [title, thaiDate(DOCUMENT_AT), "ปีงบประมาณ 2569"];
			const factsLine = (await parts.facts.textContent()) ?? "";
			seen[path] = {
				tile: await rowTileLook(parts.tile),
				tileShape: await rowTileShapeAcross(parts.tile),
				// What today's row already shows: its facts line.
				facts: facts.filter((fact) => factsLine.includes(fact)),
				href: await parts.title.getByRole("link").getAttribute("href"),
				download:
					(await parts.download.count()) === 1
						? {
								name: await parts.download.evaluate((link) =>
									link.textContent?.replace(/\s+/g, " ").trim(),
								),
								href: await parts.download.getAttribute("href"),
							}
						: "no download",
				links: await row.getByRole("link").count(),
			};
			expected[path] = {
				tile: await lightRowTile(page, fileTileLines("PDF")),
				tileShape: rowTileShapeAcrossAsSpecified(),
				facts,
				href: `/documents/${first.slug}`,
				download: {
					name: `ดาวน์โหลด (PDF, 11.8 KB) ${first.title}`,
					href: `/_emdash/api/media/file/${first.file.storageKey}`,
				},
				links: 2,
			};
			for (const width of [1440, 640, 639, 320]) {
				await page.setViewportSize({ width, height: 900 });
				const upper = await boxOf(row, "the first row");
				const lower = await boxOf(listedItem(page, second.title), "the second row");
				seen[`${path} at ${width}`] = {
					summary: (await summary.isVisible()) ? await shownLines(summary) : "hidden",
					gap: Math.round(lower.y - (upper.y + upper.height)),
					download: await downloadWords(parts.download),
				};
				expected[`${path} at ${width}`] = {
					summary: width >= 640 ? { lines: 2, clamped: true } : "hidden",
					gap: 14,
					download: { align: "center", sizeLines: 1, inset: true },
				};
			}
		}
		expect(seen, "the rows' parts").toEqual(expected);
	});

	for (const { path, type } of ABOUT_DOCUMENT_PAGES) {
		test(`a superseded or an expired Document's row on ${path} shows its attention label on its own line between the facts and the title, and a current one shows none`, async ({
			page,
		}) => {
			const [superseded, expired, current] = rows.get(type)!;
			await page.goto(path);
			await expect(listedItem(page, current.title)).not.toContainText(/ถูกแทนที่แล้ว|หมดอายุแล้ว/);
			await expectAttentionLabelsOnOwnLine(
				page,
				(
					[
						[superseded, "ถูกแทนที่แล้ว"],
						[expired, "หมดอายุแล้ว"],
					] as const
				).map(([document, label]) => {
					const row = listedItem(page, document.title);
					return { ...documentRowParts(row), row, label };
				}),
			);
		});

		test(`a row's download on ${path} sits at the row's right from 1,024 px, under the text at its start from 640 px to 1,023 px, and across the row under the tile and the text below 640 px`, async ({
			page,
		}) => {
			const [, , current] = rows.get(type)!;
			await page.goto(path);
			const row = listedItem(page, current.title);
			const { tile, title, download } = documentRowParts(row);
			await expect(row.getByRole("link", { name: current.title, exact: true })).toBeVisible();
			await expectSecondLinkPlaces(page, { row, tile, title, link: download }, "download");
		});
	}
});

test("/pages/{slug} renders a published Basic Page with its summary, body and related Documents, and answers 404 otherwise", async ({
	page,
}) => {
	const { siteTitle, separator } = await siteTitleParts(admin);
	const related = await createDocument("related");
	const relatedDraft = await createDocument("related-draft");
	await publish("documents", related);
	const content = pageContent("basic");
	const basic = await createPage("basic", {
		data: pageData(content),
		references: { documents: [related.id, relatedDraft.id] },
	});
	const path = `/pages/${basic.slug}`;

	await expectSiteNotFound(page, path, "a draft Basic Page");
	await publish("pages", basic);

	const response = await page.goto(path);
	expect(response?.status(), `GET ${path}`).toBe(200);
	await expectBasicPage(page, basic, content);
	await expect(page).toHaveTitle(`${basic.title}${separator}${siteTitle}`);
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${origin}${path}`);
	await expect(page.locator('meta[name="description"]').first()).toHaveAttribute(
		"content",
		content.summary,
	);
	await expectBreadcrumb(page, [HOME_CRUMB], basic.title);
	await expect(
		page.locator("#site-menu [aria-current]"),
		"a Basic Page belongs to no main-navigation section",
	).toHaveCount(0);
	const documents = page.getByRole("region", { name: "เอกสารที่เกี่ยวข้อง" });
	await expect(documents.getByRole("link", { name: related.title, exact: true })).toHaveAttribute(
		"href",
		`/documents/${related.slug}`,
	);
	await expect(documents.getByText(relatedDraft.title)).toHaveCount(0);

	await unpublish("pages", basic);
	await expectSiteNotFound(page, path, "an unpublished Basic Page");
	await expectSiteNotFound(page, `/pages/${syntheticSlug("no-such-page")}`, "an unknown slug");
});

test("/pages/about and /pages/organization redirect permanently to /about and /about/organization", async ({
	request,
}) => {
	for (const [from, to] of [
		["/pages/about", "/about"],
		["/pages/organization", "/about/organization"],
	]) {
		for (const query of ["", "?ref=footer"]) {
			const response = await request.get(`${from}${query}`, { maxRedirects: 0 });
			expect(response.status(), `GET ${from}${query}`).toBe(301);
			expect(response.headers().location, `${from}${query} leads to`).toBe(`${to}${query}`);
		}
	}
});

// /about opens on the list's deep field with a Basic Page's header, its six sub-pages as the
// white cards with an icon over the field's lower edge (Feature 014 #420), then its body and
// related Documents (Feature 012 #371; spec #365 decisions 2, 3, 8 and 10, "`/about`", "Motion").
// The runtime's own `about` Basic Page, the demo dataset's, takes the reserved slug, which is
// unique, so the tests that need the page published read it as it is, and a runtime without one
// gets a synthetic page.
test.describe("/about on the field", () => {
	/** The description /about's head gives while the `about` Basic Page gives none. */
	const ABOUT_DESCRIPTION =
		"ข้อมูลสำนักงานสาธารณสุขอำเภอสอง โครงสร้างองค์กร ผู้บริหาร บุคลากร นโยบาย แผนงาน และผลการดำเนินงาน";
	const RELATED_TITLE = "เอกสารที่เกี่ยวข้อง";

	/** The list that holds /about's cards. */
	const aboutCardList = (page: Page) =>
		page
			.getByRole("main")
			.getByRole("list")
			.filter({ has: page.getByRole("link", { name: ABOUT_SUBPAGES[0], exact: true }) });

	/**
	 * The body's first and last blocks, found by the text `publishedAbout` gives for them, and the
	 * related Documents.
	 */
	function aboutText(page: Page, body: { firstText: string; lastText: string }) {
		const main = page.getByRole("main");
		return {
			first: main.getByText(body.firstText, { exact: true }),
			last: main.getByText(body.lastText, { exact: true }),
			related: main.getByRole("region", { name: RELATED_TITLE }),
		};
	}

	/** Where the page's own content ends, inside its padding: the bottom of main's last block. */
	const pageEnd = (page: Page) =>
		page
			.getByRole("main")
			.evaluate((main) => main.lastElementChild!.getBoundingClientRect().bottom);

	/**
	 * The `about` Basic Page, published for the running test: the runtime's own, borrowed and
	 * published again at its own date, or else a synthetic one whose body opens with a paragraph and
	 * which links one Document. Returns its fixture, its summary, its body's first and last blocks'
	 * text and whether its body opens with a heading, as the native API gives them.
	 */
	async function publishedAbout() {
		let about = await borrow("pages", "about");
		if (!about) {
			const document = await createSyntheticDocument(admin, "about-related");
			await publish("documents", document);
			about = await createPage("about", {
				slug: "about",
				data: {
					summary: `${SYNTHETIC_FIXTURE_MARK} สรุปหน้าเกี่ยวกับเรา`,
					body: [
						portableTextBlock(`${SYNTHETIC_FIXTURE_MARK} ย่อหน้าแรกของหน้าเกี่ยวกับเรา`),
						portableTextBlock(`${SYNTHETIC_FIXTURE_MARK} ย่อหน้าสุดท้ายของหน้าเกี่ยวกับเรา`),
					],
				},
				references: { documents: [document.id] },
			});
		}
		await publish("pages", about);
		const data = nativeItemOf(await readEntry(admin, "pages", about.id))?.data as
			| { summary?: string; body?: Array<{ style?: string; children?: Array<{ text?: string }> }> }
			| undefined;
		const body = data?.body ?? [];
		const textOf = (block: (typeof body)[number] | undefined) =>
			(block?.children ?? [])
				.map((span) => span.text ?? "")
				.join("")
				.trim();
		return {
			about,
			summary: data?.summary ?? "",
			firstText: textOf(body[0]),
			lastText: textOf(body.at(-1)),
			opensWithHeading: /^h[1-6]$/.test(String(body[0]?.style)),
		};
	}

	test("/about shows its six sub-pages as white cards with an icon over the field's lower edge, in `01` §3 order to their addresses, each one link named by its H2 with its page's heading icon, network for โครงสร้างองค์กร, in a decorative tile, and from 640 px its page's lead, โครงสร้างองค์กร's the published organization page's summary and none while that page is not published: one to a row at 320, 375 and 639 px, two at 640 and 1,023 px and three at 1,024 and 1,440 px, 12 px apart below 640 px and 20 px from 640 px, each card white, radius 22, 144 px high or more from 640 px, below 640 px a short row; the field a list's, the header ending 96 px above its edge below 640 px and 128 px from 640 px, the cards starting 64 and 88 px above it, each focus ring on its card; the keyboard reaches them in order after the breadcrumb; ข้อมูลเกี่ยวกับสำนักงาน is gone", async ({
		page,
	}) => {
		test.setTimeout(90_000);
		const perRowAt = (width: number) => (width < 640 ? 1 : width < 1024 ? 2 : 3);
		const { fixture: organization } = await reservedPage(
			"organization",
			pageContent("organization"),
		);
		const response = await page.goto("/about");
		expect(response?.status(), "GET /about").toBe(200);
		await expect(navigationLink(page, "เกี่ยวกับเรา")).toHaveAttribute("aria-current", "page");
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${origin}/about`);
		const main = page.getByRole("main");
		const parts = fieldParts(page);
		const cards = aboutCardList(page);
		const items = cards.getByRole("listitem");
		// The organization page in draft: its card shows no summary, on both sides of 640 px.
		const without = await readDestinationCards(
			page,
			items,
			aboutCards(undefined),
			perRowAt,
			[320, 639, 640, 1440],
		);
		const seen: Record<string, unknown> = {
			oldRegion: await main.getByRole("region", { name: "ข้อมูลเกี่ยวกับสำนักงาน" }).count(),
			withoutOrganization: without.seen,
		};
		const expected: Record<string, unknown> = {
			oldRegion: 0,
			withoutOrganization: without.expected,
		};

		await publish("pages", organization);
		const summary = await savedSummary(organization.id);
		await page.setViewportSize(DESKTOP_VIEWPORT);
		await page.goto("/about");
		const published = await readDestinationCards(
			page,
			items,
			aboutCards(summary),
			perRowAt,
			[320, 375, 639, 640, 768, 1023, 1024, 1440],
		);
		seen.withOrganization = published.seen;
		expected.withOrganization = published.expected;

		seen.look = await readListField(page);
		expected.look = LIST_FIELD_LOOK;
		const onField = (await parts.field.count()) === 1;
		const surfaceBase = await tokenColor(page, "surface-base");
		for (const width of [375, 639, 640, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const reach = width < 640 ? FIELD_EDGE.phone : FIELD_EDGE.fromSm;
			const edge = onField ? await fieldEdge(parts.field, `at ${width} px`) : Number.NaN;
			const header = await boxOf(
				parts.header.or(main.locator("header")).first(),
				`at ${width} px: the header`,
			);
			seen[width] = {
				headerEndsAbove: Math.round(edge - header.y - header.height),
				cardsStartAbove: Math.round(edge - (await boxOf(cards, `at ${width} px: the cards`)).y),
				unbanded: onField
					? await ringsOverFieldUnbanded(cards, parts.field, surfaceBase)
					: "no field",
			};
			expected[width] = {
				headerEndsAbove: reach.room,
				cardsStartAbove: reach.overlap,
				unbanded: [],
			};
		}

		seen.keyboard = await keyboardHrefsFrom(
			page,
			parts.breadcrumb.getByRole("link"),
			ABOUT_SUBPAGES.length,
		);
		expected.keyboard = aboutCards(undefined).map(({ href }) => href);
		expect(seen, "/about's cards over the field's edge").toEqual(expected);
	});

	test("on /about under the pointer each card turns brand-primary with the deep shadow as a catalog card and stays in place with reduced motion, its focus ring inside its edge, brand-primary and accent-warm under the pointer, and opens its page by Enter; with motion allowed it rises 8 px and a press on the strip it left opens its page", async ({
		page,
	}) => {
		test.setTimeout(90_000);
		// The organization page published, so its card's press opens a page that answers.
		const { fixture: organization } = await reservedPage(
			"organization",
			pageContent("organization"),
		);
		await publish("pages", organization);
		const summary = await savedSummary(organization.id);
		await expectDestinationCardsUnderPointer(
			page,
			"/about",
			aboutCardList(page),
			aboutCards(summary),
		);
	});

	test("/about opens on the deep field with the Basic Page's header, 48 rem wide at most: without its Basic Page the H1 เกี่ยวกับเรา and no lead, then the six cards and the page's own 64 px, 80 px from 1,024 px; its draft's signed preview link opens it at /about on the field with noindex; once published its title as the H1 and its summary at body-large in white; the breadcrumb ends at เกี่ยวกับเรา either way, and the head's title and description stay", async ({
		page,
	}) => {
		const { siteTitle, separator } = await siteTitleParts(admin);
		const { fixture: about, content } = await reservedPage("about", pageContent("about"));
		const main = page.getByRole("main");
		const parts = fieldParts(page);
		const cards = aboutCardList(page);
		const titleOnField = async () =>
			(await parts.field.count()) === 1 && (await parts.title.count()) === 1
				? (await parts.title.textContent())?.trim()
				: "no H1 on the field";
		const seen: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};

		await page.goto("/about");
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("เกี่ยวกับเรา");
		await expect(page).toHaveTitle(`เกี่ยวกับเรา${separator}${siteTitle}`);
		await expect(page.locator('meta[name="description"]')).toHaveAttribute(
			"content",
			ABOUT_DESCRIPTION,
		);
		await expectBreadcrumb(page, [HOME_CRUMB], "เกี่ยวกับเรา");
		// The accessibility checks at the end see /about with its Basic Page published.
		await expectAccessibleAtEachWidth(page, "/about without its Basic Page");
		const after: Record<number, unknown> = {};
		for (const width of [375, 1023, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const end = await pageEnd(page);
			const box = await boxOf(cards, `at ${width} px: the cards`);
			after[width] = Math.round(end - box.y - box.height);
		}
		seen.noPage = {
			title: await titleOnField(),
			lead:
				(await parts.field.count()) === 1 ? await parts.header.locator("p").count() : "no field",
			cards: await cards.getByRole("listitem").count(),
			related: await main.getByRole("region", { name: RELATED_TITLE }).count(),
			after,
		};
		expected.noPage = {
			title: "เกี่ยวกับเรา",
			lead: 0,
			cards: ABOUT_SUBPAGES.length,
			related: 0,
			after: { 375: 64, 1023: 64, 1024: 80, 1440: 80 },
		};

		const link = await mintPreviewLink(admin, "pages", about.id);
		expect(link.pathname, "the preview link is the draft's URL pattern address").toBe(
			"/pages/about",
		);
		const preview = await page.goto(link.toString());
		seen.preview = {
			status: preview?.status(),
			at: new URL(page.url()).pathname,
			title: await titleOnField(),
			robots: await page.locator('meta[name="robots"]').getAttribute("content"),
		};
		expected.preview = {
			status: 200,
			at: "/about",
			title: about.title,
			robots: expect.stringMatching(/noindex/),
		};

		await publish("pages", about);
		await page.goto("/about");
		await expectBasicPage(page, about, content);
		// A borrowed page may carry an SEO title of its own.
		if (content) await expect(page).toHaveTitle(`${about.title}${separator}${siteTitle}`);
		await expectBreadcrumb(page, [HOME_CRUMB], "เกี่ยวกับเรา");
		await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
		const summary = String(
			(nativeItemOf(await readEntry(admin, "pages", about.id))?.data as { summary?: string })
				?.summary,
		);
		await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", summary);
		const header = await readHeaderOnField(page, { pills: [] });
		seen.header = header.seen;
		expected.header = header.expected;
		seen.sizes = await titleSizes(page);
		expected.sizes = TITLE_SIZES;
		const lead = parts.field.getByText(summary.split("\n")[0]);
		seen.summary =
			(await lead.count()) === 1 &&
			(await lead.evaluate((text) => {
				const style = getComputedStyle(text);
				return {
					text: (text as HTMLElement).innerText,
					type: [style.fontSize, style.lineHeight],
					colour: style.color,
				};
			}));
		expected.summary = {
			text: summary,
			type: ["18px", "30px"],
			colour: await tokenColor(page, "surface-base"),
		};
		seen.title = await titleOnField();
		expected.title = about.title;
		expect(seen, "/about's header on the field, with and without its Basic Page").toEqual(expected);
	});

	test("on /about the body follows 48 px under the cards in the 48 rem column, a body that opens with a heading 32 px lower (#380), then 48 px under it เอกสารที่เกี่ยวข้อง as file rows in white with the soft shadow, under the heading it had, in the same column, then the page's own 64 px, 80 px from 1,024 px, at 320, 639, 640, 1,023, 1,024 and 1,440 px", async ({
		page,
	}) => {
		const published = await publishedAbout();
		const { opensWithHeading } = published;
		await page.goto("/about");
		const cards = aboutCardList(page);
		const text = aboutText(page, published);
		const rows = text.related.getByRole("article");
		const shown = (await text.first.count()) === 1 && (await text.related.count()) === 1;
		const seen: Record<string, unknown> = {
			downloads: await rows.evaluateAll((articles) =>
				articles.map((row) => row.querySelectorAll("a[download]").length),
			),
			// The heading keeps its look until /about's own ticket (#712).
			label: await text.related.getByText("เอกสารเผยแพร่").count(),
		};
		const expected: Record<string, unknown> = {
			downloads: Array.from({ length: Math.max(1, await rows.count()) }, () => 1),
			label: 1,
		};
		const rowsAt = await fileRowsAsSpecified(page, { onWhite: false });
		for (const width of [320, 639, 640, 1023, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const at = `at ${width} px`;
			if (!shown) {
				seen[width] = "no body or no เอกสารที่เกี่ยวข้อง after the cards";
			} else {
				const cardsBox = await boxOf(cards, `${at}: the cards`);
				const first = await boxOf(text.first, `${at}: the body's first block`);
				const last = await boxOf(text.last, `${at}: the body's last block`);
				const related = await boxOf(text.related, `${at}: เอกสารที่เกี่ยวข้อง`);
				seen[width] = {
					bodyUnderCards: Math.round(first.y - cardsBox.y - cardsBox.height),
					bodyWidth: Math.round(first.width),
					relatedUnderBody: Math.round(related.y - last.y - last.height),
					relatedWidth: Math.round(related.width),
					roomAfter: Math.round((await pageEnd(page)) - related.y - related.height),
					rows: await fileRowsLie(text.related),
				};
			}
			const column = Math.min(HEADER_WIDEST, width - 2 * gutterAt(width));
			expected[width] = {
				// A body that opens with a heading starts 32 px lower, its heading's margin (#380).
				bodyUnderCards: opensWithHeading ? 80 : 48,
				bodyWidth: column,
				relatedUnderBody: 48,
				relatedWidth: column,
				roomAfter: width < 1024 ? 64 : 80,
				rows: rowsAt(width, await rows.count()),
			};
		}
		expect(seen, "/about's body and เอกสารที่เกี่ยวข้อง after the cards").toEqual(expected);
	});

	test("on /about the file rows under เอกสารที่เกี่ยวข้อง are whole from 320 to 1,440 px with SC 1.4.12's spacing and at a text size of 200%, and under forced colours each row, tile and button keeps an edge", async ({
		page,
		playwright,
		baseURL,
	}) => {
		await publishedAbout();
		const faults: string[] = [];
		const read = async (view: Page, state: string) => {
			await view.goto("/about");
			if (state === "spacing") await view.addStyleTag({ content: TEXT_SPACING });
			for (const width of HERO_WIDTHS) {
				await view.setViewportSize({ width, height: 900 });
				const where = `${state}, at ${width} px`;
				for (const check of [
					() => expectNoHorizontalScroll(view, where),
					() => expectNoTextCutOff(view, where, 'section[aria-labelledby="related-documents"]'),
				]) {
					await check().catch((error: Error) => faults.push(error.message.slice(0, 600)));
				}
			}
		};
		await read(page, "spacing");
		await withLargeText({ playwright, baseURL }, (large) => read(large, "200%"));
		await page.emulateMedia({ forcedColors: "active" });
		await page.goto("/about");
		const row = page.getByRole("region", { name: RELATED_TITLE }).getByRole("article").first();
		const edges: unknown[] = [];
		for (const part of [row, row.getByTestId("file-kind"), row.getByRole("link").last()]) {
			edges.push(await keepsEdge(part));
		}
		expect({ faults, edges }).toEqual({ faults: [], edges: [true, true, true] });
	});

	test("/about moves only when motion is allowed: the header's title and summary rise in as the page opens while the breadcrumb, the body and the related Documents show at once, each card reveals as it comes into the window and shows whole while it holds the keyboard's focus, and nothing moves by itself for more than five seconds; with reduced motion preferred, and on paper, nothing moves, and the page's height and each part's place are the same either way", async ({
		page,
	}) => {
		test.setTimeout(90_000);
		const published = await publishedAbout();
		const { summary } = published;
		const parts = fieldParts(page);
		const items = aboutCardList(page).getByRole("listitem");
		const text = aboutText(page, published);
		const lead = parts.field.getByText(summary.split("\n")[0]);
		const atOnce: Array<[string, Locator]> = [
			["the breadcrumb", parts.breadcrumb],
			["the body", text.first],
			["เอกสารที่เกี่ยวข้อง", text.related],
		];
		const placed: Array<[string, Locator]> = [
			["the field", parts.field],
			["the title", parts.title],
			["the cards", aboutCardList(page)],
			...atOnce,
		];
		const { seen, expected } = await readHeaderMotion(
			page,
			"/about",
			[
				["the title", parts.title],
				["the summary", lead],
			],
			atOnce,
			placed,
			true,
		);
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto("/about", { waitUntil: "commit" });
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
		// Read as the page opens, while the entrance runs: over within five seconds (WCAG 2.2 SC
		// 2.2.2), and the field's ring stands still.
		seen.selfRunning = Math.max(0, ...(await selfRunningEnds(page.locator("html")))) <= 5_000;
		expected.selfRunning = true;

		// A window shorter than the field puts every card below it as the page opens.
		const short = { width: 1440, height: 200 };
		await page.setViewportSize(short);
		await page.goto("/about");
		await pageDrawn(page);
		const waiting = [];
		for (const card of await items.all()) {
			waiting.push({
				below: (await boxOf(card, "a card")).y > short.height,
				opacity: await shownOpacity(card),
			});
		}
		seen.waiting = waiting;
		expected.waiting = ABOUT_SUBPAGES.map(() => ({ below: true, opacity: 0 }));
		const revealed = [];
		for (const card of await items.all()) {
			await card.scrollIntoViewIfNeeded();
			await expect
				.poll(() => shownOpacity(card), { message: "a card in the window shows", timeout: 3_000 })
				.toBe(1)
				.catch(() => undefined);
			revealed.push(await shownOpacity(card));
		}
		seen.revealed = revealed;
		expected.revealed = ABOUT_SUBPAGES.map(() => 1);
		// Focused where it lies, below the window, as a card reached by the keyboard is until the
		// page scrolls: only its focus shows it there.
		await page.goto("/about");
		seen.focus = await readFocusBelowWindow(items.last());
		expected.focus = SHOWN_BY_FOCUS_ALONE;
		await page.emulateMedia({ reducedMotion: "reduce" });
		expect(seen, "/about's motion, and nothing moving without it").toEqual(expected);
	});

	test.describe("without JavaScript", () => {
		test.use({ javaScriptEnabled: false });

		test("/about shows its header on the field, its six cards, its body and its related Documents with their downloads whole, at 375 and 1440 px", async ({
			page,
		}) => {
			const published = await publishedAbout();
			const { summary } = published;
			await page.goto("/about");
			const parts = fieldParts(page);
			const cards = aboutCardList(page);
			const text = aboutText(page, published);
			const { seen, expected } = await readWholeAtTwoWidths(page, [
				["the breadcrumb", parts.breadcrumb],
				["the title on the field", parts.field.getByRole("heading", { level: 1 })],
				["the summary on the field", parts.field.getByText(summary.split("\n")[0])],
				...ABOUT_SUBPAGES.map(
					(label) =>
						[`the card ${label}`, cards.getByRole("link", { name: label, exact: true })] as [
							string,
							Locator,
						],
				),
				["the body", text.first],
				["เอกสารที่เกี่ยวข้อง", text.related],
				[
					"a related Document's download",
					text.related.getByRole("link", { name: /^ดาวน์โหลด/ }).first(),
				],
			]);
			expect(seen, "/about whole without JavaScript").toEqual(expected);
		});
	});
});

test("/about/organization renders the published organization Basic Page under เกี่ยวกับเรา, and /pages/organization leads there", async ({
	page,
}) => {
	const { fixture: organization, content } = await reservedPage(
		"organization",
		pageContent("organization"),
	);
	await publish("pages", organization);

	const response = await page.goto("/pages/organization");
	expect(response?.status(), "GET /pages/organization, redirected").toBe(200);
	expect(new URL(page.url()).pathname).toBe("/about/organization");
	await expectBasicPage(page, organization, content);
	await expectAboutSubpage(page, "/about/organization", organization.title);
	// The Post page's header on the field (Feature 012 #368). A borrowed page comes without the
	// suite's knowing its summary.
	const { seen, expected } = await readHeaderOnField(page, {
		pills: [],
		under: content && { text: content.summary, lines: 1 },
	});
	expect(seen, "the organization page's header on the field").toEqual(expected);
	expect(await titleSizes(page), "its H1 on both sides of sm and lg").toEqual(TITLE_SIZES);
	const field = fieldParts(page).field;
	const gaps: number[] = [];
	for (const width of [1023, 1024]) {
		await page.setViewportSize({ width, height: 900 });
		gaps.push(
			await field.evaluate((band) => {
				const text = band.nextElementSibling!;
				const { top } = text.getBoundingClientRect();
				const inside = parseFloat(getComputedStyle(text).paddingTop);
				return Math.round(top + inside - band.getBoundingClientRect().bottom);
			}),
		);
	}
	expect(gaps, "the text under the field, below lg and from it").toEqual([32, 40]);
});

// A Basic Page opens on the light hero, centred, its text in one column on white under it, then its
// related Documents as file rows (Feature 021 #699, #705; spec #692 "Basic Pages").
// /about/organization keeps the deep field until its own ticket.
test.describe("a Basic Page", () => {
	/** The summary, with the line break staff typed. */
	const SUMMARY = `${SYNTHETIC_FIXTURE_MARK} สรุปของหน้าบรรทัดแรก\n${SYNTHETIC_FIXTURE_MARK} สรุปของหน้าบรรทัดที่สอง`;
	/** The body's first and last paragraphs, a heading between them. */
	const BODY_START = `${SYNTHETIC_FIXTURE_MARK} ย่อหน้าแรกของเนื้อหา`;
	const BODY_HEADING = `${SYNTHETIC_FIXTURE_MARK} หัวข้อในเนื้อหา`;
	const BODY_END = `${SYNTHETIC_FIXTURE_MARK} ย่อหน้าสุดท้ายของเนื้อหา`;
	const BODY = [
		portableTextBlock(BODY_START),
		portableTextBlock(BODY_HEADING, "h2"),
		portableTextBlock(BODY_END),
	];
	const RELATED = "เอกสารที่เกี่ยวข้อง";
	/** The drawings at the hero's top corners: a page's own, and any other's. */
	const DRAWINGS = { privacy: ["shield", "document"], other: ["care", "people"] };
	/** Its summary, body and two related Documents, the first superseded. */
	let full: DraftFixture;
	let related: DraftFixture[];
	/** A body and no summary. */
	let noSummary: DraftFixture;
	/** A summary and the related Documents, no body. */
	let documentsOnly: DraftFixture;
	/** Its title alone. */
	let titleOnly: DraftFixture;
	const pathOf = (fixture: DraftFixture) => `/pages/${fixture.slug}`;

	/** The parts of a Basic Page, as the page shows them now. */
	function basicParts(page: Page) {
		const main = page.getByRole("main");
		const hero = main.getByTestId("page-hero");
		const region = main.getByRole("region", { name: RELATED });
		return {
			main,
			hero,
			breadcrumb: hero.getByRole("navigation", { name: "เส้นทางนำทาง" }),
			title: hero.getByRole("heading", { level: 1 }),
			summary: hero.getByText(SUMMARY, { exact: true }),
			card: hero.getByTestId("picture-frame"),
			start: main.getByText(BODY_START, { exact: true }),
			end: main.getByText(BODY_END, { exact: true }),
			region,
			rows: region.getByRole("article"),
		};
	}

	/** How the hero of a Basic Page lies as the page is laid out now. */
	function basicHeroForm(page: Page) {
		const { hero, breadcrumb, title, summary, card } = basicParts(page);
		return heroFormOf(page, { hero, words: [breadcrumb, title, summary], title, card });
	}

	test.beforeAll(async () => {
		related = [];
		for (const status of ["superseded", "current"]) {
			const document = await createSyntheticDocument(admin, `page-related-${status}`, {
				// 11.8 KB, a size whose words take two lines of the download at 320 px.
				file: await uploadSyntheticPdf(admin, undefined, 12_083),
				data: { document_at: DOCUMENT_AT, fiscal_year: 2569, domain_status: status },
			});
			await publish("documents", document);
			related.push(document);
		}
		const references = { documents: related.map((document) => document.id) };
		full = await createPage("basic-full", { data: { summary: SUMMARY, body: BODY }, references });
		noSummary = await createPage("basic-no-summary", { data: { body: BODY } });
		documentsOnly = await createPage("basic-documents", { data: { summary: SUMMARY }, references });
		titleOnly = await createPage("basic-title");
		for (const fixture of [full, noSummary, documentsOnly, titleOnly]) {
			await publish("pages", fixture);
		}
	});

	test("it opens on the light hero, centred: the breadcrumb, its title as the page's one H1 and its summary with its line breaks, 736 px wide at most, one under another; two drawings at the top corners from 1,024 px that reach no word and none below, a shield and a document on the privacy page; no date, chip or card; the wave takes the white of the text; a page without a summary has none", async ({
		page,
	}) => {
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		await page.goto(pathOf(full));
		const white = await tokenColor(page, "surface-base");
		const { hero, summary, title } = basicParts(page);
		seen.page = {
			headings: await page.getByRole("heading", { level: 1 }).allTextContents(),
			dates: await hero.locator("time").count(),
			links: await hero.getByRole("link").allTextContents(),
			lines: (await summary.count()) === 1 && (await shownLines(summary)).lines,
			smallTargets: await smallTargets(hero),
			wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
		};
		expected.page = {
			headings: [full.title],
			dates: 0,
			links: ["หน้าแรก"],
			lines: 2,
			smallTargets: [],
			wave: { wave: white, whole: true, next: white },
		};
		const form = (words: number, width: number, drawings: string[]) => ({
			words,
			stacked: true,
			centred: true,
			aligned: true,
			card: "none",
			drawings: width >= 1024 ? drawings : [],
			hidden: true,
			covered: [],
		});
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			const box = await shownBox(summary);
			seen[width] = {
				form: await basicHeroForm(page),
				titleSize: (await title.count()) === 1 && Math.round((await textStyle(title)).size * 10),
				summary: box && box.width <= 736.5,
			};
			expected[width] = {
				form: form(3, width, DRAWINGS.other),
				titleSize: Math.round(Math.min(52, Math.max(30, width * 0.044)) * 10),
				summary: true,
			};
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
		await page.goto(pathOf(noSummary));
		seen.noSummary = [await basicHeroForm(page), await hero.locator("p").count()];
		expected.noSummary = [form(2, 1440, DRAWINGS.other), 0];
		const { fixture: privacy } = await reservedPage("privacy", pageContent("privacy"));
		await publish("pages", privacy);
		await page.goto("/pages/privacy");
		seen.privacy = await drawingsShown(hero);
		expected.privacy = { names: DRAWINGS.privacy, hidden: true };
		expect(seen, "a Basic Page's hero").toEqual(expected);
	});

	test("the text is one centred column on white, 960 px wide at most, 12 to 28 px under the hero; 48 px under it เอกสารที่เกี่ยวข้อง in the same column with no label over it, its file rows 12 px apart on the page's tint, the superseded one's label under its title, each title an H3; then 28 to 56 px; without a body the Documents start where it would, and a page with its title alone ends with its hero and that room", async ({
		page,
	}) => {
		const { hero, start, end, region, rows } = basicParts(page);
		const fluid = (width: number, least: number, share: number, most: number) =>
			Math.round(Math.min(most, Math.max(least, width * share)));
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		const footerTop = async () => (await boxOf(page.getByRole("contentinfo"), "the footer")).y;

		await page.goto(pathOf(full));
		seen.related = {
			headings: await region.getByRole("heading", { level: 2 }).allTextContents(),
			label: await region.getByText("เอกสารเผยแพร่").count(),
			levels: await rows
				.getByRole("heading")
				.evaluateAll((titles) => titles.map((title) => title.localName)),
			rows: (await fileRowsOf(rows)).map(({ lines, page, download }) => [
				lines,
				page,
				download?.[0],
			]),
		};
		expected.related = {
			headings: [RELATED],
			label: 0,
			levels: ["h3", "h3"],
			rows: related.map(({ title, slug }, index) => [
				["ปีงบประมาณ 2569 · PDF · 11.8 KB", title, ...(index === 0 ? ["ถูกแทนที่แล้ว"] : [])],
				`/documents/${slug}`,
				`ดาวน์โหลด ${title} (PDF, 11.8 KB)`,
			]),
		};
		const rowsAt = await fileRowsAsSpecified(page, { onWhite: true });
		for (const width of [320, 639, 640, 767, 768, 1007, 1008, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const at = `at ${width} px`;
			const heroBox = await shownBox(hero);
			const first = await boxOf(start, `${at}: the text`);
			const last = await boxOf(end, `${at}: the text's end`);
			const documents = await boxOf(region, `${at}: ${RELATED}`);
			const two = await boxOf(rows.nth(1), at);
			seen[width] = heroBox && {
				under: Math.round(first.y - heroBox.y - heroBox.height),
				widths: [Math.round(first.width), Math.round(documents.width)],
				centred: Math.abs(first.x + first.width / 2 - width / 2) <= 1,
				related: Math.round(documents.y - last.y - last.height),
				rows: await fileRowsLie(region),
				after: Math.round((await footerTop()) - two.y - two.height),
			};
			const column = Math.min(960, width - 2 * gutterAt(width));
			expected[width] = {
				under: fluid(width, 12, 0.02, 28),
				widths: [column, column],
				centred: true,
				related: 48,
				rows: rowsAt(width),
				after: fluid(width, 28, 0.04, 56),
			};
		}
		for (const [name, fixture] of [
			["documents alone", documentsOnly],
			["title alone", titleOnly],
		] as const) {
			// A window this low leaves no room under the hero by itself.
			await page.setViewportSize({ width: 1440, height: 300 });
			await page.goto(pathOf(fixture));
			const heroBox = await shownBox(hero);
			const under = heroBox ? heroBox.y + heroBox.height : NaN;
			seen[name] = {
				related: await region.count(),
				room: Math.round(
					(fixture === titleOnly ? await footerTop() : (await boxOf(region, name)).y) - under,
				),
			};
			expected[name] = fixture === titleOnly ? { related: 0, room: 56 } : { related: 1, room: 28 };
		}
		expect(seen, "the text and เอกสารที่เกี่ยวข้อง").toEqual(expected);
	});

	test("every text is whole from 320 to 1,440 px with the longest title and a long web address in the summary, as it is, with SC 1.4.12's spacing and at a text size of 200%; the page never scrolls sideways and no drawing reaches a word", async ({
		page,
		playwright,
		baseURL,
	}) => {
		test.setTimeout(120_000);
		const long = await createPage("basic-long", {
			data: {
				title: LONGEST_TITLE,
				summary: `${SYNTHETIC_FIXTURE_MARK} ${LONG_TITLE} https://example.invalid/documents/annual-health-service-plan-of-the-district-public-health-office-2570.pdf`,
				body: BODY,
			},
			references: { documents: related.map((document) => document.id) },
		});
		await publish("pages", long);
		const faults: string[] = [];
		const read = async (view: Page, state: string) => {
			await view.goto(pathOf(long));
			if (state === "spacing") await view.addStyleTag({ content: TEXT_SPACING });
			const { hero } = basicParts(view);
			if (!(await hero.count())) faults.push("no hero");
			for (const width of HERO_WIDTHS) {
				await view.setViewportSize({ width, height: 900 });
				const where = `${state}, at ${width} px`;
				for (const check of [
					() => expectNoHorizontalScroll(view, where),
					() => expectNoTextCutOff(view, where, "main"),
				]) {
					await check().catch((error: Error) => faults.push(error.message.slice(0, 600)));
				}
				if (await hero.count()) {
					for (const words of await wordsUnderDrawings(hero)) {
						faults.push(`${where}: a drawing over ${words}`);
					}
					if (state === "200%" && width < 480 && !(await nameOnOwnLine(hero))) {
						faults.push(`${where}: the breadcrumb's last name beside its links`);
					}
				}
			}
		};
		await read(page, "as it is");
		await read(page, "spacing");
		await withLargeText({ playwright, baseURL }, (large) => read(large, "200%"));
		expect(faults).toEqual([]);
	});

	test("a draft Basic Page's signed preview link opens it at /pages/{slug} on the light hero, with noindex", async ({
		page,
	}) => {
		const draft = await createPage("basic-preview", { data: { summary: SUMMARY } });
		const link = await mintPreviewLink(admin, "pages", draft.id);
		const response = await page.goto(link.toString());
		const { title } = basicParts(page);
		expect({
			address: link.pathname,
			status: response?.status(),
			inHero: (await title.count()) === 1 && (await title.textContent())?.trim(),
			robots: await page.locator('meta[name="robots"]').getAttribute("content"),
		}).toEqual({
			address: pathOf(draft),
			status: 200,
			inHero: draft.title,
			robots: expect.stringMatching(/noindex/),
		});
	});

	test("its hero, its text and its related Documents show at once, and its drawing plays one round, where motion is allowed; with reduced motion preferred, and on paper, nothing moves, and the page is as high either way", async ({
		page,
	}) => {
		const { main, hero, title, summary, start, region } = basicParts(page);
		const running = () => page.evaluate(() => document.getAnimations().length);
		const height = () => page.evaluate(() => document.documentElement.scrollHeight);
		await page.goto(pathOf(full));
		const still = { running: await running(), held: await heldBack(main), height: await height() };
		await page.emulateMedia({ reducedMotion: "no-preference", media: "print" });
		await page.goto(pathOf(full));
		const paper = { running: await running(), held: await heldBack(main) };
		await page.emulateMedia({ media: "screen" });
		await page.goto(pathOf(full));
		const atOnce: unknown[] = [];
		for (const part of [title, summary, start, region]) {
			atOnce.push((await part.count()) === 1 ? await entersAfter(part) : "missing");
		}
		expect({
			still,
			paper,
			atOnce,
			drawings: (await hero.count()) === 1 && (await drawingRounds(hero)),
			height: await height(),
		}).toEqual({
			still: { running: 0, held: [], height: still.height },
			paper: { running: 0, held: [] },
			atOnce: [-1, -1, -1, -1],
			// The people stand still.
			drawings: roundsOf(["care"]),
			height: still.height,
		});
	});

	test.describe("without JavaScript", () => {
		test.use({ javaScriptEnabled: false });

		test("it shows its hero, its body and its related Documents with their downloads whole, at 375 and 1440 px", async ({
			page,
		}) => {
			await page.goto(pathOf(full));
			const { breadcrumb, title, summary, start, region } = basicParts(page);
			const { seen, expected } = await readWholeAtTwoWidths(page, [
				["the breadcrumb", breadcrumb],
				["the title", title],
				["the summary", summary],
				["the body", start],
				[RELATED, region],
				...related.map(
					(document) =>
						[
							`${document.title}'s download`,
							region.getByRole("link", { name: `ดาวน์โหลด ${document.title} (PDF, 11.8 KB)` }),
						] as [string, Locator],
				),
			]);
			expect(seen, "the page whole without JavaScript").toEqual(expected);
		});
	});
});

test("the footer links to the privacy and accessibility Basic Pages only while they are published", async ({
	page,
}) => {
	const [{ fixture: privacy }, { fixture: accessibility }] = [
		await reservedPage("privacy"),
		await reservedPage("accessibility"),
	];
	const [privacyLabel, accessibilityLabel] = FOOTER_PAGES.map(({ label }) => label);

	await page.goto("/");
	expect(await footerLinks(page), "drafts get no footer link").toEqual([]);

	await publish("pages", privacy);
	await page.goto("/");
	expect(await footerLinks(page)).toEqual([privacyLabel]);

	await publish("pages", accessibility);
	await page.goto("/");
	expect(await footerLinks(page)).toEqual([privacyLabel, accessibilityLabel]);
	await expect(
		page.getByRole("contentinfo").getByRole("link", { name: accessibilityLabel }),
	).toHaveAttribute("href", "/pages/accessibility");
	await page.getByRole("contentinfo").getByRole("link", { name: privacyLabel }).click();
	await expect(page).toHaveURL("/pages/privacy");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(privacy.title);

	await unpublish("pages", privacy);
	await page.goto("/");
	expect(await footerLinks(page)).toEqual([accessibilityLabel]);
});

test.describe("accessibility and reflow", () => {
	let paths: string[];

	test.beforeAll(async () => {
		const policy = await createDocument("a11y", "policy");
		await publish("documents", policy);
		// The longest title a Basic Page's fixture holds, on the field and in its related row, so
		// nothing passes the window at 320 px (Feature 012 #368).
		const related = await createSyntheticDocument(admin, "a11y-related", {
			data: { title: `${SYNTHETIC_FIXTURE_MARK} เอกสาร ${LONG_TITLE}` },
		});
		await publish("documents", related);
		const basic = await createPage("a11y", {
			data: {
				...pageData(pageContent("a11y")),
				title: `${SYNTHETIC_FIXTURE_MARK} หน้า ${LONG_TITLE}`,
			},
			references: { documents: [related.id] },
		});
		await publish("pages", basic);
		const organization = nativeItemOf(await readEntry(admin, "pages", "organization"));
		paths = [
			"/about",
			`/pages/${basic.slug}`,
			"/about/policies",
			"/about/plans",
			"/about/results",
			// The empty page past the end of a list.
			"/about/policies?page=2",
			// Only while it is published, so that no real address lands in the 404 log.
			...(organization?.status === "published" ? ["/about/organization"] : []),
		];
	});

	testAccessibilityAndReflow("the About and Basic Pages", () => paths);
});
