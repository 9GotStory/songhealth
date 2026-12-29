// Two-row phone pagination (Feature 007 #196; spec #190 "Pagination", Seam A; Product Owner,
// #190 comment 6707205912, Pagination B). The suite's own News make real first, middle, last and
// single-page results, and each case follows the pager's real links. The News lists have the pager
// of the illustration redesign (Feature 021 #698; spec #692 "News and Health News"), whose number
// keeps its own row below 640 px, and Health Content too (#700; public-health.spec.ts), and the
// Announcements, whose pager keeps the type that narrows them (#702); the
// Documents and search keep the older look until their own tickets, and are read for it here.

import type { Locator, Page } from "@playwright/test";

import {
	createOwnedTerm,
	createSyntheticDocument,
	createSyntheticDraft,
	devAdminActor,
	publishEntryAt,
	removeSuiteFixtures,
	uploadSyntheticPdf,
	type CmsActor,
	type DraftFixture,
	type SyntheticTerm,
} from "./cms.helpers";
import {
	boxOf,
	expect,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	expectVisibleFocusOnEveryStop,
	listedTitles,
	ownTitles,
	searchPath,
	test,
	thaiWord,
	tokenColor,
} from "./public.helpers";

/** The News list's page size (src/lib/news.ts). */
const PAGE_SIZE = 12;
/** The Documents list's page size (src/lib/documents.ts). */
const DOCUMENTS_PAGE_SIZE = 20;
/** The Announcements list's page size (src/lib/announcements.ts). */
const ANNOUNCEMENTS_PAGE_SIZE = 20;
/** The search results' page size (src/lib/search-matcher.ts). */
const SEARCH_PAGE_SIZE = 20;
const PREVIOUS = "หน้าก่อนหน้า";
const NEXT = "หน้าถัดไป";

let admin: CmsActor;
let threePages: SyntheticTerm;
let fullPage: SyntheticTerm;
let onePastFull: SyntheticTerm;
const word = thaiWord();
const oneResultWord = thaiWord();
const news: DraftFixture[] = [];
const ownedTerms: SyntheticTerm[] = [];

const pager = (page: Page) => page.getByRole("navigation", { name: "การแบ่งหน้า" });
const listPath = (term: SyntheticTerm, number = 1) =>
	`/news/health?topic=${term.slug}${number > 1 ? `&page=${number}` : ""}`;

const documentsPath = (number = 1) =>
	`/documents?topic=${threePages.slug}${number > 1 ? `&page=${number}` : ""}`;

/** What the pager of one page of a list says and links to. */
interface PagerState {
	number: number;
	previous?: string;
	next?: string;
}

/** The pager names only its page number and the links that page has: no disabled link, no total. */
async function expectPager(page: Page, { number, previous, next }: PagerState): Promise<void> {
	const nav = pager(page);
	await expect(nav.getByRole("link")).toHaveText([
		...(previous === undefined ? [] : [PREVIOUS]),
		...(next === undefined ? [] : [NEXT]),
	]);
	if (previous !== undefined) {
		await expect(nav.getByRole("link", { name: PREVIOUS })).toHaveAttribute("href", previous);
	}
	if (next !== undefined) {
		await expect(nav.getByRole("link", { name: NEXT })).toHaveAttribute("href", next);
	}
	expect(await nav.evaluate((element) => element.textContent.replace(/\s+/g, ""))).toBe(
		`${previous === undefined ? "" : PREVIOUS}หน้า${number}${next === undefined ? "" : NEXT}`,
	);
}

/** Where `part`'s own text is drawn and how many lines it takes, whatever box holds it. */
function textOf(part: Locator) {
	return part.evaluate((element) => {
		const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
		const rects: DOMRect[] = [];
		for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
			const range = document.createRange();
			range.selectNodeContents(node);
			rects.push(...[...range.getClientRects()].filter((rect) => rect.width > 0));
		}
		return {
			left: Math.min(...rects.map((rect) => rect.left)),
			right: Math.max(...rects.map((rect) => rect.right)),
			top: Math.min(...rects.map((rect) => rect.top)),
			bottom: Math.max(...rects.map((rect) => rect.bottom)),
			lines: new Set(rects.map((rect) => Math.round(rect.top))).size,
		};
	});
}

/** The pager as the page lays it out now. */
async function measurePager(page: Page) {
	await page.evaluate(() => document.fonts.ready);
	const nav = pager(page);
	const link = async (name: string) => {
		const anchor = nav.getByRole("link", { name });
		if ((await anchor.count()) === 0) return undefined;
		const look = await anchor.evaluate((element) => {
			const { backgroundColor, color, borderTopLeftRadius, fontWeight } = getComputedStyle(element);
			return { ground: backgroundColor, words: color, radius: borderTopLeftRadius, fontWeight };
		});
		return { box: await boxOf(anchor, name), label: await textOf(anchor), look };
	};
	const list = page.getByRole("list").filter({ has: page.getByRole("article") });
	const above = (await list.count()) === 1 ? await boxOf(list, "the list") : undefined;
	return {
		above,
		nav: await boxOf(nav, "the pager"),
		number: await textOf(nav.getByText(/^หน้า \d+$/)),
		previous: await link(PREVIOUS),
		next: await link(NEXT),
	};
}

type PagerLayout = Awaited<ReturnType<typeof measurePager>>;
type PagerLayouts = Array<[label: string, layout: PagerLayout]>;

function expectNear(actual: number, expected: number, label: string): void {
	expect(Math.abs(actual - expected), `${label} (${actual} against ${expected})`).toBeLessThan(1);
}

/** At every width: 44 px targets, one-line labels, Previous at the left end, Next at the right. */
function expectLinks({ nav, previous, next }: PagerLayout, label: string): void {
	for (const link of [previous, next]) {
		if (link === undefined) continue;
		expect(link.box.height, `${label}: a 44 px target`).toBeGreaterThanOrEqual(44);
		expect(link.label.lines, `${label}: a link's label stays on one line`).toBe(1);
	}
	if (previous !== undefined) expectNear(previous.box.x, nav.x, `${label}: Previous starts left`);
	if (next !== undefined) {
		expectNear(next.box.x + next.box.width, nav.x + nav.width, `${label}: Next ends right`);
	}
	if (previous !== undefined && next !== undefined) {
		expectNear(previous.box.y, next.box.y, `${label}: Previous and Next share a row`);
		expect(previous.box.x + previous.box.width, `${label}: the links stay apart`).toBeLessThan(
			next.box.x,
		);
	}
}

/** Below 640 px: the number centered on its own row, above the links. */
function expectNumberAbove({ nav, number, previous, next }: PagerLayout, label: string): void {
	for (const link of [previous, next]) {
		if (link === undefined) continue;
		expect(link.box.y, `${label}: the number is above the links`).toBeGreaterThanOrEqual(
			number.bottom,
		);
	}
	expectNear((number.left + number.right) / 2, nav.x + nav.width / 2, `${label}: centered number`);
}

/** From 640 px: the number between the links on their one row, with even space around it. */
function expectNumberBetween({ nav, number, previous, next }: PagerLayout, label: string): void {
	for (const link of [previous, next]) {
		if (link === undefined) continue;
		expectNear(
			(number.top + number.bottom) / 2,
			link.box.y + link.box.height / 2,
			`${label}: the number shares the links' row`,
		);
		expect(nav.height, `${label}: one row`).toBeLessThan(link.box.height + 1);
	}
	const left = previous === undefined ? nav.x : previous.box.x + previous.box.width;
	const right = next === undefined ? nav.x + nav.width : next.box.x;
	expectNear(number.left - left, right - number.right, `${label}: even space around the number`);
}

/** The links' placement on every measured page, then the number's arrangement at `width`. */
function expectLayouts(width: number, layouts: PagerLayouts): void {
	const measured = layouts.map(([label, layout]) => [`${label} at ${width} px`, layout] as const);
	for (const [label, layout] of measured) expectLinks(layout, label);
	const expectNumber = width < 640 ? expectNumberAbove : expectNumberBetween;
	for (const [label, layout] of measured) expectNumber(layout, label);
}

/**
 * The News lists' pager: its buttons filled brand-dark with white words, 48 px high, the whole of
 * it centred, 24 px apart from 640 px with the number between them, and 12 px below it with the
 * number on its own row above. It stands 28 to 48 px under the cards by the window's width.
 * `listed` is what the pages list, read with the pagers.
 */
async function expectNewsPagers(
	page: Page,
	width: number,
	layouts: PagerLayouts,
	listed: { seen: string[][]; expected: string[][] } = { seen: [], expected: [] },
): Promise<void> {
	const look = {
		ground: await tokenColor(page, "brand-dark"),
		words: await tokenColor(page, "surface-base"),
		radius: "999px",
		fontWeight: "600",
	};
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const near = (a: number, b: number) => Math.abs(a - b) <= 1;
	for (const [label, { nav, number, previous, next, above }] of layouts) {
		const links = [previous, next].filter((link) => link !== undefined);
		const boxes = links.map(({ box }) => ({ left: box.x, right: box.x + box.width }));
		const row =
			width < 640
				? boxes
				: [...(previous ? boxes.slice(0, 1) : []), number, ...(next ? boxes.slice(-1) : [])];
		const middle = nav.x + nav.width / 2;
		seen[label] = {
			looks: links.map((link) => link.look),
			tall: links.map(({ box }) => Math.round(box.height)),
			oneLine: links.map(({ label: words }) => words.lines),
			number:
				width < 640
					? links.every(({ box }) => box.y >= number.bottom) &&
						near((number.left + number.right) / 2, middle)
					: links.every(({ box }) =>
							near((number.top + number.bottom) / 2, box.y + box.height / 2),
						),
			gaps: row.slice(1).map(({ left }, index) => Math.round(left - row[index].right)),
			centred: near((row[0].left + row.at(-1)!.right) / 2, middle),
			above: above && Math.round(nav.y - (above.y + above.height)),
		};
		expected[label] = {
			looks: links.map(() => look),
			tall: links.map(() => 48),
			oneLine: links.map(() => 1),
			number: true,
			gaps: row.slice(1).map(() => (width < 640 ? 12 : 24)),
			centred: true,
			above: Math.round(Math.min(48, Math.max(28, width * 0.04))),
		};
	}
	seen.listed = listed.seen;
	expected.listed = listed.expected;
	expect(seen, `the pagers at ${width} px`).toEqual(expected);
}

/** Move focus to the pager's link `name` and follow it with Enter. */
async function pressPagerLink(page: Page, name: string): Promise<void> {
	const link = pager(page).getByRole("link", { name });
	await link.focus();
	await expect(link).toBeFocused();
	await link.press("Enter");
}

test.beforeAll(async () => {
	admin = await devAdminActor();
	threePages = await createOwnedTerm(admin, "topic", "หัวข้อทดสอบการแบ่งหน้า", ownedTerms);
	fullPage = await createOwnedTerm(admin, "topic", "หัวข้อหนึ่งหน้าพอดี", ownedTerms);
	onePastFull = await createOwnedTerm(admin, "topic", "หัวข้อเกินหนึ่งหน้า", ownedTerms);
	for (let index = 0; index <= 2 * PAGE_SIZE; index += 1) {
		const kind = index === 0 ? `ข่าว${word} ${oneResultWord}` : `ข่าว${word}`;
		const item = await createSyntheticDraft(admin, "news", kind, `pager-${index}`, {
			taxonomies: {
				topic: [
					threePages.slug,
					...(index < PAGE_SIZE ? [fullPage.slug] : []),
					...(index <= PAGE_SIZE ? [onePastFull.slug] : []),
				],
			},
		});
		await publishEntryAt(admin, "news", item.id);
		news.push(item);
	}
	const file = await uploadSyntheticPdf(admin);
	for (let index = 0; index <= 2 * DOCUMENTS_PAGE_SIZE; index += 1) {
		const item = await createSyntheticDocument(admin, `pager-${index}`, {
			file,
			taxonomies: { topic: [threePages.slug] },
		});
		await publishEntryAt(admin, "documents", item.id);
	}
});

test.afterAll(() => removeSuiteFixtures(admin, { terms: ownedTerms }));

// Both sides of the 640 px edge, the representative phone, and the wider layouts' own widths.
for (const width of [320, 375, 639, 640, 768, 1023, 1024, 1440]) {
	test(`at ${width} px a filtered list goes through its first, middle and last pages`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 900 });
		const first = listPath(threePages);
		const middle = listPath(threePages, 2);
		const last = listPath(threePages, 3);
		const states: Array<{ url: string; shows: number; state: PagerState }> = [
			{ url: first, shows: PAGE_SIZE, state: { number: 1, next: middle } },
			{ url: middle, shows: PAGE_SIZE, state: { number: 2, previous: first, next: last } },
			{ url: last, shows: 1, state: { number: 3, previous: middle } },
		];

		await page.goto(first);
		const layouts: PagerLayouts = [];
		const listed: string[] = [];
		for (const [index, { url, shows, state }] of states.entries()) {
			if (index > 0) await pager(page).getByRole("link", { name: NEXT }).click();
			await expect(page).toHaveURL(url);
			await expectPager(page, state);
			const titles = ownTitles(await listedTitles(page), news);
			expect(titles, `page ${state.number} shows its own News`).toHaveLength(shows);
			listed.push(...titles);
			layouts.push([`page ${state.number}`, await measurePager(page)]);
		}
		expect(listed, "the pages continue the newest-first order").toEqual(
			news.toReversed().map((item) => item.title),
		);
		for (const { url, state } of states.toReversed().slice(1)) {
			await pager(page).getByRole("link", { name: PREVIOUS }).click();
			await expect(page).toHaveURL(url);
			await expectPager(page, state);
		}

		await expectNewsPagers(page, width, layouts);
	});

	test(`at ${width} px the older pager holds both links on a middle page, and one on its first and last`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 900 });
		const layouts: PagerLayouts = [];
		for (const state of [
			{ number: 1, next: documentsPath(2) },
			{ number: 2, previous: documentsPath(), next: documentsPath(3) },
			{ number: 3, previous: documentsPath(2) },
		]) {
			await page.goto(documentsPath(state.number));
			await expectPager(page, state);
			layouts.push([`page ${state.number}`, await measurePager(page)]);
		}
		expectLayouts(width, layouts);
	});
}

test.describe("the Announcements of one type", () => {
	const announcements: DraftFixture[] = [];
	let type: SyntheticTerm;

	test.beforeAll(async () => {
		type = await createOwnedTerm(admin, "announcement_type", "ประเภททดสอบการแบ่งหน้า", ownedTerms);
		for (let index = 0; index <= ANNOUNCEMENTS_PAGE_SIZE; index += 1) {
			const item = await createSyntheticDraft(admin, "announcements", "ประกาศ", `pager-${index}`, {
				taxonomies: { announcement_type: [type.slug] },
			});
			await publishEntryAt(admin, "announcements", item.id);
			announcements.unshift(item);
		}
	});

	for (const width of [320, 639, 640, 1440]) {
		test(`at ${width} px the pager of a type's Announcements keeps the type to its last page and back`, async ({
			page,
		}) => {
			await page.setViewportSize({ width, height: 900 });
			const first = `/announcements?type=${type.slug}`;
			const last = `${first}&page=2`;
			const titles = announcements.map(({ title }) => title);
			await page.goto(first);
			await expectPager(page, { number: 1, next: last });
			const layouts: PagerLayouts = [["page 1", await measurePager(page)]];
			const listed = [await listedTitles(page)];
			await pager(page).getByRole("link", { name: NEXT }).click();
			await expect(page).toHaveURL(last);
			await expectPager(page, { number: 2, previous: first });
			layouts.push(["page 2", await measurePager(page)]);
			listed.push(await listedTitles(page));
			await pager(page).getByRole("link", { name: PREVIOUS }).click();
			await expect(page).toHaveURL(first);
			// The type's own Announcements, twenty and then the last.
			await expectNewsPagers(page, width, layouts, {
				seen: listed,
				expected: [titles.slice(0, ANNOUNCEMENTS_PAGE_SIZE), titles.slice(ANNOUNCEMENTS_PAGE_SIZE)],
			});
		});
	}
});

for (const width of [320, 1440]) {
	test(`at ${width} px exactly one full page has no pager, and one News more brings it`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 900 });
		await page.goto(listPath(fullPage));
		expect(ownTitles(await listedTitles(page), news), "a full page of News").toHaveLength(
			PAGE_SIZE,
		);
		await expect(pager(page)).toHaveCount(0);

		await page.goto(listPath(onePastFull));
		await expectPager(page, { number: 1, next: listPath(onePastFull, 2) });
		await pager(page).getByRole("link", { name: NEXT }).click();
		await expect(page).toHaveURL(listPath(onePastFull, 2));
		await expectPager(page, { number: 2, previous: listPath(onePastFull) });
		expect(ownTitles(await listedTitles(page), news), "the one News left").toHaveLength(1);
	});
}

for (const width of [320, 639, 640, 1440]) {
	test(`at ${width} px search results keep their query and group through the pager`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 900 });
		const layouts: PagerLayouts = [];
		const queries: Array<Record<string, string>> = [{ q: word }, { q: word, group: "news" }];
		for (const query of queries) {
			const first = searchPath(query);
			const second = searchPath({ ...query, page: "2" });
			await page.goto(first);
			await expectPager(page, { number: 1, next: second });
			layouts.push([`${first} page 1`, await measurePager(page)]);
			const firstTitles = ownTitles(await listedTitles(page), news);
			expect(firstTitles, "a full page of results").toHaveLength(SEARCH_PAGE_SIZE);

			await pager(page).getByRole("link", { name: NEXT }).click();
			await expect(page).toHaveURL(second);
			await expectPager(page, { number: 2, previous: first });
			layouts.push([`${first} page 2`, await measurePager(page)]);
			const listed = [...firstTitles, ...ownTitles(await listedTitles(page), news)];
			expect(listed.toSorted(), "the two pages hold every result once").toEqual(
				news.map((item) => item.title).toSorted(),
			);

			await pager(page).getByRole("link", { name: PREVIOUS }).click();
			await expect(page).toHaveURL(first);
		}

		await page.goto(searchPath({ q: oneResultWord }));
		expect(ownTitles(await listedTitles(page), news), "the one result").toHaveLength(1);
		await expect(pager(page)).toHaveCount(0);

		expectLayouts(width, layouts);
	});
}

for (const width of [320, 375, 639, 640, 1440]) {
	test(`paged lists and search stay accessible and keep visible focus and reflow at ${width} px`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 900 });
		for (const path of [
			listPath(threePages),
			listPath(threePages, 2),
			listPath(threePages, 3),
			searchPath({ q: word, page: "2" }),
		]) {
			await page.goto(path);
			await expectNoAxeViolations(page, `${path} at ${width} px`);
			await expectVisibleFocusOnEveryStop(page, `${path} at ${width} px`);
			await expectNoHorizontalScroll(page, `${path} at ${width} px`);
		}
	});
}

test("on a phone the keyboard goes from Previous to Next, and Enter follows the link", async ({
	page,
}) => {
	await page.setViewportSize({ width: 320, height: 900 });
	for (const [middle, last] of [
		[listPath(threePages, 2), listPath(threePages, 3)],
		[documentsPath(2), documentsPath(3)],
	]) {
		await page.goto(middle);
		await pager(page).getByRole("link", { name: PREVIOUS }).focus();
		await page.keyboard.press("Tab");
		await expect(pager(page).getByRole("link", { name: NEXT })).toBeFocused();
		await page.keyboard.press("Enter");
		await expect(page).toHaveURL(last);
	}
});

test.describe("without client JavaScript", () => {
	test.use({ javaScriptEnabled: false });
	for (const width of [320, 640]) {
		test(`at ${width} px Enter follows the pager on a filtered list and on search results`, async ({
			page,
		}) => {
			await page.setViewportSize({ width, height: 900 });
			const newsLayouts: PagerLayouts = [];
			const searchLayouts: PagerLayouts = [];
			for (const [first, second, layouts] of [
				[listPath(threePages), listPath(threePages, 2), newsLayouts],
				[
					searchPath({ q: word, group: "news" }),
					searchPath({ q: word, group: "news", page: "2" }),
					searchLayouts,
				],
			] as const) {
				await page.goto(first);
				layouts.push([first, await measurePager(page)]);
				await pressPagerLink(page, NEXT);
				await expect(page).toHaveURL(second);
				layouts.push([second, await measurePager(page)]);
				await pressPagerLink(page, PREVIOUS);
				await expect(page).toHaveURL(first);
			}
			expectLayouts(width, searchLayouts);
			await page.goto(listPath(threePages));
			await expectNewsPagers(page, width, newsLayouts);
		});
	}
});
