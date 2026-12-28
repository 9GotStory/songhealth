// Phone breadcrumbs (Feature 007 #192; spec #190 "Breadcrumb below 640 px", Seam A).
// Only the current label clips below 640 px; ancestors, full text and the H1 survive.
// A synthetic Health Report exercises the deeper public hierarchy through the existing harness.
// A page on the light hero keeps its breadcrumb on one line at a phone's width too (Feature 021
// #698; Product Owner, 2026-12-28: #698 comment 8138046527). The current page's name takes a line
// of its own in a window under 15 times the visitor's text size, 480 px at 200%, and under three
// ancestors, as on a Health Content page, below 640 px (#700 comments 8156577440 and
// 8154288090). Every other page wraps it as above until its own ticket.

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
const LONG_LABEL = "แนวทางดูแลสุขภาพและป้องกันโรคสำหรับประชาชนทุกช่วงวัยในอำเภอสอง "
	.repeat(4)
	.trim();

let admin: CmsActor;
let report: DraftFixture;
let content: DraftFixture;
const reportPath = () => `/health/reports/${report.slug}`;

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
		test(`at ${width} px the ${long ? "long" : "short"} breadcrumb preserves its text, ancestors and full H1`, async ({
			page,
		}) => {
			await page.setViewportSize({ width, height: 900 });
			const title = long ? report.title : "รายงานสุขภาพ";
			const ancestors = long ? REPORT_ANCESTORS : REPORT_ANCESTORS.slice(0, -1);
			const response = await page.goto(long ? reportPath() : "/health/reports");
			expect(response?.status()).toBe(200);
			await page.evaluate(() => document.fonts.ready);
			await expectBreadcrumb(page, ancestors, title);
			const trail = page.getByRole("navigation", { name: "เส้นทางนำทาง" });
			const current = trail.locator('[aria-current="page"]');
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
			const heading = page.getByRole("heading", { level: 1 });
			await expect(heading).toHaveText(title);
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
		for (const path of [reportPath(), "/health/reports"]) {
			await page.goto(path);
			await expectNoAxeViolations(page, path);
			await expectVisibleFocusOnEveryStop(page, path);
		}
	});
}

test("on the light hero of /news, /news/health and /health/content the breadcrumb takes one line from 320 px, its links whole and 44 px high; at a text size of 200% the current page's name takes a line of its own below 480 px, whole, and from there is alone cut, with an ellipsis, its text kept", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(60_000);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const read = async (view: Page, state: string, widths: readonly number[], large: boolean) => {
		for (const [path, crumbs, name] of [
			["/news", [HOME_CRUMB], "ข่าวสาร"],
			["/news/health", [HOME_CRUMB, SECTION_CRUMBS.news], "ข่าวสุขภาพ"],
			["/health/content", [HOME_CRUMB, SECTION_CRUMBS.health], "ความรู้สุขภาพ"],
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
					// "ข้อมูลสุขภาพ" leaves the longest of the three names the least room.
					current: {
						lines: 1,
						ellipsis: true,
						cut: large && width === 480 && path === "/health/content",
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

test("on the light hero of a Health Content page, under three ancestors, the current page's name takes a line of its own below 640 px, cut with an ellipsis, and the ancestors stand on one line above it, or on more at a text size of 200%; from 640 px all four share one line; every link is whole and 44 px high, and the text and the H1 are kept", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(60_000);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	const read = async (view: Page, state: string, widths: readonly number[]) => {
		await view.goto(`/health/content/${content.slug}`);
		await view.evaluate(() => document.fonts.ready);
		await expectBreadcrumb(view, CONTENT_ANCESTORS, content.title);
		await expect(view.getByRole("heading", { level: 1 })).toHaveText(content.title);
		const trail = view.getByTestId("page-hero").getByRole("navigation", { name: "เส้นทางนำทาง" });
		for (const width of widths) {
			await view.setViewportSize({ width, height: 900 });
			const where = `${state} at ${width} px`;
			await expectNoHorizontalScroll(view, where);
			const own = width < 640;
			expected[where] = {
				ancestorsOnOneLine: true,
				name: own ? "on its own line" : "on the ancestors' line",
				roomy: true,
				current: { lines: 1, ellipsis: true, cut: true },
				links: CONTENT_ANCESTORS.map(() => ({ whole: true, tall: true })),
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
	await read(page, "as it is", HERO_WIDTHS);
	await withLargeText({ playwright, baseURL }, (large) => read(large, "at 200%", [320, 375]));
	expect(seen).toEqual(expected);
});

test.describe("without client JavaScript", () => {
	test.use({ javaScriptEnabled: false });
	for (const width of [320, 640]) {
		test(`the full current text and H1 remain and each ancestor navigates with Enter at ${width} px`, async ({
			page,
		}) => {
			await page.setViewportSize({ width, height: 900 });
			for (const [name, href] of REPORT_ANCESTORS) {
				await page.goto(reportPath());
				await expectBreadcrumb(page, REPORT_ANCESTORS, report.title);
				await expect(page.getByRole("heading", { level: 1 })).toHaveText(report.title);
				const trail = page.getByRole("navigation", { name: "เส้นทางนำทาง" });
				await page.evaluate(() => document.fonts.ready);
				expect(await textLayout(trail.locator('[aria-current="page"]'))).toMatchObject({
					clipped: width < 640,
					ellipsis: width < 640,
				});
				const ancestor = trail.getByRole("link", { name, exact: true });
				await ancestor.focus();
				await expect(ancestor).toBeFocused();
				await ancestor.press("Enter");
				await expect(page).toHaveURL(new URL(href, admin.baseUrl).href);
				await expectNoHorizontalScroll(page, href);
			}
		});
	}
});
