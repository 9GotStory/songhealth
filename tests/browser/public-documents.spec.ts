// The Document repository (#55; spec #51 "Public reads" (Documents), `03` §10 and §17; Feature 021
// #705: spec #692 "Documents").
//
// A citizen finds Documents at /documents, filtered by Document Type, topic and fiscal year with
// the filters kept in the address, and opens each at its canonical /documents/{slug} address to
// read its facts and download its file. A superseded or expired Document says so in text and
// links to its successor. A Document whose file is gone shows "ไฟล์ไม่พร้อมให้บริการ" and nothing
// about storage. Drafts, unpublished and trashed Documents never show anywhere, and their
// addresses answer the site 404. Each filter offers only the terms or fiscal years that published
// Documents carry (spec #174 "Public list filters"), and a field with nothing to offer is left out.
//
// Both pages open on the light hero. The list has its filter form in the hero's card and its
// Documents as file rows under it; a Document's page has its file in the card and, at its foot,
// others of its type and fiscal year. A row has two links, its title and the file's download, and
// no link over the whole row (#315). The form's own measures and its actions are read in
// public-filter-form.spec.ts.
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness (third-party request guard, axe with the WCAG 2.2 AA tag set, desktop and 320 px
// widths). Fixtures are synthetic Documents with synthetic PDF files, and synthetic
// document_type and topic terms, made through the native API the way the Admin makes them and
// removed afterwards. The runtime may hold other Documents (the demo dataset, the Product Owner's
// own), so assertions look only at this suite's uniquely titled fixtures, and tests about
// "newest first" publish their fixtures last. One test reads the demo dataset's superseded plan and
// needs the dataset installed (scripts/demo-dataset.ts add; #705). A synthetic News item stands for
// another list that carries a topic.
//
// Platform behaviour relied on (emdash 1.1.0):
// - The upload route accepts application/pdf (src/api/handlers/media-allowlist.ts) and returns the
//   media item with its storage key (src/astro/routes/api/media.ts).
// - A file field value is saved the way the Admin's file picker sends it (@emdash-cms/admin 1.1.0
//   FileFieldRenderer); EmDash keeps its id, filename, MIME type and storage key
//   (src/media/normalize.ts).
// - Deleting a media item removes its stored file (src/api/handlers/media.ts handleMediaDelete);
//   the Document that uses it keeps the value (no published-reference veto, `02` §13).

import {
	createSyntheticDocument,
	createSyntheticDraft,
	createOwnedTerm,
	deleteMedia,
	devAdminActor,
	nativeRefusalOf,
	publishEntryAt,
	removeSuiteFixtures,
	SYNTHETIC_FIXTURE_MARK,
	SYNTHETIC_PDF_BYTES,
	syntheticSlug,
	trashEntry,
	unpublishEntry,
	uploadSyntheticPdf,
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
	LeadingEntries,
	MOBILE_VIEWPORT,
	PHONE_VIEWPORT,
	SECTION_CRUMBS,
	boxOf,
	detailOf,
	drawingsPressed,
	emptyLook,
	emptyLookAsSpecified,
	emptyStateAsSpecified,
	emptyStateShown,
	expect,
	expectBreadcrumb,
	expectFilteredEmpty,
	expectFocusRingWhole,
	expectNoAxeViolations,
	expectPreviewRenders,
	expectSiteNotFound,
	expectTextsWhole,
	expectVisibleFocusOnEveryStop,
	fileRowAnswers,
	fileRowsAsSpecified,
	fileRowsLie,
	fileRowsOf,
	fluid,
	heroFactsAsSpecified,
	heroFactsForm,
	heroFormOf,
	isoDay,
	itemPageKeyboard,
	itemPageMotion,
	itemPageMotionAsSpecified,
	keepsEdge,
	lightsOf,
	listMotion,
	listedTitles,
	menuEntry,
	offeredLabels,
	ownTitles,
	pressOpens,
	pressedView,
	roomUnderHero,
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
} from "./public.helpers";

/** The fixed number of Documents a list page shows. */
const PAGE_SIZE = 20;

/** The lead of /documents, under its heading. */
const DOCUMENTS_LEAD = "แบบฟอร์ม คู่มือ แผนงาน รายงาน และเอกสารอื่นของสำนักงานสาธารณสุขอำเภอสอง";

/** What /documents shows when its filters match nothing (#55's decision 3). */
const FILTERED_EMPTY = {
	message: "ไม่พบเอกสารตามตัวกรองที่เลือก",
	back: { label: "ดูเอกสารทั้งหมด", href: "/documents" },
};

/** The drawings of the list's hero, and of a Document's page, whose card has them the other way. */
const LIST_DRAWINGS = ["folder", "document"];
const PAGE_DRAWINGS = ["document", "folder"];

let admin: CmsActor;
let origin: string;
/** Synthetic terms this suite created, removed at the end. */
const ownedTerms: SyntheticTerm[] = [];

/** A synthetic term of `taxonomy`, labelled in Thai so it reads like a real one. */
const createTerm = (taxonomy: string, label: string) =>
	createOwnedTerm(admin, taxonomy, label, ownedTerms);

type DocumentFixture = Awaited<ReturnType<typeof createSyntheticDocument>>;

/** A synthetic Document draft with its own synthetic PDF unless `fields` gives one. */
const createDocument = (label: string, fields?: Parameters<typeof createSyntheticDocument>[2]) =>
	createSyntheticDocument(admin, label, fields);

/** Publish now. */
async function publish(document: DraftFixture): Promise<void> {
	await publishEntryAt(admin, "documents", document.id);
}

/** The `day`th of `month` 2031, after any real Document, so the row leads the list. */
const in2031 = (month: number, day: number) => isoDay(2031, month, day);

/** The 2031 Documents a test published, returned to draft after it (`publishLeading`). */
const leading = new LeadingEntries();

/** Publish `fixture` at `at`, in 2031, until the test ends (`LeadingEntries`). */
async function publishLeading(fixture: DraftFixture, at: string): Promise<void> {
	await publishEntryAt(admin, "documents", fixture.id, at);
	leading.hold("documents", fixture);
}

/** Take the file of `document` away, as deleting it in the Admin's media library does. */
async function removeFile(document: DocumentFixture): Promise<void> {
	const removed = await deleteMedia(admin, document.file.mediaId);
	expect(removed.ok, `deleting the media item: ${nativeRefusalOf(removed)}`).toBe(true);
}

/** The words, address and file name of the button of `document`'s file row. */
const rowDownload = ({ title, file }: DocumentFixture) => [
	`ดาวน์โหลด ${title} (PDF, 2 KB)`,
	`/_emdash/api/media/file/${file.storageKey}`,
	file.filename,
];

/** The list's address narrowed to a type, a topic and a fiscal year, in the form's order. */
const listPath = (filters: { type?: string; topic?: string; year?: number; page?: number }) =>
	`/documents?${new URLSearchParams(
		Object.entries(filters).map(([name, value]) => [name, String(value)]),
	)}`;

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
	origin = admin.baseUrl;
});

test.afterEach(() => leading.release(admin));

test.afterAll(() => removeSuiteFixtures(admin, { terms: ownedTerms }));

/** The parts of the Documents list, as the page shows them now. */
function listParts(page: Page) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	const form = hero.getByRole("form", { name: "กรองเอกสาร", exact: true });
	return {
		main,
		hero,
		title: hero.getByRole("heading", { level: 1, name: "เอกสารเผยแพร่", exact: true }),
		lead: hero.getByText(DOCUMENTS_LEAD, { exact: true }),
		form,
		fields: form.getByRole("combobox"),
		submit: form.getByRole("button", { name: "แสดงผล", exact: true }),
		clear: form.getByRole("link", { name: "ล้างตัวกรอง", exact: true }),
		list: main.getByRole("list").filter({ has: page.getByRole("article") }),
		rows: main.getByRole("article"),
		pager: page.getByRole("navigation", { name: "การแบ่งหน้า" }),
		message: main.getByTestId("empty-panel"),
	};
}

/** How the list's hero lies as the page is laid out now, its form as the card. */
async function listHero(page: Page) {
	const { hero, title, lead, form } = listParts(page);
	const breadcrumb = hero.getByRole("navigation", { name: "เส้นทางนำทาง" });
	return heroFormOf(page, { hero, words: [breadcrumb, title, lead], title, card: form });
}

/** The hero of `words` parts in a window of `width`, beside its card or centred without one. */
const heroAsSpecified = (
	width: number,
	{ words, card, drawings }: { words: number; card: boolean; drawings: readonly string[] },
) => ({
	words,
	stacked: true,
	centred: card ? (expect.any(Boolean) as unknown) : true,
	aligned: !card,
	card: !card ? "none" : width >= 1024 ? "beside" : "under",
	drawings: card || width >= 1024 ? drawings : [],
	hidden: true,
	covered: [],
});

/** The list's hero with its form, or centred without one. */
const listHeroAsSpecified = (width: number, card: boolean) =>
	heroAsSpecified(width, { words: 3, card, drawings: LIST_DRAWINGS });

// First in the suite, while the runtime holds only its own Documents: each is returned to draft for
// this test and published again at its own date.
test("the form has a field only while a published Document has a value for it, ประเภทเอกสาร, ประเด็นสุขภาพ and ปีงบประมาณ in that order, and its clear link follows the address, whichever fields show; with no value at all, and with no published Document, the hero is centred without a form; with none the empty state's card says ยังไม่มีเอกสาร with no way back, no row and no pager", async ({
	page,
}) => {
	test.setTimeout(150_000);
	const type = await createTerm("document_type", "แบบฟอร์ม");
	const topic = await createTerm("topic", "วัคซีน");
	const typed = { document_type: [type.slug] };
	const onTopic = { topic: [topic.slug] };
	const file = await uploadSyntheticPdf(admin);
	const cases = [
		{ name: "no value", fields: {}, labels: [] },
		{ name: "a type", fields: { taxonomies: typed }, labels: ["ประเภทเอกสาร"] },
		{ name: "a topic", fields: { taxonomies: onTopic }, labels: ["ประเด็นสุขภาพ"] },
		{ name: "a year", fields: { data: { fiscal_year: 2570 } }, labels: ["ปีงบประมาณ"] },
		{
			name: "all three",
			fields: { data: { fiscal_year: 2570 }, taxonomies: { ...typed, ...onTopic } },
			labels: ["ประเภทเอกสาร", "ประเด็นสุขภาพ", "ปีงบประมาณ"],
		},
	];
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const { hero, form, clear, rows, pager, message } = listParts(page);
	const read = async (path: string) => {
		const response = await page.goto(path);
		return {
			status: response?.status(),
			fields: (await form.locator("label").allTextContents()).map((label) => label.trim()),
			clear: await clear.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
			hero: await listHero(page),
			rows: await rows.count(),
		};
	};
	const narrowed = listPath({ topic: syntheticSlug("no-such-topic") });
	await whileNonePublished(admin, "documents", async () => {
		seen.none = {
			...(await read("/documents")),
			pager: await pager.count(),
			empty: await emptyStateShown(message, hero),
		};
		expected.none = {
			status: 200,
			fields: [],
			clear: [],
			hero: listHeroAsSpecified(1440, false),
			rows: 0,
			pager: 0,
			empty: await emptyStateAsSpecified(page, "ยังไม่มีเอกสาร", "folder"),
		};
		for (const { name, fields, labels } of cases) {
			const document = await createDocument("fields", { file, ...fields });
			await publish(document);
			const shown = {
				status: 200,
				fields: labels,
				clear: [],
				hero: listHeroAsSpecified(1440, labels.length > 0),
				rows: 1,
			};
			seen[name] = await read("/documents");
			expected[name] = shown;
			seen[`${name}, narrowed to a topic no Document has`] = await read(narrowed);
			expected[`${name}, narrowed to a topic no Document has`] = {
				...shown,
				clear: labels.length > 0 ? ["/documents"] : [],
				rows: 0,
			};
			expect((await unpublishEntry(admin, "documents", document.id)).ok, "unpublish").toBe(true);
		}
	});
	expect(seen).toEqual(expected);
});

test("/documents opens on the light hero: the breadcrumb, เอกสารเผยแพร่ as the page's one H1, 52 px at most, and its lead, with no label over it; the filter form in the hero's card at their right from 1,024 px and under them below, a folder and a document at its corners that reach no word; then 28 to 56 px under it the rows on the page's tint, which the wave takes", async ({
	page,
}) => {
	const type = await createTerm("document_type", "แบบฟอร์ม");
	const document = await createDocument("hero", { taxonomies: { document_type: [type.slug] } });
	await publish(document);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const { main, hero, title, list } = listParts(page);
	for (const path of ["/documents", listPath({ type: type.slug })]) {
		await page.goto(path);
		const tint = await tokenColor(page, "bg-page");
		seen[path] = {
			headings: await page.getByRole("heading", { level: 1 }).allInnerTexts(),
			label: await main.getByText("เข้าถึงข้อมูล").count(),
			wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
		};
		expected[path] = {
			headings: ["เอกสารเผยแพร่"],
			label: 0,
			wave: { wave: tint, whole: true, next: tint },
		};
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			const [band, rows] = [await shownBox(hero), await shownBox(list)];
			const where = `${path} at ${width} px`;
			seen[where] = {
				hero: await listHero(page),
				size: (await title.count()) === 1 && Math.round((await textStyle(title)).size * 10),
				rows: band && rows && Math.round(rows.y - band.y - band.height),
			};
			expected[where] = {
				hero: listHeroAsSpecified(width, true),
				size: Math.round(fluid(width, 30, 0.044, 52) * 10),
				rows: Math.round(fluid(width, 28, 0.04, 56)),
			};
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
	expect(seen).toEqual(expected);
});

test("/documents lists only published Documents, newest first, each a file row: its kind, a line of its type, fiscal year, kind and size without what it lacks, its title as an H2 to its page, the label of a superseded or an expired one, and ดาวน์โหลด, or ไฟล์ไม่พร้อมให้บริการ for a file that is gone; no summary and no date", async ({
	page,
}) => {
	const type = await createTerm("document_type", "ก แบบฟอร์ม");
	const other = await createTerm("document_type", "ข คู่มือ");
	const dated = { document_at: "2026-09-23T17:30:00.000Z" };
	const full = await createDocument("row-full", {
		data: {
			...dated,
			fiscal_year: 2569,
			domain_status: "current",
			summary: `${SYNTHETIC_FIXTURE_MARK} สรุปเอกสารสำหรับประชาชน`,
		},
		taxonomies: { document_type: [other.slug, type.slug] },
	});
	const bare = await createDocument("row-bare");
	const superseded = await createDocument("row-superseded", {
		data: { ...dated, domain_status: "superseded" },
	});
	const expired = await createDocument("row-expired", {
		data: { fiscal_year: 2568, domain_status: "expired" },
	});
	const gone = await createDocument("row-file-gone", {
		taxonomies: { document_type: [type.slug] },
	});
	const draft = await createDocument("row-draft");
	const unpublished = await createDocument("row-unpublished");
	const trashed = await createDocument("row-trashed");
	const shown = [full, bare, superseded, expired, gone];
	for (const [index, document] of [...shown, unpublished].entries()) {
		await publishLeading(document, in2031(3, 28 - index));
	}
	// Not held for the clean-up, which reads each entry again.
	await publishEntryAt(admin, "documents", trashed.id, in2031(3, 1));
	for (const [document, taken] of [
		[unpublished, await unpublishEntry(admin, "documents", unpublished.id)],
		[trashed, await trashEntry(admin, "documents", trashed.id)],
	] as const) {
		expect(taken.ok, document.title).toBe(true);
	}
	await removeFile(gone);

	const response = await page.goto("/documents");
	expect(response?.status(), "GET /documents").toBe(200);
	await expect(menuEntry(page, "เอกสารเผยแพร่")).toHaveAttribute("aria-current", "page");
	await expectBreadcrumb(page, [HOME_CRUMB], "เอกสารเผยแพร่");
	const { main, rows } = listParts(page);
	const line = (...facts: string[]) => [...facts, "PDF", "2 KB"].join(" · ");
	const row = (document: DocumentFixture, lines: string[]) => ({
		kind: ["PDF", true],
		lines,
		page: `/documents/${document.slug}`,
		download: rowDownload(document),
		links: 2,
	});
	expect({
		listed: ownTitles(await listedTitles(page), [...shown, draft, unpublished, trashed]),
		levels: await rows
			.getByRole("heading")
			.evaluateAll((all) => [...new Set(all.map((heading) => heading.localName))]),
		dates: await main.locator("time").count(),
		rows: (await fileRowsOf(rows)).slice(0, shown.length),
	}).toEqual({
		listed: shown.map(({ title }) => title),
		levels: ["h2"],
		dates: 0,
		rows: [
			row(full, [line(type.label, "ปีงบประมาณ 2569"), full.title]),
			row(bare, [line(), bare.title]),
			row(superseded, [line(), superseded.title, "ถูกแทนที่แล้ว"]),
			row(expired, [line("ปีงบประมาณ 2568"), expired.title, "หมดอายุแล้ว"]),
			{
				kind: ["ไฟล์", true],
				lines: [type.label, gone.title, "ไฟล์ไม่พร้อมให้บริการ"],
				page: `/documents/${gone.slug}`,
				download: null,
				links: 1,
			},
		],
	});
});

test("the rows of /documents stand 12 px apart as wide as the page's content, 28 to 56 px under the hero and over the band's end, each radius 20 in white with the soft shadow, a 52 by 60 px tile with the kind alone, its words 16 px from it, the facts over the title, and the button in brand-dark, 48 px high, across the row up to 639 px and at its right from 640 px", async ({
	page,
}) => {
	const type = await createTerm("document_type", "แบบฟอร์ม");
	for (const name of ["first", "second"]) {
		const document = await createDocument(`lies-${name}`, {
			data: { fiscal_year: 2570 },
			taxonomies: { document_type: [type.slug] },
		});
		await publish(document);
	}
	await page.goto(listPath({ type: type.slug }));
	const { list, lead } = listParts(page);
	const rowsAt = await fileRowsAsSpecified(page, { onWhite: false });
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		const [rows, words] = [await shownBox(list), await shownBox(lead)];
		seen[width] = {
			rows: await fileRowsLie(list),
			across: rows && words && [rows.x - words.x, Math.round(rows.x * 2 + rows.width)],
			// From the band the rows lie on, the nearest part around them with a ground of its own.
			rooms: await list.evaluate((list) => {
				let band = list.parentElement!;
				while (getComputedStyle(band).backgroundColor === "rgba(0, 0, 0, 0)") {
					band = band.parentElement!;
				}
				const [rows, around] = [list.getBoundingClientRect(), band.getBoundingClientRect()];
				return [rows.top - around.top, around.bottom - rows.bottom].map(Math.round);
			}),
		};
		const room = Math.round(fluid(width, 28, 0.04, 56));
		expected[width] = { rows: rowsAt(width), across: [0, width], rooms: [room, room] };
	}
	expect(seen).toEqual(expected);
});

test("in a row of /documents the title is underlined under the pointer and the button turns brand-primary, each alone, the row and the list stay as they are with motion allowed; a press elsewhere on the row opens nothing, and the drawings at the form's corners take no press", async ({
	page,
}) => {
	const type = await createTerm("document_type", "แบบฟอร์ม");
	const document = await createDocument("answers", {
		taxonomies: { document_type: [type.slug] },
	});
	await publish(document);
	const path = listPath({ type: type.slug });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(path);
	const { hero, list, rows } = listParts(page);
	const row = rows.first();
	await row.scrollIntoViewIfNeeded();
	await page.waitForTimeout(1_000);
	const { seen, expected } = await fileRowAnswers(page, rows, list);
	const tile = row.getByTestId("file-kind");
	if ((await tile.count()) === 1) {
		const [kind, whole] = [await boxOf(tile, "the tile"), await boxOf(row, "the row")];
		seen.pressed = [
			await pressOpens(
				page,
				tile,
				{ x: kind.x + kind.width / 2, y: kind.y + kind.height / 2 },
				"the tile",
				"/documents",
			),
			await pressOpens(
				page,
				row,
				{ x: whole.x + whole.width - 12, y: whole.y + 12 },
				"the row's corner",
				"/documents",
			),
		];
	}
	expected.pressed = ["/documents", "/documents"];
	seen.drawings = (await hero.count()) === 1 && new Set(await drawingsPressed(hero));
	expected.drawings = new Set([false]);
	expect(seen).toEqual(expected);
});

test("the Document Type, topic and fiscal year filters narrow /documents alone and combined, and stay in the address", async ({
	page,
}) => {
	const form = await createTerm("document_type", "แบบฟอร์ม");
	const plan = await createTerm("document_type", "แผนงาน");
	const topic = await createTerm("topic", "วัคซีน");
	const formVaccine = await createDocument("filter-form-vaccine", {
		data: { fiscal_year: 2569 },
		taxonomies: { document_type: [form.slug], topic: [topic.slug] },
	});
	const formOlder = await createDocument("filter-form-older", {
		data: { fiscal_year: 2568 },
		taxonomies: { document_type: [form.slug] },
	});
	const planVaccine = await createDocument("filter-plan-vaccine", {
		data: { fiscal_year: 2569 },
		taxonomies: { document_type: [plan.slug], topic: [topic.slug] },
	});
	const plain = await createDocument("filter-plain");
	const all = [formVaccine, formOlder, planVaccine, plain];
	for (const document of all) await publish(document);

	await page.goto("/documents");
	const filters = page.getByRole("form", { name: "กรองเอกสาร" });
	const submit = async () => {
		await filters.getByRole("button", { name: "แสดงผล" }).click();
		await page.waitForLoadState();
	};
	const params = () => Object.fromEntries(new URL(page.url()).searchParams);

	await filters.getByLabel("ประเภทเอกสาร").selectOption({ label: form.label });
	await submit();
	expect(params()).toMatchObject({ type: form.slug });
	expect(ownTitles(await listedTitles(page), all), "by type").toEqual([
		formOlder.title,
		formVaccine.title,
	]);
	await expect(filters.getByLabel("ประเภทเอกสาร")).toHaveValue(form.slug);

	await filters.getByLabel("ประเด็นสุขภาพ").selectOption({ label: topic.label });
	await submit();
	expect(params()).toMatchObject({ type: form.slug, topic: topic.slug });
	expect(ownTitles(await listedTitles(page), all), "by type and topic").toEqual([
		formVaccine.title,
	]);

	await filters.getByLabel("ประเภทเอกสาร").selectOption({ label: "ทุกประเภท" });
	await filters.getByLabel("ปีงบประมาณ").selectOption({ label: "2569" });
	await submit();
	expect(params()).toMatchObject({ type: "", topic: topic.slug, year: "2569" });
	expect(ownTitles(await listedTitles(page), all), "by topic and fiscal year").toEqual([
		planVaccine.title,
		formVaccine.title,
	]);
	await expect(filters.getByLabel("ปีงบประมาณ")).toHaveValue("2569");
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}/documents?topic=${topic.slug}&year=2569`,
	);

	await page.goto(`/documents?year=2568`);
	expect(ownTitles(await listedTitles(page), all), "by fiscal year alone").toEqual([
		formOlder.title,
	]);

	await filters.getByRole("link", { name: "ล้างตัวกรอง" }).click();
	await expect(page).toHaveURL("/documents");
});

test("the fiscal year filter offers the years of published Documents, newest first", async ({
	page,
}) => {
	const recent = await createDocument("years-recent", { data: { fiscal_year: 2569 } });
	const older = await createDocument("years-older", { data: { fiscal_year: 2568 } });
	// A year written short, as staff might type it: offered, and choosing it filters by it.
	const short = await createDocument("years-short", { data: { fiscal_year: 69 } });
	await createDocument("years-draft", { data: { fiscal_year: 2401 } });
	await publish(recent);
	await publish(older);
	await publish(short);

	await page.goto("/documents");
	const years = (
		await page
			.getByRole("form", { name: "กรองเอกสาร" })
			.getByLabel("ปีงบประมาณ")
			.locator("option")
			.allTextContents()
	).map((text) => text.trim());
	expect(years[0], "the first choice is no filter").toBe("ทุกปีงบประมาณ");
	const numeric = years.slice(1).map(Number);
	expect(numeric, "newest first, each year once").toEqual(
		[...new Set(numeric)].sort((a, b) => b - a),
	);
	expect(numeric).toEqual(expect.arrayContaining([2569, 2568, 69]));
	expect(numeric, "a draft's fiscal year is not offered").not.toContain(2401);

	await page.goto("/documents?year=69");
	expect(
		ownTitles(await listedTitles(page), [recent, older, short]),
		"every offered year filters",
	).toEqual([short.title]);
});

test("the Document Type and topic filters offer only the terms that published Documents carry, and an address naming another shows the empty state", async ({
	page,
}) => {
	const offeredType = await createTerm("document_type", "คู่มือ");
	const draftType = await createTerm("document_type", "ระเบียบ");
	const offeredTopic = await createTerm("topic", "วัณโรค");
	const draftTopic = await createTerm("topic", "สุขภาพช่องปาก");
	const newsTopic = await createTerm("topic", "ยาเสพติด");
	const published = await createDocument("terms-published", {
		taxonomies: { document_type: [offeredType.slug], topic: [offeredTopic.slug] },
	});
	await createDocument("terms-draft", {
		taxonomies: { document_type: [draftType.slug], topic: [draftTopic.slug] },
	});
	const news = await createSyntheticDraft(admin, "news", "ข่าว", "terms-news", {
		taxonomies: { topic: [newsTopic.slug] },
	});
	await publish(published);
	await publishEntryAt(admin, "news", news.id);

	await page.goto("/documents");
	const filters = page.getByRole("form", { name: "กรองเอกสาร" });
	expect(
		await offeredLabels(filters.getByLabel("ประเภทเอกสาร"), [offeredType, draftType]),
		"a type that only a draft carries is not offered",
	).toEqual([offeredType.label]);
	expect(
		await offeredLabels(filters.getByLabel("ประเด็นสุขภาพ"), [offeredTopic, draftTopic, newsTopic]),
		"a topic that only a draft or another list carries is not offered",
	).toEqual([offeredTopic.label]);

	for (const path of [
		`/documents?type=${draftType.slug}`,
		`/documents?topic=${draftTopic.slug}`,
		`/documents?topic=${newsTopic.slug}`,
	]) {
		await expectFilteredEmpty(page, path, FILTERED_EMPTY);
	}
});

test("an empty filtered result shows the empty state, and a fiscal year that is not one is ignored", async ({
	page,
}) => {
	const document = await createDocument("filter-safe");
	await publish(document);

	await expectFilteredEmpty(
		page,
		`/documents?type=${syntheticSlug("no-such-type")}`,
		FILTERED_EMPTY,
	);

	for (const invalid of ["abc", "25690", "2569.5", "-2569", "0", "02569"]) {
		const response = await page.goto(`/documents?year=${encodeURIComponent(invalid)}`);
		expect(response?.status(), `?year=${invalid} is ignored, not an error`).toBe(200);
		expect(
			ownTitles(await listedTitles(page), [document]),
			`?year=${invalid} lists every Document`,
		).toEqual([document.title]);
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
			"href",
			`${origin}/documents`,
		);
	}
});

test.describe("a full page of the Documents list", () => {
	let type: SyntheticTerm;
	/** One more than a page holds, newest first. */
	const documents: DocumentFixture[] = [];
	const first = () => listPath({ type: type.slug });
	const second = () => listPath({ type: type.slug, page: 2 });

	test.beforeAll(async () => {
		type = await createTerm("document_type", "รายงาน");
		const file = await uploadSyntheticPdf(admin);
		for (let index = 0; index <= PAGE_SIZE; index += 1) {
			const document = await createDocument(`page-${String(index).padStart(2, "0")}`, {
				file,
				data: { fiscal_year: 2570 },
				taxonomies: { document_type: [type.slug] },
			});
			await publish(document);
			documents.unshift(document);
		}
	});

	test("a filtered /documents pages through its Documents with the filters and page number kept in the address; a page past the last keeps the hero and its form and shows ไม่พบเอกสารในหน้านี้ in the empty state's card, whose way back keeps the filter, with no pager", async ({
		page,
	}) => {
		const titles = documents.map(({ title }) => title);
		const { form, pager, message, rows } = listParts(page);
		await page.goto(first());
		expect(await listedTitles(page), "the first page").toEqual(titles.slice(0, PAGE_SIZE));
		await pager.getByRole("link", { name: "หน้าถัดไป" }).click();
		await expect(page).toHaveURL(second());
		expect(await listedTitles(page), "the second page").toEqual(titles.slice(PAGE_SIZE));
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
			"href",
			`${origin}${second()}`,
		);

		const seen: Record<string, unknown> = {
			chosen: await form
				.locator("select")
				.evaluateAll((all) => all.map((field) => (field as HTMLSelectElement).value)),
		};
		const expected: typeof seen = { chosen: [type.slug, "", ""] };
		for (const [path, words, label, href] of [
			[
				listPath({ type: type.slug, page: 10000 }),
				"ไม่พบเอกสารในหน้านี้",
				"กลับไปหน้าแรกของรายการ",
				first(),
			],
			[
				listPath({ type: syntheticSlug("no-such-type") }),
				FILTERED_EMPTY.message,
				FILTERED_EMPTY.back.label,
				FILTERED_EMPTY.back.href,
			],
		]) {
			const response = await page.goto(path);
			seen[path] = {
				status: response?.status(),
				rows: await rows.count(),
				words: await page.getByRole("main").getByText(words, { exact: true }).count(),
				back: await message
					.getByRole("link", { name: label, exact: true })
					.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
				look: await emptyLook(message),
				pager: await pager.count(),
				hero: await listHero(page),
			};
			expected[path] = {
				status: 200,
				rows: 0,
				words: 1,
				back: [href],
				look: await emptyLookAsSpecified(page, "folder"),
				pager: 0,
				hero: listHeroAsSpecified(1440, true),
			};
		}
		expect(seen).toEqual(expected);
	});

	test("the list's hero, its form, its pager and an empty state show at once with motion allowed, its drawings play one round, and each row shows as it comes into the window or takes the keyboard's focus; with reduced motion preferred, and on paper, nothing moves", async ({
		page,
	}) => {
		const { hero, title, lead, form, list, pager, message } = listParts(page);
		const { seen, expected } = await listMotion(page, {
			path: "/documents",
			hero,
			cards: list.getByRole("listitem"),
			atOnce: { title, lead, form, pager },
			message,
			drawings: { card: LIST_DRAWINGS, centred: LIST_DRAWINGS },
		});
		expect(seen).toEqual(expected);
	});

	test("on /documents the keyboard goes from the breadcrumb to each field, แสดงผล, ล้างตัวกรอง, each row's title and its button, and the pager, each stop's ring whole; every target is 44 px high and wide at least, and axe finds nothing at 320, 375 and 1,440 px, on a first page, a narrowed one and an empty one", async ({
		page,
	}) => {
		test.setTimeout(180_000);
		const { main, form, fields, submit, clear, rows, pager } = listParts(page);
		const small: Record<string, unknown> = {};
		for (const path of ["/documents", first(), "/documents?page=10000"]) {
			await page.goto(path);
			for (const viewport of [MOBILE_VIEWPORT, PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
				await page.setViewportSize(viewport);
				const where = `${path} at ${viewport.width} px`;
				await expectNoAxeViolations(page, where);
				await expectVisibleFocusOnEveryStop(page, where);
				const targets = [
					...(await smallTargets(main)),
					...(await form
						.locator("select, button")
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
		const row = rows.first();
		const stops = [
			...(await fields.all()),
			submit,
			clear,
			row.getByRole("heading").getByRole("link"),
			row.getByRole("link", { name: /^ดาวน์โหลด / }),
			rows.nth(1).getByRole("heading").getByRole("link"),
		];
		const missed = await stopsMissed(page, stops);
		await rows
			.last()
			.getByRole("link", { name: /^ดาวน์โหลด / })
			.focus();
		const afterRows = await stopsMissed(page, [pager.getByRole("link", { name: "หน้าถัดไป" })]);
		for (const stop of stops) await expectFocusRingWhole(stop, "a stop of the list");
		expect({ small, missed, afterRows, rows: await rows.count() }).toEqual({
			small: {},
			missed: [],
			afterRows: [],
			rows: PAGE_SIZE,
		});
	});

	test("under forced colours the form, each field, its button, a row, its tile and its button and the empty state's card keep an edge, and the hero draws no light", async ({
		page,
	}) => {
		await page.emulateMedia({ forcedColors: "active" });
		await page.goto(first());
		const { hero, form, fields, submit, rows, pager, message } = listParts(page);
		const row = rows.first();
		const edges: unknown[] = [];
		for (const part of [
			form,
			fields.first(),
			fields.last(),
			submit,
			row,
			row.getByTestId("file-kind"),
			row.getByRole("link", { name: /^ดาวน์โหลด / }),
			pager.getByRole("link", { name: "หน้าถัดไป" }),
		]) {
			edges.push(await keepsEdge(part));
		}
		const lights = await lightsOf(hero);
		await page.goto("/documents?page=10000");
		edges.push(await keepsEdge(message));
		expect({ edges, lights }).toEqual({ edges: Array(9).fill(true), lights: [] });
	});

	test.describe("without JavaScript", () => {
		test.use({ javaScriptEnabled: false });

		test("/documents shows its hero, its form and its rows whole, the form narrows the list, and the pager, ล้างตัวกรอง and a row's title each open their page", async ({
			page,
		}) => {
			await page.goto("/documents");
			const { lead, form, list, submit, pager } = listParts(page);
			const whole = [await shownWhole(lead), await shownWhole(form), await shownWhole(list)];
			await form.getByLabel("ประเภทเอกสาร").selectOption({ label: type.label });
			await submit.click();
			const narrowed = new URL(page.url()).searchParams.get("type");
			await page.goto(first());
			const press = (holder: Locator, name: string) => pressedView(holder, name, documents);
			expect([
				whole,
				narrowed,
				await press(pager, "หน้าถัดไป"),
				(await press(form, "ล้างตัวกรอง"))[0],
				(await press(list, documents[0].title))[0],
			]).toEqual([
				[true, true, true],
				type.slug,
				[second(), 1],
				"/documents",
				`/documents/${documents[0].slug}`,
			]);
		});
	});
});

test("on /documents every text is whole from 320 to 1,440 px with the longest title and type, as it is, with SC 1.4.12's spacing and at a text size of 200%; the page never scrolls sideways, no title is held to a number of lines and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(240_000);
	const type = await createTerm("document_type", LONGEST_TOPIC);
	const topic = await createTerm("topic", LONGEST_TOPIC);
	for (const [index, status] of (["superseded", "current"] as const).entries()) {
		const file = await uploadSyntheticPdf(admin, undefined, 12_083);
		const document = await createSyntheticDraft(admin, "documents", LONGEST_TITLE, "whole", {
			data: { file: file.value, fiscal_year: 2570, domain_status: status },
			taxonomies: { document_type: [type.slug], topic: [topic.slug] },
		});
		await publishLeading(document, in2031(4, 28 - index));
		if (status === "current") {
			expect((await deleteMedia(admin, file.mediaId)).ok, "deleting the file").toBe(true);
		}
	}
	await expectTextsWhole({ page, playwright, baseURL }, [
		"/documents",
		listPath({ type: type.slug, topic: topic.slug }),
		"/documents?page=10000",
		listPath({ type: syntheticSlug("no-such-type") }),
	]);
});

/** A Document's summary in two lines, as staff typed them. */
const SUMMARY = `${SYNTHETIC_FIXTURE_MARK} แผนปฏิบัติการด้านสุขภาพของเครือข่าย\nฉบับปรับปรุงประจำปีงบประมาณ`;

/** The parts of a Document's page, as the page shows them now; `types` is its label's words. */
function pageParts(page: Page, types = "") {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	const card = hero.getByRole("region", { name: "ไฟล์เอกสาร", exact: true });
	const foot = main
		.getByRole("region")
		.filter({ has: page.getByRole("link", { name: /^ดูทั้งหมด / }) });
	const next = hero.getByText(/^\s*เอกสารฉบับถัดไป:/);
	return {
		main,
		hero,
		breadcrumb: hero.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		label: hero.getByText(types || "no type", { exact: true }),
		title: hero.getByRole("heading", { level: 1 }),
		status: hero.getByText(/^(ถูกแทนที่แล้ว|หมดอายุแล้ว)$/),
		next,
		nextLink: next.getByRole("link"),
		summary: hero.getByText(SUMMARY, { exact: true }),
		facts: hero.locator("dl"),
		card,
		tile: card.getByTestId("file-kind"),
		download: card.getByRole("link", { name: /ดาวน์โหลด/ }),
		foot,
		others: foot.getByRole("article"),
	};
}

test("a Document's page shows its type, title, summary and facts, its file for download at EmDash's media URL, and its breadcrumb", async ({
	page,
	request,
}) => {
	const type = await createTerm("document_type", "แผนงาน");
	const topic = await createTerm("topic", "ไข้เลือดออก");
	const file = await uploadSyntheticPdf(
		admin,
		`${SYNTHETIC_FIXTURE_MARK}-แผนปฏิบัติการ-${crypto.randomUUID().slice(0, 6)}.pdf`,
	);
	const ownerSource = `${SYNTHETIC_FIXTURE_MARK} กลุ่มงานควบคุมโรค`;
	const document = await createDocument("detail", {
		file,
		data: {
			summary: SUMMARY,
			// 23 Sep 2026 17:30 UTC is already 24 Sep in Bangkok.
			document_at: "2026-09-23T17:30:00.000Z",
			fiscal_year: 2569,
			owner_source: ownerSource,
			domain_status: "current",
		},
		taxonomies: { document_type: [type.slug], topic: [topic.slug] },
	});
	await publish(document);

	const response = await page.goto(`/documents/${document.slug}`);
	expect(response?.status(), "GET the Document page").toBe(200);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(document.title);
	await expect(detailOf(page, "วันที่เอกสาร")).toHaveText("24 ก.ย. 2569");
	await expect(detailOf(page, "ปีงบประมาณ")).toHaveText("2569");
	await expect(detailOf(page, "เจ้าของ/แหล่งที่มา")).toHaveText(ownerSource);
	await expect(detailOf(page, "สถานะเอกสาร")).toHaveText("ฉบับปัจจุบัน");
	await expect(
		detailOf(page, "ประเด็นสุขภาพ").getByRole("link", { name: topic.label, exact: true }),
	).toHaveAttribute("href", listPath({ topic: topic.slug }));
	const served = await request.get(`/_emdash/api/media/file/${file.storageKey}`);
	expect(served.status(), "EmDash serves the file at that address").toBe(200);
	expect(served.headers()["content-type"]).toBe("application/pdf");
	expect((await served.body()).length).toBe(SYNTHETIC_PDF_BYTES);
	await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.documents], document.title);
	await expect(menuEntry(page, "เอกสารเผยแพร่")).toHaveAttribute("aria-current", "true");

	const { main, label, summary, facts, download } = pageParts(page, type.label);
	expect({
		label: await label.count(),
		summary: (await summary.count()) === 1 && (await summary.innerText()),
		terms: await facts.getByRole("term").allInnerTexts(),
		// No publication date, as the page has shown none.
		published: await main.getByText(/^เผยแพร่ /).count(),
		downloads: await main
			.getByRole("link", { name: /ดาวน์โหลด/ })
			.evaluateAll((links) =>
				links.map((link) => [link.getAttribute("href"), link.getAttribute("download")]),
			),
		name: await download.evaluateAll((links) =>
			links.map((link) => link.textContent.replace(/\s+/g, " ").trim()),
		),
	}).toEqual({
		label: 1,
		summary: SUMMARY,
		// The label says the type, so no fact repeats it.
		terms: ["วันที่เอกสาร", "ปีงบประมาณ", "เจ้าของ/แหล่งที่มา", "สถานะเอกสาร", "ประเด็นสุขภาพ"],
		published: 0,
		downloads: [[`/_emdash/api/media/file/${file.storageKey}`, file.filename]],
		name: [`ดาวน์โหลดเอกสาร ${document.title} (PDF, 2 KB)`],
	});
});

test("a Document's page opens on the light hero: the breadcrumb, a white label of its types, no link, 12 px over its title, the page's one H1, 44 px at most; under it ถูกแทนที่แล้ว or หมดอายุแล้ว in an accent-warm pill, the next one's link in a white box 12 px under that, the summary with the line breaks staff typed, and the facts behind green rules, each only when it is set; its file's card at their right from 1,024 px and under them below, a document and a folder at its corners that reach no word; axe finds no violation in any of these at 375 and 1,440 px", async ({
	page,
}) => {
	test.setTimeout(240_000);
	const first = await createTerm("document_type", "ก แผนงาน");
	const second = await createTerm("document_type", "ข คู่มือ");
	const topics = [
		await createTerm("topic", "ก ไข้เลือดออก"),
		await createTerm("topic", "ข วัคซีน"),
	];
	const published = await createDocument("next");
	await publish(published);
	const draft = await createDocument("next-draft");
	const owner = `${SYNTHETIC_FIXTURE_MARK} กลุ่มงานควบคุมโรค`;
	const YEAR = ["ปีงบประมาณ", "2569"];
	const cases: Array<{
		name: string;
		data: Record<string, unknown>;
		types?: SyntheticTerm[];
		topics?: SyntheticTerm[];
		successor?: DraftFixture;
		status?: string;
		facts?: string[][];
	}> = [
		{
			name: "every fact and a summary",
			data: {
				summary: SUMMARY,
				document_at: "2026-09-23T17:30:00.000Z",
				fiscal_year: 2569,
				owner_source: owner,
				domain_status: "current",
			},
			types: [first],
			topics,
			facts: [
				["วันที่เอกสาร", "24 ก.ย. 2569"],
				YEAR,
				["เจ้าของ/แหล่งที่มา", owner],
				["สถานะเอกสาร", "ฉบับปัจจุบัน"],
				["ประเด็นสุขภาพ", topics.map(({ label }) => label).join("")],
			],
		},
		{
			name: "superseded, of two types, with a summary",
			data: { summary: SUMMARY, fiscal_year: 2569, domain_status: "superseded" },
			types: [first, second],
			successor: published,
			status: "ถูกแทนที่แล้ว",
			facts: [YEAR],
		},
		{
			name: "superseded by a draft, without a summary",
			data: { fiscal_year: 2569, domain_status: "superseded" },
			types: [first],
			successor: draft,
			status: "ถูกแทนที่แล้ว",
			facts: [YEAR],
		},
		{
			name: "expired, without a type or a fact",
			data: { domain_status: "expired" },
			status: "หมดอายุแล้ว",
		},
		{
			name: "without a status, with a next one",
			data: {},
			types: [first],
			successor: published,
		},
		{ name: "its title and its file alone", data: {} },
	];
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [index, item] of cases.entries()) {
		const { name, data, types = [], successor, status, facts = [] } = item;
		const document = await createDocument(`hero-${index}`, {
			data,
			taxonomies: {
				document_type: types.map(({ slug }) => slug),
				topic: (item.topics ?? []).map(({ slug }) => slug),
			},
			...(successor && { references: { successor: [successor.id] } }),
		});
		await publish(document);
		await page.goto(`/documents/${document.slug}`);
		const words = types.map(({ label }) => label).join(", ");
		const parts = pageParts(page, words);
		const { hero, breadcrumb, label, title, next, nextLink, summary, card } = parts;
		const token = (color: string) => tokenColor(page, color);
		const [white, dark, warm, tint] = [
			await token("surface-base"),
			await token("brand-dark"),
			await token("accent-warm"),
			await token("bg-page"),
		];
		const pillOf = (part: Locator) =>
			part.evaluateAll((all) =>
				all.map((one) => {
					const style = getComputedStyle(one);
					return [
						one.textContent.trim(),
						one.closest("a") !== null,
						style.backgroundColor,
						style.color,
						style.borderTopWidth,
						style.fontSize,
						style.fontWeight,
						style.borderTopLeftRadius,
						style.paddingLeft,
						Math.round(one.getBoundingClientRect().height),
					];
				}),
			);
		const linked = successor === published;
		seen[name] = {
			headings: await page.getByRole("heading", { level: 1 }).allInnerTexts(),
			label: await pillOf(label),
			status: await pillOf(parts.status),
			next: (await next.count()) === 1 && {
				words: (await next.innerText()).replace(/\s+/g, " ").trim(),
				href: await nextLink.getAttribute("href"),
				box: await next.evaluate((box) => {
					const style = getComputedStyle(box);
					return [style.backgroundColor, style.borderTopLeftRadius, style.padding];
				}),
				link: await nextLink.evaluate((link) => {
					const style = getComputedStyle(link);
					return [style.color, style.fontWeight, style.textDecorationLine];
				}),
			},
			links: await parts.facts
				.getByRole("link")
				.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
			card: await card.count(),
			wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
		};
		expected[name] = {
			headings: [document.title],
			label: words
				? [
						[
							words,
							false,
							white,
							await token("text-primary"),
							"1px",
							"15px",
							"400",
							"999px",
							"16px",
							// The two long names of the second case take two lines.
							types.length > 1 ? 65 : 40,
						],
					]
				: [],
			// A line of 18 px text whole, its low vowels too, and the edge.
			status: status
				? [[status, false, warm, dark, "1px", "18px", "600", "999px", "11px", 32]]
				: [],
			next: linked && {
				words: `เอกสารฉบับถัดไป: ${published.title}`,
				href: `/documents/${published.slug}`,
				box: [white, "16px", "12px 16px"],
				link: [dark, "600", "underline"],
			},
			links: (item.topics ?? []).map(({ slug }) => listPath({ topic: slug })),
			card: 1,
			wave: { wave: tint, whole: true, next: tint },
		};
		/** Each part under the title, in order, by its name and the room over it at a width. */
		const under: Array<[name: string, part: Locator, room: (width: number) => number]> = [];
		const room = (width: number) => Math.round(fluid(width, 16, 0.02, 24));
		if (status) under.push(["status", parts.status, room]);
		if (linked) under.push(["next", next, status ? () => 12 : room]);
		if (data.summary) under.push(["summary", summary, under.length > 0 ? () => 12 : () => 8]);
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			const where = `${name} at ${width} px`;
			const top = await shownBox(title);
			const kind = await shownBox(label);
			const rooms: Record<string, unknown> = {};
			const roomsAsSpecified: typeof rooms = {};
			let above = top;
			for (const [part, locator, over] of under) {
				const box = await shownBox(locator);
				rooms[part] = box && above && Math.round(box.y - above.y - above.height);
				roomsAsSpecified[part] = over(width);
				above = box;
			}
			seen[where] = {
				hero: await heroFormOf(page, {
					hero,
					words: [breadcrumb, label, title, ...under.map(([, part]) => part), parts.facts],
					title,
					card,
				}),
				label: kind && top && Math.round(top.y - kind.y - kind.height),
				rooms,
				size: top && Math.round((await textStyle(title)).size * 10),
				facts: await heroFactsForm(page, {
					facts: parts.facts,
					title,
					over: under.at(-1)?.[1] ?? title,
				}).catch(() => "no facts row"),
				small: await smallTargets(hero),
			};
			expected[where] = {
				hero: heroAsSpecified(width, {
					words: 2 + under.length + (words ? 1 : 0) + (facts.length > 0 ? 1 : 0),
					card: true,
					drawings: PAGE_DRAWINGS,
				}),
				label: words ? 12 : undefined,
				rooms: roomsAsSpecified,
				size: Math.round(fluid(width, 26, 0.034, 44) * 10),
				facts: heroFactsAsSpecified(facts, {
					width,
					centred: false,
					rule: await token("brand-primary"),
					value: dark,
				}),
				small: [],
			};
			if (width === 375 || width === 1440) await expectNoAxeViolations(page, where);
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
	}
	expect(seen).toEqual(expected);
});

test("the demo dataset's superseded plan says ถูกแทนที่แล้ว and leads to the plan after it, its file still there to download", async ({
	page,
}) => {
	await page.goto("/documents/demo-document-plan-2569");
	const { status, nextLink, download } = pageParts(page);
	expect({
		status: await status.allInnerTexts(),
		next: await nextLink.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
		download: await download.count(),
	}).toEqual({
		status: ["ถูกแทนที่แล้ว"],
		next: ["/documents/demo-document-plan-2570"],
		download: 1,
	});
	await nextLink.click();
	await expect(page).toHaveURL("/documents/demo-document-plan-2570");
	await expect(pageParts(page).status).toHaveCount(0);
});

test("the card of a Document's page: white, radius 28, the lift shadow; the H2 ไฟล์เอกสาร at 22 px, 14 px under it the file's tile beside PDF · 2 KB, and 16 px under them one button ดาวน์โหลดเอกสาร across the card at every width, 48 px high with the 20 px download icon, brand-primary under the pointer, when the card stays as it is; the drawings at its corners take no press", async ({
	page,
}) => {
	const document = await createDocument("card");
	await publish(document);
	await page.goto(`/documents/${document.slug}`);
	const { hero, card, download } = pageParts(page);
	const [white, dark, soft, primary, ink] = [
		await tokenColor(page, "surface-base"),
		await tokenColor(page, "brand-dark"),
		await tokenColor(page, "surface-soft"),
		await tokenColor(page, "brand-primary"),
		await tokenColor(page, "text-primary"),
	];
	const lift = await tokenShadow(page, "lift");
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const read = () =>
		card.evaluate((card) => {
			const px = (length: number) => Math.round(length);
			const [heading, tile, words, button] = [
				card.querySelector("h2"),
				card.querySelector('[data-testid="file-kind"]'),
				card.querySelector('[data-testid="file-kind"] + *'),
				card.querySelector("a[download]"),
			];
			if (!heading || !tile || !words || !button) return "a part is missing";
			const [holder, title, kind, said, get, icon] = [
				card,
				heading,
				tile,
				words,
				button,
				button.querySelector("svg.lucide-download")!,
			].map((part) => part.getBoundingClientRect());
			const look = getComputedStyle(card);
			const type = (part: Element) => {
				const { fontSize, fontWeight, color } = getComputedStyle(part);
				return [fontSize, fontWeight, color];
			};
			const { backgroundColor, borderTopLeftRadius } = getComputedStyle(button);
			return {
				card: [look.borderTopLeftRadius, look.backgroundColor, look.boxShadow],
				inside: [px(title.left - holder.left), px(title.top - holder.top)],
				after: px(holder.bottom - get.bottom),
				heading: type(heading),
				tile: [
					px(kind.top - title.bottom),
					px(kind.width),
					px(kind.height),
					tile.textContent.trim(),
					getComputedStyle(tile).backgroundColor,
					tile.closest('[aria-hidden="true"]') !== null,
				],
				words: [words.textContent.trim(), px(said.left - kind.right), ...type(words)],
				middle: Math.abs(said.top + said.height / 2 - kind.top - kind.height / 2) <= 1,
				button: [
					px(get.top - kind.bottom),
					px(get.left - title.left),
					px(holder.right - get.right) === px(title.left - holder.left),
					px(get.height),
					borderTopLeftRadius,
					backgroundColor,
					...type(button),
				],
				icon: [px(icon.width), px(icon.height)],
			};
		});
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = (await card.count()) === 1 && (await read());
		const inside = Math.round(fluid(width, 16, 0.024, 28));
		expected[width] = {
			card: ["28px", white, lift],
			inside: [inside, inside],
			after: Math.round(fluid(width, 32, 0.036, 48)),
			heading: ["22px", "500", dark],
			tile: [14, 52, 60, "PDF", soft, true],
			words: ["PDF · 2 KB", 14, "16px", "400", ink],
			middle: true,
			button: [16, 0, true, 48, "999px", dark, "16px", "600", white],
			icon: [20, 20],
		};
	}
	await page.setViewportSize(DESKTOP_VIEWPORT);
	const place = async () => [await shownBox(card), (await read()) !== "a part is missing"];
	const rest = (await card.count()) === 1 && (await place());
	if (rest && (await download.count()) === 1) {
		await download.hover();
		await page.waitForTimeout(400);
		seen.hover = [
			await download.evaluate((link) => getComputedStyle(link).backgroundColor),
			await place(),
		];
	}
	expected.hover = [primary, rest];
	seen.pressed = (await hero.count()) === 1 && new Set(await drawingsPressed(hero));
	expected.pressed = new Set([false]);
	expect(seen).toEqual(expected);
});

test("a Document whose file was deleted keeps its card with ไฟล์เอกสาร over ไฟล์ไม่พร้อมให้บริการ and ติดต่อเรา, 44 px high, without a tile or a download, answers 200 and tells nothing about storage", async ({
	page,
}) => {
	const document = await createDocument("file-gone");
	await publish(document);
	await removeFile(document);

	const response = await page.goto(`/documents/${document.slug}`);
	expect(response?.status(), "the page still renders").toBe(200);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(document.title);
	const html = await page.content();
	for (const detail of [
		document.file.storageKey,
		document.file.mediaId,
		document.file.filename,
		"/_emdash/api/media/file",
	]) {
		expect(html.includes(detail), `the page must not reveal ${detail}`).toBe(false);
	}
	const { hero, card, tile, download } = pageParts(page);
	const seen: Record<string, unknown> = {
		words: (await card.count()) === 1 && (await card.innerText()).split(/\n+/),
		heading: await card.getByRole("heading", { level: 2 }).allInnerTexts(),
		contact: await card
			.getByRole("link")
			.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
		tiles: await tile.count(),
		downloads: await download.count(),
	};
	const expected: typeof seen = {
		words: [
			"ไฟล์เอกสาร",
			"ไฟล์ไม่พร้อมให้บริการ",
			"หากต้องการเอกสารนี้ โปรดติดต่อสำนักงาน",
			"ติดต่อเรา",
		],
		heading: ["ไฟล์เอกสาร"],
		contact: ["/contact"],
		tiles: 0,
		downloads: 0,
	};
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		const { breadcrumb, title } = pageParts(page);
		seen[width] = {
			hero: await heroFormOf(page, { hero, words: [breadcrumb, title], title, card }),
			small: (await card.count()) === 1 && (await smallTargets(card)),
		};
		expected[width] = {
			hero: heroAsSpecified(width, { words: 2, card: true, drawings: PAGE_DRAWINGS }),
			small: [],
		};
	}
	expect(seen).toEqual(expected);
});

test("at the foot of a Document's page <type>อื่น ปีงบประมาณ <year> heads the first three others of its first type and its fiscal year in the list's order, a superseded one in its place, the page's own left out, each a white file row titled with an H3, under ดูทั้งหมด to the list narrowed to both; a page without a type, without a year or without another ends with its hero and 56 px", async ({
	page,
}) => {
	const type = await createTerm("document_type", "ก แผนงาน");
	const other = await createTerm("document_type", "ข คู่มือ");
	const file = await uploadSyntheticPdf(admin);
	const make = async (
		label: string,
		day: number,
		types: SyntheticTerm[],
		data: Record<string, unknown> = { fiscal_year: 2570 },
	) => {
		const document = await createDocument(`foot-${label}`, {
			file,
			data,
			taxonomies: { document_type: types.map(({ slug }) => slug) },
		});
		await publishLeading(document, in2031(6, day));
		return document;
	};
	const last = await make("last", 1, [type]);
	const third = await make("third", 2, [type]);
	const second = await make("second", 3, [type], {
		fiscal_year: 2570,
		domain_status: "superseded",
	});
	// The type second among its own, which the narrowed list holds too.
	const first = await make("first", 4, [other, type]);
	const elsewhere = await make("other-type", 5, [other]);
	const earlier = await make("other-year", 6, [type], { fiscal_year: 2569 });
	const untyped = await make("untyped", 7, []);
	const undated = await make("undated", 8, [type], {});
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [own, name, others] of [
		[last, type, [first, second, third]],
		[third, type, [first, second, last]],
		[second, type, [first, third, last]],
		// Its types come in the order of their names, whichever staff picked first.
		[first, type, [second, third, last]],
		[elsewhere, other, [first]],
	] as const) {
		await page.goto(`/documents/${own.slug}`);
		const { foot, others: rows } = pageParts(page);
		const heading = `${name.label}อื่น ปีงบประมาณ 2570`;
		seen[own.title] = {
			heading: await foot.getByRole("heading", { level: 2 }).allInnerTexts(),
			region: await page.getByRole("region", { name: heading, exact: true }).count(),
			list: await foot
				.getByRole("link", { name: `ดูทั้งหมด ${heading}`, exact: true })
				.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
			rows: await fileRowsOf(rows),
			levels: await rows
				.getByRole("heading")
				.evaluateAll((all) => [...new Set(all.map((title) => title.localName))]),
		};
		expected[own.title] = {
			heading: [heading],
			region: 1,
			list: [listPath({ type: name.slug, year: 2570 })],
			rows: others.map((document) => ({
				kind: ["PDF", true],
				lines: [
					`${type.label} · ปีงบประมาณ 2570 · PDF · 2 KB`,
					document.title,
					...(document === second ? ["ถูกแทนที่แล้ว"] : []),
				],
				page: `/documents/${document.slug}`,
				download: rowDownload(document),
				links: 2,
			})),
			levels: ["h3"],
		};
	}

	const tint = await tokenColor(page, "bg-page");
	const rowsAt = await fileRowsAsSpecified(page, { onWhite: false });
	await page.goto(`/documents/${last.slug}`);
	const { hero, foot, others } = pageParts(page);
	for (const width of [320, 639, 640, 1024, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = (await others.count()) === 3 && {
			rows: await fileRowsLie(foot),
			...(await foot.evaluate((foot) => {
				const band = foot.getBoundingClientRect();
				const [heading, list] = [foot.querySelector("h2")!, foot.querySelector("ul")!];
				return {
					inArticle: foot.closest("article") !== null,
					ground: getComputedStyle(foot).backgroundColor,
					heading: parseFloat(getComputedStyle(heading).fontSize).toFixed(1),
					room: Math.round(band.bottom - list.getBoundingClientRect().bottom),
				};
			})),
			wave: await waveAndNext(hero),
		};
		expected[width] = {
			rows: rowsAt(width),
			inArticle: false,
			ground: tint,
			heading: fluid(width, 26, 0.032, 38).toFixed(1),
			room: Math.round(fluid(width, 28, 0.04, 56)),
			wave: { wave: tint, whole: true, next: tint },
		};
	}

	// A window this low leaves no room under the hero by itself.
	await page.setViewportSize({ width: 1440, height: 300 });
	for (const own of [earlier, untyped, undated]) {
		await page.goto(`/documents/${own.slug}`);
		seen[own.title] = {
			sections: await page.getByRole("main").getByRole("heading", { level: 2 }).allInnerTexts(),
			rows: await page.getByRole("main").getByTestId("file-kind").count(),
			wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
			room: (await hero.count()) === 1 && (await roomUnderHero(page)),
		};
		expected[own.title] = {
			sections: ["ไฟล์เอกสาร"],
			rows: 1,
			wave: { wave: tint, whole: true, next: tint },
			room: 56,
		};
	}
	expect(seen).toEqual(expected);
});

/** A superseded Document with every part, its next one and two others at its foot. */
async function publishWhole(label: string, title?: string) {
	const type = await createTerm("document_type", title ? LONGEST_TOPIC : "ก แผนงาน");
	const topics = [
		await createTerm("topic", title ? LONGEST_TOPIC : "ก ไข้เลือดออก"),
		await createTerm("topic", "ข วัคซีน"),
	];
	const file = await uploadSyntheticPdf(admin);
	const make = async (
		name: string,
		day: number,
		data: Record<string, unknown> = {},
		fields: Parameters<typeof createSyntheticDraft>[4] = {},
	) => {
		const document = await createSyntheticDraft(
			admin,
			"documents",
			title ?? "เอกสาร",
			`${label}-${name}`,
			{
				...fields,
				data: { file: file.value, fiscal_year: 2570, ...data },
				taxonomies: { document_type: [type.slug], ...fields.taxonomies },
			},
		);
		await publishLeading(document, in2031(9, day));
		return document;
	};
	const next = await make("next", 3);
	const other = await make("other", 2);
	const own = await make(
		"own",
		1,
		{
			summary: SUMMARY,
			document_at: "2026-09-23T17:30:00.000Z",
			owner_source: title ?? `${SYNTHETIC_FIXTURE_MARK} กลุ่มงานควบคุมโรค`,
			domain_status: "superseded",
		},
		{
			taxonomies: { topic: topics.map(({ slug }) => slug) },
			references: { successor: [next.id] },
		},
	);
	return {
		own,
		make,
		type,
		topics,
		next,
		others: [next, other],
		file: `/_emdash/api/media/file/${file.storageKey}`,
		path: `/documents/${own.slug}`,
	};
}

test("nothing of a Document's hero or its card waits as its page opens and its drawings play one round, where the rows at its foot show as they come into the window or take the keyboard's focus; with reduced motion preferred, and on paper, nothing moves; under forced colours the label, the status, the next one's box, the card, its tile and button and a row at the foot keep an edge", async ({
	page,
}) => {
	const { type, path } = await publishWhole("page-motion");
	const parts = pageParts(page, type.label);
	const { hero, label, title, status, next, summary, facts, card, tile, download, foot } = parts;
	const motion = await itemPageMotion(page, path, {
		hero,
		parts: [label, title, status, next, summary, facts, card],
		last: foot.getByRole("listitem").last(),
	});
	await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
	await page.goto(path);
	const edges: unknown[] = [];
	const row = parts.others.first();
	for (const part of [
		label,
		status,
		next,
		card,
		tile,
		download,
		row,
		row.getByTestId("file-kind"),
		row.getByRole("link", { name: /^ดาวน์โหลด / }),
	]) {
		edges.push(await keepsEdge(part));
	}
	expect({ ...motion, edges, lights: await lightsOf(hero) }).toEqual({
		...itemPageMotionAsSpecified(PAGE_DRAWINGS, 7),
		edges: Array(9).fill(true),
		lights: [],
	});
});

test("on a Document's page the keyboard goes from the breadcrumb to the next one, the topics, the download, the list's link and each row's title and button at its foot, each ring whole and through no text, and every target is 44 px high and wide at least at 320, 375, 1,023 and 1,440 px", async ({
	page,
}) => {
	const { path, topics, next, others, file, type } = await publishWhole("page-keyboard");
	await page.goto(path);
	const { main, hero, breadcrumb, foot } = pageParts(page);
	expect(await itemPageKeyboard(page, { main, breadcrumb, parts: [hero, foot], stops: 9 })).toEqual(
		{
			order: [
				`/documents/${next.slug}`,
				...topics.map(({ slug }) => listPath({ topic: slug })),
				file,
				listPath({ type: type.slug, year: 2570 }),
				...others.flatMap(({ slug }) => [`/documents/${slug}`, file]),
			],
			small: [[], [], [], []],
			crossed: [],
		},
	);
});

test("on a Document's page every text is whole from 320 to 1,440 px with the longest title, type, topic and owner, for its next one and at its foot too, with its file and without, as it is, with SC 1.4.12's spacing and at a text size of 200%; its date stays on one line, the page never scrolls sideways, no title is held to a number of lines and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(240_000);
	const { path, make } = await publishWhole("page-whole", LONGEST_TITLE);
	const lost = await uploadSyntheticPdf(admin);
	const without = await make("without", 4, { file: lost.value, domain_status: "expired" });
	expect((await deleteMedia(admin, lost.mediaId)).ok, "deleting the file").toBe(true);
	await expectTextsWhole({ page, playwright, baseURL }, [path, `/documents/${without.slug}`]);
});

test.describe("a Document's page without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("it shows whole, and the next one, a topic, the foot's link and a row's title there each open their page", async ({
		page,
	}) => {
		const { path, topics, next, others, type } = await publishWhole("page-no-js");
		const { facts, nextLink, card, foot, others: rows } = pageParts(page);
		await page.goto(path);
		const shown: boolean[] = [];
		for (const part of [facts, card, foot]) {
			if ((await part.count()) === 1) await part.scrollIntoViewIfNeeded();
			shown.push((await part.count()) === 1 && (await shownWhole(part)));
		}
		const opened: string[] = [];
		for (const link of [
			nextLink,
			facts.getByRole("link").first(),
			foot.getByRole("link", { name: /^ดูทั้งหมด / }),
			rows.last().getByRole("heading").getByRole("link"),
		]) {
			await page.goto(path);
			if ((await link.count()) === 1) await link.click();
			opened.push(shownAddress(page));
		}
		expect({ shown, opened }).toEqual({
			shown: [true, true, true],
			opened: [
				`/documents/${next.slug}`,
				listPath({ topic: topics[0].slug }),
				listPath({ type: type.slug, year: 2570 }),
				`/documents/${others[1].slug}`,
			],
		});
	});
});

test("a draft, unpublished or trashed Document answers the site 404 and stays out of the list", async ({
	page,
}) => {
	const type = await createTerm("document_type", "ประกาศ");
	const tagged = { taxonomies: { document_type: [type.slug] } };
	const draft = await createDocument("hidden-draft", tagged);
	const unpublished = await createDocument("hidden-unpublished", tagged);
	const trashed = await createDocument("hidden-trashed", tagged);
	await publish(unpublished);
	await publish(trashed);
	expect((await unpublishEntry(admin, "documents", unpublished.id)).ok, "unpublish").toBe(true);
	expect((await trashEntry(admin, "documents", trashed.id)).ok, "trash").toBe(true);
	const hidden = [draft, unpublished, trashed];

	for (const document of hidden) {
		await expectSiteNotFound(page, `/documents/${document.slug}`, document.title);
	}
	for (const list of ["/documents", `/documents?type=${type.slug}`]) {
		await page.goto(list);
		expect(ownTitles(await listedTitles(page), hidden), `${list} hides them`).toEqual([]);
	}
});

test("a signed preview link renders a draft Document, and the same address without a valid token answers 404", async ({
	page,
}) => {
	const draft = await createDocument("preview");
	const link = await expectPreviewRenders(
		page,
		admin,
		"documents",
		draft,
		`/documents/${draft.slug}`,
	);

	await expectSiteNotFound(page, link.pathname, "the draft without a token");
});

test("the Document pages carry their title, description, absolute canonical address and OG tags, with the SEO fields first and the summary as the fallback", async ({
	page,
}) => {
	const { siteTitle, separator } = await siteTitleParts(admin);
	const meta = (selector: string) => page.locator(selector).first();
	const summary = `${SYNTHETIC_FIXTURE_MARK} สรุปเอกสารสำหรับเครื่องมือค้นหา`;
	const plain = await createDocument("seo-plain", { data: { summary } });
	const seoTitle = `${SYNTHETIC_FIXTURE_MARK} ชื่อเอกสารสำหรับเครื่องมือค้นหา`;
	const seoDescription = `${SYNTHETIC_FIXTURE_MARK} คำอธิบายเอกสารจากช่อง SEO`;
	const tuned = await createDocument("seo-tuned", {
		data: { summary },
		seo: { title: seoTitle, description: seoDescription },
	});
	await publish(plain);
	await publish(tuned);

	await page.goto(`/documents/${plain.slug}`);
	await expect(page).toHaveTitle(`${plain.title}${separator}${siteTitle}`);
	await expect(meta('meta[name="description"]')).toHaveAttribute("content", summary);
	await expect(meta('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${origin}/documents/${plain.slug}`,
	);
	await expect(meta('meta[property="og:title"]')).toHaveAttribute("content", plain.title);
	await expect(meta('meta[property="og:url"]')).toHaveAttribute(
		"content",
		`${origin}/documents/${plain.slug}`,
	);
	await expect(meta('meta[name="robots"]')).toHaveCount(0);

	await page.goto(`/documents/${tuned.slug}`);
	await expect(page).toHaveTitle(`${seoTitle}${separator}${siteTitle}`);
	await expect(meta('meta[name="description"]')).toHaveAttribute("content", seoDescription);
	await expect(meta('meta[property="og:title"]')).toHaveAttribute("content", seoTitle);

	await page.goto("/documents");
	await expect(page).toHaveTitle(`เอกสารเผยแพร่${separator}${siteTitle}`);
	await expect(meta('meta[name="description"]')).toHaveAttribute("content", /.+/);
	await expect(meta('link[rel="canonical"]')).toHaveAttribute("href", `${origin}/documents`);
	await expect(meta('meta[property="og:type"]')).toHaveAttribute("content", "website");
});

test.describe("accessibility and reflow", () => {
	let paths: string[];

	test.beforeAll(async () => {
		const type = await createTerm("document_type", "คู่มือ");
		const topic = await createTerm("topic", "ผู้สูงอายุ");
		const successor = await createDocument("a11y-successor", {
			taxonomies: { document_type: [type.slug] },
		});
		await publish(successor);
		const detailed = await createDocument("a11y", {
			data: {
				summary: `${SYNTHETIC_FIXTURE_MARK} สรุปเอกสารสำหรับตรวจการเข้าถึง`,
				document_at: "2026-09-23T17:30:00.000Z",
				fiscal_year: 2569,
				owner_source: `${SYNTHETIC_FIXTURE_MARK} งานยุทธศาสตร์`,
				domain_status: "superseded",
			},
			taxonomies: { document_type: [type.slug], topic: [topic.slug] },
			references: { successor: [successor.id] },
		});
		await publish(detailed);
		const fileGone = await createDocument("a11y-file-gone", {
			data: { domain_status: "expired" },
		});
		await publish(fileGone);
		const removed = await deleteMedia(admin, fileGone.file.mediaId);
		expect(removed.ok, `deleting the media item: ${nativeRefusalOf(removed)}`).toBe(true);
		paths = [
			"/documents",
			`/documents?type=${type.slug}&topic=${topic.slug}&year=2569`,
			`/documents?type=${syntheticSlug("no-such-type")}`,
			`/documents/${detailed.slug}`,
			`/documents/${fileGone.slug}`,
		];
	});

	testAccessibilityAndReflow("the Document pages", () => paths);
});
