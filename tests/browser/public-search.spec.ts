// Search (#63, #125, #600; spec #51 "Search", spec #121 "Public routes", ADR 0002, `08`).
//
// A citizen searches all public content at /search. Thai matches as a substring without word
// spaces, title matches rank above body-only matches, and results are grouped (ข่าวสาร,
// บริการประชาชน, ข้อมูลสุขภาพ, หน่วยบริการ, เอกสาร, เกี่ยวกับเรา, ITA) with a count and a filter per
// group. Each result shows its title, its kind in Thai, a plain-text snippet, a date or status, and
// links to its canonical address; the reserved Basic Pages link to their /about addresses. A MOIT
// is found by its title, its summary or the label of a piece of its Evidence, its result names it
// by its number and fiscal year instead of its kind, and MOITs that tie list the newest fiscal year
// first. "MOIT n" finds that MOIT of every year before any other result, and Thai digits read as
// Arabic ones (#600). The query, group and page live in the address. Drafts, trashed and
// unpublished entries never appear, even straight after an unpublish. A query that is too short and
// one that finds nothing each say so in their own words.
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness (third-party request guard, axe with the WCAG 2.2 AA tag set, desktop and 320 px
// widths). Fixtures are synthetic entries of every searchable collection made through the native
// API and removed afterwards. Each test searches for a word of random Thai letters that only its
// own fixtures carry, so the runtime's other content (the demo dataset, the Product Owner's own)
// never shows in its results.
//
// Since Feature 021 #715 (spec #692 "The pages" (Search)) /search opens on the centred light hero:
// its breadcrumb, the H1 "ค้นหาข้อมูล", the lead in the start state alone, the site search holding
// the query and, with results, the eight groups as chips with their counts. Under it come the count
// and the results as directory rows in one panel, or the empty state. The cases on the hero search
// 21 News of their own; the first result's place at 375 px is read on the demo dataset's "สุขภาพ",
// where the Product Owner's measure was taken (spec #432 decision 4).
//
// The error state is not driven here: the shared development runtime offers no way to make the
// search's reads fail without a fault switch in the page. tests/node/public-search.test.ts makes a
// read fail instead, and the failed state reuses the nothing-found state's block, links and page,
// which this suite checks (Product Owner, 2026-10-30: #63 comment 6518347225).

import type { Locator, Page } from "@playwright/test";

import {
	createSyntheticDocument,
	createSyntheticDraft,
	createSyntheticEntry,
	createSyntheticHealthService,
	createSyntheticMoit,
	createSyntheticService,
	devAdminActor,
	fileBlock,
	linkBlock,
	MOIT_YEARS,
	nativeItemOf,
	nativeRefusalOf,
	portableTextBlock,
	publishEntryAt,
	readEntry,
	removeSuiteFixtures,
	requirementBlock,
	SYNTHETIC_FIXTURE_MARK,
	trashEntry,
	unpublishEntry,
	uploadSyntheticPdf,
	type CmsActor,
	type DraftFields,
	type DraftFixture,
} from "./cms.helpers";
import {
	ACCESSIBILITY_WALK_TIMEOUT_MS,
	chipsOf,
	chipsWith,
	dateTileRowAnswers,
	DESKTOP_VIEWPORT,
	directoryRowAsSpecified,
	directoryRowLies,
	directoryRowsOf,
	edgesUnderForcedColours,
	emptyLook,
	emptyLookAsSpecified,
	expect,
	expectBreadcrumb,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	expectTextsWhole,
	expectVisibleFocusOnEveryStop,
	factsBroken,
	fluid,
	gutterAt,
	HERO_WIDTHS,
	heroFormAsSpecified,
	heroFormOf,
	holdsNoLines,
	HOME_CRUMB,
	itemPageKeyboard,
	lightsOf,
	linesOf,
	listedItem,
	listedTitles,
	LONGEST_TITLE,
	MOBILE_VIEWPORT,
	occurrencesOf,
	ownTitles,
	panelAsSpecified,
	panelOf,
	PHONE_VIEWPORT,
	readWholeAtTwoWidths,
	roomUnderHero,
	rowsMotion,
	searchPath,
	searchPill,
	SEARCH_AT_LARGE_TEXT,
	searchAtLargeText,
	searchPillRings,
	shownAddress,
	shownBox,
	wordsBox,
	smallTargets,
	test,
	textStyle,
	thaiDate,
	thaiWord,
	tileAtLargeText,
	tileAtLargeTextAsSpecified,
	tokenColor,
	tokenShadow,
	VIEWPORTS,
	waveAndNext,
	wholeRowOpens,
	withLargeText,
} from "./public.helpers";

/** The fixed number of results a page shows. */
const PAGE_SIZE = 20;

/** The fiscal years of the suite's MOITs. */
const { year: FISCAL_YEAR, next: NEXT_FISCAL_YEAR } = MOIT_YEARS["public-search.spec.ts"];

/** Text a citizen-facing state must never show: what an exception, a stack or a database says. */
const INTERNAL_DETAIL =
	/error|exception|stack|undefined|null|sql|select |postgres|emdash|\.ts\b|at .+:\d+/i;

let admin: CmsActor;

/** A synthetic draft of `collection` whose title names it as `kind`. */
const createDraft = (collection: string, kind: string, label: string, fields: DraftFields = {}) =>
	createSyntheticDraft(admin, collection, kind, label, fields);

/** Publish now, or backdated to `publishedAt`. Returns the stored publication instant. */
const publish = (collection: string, fixture: DraftFixture, publishedAt?: string) =>
	publishEntryAt(admin, collection, fixture.id, publishedAt);

/** Open /search with these query parameters, and fail unless it answers 200. */
async function search(page: Page, params: Record<string, string>): Promise<void> {
	const path = `/search?${new URLSearchParams(params)}`;
	const response = await page.goto(path);
	expect(response?.status(), `GET ${path}`).toBe(200);
}

/** The group filter's link to `label` with its count. */
function groupLink(page: Page, label: string, count: number) {
	return page
		.getByRole("navigation", { name: "กลุ่มผลการค้นหา" })
		.getByRole("link", { name: `${label} ${count} รายการ`, exact: true });
}

/** /search's H1, and the lead, which shows in the start state alone. */
const HEADING = "ค้นหาข้อมูล";
const LEAD =
	"ค้นหาข่าวสาร บริการประชาชน ข้อมูลสุขภาพ หน่วยบริการ เอกสาร และข้อมูลของสำนักงานสาธารณสุขอำเภอสองได้จากที่เดียว";

/** The site search's placeholder on /search, its own. */
const PLACEHOLDER = "ค้นหาบริการ ข่าวสาร หน่วยบริการ หรือเอกสาร…";

/** The query's longest length (src/lib/search-matcher.ts MAX_QUERY_LENGTH). */
const MAX_QUERY_LENGTH = 100;

/** The search box of the page's site search. */
const searchBox = (page: Page) => searchPill(page).field;

/** The drawings at the hero's top corners, in every state (#715 comment 8276153583, item 1). */
const DRAWINGS = ["news", "document"];

/** The parts of /search, as the page shows them now. */
function searchParts(page: Page) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	const list = main.locator("ul:has(> li > article)");
	return {
		main,
		hero,
		breadcrumb: page.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		title: main.getByRole("heading", { level: 1 }),
		lead: hero.getByText(LEAD, { exact: true }),
		...searchPill(page),
		groups: hero.getByRole("navigation", { name: "กลุ่มผลการค้นหา" }),
		count: main.getByText(/^พบ \d+ รายการ/),
		list,
		rows: list.getByRole("article"),
		pager: main.getByRole("navigation", { name: "การแบ่งหน้า" }),
		/** The empty state's card. */
		message: main.getByTestId("empty-panel"),
	};
}

/** Where a state without results sends a citizen to browse instead (`08` §12). */
const BROWSE = [
	["บริการประชาชน", "/services"],
	["หน่วยบริการสุขภาพที่เกี่ยวข้อง", "/health-services"],
	["เอกสารเผยแพร่", "/documents"],
	["ข่าวสาร", "/news"],
	["ข้อมูลสุขภาพ", "/health"],
] as const;

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
});

test.afterAll(() => removeSuiteFixtures(admin));

test("a Thai substring finds a title without word spaces, a title match ranks above a body-only match, and a result shows its kind, snippet, date and address", async ({
	page,
}) => {
	const word = thaiWord();
	const summary = `${SYNTHETIC_FIXTURE_MARK} สรุปข่าวรณรงค์ในชุมชน`;
	const titled = await createDraft("news", `ข่าวรณรงค์${word}ชุมชน`, "title-hit", {
		data: { summary },
	});
	const bodyOnly = await createDraft("news", "ข่าว", "body-hit", {
		data: { body: [portableTextBlock(`เจ้าหน้าที่ลงพื้นที่ตำบลสอง${word}ร่วมกับ อสม.`)] },
	});
	// The title match is the older, so only its tier puts it first.
	const titledAt = await publish("news", titled, "2026-01-05T03:00:00.000Z");
	await publish("news", bodyOnly);

	const across = `งค์${word}ชุม`;
	await search(page, { q: across });
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(HEADING);
	await expectBreadcrumb(page, [HOME_CRUMB], "ค้นหา");
	await expect(searchBox(page)).toHaveValue(across);
	expect(
		ownTitles(await listedTitles(page), [titled, bodyOnly]),
		"a substring across Thai words, typed without spaces",
	).toEqual([titled.title]);

	await search(page, { q: word });
	expect(ownTitles(await listedTitles(page), [titled, bodyOnly]), "the title match first").toEqual([
		titled.title,
		bodyOnly.title,
	]);
	await expect(page.getByRole("main")).toContainText("พบ 2 รายการ");

	const row = listedItem(page, titled.title);
	await expect(row.getByRole("link", { name: titled.title })).toHaveAttribute(
		"href",
		`/news/${titled.slug}`,
	);
	await expect(row).toContainText("ข่าว");
	await expect(row).toContainText(thaiDate(titledAt));
	await expect(row, "a title match shows the summary").toContainText(summary);

	const body = listedItem(page, bodyOnly.title);
	await expect(body, "a body match shows the text around it").toContainText(
		`ตำบลสอง${word}ร่วมกับ`,
	);
	await expect(body.locator("mark"), "the matched word is marked").toHaveText(word);
});

test("results are grouped with a count each, and the query, group and page stay in the address through reload, back and forward", async ({
	page,
}) => {
	const word = thaiWord();
	const named = `เรื่อง${word}`;
	const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
	const activity = await createDraft("activities", `กิจกรรม${named}`, "group-activity");
	const announcement = await createDraft("announcements", `ประกาศ${named}`, "group-announcement", {
		data: { closes_at: lastWeek },
	});
	const service = await createSyntheticService(admin, "group-service", { name: `บริการ${named}` });
	const healthService = await createSyntheticHealthService(admin, "group-health-service", {
		displayName: `รพ.สต.${named}`,
		data: { operational_status: "temporarily_closed" },
	});
	const content = await createDraft("health_content", `ความรู้${named}`, "group-content");
	const document = await createSyntheticDocument(admin, "group-document", {
		data: { summary: `เอกสาร${named}`, domain_status: "superseded" },
	});
	const report = await createDraft("health_reports", `รายงาน${named}`, "group-report", {
		references: { report_document: [document.id] },
	});
	const basicPage = await createDraft("pages", `หน้า${named}`, "group-page");
	const news: DraftFixture[] = [];
	for (let index = 0; index < 21; index += 1) {
		news.push(await createDraft("news", `ข่าว${named}`, `group-news-${index}`));
	}
	const kinds: Array<[collection: string, fixture: DraftFixture, kind: string, href: string]> = [
		["activities", activity, "กิจกรรม", `/activities/${activity.slug}`],
		["announcements", announcement, "ประกาศ", `/announcements/${announcement.slug}`],
		["services", service, "บริการประชาชน", `/services/${service.slug}`],
		[
			"health_services",
			healthService,
			"หน่วยบริการสุขภาพ",
			`/health-services/${healthService.slug}`,
		],
		["health_content", content, "ความรู้สุขภาพ", `/health/content/${content.slug}`],
		["documents", document, "เอกสารเผยแพร่", `/documents/${document.slug}`],
		["health_reports", report, "รายงานสุขภาพ", `/health/reports/${report.slug}`],
		["pages", basicPage, "หน้าข้อมูล", `/pages/${basicPage.slug}`],
	];
	for (const [collection, fixture] of kinds) await publish(collection, fixture);
	// The News are published last, so they are the newest and lead ทุกประเภท.
	for (const item of news) await publish("news", item);

	await search(page, { q: named });
	for (const [label, count] of [
		["ทุกประเภท", 29],
		["ข่าวสาร", 23],
		["บริการประชาชน", 1],
		["ข้อมูลสุขภาพ", 2],
		["หน่วยบริการ", 1],
		["เอกสาร", 1],
		["เกี่ยวกับเรา", 1],
		["ITA", 0],
	] as const) {
		await expect(groupLink(page, label, count), `${label} counts ${count}`).toBeVisible();
	}
	await expect(groupLink(page, "ทุกประเภท", 29)).toHaveAttribute("aria-current", "true");
	await expect(page.getByRole("main")).toContainText("พบ 29 รายการ");
	expect(await listedTitles(page), "a page shows a fixed number of results").toHaveLength(
		PAGE_SIZE,
	);

	await page.getByRole("link", { name: "หน้าถัดไป" }).click();
	await expect(page).toHaveURL(`/search?${new URLSearchParams({ q: named, page: "2" })}`);
	for (const [, fixture, kind, href] of kinds) {
		const row = listedItem(page, fixture.title);
		await expect(row.getByRole("link", { name: fixture.title }), kind).toHaveAttribute(
			"href",
			href,
		);
		await expect(row, kind).toContainText(kind);
	}
	await expect(listedItem(page, announcement.title)).toContainText("ปิดแล้ว");
	await expect(listedItem(page, healthService.title)).toContainText("ปิดให้บริการชั่วคราว");
	await expect(listedItem(page, document.title)).toContainText("ถูกแทนที่แล้ว");

	await page.goto(`/search?${new URLSearchParams({ q: named })}`);
	await groupLink(page, "ข่าวสาร", 23).click();
	const newsGroup = `/search?${new URLSearchParams({ q: named, group: "news" })}`;
	await expect(page).toHaveURL(newsGroup);
	await expect(groupLink(page, "ข่าวสาร", 23)).toHaveAttribute("aria-current", "true");
	await expect(page.getByRole("main")).toContainText("พบ 23 รายการในกลุ่มข่าวสาร");
	await page.getByRole("link", { name: "หน้าถัดไป" }).click();
	const newsPage2 = `/search?${new URLSearchParams({ q: named, group: "news", page: "2" })}`;
	await expect(page).toHaveURL(newsPage2);
	const secondPage = ownTitles(await listedTitles(page), [...news, activity, announcement]);
	expect(secondPage, "the rest of ข่าวสาร").toHaveLength(3);
	expect(secondPage, "only ข่าวสาร's kinds").toEqual(
		expect.arrayContaining([activity.title, announcement.title]),
	);

	await page.reload();
	await expect(searchBox(page)).toHaveValue(named);
	expect(ownTitles(await listedTitles(page), [...news, activity, announcement])).toEqual(
		secondPage,
	);
	await page.goBack();
	await expect(page).toHaveURL(newsGroup);
	expect(await listedTitles(page)).toHaveLength(PAGE_SIZE);
	await page.goBack();
	await expect(page).toHaveURL(`/search?${new URLSearchParams({ q: named })}`);
	await expect(groupLink(page, "ทุกประเภท", 29)).toHaveAttribute("aria-current", "true");
	await page.goForward();
	await page.goForward();
	await expect(page).toHaveURL(newsPage2);
	expect(ownTitles(await listedTitles(page), [...news, activity, announcement])).toEqual(
		secondPage,
	);

	await search(page, { q: named, group: "ita" });
	await expect(page.getByRole("main"), "a group without results").toContainText(
		"ไม่พบผลการค้นหาในกลุ่ม ITA",
	);
	await expect(page.getByRole("link", { name: "ดูผลการค้นหาทุกประเภท" })).toHaveAttribute(
		"href",
		`/search?${new URLSearchParams({ q: named })}`,
	);
});

test("a reserved Basic Page's result links to its /about address, the Basic Page's icon, info, in its tile", async ({
	page,
}) => {
	const own = await readEntry(admin, "pages", "organization");
	let title: string;
	if (own.ok) {
		const item = nativeItemOf(own)!;
		test.skip(item.status !== "published", "the runtime's own organization page is not published");
		title = String((item.data as { title?: unknown }).title);
	} else {
		expect(own.status, `reading pages/organization: ${nativeRefusalOf(own)}`).toBe(404);
		title = `${SYNTHETIC_FIXTURE_MARK} โครงสร้าง${thaiWord()}`;
		const created = await createSyntheticEntry(admin, "pages", {
			data: { title },
			slug: "organization",
		});
		expect(created.result.ok, `pages/organization: ${nativeRefusalOf(created.result)}`).toBe(true);
		await publishEntryAt(admin, "pages", created.entryId!);
	}
	await search(page, { q: title, group: "about" });
	const row = listedItem(page, title);
	expect(await directoryRowsOf(row, "info"), "the reserved page's row").toEqual([
		expect.objectContaining({ tile: "", page: "/about/organization", links: 1 }),
	]);
});

test("MOITs are found by their titles and by an Evidence label alone, under ITA with its count, ties in the ITA pages' order, each result reading MOIT n, the fiscal year and its title and leading to its page, and a draft MOIT never appears", async ({
	page,
}) => {
	const word = thaiWord();
	const pdf = await uploadSyntheticPdf(admin);
	/** A MOIT of fiscal year `year`, numbered `number`, whose title carries the word. */
	const titledMoit = (label: string, year: number, number: number) =>
		createSyntheticMoit(admin, label, { year, number, name: `ตัวชี้วัด${word}`, evidence: [] });
	const nextYear = await titledMoit("moit-next-year", NEXT_FISCAL_YEAR, 5);
	const second = await titledMoit("moit-2", FISCAL_YEAR, 2);
	const first = await titledMoit("moit-1", FISCAL_YEAR, 1);
	const third = await titledMoit("moit-3", FISCAL_YEAR, 3);
	const labelled = await createSyntheticMoit(admin, "moit-label-hit", {
		year: FISCAL_YEAR,
		number: 4,
		evidence: [
			requirementBlock("1", "คำสั่ง / ประกาศ ที่ระบุกรอบแนวทาง"),
			fileBlock("1.1 บันทึกข้อความเสนอ ผบห.", pdf),
			fileBlock(`1.2 ฟอร์มเผยแพร่${word}`, pdf),
		],
	});
	const draft = await createSyntheticMoit(admin, "moit-draft", {
		year: FISCAL_YEAR,
		number: 6,
		name: `ตัวชี้วัด${word}`,
		evidence: [fileBlock(`ฟอร์มเผยแพร่${word}`, pdf)],
	});
	// Published in an order that is neither the ITA pages' order nor its reverse, so only that
	// order lists the title matches as expected: the next year's first, then MOIT 2, 1 and 3.
	for (const moit of [nextYear, second, first, third, labelled]) await publish("moit", moit);
	const rows = [
		[nextYear, 5, NEXT_FISCAL_YEAR],
		[first, 1, FISCAL_YEAR],
		[second, 2, FISCAL_YEAR],
		[third, 3, FISCAL_YEAR],
		[labelled, 4, FISCAL_YEAR],
	] as const;
	const own = [...rows.map(([moit]) => moit), draft];
	const expected = rows.map(([moit]) => moit.title);

	await search(page, { q: word });
	expect(
		ownTitles(await listedTitles(page), own),
		"the title matches in the ITA pages' order, then the label match, and never the draft",
	).toEqual(expected);
	await expect(groupLink(page, "ทุกประเภท", 5)).toBeVisible();
	await expect(groupLink(page, "ITA", 5)).toBeVisible();
	for (const [moit, number, year] of rows) {
		const row = listedItem(page, moit.title);
		await expect(row, "MOIT n · ปีงบประมาณ YYYY · title").toHaveText(
			new RegExp(`^\\s*MOIT ${number}[\\s·]*ปีงบประมาณ ${year}\\s*${SYNTHETIC_FIXTURE_MARK}`),
		);
		await expect(row.getByRole("link", { name: moit.title })).toHaveAttribute(
			"href",
			`/ita/${moit.slug}`,
		);
	}
	const byLabel = listedItem(page, labelled.title);
	await expect(byLabel, "the label it was found by").toContainText(`1.2 ฟอร์มเผยแพร่${word}`);
	await expect(byLabel.locator("mark")).toHaveText(word);

	await groupLink(page, "ITA", 5).click();
	await expect(page).toHaveURL(`/search?${new URLSearchParams({ q: word, group: "ita" })}`);
	await expect(groupLink(page, "ITA", 5)).toHaveAttribute("aria-current", "true");
	await expect(page.getByRole("main")).toContainText("พบ 5 รายการในกลุ่ม ITA");
	expect(ownTitles(await listedTitles(page), own)).toEqual(expected);
});

test("MOIT n lists that MOIT of every published year first, the newest year first, then what else holds the words, with its summary unmarked; and Thai digits find what Arabic ones do, the query and each text shown as written", async ({
	page,
}) => {
	const word = thaiWord();
	const summary = `${SYNTHETIC_FIXTURE_MARK} แผนปี ๒๕๖๕ ฉบับที่ 5`;
	/** A MOIT of fiscal year `year`, numbered `number`, whose title carries the word. */
	const numbered = (label: string, year: number, number: number) =>
		createSyntheticMoit(
			admin,
			label,
			{ year, number, name: `ตัวชี้วัด${word}`, evidence: [] },
			{ data: { summary } },
		);
	const newer = await numbered("number-newer", NEXT_FISCAL_YEAR, 5);
	const older = await numbered("number-older", FISCAL_YEAR, 5);
	const fifteenth = await numbered("number-other", NEXT_FISCAL_YEAR, 15);
	const news = await createDraft("news", `ข่าว MOIT 5 ${word}`, "number-news");
	// Neither the ITA pages' order nor its reverse, and the News is the one dated result.
	for (const moit of [fifteenth, newer, older]) await publish("moit", moit);
	await publish("news", news);
	const own = [newer, older, fifteenth, news];

	/** What the page shows for `q`: the query, the suite's own results and the numbered snippet. */
	const shown = async (q: string) => {
		await search(page, { q });
		const snippet = listedItem(page, newer.title).getByText("แผนปี");
		return {
			query: await searchBox(page).inputValue(),
			titles: ownTitles(await listedTitles(page), own),
			snippet: (await snippet.count()) === 1 ? await snippet.innerHTML() : undefined,
		};
	};
	const byNumber = [newer.title, older.title, news.title, fifteenth.title];
	const byYear = [newer.title, fifteenth.title, older.title];
	const markedYear = summary.replace("๒๕๖๕", "<mark>๒๕๖๕</mark>");
	const queries = [
		`MOIT 5 ${word}`,
		`moit 5 ${word}`,
		`MOIT ๕ ${word}`,
		`2565 ${word}`,
		`๒๕๖๕ ${word}`,
	];
	const seen = [];
	for (const q of queries) seen.push(await shown(q));

	// The number alone, without the test's own word: on page 1 no MOIT 5 follows another MOIT.
	await search(page, { q: "MOIT 5", group: "ita" });
	const facts = await page
		.getByRole("main")
		.getByRole("article")
		.evaluateAll((rows) => rows.map((row) => (row.textContent ?? "").replace(/\s+/g, " ").trim()));
	const isFifth = facts.map((text) => /^MOIT 5\D/.test(text));
	const firstOther = isFifth.indexOf(false);
	expect({
		seen,
		fifthsFirst: firstOther >= 2 && !isFifth.includes(true, firstOther),
		ownAmongThem: ownTitles(await listedTitles(page), [newer, older]),
	}).toEqual({
		seen: [
			...queries.slice(0, 3).map((query) => ({ query, titles: byNumber, snippet: summary })),
			...queries.slice(3).map((query) => ({ query, titles: byYear, snippet: markedYear })),
		],
		fifthsFirst: true,
		ownAmongThem: [newer.title, older.title],
	});
});

test("drafts, trashed and unpublished entries never appear, even straight after an unpublish", async ({
	page,
}) => {
	const word = thaiWord();
	const fields = { data: { summary: `สรุป${word}` } };
	const published = await createDraft("news", "ข่าว", "published", fields);
	const service = await createSyntheticService(admin, "published-service", fields);
	const draft = await createDraft("news", "ข่าว", "draft", fields);
	const unpublished = await createDraft("news", "ข่าว", "unpublished", fields);
	const trashed = await createDraft("news", "ข่าว", "trashed", fields);
	for (const fixture of [published, unpublished, trashed]) await publish("news", fixture);
	await publish("services", service);
	expect((await unpublishEntry(admin, "news", unpublished.id)).ok, "unpublish").toBe(true);
	expect((await trashEntry(admin, "news", trashed.id)).ok, "trash").toBe(true);
	const all = [published, service, draft, unpublished, trashed];

	await search(page, { q: word });
	expect(ownTitles(await listedTitles(page), all)).toEqual(
		expect.arrayContaining([published.title, service.title]),
	);
	expect(ownTitles(await listedTitles(page), all), "published only").toHaveLength(2);

	expect((await unpublishEntry(admin, "news", published.id)).ok, "unpublish").toBe(true);
	await search(page, { q: word });
	expect(ownTitles(await listedTitles(page), all), "gone straight after an unpublish").toEqual([
		service.title,
	]);

	expect((await trashEntry(admin, "services", service.id)).ok, "trash").toBe(true);
	await search(page, { q: word });
	expect(await listedTitles(page)).toEqual([]);
	await expect(page.getByRole("main")).toContainText(`ไม่พบข้อมูลที่ตรงกับ “${word}”`);
});

test("a snippet shows the entry's text as plain text, so markup in it never renders", async ({
	page,
}) => {
	const word = thaiWord();
	const summary = `<b>ตัวหนา${word}</b> & <img src="/x" alt="ภาพแทรก">`;
	const news = await createDraft("news", "ข่าว", "markup", { data: { summary } });
	await publish("news", news);

	await search(page, { q: word });
	const row = listedItem(page, news.title);
	await expect(row).toContainText(summary);
	await expect(row.locator("mark")).toHaveText(word);
	await expect(row.locator("b, img")).toHaveCount(0);
});

test("the start page, a too-short or empty query and a query that finds nothing each say so in their own words, revealing nothing internal", async ({
	page,
}) => {
	const main = page.getByRole("main");
	const groups = page.getByRole("navigation", { name: "กลุ่มผลการค้นหา" });

	await search(page, {});
	await expect(searchBox(page)).toHaveValue("");
	await expect(groups).toHaveCount(0);
	await expect(main.getByRole("article")).toHaveCount(0);
	await expect(main).not.toContainText("คำค้นหาสั้นเกินไป");

	for (const [q, shown] of [
		[" ก ", "ก"],
		["", ""],
	] as const) {
		await search(page, { q });
		await expect(main, `"${q}" is too short`).toContainText("คำค้นหาสั้นเกินไป");
		await expect(main).toContainText("อย่างน้อย 2 ตัวอักษร");
		await expect(searchBox(page)).toHaveValue(shown);
		await expect(groups).toHaveCount(0);
		expect(await main.innerText()).not.toMatch(INTERNAL_DETAIL);
	}

	const nothing = `<img src=x onerror="document.title='x'">${thaiWord()}`;
	await search(page, { q: nothing });
	await expect(main).toContainText(`ไม่พบข้อมูลที่ตรงกับ “${nothing}”`);
	await expect(main).toContainText("ตรวจสอบตัวสะกด");
	await expect(main.locator("img")).toHaveCount(0);
	await expect(groups).toHaveCount(0);
	for (const [label, href] of [
		["บริการประชาชน", "/services"],
		["หน่วยบริการสุขภาพที่เกี่ยวข้อง", "/health-services"],
		["เอกสารเผยแพร่", "/documents"],
		["ข่าวสาร", "/news"],
		["ข้อมูลสุขภาพ", "/health"],
	] as const) {
		await expect(main.getByRole("link", { name: label, exact: true }), label).toHaveAttribute(
			"href",
			href,
		);
	}
	// The query is quoted back; the rest of the page must reveal nothing.
	expect((await main.innerText()).replace(nothing, "")).not.toMatch(INTERNAL_DETAIL);
	expect(await page.title()).not.toBe("x");
});

/** Fail unless the page keeps out of search engines and names /search its canonical address. */
async function expectSearchHead(page: Page): Promise<void> {
	await expect(page).toHaveTitle(/^ค้นหา\s/);
	await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", LEAD);
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		"href",
		/^https?:\/\/[^/]+\/search$/,
	);
}

test("for สุขภาพ on the demo dataset the first result starts no lower than 706 px from the page's top at 375 px, where it started before Feature 015 (spec #432 decision 4)", async ({
	page,
}) => {
	await page.setViewportSize(PHONE_VIEWPORT);
	await search(page, { q: "สุขภาพ" });
	const first = page.getByRole("main").getByRole("article").first();
	const top = await first.evaluate((element) => element.getBoundingClientRect().top + scrollY);
	expect(top, "the first result's top at 375 px").toBeLessThanOrEqual(706);
});

test.describe("on the light hero", () => {
	/** A word 21 News of the cases' own carry: a page of results and one more, so a pager shows. */
	let word: string;
	/** A query that finds nothing. */
	let nothing: string;

	test.beforeAll(async () => {
		word = thaiWord();
		nothing = `${word}${thaiWord()}`;
		for (let index = 0; index <= PAGE_SIZE; index += 1) {
			await publish("news", await createDraft("news", `ข่าว${word}`, `hero-${index}`));
		}
	});

	/** /search in each of its states, by what returns it, and whether it shows the groups. */
	const states = (): Array<{ state: string; params: Record<string, string>; groups: boolean }> => [
		{ state: "the start page", params: {}, groups: false },
		{ state: "a query too short", params: { q: "ก" }, groups: false },
		{ state: "an empty query", params: { q: "" }, groups: false },
		{ state: "nothing found", params: { q: nothing }, groups: false },
		{ state: "results", params: { q: word }, groups: true },
		{ state: "a group at 0", params: { q: word, group: "ita" }, groups: true },
		{ state: "a page past the last", params: { q: word, page: "9" }, groups: true },
	];

	test("in every state /search answers 200 with noindex and the canonical address /search, and opens on the centred hero: the breadcrumb, the H1, 52 px at most, and the site search holding the query one under another in the middle, the lead between them in the start state alone, with no label and no icon over the H1; from 1,024 px the news and the document at its top corners reach no word and no field, and none show below; its wave is the colour of the section under it", async ({
		page,
	}) => {
		test.setTimeout(120_000);
		const { hero, breadcrumb, title, lead, form, field, groups } = searchParts(page);
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		await page.setViewportSize(DESKTOP_VIEWPORT);
		await search(page, {});
		seen.lead = (await lead.count()) === 1 && {
			...(await textStyle(lead)),
			// Its lines are balanced (#715 comment 8276963099, item 3).
			...(await lead.evaluate((element) => {
				const { maxWidth, textWrapStyle } = getComputedStyle(element);
				const over = element.previousElementSibling?.getBoundingClientRect().bottom ?? 0;
				return {
					maxWidth,
					textWrapStyle,
					under: Math.round(element.getBoundingClientRect().top - over),
				};
			})),
		};
		expected.lead = {
			size: 16,
			weight: "400",
			colour: await tokenColor(page, "text-primary"),
			underline: false,
			maxWidth: "736px",
			textWrapStyle: "balance",
			under: 8,
		};
		const brandDark = await tokenColor(page, "brand-dark");
		const face = await title.evaluate((heading) => getComputedStyle(heading).fontFamily);
		seen.title = { ...(await textStyle(title)), mitr: /^"?Mitr/.test(face) };
		expected.title = { size: 52, weight: "500", colour: brandDark, underline: false, mitr: true };
		seen.drawings = await hero.locator('[data-testid^="drawing-"]').evaluateAll((drawings) =>
			drawings.map((drawing) => {
				const { width, height } = getComputedStyle(drawing);
				return [width, height];
			}),
		);
		expected.drawings = [
			["92px", "92px"],
			["92px", "92px"],
		];
		for (const { state, params, groups: grouped } of states()) {
			await page.setViewportSize(DESKTOP_VIEWPORT);
			await search(page, params);
			await expectSearchHead(page);
			const tint = await tokenColor(page, "bg-page");
			const start = state === "the start page";
			const shown = (await hero.count()) === 1;
			seen[state] = {
				title: await page.getByRole("heading", { level: 1 }).allInnerTexts(),
				over: shown && (await hero.innerText()).split(/\n+/).slice(0, 3),
				icons:
					(await hero.locator("svg.lucide").count()) -
					(await breadcrumb.locator("svg.lucide").count()),
				lead: await lead.count(),
				value: (await field.count()) === 1 ? await field.inputValue() : "missing",
				groups: await groups.count(),
				wave: shown && (await waveAndNext(hero)),
			};
			expected[state] = {
				title: [HEADING],
				over: ["หน้าแรก", "ค้นหา", HEADING],
				// The search icon in the field.
				icons: 1,
				lead: start ? 1 : 0,
				value: params.q ?? "",
				groups: grouped ? 1 : 0,
				wave: { wave: tint, whole: true, next: tint },
			};
			for (const width of HERO_WIDTHS) {
				await page.setViewportSize({ width, height: 900 });
				const where = `${state} at ${width} px`;
				const [pill, above] = [await shownBox(form), await shownBox(start ? lead : title)];
				const { card, ...form_ } = await heroFormOf(page, {
					hero,
					words: [breadcrumb, title, lead],
					title,
					card: hero.locator("section"),
				});
				seen[where] = {
					form: { card, ...form_ },
					size: shown && Math.round((await textStyle(title)).size * 10),
					search: pill &&
						above && {
							under: Math.round(pill.y - above.y - above.height),
							width: Math.round(pill.width),
							middle: Math.abs(pill.x + pill.width / 2 - width / 2) <= 1,
						},
					small: shown && (await smallTargets(hero)),
				};
				expected[where] = {
					form: heroFormAsSpecified(width, {
						words: start ? 3 : 2,
						card: false,
						drawings: DRAWINGS,
					}),
					size: Math.round(fluid(width, 30, 0.044, 52) * 10),
					search: { under: 26, width: Math.min(640, width - 2 * gutterAt(width)), middle: true },
					small: [],
				};
			}
		}
		expect(seen).toEqual(expected);
	});

	test("the site search is the Homepage's: a white pill with the soft shadow and a border-input edge, the 20 px search icon and the button ค้นหา in white on brand-dark, both field and button 44 px high, brand-primary under the pointer, the field at 16 px in text-primary with its placeholder in text-secondary, which ends in an ellipsis where it is wider than the field; under focus the whole pill takes the brand-primary ring for its field and the button its own; a press on the icon starts typing", async ({
		page,
	}) => {
		const { form, field, button } = searchParts(page);
		const look = async () => ({
			pill: await form.evaluate((pill) => {
				const style = getComputedStyle(pill);
				const { height } = pill.getBoundingClientRect();
				return {
					fill: style.backgroundColor,
					shadow: style.boxShadow,
					edge: `${style.borderTopWidth} ${style.borderTopColor}`,
					height,
					sides: [style.paddingLeft, style.paddingRight],
					round: parseFloat(style.borderTopLeftRadius) >= height / 2,
				};
			}),
			icon: await form
				.locator("svg.lucide-search")
				.evaluateAll((icons) =>
					icons.map((icon) => [icon.getBoundingClientRect().width, getComputedStyle(icon).color]),
				),
			field: await field.evaluate((input) => [
				input.getBoundingClientRect().height,
				getComputedStyle(input).fontSize,
				getComputedStyle(input).color,
				getComputedStyle(input, "::placeholder").color,
				// A placeholder wider than the field ends in an ellipsis (#715 comment 8276963099, item 2).
				getComputedStyle(input).textOverflow,
			]),
			button: await button.evaluate((element) => [
				element.getBoundingClientRect().height,
				getComputedStyle(element).backgroundColor,
				getComputedStyle(element).color,
				getComputedStyle(element).fontWeight,
			]),
		});
		await search(page, {});
		const [white, dark, brand, ink, quiet, edge] = await Promise.all(
			[
				"surface-base",
				"brand-dark",
				"brand-primary",
				"text-primary",
				"text-secondary",
				"border-input",
			].map((name) => tokenColor(page, name)),
		);
		const soft = await tokenShadow(page, "soft");
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const params of [{}, { q: word }] as Array<Record<string, string>>) {
			await search(page, params);
			for (const width of [320, 1440]) {
				await page.setViewportSize({ width, height: 900 });
				const where = `${params.q ? "with a query" : "empty"} at ${width} px`;
				seen[where] = await look();
				expected[where] = {
					pill: {
						fill: white,
						shadow: soft,
						edge: `1px ${edge}`,
						height: 58,
						sides: ["18px", "6px"],
						round: true,
					},
					icon: [[20, dark]],
					field: [44, "16px", ink, quiet, params.q ? "clip" : "ellipsis"],
					button: [44, dark, white, "600"],
				};
			}
		}
		await button.hover();
		const ring = { colour: brand, width: "3px", offset: "2px" };
		seen.pointed = await button.evaluate((element) => getComputedStyle(element).backgroundColor);
		seen.rings = await searchPillRings(page);
		await form.locator("svg").first().click();
		seen.pressed = await field.evaluate((input) => input === document.activeElement);
		expected.pointed = brand;
		expected.rings = {
			field: { field: "none", pill: ring },
			button: { button: ring, pill: "none" },
		};
		expected.pressed = true;
		expect(seen).toEqual(expected);
	});

	test("at a text size of 200% the site search's button stands under its field on a phone, so the query can be read, and beside it in a window", async ({
		playwright,
		baseURL,
	}) => {
		expect(await searchAtLargeText({ playwright, baseURL }, searchPath({ q: word }))).toEqual(
			SEARCH_AT_LARGE_TEXT,
		);
	});

	test("the site search is the page's one search landmark, named ค้นหาในเว็บไซต์ as its field is, for assistive technology alone, and its button shows ค้นหา; it holds the query, shows its placeholder when empty and keeps a query to 100 characters; it sends the query alone to /search, so a new search starts from ทุกประเภท and the first page, and shows no spinner after the submit", async ({
		page,
	}) => {
		const seen: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};
		const pill = searchPill(page);
		const searchbox = page.getByRole("main").getByRole("searchbox");

		// What a search from a group's second page sends: by Enter, then by the button.
		const other = `${word}ใหม่`;
		const fresh = searchPath({ q: other });
		for (const how of ["Enter", "the button"]) {
			await search(page, { q: word, group: "news", page: "2" });
			await searchbox.fill(other);
			if (how === "Enter") await searchbox.press("Enter");
			else await page.getByRole("main").getByRole("search").getByRole("button").click();
			await page.waitForURL(fresh, { timeout: 5_000 }).catch(() => undefined);
			seen[`sent by ${how}`] = shownAddress(page);
			expected[`sent by ${how}`] = fresh;
		}
		// The result answers 204 No Content, so the page stays in sight after the submit.
		await search(page, { q: word });
		const result = (url: URL) => url.pathname === "/search";
		await page.route(result, (route) => route.fulfill({ status: 204 }));
		await searchbox.fill(other);
		await searchbox.press("Enter");
		await page.waitForTimeout(500);
		seen.spinner = await page.getByTestId("submit-spinner").count();
		expected.spinner = 0;
		await page.unroute(result);

		await search(page, {});
		seen.placeholder = {
			text: await searchbox.getAttribute("placeholder"),
			shown: await searchbox.evaluate((element) => element.matches(":placeholder-shown")),
		};
		expected.placeholder = { text: PLACEHOLDER, shown: true };
		await searchbox.fill("ก".repeat(MAX_QUERY_LENGTH + 20));
		seen.longest = (await searchbox.inputValue()).length;
		expected.longest = MAX_QUERY_LENGTH;

		await search(page, { q: word, group: "news" });
		seen.landmarks = await page.getByRole("search").count();
		expected.landmarks = 1;
		seen.named = {
			form: await pill.form.count(),
			field: await pill.field.count(),
			button: await pill.button.count(),
		};
		expected.named = { form: 1, field: 1, button: 1 };
		seen.value = (await pill.field.count()) === 1 ? await pill.field.inputValue() : "missing";
		expected.value = word;
		// The button's word alone is in sight.
		seen.inSight = await page
			.getByRole("main")
			.getByRole("search")
			.evaluate((form) => {
				const walker = document.createTreeWalker(form, NodeFilter.SHOW_TEXT);
				const words: string[] = [];
				while (walker.nextNode()) {
					const range = document.createRange();
					range.selectNodeContents(walker.currentNode);
					const text = walker.currentNode.textContent!.trim();
					const holder = walker.currentNode.parentElement!;
					if (text && !holder.closest(".sr-only") && range.getBoundingClientRect().width > 1) {
						words.push(text);
					}
				}
				return words;
			});
		expected.inSight = ["ค้นหา"];
		seen.labelled = await page.getByRole("main").getByText("คำค้นหา", { exact: true }).count();
		expected.labelled = 0;
		expect(seen, "what the site search sends, holds and is named").toEqual(expected);
	});

	test("in the start state nothing follows the hero but 28 to 56 px of the page's colour and the footer: no group, no count, no row, no empty state and no pager", async ({
		page,
	}) => {
		const { groups, count, rows, message, pager } = searchParts(page);
		await search(page, {});
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const [name, part] of Object.entries({ groups, count, rows, message, pager })) {
			seen[name] = await part.count();
			expected[name] = 0;
		}
		for (const width of [320, 1024, 1440]) {
			// A short window, so the page is taller than it and the footer follows the content.
			await page.setViewportSize({ width, height: 300 });
			seen[width] = (await searchParts(page).hero.count()) && (await roomUnderHero(page));
			expected[width] = Math.round(fluid(width, 28, 0.04, 56));
		}
		expect(seen).toEqual(expected);
	});

	test("with results the eight groups are chips in the hero, 20 px under the field and 8 px apart, each with its count, the chosen one alone marked and in brand-dark, a group at 0 as any other, each at its ?group= address; they wrap in the middle of the column and never past it; the edge of one not chosen turns brand-primary under the pointer", async ({
		page,
	}) => {
		const { form, groups } = searchParts(page);
		const counts: Array<[string, string | undefined, number]> = [
			["ทุกประเภท", undefined, PAGE_SIZE + 1],
			["ข่าวสาร", "news", PAGE_SIZE + 1],
			["บริการประชาชน", "services", 0],
			["ข้อมูลสุขภาพ", "health", 0],
			["หน่วยบริการ", "health-services", 0],
			["เอกสาร", "documents", 0],
			["เกี่ยวกับเรา", "about", 0],
			["ITA", "ita", 0],
		];
		const chips = counts.map(
			([label, group, count]) =>
				[`${label} ${count} รายการ`, searchPath({ q: word, ...(group && { group }) })] as const,
		);
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const [group, chosen] of [
			[undefined, chips[0][0]],
			["news", chips[1][0]],
			["ita", chips[7][0]],
			["no-such-group", chips[0][0]],
		] as const) {
			// Each chip starts its group from the first page.
			await search(page, { q: word, page: "2", ...(group && { group }) });
			seen[`chosen: ${group}`] = await chipsOf(groups);
			expected[`chosen: ${group}`] = await chipsWith(page, chips, chosen);
		}
		await search(page, { q: word });
		const [white, quiet, brand] = [
			await tokenColor(page, "surface-base"),
			await tokenColor(page, "text-secondary-on-soft"),
			await tokenColor(page, "brand-primary"),
		];
		for (const width of [320, 375, 639, 640, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const pill = await shownBox(form);
			seen[width] =
				(await groups.count()) === 1 &&
				(await groups.evaluate(
					(row, under) => {
						const boxes = [...row.querySelectorAll("a")].map((link) =>
							link.getBoundingClientRect(),
						);
						const gaps = new Set<number>();
						const lines = new Map<number, { left: number; right: number }>();
						for (const [index, box] of boxes.entries()) {
							const line = lines.get(Math.round(box.top));
							if (line) gaps.add(Math.round(box.left - line.right));
							else if (index > 0) gaps.add(Math.round(box.top - boxes[index - 1].bottom));
							lines.set(Math.round(box.top), { left: line?.left ?? box.left, right: box.right });
						}
						const middle = document.documentElement.clientWidth / 2;
						return {
							under: Math.round(boxes[0].top - under),
							gaps: [...gaps],
							middle: [...lines.values()].every(
								({ left, right }) => Math.abs((left + right) / 2 - middle) <= 1,
							),
							inside: [...lines.values()].every(
								({ left, right }) => left >= 16 && right <= innerWidth - 16,
							),
						};
					},
					(pill?.y ?? 0) + (pill?.height ?? 0),
				));
			expected[width] = { under: 20, gaps: [8], middle: true, inside: true };
		}
		// The number in each chip, by its own words.
		const numberOf = (chip: Locator) =>
			chip.evaluate((link) => {
				const number = link.querySelector("span");
				if (!number) return "no number";
				const words = document.createRange();
				words.selectNodeContents(link.firstChild!);
				const { color, fontSize, fontWeight } = getComputedStyle(number);
				return {
					// A group at 0 is as clear as any other.
					opacity: getComputedStyle(link).opacity,
					look: [fontSize, fontWeight, color],
					// "รายการ" is for assistive technology and not in sight.
					unitShown: (number.querySelector("span")?.getBoundingClientRect().width ?? 0) > 1,
					apart: Math.round(
						number.getBoundingClientRect().left - words.getBoundingClientRect().right,
					),
				};
			});
		if ((await groups.getByRole("link").count()) === 8) {
			const [chosen, other] = [groups.getByRole("link").first(), groups.getByRole("link").last()];
			const edge = () => other.evaluate((chip) => getComputedStyle(chip).borderTopColor);
			seen.numbers = [await numberOf(chosen), await numberOf(other)];
			seen.atRest = await edge();
			await other.hover();
			seen.pointed = await edge();
		}
		expected.numbers = [
			{ opacity: "1", look: ["15px", "400", white], unitShown: false, apart: 8 },
			{ opacity: "1", look: ["15px", "400", quiet], unitShown: false, apart: 8 },
		];
		expected.atRest = await tokenColor(page, "border-default");
		expected.pointed = brand;
		expect(seen).toEqual(expected);
	});

	test("พบ n รายการ stands at 15 px 12 px over the rows and at their left, 28 to 56 px under the hero and as far over the section's end, in the page's column, and the pager 28 to 48 px under them, in the lists' look", async ({
		page,
	}) => {
		const { hero, count, list, pager } = searchParts(page);
		await search(page, { q: word });
		const seen: Record<string, unknown> = {
			words: await count.allInnerTexts(),
			type: (await count.count()) === 1 && (await textStyle(count)),
			next: await pager
				.getByRole("link", { name: "หน้าถัดไป" })
				.evaluate((link) => [
					getComputedStyle(link).backgroundColor,
					link.getBoundingClientRect().height,
				]),
		};
		const expected: typeof seen = {
			words: [`พบ ${PAGE_SIZE + 1} รายการ`],
			type: {
				size: 15,
				weight: "400",
				colour: await tokenColor(page, "text-primary"),
				underline: false,
			},
			next: [await tokenColor(page, "brand-dark"), 48],
		};
		for (const width of [320, 768, 1099, 1100, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const [top, line, rows, foot] = await Promise.all([hero, count, list, pager].map(shownBox));
			seen[width] = top &&
				line &&
				rows &&
				foot && {
					underHero: Math.round(line.y - top.y - top.height),
					overRows: Math.round(rows.y - line.y - line.height),
					atLeft: Math.round((await wordsBox(count)).x - rows.x),
					pagerUnder: Math.round(foot.y - rows.y - rows.height),
					underPager: await pager.evaluate((nav) => {
						const end = document.querySelector("main")!.getBoundingClientRect().bottom;
						return Math.round(end - nav.getBoundingClientRect().bottom);
					}),
					column: Math.round(rows.width),
				};
			expected[width] = {
				underHero: Math.round(fluid(width, 28, 0.04, 56)),
				overRows: 12,
				atLeft: 0,
				pagerUnder: Math.round(fluid(width, 28, 0.04, 48)),
				underPager: Math.round(fluid(width, 28, 0.04, 56)),
				column: Math.min(1200, width - 2 * gutterAt(width)),
			};
		}
		expect(seen).toEqual(expected);
	});

	test("a state without results shows the empty state's card with the folder, its message as a paragraph and no row and no pager: a query too short says so with its hint; one that finds nothing quotes it over its hint and five chips to browse instead; a group at 0 and a page past the last, in ทุกประเภท and in a group, keep the groups and the full count, and lead back", async ({
		page,
	}) => {
		const { main, groups, count, rows, pager, message } = searchParts(page);
		const tooShort = {
			lines: ["คำค้นหาสั้นเกินไป", "กรุณาพิมพ์คำค้นหาอย่างน้อย 2 ตัวอักษร"],
			links: [],
			count: [],
		};
		const pastLast = (query: Record<string, string>, suffix = "") => ({
			lines: ["ไม่พบผลการค้นหาในหน้านี้"],
			links: [["กลับไปหน้าแรกของผลการค้นหา", searchPath(query)]],
			count: [`พบ ${PAGE_SIZE + 1} รายการ${suffix}`],
		});
		const cases: Array<
			[
				state: string,
				params: Record<string, string>,
				shows: { lines: string[]; links: ReadonlyArray<readonly string[]>; count: string[] },
			]
		> = [
			["too short", { q: "ก" }, tooShort],
			["empty", { q: " " }, tooShort],
			[
				"nothing found",
				{ q: nothing },
				{
					lines: [
						`ไม่พบข้อมูลที่ตรงกับ “${nothing}”`,
						"ตรวจสอบตัวสะกด ลองใช้คำที่สั้นลงหรือคำอื่นที่มีความหมายใกล้เคียง หรือเลือกดูข้อมูลจากหมวดต่อไปนี้",
					],
					links: BROWSE,
					count: [],
				},
			],
			[
				"a group at 0",
				{ q: word, group: "ita" },
				{
					lines: ["ไม่พบผลการค้นหาในกลุ่ม ITA"],
					links: [["ดูผลการค้นหาทุกประเภท", searchPath({ q: word })]],
					count: ["พบ 0 รายการในกลุ่ม ITA"],
				},
			],
			["past the last page", { q: word, page: "9" }, pastLast({ q: word })],
			[
				"past a group's last page",
				{ q: word, group: "news", page: "9" },
				pastLast({ q: word, group: "news" }, "ในกลุ่มข่าวสาร"),
			],
		];
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const [state, params, shows] of cases) {
			await search(page, params);
			seen[state] = {
				lines: (await message.count()) === 1 && (await linesOf(message)),
				links: await message
					.getByRole("link")
					.evaluateAll((links) =>
						links.map((link) => [link.textContent.trim(), link.getAttribute("href")]),
					),
				count: await count.allInnerTexts(),
				groups: await groups.count(),
				rows: await rows.count(),
				pager: await pager.count(),
				headings: await main.getByRole("heading").count(),
				look: await emptyLook(message),
			};
			expected[state] = {
				...shows,
				groups: shows.count.length,
				rows: 0,
				pager: 0,
				headings: 1,
				look: await emptyLookAsSpecified(page, "folder"),
			};
		}
		// The card's corner, its drawing's size and its message's type.
		await search(page, { q: nothing });
		const words = message.getByText(/^ไม่พบข้อมูลที่ตรงกับ/);
		seen.card = (await words.count()) === 1 && [
			await message.evaluate((card) => getComputedStyle(card).borderTopLeftRadius),
			await message.getByTestId("drawing-folder").evaluate((drawing) => {
				const { width, height } = getComputedStyle(drawing);
				return [width, height];
			}),
			await textStyle(words),
		];
		const messageInk = await tokenColor(page, "text-primary");
		expected.card = [
			"24px",
			["88px", "88px"],
			{ size: 18, weight: "500", colour: messageInk, underline: false },
		];
		// The hint in the page's own type, and the places to browse as chips on surface-soft.
		await search(page, { q: nothing });
		const hint = message.getByText(/^ตรวจสอบตัวสะกด/);
		const ink = await tokenColor(page, "text-primary");
		seen.hint = (await hint.count()) === 1 && [
			await textStyle(hint),
			await hint.evaluate((element) => getComputedStyle(element).maxWidth),
		];
		expected.hint = [
			{
				size: 16,
				weight: "400",
				colour: await tokenColor(page, "text-secondary-on-soft"),
				underline: false,
			},
			"704px",
		];
		seen.browse = await chipsOf(message);
		const ground = await tokenColor(page, "surface-soft");
		expected.browse = BROWSE.map(([label, href]) => ({
			label,
			href,
			current: null,
			ground,
			words: ink,
			tall: true,
		}));
		const places = message.getByRole("link");
		// On a phone they wrap, each line of them in the middle.
		for (const { width } of [DESKTOP_VIEWPORT, PHONE_VIEWPORT]) {
			await page.setViewportSize({ width, height: 900 });
			seen[`places at ${width} px`] = await places.evaluateAll((links) => {
				const lines = new Map<number, DOMRect[]>();
				for (const box of links.map((link) => link.getBoundingClientRect())) {
					lines.set(box.top, [...(lines.get(box.top) ?? []), box]);
				}
				const rows = [...lines.values()];
				return {
					wraps: rows.length > 1,
					apart: rows
						.flatMap((row) => row.slice(1).map((box, index) => box.left - row[index].right))
						.every((gap) => Math.round(gap) === 8),
					middle: rows.every(
						(row) => Math.abs((row[0].left + row[row.length - 1].right) / 2 - innerWidth / 2) <= 1,
					),
				};
			});
			expected[`places at ${width} px`] = {
				wraps: width === PHONE_VIEWPORT.width,
				apart: true,
				middle: true,
			};
		}
		await places.first().hover();
		seen.pointed = await places.first().evaluate((link) => getComputedStyle(link).borderTopColor);
		expected.pointed = await tokenColor(page, "brand-primary");
		expect(seen).toEqual(expected);
	});

	test("the keyboard goes from the breadcrumb to the field, its button, each group, each row and the pager, each ring whole and through no text, and every target is 44 px high and wide at least; under forced colours the field, the button, the chips, the panel, a row's tile, the pager, the empty state's card and its chips keep an edge, the chosen chip's thicker than another's, and the hero draws no light", async ({
		page,
	}) => {
		test.setTimeout(120_000);
		await search(page, { q: word });
		const parts = searchParts(page);
		const { main, hero, breadcrumb, form, button, groups, list, rows, pager, message } = parts;
		const hrefs = (part: Locator) =>
			part.getByRole("link").evaluateAll((links) => links.map((link) => link.getAttribute("href")));
		const [chips, results] = [await hrefs(groups), await hrefs(rows)];
		const keyboard = await itemPageKeyboard(page, {
			main,
			breadcrumb,
			parts: [breadcrumb, groups, rows.first(), rows.last(), pager],
			stops: 2 + 8 + PAGE_SIZE + 1,
		});
		await search(page, { q: nothing });
		const small = [];
		for (const width of [320, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			small.push(await smallTargets(main));
		}
		const blocks = await edgesUnderForcedColours(page, [
			form,
			button,
			message,
			message.getByRole("link").first(),
		]);
		await search(page, { q: word });
		blocks.push(
			...(await edgesUnderForcedColours(page, [
				list,
				rows.first().locator(':scope > [aria-hidden="true"]'),
				pager.getByRole("link", { name: "หน้าถัดไป" }),
			])),
		);
		await page.emulateMedia({ forcedColors: "active" });
		const chipEdges = await groups
			.getByRole("link")
			.evaluateAll((links) => links.map((link) => getComputedStyle(link).borderTopWidth));
		const lights = await lightsOf(hero);
		await page.emulateMedia({ forcedColors: "none" });
		expect({
			...keyboard,
			small: [...keyboard.small, ...small],
			blocks,
			chipEdges,
			lights,
		}).toEqual({
			order: [null, null, ...chips, ...results, searchPath({ q: word, page: "2" })],
			small: [[], [], [], [], [], []],
			crossed: [],
			blocks: Array.from({ length: 7 }, () => true),
			chipEdges: ["3px", ...Array.from({ length: 7 }, () => "1px")],
			lights: [],
		});
	});

	test("/search moves only when motion is allowed, and then only its drawings, one round: the H1, the field, the groups, the count, the rows, the pager and an empty state show at once; with reduced motion preferred, and on paper, nothing moves", async ({
		page,
	}) => {
		const { hero, title, lead, form, groups, count, list, rows, pager, message } =
			searchParts(page);
		const found = await rowsMotion(page, {
			paths: { first: searchPath({ q: word }), empty: searchPath({ q: nothing }) },
			hero,
			parts: [title, form, groups, count, list, rows.last(), pager],
			emptyParts: [title, form, message],
			drawings: DRAWINGS,
		});
		await page.emulateMedia({ reducedMotion: "reduce" });
		const start = await rowsMotion(page, {
			paths: { first: "/search", empty: searchPath({ q: word, page: "9" }) },
			hero,
			parts: [title, lead, form],
			emptyParts: [groups, count, message],
			drawings: DRAWINGS,
		});
		expect({ found: found.seen, start: start.seen }).toEqual({
			found: found.expected,
			start: start.expected,
		});
	});

	test.describe("without JavaScript", () => {
		test.use({ javaScriptEnabled: false });

		test("/search shows its H1, the lead in the start state and the site search whole, and with results the groups, the count, the rows and the pager, at 375 and 1440 px; a group's chip, a row and the site search each open their address", async ({
			page,
		}) => {
			const { breadcrumb, title, lead, form, groups, count, list, rows, pager } = searchParts(page);
			await search(page, {});
			const start = await readWholeAtTwoWidths(page, [
				["the breadcrumb", breadcrumb],
				["the H1", title],
				["the lead", lead],
				["the site search", form],
			]);
			await search(page, { q: word });
			const found = await readWholeAtTwoWidths(page, [
				["the site search", form],
				["the groups", groups],
				["the count", count],
				["the results", list],
				["the pager", pager],
			]);
			const opened: string[] = [];
			const opens = async (path: string) => {
				await page.waitForURL(path, { timeout: 5_000 }).catch(() => undefined);
				opened.push(shownAddress(page));
			};
			const group = searchPath({ q: word, group: "news" });
			await groupLink(page, "ข่าวสาร", PAGE_SIZE + 1).click();
			await opens(group);
			const row = rows.first().getByRole("link");
			const item = (await row.count()) ? (await row.getAttribute("href"))! : "no row";
			if (item !== "no row") await row.click();
			await opens(item);
			const other = `${word}ใหม่`;
			await search(page, { q: word, group: "news" });
			const searchbox = page.getByRole("main").getByRole("searchbox");
			await searchbox.fill(other);
			await searchbox.press("Enter");
			await opens(searchPath({ q: other }));
			expect({ start: start.seen, found: found.seen, opened }).toEqual({
				start: start.expected,
				found: found.expected,
				opened: [group, item, searchPath({ q: other })],
			});
		});
	});
});

test.describe("a result's row", () => {
	/** The word each row of these cases carries, so a search for it finds them alone. */
	let word: string;
	/** Each kind's result as its row shows it, also without a snippet, and in each of its states. */
	let rows: Array<{
		kind: string;
		title: string;
		href: string;
		icon: string;
		/** The line over the title. */
		facts: string;
		/** The lines under the title: the snippet, then the status. */
		under: string[];
	}>;

	test.beforeAll(async () => {
		word = thaiWord();
		const day = 24 * 60 * 60 * 1000;
		const from = (days: number) => new Date(Date.now() + days * day).toISOString();
		const summary = (what: string) => `สรุป${what}ที่มีคำ${word}ในสรุป`;
		/** Publish `fixture` at `at`, and its publication date as a row shows it. */
		const dated = async (collection: string, fixture: DraftFixture, at: string) =>
			thaiDate(await publish(collection, fixture, at));
		rows = [];

		const news = await createDraft("news", `ข่าว${word}`, "row-news", {
			data: { summary: summary("ข่าว") },
		});
		const bare = await createDraft("news", `ข่าว${word}`, "row-bare");
		for (const [kind, item, at, under] of [
			["News", news, "2026-01-05T03:00:00.000Z", [summary("ข่าว")]],
			["News without a snippet", bare, "2026-01-04T03:00:00.000Z", []],
		] as const) {
			rows.push({
				kind,
				title: item.title,
				href: `/news/${item.slug}`,
				icon: "message-square",
				facts: `ข่าว · ${await dated("news", item, at)}`,
				under: [...under],
			});
		}

		// Each of these shows the day it was held or announced, not the day it was published.
		const heldAt = "2026-01-16T03:00:00.000Z";
		const announcedAt = "2026-01-12T03:00:00.000Z";
		const activity = await createDraft("activities", `กิจกรรม${word}`, "row-activity", {
			data: { summary: summary("กิจกรรม"), activity_at: heldAt },
		});
		await publish("activities", activity, "2026-01-06T03:00:00.000Z");
		rows.push({
			kind: "Activity",
			title: activity.title,
			href: `/activities/${activity.slug}`,
			icon: "heart",
			facts: `กิจกรรม · ${thaiDate(heldAt)}`,
			under: [summary("กิจกรรม")],
		});

		const details = `รายละเอียดประกาศที่มีคำ${word}`;
		for (const [state, at, data, under] of [
			[
				"closed",
				"2026-01-07T03:00:00.000Z",
				{ closes_at: from(-7), details: [portableTextBlock(details)] },
				[details, "ปิดแล้ว"],
			],
			["open", "2026-01-03T03:00:00.000Z", { closes_at: from(7) }, ["เปิดอยู่"]],
			[
				"upcoming",
				"2026-01-02T03:00:00.000Z",
				{ opens_at: from(7), closes_at: from(14) },
				["ยังไม่เปิด"],
			],
			["stateless", "2026-01-01T03:00:00.000Z", { announcement_at: announcedAt }, []],
		] as const) {
			const item = await createDraft("announcements", `ประกาศ${word}`, `row-${state}`, { data });
			const published = await dated("announcements", item, at);
			rows.push({
				kind: `Announcement, ${state}`,
				title: item.title,
				href: `/announcements/${item.slug}`,
				icon: "file-text",
				facts: `ประกาศ · ${"announcement_at" in data ? thaiDate(data.announcement_at) : published}`,
				under: [...under],
			});
		}

		const service = await createSyntheticService(admin, "row-service", {
			name: `บริการ${word}`,
			data: { summary: summary("บริการ") },
		});
		await publish("services", service);
		rows.push({
			kind: "Service",
			title: service.title,
			href: `/services/${service.slug}`,
			icon: "users",
			facts: "บริการประชาชน",
			under: [summary("บริการ")],
		});

		const address = `ที่อยู่ที่มีคำ${word}`;
		for (const [state, label] of [
			["active", undefined],
			["temporarily_closed", "ปิดให้บริการชั่วคราว"],
			["inactive", "ไม่เปิดให้บริการแล้ว"],
		] as const) {
			const item = await createSyntheticHealthService(admin, `row-${state}`, {
				displayName: `รพ.สต.${word} ${state}`,
				data: { operational_status: state, address },
			});
			await publish("health_services", item);
			rows.push({
				kind: `Health Service, ${state}`,
				title: item.title,
				href: `/health-services/${item.slug}`,
				icon: "hospital",
				facts: "หน่วยบริการสุขภาพ",
				under: [address, ...(label ? [label] : [])],
			});
		}

		const content = await createDraft("health_content", `ความรู้${word}`, "row-content", {
			data: { summary: summary("ความรู้") },
		});
		rows.push({
			kind: "Health Content",
			title: content.title,
			href: `/health/content/${content.slug}`,
			icon: "heart-pulse",
			facts: `ความรู้สุขภาพ · ${await dated("health_content", content, "2026-01-08T03:00:00.000Z")}`,
			under: [summary("ความรู้")],
		});

		const documentAt = "2026-02-10T10:00:00+07:00";
		let reported: DraftFixture | undefined;
		for (const [state, label, at] of [
			["current", undefined, documentAt],
			["superseded", "ถูกแทนที่แล้ว", documentAt],
			["expired", "หมดอายุแล้ว", null],
		] as const) {
			const item = await createSyntheticDocument(admin, `row-${state}`, {
				data: { summary: summary("เอกสาร"), domain_status: state, document_at: at },
			});
			await publish("documents", item);
			reported ??= item;
			rows.push({
				kind: `Document, ${state}`,
				title: item.title,
				href: `/documents/${item.slug}`,
				icon: "folder-open",
				facts: at ? `เอกสารเผยแพร่ · ${thaiDate(at)}` : "เอกสารเผยแพร่",
				under: [summary("เอกสาร"), ...(label ? [label] : [])],
			});
		}

		// A Health Report shows its report date alone (#715 comment 8276153583, item 3).
		const reportAt = "2026-02-09T10:00:00+07:00";
		for (const [state, at] of [
			["dated", reportAt],
			["undated", null],
		] as const) {
			const item = await createDraft("health_reports", `รายงาน${word}`, `row-report-${state}`, {
				data: { summary: summary("รายงาน"), report_at: at },
				references: { report_document: [reported!.id] },
			});
			await publish("health_reports", item, "2026-01-09T03:00:00.000Z");
			rows.push({
				kind: `Health Report, ${state}`,
				title: item.title,
				href: `/health/reports/${item.slug}`,
				icon: "file-chart-column",
				facts: at ? `รายงานสุขภาพ · ${thaiDate(at)}` : "รายงานสุขภาพ",
				under: [summary("รายงาน")],
			});
		}

		const basicPage = await createDraft("pages", `หน้า${word}`, "row-page", {
			data: { summary: summary("หน้า") },
		});
		await publish("pages", basicPage);
		rows.push({
			kind: "Basic Page",
			title: basicPage.title,
			href: `/pages/${basicPage.slug}`,
			icon: "info",
			facts: "หน้าข้อมูล",
			under: [summary("หน้า")],
		});

		const moit = await createSyntheticMoit(
			admin,
			"row-moit",
			{ year: FISCAL_YEAR, number: 8, name: `ตัวชี้วัด${word}`, evidence: [] },
			{ data: { summary: summary("ตัวชี้วัด") } },
		);
		await publish("moit", moit);
		rows.push({
			kind: "MOIT",
			title: moit.title,
			href: `/ita/${moit.slug}`,
			icon: "shield-check",
			facts: `MOIT 8 · ปีงบประมาณ ${FISCAL_YEAR}`,
			under: [summary("ตัวชี้วัด")],
		});
	});

	/** The fixture of `kind`, and its row on the page. */
	const fixtureOf = (kind: string) => rows.find((row) => row.kind === kind)!;
	const rowOf = (page: Page, kind: string) => listedItem(page, fixtureOf(kind).title);

	test("each kind's result is a directory row: its kind's list icon in the tile, hidden from assistive technology, info for a Basic Page; the kind, or a MOIT's number and fiscal year, and the date on one line, none for a kind listed undated and for a Health Report or a Document without its own; the title as an H2, which alone names the row's one link to the result; the snippet with its words marked; and the status its kind's list states, each only when the result has one", async ({
		page,
	}) => {
		await search(page, { q: word });
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const { kind, title, href, icon, facts, under } of rows) {
			const row = rowOf(page, kind);
			seen[kind] = {
				row: await directoryRowsOf(row, icon),
				namedByTitle: await row.getByRole("link", { name: title, exact: true }).count(),
				marks: await row.locator("mark").allTextContents(),
			};
			expected[kind] = {
				row: [
					{
						tile: "",
						level: "h2",
						lines: [facts, title, ...under],
						page: href,
						map: null,
						links: 1,
					},
				],
				namedByTitle: 1,
				marks: under.some((text) => text.includes(word)) ? [word] : [],
			};
		}
		expect(seen, "each kind's row").toEqual(expected);
	});

	test("a status looks as in its kind's list: เปิดอยู่ in white on brand-dark, ยังไม่เปิด and a Health Service out of service in brand-dark on accent-warm, ปิดแล้ว outlined, and a Document's in brand-dark on accent-warm", async ({
		page,
	}) => {
		await search(page, { q: word });
		const [white, dark, warm, quiet] = await Promise.all(
			["surface-base", "brand-dark", "accent-warm", "text-secondary-on-soft"].map((name) =>
				tokenColor(page, name),
			),
		);
		const none = "rgba(0, 0, 0, 0)";
		const looks = {
			"Announcement, open": [dark, white, "14px"],
			"Announcement, upcoming": [warm, dark, "14px"],
			"Announcement, closed": [none, quiet, "14px"],
			"Health Service, temporarily_closed": [warm, dark, "14px"],
			"Health Service, inactive": [warm, dark, "14px"],
			"Document, superseded": [warm, dark, "14px"],
			"Document, expired": [warm, dark, "14px"],
		};
		const seen: Record<string, unknown> = {};
		for (const kind of Object.keys(looks)) {
			const words = fixtureOf(kind).under.at(-1)!;
			seen[kind] = await rowOf(page, kind)
				.getByText(words, { exact: true })
				.last()
				.evaluate((status) => {
					const { backgroundColor, color, fontSize } = getComputedStyle(status);
					return [backgroundColor, color, fontSize];
				});
		}
		expect(seen).toEqual(looks);
	});

	test("the rows stand in one white panel, radius 24 with the soft shadow and a line between two, and a row lies the same whatever it lacks: a 52 px tile on surface-soft with its 24 px icon in brand-dark; the facts at 14 px over the title at 18 px, whole; the snippet at 15 px 4 px under it, its marks semibold in text-primary without a fill, also under forced colours; the status 6 px under the line above it; at 320 px and a text size of 200% the tile stands over the words", async ({
		page,
		playwright,
		baseURL,
	}) => {
		test.setTimeout(90_000);
		const path = searchPath({ q: word });
		await page.goto(path);
		const { list, rows: items } = searchParts(page);
		const rowAt = await directoryRowAsSpecified(page);
		const seen: Record<string, unknown> = {
			panel: (await list.count()) === 1 && (await panelOf(list)),
		};
		const expected: typeof seen = { panel: await panelAsSpecified(page, await items.count()) };
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			for (const [kind, under] of [
				["Health Service, temporarily_closed", ["snippet", "label"]],
				["News", ["snippet"]],
				["News without a snippet", []],
				["Announcement, upcoming", ["label"]],
			] as const) {
				const row = rowOf(page, kind);
				const where = `${kind} at ${width} px`;
				seen[where] = [
					await directoryRowLies(row, fixtureOf(kind).icon),
					await holdsNoLines(row.getByRole("heading")),
					await factsBroken(row),
				];
				expected[where] = [rowAt(width, { under: [...under] }), true, []];
			}
		}
		const mark = rowOf(page, "News").locator("mark");
		const markLook = () =>
			mark.evaluate((element) => {
				const { fontWeight, backgroundColor, color } = getComputedStyle(element);
				return { fontWeight, backgroundColor, told: color !== backgroundColor };
			});
		seen.mark = { ...(await textStyle(mark)), ...(await markLook()) };
		expected.mark = {
			size: 15,
			weight: "600",
			colour: await tokenColor(page, "text-primary"),
			underline: false,
			fontWeight: "600",
			backgroundColor: "rgba(0, 0, 0, 0)",
			told: true,
		};
		await page.emulateMedia({ forcedColors: "active" });
		const { fontWeight, told } = await markLook();
		seen.markForced = { fontWeight, told };
		expected.markForced = { fontWeight: "600", told: true };
		await page.emulateMedia({ forcedColors: "none" });
		await withLargeText({ playwright, baseURL }, async (large) => {
			await large.goto(path);
			for (const width of [320, 1440]) {
				await large.setViewportSize({ width, height: 900 });
				seen[`the tile at ${width} px and 200%`] = await tileAtLargeText(rowOf(large, "News"));
				expected[`the tile at ${width} px and 200%`] = tileAtLargeTextAsSpecified(width);
			}
		});
		expect(seen).toEqual(expected);
	});

	test("a row answers the pointer and the keyboard's focus as a whole, bg-page with its title underlined, stays in its place, and opens its result from its tile, each of its lines and its lower corner, and by Enter", async ({
		page,
	}) => {
		test.setTimeout(90_000);
		const path = searchPath({ q: word });
		const kind = "Health Service, temporarily_closed";
		const row = rowOf(page, kind);
		const { seen, expected } = await dateTileRowAnswers(page, () => page.goto(path), [
			{ name: "a result", row },
		]);
		seen.opens = await wholeRowOpens(page, { path, row });
		expected.opens = { covers: true, opened: [fixtureOf(kind).href] };
		expect(seen).toEqual(expected);
	});
});

test("in each state every text of /search is whole from 320 to 1,440 px with a title and a snippet of the longest length, a title without a space and a query of 100 characters without one, as it is, with SC 1.4.12's spacing and at a text size of 200%; a date stays on one line, the page never scrolls sideways, no title is held to a number of lines and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(480_000);
	const word = thaiWord();
	const publishNews = async (title: string, label: string) =>
		publish(
			"news",
			await createDraft("news", title, label, {
				data: { summary: `${word} ${LONGEST_TITLE} https://example.com/${"a".repeat(120)}` },
			}),
		);
	await publishNews(`${word} ${LONGEST_TITLE}`.slice(0, 140), "whole-long");
	await publishNews(`${word}${"ก".repeat(100)}`, "whole-unbroken");
	const longest = `${word}${"ก".repeat(MAX_QUERY_LENGTH)}`.slice(0, MAX_QUERY_LENGTH);
	await expectTextsWhole({ page, playwright, baseURL }, [
		"/search",
		searchPath({ q: word }),
		searchPath({ q: word, group: "ita" }),
		searchPath({ q: word, page: "9" }),
		searchPath({ q: longest }),
		searchPath({ q: "ก" }),
	]);
});

test("a result's title keeps ร้องเรียน, a word of the Thai title rule, whole on one line and inside the title at any width from 320 to 1,440 px", async ({
	page,
}) => {
	const word = thaiWord();
	const times = 3;
	await publish("news", await createDraft("news", `${word} ${"ร้องเรียน".repeat(times)}`, "kept"));
	await search(page, { q: word });
	const title = searchParts(page).rows.getByRole("heading");
	expect((await occurrencesOf(title, "ร้องเรียน")).found, "ร้องเรียน in the title").toBe(times);
	const broken: number[] = [];
	for (let width = 320; width <= 1440; width += 8) {
		await page.setViewportSize({ width, height: 900 });
		const { split, outside } = await occurrencesOf(title, "ร้องเรียน");
		if (split > 0 || outside > 0) broken.push(width);
	}
	expect(broken, "the widths where the word is broken or outside").toEqual([]);
});

test.describe("accessibility and reflow", () => {
	let word: string;

	test.beforeAll(async () => {
		word = thaiWord();
		const news = await createDraft("news", `ข่าว${word}`, "a11y", {
			data: {
				summary: `${SYNTHETIC_FIXTURE_MARK} สรุปข่าว${word}สำหรับตรวจการเข้าถึง`,
				body: [portableTextBlock(`${SYNTHETIC_FIXTURE_MARK} เนื้อหาข่าว`)],
			},
		});
		await publish("news", news);
		const service = await createSyntheticService(admin, "a11y-service", { name: `บริการ${word}` });
		await publish("services", service);
		const moit = await createSyntheticMoit(
			admin,
			"a11y-moit",
			{
				year: FISCAL_YEAR,
				number: 4,
				name: `ตัวชี้วัด${word}`,
				evidence: [linkBlock("1.1 ข้อมูลการติดต่อหน่วยงาน", "/contact", { current: true })],
			},
			{ data: { summary: `${SYNTHETIC_FIXTURE_MARK} สรุปตัวชี้วัดสำหรับตรวจการเข้าถึง` } },
		);
		await publish("moit", moit);
	});

	/**
	 * /search in each of its states: the start page, too short, nothing found (with a query of the
	 * longest length too, which the empty state quotes and the field holds), results, a group
	 * at 0 and a page past the last.
	 */
	const states = (): Array<{ state: string; params: Record<string, string> }> => [
		{ state: "the start page", params: {} },
		{ state: "too short", params: { q: "ก" } },
		{ state: "an empty query", params: { q: "" } },
		{ state: "nothing found", params: { q: `${word}${thaiWord()}` } },
		{
			state: "nothing found for a query of 100 characters",
			params: { q: `${word}${"ก".repeat(MAX_QUERY_LENGTH)}`.slice(0, MAX_QUERY_LENGTH) },
		},
		{ state: "results", params: { q: word } },
		{ state: "a group's results", params: { q: word, group: "services" } },
		{ state: "ITA's results", params: { q: word, group: "ita" } },
		{ state: "a group at 0", params: { q: word, group: "documents" } },
		{ state: "a page past the last", params: { q: word, page: "9" } },
	];

	for (const [width, viewport] of Object.entries(VIEWPORTS)) {
		test(`axe reports no WCAG 2.2 AA violation and focus stays visible on /search in each state at the ${width} width`, async ({
			page,
		}) => {
			test.setTimeout(ACCESSIBILITY_WALK_TIMEOUT_MS);
			await page.setViewportSize(viewport);
			for (const { state, params } of states()) {
				await search(page, params);
				await expectNoAxeViolations(page, `/search, ${state}, at ${width}`);
				await expectVisibleFocusOnEveryStop(page, `/search, ${state}, at ${width}`);
			}
		});
	}

	test("/search does not scroll sideways at 375 or 320 px in any state", async ({ page }) => {
		for (const viewport of [PHONE_VIEWPORT, MOBILE_VIEWPORT]) {
			await page.setViewportSize(viewport);
			for (const { state, params } of states()) {
				await search(page, params);
				await expectNoHorizontalScroll(page, `/search, ${state}, at ${viewport.width} px`);
			}
		}
	});
});
