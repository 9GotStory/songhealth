// Phone breadcrumbs (Feature 007 #192; spec #190 "Breadcrumb below 640 px", Seam A).
// Only the current label clips below 640 px; ancestors, full text and the H1 survive.
// /search, which is still on the deep field, shows it. No page on the field has a last crumb staff
// write, so the long case writes its name into the page's breadcrumb and H1. A page on the light
// hero keeps its breadcrumb on one line at a phone's width too (Feature 021 #698; Product Owner,
// 2026-12-28: #698 comment 8138046527). The current page's name takes a line of its own in a window
// under 15 times the visitor's text size, 480 px at 200%, and under three ancestors, as on a Health
// Content page and a Health Report's, below 640 px (#700 comments 8156577440 and 8154288090). Every
// other page wraps it as above until its own ticket.

import type { Locator, Page } from "@playwright/test";

import {
	createSyntheticDraft,
	createSyntheticHealthReport,
	devAdminActor,
	publishEntryAt,
	removeSuiteFixtures,
	type CmsActor,
	type DraftFixture,
} from "./cms.helpers";
import {
	HOME_CRUMB,
	SECTION_CRUMBS,
	boxOf,
	expect,
	expectBreadcrumb,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	expectVisibleFocusOnEveryStop,
	HERO_WIDTHS,
	shownBox,
	test,
	withLargeText,
} from "./public.helpers";

const REPORT_ANCESTORS = [
	HOME_CRUMB,
	SECTION_CRUMBS.health,
	["รายงานสุขภาพ", "/health/reports"],
] as const;
const CONTENT_ANCESTORS = [
	HOME_CRUMB,
	SECTION_CRUMBS.health,
	["ความรู้สุขภาพ", "/health/content"],
] as const;
/** A page on the deep field, whose name is short, and its H1, which says more. */
const FIELD_PAGE = {
	path: "/search",
	title: "ค้นหา",
	heading: "ค้นหาข้อมูล",
	ancestors: [HOME_CRUMB],
};
const LONG_LABEL = "แนวทางดูแลสุขภาพและป้องกันโรคสำหรับประชาชนทุกช่วงวัยในอำเภอสอง "
	.repeat(4)
	.trim();

let admin: CmsActor;
let report: DraftFixture;
let content: DraftFixture;

/** A page on the light hero under three ancestors. */
interface ThreeDeep {
	path: string;
	ancestors: typeof REPORT_ANCESTORS | typeof CONTENT_ANCESTORS;
	title: string;
}
const threeDeep = (): ThreeDeep[] => [
	{
		path: `/health/content/${content.slug}`,
		ancestors: CONTENT_ANCESTORS,
		title: content.title,
	},
	{
		path: `/health/reports/${report.slug}`,
		ancestors: REPORT_ANCESTORS,
		title: report.title,
	},
];

/** Measure rendered text lines and clipping, independently of classes or wrapper choices. */
async function textLayout(label: Locator) {
	return label.evaluate((element) => {
		const range = document.createRange();
		range.selectNodeContents(element);
		const rects = [...range.getClientRects()].filter((rect) => rect.width > 0);
		const box = element.getBoundingClientRect();
		const style = getComputedStyle(element);
		return {
			lines: new Set(rects.map((rect) => Math.round(rect.top))).size,
			clipped: element.scrollWidth > element.clientWidth,
			ellipsis: style.textOverflow === "ellipsis",
			outside: rects.some((rect) => rect.left < box.left - 1 || rect.right > box.right + 1),
			// Thai glyphs can extend beyond the line box while remaining fully visible.
			verticallyClipped:
				style.overflowY !== "visible" && element.scrollHeight > element.clientHeight,
		};
	});
}

test.beforeAll(async () => {
	admin = await devAdminActor();
	report = await createSyntheticHealthReport(admin, LONG_LABEL);
	await publishEntryAt(admin, "health_reports", report.id);
	content = await createSyntheticDraft(admin, "health_content", "ความรู้สุขภาพ", LONG_LABEL);
	await publishEntryAt(admin, "health_content", content.id);
});

test.afterAll(() => removeSuiteFixtures(admin));

// Both sides of the phone breakpoint, plus the representative phone and desktop widths (#192).
for (const width of [320, 375, 639, 640, 1440]) {
	for (const long of [true, false]) {
		test(`at ${width} px the ${long ? "long" : "short"} breadcrumb on the deep field preserves its text, its ancestors and the full H1`, async ({
			page,
		}) => {
			await page.setViewportSize({ width, height: 900 });
			const title = long ? LONG_LABEL : FIELD_PAGE.title;
			const { path, ancestors } = FIELD_PAGE;
			const response = await page.goto(path);
			expect(response?.status()).toBe(200);
			await page.evaluate(() => document.fonts.ready);
			const trail = page.getByRole("navigation", { name: "เส้นทางนำทาง" });
			const current = trail.locator('[aria-current="page"]');
			const heading = page.getByRole("heading", { level: 1 });
			if (long) {
				for (const words of [current, heading]) {
					await words.evaluate((label, words) => {
						label.textContent = words;
					}, title);
				}
			}
			await expectBreadcrumb(page, ancestors, title);
			await expect(current).toHaveCount(1);
			await expect(current).not.toHaveAttribute("href");
			const layout = await textLayout(current);
			if (long && width < 640) {
				expect(layout).toMatchObject({ lines: 1, clipped: true, ellipsis: true });
				const first = await boxOf(trail.getByRole("link").first(), "root ancestor");
				const last = await boxOf(current, "current label");
				expect(last.y, "the trail still wraps into another row").toBeGreaterThan(first.y);
			} else {
				expect(layout).toMatchObject({ clipped: false, outside: false });
				if (long) {
					expect(layout.lines, "the wider current label wraps instead of clipping").toBeGreaterThan(
						1,
					);
					expect(layout.ellipsis).toBe(false);
				} else {
					expect(layout.lines, "a fitting short label remains complete on one line").toBe(1);
				}
			}
			const bounds = await boxOf(trail, "breadcrumb");
			for (const [name] of ancestors) {
				const link = trail.getByRole("link", { name, exact: true });
				expect(await textLayout(link), `${name} remains fully shown`).toMatchObject({
					clipped: false,
					ellipsis: false,
					outside: false,
				});
				const box = await boxOf(link, name);
				expect(box.x).toBeGreaterThanOrEqual(bounds.x);
				expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
			}
			await expect(heading).toHaveText(long ? title : FIELD_PAGE.heading);
			const h1 = await textLayout(heading);
			expect(h1, "the complete H1 remains inside its box").toMatchObject({
				clipped: false,
				ellipsis: false,
				outside: false,
				verticallyClipped: false,
			});
			if (long) expect(h1.lines, "the full H1 still wraps").toBeGreaterThan(1);
			await expectNoHorizontalScroll(page, `${title} at ${width} px`);
		});
	}
}

for (const width of [320, 375, 639, 640, 1440]) {
	test(`the breadcrumb pages keep accessible names and visible keyboard focus at ${width} px`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 900 });
		for (const path of [FIELD_PAGE.path, `/health/reports/${report.slug}`]) {
			await page.goto(path);
			await expectNoAxeViolations(page, path);
			await expectVisibleFocusOnEveryStop(page, path);
		}
	});
}

/** The room, in whole px, before and after each separator of `trail`, up to the names' words. */
const gapsBySeparators = (trail: Locator) =>
	trail.getByRole("listitem").evaluateAll((items) => {
		const words = document.createRange();
		const names = items.map((item) => {
			const name = item.querySelector("a, [aria-current]")!;
			words.selectNodeContents(name);
			return words.getBoundingClientRect();
		});
		return items.flatMap((item, index) => {
			const separator = item.querySelector("svg")?.getBoundingClientRect();
			if (!separator) return [];
			return [separator.left - names[index - 1].right, names[index].left - separator.right].map(
				Math.round,
			);
		});
	});

test("on the light hero of /news, /news/health, /health/content, /health/reports, /ita, a fiscal year's page, /about and its lists and /contact the breadcrumb takes one line from 320 px, its links whole and 44 px high, with 8 px between each name and the separator beside it; at a text size of 200% the current page's name takes a line of its own below 480 px, whole, and from there is alone cut, with an ellipsis, its text kept", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(120_000);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const read = async (view: Page, state: string, widths: readonly number[], large: boolean) => {
		for (const [path, crumbs, name] of [
			["/news", [HOME_CRUMB], "ข่าวสาร"],
			["/news/health", [HOME_CRUMB, SECTION_CRUMBS.news], "ข่าวสุขภาพ"],
			["/health/content", [HOME_CRUMB, SECTION_CRUMBS.health], "ความรู้สุขภาพ"],
			["/health/reports", [HOME_CRUMB, SECTION_CRUMBS.health], "รายงานสุขภาพ"],
			["/ita", [HOME_CRUMB], "ITA"],
			["/ita/2570", [HOME_CRUMB, SECTION_CRUMBS.ita], "ปีงบประมาณ 2570"],
			["/about", [HOME_CRUMB], "เกี่ยวกับเรา"],
			["/about/leadership", [HOME_CRUMB, SECTION_CRUMBS.about], "ผู้บริหาร"],
			["/about/personnel", [HOME_CRUMB, SECTION_CRUMBS.about], "บุคลากร"],
			["/about/policies", [HOME_CRUMB, SECTION_CRUMBS.about], "นโยบาย"],
			["/about/plans", [HOME_CRUMB, SECTION_CRUMBS.about], "แผนงาน"],
			["/about/results", [HOME_CRUMB, SECTION_CRUMBS.about], "ผลการดำเนินงาน"],
			["/contact", [HOME_CRUMB], "ติดต่อเรา"],
		] as const) {
			await view.goto(path);
			await view.evaluate(() => document.fonts.ready);
			await expectBreadcrumb(view, crumbs, name);
			const trail = view.getByTestId("page-hero").getByRole("navigation", {
				name: "เส้นทางนำทาง",
			});
			for (const width of widths) {
				await view.setViewportSize({ width, height: 900 });
				await expectNoHorizontalScroll(view, `${path} ${state} at ${width} px`);
				const where = `${path}, ${state}, at ${width} px`;
				expected[where] = {
					name: large && width < 480 ? "on its own line" : "on the links' line",
					links: crumbs.map(() => ({ whole: true, tall: true })),
					...(!large && { gaps: crumbs.flatMap(() => [8, 8]) }),
					// "ข้อมูลสุขภาพ" leaves its two lists' names less room than they need, and so do "ITA" a
					// fiscal year's and "เกี่ยวกับเรา" "ผลการดำเนินงาน".
					current: {
						lines: 1,
						ellipsis: true,
						cut:
							large &&
							width === 480 &&
							(path.startsWith("/health/") || path === "/ita/2570" || path === "/about/results"),
					},
				};
				if ((await trail.count()) !== 1) {
					seen[where] = "no light hero";
					continue;
				}
				const current = trail.locator('[aria-current="page"]');
				const links = [];
				const boxes = [];
				for (const link of await trail.getByRole("link").all()) {
					const { lines, clipped, outside } = await textLayout(link);
					const box = await boxOf(link, where);
					const inWindow = box.x >= 0 && box.x + box.width <= width;
					boxes.push(box);
					links.push({
						whole: lines === 1 && !clipped && !outside && inWindow,
						tall: box.height >= 44,
					});
				}
				const middles = boxes.map((box) => box.y + box.height / 2);
				const place = await shownBox(current);
				const lowest = Math.max(...boxes.map((box) => box.y + box.height));
				const { lines, ellipsis, clipped } = await textLayout(current);
				seen[where] = {
					name: !place
						? "not shown"
						: place.y >= lowest - 1
							? "on its own line"
							: middles.every((middle) => Math.abs(place.y + place.height / 2 - middle) < 6)
								? "on the links' line"
								: "elsewhere",
					links,
					...(!large && { gaps: await gapsBySeparators(trail) }),
					current: { lines, ellipsis, cut: clipped },
				};
			}
		}
	};
	await read(page, "as it is", HERO_WIDTHS, false);
	await withLargeText({ playwright, baseURL }, (view) =>
		read(view, "at 200%", [480, 479, 375, 320], true),
	);
	expect(seen).toEqual(expected);
});

test("on the light hero of a Health Content page and of a Health Report's, under three ancestors, the current page's name takes a line of its own below 640 px, cut with an ellipsis, and the ancestors stand on one line above it, or on more at a text size of 200%; from 640 px all four share one line; every link is whole and 44 px high, and the text and the H1 are kept", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(90_000);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const read = async (view: Page, state: string, widths: readonly number[], item: ThreeDeep) => {
		const { path, ancestors, title } = item;
		await view.goto(path);
		await view.evaluate(() => document.fonts.ready);
		await expectBreadcrumb(view, ancestors, title);
		await expect(view.getByRole("heading", { level: 1 })).toHaveText(title);
		const trail = view.getByTestId("page-hero").getByRole("navigation", { name: "เส้นทางนำทาง" });
		for (const width of widths) {
			await view.setViewportSize({ width, height: 900 });
			const where = `${path}, ${state}, at ${width} px`;
			await expectNoHorizontalScroll(view, where);
			const own = width < 640;
			expected[where] = {
				ancestorsOnOneLine: true,
				name: own ? "on its own line" : "on the ancestors' line",
				roomy: true,
				current: { lines: 1, ellipsis: true, cut: true },
				links: ancestors.map(() => ({ whole: true, tall: true })),
			};
			if ((await trail.count()) !== 1) {
				seen[where] = "no light hero";
				continue;
			}
			const current = trail.locator('[aria-current="page"]');
			const boxes = [];
			const links = [];
			for (const link of await trail.getByRole("link").all()) {
				const box = await boxOf(link, where);
				const { lines, clipped, outside } = await textLayout(link);
				const inWindow = box.x >= 0 && box.x + box.width <= width;
				boxes.push(box);
				links.push({
					whole: lines === 1 && !clipped && !outside && inWindow,
					tall: box.height >= 44,
				});
			}
			const middles = boxes.map((box) => box.y + box.height / 2);
			const name = await boxOf(current, where);
			const lowest = Math.max(...boxes.map((box) => box.y + box.height));
			const { lines, ellipsis, clipped } = await textLayout(current);
			seen[where] = {
				// Only at 200% may the ancestors need more lines than one.
				ancestorsOnOneLine: state !== "as it is" || Math.max(...middles) - Math.min(...middles) < 6,
				name:
					name.y >= lowest - 1
						? "on its own line"
						: Math.abs(name.y + name.height / 2 - middles[2]) < 6
							? "on the ancestors' line"
							: "elsewhere",
				// Room for some words of the name, not the ellipsis alone.
				roomy: name.width >= 100,
				current: { lines, ellipsis, cut: clipped },
				links,
			};
		}
	};
	for (const item of threeDeep()) {
		await page.setViewportSize({ width: 1440, height: 900 });
		await read(page, "as it is", HERO_WIDTHS, item);
		await withLargeText({ playwright, baseURL }, (large) =>
			read(large, "at 200%", [320, 375], item),
		);
	}
	expect(seen).toEqual(expected);
});

test.describe("without client JavaScript", () => {
	test.use({ javaScriptEnabled: false });
	for (const width of [320, 640]) {
		test(`the full current text and H1 remain and each ancestor navigates with Enter at ${width} px`, async ({
			page,
		}) => {
			await page.setViewportSize({ width, height: 900 });
			const [, onHero] = threeDeep();
			for (const { path, ancestors, title, heading } of [
				FIELD_PAGE,
				{ ...onHero, heading: onHero.title },
			]) {
				// The light hero cuts a long name at every width.
				const cut = path === onHero.path;
				for (const [name, href] of ancestors) {
					await page.goto(path);
					await expectBreadcrumb(page, ancestors, title);
					await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
					const trail = page.getByRole("navigation", { name: "เส้นทางนำทาง" });
					await page.evaluate(() => document.fonts.ready);
					expect(await textLayout(trail.locator('[aria-current="page"]'))).toMatchObject({
						clipped: cut,
						ellipsis: cut || width < 640,
					});
					const ancestor = trail.getByRole("link", { name, exact: true });
					await ancestor.focus();
					await expect(ancestor).toBeFocused();
					await ancestor.press("Enter");
					await expect(page).toHaveURL(new URL(href, admin.baseUrl).href);
					await expectNoHorizontalScroll(page, href);
				}
			}
		});
	}
});
