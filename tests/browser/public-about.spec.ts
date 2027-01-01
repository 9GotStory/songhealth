// About pages, Basic Pages and About Document pages (#60; spec #51 "Public reads" (Basic Pages,
// About), `03` §3, §5, §14 and §17).
//
// A citizen reads a published Basic Page at /pages/{slug}; a draft, unpublished or unknown one
// answers the site 404. The reserved Basic Pages `about` and `organization` render at /about and
// /about/organization, and their /pages/ addresses redirect there permanently. /about links to
// every About sub-page whether or not its own Basic Page exists. The footer links to the reserved
// Basic Pages `privacy` and `accessibility` only while they are published. /about/policies,
// /about/plans and /about/results list the published Documents of the Document Type `policy`,
// `plan` and `result`, newest publication first. /about opens on the light hero with its six
// sub-pages as cards, and each of the six on the same hero with the six as chips (Feature 021 #712;
// spec #692 "About"). /about/leadership lists the publicly visible Personnel that have a Leadership
// order, ascending, with ties broken by name, the first in its hero's card (#61; #713).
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
	cmsRequest,
	createSyntheticDocument,
	createSyntheticEntry,
	createSyntheticPerson,
	deleteMedia,
	devAdminActor,
	mintPreviewLink,
	nativeDataOf,
	nativeItemOf,
	nativeRefusalOf,
	portableTextBlock,
	publishEntryAt,
	readEntry,
	removeSuiteFixtures,
	SYNTHETIC_FIXTURE_MARK,
	syntheticSlug,
	unpublishEntry,
	updateEntry,
	uploadSyntheticMedia,
	uploadSyntheticPdf,
	type CmsActor,
	type DraftFields,
	type DraftFixture,
} from "./cms.helpers";
import {
	BorrowedEntries,
	DESKTOP_VIEWPORT,
	HOME_CRUMB,
	LeadingEntries,
	HERO_WIDTHS,
	LONGEST_TITLE,
	fileRowsAsSpecified,
	fileRowsLie,
	fileRowsOf,
	keepsEdge,
	boxOf,
	drawingRounds,
	drawingsShown,
	entersAfter,
	expect,
	expectAboutSubpage,
	expectBreadcrumb,
	expectNoHorizontalScroll,
	expectNoTextCutOff,
	expectSiteNotFound,
	gutterAt,
	heldBack,
	heroFormOf,
	listedItem,
	listedTitles,
	ownTitles,
	readWholeAtTwoWidths,
	roundsOf,
	shownBox,
	shownLines,
	siteTitleParts,
	smallTargets,
	test,
	testAccessibilityAndReflow,
	textStyle,
	TEXT_SPACING,
	tokenColor,
	menuEntry,
	nameOnOwnLine,
	waveAndNext,
	withLargeText,
	wordsUnderDrawings,
	heroFormAsSpecified,
	fluid,
	linesOf,
	serviceCardTints,
	itemsPerRow,
	sectionAround,
	tokenShadow,
	serviceCardAnswers,
	itemPageMotion,
	lightsOf,
	itemPageMotionAsSpecified,
	itemPageKeyboard,
	chipsOf,
	chipsWith,
	shownAddress,
	shownWhole,
	roomUnderHero,
	whileNonePublished,
	emptyStateShown,
	emptyStateAsSpecified,
	fileRowAnswers,
	emptyViewShown,
	emptyViewAsSpecified,
	listMotion,
	MOBILE_VIEWPORT,
	PHONE_VIEWPORT,
	stopsMissed,
	expectFocusRingWhole,
	pressedView,
	expectTextsWhole,
	aboutChips,
	borrowPersonnel,
	edgesUnderForcedColours,
	expectAccessibleAtEachWidth,
	COMMON_NAMES,
	LONG_PERSON,
	namesCutInside,
	OFF_CENTRE_CROP,
	OFF_CENTRE_FOCAL_POINT,
	pageDrawn,
	personAsSpecified,
	personCardAsSpecified,
	personCardLook,
	personShown,
	settled,
	shownOpacity,
} from "./public.helpers";

/**
 * The About Document pages, each with the Document Type it lists (spec #51) and its lead.
 */
const ABOUT_DOCUMENT_PAGES = [
	{
		path: "/about/policies",
		type: "policy",
		title: "นโยบาย",
		lead: "เอกสารนโยบายของสำนักงานสาธารณสุขอำเภอสอง",
	},
	{
		path: "/about/plans",
		type: "plan",
		title: "แผนงาน",
		lead: "เอกสารแผนงานของสำนักงานสาธารณสุขอำเภอสอง",
	},
	{
		path: "/about/results",
		type: "result",
		title: "ผลการดำเนินงาน",
		lead: "เอกสารผลการดำเนินงานของสำนักงานสาธารณสุขอำเภอสอง",
	},
] as const;

/**
 * The About sub-pages /about shows as cards, in `01` §3 order, each with its drawing, the token its
 * tint starts from and its page's lead (Feature 021 #712; spec #692 "About"): first
 * โครงสร้างองค์กร, with the published `organization` page's summary, `organization`, none while that
 * page is not published.
 */
const aboutCards = (organization: string | undefined) => [
	{
		title: "โครงสร้างองค์กร",
		href: "/about/organization",
		drawing: "station",
		tint: "sage",
		summary: organization,
	},
	{
		title: "ผู้บริหาร",
		href: "/about/leadership",
		drawing: "people",
		tint: "sky",
		summary: "ผู้บริหารของสำนักงานสาธารณสุขอำเภอสอง",
	},
	{
		title: "บุคลากร",
		href: "/about/personnel",
		drawing: "care",
		tint: "peach",
		summary: "บุคลากรของสำนักงานสาธารณสุขอำเภอสอง แยกตามหน่วยงาน",
	},
	{
		title: "นโยบาย",
		href: "/about/policies",
		drawing: "shield",
		tint: "accent-warm",
		summary: "เอกสารนโยบายของสำนักงานสาธารณสุขอำเภอสอง",
	},
	{
		title: "แผนงาน",
		href: "/about/plans",
		drawing: "document",
		tint: "plain-visual-to",
		summary: "เอกสารแผนงานของสำนักงานสาธารณสุขอำเภอสอง",
	},
	{
		title: "ผลการดำเนินงาน",
		href: "/about/results",
		drawing: "folder",
		tint: "procurement-border",
		summary: "เอกสารผลการดำเนินงานของสำนักงานสาธารณสุขอำเภอสอง",
	},
];

/**
 * The About sub-pages by name and address, in that order: /about's cards, and each page's chips.
 */
const ABOUT_CHIPS = aboutCards(undefined).map(({ title, href }) => [title, href] as const);

/** The About sub-pages by name. */
const ABOUT_SUBPAGES = ABOUT_CHIPS.map(([title]) => title);

/** The space between `part` and the footer, in px. */
async function roomAfter(page: Page, part: Locator) {
	const end = await boxOf(part, "the page's last part");
	const footer = await boxOf(page.getByRole("contentinfo"), "the footer");
	return Math.round(footer.y - end.y - end.height);
}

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

/** The runtime's own Basic Pages as they were before the running test wrote them anew. */
const rewritten = new Map<
	string,
	{ data: Record<string, unknown>; documents: string[]; publishedAt: string }
>();

/** The Documents the Basic Page `id` links to, in order, as the native API gives them. */
async function linkedDocuments(id: string): Promise<string[]> {
	const path = `/_emdash/api/content/pages/${encodeURIComponent(id)}/references/page_documents/children`;
	const read = await cmsRequest(admin, path);
	expect(read.ok, `the Documents of ${id}: ${nativeRefusalOf(read)}`).toBe(true);
	return (nativeDataOf(read)?.children as Array<{ id: string }>).map((child) => child.id);
}

/**
 * Write `data` and `documents` on the Basic Page `id` and publish it. A published page stays so
 * meanwhile: a page returned to draft would keep the links its last save started from, and drop
 * one it had before that (docs/agents/emdash-1.1.0.md, "A draft's links").
 */
async function writePage(
	id: string,
	data: Record<string, unknown>,
	documents: string[],
	publishedAt?: string,
) {
	const saved = await updateEntry(admin, "pages", id, { data, references: { documents } });
	expect(saved.ok, `writing the Basic Page ${id}: ${nativeRefusalOf(saved)}`).toBe(true);
	await publishEntryAt(admin, "pages", id, publishedAt);
}

/**
 * The Basic Page at a reserved slug, published for the running test with `body` and `documents`,
 * and with `fields` such as a title. afterEach writes the runtime's own page back as it was.
 */
async function rewritePage(
	slug: string,
	{
		body,
		documents,
		...fields
	}: { body: unknown[]; documents: DraftFixture[]; title?: string; summary?: string },
): Promise<string> {
	const ids = documents.map(({ id }) => id);
	const known = await readEntry(admin, "pages", slug);
	const own = known.ok ? nativeItemOf(known)! : undefined;
	const id = own ? String(own.id) : (await createPage(slug, { slug })).id;
	if (own && !rewritten.has(id)) {
		expect([own.status, own.draftRevisionId ?? null], `the runtime's own ${slug}`).toEqual([
			"published",
			null,
		]);
		const data = own.data as Record<string, unknown>;
		rewritten.set(id, {
			data: { title: data.title, summary: data.summary, body: data.body ?? [] },
			documents: await linkedDocuments(id),
			publishedAt: String(own.publishedAt),
		});
	}
	await writePage(id, { body, ...fields }, ids, rewritten.get(id)?.publishedAt);
	return id;
}

/** Write every page `rewritePage` changed back as it was. */
async function writePagesBack(): Promise<void> {
	for (const [id, { data, documents, publishedAt }] of rewritten) {
		await writePage(id, data, documents, publishedAt);
		expect(await linkedDocuments(id), `the Documents of ${id}, written back`).toEqual(documents);
		rewritten.delete(id);
	}
}

/** A table's cell: its words alone, or with what staff set on it. */
type TableCell =
	string | { text: string; textAlign?: string; colspan?: number; colwidth?: number[] };

/**
 * A table block as the Admin's editor saves one (docs/agents/emdash-1.1.0.md, "A table is one
 * block"), its first row a header row unless `header` is false.
 */
function tableBlock(rows: TableCell[][], { header = true } = {}): Record<string, unknown> {
	const key = () => crypto.randomUUID().slice(0, 8);
	return {
		_type: "table",
		_key: key(),
		hasHeaderRow: header,
		rows: rows.map((cells, index) => ({
			_type: "tableRow",
			_key: key(),
			cells: cells.map((cell) => {
				const { text, ...set } = typeof cell === "string" ? { text: cell } : cell;
				return {
					_type: "tableCell",
					_key: key(),
					content: [{ _type: "span", _key: key(), text, marks: [] }],
					...(header && index === 0 ? { isHeader: true } : {}),
					...set,
				};
			}),
		})),
	};
}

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
	try {
		await writePagesBack();
	} finally {
		await borrowed.giveBack(admin);
	}
});

test.afterAll(() => removeSuiteFixtures(admin));

/** The parts of an About Document page, as the page shows them now. */
function listParts(page: Page) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	return {
		main,
		hero,
		title: hero.getByRole("heading", { level: 1 }),
		lead: hero.locator("h1 ~ p"),
		list: main.getByRole("list").filter({ has: page.getByRole("article") }),
		rows: main.getByRole("article"),
		pager: page.getByRole("navigation", { name: "การแบ่งหน้า" }),
		message: main.getByTestId("empty-panel"),
	};
}

// First in the suite, while the runtime holds only its own Documents: each is returned to draft for
// the test and published again at its own date (public.helpers.ts whileNonePublished).
test("while no Document is published, นโยบาย, แผนงาน and ผลการดำเนินงาน each show ยังไม่มีเอกสาร and their name in the empty state's card, with a folder, no way back, no row and no pager", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const { hero, message, rows, pager } = listParts(page);
	await whileNonePublished(admin, "documents", async () => {
		for (const { path, title } of ABOUT_DOCUMENT_PAGES) {
			const response = await page.goto(path);
			seen[path] = {
				status: response?.status(),
				rows: await rows.count(),
				pager: await pager.count(),
				empty: await emptyStateShown(message, hero),
				chips: await aboutChips(page).getByRole("link").count(),
			};
			expected[path] = {
				chips: ABOUT_CHIPS.length,
				status: 200,
				rows: 0,
				pager: 0,
				empty: await emptyStateAsSpecified(page, `ยังไม่มีเอกสาร${title}`, "folder"),
			};
		}
	});
	expect(seen).toEqual(expected);
});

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

/** When a Document of the rows' cases was written, as its facts line shows it. */
const DOCUMENT_AT = "2026-09-23T17:30:00.000Z";

// The Documents of นโยบาย, แผนงาน and ผลการดำเนินงาน are file rows on the page's colour, as those of
// /documents are (Feature 021 #712; spec #692 "About").
test.describe("the rows of an About Document page", () => {
	/** Each page's three Documents, newest first: superseded, expired and current. */
	const shown = new Map<string, Array<Awaited<ReturnType<typeof createSyntheticDocument>>>>();
	/** They lead their lists until the block ends, then go back to draft. */
	const leading = new LeadingEntries();

	test.beforeAll(async () => {
		for (const { type } of ABOUT_DOCUMENT_PAGES) {
			const made = [];
			for (const status of ["superseded", "expired", "current"]) {
				made.push(
					await createSyntheticDocument(admin, `row-${type}-${status}`, {
						file: await uploadSyntheticPdf(admin, undefined, 12_083),
						data: {
							summary: `${SYNTHETIC_FIXTURE_MARK} สรุปเอกสารสำหรับประชาชน`,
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
			shown.set(type, made);
		}
	});

	test.afterAll(() => leading.release(admin));

	test("each is a file row: its kind, a line of its type, fiscal year, kind and size, its title as an H2 to its page, ถูกแทนที่แล้ว or หมดอายุแล้ว under the title of a superseded or an expired one, and ดาวน์โหลด to its file; no summary and no date", async ({
		page,
	}) => {
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const { path, type, title } of ABOUT_DOCUMENT_PAGES) {
			await page.goto(path);
			const { main, rows } = listParts(page);
			seen[path] = {
				levels: await rows
					.getByRole("heading")
					.evaluateAll((all) => [...new Set(all.map((heading) => heading.localName))]),
				dates: await main.locator("time").count(),
				rows: (await fileRowsOf(rows)).slice(0, 3),
			};
			const status = ["ถูกแทนที่แล้ว", "หมดอายุแล้ว", undefined];
			expected[path] = {
				levels: ["h2"],
				dates: 0,
				rows: shown.get(type)!.map((document, index) => ({
					kind: ["PDF", true],
					lines: [
						[title, "ปีงบประมาณ 2569", "PDF", "11.8 KB"].join(" · "),
						document.title,
						...(status[index] ? [status[index]] : []),
					],
					page: `/documents/${document.slug}`,
					download: [
						`ดาวน์โหลด ${document.title} (PDF, 11.8 KB)`,
						`/_emdash/api/media/file/${document.file.storageKey}`,
						document.file.filename,
					],
					links: 2,
				})),
			};
		}
		expect(seen).toEqual(expected);
	});

	test("the rows stand 12 px apart as wide as the page's content, 28 to 56 px under the hero, each radius 20 in white with the soft shadow, its tile, its words and its button as a row's on /documents, at every width", async ({
		page,
	}) => {
		test.setTimeout(60_000);
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const { path } of ABOUT_DOCUMENT_PAGES) {
			await page.setViewportSize(DESKTOP_VIEWPORT);
			await page.goto(path);
			const { hero, list } = listParts(page);
			const rowsAt = await fileRowsAsSpecified(page, { onWhite: false });
			for (const width of HERO_WIDTHS) {
				await page.setViewportSize({ width, height: 900 });
				const [rows, over] = [await shownBox(list), await shownBox(hero)];
				seen[`${path} at ${width} px`] = {
					rows: await fileRowsLie(list),
					across: rows && Math.round(rows.width),
					under: rows && over && Math.round(rows.y - over.y - over.height),
				};
				expected[`${path} at ${width} px`] = {
					rows: rowsAt(width),
					across: Math.min(1200, width - 2 * gutterAt(width)),
					under: Math.round(fluid(width, 28, 0.04, 56)),
				};
			}
		}
		expect(seen).toEqual(expected);
	});

	test("in a row of แผนงาน the title is underlined under the pointer and the button turns brand-primary, each alone, and the row and the list stay as they are with motion allowed", async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto("/about/plans");
		const { list, rows } = listParts(page);
		await rows.first().scrollIntoViewIfNeeded();
		await page.waitForTimeout(1_000);
		const { seen, expected } = await fileRowAnswers(page, rows, list);
		expect(seen).toEqual(expected);
	});
});

test.describe("a full page of แผนงาน", () => {
	const PATH = "/about/plans";
	/** One more than a page holds, newest first. */
	const plans: DraftFixture[] = [];
	const leading = new LeadingEntries();

	test.beforeAll(async () => {
		for (let index = 0; index <= DOCUMENT_PAGE_SIZE; index += 1) {
			const document = await createDocument(`page-${String(index).padStart(2, "0")}`, "plan");
			await publishEntryAt(admin, "documents", document.id);
			leading.hold("documents", document);
			plans.unshift(document);
		}
	});

	test.afterAll(() => leading.release(admin));

	test("it pages with the page number in the address; a page past the last keeps the hero and shows ไม่พบเอกสารในหน้านี้ in the empty state's card, whose way back is the first page, with no pager", async ({
		page,
	}) => {
		const { hero, rows, pager, message } = listParts(page);
		await page.goto(PATH);
		const listed = async () => ownTitles(await listedTitles(page), plans);
		const titles = plans.map(({ title }) => title);
		expect(await listed(), "the first page").toEqual(titles.slice(0, DOCUMENT_PAGE_SIZE));
		await pager.getByRole("link", { name: "หน้าถัดไป" }).click();
		await expect(page).toHaveURL(`${PATH}?page=2`);
		expect(await listed(), "the second page").toEqual(titles.slice(DOCUMENT_PAGE_SIZE));
		const chosen = aboutChips(page).getByRole("link", { name: "แผนงาน", exact: true });
		await expect(chosen, "the second page's chip").toHaveAttribute("aria-current", "true");
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
			"href",
			`${origin}${PATH}?page=2`,
		);
		const past = {
			message,
			rows,
			pager,
			words: "ไม่พบเอกสารในหน้านี้",
			label: "กลับไปหน้าแรกของรายการ",
		};
		const response = await page.goto(`${PATH}?page=10000`);
		await expect(chosen, "the chip past the last page").toHaveAttribute("aria-current", "true");
		expect([response?.status(), await hero.count(), await emptyViewShown(page, past)]).toEqual([
			200,
			1,
			await emptyViewAsSpecified(page, PATH, "folder"),
		]);
	});

	test("its hero, its chips, its pager and an empty state show at once with motion allowed, its drawings play one round, and each row shows as it comes into the window or takes the keyboard's focus; with reduced motion preferred, and on paper, nothing moves", async ({
		page,
	}) => {
		const { hero, title, lead, list, pager, message } = listParts(page);
		const drawings = ["document", "folder"];
		const { seen, expected } = await listMotion(page, {
			path: PATH,
			hero,
			cards: list.getByRole("listitem"),
			atOnce: { title, lead, chips: aboutChips(page), pager },
			message,
			drawings: { card: drawings, centred: drawings },
		});
		expect(seen).toEqual(expected);
	});

	test("the keyboard goes from the last chip to each row's title and its button, and the pager, each stop's ring whole; every target is 44 px high and wide at least at 320, 375 and 1,440 px, on an empty page too; under forced colours a row, its tile and its button, the pager's link and the empty state's card keep an edge, and the hero draws no light", async ({
		page,
	}) => {
		const { main, hero, rows, pager, message } = listParts(page);
		const row = rows.first();
		const download = (of: Locator) => of.getByRole("link", { name: /^ดาวน์โหลด / });
		const next = pager.getByRole("link", { name: "หน้าถัดไป" });
		const small: Record<string, unknown> = {};
		for (const path of [PATH, `${PATH}?page=10000`]) {
			await page.goto(path);
			for (const { width } of [MOBILE_VIEWPORT, PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
				await page.setViewportSize({ width, height: 900 });
				const targets = await smallTargets(main);
				if (targets.length > 0) small[`${path} at ${width} px`] = targets;
			}
		}
		await page.goto(PATH);
		const last = aboutChips(page).getByRole("link").last();
		const stops = [
			row.getByRole("heading").getByRole("link"),
			download(row),
			rows.nth(1).getByRole("heading").getByRole("link"),
		];
		const drawn = (await last.count()) === 1 && (await download(row).count()) === 1;
		if (drawn) await last.focus();
		const missed = drawn && (await stopsMissed(page, stops));
		if (drawn) await download(rows.last()).focus();
		const afterRows = drawn && (await stopsMissed(page, [next]));
		if (drawn) for (const stop of [...stops, next]) await expectFocusRingWhole(stop, "a stop");

		await page.emulateMedia({ forcedColors: "active" });
		await page.goto(PATH);
		const edges: unknown[] = [];
		for (const part of [row, row.getByTestId("file-kind"), download(row), next]) {
			edges.push((await part.count()) === 1 && (await keepsEdge(part)));
		}
		const lights = await lightsOf(hero);
		await page.goto(`${PATH}?page=10000`);
		edges.push((await message.count()) === 1 && (await keepsEdge(message)));
		expect({ small, missed, afterRows, edges, lights }).toEqual({
			small: {},
			missed: [],
			afterRows: [],
			edges: Array(5).fill(true),
			lights: [],
		});
	});

	test.describe("without JavaScript", () => {
		test.use({ javaScriptEnabled: false });

		test("it shows its rows and its pager whole, and the pager and a row's title each open their page", async ({
			page,
		}) => {
			await page.goto(PATH);
			const { list, pager } = listParts(page);
			const whole = [await shownWhole(list), await shownWhole(pager)];
			const second = await pressedView(pager, "หน้าถัดไป", plans);
			await page.goto(PATH);
			const [item] = await pressedView(list, plans[0].title, plans);
			expect([whole, second, item]).toEqual([
				[true, true],
				[`${PATH}?page=2`, 1],
				`/documents/${plans[0].slug}`,
			]);
		});
	});
});

test("on /about, โครงสร้างองค์กร and the three Document pages every text is whole from 320 to 1,440 px with the longest title and a long web address in the summary, as it is, with SC 1.4.12's spacing and at a text size of 200%; the page never scrolls sideways, no title is held to a number of lines and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(240_000);
	const long = await createSyntheticDocument(admin, "whole", {
		data: { title: LONGEST_TITLE, fiscal_year: 2570, domain_status: "superseded" },
		taxonomies: { document_type: ["plan"] },
	});
	await publish("documents", long);
	for (const slug of ["about", "organization"]) {
		await rewritePage(slug, {
			title: LONGEST_TITLE,
			summary: `${SYNTHETIC_FIXTURE_MARK} https://example.invalid/${"structure-of-units-".repeat(5)}`,
			body: [portableTextBlock(`${SYNTHETIC_FIXTURE_MARK} ${LONG_TITLE}`)],
			documents: [long],
		});
	}
	await expectTextsWhole({ page, playwright, baseURL }, [
		"/about",
		"/about/organization",
		"/about/plans",
		"/about/plans?page=10000",
		"/about/policies",
		"/about/results",
	]);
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

// /about opens on the centred light hero, its six sub-pages as Service cards on the page's colour
// under it, then the `about` Basic Page's text in one column on white and the Documents it links to
// (Feature 021 #712; spec #692 "About"). The runtime's own `about` Basic Page, the demo dataset's,
// takes the reserved slug, which is unique, so the tests that need the page published read it as it
// is, and a runtime without one gets a synthetic page.
test.describe("/about", () => {
	/** The description /about's head gives while the `about` Basic Page gives none. */
	const ABOUT_DESCRIPTION =
		"ข้อมูลสำนักงานสาธารณสุขอำเภอสอง โครงสร้างองค์กร ผู้บริหาร บุคลากร นโยบาย แผนงาน และผลการดำเนินงาน";
	const RELATED = "เอกสารที่เกี่ยวข้อง";
	/** The drawings at the hero's top corners. */
	const DRAWINGS = ["people", "station"] as const;

	/** The parts of /about, as the page shows them now. */
	function aboutParts(page: Page) {
		const main = page.getByRole("main");
		const hero = main.getByTestId("page-hero");
		const list = main
			.getByRole("list")
			.filter({ has: page.getByRole("link", { name: ABOUT_SUBPAGES[0], exact: true }) });
		return {
			main,
			hero,
			breadcrumb: hero.getByRole("navigation", { name: "เส้นทางนำทาง" }),
			title: hero.getByRole("heading", { level: 1 }),
			summary: hero.locator("h1 ~ p"),
			list,
			cards: list.getByRole("article"),
			region: main.getByRole("region", { name: RELATED }),
		};
	}

	/** How /about's hero lies as the page is laid out now. */
	function aboutHero(page: Page) {
		const { hero, breadcrumb, title, summary } = aboutParts(page);
		const card = hero.getByTestId("picture-frame");
		return heroFormOf(page, { hero, words: [breadcrumb, title, summary], title, card });
	}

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

	test("/about opens on the light hero, centred: the breadcrumb, the H1, 52 px at most, and the summary, 736 px wide at most, one under another, with no label, icon, chip or card; people and a building at the top corners from 1,024 px reach no word, and none show below; the wave takes the page's colour; without its Basic Page the H1 is เกี่ยวกับเรา with no summary; the draft's signed preview link opens it at /about with noindex; the breadcrumb ends at เกี่ยวกับเรา either way, and the head's title and description stay", async ({
		page,
	}) => {
		test.setTimeout(60_000);
		const { siteTitle, separator } = await siteTitleParts(admin);
		const { fixture: about, content } = await reservedPage("about", pageContent("about"));
		const { hero, breadcrumb, title, summary, region } = aboutParts(page);
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		const form = (words: number, width: number) =>
			heroFormAsSpecified(width, { words, card: false, drawings: DRAWINGS });

		await page.goto("/about");
		const tint = await tokenColor(page, "bg-page");
		await expect(page).toHaveTitle(`เกี่ยวกับเรา${separator}${siteTitle}`);
		await expect(page.locator('meta[name="description"]')).toHaveAttribute(
			"content",
			ABOUT_DESCRIPTION,
		);
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${origin}/about`);
		await expect(navigationLink(page, "เกี่ยวกับเรา")).toHaveAttribute("aria-current", "page");
		await expectBreadcrumb(page, [HOME_CRUMB], "เกี่ยวกับเรา");
		seen.noPage = {
			title: await page.getByRole("heading", { level: 1 }).allInnerTexts(),
			form: await aboutHero(page),
			summary: await summary.count(),
			related: await region.count(),
			// The cards' own room is all that follows them.
			after: await roomAfter(page, aboutParts(page).list),
		};
		expected.noPage = {
			title: ["เกี่ยวกับเรา"],
			form: form(2, 1440),
			summary: 0,
			related: 0,
			after: 56,
		};

		const link = await mintPreviewLink(admin, "pages", about.id);
		const preview = await page.goto(link.toString());
		seen.preview = {
			link: link.pathname,
			status: preview?.status(),
			at: new URL(page.url()).pathname,
			title: await title.allInnerTexts(),
			robots: await page.locator('meta[name="robots"]').getAttribute("content"),
		};
		expected.preview = {
			link: "/pages/about",
			status: 200,
			at: "/about",
			title: [about.title],
			robots: expect.stringMatching(/noindex/),
		};

		await publish("pages", about);
		await page.goto("/about");
		// A borrowed page may carry an SEO title of its own.
		if (content) await expect(page).toHaveTitle(`${about.title}${separator}${siteTitle}`);
		await expectBreadcrumb(page, [HOME_CRUMB], "เกี่ยวกับเรา");
		await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
		const text = await savedSummary(about.id);
		await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", text);
		seen.page = {
			title: await page.getByRole("heading", { level: 1 }).allInnerTexts(),
			summary: await summary.allInnerTexts(),
			// No label over the H1, and no icon beside it.
			words:
				(await hero.count()) === 1 && (await hero.innerText()).split(/\n+/).slice(0, 3).join(" | "),
			icons:
				(await hero.count()) === 1 &&
				(await hero.locator("svg.lucide").count()) -
					(await breadcrumb.locator("svg.lucide").count()),
			links: await hero.getByRole("link").allTextContents(),
			wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
		};
		expected.page = {
			title: [about.title],
			summary: [text],
			words: `หน้าแรก | เกี่ยวกับเรา | ${about.title}`,
			icons: 0,
			links: ["หน้าแรก"],
			wave: { wave: tint, whole: true, next: tint },
		};
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			const box = await shownBox(summary);
			seen[width] = {
				form: await aboutHero(page),
				size: (await title.count()) === 1 && Math.round((await textStyle(title)).size * 10),
				summary: box !== undefined && box.width <= 736.5,
				small: (await hero.count()) === 1 && (await smallTargets(hero)),
			};
			expected[width] = {
				form: form(3, width),
				size: Math.round(fluid(width, 30, 0.044, 52) * 10),
				summary: true,
				small: [],
			};
		}
		expect(seen, "/about's hero, with and without its Basic Page").toEqual(expected);
	});

	test("/about shows its six sub-pages as Service cards on the page's tint in `01` §3 order, each one link named by its H2 alone, with a drawing and a tint of its own: a building on sage, people on sky, a hand with a heart on peach, a shield on sun, a document on mint and a folder on blue; its page's whole lead at every width, โครงสร้างองค์กร's the published organization page's summary and none while that page is not published; one to a row below 640 px, two from 640 px and three from 1,024 px, a column wide each and all of a row as high, 12 px apart, 16 px from 768 px and 24 px from 1,100 px, with the same room over and under them", async ({
		page,
	}) => {
		test.setTimeout(60_000);
		const { fixture: organization } = await reservedPage(
			"organization",
			pageContent("organization"),
		);
		const { list, cards } = aboutParts(page);
		const linesOfAll = async () => Promise.all((await cards.all()).map(linesOf));
		const linesWith = (summary: string | undefined) =>
			aboutCards(summary).map(({ title, summary }) => [title, ...(summary ? [summary] : [])]);
		await page.goto("/about");
		const seen: Record<string, unknown> = { draft: await linesOfAll() };
		const expected: typeof seen = { draft: linesWith(undefined) };

		await publish("pages", organization);
		const summary = await savedSummary(organization.id);
		await page.goto("/about");
		const tint = await tokenColor(page, "bg-page");
		const drawn = (await list.count()) === 1;
		seen.cards = {
			links: await cards.evaluateAll((all) =>
				all.map((card) => [
					card.querySelector("h2")?.textContent.trim(),
					[...card.querySelectorAll("a")].map((link) => link.getAttribute("href")),
				]),
			),
			named: await Promise.all(
				ABOUT_SUBPAGES.map((name) => cards.getByRole("link", { name, exact: true }).count()),
			),
			drawings: drawn && (await drawingsShown(list)),
			tints: await serviceCardTints(cards),
		};
		expected.cards = {
			links: ABOUT_CHIPS.map(([title, href]) => [title, [href]]),
			named: ABOUT_CHIPS.map(() => 1),
			drawings: { names: aboutCards(summary).map(({ drawing }) => drawing), hidden: true },
			tints: await Promise.all(aboutCards(summary).map((card) => tokenColor(page, card.tint))),
		};
		for (const width of [...HERO_WIDTHS, 767, 1099, 1100]) {
			await page.setViewportSize({ width, height: 900 });
			const perRow = width < 640 ? 1 : width < 1024 ? 2 : 3;
			const gap = width < 768 ? 12 : width < 1100 ? 16 : 24;
			const boxes = await Promise.all(
				(await cards.all()).map((card) => boxOf(card, `a card at ${width} px`)),
			);
			const column = (width - 2 * gutterAt(width) - (perRow - 1) * gap) / perRow;
			const wide = Math.min(column, (1200 - (perRow - 1) * gap) / perRow);
			seen[width] = boxes.length === ABOUT_SUBPAGES.length && {
				lines: await linesOfAll(),
				// A summary held to a number of lines is taller inside than its box.
				cut: await cards
					.locator("p")
					.evaluateAll((all) => all.filter((p) => p.scrollHeight > p.clientHeight + 1).length),
				rows: await itemsPerRow(cards),
				widths: boxes.filter((box) => Math.abs(box.width - wide) > 1).length,
				alike: boxes.filter((box, index) => {
					const first = boxes[index - (index % perRow)];
					return Math.abs(box.height - first.height) > 1;
				}).length,
				across: perRow === 1 || Math.round(boxes[1].x - boxes[0].x - boxes[0].width),
				down: Math.round(boxes[perRow].y - boxes[0].y - boxes[0].height),
				section: await sectionAround(list),
			};
			const room = Math.round(fluid(width, 28, 0.04, 56));
			expected[width] = {
				lines: linesWith(summary),
				cut: 0,
				rows: Array.from({ length: ABOUT_SUBPAGES.length / perRow }, () => perRow),
				widths: 0,
				alike: 0,
				across: perRow === 1 || gap,
				down: gap,
				section: [tint, room, room],
			};
		}
		expect(seen, "/about's cards").toEqual(expected);
	});

	test("a card of /about opens its page from its drawing, its summary, its lower corner and by Enter; under the pointer and on the keyboard's focus it takes the lifted shadow, and with motion allowed it rises 4 px, a press on the strip it left opening the page", async ({
		page,
	}) => {
		test.setTimeout(60_000);
		await page.goto("/about");
		const lifted = await tokenShadow(page, "lift");
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const index of [1, 5]) {
			const { title, href, summary } = aboutCards(undefined)[index];
			const card = aboutParts(page).cards.nth(index);
			seen[title] = await serviceCardAnswers(page, "/about", card, [
				card.locator('[data-testid^="drawing-"]'),
				card.getByText(summary!, { exact: true }),
			]);
			expected[title] = { opened: [href], shadows: ["none", lifted, lifted], risen: href };
		}
		expect(seen).toEqual(expected);
	});

	test("on /about the Basic Page's text follows the cards in one centred column on white, 960 px wide at most, a body that opens with a heading 32 px lower; 48 px under it เอกสารที่เกี่ยวข้อง in the same column, its name alone with no label and no icon over it, its file rows on the page's tint; then 28 to 56 px", async ({
		page,
	}) => {
		const { firstText, lastText, opensWithHeading } = await publishedAbout();
		await page.goto("/about");
		const { main, list, region } = aboutParts(page);
		const first = main.getByText(firstText, { exact: true });
		const last = main.getByText(lastText, { exact: true });
		const rows = region.getByRole("article");
		const white = await tokenColor(page, "surface-base");
		const count = await rows.count();
		const seen: Record<string, unknown> = {
			heading: await region.getByRole("heading", { level: 2 }).allTextContents(),
			// Its own words are its heading's alone: no label, and no icon beside it.
			over: await region.evaluateAll((all) =>
				all.map((section) => section.firstElementChild?.textContent.trim()),
			),
			icons:
				(await region.locator("svg.lucide").count()) - (await rows.locator("svg.lucide").count()),
			levels: await rows
				.getByRole("heading")
				.evaluateAll((all) => all.map((name) => name.localName)),
			ground: (await first.count()) === 1 && (await sectionAround(first))[0],
			some: count > 0,
		};
		const expected: typeof seen = {
			heading: [RELATED],
			over: [RELATED],
			icons: 0,
			levels: Array.from({ length: count }, () => "h3"),
			ground: white,
			some: true,
		};
		const rowsAt = await fileRowsAsSpecified(page, { onWhite: true });
		for (const width of [320, 639, 640, 767, 768, 1007, 1008, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const at = `at ${width} px`;
			const cards = await boxOf(list, `${at}: the cards`);
			const start = await boxOf(first, `${at}: the text`);
			const end = await boxOf(last, `${at}: the text's end`);
			const documents = await boxOf(region, `${at}: ${RELATED}`);
			seen[width] = {
				under: Math.round(start.y - cards.y - cards.height),
				widths: [Math.round(start.width), Math.round(documents.width)],
				centred: Math.abs(start.x + start.width / 2 - width / 2) <= 1,
				related: Math.round(documents.y - end.y - end.height),
				rows: await fileRowsLie(region),
				after: await roomAfter(page, region),
			};
			const column = Math.min(960, width - 2 * gutterAt(width));
			expected[width] = {
				// The cards' room and the text's own, and the margin of a heading that opens the text.
				under: Math.round(
					fluid(width, 28, 0.04, 56) + fluid(width, 12, 0.02, 28) + (opensWithHeading ? 32 : 0),
				),
				widths: [column, column],
				centred: true,
				related: 48,
				rows: rowsAt(width, count),
				after: Math.round(fluid(width, 28, 0.04, 56)),
			};
		}
		expect(seen, "/about's text and เอกสารที่เกี่ยวข้อง").toEqual(expected);
	});

	test("/about moves only when motion is allowed: its hero shows at once, the building there plays one round while the people stand still, and a card below the window waits and shows as it comes in or takes the keyboard's focus; with reduced motion preferred, and on paper, nothing moves; under forced colours a card keeps an edge and draws no tint, and the hero draws no light", async ({
		page,
	}) => {
		await publishedAbout();
		const { hero, title, summary, list, cards } = aboutParts(page);
		const motion = await itemPageMotion(page, "/about", {
			hero,
			parts: [title, summary],
			last: list.getByRole("listitem").last(),
		});
		await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
		await page.goto("/about");
		const surfaces = cards.getByTestId("service-surface");
		expect({
			...motion,
			edges: await Promise.all((await surfaces.all()).map(keepsEdge)),
			tints: await surfaces.evaluateAll((all) =>
				all.map((one) => getComputedStyle(one).backgroundImage),
			),
			lights: await lightsOf(hero),
		}).toEqual({
			// The people stand still: that drawing has no part that moves.
			...itemPageMotionAsSpecified(["station"], 2),
			edges: ABOUT_CHIPS.map(() => true),
			tints: ABOUT_CHIPS.map(() => "none"),
			lights: [],
		});
	});

	test("on /about the keyboard goes from the breadcrumb to the six cards in order, each ring whole and through no text, and every target is 44 px high and wide at least at 320, 375, 1,023 and 1,440 px", async ({
		page,
	}) => {
		await page.goto("/about");
		const { main, breadcrumb, list } = aboutParts(page);
		expect(
			await itemPageKeyboard(page, {
				main,
				breadcrumb,
				parts: [breadcrumb, list],
				stops: ABOUT_SUBPAGES.length,
			}),
		).toEqual({
			order: ABOUT_CHIPS.map(([, href]) => href),
			small: [[], [], [], []],
			crossed: [],
		});
	});

	test.describe("without JavaScript", () => {
		test.use({ javaScriptEnabled: false });

		test("/about shows its hero, its six cards, its text and its related Documents with their downloads whole, at 375 and 1440 px", async ({
			page,
		}) => {
			const { firstText } = await publishedAbout();
			await page.goto("/about");
			const { main, breadcrumb, title, summary, list, region } = aboutParts(page);
			const { seen, expected } = await readWholeAtTwoWidths(page, [
				["the breadcrumb", breadcrumb],
				["the title", title],
				["the summary", summary],
				...ABOUT_SUBPAGES.map(
					(name) =>
						[`the card ${name}`, list.getByRole("link", { name, exact: true })] as [
							string,
							Locator,
						],
				),
				["the text", main.getByText(firstText, { exact: true })],
				[RELATED, region],
				["a related Document's download", region.getByRole("link", { name: /^ดาวน์โหลด/ }).first()],
			]);
			expect(seen, "/about whole without JavaScript").toEqual(expected);
		});
	});
});

// Each of the six About pages opens on the same centred light hero, the six as chips under its
// heading, its own chosen (Feature 021 #712; spec #692 "About", "New rules" 5). What follows the
// hero is read below for โครงสร้างองค์กร, ผู้บริหาร and the three lists of Documents, and in
// public-personnel.spec.ts for บุคลากร. ผู้บริหาร has a card in its hero while it has a leader, which
// its own cases read.
test.describe("the six pages of the About section", () => {
	/** The drawings at each page's top corners. */
	const DRAWINGS: Record<string, readonly [string, string]> = {
		"/about/organization": ["station", "document"],
		"/about/leadership": ["people", "heart"],
		"/about/personnel": ["people", "care"],
		"/about/policies": ["shield", "document"],
		"/about/plans": ["document", "folder"],
		"/about/results": ["folder", "ita"],
	};

	/** The parts of an About page's hero, as the page shows them now. */
	function heroParts(page: Page) {
		const hero = page.getByRole("main").getByTestId("page-hero");
		return {
			hero,
			breadcrumb: hero.getByRole("navigation", { name: "เส้นทางนำทาง" }),
			title: hero.getByRole("heading", { level: 1 }),
			lead: hero.locator("h1 ~ p"),
			chips: aboutChips(page),
		};
	}

	/** The `organization` Basic Page, published for the running test, with its title and summary. */
	async function publishedOrganization() {
		const { fixture } = await reservedPage("organization", pageContent("organization"));
		await publish("pages", fixture);
		return { title: fixture.title, lead: await savedSummary(fixture.id) };
	}

	test("each, ผู้บริหาร without a leader, opens on the light hero, centred: the breadcrumb through เกี่ยวกับเรา, the H1, 52 px at most, its lead, 736 px wide at most, and 16 px under it the chips, one under another, with no label, icon or card; two drawings of its own at the top corners from 1,024 px reach no word and no chip, and none show below; the wave takes the page's colour, or white over โครงสร้างองค์กร's text", async ({
		page,
	}) => {
		test.setTimeout(120_000);
		await borrowPersonnel(admin, borrowed);
		const organization = await publishedOrganization();
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const { title: name, href, summary } of aboutCards(organization.lead)) {
			const own = href === "/about/organization";
			const title = own ? organization.title : name;
			const lead = summary!;
			const response = await page.goto(href);
			expect(response?.status(), `GET ${href}`).toBe(200);
			await expectAboutSubpage(page, href, title);
			const parts = heroParts(page);
			const { hero, breadcrumb, chips } = parts;
			const ground = await tokenColor(page, own ? "surface-base" : "bg-page");
			const open = (await hero.count()) === 1;
			seen[href] = {
				title: await page.getByRole("heading", { level: 1 }).allInnerTexts(),
				lead: await parts.lead.allInnerTexts(),
				words: open && (await hero.innerText()).split(/\n+/).slice(0, 4).join(" | "),
				icons:
					open &&
					(await hero.locator("svg.lucide").count()) -
						(await breadcrumb.locator("svg.lucide").count()),
				wave: open && (await waveAndNext(hero)),
				// The chips' names alone: what the row is called is not in sight.
				row: open && (await chips.innerText()).split(/\s+/),
			};
			expected[href] = {
				row: ABOUT_CHIPS.map(([label]) => label),
				title: [title],
				lead: [lead],
				words: ["หน้าแรก", "เกี่ยวกับเรา", title, title].join(" | "),
				icons: 0,
				wave: { wave: ground, whole: true, next: ground },
			};
			for (const width of HERO_WIDTHS) {
				await page.setViewportSize({ width, height: 900 });
				const words = [breadcrumb, parts.title, parts.lead, chips];
				const [above, row] = [await shownBox(parts.lead), await shownBox(chips)];
				seen[`${href} at ${width} px`] = {
					form: await heroFormOf(page, {
						hero,
						words,
						title: parts.title,
						card: hero.getByTestId("picture-frame"),
					}),
					size: Math.round((await textStyle(page.getByRole("heading", { level: 1 }))).size * 10),
					lead: open && (await parts.lead.evaluate((lead) => getComputedStyle(lead).maxWidth)),
					room: above && row && Math.round(row.y - above.y - above.height),
					gaps: await chips
						.locator("ul")
						.evaluate((list) => [getComputedStyle(list).columnGap, getComputedStyle(list).rowGap]),
					small: open && (await smallTargets(hero)),
				};
				expected[`${href} at ${width} px`] = {
					form: heroFormAsSpecified(width, { words: 4, card: false, drawings: DRAWINGS[href] }),
					size: Math.round(fluid(width, 30, 0.044, 52) * 10),
					lead: "736px",
					room: 16,
					gaps: ["8px", "8px"],
					small: [],
				};
			}
			await page.setViewportSize(DESKTOP_VIEWPORT);
		}
		expect(seen, "the hero of each About page").toEqual(expected);
	});

	test("each shows the six as chips in /about's order, its own chosen and named as current, each leading to its page, and /about none; โครงสร้างองค์กร has its chip while its page is not published, as it has its card on /about", async ({
		page,
	}) => {
		const { fixture: organization } = await reservedPage(
			"organization",
			pageContent("organization"),
		);
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		await page.goto("/about");
		seen["/about"] = await aboutChips(page).count();
		expected["/about"] = 0;
		await page.goto("/about/plans");
		seen["while organization is a draft"] = await chipsOf(aboutChips(page));
		expected["while organization is a draft"] = await chipsWith(page, ABOUT_CHIPS, "แผนงาน");
		await publish("pages", organization);
		for (const [name, href] of ABOUT_CHIPS) {
			await page.goto(href);
			seen[href] = await chipsOf(aboutChips(page));
			expected[href] = await chipsWith(page, ABOUT_CHIPS, name);
		}
		const opened: string[] = [];
		for (const [name] of ABOUT_CHIPS) {
			await page.goto(name === "แผนงาน" ? "/about/policies" : "/about/plans");
			const chip = aboutChips(page).getByRole("link", { name, exact: true });
			if (await chip.count()) await chip.click();
			opened.push(shownAddress(page));
		}
		seen.opened = opened;
		expected.opened = ABOUT_CHIPS.map(([, href]) => href);
		expect(seen, "the chips of the About pages").toEqual(expected);
	});

	test("under the pointer a chip's edge turns brand-primary and the chosen one stays as it is; under forced colours the chosen one's edge is 3 px and another's 1 px; the keyboard goes from the breadcrumb through the six chips in order, each ring whole and through no text, and every target is 44 px high and wide at least at 320, 375, 1,023 and 1,440 px", async ({
		page,
	}) => {
		await page.goto("/about/plans");
		const chips = aboutChips(page).getByRole("link");
		const chosen = aboutChips(page).getByRole("link", { name: "แผนงาน", exact: true });
		const drawn = (await chips.count()) === ABOUT_CHIPS.length;
		const edge = (chip: Locator) => chip.evaluate((link) => getComputedStyle(link).borderTopColor);
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {
			edges: [await tokenColor(page, "brand-primary"), await tokenColor(page, "brand-dark")],
			forced: ABOUT_CHIPS.map(([name]) => (name === "แผนงาน" ? "3px" : "1px")),
			keyboard: {
				order: ABOUT_CHIPS.map(([, href]) => href),
				small: [[], [], [], []],
				crossed: [],
			},
		};
		if (drawn) {
			const edges: string[] = [];
			for (const chip of [chips.first(), chosen]) {
				await chip.hover();
				edges.push(await edge(chip));
			}
			seen.edges = edges;
		}
		await page.mouse.move(0, 0);
		await page.emulateMedia({ forcedColors: "active" });
		seen.forced = await chips.evaluateAll((all) =>
			all.map((chip) => getComputedStyle(chip).borderTopWidth),
		);
		await page.emulateMedia({ forcedColors: "none" });
		await page.goto("/about/plans");
		const { hero, breadcrumb } = heroParts(page);
		seen.keyboard = await itemPageKeyboard(page, {
			main: hero,
			breadcrumb: page.getByRole("navigation", { name: "เส้นทางนำทาง" }),
			parts: [breadcrumb, aboutChips(page)],
			stops: ABOUT_CHIPS.length,
		});
		expect(seen, "the chips under the pointer, forced colours and the keyboard").toEqual(expected);
	});

	test.describe("without JavaScript", () => {
		test.use({ javaScriptEnabled: false });

		test("each shows its heading, its lead and its six chips whole, and a chip opens its page", async ({
			page,
		}) => {
			const organization = await publishedOrganization();
			const seen: Record<string, unknown> = {};
			const expected: typeof seen = {};
			for (const [name, href] of ABOUT_CHIPS) {
				await page.goto(href);
				const { title, lead, chips } = heroParts(page);
				const shown = [
					await title.allInnerTexts(),
					await shownWhole(title),
					await shownWhole(lead),
					await shownWhole(chips),
				];
				const next = chips.getByRole("link", {
					name: name === "แผนงาน" ? "นโยบาย" : "แผนงาน",
					exact: true,
				});
				if (await next.count()) await next.click();
				seen[href] = [...shown, shownAddress(page)];
				expected[href] = [
					[href === "/about/organization" ? organization.title : name],
					true,
					true,
					true,
					name === "แผนงาน" ? "/about/policies" : "/about/plans",
				];
			}
			expect(seen).toEqual(expected);
		});
	});
});

// ผู้บริหาร has the head of the office in the hero's card and the other leaders as person cards under
// it (Feature 021 #713; spec #692 "About" and "Person card"; public.helpers.ts personCardLook).
// Personnel is non-routable, so nothing links to a per-person address, and a person with
// `public_visible` off or unset appears nowhere.
test.describe("/about/leadership", () => {
	const PATH = "/about/leadership";

	/** A synthetic, publicly visible Personnel draft who leads at `order`. */
	const createLeader = (name: string, order: number, data?: Record<string, unknown>) =>
		createSyntheticPerson(admin, name, { leadership_order: order, ...data });

	async function publishPeople(...people: DraftFixture[]): Promise<void> {
		for (const person of people) await publishEntryAt(admin, "personnel", person.id);
	}

	/** The page's parts, as it shows them now: its hero, the head's card, and the other leaders'. */
	function leadershipParts(page: Page) {
		const main = page.getByRole("main");
		const hero = main.getByTestId("page-hero");
		const list = main.getByRole("list").filter({ has: page.getByRole("article") });
		return {
			hero,
			breadcrumb: hero.getByRole("navigation", { name: "เส้นทางนำทาง" }),
			title: hero.getByRole("heading", { level: 1 }),
			lead: hero.locator("h1 ~ p"),
			chips: aboutChips(page),
			head: hero.getByRole("article"),
			list,
			others: list.getByRole("article"),
			message: main.getByTestId("empty-panel"),
		};
	}

	/** The names `cards` show, in order. */
	const namesOf = async (cards: Locator) =>
		(await cards.getByRole("heading", { level: 2 }).allTextContents()).map((name) => name.trim());

	test("without a publicly visible leader the hero is centred and has no card, and ยังไม่มีข้อมูลผู้บริหาร shows in the empty state's card with the people, under the six chips, at once with motion allowed", async ({
		page,
	}) => {
		await borrowPersonnel(admin, borrowed);
		await publishPeople(
			await createLeader("ซ่อน", 1, { public_visible: false }),
			await createSyntheticPerson(admin, "ไม่เป็นผู้บริหาร"),
		);
		const response = await page.goto(PATH);
		const { hero, chips, head, list, message, ...words } = leadershipParts(page);
		const seen: Record<string, unknown> = {
			status: response?.status(),
			cards: [await head.count(), await list.count()],
			chips: await chips.getByRole("link").count(),
			empty: await emptyStateShown(message, hero),
			form: await heroFormOf(page, {
				hero,
				words: [words.breadcrumb, words.title, words.lead, chips],
				title: words.title,
				card: head,
			}),
		};
		const expected: typeof seen = {
			status: 200,
			cards: [0, 0],
			chips: ABOUT_CHIPS.length,
			empty: await emptyStateAsSpecified(page, "ยังไม่มีข้อมูลผู้บริหาร", "people"),
			form: heroFormAsSpecified(1440, { words: 4, card: false, drawings: ["people", "heart"] }),
		};
		await expectAccessibleAtEachWidth(page, `${PATH} empty`);
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto(PATH);
		seen.enters = (await message.count()) === 1 && (await entersAfter(message));
		expected.enters = -1;
		expect(seen).toEqual(expected);
	});

	test("the first by Leadership order stands in the hero's card and the others follow under it, ascending with ties by name in Thai order; nobody else, hidden, unset or in draft, shows", async ({
		page,
	}) => {
		await borrowPersonnel(admin, borrowed);
		// The page reads the newest first (EmDash 1.1.0's default order, created_at DESC:
		// node_modules/emdash/src/loader.ts buildOrderByClause), so เกด is made first and reaches the
		// rule after ขวัญ, the order the tie by name must overturn.
		const ked = await createLeader("เกด", 2);
		const khwan = await createLeader("ขวัญ", 2);
		const chief = await createLeader("สมหญิง", 1);
		const tenth = await createLeader("กมล", 10);
		await createLeader("ร่าง", 1);
		await publishPeople(
			tenth,
			await createSyntheticPerson(admin, "อรุณ"),
			khwan,
			await createLeader("ซ่อน", 1, { public_visible: false }),
			await createLeader("ไม่ตั้งค่า", 1, { public_visible: null }),
			chief,
			ked,
		);
		await page.goto(PATH);
		await expectAboutSubpage(page, PATH, "ผู้บริหาร");
		const { head, list, others } = leadershipParts(page);
		expect({
			shown: await listedTitles(page),
			head: await namesOf(head),
			others: await namesOf(others),
			// The others are one ordered list, which the head stands before.
			list: await list.evaluateAll((lists) =>
				lists.map((list) => [list.localName, list.children.length]),
			),
		}).toEqual({
			shown: [chief, ked, khwan, tenth].map(({ title }) => title),
			head: [chief.title],
			others: [ked, khwan, tenth].map(({ title }) => title),
			list: [["ol", 3]],
		});
	});

	test("the head's card and each other leader's show their picture, cropped around its top or its focal point, the prefix and name as an H2, the position and the unit, and the tile with a person mark, hidden from assistive technology, without a picture or once it is deleted; a part that is not set leaves nothing, and no card shows a public contact or a link", async ({
		page,
	}) => {
		test.setTimeout(90_000);
		await borrowPersonnel(admin, borrowed);
		const run = crypto.randomUUID().slice(0, 6);
		const marked = (words: string) => `${SYNTHETIC_FIXTURE_MARK} ${words} ${run}`;
		const [position, unit] = [marked("สาธารณสุขอำเภอ"), marked("หน่วยบริหาร")];
		const [media, goneMedia] = [
			await uploadSyntheticMedia(admin),
			await uploadSyntheticMedia(admin),
		];
		const facts = { current_assignment: position, organizational_unit: unit };
		const portrait = { id: media.mediaId };
		const whole = await createLeader("สมชาย", 1, {
			...facts,
			prefix: "นาย",
			profile_image: portrait,
			public_contact: marked("โทร 000-000-0000"),
		});
		const focused = await createLeader("สมใจ", 2, {
			...facts,
			profile_image: { ...portrait, ...OFF_CENTRE_FOCAL_POINT },
			public_contact: marked("อีเมล"),
		});
		const plain = await createLeader("สมศรี", 3, { current_assignment: position });
		const gone = await createLeader("สมปอง", 4, { profile_image: { id: goneMedia.mediaId } });
		await publishPeople(whole, focused, plain, gone);
		const removed = await deleteMedia(admin, goneMedia.mediaId!);
		expect(removed.ok, "deleting the media item").toBe(true);
		await expectSiteNotFound(page, `/personnel/${whole.slug}`, "a per-person address");

		// Each in turn heads the office, as the ones before leave, and stands among the others before.
		const look = {
			[whole.title]: personAsSpecified("h2", [whole.title, position, unit], "50% 0%"),
			[focused.title]: personAsSpecified("h2", [focused.title, position, unit], OFF_CENTRE_CROP),
			[plain.title]: personAsSpecified("h2", [plain.title, position], undefined),
			[gone.title]: personAsSpecified("h2", [gone.title], undefined),
		};
		const people = [whole, focused, plain, gone];
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const [index, first] of people.entries()) {
			await page.goto(PATH);
			const { head, others } = leadershipParts(page);
			seen[`${first.title} heads the office`] = [
				await personShown(head),
				...(await Promise.all((await others.all()).map(personShown))),
			];
			expected[`${first.title} heads the office`] = people
				.slice(index)
				.map(({ title }) => look[title]);
			if (index === 0) {
				// The head's picture is in sight as the page opens, and loads first. A square picture is
				// drawn 5/4 as wide as the 4:5 frame it covers, and is asked for at that width.
				const loads = (card: Locator) =>
					card.locator("img").evaluateAll((images) =>
						images.map((image) => {
							const { loading, fetchPriority, sizes } = image as HTMLImageElement;
							return [loading, fetchPriority, sizes];
						}),
					);
				seen.loads = [await loads(head), await loads(others.first())];
				expected.loads = [
					[["eager", "high", "(min-width: 1174px) 220px, (min-width: 800px) 19vw, 150px"]],
					[["lazy", "auto", "105px"]],
				];
				seen.addresses = await page.locator('a[href*="/personnel/"]').count();
				expected.addresses = 0;
			}
			const unpublished = await unpublishEntry(admin, "personnel", first.id);
			expect(unpublished.ok, `unpublish ${first.slug}`).toBe(true);
		}
		expect(seen).toEqual(expected);
	});

	test("the head's card stands beside the hero's words from 1,024 px and 36 px under them below it, with the people at its upper right corner and the heart at its lower left, over no word; the others go two to a row from 640 px and one below, 16 px apart, a last one alone as wide as any, every card of a row as high, 28 to 56 px under the hero and over the footer, at two, three and six leaders; with one no card and no list follows", async ({
		page,
	}) => {
		test.setTimeout(240_000);
		await borrowPersonnel(admin, borrowed);
		const run = crypto.randomUUID().slice(0, 6);
		const leaders: DraftFixture[] = [];
		for (const order of [1, 2, 3, 4, 5, 6]) {
			// The fourth is short beside the long third or fifth.
			const facts = order === 4 ? {} : { current_assignment: LONG_PERSON.position };
			leaders.push(
				await createLeader(
					order === 4 ? "สั้น" : `${LONG_PERSON.name}${"กขคงจฉ"[order - 1]}`,
					order,
					{ ...facts, organizational_unit: `${LONG_PERSON.unit} ${run}` },
				),
			);
		}
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		let shown = 0;
		for (const count of [1, 2, 3, 6]) {
			await publishPeople(...leaders.slice(shown, count));
			shown = count;
			await page.goto(PATH);
			const { hero, breadcrumb, title, lead, chips, head, list, others } = leadershipParts(page);
			const tint = await tokenColor(page, "bg-page");
			seen[`${count}: names`] = [await namesOf(head), await namesOf(others)];
			expected[`${count}: names`] = [
				[leaders[0].title],
				leaders.slice(1, count).map((leader) => leader.title),
			];
			seen[`${count}: wave`] = (await hero.count()) === 1 && (await waveAndNext(hero));
			expected[`${count}: wave`] = { wave: tint, whole: true, next: tint };
			for (const width of HERO_WIDTHS) {
				// Lower than the page with one leader, whose footer else goes down to the window's end.
				await page.setViewportSize({ width, height: 400 });
				await expectNoHorizontalScroll(page, `${count} leaders at ${width} px`);
				const room = Math.round(fluid(width, 28, 0.04, 56));
				const [above, card] = [await shownBox(chips), await shownBox(head)];
				const boxes = await others.evaluateAll((cards) =>
					cards.map((one) => {
						const { x, y, width, height } = one.getBoundingClientRect();
						return { x, y, width, height };
					}),
				);
				const across = width >= 640 ? 2 : 1;
				const ground = count > 1 ? (await boxOf(list, "the list")).width : 0;
				const column = (ground - (across - 1) * 16) / across;
				const rows = Array.from({ length: Math.ceil((count - 1) / across) }, (_, row) =>
					Math.min(across, count - 1 - row * across),
				);
				const gaps = boxes.slice(1).map((box, index) => {
					const before = boxes[index];
					return Math.round(
						box.x > before.x + 1
							? box.x - before.x - before.width
							: box.y - before.y - before.height,
					);
				});
				seen[`${count} at ${width}`] = {
					form: await heroFormOf(page, {
						hero,
						words: [breadcrumb, title, lead, chips],
						title,
						card: head,
					}),
					under:
						width < 1024 && above && card ? Math.round(card.y - above.y - above.height) : undefined,
					rows: await itemsPerRow(others),
					gaps: [...new Set(gaps)],
					offColumn: boxes.filter((box) => Math.abs(box.width - column) > 1).length,
					uneven: boxes.filter((box, index) => {
						const before = boxes[index - 1];
						return (
							before && Math.abs(before.y - box.y) < 1 && Math.abs(before.height - box.height) > 1
						);
					}).length,
					section:
						(await list.count()) === 1 ? await sectionAround(list) : await roomUnderHero(page),
				};
				expected[`${count} at ${width}`] = {
					form: heroFormAsSpecified(width, {
						words: 4,
						card: true,
						drawings: ["people", "heart"],
					}),
					under: width < 1024 ? 36 : undefined,
					rows,
					gaps: count > 2 ? [16] : [],
					offColumn: 0,
					uneven: 0,
					section: count > 1 ? [tint, room, room] : room,
				};
			}
		}
		expect(seen, "the page by its count of leaders").toEqual(expected);
	});

	test("the head's card is white with the lifted shadow and radius 28, its picture 120 to 176 px wide in a 4:5 frame of radius 20, the name at 20 px and from 1,280 px 22 px, the position at 16 px and the unit at 14 px; another leader's is white with the soft shadow and radius 24, its picture 84 px wide of radius 16, the name at 18 px, the position at 15 px and the unit at 14 px; the words stand beside the picture, each centred on the other, and a card keeps its place and its shadow under the pointer", async ({
		page,
	}) => {
		test.setTimeout(90_000);
		await borrowPersonnel(admin, borrowed);
		const { mediaId } = await uploadSyntheticMedia(admin);
		const facts = { current_assignment: "ตำแหน่ง", organizational_unit: "หน่วยงาน" };
		const people = [
			await createLeader("สมชาย", 1, { ...facts, profile_image: { id: mediaId } }),
			await createLeader("สมศรี", 2, { ...facts, profile_image: { id: mediaId } }),
			await createLeader("สมใจ", 3, facts),
		];
		await publishPeople(...people);
		await page.goto(PATH);
		const { head, others } = leadershipParts(page);
		const cards = [
			["the head", head, { place: "hero", picture: true }],
			["another with a picture", others.first(), { place: "page", picture: true }],
			["another without one", others.nth(1), { place: "page", picture: false }],
		] as const;
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		const read = async (state: string) => {
			for (const width of HERO_WIDTHS) {
				await page.setViewportSize({ width, height: 900 });
				for (const [name, card, kind] of cards) {
					if (state !== "" && name !== "the head") continue;
					const key = `${name}${state} at ${width}`;
					seen[key] = (await card.count()) === 1 ? await personCardLook(card) : "missing";
					expected[key] = await personCardAsSpecified(page, width, kind);
				}
			}
			await page.setViewportSize(DESKTOP_VIEWPORT);
		};
		await read("");
		await page.emulateMedia({ reducedMotion: "no-preference" });
		const resting = async (card: Locator) =>
			(await card.count()) === 1 && [
				await shownBox(card),
				await card.evaluate((element) => getComputedStyle(element).boxShadow),
			];
		for (const [name, card] of cards.slice(0, 2)) {
			await page.mouse.move(0, 0);
			if (await card.count()) await card.scrollIntoViewIfNeeded();
			const rest = await settled(() => resting(card), await resting(card));
			if (await card.count()) await card.hover();
			await page.waitForTimeout(400);
			seen[`${name} under the pointer`] = await resting(card);
			expected[`${name} under the pointer`] = rest;
		}
		await page.emulateMedia({ reducedMotion: "reduce" });
		// The head without a picture has the same frame, with the mark in it.
		await unpublishEntry(admin, "personnel", people[0].id);
		await unpublishEntry(admin, "personnel", people[1].id);
		await page.goto(PATH);
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			const key = `the head without a picture at ${width}`;
			seen[key] = (await head.count()) === 1 ? await personCardLook(head) : "missing";
			expected[key] = await personCardAsSpecified(page, width, { place: "hero", picture: false });
		}
		expect(seen).toEqual(expected);
	});

	test("under forced colours the head's card, another leader's, the tile in each and the empty state keep an edge", async ({
		page,
	}) => {
		await borrowPersonnel(admin, borrowed);
		const people = [await createLeader("หนึ่ง", 1), await createLeader("สอง", 2)];
		await publishPeople(...people);
		await page.goto(PATH);
		const { head, others, message } = leadershipParts(page);
		const parts = [head, others].flatMap((card) => [card, card.getByTestId("person-visual")]);
		const edges = await edgesUnderForcedColours(page, parts);
		for (const { id } of people) await unpublishEntry(admin, "personnel", id);
		await page.goto(PATH);
		edges.push(...(await edgesUnderForcedColours(page, [message])));
		expect(edges).toEqual([true, true, true, true, true]);
	});

	test("with motion allowed the hero and the head's card show at once, its heart plays one round while the people stand still, and each other leader's card waits below the window and shows as it comes in; with reduced motion preferred, and on paper, nothing moves", async ({
		page,
	}) => {
		await borrowPersonnel(admin, borrowed);
		for (const order of [1, 2, 3, 4]) {
			await publishPeople(await createLeader(`ผู้บริหารปรากฏ${"กขคง"[order - 1]}`, order));
		}
		const { hero, title, lead, chips, head, list } = leadershipParts(page);
		const motion = await itemPageMotion(page, PATH, { hero, parts: [title, lead, chips, head] });
		// A window shorter than the hero puts the cards below it as the page opens.
		const short = { width: 1440, height: 200 };
		await page.setViewportSize(short);
		await page.goto(PATH);
		await pageDrawn(page);
		const items = await list.getByRole("listitem").all();
		const waiting: unknown[] = [];
		// Every card is read before any comes into the window.
		for (const item of items) {
			waiting.push([(await boxOf(item, "a card")).y > short.height, await shownOpacity(item)]);
		}
		const shown: unknown[] = [];
		for (const item of items) {
			await item.scrollIntoViewIfNeeded();
			shown.push(await settled(() => shownOpacity(item), 1));
		}
		expect({ ...motion, waiting, shown }).toEqual({
			still: [0, []],
			paper: [0, []],
			atOnce: [-1, -1, -1, -1],
			// The people stand still: that drawing has no part that moves.
			drawings: roundsOf(["heart"]),
			waiting: [
				[true, 0],
				[true, 0],
				[true, 0],
			],
			shown: [1, 1, 1],
		});
	});

	test("every text is whole from 320 to 1,440 px with a long name, position and unit in the head's card and in another's, as it is, with SC 1.4.12's spacing and at a text size of 200%, where the words go under the picture on a phone; the page never scrolls sideways and no drawing reaches a word", async ({
		page,
		playwright,
		baseURL,
	}) => {
		test.setTimeout(180_000);
		await borrowPersonnel(admin, borrowed);
		const facts = {
			current_assignment: LONG_PERSON.position,
			organizational_unit: `${SYNTHETIC_FIXTURE_MARK} ${LONG_PERSON.unit}`,
		};
		await publishPeople(
			await createLeader(LONG_PERSON.name, 1, facts),
			await createLeader(LONG_PERSON.name, 2, facts),
		);
		await expectTextsWhole({ page, playwright, baseURL }, [PATH]);
		const seen: Record<string, unknown> = {};
		await withLargeText({ playwright, baseURL }, async (large) => {
			await large.goto(PATH);
			const { head, others } = leadershipParts(large);
			for (const width of [1440, 768, 375, 320]) {
				await large.setViewportSize({ width, height: 900 });
				const where = [];
				for (const card of [head, others]) {
					const look = (await card.count()) === 1 ? await personCardLook(card) : "missing";
					where.push(typeof look === "string" ? look : [look.words !== "under", look.inside]);
				}
				seen[width] = where;
			}
		});
		const [beside, under] = [
			[true, true],
			[false, true],
		];
		expect(seen, "whether the words stand beside the picture, and inside the card").toEqual({
			1440: [beside, beside],
			768: [beside, beside],
			375: [under, under],
			320: [under, under],
		});
	});

	test("a name of the head's or another leader's takes a new line at its spaces: no part of it breaks inside where the card has room for it, at a text size of 200% too", async ({
		page,
		playwright,
		baseURL,
	}) => {
		await borrowPersonnel(admin, borrowed);
		for (const [index, name] of COMMON_NAMES.entries()) {
			await publishPeople(await createLeader(name, index + 1));
		}
		await page.goto(PATH);
		await expect(page.getByRole("main").getByRole("article")).toHaveCount(COMMON_NAMES.length);
		expect(
			await namesCutInside(page, [1440, 1280, 1024, 768, 640, 375, 320]),
			"the names cut inside",
		).toEqual([]);
		await withLargeText({ playwright, baseURL }, async (large) => {
			await large.goto(PATH);
			expect(
				await namesCutInside(large, [1440, 768, 375, 320]),
				"the names cut inside at a text size of 200%",
			).toEqual([]);
		});
	});

	test.describe("without JavaScript", () => {
		test.use({ javaScriptEnabled: false });

		test("the page shows its heading, its lead, its chips, the head's card and each other leader's whole", async ({
			page,
		}) => {
			await borrowPersonnel(admin, borrowed);
			for (const order of [1, 2, 3]) {
				await publishPeople(await createLeader(`ไม่ใช้สคริปต์${"กขค"[order - 1]}`, order));
			}
			await page.goto(PATH);
			const { title, lead, chips, head, others } = leadershipParts(page);
			const whole = [];
			for (const part of [title, lead, chips, head, others.first(), others.nth(1)]) {
				whole.push(await shownWhole(part));
			}
			expect(whole).toEqual([true, true, true, true, true, true]);
		});
	});

	test.describe("accessibility and reflow", () => {
		test.beforeAll(async () => {
			const { mediaId } = await uploadSyntheticMedia(admin);
			const facts = {
				prefix: "นายแพทย์",
				current_assignment: LONG_PERSON.position,
				organizational_unit: `${SYNTHETIC_FIXTURE_MARK} ${LONG_PERSON.unit}`,
			};
			await publishPeople(
				await createLeader("ทดสอบการเข้าถึงก", 1, { ...facts, profile_image: { id: mediaId } }),
				await createLeader("ทดสอบการเข้าถึงข", 1, facts),
			);
		});

		testAccessibilityAndReflow("the Leadership page", () => [PATH]);
	});
});

/**
 * Where a Basic Page's text lies under its hero and its related Documents under the text, at the
 * widths the layout turns on, beside what DESIGN.md §9.9 asks of both: `start` and `end` are the
 * text's first and last paragraph.
 */
async function textByWidth(
	page: Page,
	{ hero, start, end, region }: Record<"hero" | "start" | "end" | "region", Locator>,
) {
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const rowsAt = await fileRowsAsSpecified(page, { onWhite: true });
	for (const width of [320, 639, 640, 767, 768, 1007, 1008, 1024, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const at = `at ${width} px`;
		const heroBox = await shownBox(hero);
		const first = await boxOf(start, `${at}: the text`);
		const last = await boxOf(end, `${at}: the text's end`);
		const documents = await boxOf(region, `${at}: the related Documents`);
		seen[width] = heroBox && {
			under: Math.round(first.y - heroBox.y - heroBox.height),
			widths: [Math.round(first.width), Math.round(documents.width)],
			centred: Math.abs(first.x + first.width / 2 - width / 2) <= 1,
			related: Math.round(documents.y - last.y - last.height),
			rows: await fileRowsLie(region),
			after: await roomAfter(page, region),
		};
		const column = Math.min(960, width - 2 * gutterAt(width));
		expected[width] = {
			under: Math.round(fluid(width, 12, 0.02, 28)),
			widths: [column, column],
			centred: true,
			related: 48,
			rows: rowsAt(width),
			after: Math.round(fluid(width, 28, 0.04, 56)),
		};
	}
	return { seen, expected };
}

// โครงสร้างองค์กร renders the reserved Basic Page `organization`: its text in one column on white,
// its tables framed, then the Documents it links to (Feature 021 #712; spec #692 "About").
test.describe("/about/organization", () => {
	const RELATED = "เอกสารที่เกี่ยวข้อง";
	const START = `${SYNTHETIC_FIXTURE_MARK} ย่อหน้าแรกของโครงสร้างองค์กร`;
	const END = `${SYNTHETIC_FIXTURE_MARK} ย่อหน้าสุดท้ายของโครงสร้างองค์กร`;
	/** A web address of 60 characters, one word to the line breaker. */
	const ADDRESS = "https://example.invalid/organization/structure-of-units-2570";

	/** The parts of the page's text. */
	function textParts(page: Page) {
		const main = page.getByRole("main");
		const region = main.getByRole("region", { name: RELATED });
		return {
			main,
			hero: main.getByTestId("page-hero"),
			start: main.getByText(START, { exact: true }),
			end: main.getByText(END, { exact: true }),
			region,
			rows: region.getByRole("article"),
			tables: main.getByRole("table"),
		};
	}

	/** Two Documents its page can link to. */
	let related: DraftFixture[];

	test.beforeAll(async () => {
		related = [];
		for (const label of ["organization-1", "organization-2"]) {
			const document = await createSyntheticDocument(admin, label, {
				file: await uploadSyntheticPdf(admin, undefined, 12_083),
				data: { document_at: DOCUMENT_AT, fiscal_year: 2569 },
			});
			await publish("documents", document);
			related.push(document);
		}
	});

	test("the published organization Basic Page is at /about/organization under เกี่ยวกับเรา, where /pages/organization leads; its draft's signed preview link opens it there with its own chip chosen and noindex", async ({
		page,
	}) => {
		const { fixture, content } = await reservedPage("organization", pageContent("organization"));
		const link = await mintPreviewLink(admin, "pages", fixture.id);
		const preview = await page.goto(link.toString());
		const seen: Record<string, unknown> = {
			link: link.pathname,
			status: preview?.status(),
			at: new URL(page.url()).pathname,
			title: await page.getByRole("heading", { level: 1 }).allInnerTexts(),
			robots: await page.locator('meta[name="robots"]').getAttribute("content"),
			chips: await chipsOf(aboutChips(page)),
		};
		const expected: typeof seen = {
			link: "/pages/organization",
			status: 200,
			at: "/about/organization",
			title: [fixture.title],
			robots: expect.stringMatching(/noindex/),
			chips: await chipsWith(page, ABOUT_CHIPS, "โครงสร้างองค์กร"),
		};
		await publish("pages", fixture);
		const response = await page.goto("/pages/organization");
		expect(response?.status(), "GET /pages/organization, redirected").toBe(200);
		expect(new URL(page.url()).pathname).toBe("/about/organization");
		await expectBasicPage(page, fixture, content);
		await expectAboutSubpage(page, "/about/organization", fixture.title);
		await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
		expect(seen, "the draft's preview").toEqual(expected);
	});

	test("its text is one centred column on white, 960 px wide at most, 12 to 28 px under the hero, and 48 px under it, a table at its end too, เอกสารที่เกี่ยวข้อง in the same column, its name alone, its file rows on the page's tint, then 28 to 56 px; the Documents alone start where the text would, and a page with neither ends with its hero, whose wave takes the page's colour, and that room", async ({
		page,
	}) => {
		test.setTimeout(60_000);
		await rewritePage("organization", {
			body: [
				portableTextBlock(START),
				portableTextBlock(`${SYNTHETIC_FIXTURE_MARK} หัวข้อ`, "h2"),
				portableTextBlock(END),
			],
			documents: related,
		});
		await page.goto("/about/organization");
		const { hero, start, end, region, rows } = textParts(page);
		const seen: Record<string, unknown> = {
			over: await region.evaluateAll((all) =>
				all.map((section) => section.firstElementChild?.textContent.trim()),
			),
			icons:
				(await region.locator("svg.lucide").count()) - (await rows.locator("svg.lucide").count()),
			rows: (await fileRowsOf(rows)).map(({ page }) => page),
			// The nearest box around the text that paints one.
			ground: await start.evaluate((text) => {
				for (let box = text.parentElement; box; box = box.parentElement) {
					const { backgroundColor } = getComputedStyle(box);
					if (backgroundColor !== "rgba(0, 0, 0, 0)") return backgroundColor;
				}
			}),
		};
		const expected: typeof seen = {
			over: [RELATED],
			icons: 0,
			rows: related.map(({ slug }) => `/documents/${slug}`),
			ground: await tokenColor(page, "surface-base"),
		};
		const byWidth = await textByWidth(page, { hero, start, end, region });
		Object.assign(seen, byWidth.seen);
		Object.assign(expected, byWidth.expected);
		// A window this low leaves no room under the hero by itself.
		await page.setViewportSize({ width: 1440, height: 300 });
		await rewritePage("organization", { body: [], documents: related });
		await page.goto("/about/organization");
		const heroBox = await shownBox(hero);
		seen.documentsAlone =
			heroBox && Math.round((await boxOf(region, RELATED)).y - heroBox.y - heroBox.height);
		expected.documentsAlone = 28;
		// A table that ends the text leaves the same 48 px as a paragraph does.
		await rewritePage("organization", {
			body: [portableTextBlock(START), tableBlock([["ลำดับ"], ["1"]])],
			documents: related,
		});
		await page.goto("/about/organization");
		const frame = await boxOf(page.getByRole("table").locator("xpath=.."), "the table");
		seen.afterTable = Math.round((await boxOf(region, RELATED)).y - frame.y - frame.height);
		expected.afterTable = 48;
		await rewritePage("organization", { body: [], documents: [] });
		await page.goto("/about/organization");
		const tint = await tokenColor(page, "bg-page");
		seen.neither = (await hero.count()) === 1 && {
			related: await region.count(),
			room: await roomUnderHero(page),
			wave: (await waveAndNext(hero)).wave,
		};
		expected.neither = { related: 0, room: 56, wave: tint };
		expect(seen, "the text and เอกสารที่เกี่ยวข้อง").toEqual(expected);
	});

	test("its table stands in a frame with a line of border-default and corners of 18 px, as wide as the column, with no line, stripe or hover of EmDash's: a header row of surface-soft with brand-dark words at 600, still a header of its columns, and one line between two rows and none between two columns, its words at 15 px, 10 px and 12 px inside each cell, 8 px at the sides below 640 px; a table without a header row has the same frame; the alignment staff set and a merged cell stay", async ({
		page,
	}) => {
		await rewritePage("organization", {
			body: [
				portableTextBlock(START),
				tableBlock([
					["ลำดับ", "กลุ่มงาน", "หน้าที่"],
					["1", "บริหารทั่วไป", "งานธุรการ"],
					["2", "ส่งเสริมสุขภาพ", "งานส่งเสริมสุขภาพ"],
				]),
				tableBlock(
					[
						["ก", { text: "ชิดขวา", textAlign: "right" }],
						[{ text: "สองช่อง", colspan: 2 }],
						["ค", "ง"],
					],
					{ header: false },
				),
				portableTextBlock(END),
			],
			documents: [],
		});
		await page.goto("/about/organization");
		const { tables, start } = textParts(page);
		const token = (name: string) => tokenColor(page, name);
		const line = `1px solid ${await token("border-default")}`;
		await tables.first().getByRole("row").nth(2).hover();
		const seen: Record<string, unknown> = {
			frames: await tables.evaluateAll((all) =>
				all.map((table) => {
					const frame = getComputedStyle(table.parentElement!);
					return {
						edge: `${frame.borderTopWidth} ${frame.borderTopStyle} ${frame.borderTopColor}`,
						radius: frame.borderTopLeftRadius,
						clips: frame.overflowX !== "visible",
					};
				}),
			),
			widths: await tables.evaluateAll((all) =>
				all.map((table) => Math.round(table.parentElement!.getBoundingClientRect().width)),
			),
			header: await tables
				.first()
				.getByRole("columnheader")
				.evaluateAll((all) =>
					all.map((cell) => {
						const { backgroundColor, color, fontWeight } = getComputedStyle(cell);
						return [cell.textContent.trim(), backgroundColor, color, fontWeight].join(" ");
					}),
				),
			// A table without a header row has none.
			secondHeader: await tables.nth(1).getByRole("columnheader").count(),
			cells: await tables.evaluateAll((all) =>
				all.map((table) => [
					...new Set(
						[...table.querySelectorAll("th, td")].map((cell) => {
							const style = getComputedStyle(cell);
							return [style.padding, style.fontSize, style.lineHeight, style.verticalAlign].join(
								" ",
							);
						}),
					),
				]),
			),
			sides: await tables.evaluateAll((all) =>
				all.map(
					(table) =>
						[...table.querySelectorAll("th, td")].filter((cell) => {
							const { borderLeftWidth, borderRightWidth, borderBottomWidth } =
								getComputedStyle(cell);
							return [borderLeftWidth, borderRightWidth, borderBottomWidth].some(
								(width) => width !== "0px",
							);
						}).length,
				),
			),
			// The line over each row: none over the first.
			lines: await tables.evaluateAll((all) =>
				all.map((table) =>
					[...table.querySelectorAll("tr")].map((row) => {
						const cell = getComputedStyle(row.firstElementChild!);
						return cell.borderTopWidth === "0px"
							? "none"
							: `${cell.borderTopWidth} ${cell.borderTopStyle} ${cell.borderTopColor}`;
					}),
				),
			),
			// No stripe, and nothing under the pointer, which is on the third row.
			grounds: await tables.evaluateAll((all) =>
				all.map((table) => [
					...new Set(
						[...table.querySelectorAll("tbody tr")].map(
							(row) => getComputedStyle(row).backgroundColor,
						),
					),
				]),
			),
			staff: await tables.nth(1).evaluate((table) => {
				const [first, second] = table.querySelectorAll("tr");
				return [
					getComputedStyle(first.lastElementChild!).textAlign,
					second.children.length,
					second.firstElementChild!.getAttribute("colspan"),
				];
			}),
		};
		const column = Math.round((await boxOf(start, "the text")).width);
		const paddingAt = async (width: number) => {
			await page.setViewportSize({ width, height: 900 });
			return tables
				.first()
				.getByRole("cell")
				.first()
				.evaluate((cell) => getComputedStyle(cell).padding);
		};
		seen.paddings = [await paddingAt(639), await paddingAt(640)];
		const frame = { edge: line, radius: "18px", clips: true };
		const [soft, dark] = [await token("surface-soft"), await token("brand-dark")];
		expect(seen, "the tables").toEqual({
			frames: [frame, frame],
			widths: [column, column],
			header: ["ลำดับ", "กลุ่มงาน", "หน้าที่"].map((words) => `${words} ${soft} ${dark} 600`),
			secondHeader: 0,
			cells: [["10px 12px 15px 22.5px top"], ["10px 12px 15px 22.5px top"]],
			sides: [0, 0],
			lines: [
				["none", line, line],
				["none", line, line],
			],
			grounds: [["rgba(0, 0, 0, 0)"], ["rgba(0, 0, 0, 0)"]],
			staff: ["right", 1, "2"],
			paddings: ["10px 8px", "10px 12px"],
		});
	});

	test("its table never scrolls sideways from 320 to 1,440 px, with three columns or six, a long web address in a cell and the widths staff set, each word whole inside its own cell, with SC 1.4.12's spacing and at a text size of 200% too, and from `sm` a short column's name stays on one line beside two long ones; a table with more columns than a phone has room for scrolls inside its frame; under forced colours the frame and the lines between rows stay; a table on a Basic Page keeps EmDash's look", async ({
		page,
		playwright,
		baseURL,
	}) => {
		test.setTimeout(90_000);
		const words = "งานส่งเสริมสุขภาพและป้องกันควบคุมโรคของสำนักงาน";
		const three = tableBlock([
			["ลำดับ", "กลุ่มงาน", "ที่อยู่เว็บ"],
			["1", words, ADDRESS],
		]);
		const six = tableBlock([
			["ก", "ข", "ค", "ง", "จ", "ฉ"],
			["1", words, "25,000", "ก.ย. 2570", words, "จ้าง"],
		]);
		const twelve = tableBlock([
			Array.from({ length: 12 }, (_, index) => `ช่อง${index}`),
			Array.from({ length: 12 }, () => "มี"),
		]);
		const widths = tableBlock([
			[
				{ text: "กว้าง", colwidth: [500] },
				{ text: "กว้างกว่า", colwidth: [900] },
			],
			[
				{ text: words, colwidth: [500] },
				{ text: ADDRESS, colwidth: [900] },
			],
		]);
		await rewritePage("organization", { body: [three, widths, six], documents: [] });
		/** What of the page's tables leaves its cell, its frame or the window. */
		const outside = (view: Page) =>
			view.getByRole("table").evaluateAll((all) =>
				all.flatMap((table, index) => {
					const frame = table.parentElement!;
					const faults =
						frame.scrollWidth > frame.clientWidth ? [`table ${index + 1} scrolls`] : [];
					for (const cell of table.querySelectorAll("th, td")) {
						const box = cell.getBoundingClientRect();
						const range = document.createRange();
						range.selectNodeContents(cell);
						const past = [...range.getClientRects()].some(
							(line) => line.left < box.left - 0.5 || line.right > box.right + 0.5,
						);
						if (past) faults.push(`table ${index + 1}: ${cell.textContent.trim().slice(0, 20)}`);
					}
					const [name] = table.querySelectorAll("th");
					const range = document.createRange();
					range.selectNodeContents(name.querySelector("p") ?? name);
					const lines = new Set(
						[...range.getClientRects()].map(({ bottom }) => Math.round(bottom)),
					);
					// `sm` is 40rem, 1,280 px at a text size of 200%.
					if (index === 0 && matchMedia("(width >= 40rem)").matches && lines.size > 1) {
						faults.push(`"${name.textContent.trim()}" on ${lines.size} lines`);
					}
					return faults;
				}),
			);
		const faults: Record<string, string[]> = {};
		const read = async (view: Page, state: string) => {
			await view.goto("/about/organization");
			if (state === "spacing") await view.addStyleTag({ content: TEXT_SPACING });
			for (const width of HERO_WIDTHS) {
				await view.setViewportSize({ width, height: 900 });
				const where = `${state} at ${width} px`;
				const found = await outside(view);
				await expectNoHorizontalScroll(view, where).catch(() => found.push("the page scrolls"));
				if (found.length) faults[where] = found;
			}
		};
		await read(page, "as it is");
		await read(page, "spacing");
		await withLargeText({ playwright, baseURL }, (large) => read(large, "200%"));

		await page.setViewportSize(DESKTOP_VIEWPORT);
		await page.emulateMedia({ forcedColors: "active" });
		await page.goto("/about/organization");
		const table = page.getByRole("table").first();
		const forced = [
			await keepsEdge(table.locator("xpath=..")),
			await keepsEdge(table.getByRole("row").nth(1).getByRole("cell").first()),
		];
		await page.emulateMedia({ forcedColors: "none" });
		await rewritePage("organization", { body: [twelve], documents: [] });
		await page.setViewportSize({ width: 320, height: 900 });
		await page.goto("/about/organization");
		const reaches = await table.evaluate((table) => {
			const frame = table.parentElement!;
			frame.scrollLeft = frame.scrollWidth;
			const last = table.querySelector("th:last-child")!.getBoundingClientRect();
			const { overflowX } = getComputedStyle(frame);
			return [overflowX, frame.scrollLeft > 0, last.right <= frame.getBoundingClientRect().right];
		});
		await expectNoHorizontalScroll(page, "twelve columns at 320 px");
		await page.setViewportSize(DESKTOP_VIEWPORT);
		const basic = await createPage("basic-table", { data: { body: [three] } });
		await publish("pages", basic);
		await page.goto(`/pages/${basic.slug}`);
		const elsewhere = await page.getByRole("table").evaluate((table) => {
			const cell = getComputedStyle(table.querySelector("td")!);
			return [
				getComputedStyle(table).minWidth,
				getComputedStyle(table.parentElement!).borderTopWidth,
				cell.borderLeftWidth,
				cell.padding,
			];
		});
		expect({ faults, forced, reaches, elsewhere }).toEqual({
			faults: {},
			reaches: ["auto", true, true],
			forced: [true, true],
			elsewhere: ["288px", "0px", "1px", "12px"],
		});
	});

	test("its hero, its chips, its text and its related Documents show at once, and its drawings play one round, where motion is allowed; with reduced motion preferred, and on paper, nothing moves", async ({
		page,
	}) => {
		await rewritePage("organization", { body: [portableTextBlock(START)], documents: related });
		const { hero, start, region } = textParts(page);
		const title = hero.getByRole("heading", { level: 1 });
		expect(
			await itemPageMotion(page, "/about/organization", {
				hero,
				parts: [title, aboutChips(page), start, region],
			}),
		).toEqual({
			still: [0, []],
			paper: [0, []],
			atOnce: [-1, -1, -1, -1],
			drawings: roundsOf(["station", "document"]),
		});
	});
});

// A Basic Page opens on the light hero, centred, its text in one column on white under it, then its
// related Documents as file rows (Feature 021 #699, #705; spec #692 "Basic Pages").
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
		const byWidth = await textByWidth(page, { hero, start, end, region });
		Object.assign(seen, byWidth.seen);
		Object.assign(expected, byWidth.expected);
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
		// The longest title a Basic Page's fixture holds, in the hero and in its related row, so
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
