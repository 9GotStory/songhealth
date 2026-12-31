// Feature 003 public-page test harness (#52; spec #51 "Testing Decisions").
//
// Shared by every public-page suite (Seam A: public pages over HTTP on the
// single development runtime, http://127.0.0.1:4324):
// - `test`: Playwright's test with an automatic third-party request guard.
//   Every request and WebSocket a page opens must stay on the configured
//   origin, so loading a page never sends the visit to a font host, map or
//   tracker elsewhere (#51 user story 11). The guard fails the test after it
//   has run.
// - `expectNoAxeViolations`: axe-core with the WCAG 2.2 AA tag set and its page-structure rules,
//   and every icon hidden from assistive technology.
// - `VIEWPORTS`: the three widths every template is checked at: `DESKTOP_VIEWPORT`,
//   `PHONE_VIEWPORT`, 375 px, which specs and tickets name for axe (#704 retro), and
//   `MOBILE_VIEWPORT`, 320 CSS px, the narrowest width the site must reflow to without
//   horizontal scrolling (WCAG 2.2 SC 1.4.10).
// - `testAccessibilityAndReflow`: the axe, focus and reflow tests of a
//   template's pages at those widths; `expectAccessibleAtEachWidth` checks
//   the page as it is now at each.
// - What the shell shows every page: the 404 page, the default site title, the
//   breadcrumb, Thai dates, the titles and items a list shows, the terms its
//   filter offers and its filtered empty state, and a record page's details;
//   whether an image loads, shows its whole picture and fills its box; a colour
//   token as the browser computes it; where parts of a page sit, one under
//   another or side by side in rows; and how a word of a title lies in its
//   lines and its box; the deep field, and what an entrance or a reveal holds
//   back, when a part enters and when what runs by itself ends.
// - A light hero (Feature 021): the drawings it shows, how each moves, the words they reach and
//   its wave; `withLargeText`, a second browser at a text size of 200%.
// - `expectPreviewRenders`: a draft's signed preview link (cms.helpers.ts
//   mintPreviewLink) at the draft's address, rendering it out of search engines.
// - `sitemapLocations`: the addresses a sitemap document lists.
// - `BorrowedEntries`: the runtime's own published entries a test returns to
//   draft, published again afterwards at their own publication date.
//
// Verified against the pinned @axe-core/playwright 4.14.0 (axe-core 4.14.0,
// node_modules/@axe-core/playwright/dist/index.d.ts): `new AxeBuilder({ page })
// .options(options).analyze()` resolves to the axe results, whose `violations`
// lists each failed rule with the nodes it failed on.

import AxeBuilder from "@axe-core/playwright";
import {
	expect,
	test as base,
	type APIRequestContext,
	type BrowserContext,
	type Locator,
	type Page,
	type PlaywrightTestOptions,
	type PlaywrightWorkerArgs,
} from "@playwright/test";

import { SYNTHETIC_REFERRER } from "../../playwright.config.ts";
import {
	cmsRequest,
	listPublishedEntries,
	mintPreviewLink,
	nativeDataOf,
	nativeItemOf,
	nativeRefusalOf,
	publishEntryAt,
	readEntry,
	unpublishEntry,
	uploadSyntheticMedia,
	type CmsActor,
	type DraftFixture,
} from "./cms.helpers.ts";

export { expect };

/** WCAG 2.2 level A and AA, as axe-core tags (#51 Testing Decisions). */
const WCAG_22_AA_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/**
 * axe-core's page-structure rules, which it tags best practice rather than WCAG: one H1, headings
 * that step down one level at a time, one main landmark, all content inside a landmark, and
 * landmarks told apart (#51 user story 8). They run beside the WCAG 2.2 AA tag set on the Product
 * Owner's decision (2026-10-31: #64 comment 6535568373).
 */
const STRUCTURE_RULES = [
	"page-has-heading-one",
	"heading-order",
	"landmark-one-main",
	"region",
	"landmark-unique",
	"landmark-no-duplicate-banner",
	"landmark-no-duplicate-contentinfo",
];

/** The Figma Homepage Concept v1 desktop frame width. */
export const DESKTOP_VIEWPORT = { width: 1440, height: 900 };

/** The narrowest width the site supports (WCAG 2.2 SC 1.4.10 reflow). */
export const MOBILE_VIEWPORT = { width: 320, height: 640 };

/** A common phone, the width spec #144 measures the phone Homepage at. */
export const PHONE_VIEWPORT = { width: 375, height: 812 };

export const VIEWPORTS = {
	desktop: DESKTOP_VIEWPORT,
	phone: PHONE_VIEWPORT,
	mobile: MOBILE_VIEWPORT,
};

const NETWORK_PROTOCOLS = new Set(["http:", "https:", "ws:", "wss:"]);

/** Native fixture contexts that cannot run axe's page scripts (#191 retro). */
const contextsWithoutJavaScript = new WeakSet<BrowserContext>();

export const test = base.extend<{ thirdPartyRequests: string[] }>({
	thirdPartyRequests: [
		async ({ page, baseURL, javaScriptEnabled }, use) => {
			if (!javaScriptEnabled) contextsWithoutJavaScript.add(page.context());
			if (baseURL === undefined) {
				throw new Error("the public-page suites need a configured baseURL (PLAYWRIGHT_BASE_URL)");
			}
			const siteHost = new URL(baseURL).host;
			const requests: string[] = [];
			const record = (url: string) => {
				const { protocol, host } = new URL(url);
				if (NETWORK_PROTOCOLS.has(protocol) && host !== siteHost) {
					requests.push(url);
				}
			};
			page.on("request", (request) => record(request.url()));
			page.on("websocket", (socket) => record(socket.url()));
			await use(requests);
			expect(requests, "a public page must not contact any third-party origin").toEqual([]);
		},
		{ auto: true },
	],
});

/**
 * Walk the page with the Tab key from the current focus starting point to the
 * end of the document. Every element that takes focus must show a focus
 * indicator (an outline of at least 2 px, or a box shadow) and must not be
 * covered by other content (WCAG 2.2 SC 2.4.7 and 2.4.11).
 */
export async function expectVisibleFocusOnEveryStop(page: Page, label: string): Promise<void> {
	const stops: string[] = [];
	for (let step = 0; step < 100; step += 1) {
		await page.keyboard.press("Tab");
		const stop = await page.evaluate(() => {
			const element = document.activeElement;
			if (element === null || element === document.body) return null;
			const style = getComputedStyle(element);
			const ringed = (part: Element) => {
				const { outlineStyle, outlineWidth } = getComputedStyle(part);
				return outlineStyle !== "none" && Number.parseFloat(outlineWidth) >= 2;
			};
			// A link that wraps has one box per line, and the middle of its bounding box can fall
			// beside a short last line. The first line box always holds the element.
			const rect = element.getClientRects()[0] ?? element.getBoundingClientRect();
			// A field taller than what is left of the window, such as the Feedback page's 7-row details
			// (#513), takes focus partly below its edge, and Playwright 1.63.0's Chromium left it there
			// at 1440 × 900 (scrollY 0, the field at 826 to 1,034 px): its middle lay past the window.
			// The part inside the window is hit-tested, so a field that shows its start passes (WCAG 2.2
			// SC 2.4.11: not entirely hidden), and one the sticky header covers still fails.
			const left = Math.max(rect.left, 0);
			const top = Math.max(rect.top, 0);
			const right = Math.min(rect.right, window.innerWidth);
			const bottom = Math.min(rect.bottom, window.innerHeight);
			const hit =
				right > left && bottom > top
					? document.elementFromPoint((left + right) / 2, (top + bottom) / 2)
					: null;
			// The search pill's field shows no ring of its own: the whole pill around it takes the
			// ring (Product Owner, 2026-11-24: #436 comment 7135305142), so an ancestor's ring counts.
			let around: Element | null = element.parentElement;
			while (around !== null && !ringed(around)) around = around.parentElement;
			return {
				name: `<${element.tagName.toLowerCase()}> ${(element.textContent ?? "").replace(/\s+/g, " ").trim()}`,
				indicator: ringed(element) || style.boxShadow !== "none" || around !== null,
				unobscured: rect.width > 0 && rect.height > 0 && hit !== null && element.contains(hit),
			};
		});
		if (stop === null) break;
		expect(stop.indicator, `${label}: ${stop.name} must show a focus indicator`).toBe(true);
		expect(stop.unobscured, `${label}: ${stop.name} must not be covered while focused`).toBe(true);
		// The ring is whole: an ancestor that clips its content must not cut into it (#247 retro: a
		// tile that clipped itself cut the ring of the link inside it, and this walk passed).
		expect(
			await focusRingClippers(page.locator(":focus")),
			`${label}: what cuts into the focus ring of ${stop.name}`,
		).toEqual([]);
		stops.push(stop.name);
	}
	expect(stops.length, `${label}: the page must have focusable elements`).toBeGreaterThan(0);
}

/** Fail when the page as it is now scrolls sideways at the current viewport width. */
export async function expectNoHorizontalScroll(page: Page, label: string): Promise<void> {
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow, `${label}: the page must not scroll horizontally`).toBeLessThanOrEqual(0);
}

/** The text spacing of WCAG 2.2 SC 1.4.12, as a style on the page. */
export const TEXT_SPACING =
	"* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }";

/**
 * Fail when a text on the page as it is now is cut off: wider than its own box, or reaching past
 * the window's edge. The page's own scroll width cannot see such a text inside a box that clips
 * sideways, as the deep field does (`overflow-x-clip`): #368's summary lost the end of a long web
 * address at 320 px while the page passed `expectNoHorizontalScroll` (#368 retro item 1). A text
 * inside a box made to scroll sideways, a visually hidden one and one cut with an ellipsis are
 * meant to be so and pass. A link or button shaped as a pill also fails when its words come
 * within 4 px of its top or bottom edge, as Impeccable's `cramped-padding` reads it: #369's
 * outlined button wrapped at 320 px with its words on the pill's edge, and only the frontend gate
 * saw it (#369 retro). A text also fails when it reaches past the side of the painted box behind
 * it, one with a background or a border: with SC 1.4.12's spacing #702's month was wider than its
 * tile, inside a box of its own as wide as it (#702 retro). `part` is a selector of the one part of
 * the page to read.
 */
export async function expectNoTextCutOff(page: Page, label: string, part = "body"): Promise<void> {
	const cut = await page.evaluate((part) => {
		const scrolls = (element: Element) => /auto|scroll/.test(getComputedStyle(element).overflowX);
		const found: string[] = [];
		/** The nearest painted box around `element`'s text; none where the text is meant to be cut. */
		const paintedBox = (element: Element): DOMRect | undefined => {
			for (let up: Element | null = element; up && up !== document.body; up = up.parentElement) {
				const style = getComputedStyle(up);
				if (style.display === "inline") continue;
				if (style.textOverflow === "ellipsis") return undefined;
				if (parseFloat(style.borderLeftWidth) > 0 || style.backgroundColor !== "rgba(0, 0, 0, 0)") {
					return up.getBoundingClientRect();
				}
			}
			return undefined;
		};
		for (const element of document.querySelectorAll(`${part} *`)) {
			const ownText = [...element.childNodes]
				.filter((node) => node.nodeType === Node.TEXT_NODE)
				.map((node) => node.textContent ?? "")
				.join("")
				.trim();
			if (!ownText) continue;
			const style = getComputedStyle(element);
			const box = element.getBoundingClientRect();
			if (box.width <= 1 || box.height <= 1 || style.visibility === "hidden") continue;
			if (style.textOverflow === "ellipsis") continue;
			let meantSo = false;
			for (let up: Element | null = element; up; up = up.parentElement) {
				// Text out of sight, in a box of 1 px that clips it, as a heading only a screen reader has.
				if (up.getBoundingClientRect().width <= 1 && getComputedStyle(up).overflowX !== "visible") {
					meantSo = true;
					break;
				}
				if (up !== document.body && up !== document.documentElement && scrolls(up)) {
					meantSo = true;
					break;
				}
			}
			if (meantSo) continue;
			const ownCut = style.display !== "inline" && element.scrollWidth > element.clientWidth + 1;
			const past = box.right > window.innerWidth + 1 || box.left < -1;
			if (ownCut || past) found.push(`<${element.localName}> ${ownText.slice(0, 40)}`);
			const range = document.createRange();
			const lines = [...element.childNodes]
				.filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim())
				.flatMap((node) => {
					range.selectNodeContents(node);
					return [...range.getClientRects()];
				});
			const painted = paintedBox(element);
			if (
				painted &&
				lines.some((line) => line.left < painted.left - 1 || line.right > painted.right + 1)
			) {
				found.push(`<${element.localName}> ${ownText.slice(0, 40)} (past its painted box)`);
			}
			const pill = element.closest("a, button");
			if (pill) {
				const edge = pill.getBoundingClientRect();
				const corner = parseFloat(getComputedStyle(pill).borderTopLeftRadius);
				const top = Math.min(...lines.map((line) => line.top));
				const bottom = Math.max(...lines.map((line) => line.bottom));
				if (corner >= edge.height / 2 - 0.5 && (top - edge.top < 4 || edge.bottom - bottom < 4)) {
					found.push(
						`<${element.localName}> ${ownText.slice(0, 40)} (within 4 px of its pill's edge)`,
					);
				}
			}
		}
		return found;
	}, part);
	expect(
		cut,
		`${label}: a text cut off at its own edge, past the window or its painted box, or on its pill's edge`,
	).toEqual([]);
}

/**
 * Whether the words of `button`, a pill, lie at least 8 px inside it, above and below, on every
 * line they take, with each line centred on the others, as a download's pill keeps a label that
 * wraps (DESIGN.md §7.3; #369).
 */
export function wordsInside(button: Locator): Promise<boolean> {
	return button.evaluate((element) => {
		const own = element.getBoundingClientRect();
		const lines: DOMRect[] = [];
		for (const node of element.childNodes) {
			if (node.nodeType !== Node.TEXT_NODE || !node.textContent!.trim()) continue;
			const words = document.createRange();
			words.selectNodeContents(node);
			lines.push(...words.getClientRects());
		}
		const top = Math.min(...lines.map(({ top }) => top));
		const bottom = Math.max(...lines.map(({ bottom }) => bottom));
		const centres = [...new Set(lines.map((line) => Math.round(line.top)))].map((lineTop) => {
			const line = lines.filter((rect) => Math.abs(Math.round(rect.top) - lineTop) <= 2);
			return (
				(Math.min(...line.map((rect) => rect.left)) + Math.max(...line.map((rect) => rect.right))) /
				2
			);
		});
		return (
			top - own.top >= 7.5 &&
			own.bottom - bottom >= 7.5 &&
			Math.max(...centres) - Math.min(...centres) <= 1
		);
	});
}

/**
 * Run axe with the WCAG 2.2 AA tag set and the page-structure rules on the page as it is now,
 * scrolled back to its top, and
 * fail with a readable summary (rule, impact and the offending nodes) on any violation. Fail too on
 * an icon that assistive technology can reach: every icon on a public page is decorative, an
 * `<svg>` that is aria-hidden or inside an aria-hidden element (docs/design/DESIGN.md §5; #105).
 */
export async function expectNoAxeViolations(page: Page, label: string): Promise<void> {
	if (contextsWithoutJavaScript.has(page.context())) {
		throw new Error(
			`${label}: axe requires a JavaScript-enabled context; audit accessibility with JavaScript enabled and test no-script navigation separately.`,
		);
	}
	// From the top of the page, where the sticky header covers nothing: scrolled, it can lie over
	// part of a control, and axe's target-size then measures the largest part of the control left
	// uncovered (axe-core 4.14.0 axe.js targetSizeEvaluate, getLargestUnobscuredArea; #240).
	await page.evaluate(() => window.scrollTo(0, 0));
	// A rule enabled by name runs beside a tag selection (axe-core 4.14.0 axe.js ruleShouldRun).
	const results = await new AxeBuilder({ page })
		.options({
			runOnly: { type: "tag", values: WCAG_22_AA_TAGS },
			rules: Object.fromEntries(STRUCTURE_RULES.map((rule) => [rule, { enabled: true }])),
		})
		.analyze();
	const violations = results.violations.map(
		(violation) =>
			`${violation.id} (${violation.impact ?? "unknown impact"}): ${violation.help} — ${violation.nodes
				.map((node) => node.target.join(" "))
				.join(", ")}`,
	);
	expect(violations, `${label}: axe must report no WCAG 2.2 AA violations`).toEqual([]);
	const exposedIcons = await page
		.locator("svg")
		.evaluateAll((icons) =>
			icons
				.filter((icon) => icon.closest('[aria-hidden="true"]') === null)
				.map((icon) => `<svg class="${icon.getAttribute("class") ?? ""}">`),
		);
	expect(exposedIcons, `${label}: every icon must be hidden from assistive technology`).toEqual([]);
}

/**
 * Fail unless the page as it is now has no WCAG 2.2 AA violation or exposed icon and keeps focus
 * visible at each of `VIEWPORTS`, named `label` in the failures. The viewport ends at the desktop
 * width.
 */
export async function expectAccessibleAtEachWidth(page: Page, label: string): Promise<void> {
	for (const [width, viewport] of Object.entries(VIEWPORTS)) {
		await page.setViewportSize(viewport);
		await expectNoAxeViolations(page, `${label} at ${width}`);
		await expectVisibleFocusOnEveryStop(page, `${label} at ${width}`);
	}
	await page.setViewportSize(DESKTOP_VIEWPORT);
}

/**
 * The timeout of a test that reads axe and the keyboard's focus on some ten pages or states, twice
 * Playwright's 30 s: 13 list pages passed 30 s while other work held the host, and no page was at
 * fault (#600 retro).
 */
export const ACCESSIBILITY_WALK_TIMEOUT_MS = 60_000;

/**
 * Declare the accessibility and reflow tests of a template's pages: at each of `VIEWPORTS`, every
 * path `paths` gives answers 200, axe reports no WCAG 2.2 AA violation on it, no icon on it is
 * exposed to assistive technology, and focus stays visible; at 320 px none scrolls sideways and
 * no text on it is cut off (`expectNoTextCutOff`).
 * `pages` names them in the test titles, such as "the News pages". `paths` is called when the
 * tests run, after the suite's fixtures exist. Each width's paths share one test and its timeout,
 * `ACCESSIBILITY_WALK_TIMEOUT_MS`, which 13 list pages fill to about a third at the host's usual
 * load: split a much longer list into several calls.
 */
export function testAccessibilityAndReflow(pages: string, paths: () => readonly string[]): void {
	for (const [width, viewport] of Object.entries(VIEWPORTS)) {
		test(`axe reports no WCAG 2.2 AA violation and focus stays visible on ${pages} at the ${width} width`, async ({
			page,
		}) => {
			test.setTimeout(ACCESSIBILITY_WALK_TIMEOUT_MS);
			await page.setViewportSize(viewport);
			for (const path of paths()) {
				const response = await page.goto(path);
				expect(response?.status(), `GET ${path}`).toBe(200);
				await expectNoAxeViolations(page, `${path} at ${width}`);
				await expectVisibleFocusOnEveryStop(page, `${path} at ${width}`);
			}
		});
	}

	test(`${pages} do not scroll sideways at 320 px, and no text on them is cut off`, async ({
		page,
	}) => {
		await page.setViewportSize(MOBILE_VIEWPORT);
		for (const path of paths()) {
			await page.goto(path);
			await expectNoHorizontalScroll(page, path);
			await expectNoTextCutOff(page, path);
		}
	});
}

/** The heading of the site-designed 404 page. */
export const NOT_FOUND_HEADING = "ไม่พบหน้าที่คุณต้องการ";

/** The 404 page's sentence under its H1, unchanged since Feature 003 (#52). */
export const NOT_FOUND_SENTENCE = "ที่อยู่นี้อาจพิมพ์ไม่ถูกต้อง หรือหน้านี้อาจถูกย้ายหรือนำออกแล้ว";

/**
 * Everything the 404 page's main content gives assistive technology, in order (Feature 015 #435;
 * spec #432 "The 404 page", decisions 5, 6 and 11): the label "ขออภัย", whose slashes the label's
 * CSS adds (#433 comment 7123324643), the H1, the sentence, the site's search pill named
 * "ค้นหาในเว็บไซต์" with its button "ค้นหา", and the links to the Homepage and to /contact. It
 * names neither the address nor why it is not available, so every 404 reads the same: an unknown
 * address and a draft, unpublished or trashed entry's (`03` §17).
 */
export const NOT_FOUND_CONTENT = `- main:
  - paragraph: /ขออภัย/
  - heading "${NOT_FOUND_HEADING}" [level=1]
  - paragraph: ${NOT_FOUND_SENTENCE}
  - search "ค้นหาในเว็บไซต์":
    - text: ค้นหาในเว็บไซต์
    - searchbox "ค้นหาในเว็บไซต์"
    - button "ค้นหา"
  - list:
    - listitem:
      - link "กลับไปหน้าแรก":
        - /url: /
    - listitem:
      - link "ติดต่อเรา":
        - /url: /contact`;

/** The site title shown while the native site settings name none (src/lib/site-identity.ts). */
export const DEFAULT_SITE_TITLE = "สำนักงานสาธารณสุขอำเภอสอง";

const THAI_MONTHS = [
	"ม.ค.",
	"ก.พ.",
	"มี.ค.",
	"เม.ย.",
	"พ.ค.",
	"มิ.ย.",
	"ก.ค.",
	"ส.ค.",
	"ก.ย.",
	"ต.ค.",
	"พ.ย.",
	"ธ.ค.",
];

/** A stored instant as citizens read it: the Bangkok (UTC+7) day with the Buddhist Era year. */
export function thaiDate(iso: string): string {
	const bangkok = new Date(Date.parse(iso) + 7 * 60 * 60 * 1000);
	return `${bangkok.getUTCDate()} ${THAI_MONTHS[bangkok.getUTCMonth()]} ${bangkok.getUTCFullYear() + 543}`;
}

/**
 * Fail unless `path` answers the site 404 page with status 404, its main content the same for every
 * missing page (`NOT_FOUND_CONTENT`), so nothing on it tells an unknown address from a draft, an
 * unpublished or a trashed entry's. The request carries the songhealth-unknown- referrer every test
 * request does (playwright.config.ts), so the miss counts as the tests' even where `path` cannot
 * carry the mark.
 */
export async function expectSiteNotFound(page: Page, path: string, label: string): Promise<void> {
	const response = await page.goto(path);
	expect(response?.status(), `${label} must answer 404`).toBe(404);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(NOT_FOUND_HEADING);
	expect(
		await page.getByRole("main").ariaSnapshot(),
		`${label}: the 404 page's words, the same for every missing page`,
	).toBe(NOT_FOUND_CONTENT);
}

/** The name of the site's search pill and of its field (spec #432 "The search pill"). */
const SEARCH_NAME = "ค้นหาในเว็บไซต์";

/**
 * The site's search pill in the page's main content (SearchPill: /search, the 404 page): its
 * search landmark, field, button and icons.
 */
export function searchPill(page: Page) {
	const form = page.getByRole("main").getByRole("search", { name: SEARCH_NAME });
	const button = form.getByRole("button", { name: "ค้นหา", exact: true });
	return {
		form,
		field: form.getByRole("searchbox", { name: SEARCH_NAME }),
		button,
		icon: form.locator(":scope > svg.lucide-search"),
		arrow: button.locator("svg.lucide-arrow-right"),
	};
}

/**
 * The focus rings of the site's search pill in the page's main content (Product Owner,
 * 2026-11-24: #436 comment 7135305142, option A): with focus on its field, the field's own ring
 * and the pill's; then, one Tab on, the button's own ring and the pill's. A ring is its colour,
 * width and offset as the browser computes them, or "none".
 */
export async function searchPillRings(page: Page) {
	const pill = searchPill(page);
	const ring = async (part: Locator) =>
		(await part.count()) === 1
			? await part.evaluate((element) => {
					const style = getComputedStyle(element);
					return style.outlineStyle === "none"
						? "none"
						: {
								colour: style.outlineColor,
								width: style.outlineWidth,
								offset: style.outlineOffset,
							};
				})
			: "missing";
	await pill.field.focus();
	const field = { field: await ring(pill.field), pill: await ring(pill.form) };
	await page.keyboard.press("Tab");
	const button = { button: await ring(pill.button), pill: await ring(pill.form) };
	return { field, button };
}

/**
 * Whether `part` keeps an edge under forced colours, where its ground and its shadow are gone: a
 * solid or dashed border of 1 px or more in a colour that shows on the page (#383), "missing" for a
 * part the page does not show once.
 */
export async function keepsEdge(part: Locator): Promise<boolean | "missing"> {
	if ((await part.count()) !== 1) return "missing";
	return part.evaluate((element) => {
		const { borderTopWidth, borderTopStyle, borderTopColor } = getComputedStyle(element);
		const ground = getComputedStyle(document.body).backgroundColor;
		return (
			Number.parseFloat(borderTopWidth) >= 1 &&
			/^(solid|dashed)$/.test(borderTopStyle) &&
			!/^rgba.*, 0\)$/.test(borderTopColor) &&
			borderTopColor !== ground
		);
	});
}

/** `part`'s box, or undefined where the page does not show it once. */
export async function shownBox(part: Locator) {
	return (await part.count()) === 1 && (await part.isVisible())
		? ((await part.boundingBox()) ?? undefined)
		: undefined;
}

/** Wait until the page shows another address than `from`, its path and query, for 2 s at most. */
const addressLeaves = (page: Page, from: string) =>
	page
		.waitForURL(({ pathname, search }) => pathname + search !== from, { timeout: 2_000 })
		.catch(() => undefined);

/** The address the page shows now, its path and query. */
export const shownAddress = (page: Page) => {
	const url = new URL(page.url());
	return `${url.pathname}${url.search}`;
};

/**
 * What lies over `field`'s lower edge in the page's main content and outside the field, each part
 * named by its tag and its first words: nothing on a page whose field has nothing over its edge
 * (/search before a search, the 404 page). "no field" where the page has none.
 */
export async function partsOverFieldEdge(page: Page, field: Locator) {
	return (await field.count()) === 1
		? page.getByRole("main").evaluate(
				(main, fieldElement) => {
					const edge = fieldElement.getBoundingClientRect().bottom;
					return [...main.querySelectorAll("*")]
						.filter((part) => !fieldElement.contains(part))
						.filter((part) => {
							const box = part.getBoundingClientRect();
							return box.width * box.height > 0 && box.top < edge - 0.5;
						})
						.map((part) => `<${part.localName}> ${part.textContent?.trim().slice(0, 30)}`);
				},
				await field.elementHandle(),
			)
		: "no field";
}

/**
 * Fail unless `links`, links on the deep field, are `surface-base` words, semibold, at label size
 * and underlined, each with a 16 px `arrow-right` after its words and 44 px high, keeping their
 * colour under the pointer; and the first two sit 24 px apart on one row or, where they wrap, 4 px
 * apart one under the other, as `rows` states at each viewport. These are the
 * 404 page's links (Feature 015 #435; spec #432 "The 404 page"). The viewport ends at the last of
 * `rows`.
 */
export async function expectFieldLinks(
	page: Page,
	links: Array<[label: string, link: Locator]>,
	rows: Array<[viewport: { width: number; height: number }, row: "one row" | "two rows"]>,
): Promise<void> {
	const white = await tokenColor(page, "surface-base");
	for (const [label, link] of links) {
		await expect(link, label).toHaveCSS("color", white);
		await expect(link, label).toHaveCSS("font-weight", "600");
		await expect(link, label).toHaveCSS("font-size", "14px");
		await expect(link, label).toHaveCSS("text-decoration-line", "underline");
		const box = await boxOf(link, label);
		expect(box.height, `${label} is 44 px high`).toBeCloseTo(44, 0);
		const arrow = link.locator("svg.lucide-arrow-right");
		const arrowBox = await boxOf(arrow, `${label}'s arrow`);
		expect([arrowBox.width, arrowBox.height], `${label}'s arrow is 16 px`).toEqual([16, 16]);
		const words = await link.evaluate((element) => {
			const range = document.createRange();
			range.selectNodeContents(element.firstChild!);
			return range.getBoundingClientRect().right;
		});
		expect(arrowBox.x, `${label}'s arrow follows its words`).toBeGreaterThanOrEqual(words);
		await link.hover();
		await expect(link, `${label} under the pointer`).toHaveCSS("color", white);
	}

	const [[, first], [, second]] = links as [[string, Locator], [string, Locator]];
	for (const [viewport, row] of rows) {
		await page.setViewportSize(viewport);
		const at = `at ${viewport.width} px`;
		const [one, two] = [await boxOf(first, "the first link"), await boxOf(second, "the second")];
		if (row === "one row") {
			expect(two.y, `the links on one row ${at}`).toBeCloseTo(one.y, 0);
			expect(two.x - (one.x + one.width), `24 px apart across ${at}`).toBeCloseTo(24, 0);
		} else {
			expect(two.x, `the second link under the first ${at}`).toBeCloseTo(one.x, 0);
			expect(two.y - (one.y + one.height), `4 px apart down ${at}`).toBeCloseTo(4, 0);
		}
	}
}

/**
 * Fail unless the breadcrumb links to `links` ([label, address] pairs, root first) and then names
 * the current page `current` as text.
 */
export async function expectBreadcrumb(
	page: Page,
	links: ReadonlyArray<readonly [label: string, href: string]>,
	current: string,
): Promise<void> {
	const breadcrumb = page.getByRole("navigation", { name: "เส้นทางนำทาง" });
	const crumbs = breadcrumb.getByRole("link");
	await expect(crumbs).toHaveText(links.map(([label]) => label));
	for (const [index, [label, href]] of links.entries()) {
		await expect(crumbs.nth(index), `the ${label} crumb`).toHaveAttribute("href", href);
	}
	await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText(current);
}

/** The breadcrumb's root crumb, the Homepage. */
export const HOME_CRUMB = ["หน้าแรก", "/"] as const;

/** `/search` with `params` in its address, or without a query string when there are none. */
export const searchPath = (params: Record<string, string>) =>
	Object.keys(params).length === 0 ? "/search" : `/search?${new URLSearchParams(params)}`;

/**
 * Each main-navigation section's crumb, which follows หน้าแรก on every page inside the section but
 * its landing page, where the breadcrumb ends at the section itself.
 */
export const SECTION_CRUMBS = {
	about: ["เกี่ยวกับเรา", "/about"],
	news: ["ข่าวสาร", "/news"],
	services: ["บริการประชาชน", "/services"],
	health: ["ข้อมูลสุขภาพ", "/health"],
	documents: ["เอกสารเผยแพร่", "/documents"],
	ita: ["ITA", "/ita"],
} as const;

/**
 * Fail unless the page is an About sub-page at `path`: the main navigation marks เกี่ยวกับเรา as its
 * section, the breadcrumb leads through it to `current`, and the canonical address is `path`.
 */
export async function expectAboutSubpage(page: Page, path: string, current: string): Promise<void> {
	await expect(menuEntry(page, "เกี่ยวกับเรา")).toHaveAttribute("aria-current", "true");
	await expectBreadcrumb(page, [HOME_CRUMB, SECTION_CRUMBS.about], current);
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		"href",
		`${new URL(page.url()).origin}${path}`,
	);
}

/**
 * Fail unless `image` is visible and its file has loaded. A lazy image starts loading only as it
 * nears the viewport, which can be after the page's load event, so the check scrolls to it and
 * waits for it: on a long page it would otherwise never load (#244 retro).
 */
export async function expectImageLoaded(image: Locator, label: string): Promise<void> {
	await expect(image, label).toBeVisible();
	await image.scrollIntoViewIfNeeded();
	await expect
		.poll(
			() =>
				image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0),
			{ message: `${label} loads` },
		)
		.toBe(true);
	// The picture asks for about the width of its box (CODING_STANDARDS "Public pages": "a `sizes`
	// that matches their box"; #247 retro: a tile asked for a third of its row's width).
	const asked = await image.evaluate((element: HTMLImageElement) => {
		const sizes = element.getAttribute("sizes");
		if (!sizes) return undefined;
		const px = (length: string) => {
			const value = Number.parseFloat(length);
			if (length.endsWith("vw")) return (value * window.innerWidth) / 100;
			if (length.endsWith("rem")) {
				return value * Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
			}
			return value;
		};
		for (const entry of sizes.split(",").map((part) => part.trim())) {
			const conditional = /^(\(.*\))\s+(\S+)$/.exec(entry);
			if (!conditional) return { asked: px(entry), box: element.getBoundingClientRect().width };
			if (window.matchMedia(conditional[1]).matches) {
				return { asked: px(conditional[2]), box: element.getBoundingClientRect().width };
			}
		}
		return undefined;
	});
	if (asked) {
		const share = asked.asked / asked.box;
		expect(
			share,
			`${label}: its sizes asks for ${Math.round(asked.asked)} px in a ${Math.round(asked.box)} px box`,
		).toBeGreaterThanOrEqual(0.75);
		expect(
			share,
			`${label}: its sizes asks for ${Math.round(asked.asked)} px in a ${Math.round(asked.box)} px box`,
		).toBeLessThanOrEqual(1.5);
	}
}

/**
 * Fail unless `image` has loaded and shows its whole picture undistorted: the part of the picture
 * in view keeps the picture's own aspect ratio, so no edge is cropped and nothing is stretched
 * (spec #144 "Testing Decisions": a picture's rendered aspect ratio against its natural one). That
 * part follows from the image's content box and its `object-fit`, which scales the picture in the
 * box and crops what overflows it. Returns the size the picture shows at, in CSS px.
 */
export async function expectPictureWhole(
	image: Locator,
	label: string,
): Promise<{ width: number; height: number }> {
	await expectImageLoaded(image, label);
	const shown = await image.evaluate((element: HTMLImageElement) => {
		const style = getComputedStyle(element);
		const box = element.getBoundingClientRect();
		const inset = (side: string) =>
			Number.parseFloat(style.getPropertyValue(`padding-${side}`)) +
			Number.parseFloat(style.getPropertyValue(`border-${side}-width`));
		const width = box.width - inset("left") - inset("right");
		const height = box.height - inset("top") - inset("bottom");
		const [natural, naturalHeight] = [element.naturalWidth, element.naturalHeight];
		const contain = Math.min(width / natural, height / naturalHeight);
		const cover = Math.max(width / natural, height / naturalHeight);
		const [x, y] = {
			contain: [contain, contain],
			cover: [cover, cover],
			none: [1, 1],
			"scale-down": [Math.min(1, contain), Math.min(1, contain)],
		}[style.objectFit] ?? [width / natural, height / naturalHeight];
		const inView = {
			width: Math.min(natural * x, width),
			height: Math.min(naturalHeight * y, height),
		};
		return { natural: natural / naturalHeight, rendered: inView.width / inView.height, ...inView };
	});
	expect(shown.rendered, `${label}: the aspect ratio it shows at is its own`).toBeCloseTo(
		shown.natural,
		2,
	);
	return { width: shown.width, height: shown.height };
}

/** A JPEG of `size`, which Chromium writes on `page`. */
export async function canvasJpeg(
	page: Page,
	size: { width: number; height: number },
): Promise<Buffer> {
	const base64 = await page.evaluate(({ width, height }) => {
		const canvas = document.createElement("canvas");
		Object.assign(canvas, { width, height });
		canvas.getContext("2d")!.fillRect(0, 0, width, height / 2);
		return canvas.toDataURL("image/jpeg").split(",")[1];
	}, size);
	return Buffer.from(base64, "base64");
}

/**
 * `jpeg` with fill bytes before its first marker, which the format allows (ITU-T T.81 B.1.1.2) and
 * browsers read, but EmDash's reader does not, so the upload records no size (emdash 1.1.0
 * src/media/placeholder.ts `readDimensions`, which gives none where image-size throws).
 */
export const unsizedPhoto = (jpeg: Buffer) =>
	Buffer.concat([jpeg.subarray(0, 2), Buffer.alloc(3, 0xff), jpeg.subarray(2)]);

/**
 * Fail unless `image` shows its whole picture undistorted (expectPictureWhole) and fills its own
 * box with it, so nothing of the box shows beside the picture: neither what is behind the box nor
 * a dominant colour EmDash's Image paints as the image's background (docs/agents/emdash-1.1.0.md
 * "Media", which also says its blurhash placeholder does not show). Returns the size the picture
 * shows at, in CSS px.
 */
export async function expectPictureFillsBox(
	image: Locator,
	label: string,
): Promise<{ width: number; height: number }> {
	const shown = await expectPictureWhole(image, label);
	const box = (await image.boundingBox())!;
	expect(
		Math.abs(box.width - shown.width) + Math.abs(box.height - shown.height),
		`${label}: the picture fills its box`,
	).toBeLessThan(1);
	return shown;
}

/** A focal point off a picture's middle, as an image field's value carries one. */
export const OFF_CENTRE_FOCAL_POINT = { focalX: 0.25, focalY: 0.75 };

/** The `object-position` of a picture cropped around OFF_CENTRE_FOCAL_POINT. */
export const OFF_CENTRE_CROP = "25% 75%";

/**
 * Fail unless `picture` covers its box and keeps `position` of itself in view, its computed
 * `object-position`: OFF_CENTRE_CROP with OFF_CENTRE_FOCAL_POINT, and without a focal point the
 * picture's middle, "50% 50%", or a portrait's top, "50% 0%" (docs/design/DESIGN.md §7.3).
 */
export async function expectCrop(picture: Locator, position: string, label: string): Promise<void> {
	await expect(picture, `${label} covers its box`).toHaveCSS("object-fit", "cover");
	await expect(picture, `${label}: the point its crop keeps in view`).toHaveCSS(
		"object-position",
		position,
	);
}

/**
 * The ancestors of `target` that cut into its focus ring, or into the ring an ancestor draws around
 * it: each one that clips its content where the outline lies, the ringed element's box widened by
 * the outline's offset and width.
 */
function focusRingClippers(target: Locator): Promise<string[]> {
	return target.evaluate((focused) => {
		// The ring that shows for the element: its own, else the nearest ancestor's that draws one
		// around it, as the search pill does for its field.
		let element: Element = focused;
		for (let part: Element | null = focused; part !== null; part = part.parentElement) {
			if (getComputedStyle(part).outlineStyle !== "none") {
				element = part;
				break;
			}
		}
		const style = getComputedStyle(element);
		const reach = Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth);
		const ring = element.getBoundingClientRect();
		const clippers: string[] = [];
		for (let parent = element.parentElement; parent; parent = parent.parentElement) {
			const { overflowX, overflowY } = getComputedStyle(parent);
			if (overflowX === "visible" && overflowY === "visible") continue;
			const box = parent.getBoundingClientRect();
			const cut =
				(overflowX !== "visible" &&
					(ring.left - reach < box.left || ring.right + reach > box.right)) ||
				(overflowY !== "visible" &&
					(ring.top - reach < box.top || ring.bottom + reach > box.bottom));
			if (cut) clippers.push(`<${parent.tagName.toLowerCase()} class="${parent.className}">`);
		}
		return clippers;
	});
}

/**
 * Fail unless `target` shows a focus ring once it has focus and the ring is drawn whole: no
 * ancestor that clips its content cuts into the outline.
 */
export async function expectFocusRingWhole(target: Locator, label: string): Promise<void> {
	await target.focus();
	await expect(target, `${label}: a focus ring`).not.toHaveCSS("outline-style", "none");
	await expect(target, `${label}: a focus ring`).toHaveCSS("outline-width", "3px");
	expect(await focusRingClippers(target), `${label}: what cuts into the focus ring`).toEqual([]);
}

/**
 * The other texts of `main` that the focus ring of `link` runs through: each one with a line that
 * meets, by over half a pixel, the band between the ring's inner and outer edge. A line counts no
 * higher than its line height, which Mitr's own box of a line is. The breadcrumb's links are left
 * out: on a phone the page's own name can lie on the line right under them (Breadcrumb).
 */
function textsUnderRing(link: Locator): Promise<string[]> {
	return link.evaluate((element) => {
		if (element.closest("nav")) return [];
		const style = getComputedStyle(element);
		const offset = Number.parseFloat(style.outlineOffset);
		const box = element.getBoundingClientRect();
		const grown = (by: number) => ({
			left: box.left - by,
			top: box.top - by,
			right: box.right + by,
			bottom: box.bottom + by,
		});
		const inner = grown(offset);
		const outer = grown(offset + Number.parseFloat(style.outlineWidth));
		const crossed = new Set<string>();
		const texts = document.createTreeWalker(
			element.closest("main")!,
			NodeFilter.SHOW_TEXT,
			(text) =>
				text.textContent!.trim() === "" ||
				element.contains(text) ||
				text.parentElement!.closest(".sr-only")
					? NodeFilter.FILTER_REJECT
					: NodeFilter.FILTER_ACCEPT,
		);
		for (let text = texts.nextNode(); text; text = texts.nextNode()) {
			const words = text.textContent!;
			const range = document.createRange();
			range.setStart(text, words.length - words.trimStart().length);
			range.setEnd(text, words.trimEnd().length);
			const height = Number.parseFloat(getComputedStyle(text.parentElement!).lineHeight);
			for (const { left, right, top, bottom } of range.getClientRects()) {
				const over = Math.max(0, (bottom - top - height) / 2);
				const line = { left, right, top: top + over, bottom: bottom - over };
				const meets =
					Math.min(line.right, outer.right) - Math.max(line.left, outer.left) > 0.5 &&
					Math.min(line.bottom, outer.bottom) - Math.max(line.top, outer.top) > 0.5;
				const within =
					line.left > inner.left - 0.5 &&
					line.right < inner.right + 0.5 &&
					line.top > inner.top - 0.5 &&
					line.bottom < inner.bottom + 0.5;
				if (meets && !within) crossed.add(words.trim().slice(0, 40));
			}
		}
		return [...crossed];
	});
}

/** `part`'s box in the window as the page is laid out and scrolled now, once it shows. */
export async function boxOf(part: Locator, label: string) {
	await expect(part, label).toBeVisible();
	return (await part.boundingBox())!;
}

/**
 * Press the page at `point` once the point lies on `target` or on something inside it, so a press
 * meant for a part cannot land beside it, on a rounded corner's outside or another element, and
 * pass for one that opened nothing (#315 retro). `target` is what takes the press: where a card's
 * link covers its picture or title, the link or the card, not the part under it.
 */
export async function pressInside(
	page: Page,
	target: Locator,
	point: { x: number; y: number },
	label: string,
) {
	const inside = await target.evaluate((element, { x, y }) => {
		const hit = document.elementFromPoint(x, y);
		return hit !== null && element.contains(hit);
	}, point);
	expect(inside, `${label}: the point lies on it`).toBe(true);
	await page.mouse.click(point.x, point.y);
}

/**
 * Press `card`'s lower right corner, 4 px inside its rounding, which is read from the card or the
 * part of it that fills the corner: a fixed distance that suits one card's radius lies outside a
 * rounder one's (#695 retro: 8 px in, under a radius of 28 px, pressed nothing).
 */
export async function pressLowerCorner(page: Page, card: Locator, label: string) {
	await expect(card, label).toBeVisible();
	const point = await card.evaluate((element) => {
		// The corner in the window's middle: a card can be taller than the window.
		const below = element.getBoundingClientRect().bottom - innerHeight / 2;
		window.scrollBy({ top: below, behavior: "instant" });
		const { right, bottom, width, height } = element.getBoundingClientRect();
		let radius = 0;
		for (const part of [element, ...element.querySelectorAll("*")]) {
			const box = part.getBoundingClientRect();
			if (Math.abs(box.right - right) > 1 || Math.abs(box.bottom - bottom) > 1) continue;
			const drawn = Number.parseFloat(getComputedStyle(part).borderBottomRightRadius);
			radius = Math.max(radius, Math.min(drawn, box.width / 2, box.height / 2));
		}
		// Where the corner's arc crosses its diagonal, then 4 px further in.
		const inset = radius * (1 - Math.SQRT1_2) + 4;
		return { x: right - Math.min(inset, width / 2), y: bottom - Math.min(inset, height / 2) };
	});
	await pressInside(page, card, point, `${label}, its lower corner`);
}

/** The text styles of `part` as the page is laid out now. */
export function textStyle(part: Locator) {
	return part.evaluate((element) => {
		const style = getComputedStyle(element);
		return {
			size: parseFloat(style.fontSize),
			weight: style.fontWeight,
			colour: style.color,
			underline: style.textDecorationLine.includes("underline"),
		};
	});
}

/**
 * The white surface of a row that moves inside its place under the pointer (a search
 * result's row), found by its test id: its left edge and its shadow as `rowShadow`
 * reads it, so a surface with no shadow reads as neither `card` nor `deep` (#342 retro); or nothing
 * when the row has no such surface.
 */
export async function movingSurface(row: Locator, testId: string) {
	const surface = row.getByTestId(testId);
	if ((await surface.count()) === 0) return undefined;
	return {
		x: await surface.evaluate((element) => Math.round(element.getBoundingClientRect().x)),
		shadow: await rowShadow(surface),
	};
}

/**
 * Point at `row`'s left edge, where a moved row leaves a strip, once it has come in, and wait out
 * the 0.3 s move: the row's resting left edge and the point.
 */
export async function pointAtRowEdge(page: Page, row: Locator) {
	await row.scrollIntoViewIfNeeded();
	await expect.poll(() => shownOpacity(row), { message: "the row has come in" }).toBe(1);
	const place = await boxOf(row, "the row's place");
	const edge = { x: place.x + 3, y: place.y + place.height / 2 };
	await page.mouse.move(edge.x, edge.y);
	await page.waitForTimeout(500);
	return { x: Math.round(place.x), edge };
}

/**
 * Whether a row's one link covers the whole row (`LinkRow`, `DateTileRow`), as the page is laid out
 * now.
 */
export const linkCoversRow = (row: Locator) =>
	row.evaluate((article) => {
		const link = article.querySelector("a")?.getBoundingClientRect();
		const box = article.getBoundingClientRect();
		return (
			!!link &&
			(["x", "y", "width", "height"] as const).every((side) => Math.abs(link[side] - box[side]) < 1)
		);
	});

/**
 * The longest title the office has published, in characters: a MOIT's (spec #392 "Measured in the
 * prototype"), the length a suite's long-title fixture takes.
 */
export const PUBLISHED_TITLE_LENGTH = 175;

/** A row's shadow as the page is now: the `deep` one under the pointer, else the `card` one. */
export function rowShadow(row: Locator) {
	return row.evaluate((article) => {
		const shadow = getComputedStyle(article).boxShadow;
		return shadow.includes("0px 30px 60px -20px")
			? "deep"
			: shadow.includes("0px 10px 15px")
				? "card"
				: shadow;
	});
}

/** A line of a row's tile: an icon by its Lucide name ("file-text"), or the words it shows. */
interface RowTileLine {
	line: string;
	colour: string;
	/** An icon's width, or the words' font size, in px. */
	size: number;
	/** The words' weight; none for an icon. */
	weight?: string;
}

/**
 * How a row's tile looks (src/components/RowTile.astro): hidden from assistive technology, its
 * ground's colour and image, its edge ("none", or the width, style and colour its four sides
 * share), and each of its lines in order, "no tile" without one. An Announcement's date tile holds
 * its lines in a `time`, so they are read there.
 */
export async function rowTileLook(tile: Locator) {
	if ((await tile.count()) !== 1) return "no tile";
	return tile.evaluate((element) => {
		const style = getComputedStyle(element);
		// A side of no width shows nothing, whatever style the preflight gives it.
		const sides = ["top", "right", "bottom", "left"].map((side) => {
			const [width, kind, colour] = ["width", "style", "color"].map((part) =>
				style.getPropertyValue(`border-${side}-${part}`),
			);
			return kind === "none" || Number.parseFloat(width ?? "0") === 0
				? "none"
				: `${width} ${kind} ${colour}`;
		});
		const time = element.children.length === 1 ? element.querySelector(":scope > time") : null;
		const lines = [...(time ?? element).children].map((child): RowTileLine => {
			const read = getComputedStyle(child);
			if (child.tagName.toLowerCase() === "svg") {
				const name = [...child.classList].find((word) => /^lucide-(?!icon$)/.test(word));
				return {
					line: name?.slice("lucide-".length) ?? "an icon",
					colour: read.color,
					size: Math.round(child.getBoundingClientRect().width),
				};
			}
			return {
				line: child.textContent?.trim() ?? "",
				colour: read.color,
				size: Number.parseFloat(read.fontSize),
				weight: read.fontWeight,
			};
		});
		return {
			decorative: element.closest('[aria-hidden="true"]') !== null,
			ground: [style.backgroundColor, style.backgroundImage],
			edge: new Set(sides).size === 1 ? sides[0] : sides.join(" / "),
			lines,
		};
	});
}

/** A line of a tile as a test expects it: its words or icon, size, weight and colour's token. */
interface ExpectedTileLine {
	line: string;
	token: "brand-primary" | "brand-dark" | "text-secondary";
	size: number;
	weight?: string;
}

/** `lines` as rowTileLook reads them, each in its token's colour. */
const tileLinesIn = (page: Page, lines: readonly ExpectedTileLine[]) =>
	Promise.all(
		lines.map(async ({ token, ...line }) => ({ ...line, colour: await tokenColor(page, token) })),
	);

/**
 * The light row tile as spec #417 sets it ("The light row tile", P1 A): hidden from assistive
 * technology, on flat `surface-soft` without an edge, with `lines` in order, each in its token: the
 * icon `brand-primary`, the file's type `brand-dark`.
 */
export async function lightRowTile(page: Page, lines: readonly ExpectedTileLine[]) {
	return {
		decorative: true,
		ground: [await tokenColor(page, "surface-soft"), "none"],
		edge: "none",
		lines: await tileLinesIn(page, lines),
	};
}

/** A date-tile row's tile as DESIGN.md §7.3 has it, for the date `shown`. */
export async function dateTile(page: Page, shown: string, closed = false) {
	const [day = "", ...monthAndYear] = shown.split(" ");
	const colour = (name: string) => tokenColor(page, name);
	return {
		decorative: false,
		ground: [await colour(closed ? "surface-base" : "surface-soft"), "none"],
		edge: `1px solid ${await colour(closed ? "border-default" : "surface-soft")}`,
		lines: [
			{ line: day, colour: await colour("brand-dark"), size: 22, weight: "600" },
			{
				line: monthAndYear.join(" "),
				colour: await colour("text-primary"),
				size: 12,
				weight: "400",
			},
		],
	};
}

/**
 * How `row`, a date-tile row (DateTileRow.astro), lies as the page is laid out now, read in one
 * pass: the space inside it, its tile, the tile's space from the words, the title and what its
 * column leaves free, and where its `type` and its state stand.
 */
export function dateTileRowLies(row: Locator, type: string | undefined) {
	return row.evaluate((article, type) => {
		const px = (length: number) => Math.round(length);
		const boxOf = (part: Element | null | undefined) => part?.getBoundingClientRect();
		const place = article.getBoundingClientRect();
		const tile = boxOf(article.querySelector("time")?.parentElement);
		const title = boxOf(article.querySelector("h2, h3, h4"));
		const paragraphs = [...article.querySelectorAll("p")];
		const typeBox = boxOf(paragraphs.find((part) => part.textContent.trim() === type));
		const words = boxOf(article.querySelector("h2, h3, h4")?.parentElement);
		const state = boxOf(
			paragraphs.find((part) => /เปิดอยู่|ยังไม่เปิด|ปิดแล้ว/.test(part.textContent)),
		);
		if (!tile || !title || !words) return "no tile or title";
		const { paddingTop, paddingRight } = getComputedStyle(article);
		const radius = getComputedStyle(article.querySelector("time")!.parentElement!).borderRadius;
		return {
			inside: [paddingTop, paddingRight, `${px(tile.left - place.left)}px`],
			tile: [px(tile.width), px(tile.height), radius],
			middle: Math.abs(tile.top + tile.height / 2 - (place.top + place.height / 2)) <= 1,
			toWords: px(title.left - tile.right),
			// What the row keeps at the right of the title's column.
			kept: px(place.right - parseFloat(paddingRight) - words.right),
			type: !typeBox
				? "none"
				: typeBox.left >= title.right
					? {
							right: [px(typeBox.width), px(typeBox.left - title.right)],
							middle:
								Math.abs(typeBox.top + typeBox.height / 2 - (place.top + place.height / 2)) <= 1,
						}
					: { over: px(title.top - typeBox.bottom), start: px(typeBox.left - title.left) },
			state: state ? px(state.top - title.bottom) : "none",
		};
	}, type);
}

/** The same as DESIGN.md §7.3 has it, for a row with the parts named. */
export function dateTileRowLiesAsSpecified(
	width: number,
	{ type, state }: { type: boolean; state: boolean },
): unknown {
	const wide = width >= 768;
	return {
		inside: wide ? ["16px", "24px", "24px"] : ["14px", "16px", "16px"],
		tile: [60, 60, "16px"],
		middle: true,
		toWords: wide ? 20 : 16,
		kept: wide && type ? 160 : 0,
		type: !type ? "none" : wide ? { right: [128, 32], middle: true } : { over: 2, start: 0 },
		state: state ? 6 : "none",
	};
}

/**
 * How the date-tile rows of `items` answer the pointer and the keyboard's focus (DESIGN.md §7.3),
 * with reduced motion preferred and with motion allowed: `seen` beside `expected`, by motion and
 * row. `open` opens the page, and an item's `row` may wait for its reveal. A row whose focus ring
 * is not whole fails here.
 */
export async function dateTileRowAnswers(
	page: Page,
	open: () => Promise<unknown>,
	items: readonly { name: string; row: Locator }[],
) {
	const none = "rgba(0, 0, 0, 0)";
	const read = async (row: Locator) => {
		const heading = row.getByRole("heading");
		return {
			ground: await row.evaluate((article) => getComputedStyle(article).backgroundColor),
			underlined:
				(await textStyle(heading)).underline &&
				(await heading.evaluate((title) => {
					const { textDecorationThickness, textUnderlineOffset } = getComputedStyle(title);
					return `${textDecorationThickness}, ${textUnderlineOffset} off`;
				})),
			place: await row.evaluate((article) => {
				const { x, y } = article.getBoundingClientRect();
				return [Math.round(x), Math.round(y)];
			}),
		};
	};
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const motion of ["reduce", "no-preference"] as const) {
		await page.emulateMedia({ reducedMotion: motion });
		await open();
		const tint = await tokenColor(page, "bg-page");
		for (const { name, row } of items) {
			const link = row.getByRole("link");
			await page.mouse.move(0, 0);
			await row.evaluate((article) => article.scrollIntoView({ block: "center" }));
			await expect.poll(() => shownOpacity(row), { message: `${name} has come in` }).toBe(1);
			const rest = await read(row);
			await row.hover();
			await page.waitForTimeout(400);
			const pointed = await read(row);
			await page.mouse.move(0, 0);
			await page.waitForTimeout(400);
			const left = await read(row);
			// A key first: after a press, a script's focus is not the keyboard's.
			await page.keyboard.press("Tab");
			await expectFocusRingWhole(link, name);
			await page.waitForTimeout(400);
			const focused = await read(row);
			const ring = await link.evaluate((element) => {
				const { outlineOffset, borderTopLeftRadius } = getComputedStyle(element);
				return [outlineOffset, borderTopLeftRadius];
			});
			await link.blur();
			const { place } = rest;
			seen[`${name}, motion: ${motion}`] = { rest, pointed, left, focused, ring };
			expected[`${name}, motion: ${motion}`] = {
				rest: { ground: none, underlined: false, place },
				pointed: { ground: tint, underlined: "2px, 4px off", place },
				left: { ground: none, underlined: false, place },
				focused: { ground: tint, underlined: "2px, 4px off", place },
				ring: ["-3px", "24px"],
			};
		}
	}
	return { seen, expected };
}

/** A date-tile row's tile: the parent of its first `time`. */
export const announcementDateTileOf = (row: Locator) =>
	row.locator("time").first().locator("xpath=..");

/** The file tile's lines (FileTile.astro): file-text over the file's type, or "ไฟล์". */
export const fileTileLines = (type: string) =>
	[
		{ line: "file-text", token: "brand-primary", size: 24 },
		{ line: type, token: "brand-dark", size: 13, weight: "600" },
	] as const satisfies readonly ExpectedTileLine[];

/** A row's tile's width, height and corner radius at the window's width, "no tile" without one. */
async function rowTileShape(tile: Locator) {
	if ((await tile.count()) !== 1) return "no tile";
	return tile.evaluate((element) => {
		const box = element.getBoundingClientRect();
		return [
			Math.round(box.width),
			Math.round(box.height),
			getComputedStyle(element).borderTopLeftRadius,
		];
	});
}

/**
 * A row's tile's shape at `width` (RowTile.astro): 68 px with radius 14 below `sm`, 92 px with
 * radius 18 from `sm`.
 */
export const rowTileShapeAt = (width: number) =>
	width >= 640 ? [92, 92, "18px"] : [68, 68, "14px"];

/** The widths spec #417's acceptance reads a row's tile at: each side of `sm` and `lg`, wide. */
const ROW_TILE_WIDTHS = [320, 639, 640, 1023, 1024, 1440];

/**
 * A row's tile's shape (rowTileShape) at each of ROW_TILE_WIDTHS, the window's height 900, then
 * the window back at its size, for a test that reads the rest of its row at one width.
 */
export async function rowTileShapeAcross(tile: Locator) {
	const page = tile.page();
	const size = page.viewportSize();
	const seen: Record<number, unknown> = {};
	for (const width of ROW_TILE_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = await rowTileShape(tile);
	}
	if (size) await page.setViewportSize(size);
	return seen;
}

/** rowTileShapeAcross as RowTile.astro specifies it (rowTileShapeAt at each width). */
export const rowTileShapeAcrossAsSpecified = () =>
	Object.fromEntries(ROW_TILE_WIDTHS.map((width) => [width, rowTileShapeAt(width)]));

/**
 * A row's light tile at rest, with the pointer on the tile's middle (so on its row too) and with
 * `link` focused (the pointer away), each as rowTileLook reads it: the tile stays as it is under
 * both (spec #417 decision 3). The pointer moves to the tile's place rather than hovering it, since
 * on a search result's row the row's link lies over the tile.
 */
export async function rowTileStates(tile: Locator, link: Locator) {
	const rest = await rowTileLook(tile);
	const box = await boxOf(tile, "the tile");
	await tile.page().mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	const pointed = await rowTileLook(tile);
	await tile.page().mouse.move(0, 0);
	await link.focus();
	const focused = await rowTileLook(tile);
	await link.blur();
	return { rest, pointer: pointed, focus: focused };
}

/** What rowTileStates reads of a light tile with `lines` (lightRowTile). */
export async function lightRowTileStates(page: Page, lines: readonly ExpectedTileLine[]) {
	const look = await lightRowTile(page, lines);
	return { rest: look, pointer: look, focus: look };
}

/**
 * The parts of a Document row a citizen meets, found by what they say and do: on the About Document
 * pages, titled H2 (Feature 012 #366).
 */
export function documentRowParts(row: Locator) {
	return {
		tile: row.locator("svg.lucide-file-text").locator("xpath=.."),
		title: row.getByRole("heading", { level: 2 }),
		download: row.getByRole("link", { name: /^ดาวน์โหลด/ }),
		facts: row.locator("time").locator("xpath=.."),
	};
}

/** The parts of a row with a second link, a Document's download. */
export interface RowWithSecondLink {
	row: Locator;
	tile: Locator;
	/** The row's title, the text the link lies beside or under. */
	title: Locator;
	link: Locator;
}

/**
 * Fail unless a row's second link sits as a Document row's download does (Feature 010 #315; spec
 * #311 decision 17, spec #338 "The Health Service Directory"): at the row's right, beside the
 * text, from 1,024 px; under the text at its start from 640 px to 1,023 px; and across the row
 * under the tile and the text below 640 px, read on both sides of each edge and at 375 and 320 px.
 * A download's size must read as long as the demo dataset's, such as "PDF, 11.8 KB": a synthetic
 * file's "PDF, 2 KB" leaves room a real one lacks (CODING_STANDARDS "Tests", #317 retro).
 */
export async function expectSecondLinkPlaces(
	page: Page,
	{ row, tile, title, link }: RowWithSecondLink,
	label: string,
): Promise<void> {
	if (label === "download") {
		expect(
			await link.textContent(),
			"the download's size has a decimal, such as 11.8 KB: give uploadSyntheticPdf 12,083 bytes",
		).toMatch(/\d+\.\d+ [KM]B/);
	}
	/** Where the link lies against the row, its tile and its text, rounded to the pixel. */
	const placeOf = async () => {
		if ((await link.count()) === 0) return `no ${label}`;
		const [rowBox, tileBox, textBox, linkBox] = [
			await boxOf(row, "the row"),
			await boxOf(tile, "the tile"),
			await boxOf(title, "the title"),
			await boxOf(link, label),
		];
		const near = (a: number, b: number) => Math.abs(a - b) <= 1;
		const textBottom = Math.max(textBox.y + textBox.height, tileBox.y + tileBox.height);
		if (linkBox.x >= textBox.x + textBox.width - 0.5 && linkBox.y < textBox.y + textBox.height) {
			return "beside the text, at the row's right";
		}
		if (linkBox.y >= textBottom - 0.5 && near(linkBox.x, textBox.x)) {
			return "under the text, at its start";
		}
		if (
			linkBox.y >= textBottom - 0.5 &&
			near(linkBox.x, tileBox.x) &&
			near(linkBox.x + linkBox.width, rowBox.x + rowBox.width - (tileBox.x - rowBox.x))
		) {
			return "across the row, under the tile and the text";
		}
		return `elsewhere: ${JSON.stringify({ rowBox, tileBox, textBox, linkBox })}`;
	};
	const seen: Record<number, string> = {};
	const expected: Record<number, string> = {};
	for (const [width, place] of [
		[1440, "beside the text, at the row's right"],
		[1024, "beside the text, at the row's right"],
		[1023, "under the text, at its start"],
		[640, "under the text, at its start"],
		[639, "across the row, under the tile and the text"],
		[375, "across the row, under the tile and the text"],
		[320, "across the row, under the tile and the text"],
	] as const) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = await placeOf();
		expected[width] = place;
	}
	expect(seen, `the ${label}'s place by width`).toEqual(expected);
}

/**
 * Press `point` on `target`, a part of an item the page lists, and say which address the page then
 * shows; the page goes back when the press opened another.
 */
export async function pressOpens(
	page: Page,
	target: Locator,
	point: { x: number; y: number },
	label: string,
): Promise<string> {
	const from = shownAddress(page);
	await pressInside(page, target, point, label);
	await addressLeaves(page, from);
	const opened = new URL(page.url()).pathname;
	if (shownAddress(page) !== from) await page.goBack();
	return opened;
}

/** A row with the status `label`, and its facts line and title. */
export interface RowWithStatus {
	row: Locator;
	facts: Locator;
	title: Locator;
	label: string;
}

/**
 * Fail unless each row's status, an `accent-warm` attention label, lies on its own line between the
 * row's facts line and its title, as a Document row's does (Feature 010 #315).
 */
export async function expectAttentionLabelsOnOwnLine(
	page: Page,
	rows: RowWithStatus[],
): Promise<void> {
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	for (const { row, facts, title, label } of rows) {
		const status = row.getByText(label, { exact: true });
		const [factsBox, statusBox, titleBox] = [
			await boxOf(facts, `${label}: the facts`),
			await boxOf(status, `${label}: the label`),
			await boxOf(title, `${label}: the title`),
		];
		seen[label] = {
			underFacts: statusBox.y >= factsBox.y + factsBox.height - 0.5,
			aboveTitle: titleBox.y >= statusBox.y + statusBox.height - 0.5,
			fill: await status.evaluate((element) => getComputedStyle(element).backgroundColor),
		};
		expected[label] = {
			underFacts: true,
			aboveTitle: true,
			fill: await tokenColor(page, "accent-warm"),
		};
	}
	expect(seen, "the attention label on its own line").toEqual(expected);
}

/**
 * Wait until the browser has drawn `page`, two animation frames. The first page of a new browser
 * can be loaded before anything is drawn, and until then a view timeline has no time and a part
 * below the window reads whole (#378; docs/agents/playwright-test-1.63.0.md "Media and motion").
 */
export async function pageDrawn(page: Page): Promise<void> {
	await page.evaluate(async () => {
		for (let frame = 0; frame < 2; frame += 1) await new Promise(requestAnimationFrame);
	});
}

/** How opaque `part` shows as the page is now, through everything that holds it: 0 to 1. */
export function shownOpacity(part: Locator): Promise<number> {
	return part.evaluate((element) => {
		let opacity = 1;
		for (let node: Element | null = element; node; node = node.parentElement) {
			opacity *= Number(getComputedStyle(node).opacity);
		}
		return opacity;
	});
}

/**
 * "nothing" once `part` shows at full strength; until then what holds it back, how opaque and
 * where in the window, so a failed wait says where the page stood (#695 retro: a reveal read 0.9937
 * for five seconds once, and nothing kept what held it).
 */
export function whatHolds(part: Locator): Promise<string> {
	return part.evaluate((element) => {
		const held: string[] = [];
		for (let node: Element | null = element; node; node = node.parentElement) {
			const { opacity } = getComputedStyle(node);
			if (opacity === "1") continue;
			const { top, bottom } = node.getBoundingClientRect();
			held.push(`${node.localName} at ${opacity}, from ${top} to ${bottom} px`);
		}
		if (held.length === 0) return "nothing";
		const { scrollHeight } = document.documentElement;
		return `${held.join("; ")}, in a window of ${innerHeight} px scrolled to ${scrollY} of ${scrollHeight}`;
	});
}

/** Whether a part lies below the window, and how opaque it shows there: 0 to 1. */
interface BelowWindow {
	below: boolean;
	opacity: number;
}

/** A part below the window as it waits for its reveal, then with the keyboard's focus in it. */
interface FocusBelowWindow {
	waiting: BelowWindow;
	focused: BelowWindow;
}

/** What `readFocusBelowWindow` reads of a part that its focus alone shows. */
export const SHOWN_BY_FOCUS_ALONE: FocusBelowWindow = {
	waiting: { below: true, opacity: 0 },
	focused: { below: true, opacity: 1 },
};

/**
 * Whether `part` lies below the window and how opaque its first link shows, first as the part
 * waits for its reveal and then while that link holds the keyboard's focus. The focus does not
 * scroll the page: once the part comes into the window its reveal shows it, with or without the
 * focus (#385). The page is open with motion allowed.
 */
export async function readFocusBelowWindow(part: Locator): Promise<FocusBelowWindow> {
	const page = part.page();
	// A Document row has two links, its title and its download (#315).
	const link = part.getByRole("link").first();
	const read = async () => ({
		below: (await boxOf(part, "the part that reveals")).y > page.viewportSize()!.height,
		opacity: await shownOpacity(link),
	});
	await pageDrawn(page);
	const waiting = await read();
	// A key first: after a press, a script's focus is not the keyboard's
	// (docs/agents/playwright-test-1.63.0.md "Media and motion").
	await page.keyboard.press("Tab");
	await link.evaluate((element) => (element as HTMLElement).focus({ preventScroll: true }));
	await expect
		.poll(() => shownOpacity(link), { timeout: 3_000 })
		.toBe(1)
		.catch(() => undefined);
	return { waiting, focused: await read() };
}

/**
 * A list's grid, `grid`, at `path` in a window shorter than the deep field, with motion allowed:
 * each of its items opens below the window, waits there unseen and shows whole once scrolled into
 * the window, and the last, given the keyboard's focus below the window, shows whole. `what` names
 * one item, such as "a row" (the search page, #434).
 */
export async function expectGridRevealsBelowShortWindow(
	page: Page,
	path: string,
	grid: Locator,
	what: string,
): Promise<void> {
	const short = { width: 1440, height: 200 };
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.setViewportSize(short);
	await page.goto(path);
	await pageDrawn(page);
	const items = grid.getByRole("listitem");
	for (const item of await items.all()) {
		expect((await boxOf(item, what)).y, `${what} lies below the window`).toBeGreaterThan(
			short.height,
		);
	}
	// Items share a row, so each is read before any comes into the window.
	for (const item of await items.all()) {
		expect(await shownOpacity(item), `${what} below the window waits`).toBe(0);
	}
	for (const item of await items.all()) {
		await item.scrollIntoViewIfNeeded();
		await expect.poll(() => shownOpacity(item), { message: `${what} in the window shows` }).toBe(1);
	}
	await page.goto(path);
	expect(
		await readFocusBelowWindow(items.last()),
		`the last of ${path}'s items, focused below the window, shows whole`,
	).toEqual(SHOWN_BY_FOCUS_ALONE);
}

/**
 * The parts of `scope` an effect holds back as the page is now: any that is not fully opaque or
 * lies away from its place. Decorations, hidden from assistive technology, are left out.
 */
export function heldBack(scope: Locator): Promise<string[]> {
	return scope.evaluate((root) =>
		[root, ...root.querySelectorAll("*")]
			.filter((part) => part.closest('[aria-hidden="true"]') === null)
			.filter((part) => {
				const style = getComputedStyle(part);
				return style.opacity !== "1" || style.translate !== "none";
			})
			.map((part) => `<${part.localName}> ${part.textContent?.trim().slice(0, 40)}`),
	);
}

/**
 * The addresses of the first `stops` links the keyboard reaches after an item's breadcrumb, and
 * what is smaller than 44 px in `main` at four widths, where the ring of every link of `parts` is
 * whole, and `crossed`, the texts such a ring runs through. At 1,023 px a file's title keeps to one
 * line, where its link is at its lowest.
 */
export async function itemPageKeyboard(
	page: Page,
	{
		main,
		breadcrumb,
		parts,
		stops,
	}: { main: Locator; breadcrumb: Locator; parts: Locator[]; stops: number },
) {
	const order = await keyboardHrefsFrom(page, breadcrumb.getByRole("link").last(), stops);
	const small: string[][] = [];
	const crossed = new Set<string>();
	for (const width of [320, 375, 1023, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		small.push(await smallTargets(main));
		for (const part of parts) {
			for (const link of await part.getByRole("link").all()) {
				await expectFocusRingWhole(link, `a stop at ${width} px`);
				for (const text of await textsUnderRing(link)) {
					crossed.add(`${width}: ${(await link.textContent())?.trim().slice(-50)} over ${text}`);
				}
			}
		}
	}
	return { order, small, crossed: [...crossed] };
}

/**
 * How an item's page at `path` moves in a window 300 px high: how many animations run and what is
 * held back with reduced motion preferred, and on paper; then, with motion allowed, when each of
 * `parts` enters, the rounds of the hero's drawings, and `last`, a part at the page's foot, before
 * it comes into the window, once it has, and when the keyboard's focus reaches it below the window.
 * A page whose every part shows at once has no `last`.
 */
export async function itemPageMotion(
	page: Page,
	path: string,
	{ hero, parts, last }: { hero: Locator; parts: Locator[]; last?: Locator },
) {
	const main = page.getByRole("main");
	const moves = async () => [
		await page.evaluate(() => document.getAnimations().length),
		await heldBack(main),
	];
	await page.setViewportSize({ width: 1440, height: 300 });
	await page.goto(path);
	const still = await moves();
	await page.emulateMedia({ reducedMotion: "no-preference", media: "print" });
	await page.goto(path);
	const paper = await moves();
	await page.emulateMedia({ media: "screen" });
	await page.goto(path);
	await pageDrawn(page);
	const atOnce: unknown[] = [];
	for (const part of parts) {
		atOnce.push((await part.count()) === 1 ? await entersAfter(part) : "missing");
	}
	const drawings = (await hero.count()) ? await drawingRounds(hero) : "no hero";
	if (!last) return { still, paper, atOnce, drawings };
	const drawn = (await last.count()) === 1;
	const waits = drawn && (await shownOpacity(last));
	if (drawn) await last.scrollIntoViewIfNeeded();
	const comes = drawn && (await settled(() => shownOpacity(last), 1));
	await page.goto(path);
	const focused = drawn && (await readFocusBelowWindow(last));
	return { still, paper, atOnce, drawings, waits, comes, focused };
}

/** The same as an item's page should give it: the drawings `names` alone move by themselves. */
export const itemPageMotionAsSpecified = (
	names: Parameters<typeof roundsOf>[0],
	parts: number,
) => ({
	still: [0, []],
	paper: [0, []],
	atOnce: Array.from({ length: parts }, () => -1),
	drawings: roundsOf(names),
	waits: 0,
	comes: 1,
	focused: SHOWN_BY_FOCUS_ALONE,
});

/**
 * After how many seconds `part` starts to enter when the page opens: the delay of the entrance
 * that it, or what holds it, has. -1 with no entrance.
 */
export function entersAfter(part: Locator): Promise<number> {
	return part.evaluate((element) => {
		for (let node: Element | null = element; node; node = node.parentElement) {
			const style = getComputedStyle(node);
			if (style.animationName !== "none") return parseFloat(style.animationDelay);
		}
		return -1;
	});
}

/**
 * The page's height and where each of `placed` lies at 375 and 1440 px, scrolled to the top, or
 * "missing" for a part the page does not show: a motion test compares the page with motion after
 * its entrance with the page without it (Feature 011 #344; Feature 012 #368). The viewport ends at
 * 1440 px.
 */
async function placesAtTwoWidths(page: Page, placed: Array<[string, Locator]>) {
	const read = [];
	for (const viewport of [PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
		await page.setViewportSize(viewport);
		await page.evaluate(() => window.scrollTo(0, 0));
		const places = [];
		for (const [name, part] of placed) {
			places.push([name, (await part.count()) === 1 ? await boxOf(part, name) : "missing"]);
		}
		read.push({
			height: await page.evaluate(() => document.documentElement.scrollHeight),
			places,
		});
	}
	return read;
}

/**
 * Whether a part shows whole on a page without JavaScript: there once, visible, and neither it, a
 * part inside it nor a part around it waiting on an effect (`heldBack`'s opacity or translate),
 * which `isVisible` alone counts as shown (#344 retro).
 */
export async function shownWhole(part: Locator): Promise<boolean> {
	if ((await part.count()) !== 1 || !(await part.isVisible())) return false;
	if ((await heldBack(part)).length > 0) return false;
	return part.evaluate((element) => {
		for (let node = element.parentElement; node; node = node.parentElement) {
			const style = getComputedStyle(node);
			if (style.opacity !== "1" || style.translate !== "none") return false;
		}
		return true;
	});
}

/**
 * A page that opens with a header on the field, read for its motion (spec #365 "Motion"): with
 * reduced motion preferred nothing runs or waits, and with motion allowed `rising`, the header's
 * parts, enter as the page opens, each after its delay in seconds where it has one (a list's lead
 * 0.1 s after its heading block), while each of `atOnce` shows at once, then nothing waits, on a
 * page with `revealing` parts once it is scrolled to its end; on paper nothing runs or waits; and
 * each of `placed` is where it is without motion, at 375 and 1440 px. The test compares `seen` with
 * `expected`. The page ends on a screen with reduced motion preferred.
 */
export async function readHeaderMotion(
	page: Page,
	path: string,
	rising: Array<[name: string, part: Locator, delay?: number]>,
	atOnce: Array<[string, Locator]>,
	placed: Array<[string, Locator]>,
	revealing: boolean,
) {
	const main = page.getByRole("main");
	/** A part's entrance delay, or "missing" where the page lacks it. */
	const delayOf = async (part: Locator) =>
		(await part.count()) === 1 ? entersAfter(part) : "missing";
	const running = () => page.evaluate(() => document.getAnimations().length);
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};

	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(path);
	seen.reduced = { running: await running(), heldBack: await heldBack(main) };
	expected.reduced = { running: 0, heldBack: [] };
	const still = await placesAtTwoWidths(page, placed);

	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(path, { waitUntil: "commit" });
	await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
	const delays: Record<string, unknown> = {};
	for (const [name, part] of [...rising, ...atOnce]) delays[name] = await delayOf(part);
	seen.delays = delays;
	// The header rises in as the page opens; the rest shows at once.
	expected.delays = Object.fromEntries([
		...rising.map(([name, , delay = 0]) => [name, delay]),
		...atOnce.map(([name]) => [name, -1]),
	]);
	// A part that reveals as it comes into the window shows once the window has passed it.
	if (revealing) {
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
	}
	await expect
		.poll(() => heldBack(main), { message: "the page shows whole after the entrance" })
		.toEqual([]);
	seen.moving = await placesAtTwoWidths(page, placed);
	expected.moving = still;

	await page.emulateMedia({ media: "print", reducedMotion: "no-preference" });
	await page.goto(path);
	await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
	seen.print = { running: await running(), heldBack: await heldBack(main) };
	expected.print = { running: 0, heldBack: [] };
	await page.emulateMedia({ media: "screen", reducedMotion: "reduce" });
	// The places are the same with motion and without only where the page has each part.
	seen.allPlaced = still.every(({ places }) => places.every(([, box]) => box !== "missing"));
	expected.allPlaced = true;
	return { seen, expected };
}

/**
 * Whether each of `parts` shows whole (`shownWhole`) at 375 and 1440 px, as a page without
 * JavaScript is laid out. The test compares `seen` with `expected`.
 */
export async function readWholeAtTwoWidths(page: Page, parts: Array<[string, Locator]>) {
	const seen: Record<number, unknown> = {};
	const expected: Record<number, unknown> = {};
	for (const viewport of [PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
		await page.setViewportSize(viewport);
		const whole: Record<string, boolean> = {};
		for (const [name, part] of parts) whole[name] = await shownWhole(part);
		seen[viewport.width] = whole;
		expected[viewport.width] = Object.fromEntries(parts.map(([name]) => [name, true]));
	}
	return { seen, expected };
}

/**
 * When each effect that runs by itself, on the page's clock, is over, in milliseconds after it
 * began; Infinity for one that never ends. A reveal runs on the visitor's scrolling and is left
 * out. `scope` is the part of the page to read.
 */
export function selfRunningEnds(scope: Locator): Promise<number[]> {
	return scope.evaluate((root) =>
		root
			.getAnimations({ subtree: true })
			.filter((animation) => animation.timeline instanceof DocumentTimeline)
			.map((animation) => Number(animation.effect?.getComputedTiming().endTime)),
	);
}

/**
 * Move the pointer to just above the resting lower edge of `card`, whose `surface` then rises
 * `rise` px, 6 unless given, and press there. The card rises only where motion is allowed.
 */
export async function expectRisesUnderPointer(
	page: Page,
	card: Locator,
	surface: Locator,
	rise = 6,
): Promise<void> {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await card.scrollIntoViewIfNeeded();
	// With motion the card's reveal is over a frame after the scroll.
	await expect.poll(() => shownOpacity(card), { message: "the card has come in" }).toBe(1);
	const place = await boxOf(card, "the card's place");
	expect((await boxOf(surface, "the card's surface")).y, "the card at rest").toBeCloseTo(
		place.y,
		0,
	);
	const edge = { x: place.x + place.width / 2, y: place.y + place.height - 3 };
	await page.mouse.move(edge.x, edge.y);
	await expect
		.poll(async () => (await boxOf(surface, "the card's surface")).y, {
			message: `the card under the pointer has risen ${rise} px`,
		})
		.toBeCloseTo(place.y - rise, 0);
	await pressInside(page, card, edge, "the part the card left");
}

/** What `read` gives once it is `wanted`, or what it gave last after three seconds. */
export async function settled(read: () => Promise<unknown>, wanted: unknown): Promise<unknown> {
	await expect
		.poll(read, { timeout: 3_000 })
		.toEqual(wanted)
		.catch(() => undefined);
	return read();
}

/**
 * Fail unless `card` answers the pointer and the keyboard's focus alike: its `surface` rises 4 px
 * with the lifted shadow and a brand-primary edge, `link` and its whole focus ring with it, a
 * `title` underlined, and all of it comes back after the pointer. With reduced motion preferred the
 * card keeps its place and the rest answers all the same. The page that shows the card is open.
 */
export async function expectLiftsAlike(
	page: Page,
	{
		card,
		surface,
		link,
		title,
	}: Record<"card" | "surface" | "link", Locator> & { title?: Locator },
	label: string,
): Promise<void> {
	const state = async () => {
		const place = await boxOf(card, label);
		const { edge, shadow } = await surface.evaluate((element) => {
			const style = getComputedStyle(element);
			return { edge: style.borderTopColor, shadow: style.boxShadow };
		});
		return {
			surface: Math.round(place.y - (await boxOf(surface, label)).y),
			link: Math.round(place.y - (await boxOf(link, label)).y),
			edge,
			shadow,
			underlined: title ? (await textStyle(title)).underline : undefined,
		};
	};
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const motion of ["no-preference", "reduce"] as const) {
		await page.emulateMedia({ reducedMotion: motion });
		await page.reload();
		await page.mouse.move(0, 0);
		await card.scrollIntoViewIfNeeded();
		await expect.poll(() => shownOpacity(card), { message: `${label} has come in` }).toBe(1);
		const rest = await state();
		const rise = motion === "reduce" ? 0 : 4;
		const answered = {
			surface: rise,
			link: rest.link + rise,
			edge: await tokenColor(page, "brand-primary"),
			shadow: await tokenShadow(page, "lift"),
			underlined: title ? true : undefined,
		};
		const still = {
			surface: 0,
			link: rest.link,
			edge: await tokenColor(page, "border-default"),
			shadow: "none",
			underlined: title ? false : undefined,
		};
		seen[`at rest, motion: ${motion}`] = rest;
		expected[`at rest, motion: ${motion}`] = still;
		await card.hover();
		seen[`under the pointer, motion: ${motion}`] = await settled(state, answered);
		expected[`under the pointer, motion: ${motion}`] = answered;
		await page.mouse.move(0, 0);
		seen[`without the pointer, motion: ${motion}`] = await settled(state, still);
		expected[`without the pointer, motion: ${motion}`] = still;
		// A key first: after a press, a script's focus is not the keyboard's
		// (docs/agents/playwright-test-1.63.0.md "Media and motion").
		await page.keyboard.press("Tab");
		await expectFocusRingWhole(link, label);
		seen[`with focus, motion: ${motion}`] = await settled(state, answered);
		expected[`with focus, motion: ${motion}`] = answered;
	}
	expect(seen, label).toEqual(expected);
}

/** The words of each link in `part` that is under 44 px high or wide. */
export function smallTargets(part: Locator) {
	return part.getByRole("link").evaluateAll((links) =>
		links
			.filter((link) => {
				const { width, height } = link.getBoundingClientRect();
				return width < 44 || height < 44;
			})
			.map((link) => link.textContent.trim()),
	);
}

/** How many lines a title shows, and whether more of it lies below them. */
export function shownLines(title: Locator): Promise<{ lines: number; clamped: boolean }> {
	return title.evaluate((heading) => ({
		lines: Math.round(
			heading.getBoundingClientRect().height / parseFloat(getComputedStyle(heading).lineHeight),
		),
		clamped: heading.scrollHeight > heading.clientHeight,
	}));
}

/**
 * The deep field a page shows under its heading or header. A decoration with no role of its own.
 */
export function deepField(page: Page) {
	return page.getByTestId("deep-field");
}

/**
 * The colour token `--color-<name>` (src/styles/global.css) as the page's browser computes a
 * colour, such as "rgb(11, 107, 87)", to compare with an element's computed style. Throws when the
 * page's stylesheet does not define the token.
 */
export function tokenColor(page: Page, name: string): Promise<string> {
	return page.evaluate((token) => {
		const property = `--color-${token}`;
		if (getComputedStyle(document.documentElement).getPropertyValue(property).trim() === "") {
			throw new Error(`the page's stylesheet defines no ${property}`);
		}
		const probe = document.createElement("span");
		probe.style.color = `var(${property})`;
		document.body.append(probe);
		const color = getComputedStyle(probe).color;
		probe.remove();
		return color;
	}, name);
}

/**
 * A matcher for a computed `box-shadow` whose last layer is the shadow token `shadow-<name>`
 * (src/styles/global.css) as the page's browser computes it. Tailwind writes a shadow token's value
 * into its utility and leaves no `--shadow-<name>` on the page, so a probe takes the utility's
 * class and is read. Tailwind puts its transparent ring layers before a shadow, so the token is
 * matched as the value's last layer.
 */
export async function tokenShadow(page: Page, name: string) {
	const shadow = await page.evaluate((token) => {
		const probe = document.createElement("span");
		probe.className = `shadow-${token}`;
		document.body.append(probe);
		const layers = getComputedStyle(probe).boxShadow;
		probe.remove();
		if (layers === "none") throw new Error(`the page's stylesheet has no shadow-${token}`);
		return layers.split(/,\s*(?![^(]*\))/).at(-1)!;
	}, name);
	return expect.stringMatching(new RegExp(`(?:^|, )${RegExp.escape(shadow)}$`));
}

/**
 * Fail unless every one of `parts` shows, each one below the one before it, as the page is laid out
 * now.
 */
export async function expectStacked(
	label: string,
	parts: Array<[name: string, part: Locator]>,
): Promise<void> {
	let above: { name: string; bottom: number } | undefined;
	for (const [name, part] of parts) {
		const box = await boxOf(part, `${label}: ${name}`);
		if (above) {
			expect(box.y, `${label}: ${name} is below ${above.name}`).toBeGreaterThanOrEqual(
				above.bottom - 0.5,
			);
		}
		above = { name, bottom: box.y + box.height };
	}
}

/**
 * How many of `items` sit in each row as the page is laid out now, top to bottom: items whose tops
 * lie within 1 px of each other share a row. A role locator leaves out the hidden ones.
 */
export function itemsPerRow(items: Locator): Promise<number[]> {
	return items.evaluateAll((elements) => {
		const rows: Array<{ top: number; count: number }> = [];
		for (const element of elements) {
			const top = element.getBoundingClientRect().top;
			const row = rows.find((candidate) => Math.abs(candidate.top - top) < 1);
			if (row) row.count += 1;
			else rows.push({ top, count: 1 });
		}
		return rows.map((row) => row.count);
	});
}

/**
 * How the occurrences of `word` in `element`'s text lie as the page is laid out now: how many
 * there are, how many of them span more than one line, and how many run out of the content box of
 * the element that holds `element`, such as a card or a column of text. A Thai word a title keeps
 * whole (src/lib/thai-title.ts) must do neither.
 */
export function occurrencesOf(
	element: Locator,
	word: string,
): Promise<{ found: number; split: number; outside: number }> {
	return element.evaluate((root, word) => {
		const texts: Text[] = [];
		const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
		for (let node = walker.nextNode(); node; node = walker.nextNode()) texts.push(node as Text);
		/** The text node and offset of `index` in the element's text, a start or an end. */
		const position = (index: number, end: boolean): [Text, number] => {
			for (const text of texts) {
				if (end ? index <= text.length : index < text.length) return [text, index];
				index -= text.length;
			}
			throw new Error(`no text at ${index}`);
		};
		const whole = texts.map((text) => text.data).join("");
		const holder = root.parentElement!;
		const box = holder.getBoundingClientRect();
		const style = getComputedStyle(holder);
		const left = box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
		const right = box.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
		let found = 0;
		let split = 0;
		let outside = 0;
		for (let from = whole.indexOf(word); from !== -1; from = whole.indexOf(word, from + 1)) {
			const range = document.createRange();
			range.setStart(...position(from, false));
			range.setEnd(...position(from + word.length, true));
			const rects = [...range.getClientRects()];
			const tops = rects.map((rect) => rect.top);
			found += 1;
			if (Math.max(...tops) - Math.min(...tops) > 4) split += 1;
			if (rects.some((rect) => rect.left < left - 0.5 || rect.right > right + 0.5)) outside += 1;
		}
		return { found, split, outside };
	}, word);
}

/**
 * Fail unless `draft`'s signed preview link is its address `path` and renders the draft, headed by
 * its title and kept out of search engines. Returns the link, whose token a test names in no
 * message.
 */
export async function expectPreviewRenders(
	page: Page,
	admin: CmsActor,
	collection: string,
	draft: DraftFixture,
	path: string,
): Promise<URL> {
	const link = await mintPreviewLink(admin, collection, draft.id);
	expect(link.pathname, "the preview link is the draft's canonical address").toBe(path);
	const preview = await page.goto(link.toString());
	expect(preview?.status(), `the ${collection} preview renders`).toBe(200);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(draft.title);
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
	return link;
}

/** The `<loc>` values of a sitemap document, which must be served. */
export async function sitemapLocations(
	request: APIRequestContext,
	path: string,
): Promise<string[]> {
	const response = await request.get(path);
	expect(response.status(), `GET ${path}`).toBe(200);
	const xml = await response.text();
	return [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((match) => match[1]);
}

/** A word of six random Thai consonants, which only the running test's fixtures carry. */
export function thaiWord(): string {
	const letters = "กขคฆงจฉชซฌญฎฏฐฑฒณดตถทธนบปผฝพฟภมยรลวศษสหฬอฮ";
	return Array.from({ length: 6 }, () => letters[Math.floor(Math.random() * letters.length)]).join(
		"",
	);
}

/** The titles of the cards or rows a list page shows, in order. */
export async function listedTitles(page: Page): Promise<string[]> {
	return (
		await page.getByRole("main").getByRole("article").getByRole("heading").allTextContents()
	).map((text) => text.trim());
}

/** Only the given fixtures' titles, in the order the page lists them. */
export function ownTitles(titles: string[], fixtures: ReadonlyArray<{ title: string }>): string[] {
	const own = new Set(fixtures.map((fixture) => fixture.title));
	return titles.filter((title) => own.has(title));
}

/**
 * The labels of `terms` that a list filter's select offers, in its order. The runtime holds other
 * terms too (the seed's, the demo dataset's), so a suite looks only at its own.
 */
export async function offeredLabels(
	select: Locator,
	terms: ReadonlyArray<{ label: string }>,
): Promise<string[]> {
	const own = new Set(terms.map((term) => term.label));
	return (await select.locator("option").allTextContents())
		.map((label) => label.trim())
		.filter((label) => own.has(label));
}

/** What a list shows when its filters match nothing: a message and a way back to the whole list. */
export interface FilteredEmptyState {
	message: string;
	back: { label: string; href: string };
}

/** `path`, a list narrowed to nothing, answers 200 and shows no item, only its `empty` state. */
export async function expectFilteredEmpty(
	page: Page,
	path: string,
	empty: FilteredEmptyState,
): Promise<void> {
	const response = await page.goto(path);
	expect(response?.status(), `${path} is not an error`).toBe(200);
	const main = page.getByRole("main");
	await expect(main.getByRole("article"), path).toHaveCount(0);
	await expect(main.getByText(empty.message), path).toBeVisible();
	await expect(main.getByRole("link", { name: empty.back.label }), path).toHaveAttribute(
		"href",
		empty.back.href,
	);
}

/**
 * How far, in px, a list's field reaches below its own content and below the top of what follows
 * its heading (src/components/ListHeading.astro, ListBody.astro).
 */
export const FIELD_EDGE = {
	phone: { room: 96, overlap: 64 },
	fromSm: { room: 128, overlap: 88 },
};

/** What the heading of a list page on the deep field reads. */
export interface ListHeadingText {
	/** The small label above the H1. */
	label: string;
	title: string;
	lead: string;
}

/** The parts of the heading a list page opens with, on its deep field. */
export function listHeading(page: Page, { label, lead }: Pick<ListHeadingText, "label" | "lead">) {
	const field = deepField(page);
	return {
		field,
		breadcrumb: field.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		// The label has no role, and a crumb can read the same.
		label: field.locator("p").filter({ hasText: new RegExp(`^\\s*${label}\\s*$`) }),
		title: field.getByRole("heading", { level: 1 }),
		lead: field.getByText(lead, { exact: true }),
	};
}

type ListHeadingParts = ReturnType<typeof listHeading>;

/**
 * The cards a list page shows, the list that holds them, and the page's pager.
 */
export function cardList(page: Page) {
	const main = page.getByRole("main");
	const cards = main.getByRole("article");
	return {
		cards,
		grid: main.getByRole("list").filter({ has: page.getByRole("article") }),
		pager: page.getByRole("navigation", { name: "การแบ่งหน้า" }),
	};
}

/** The widths a list's field is read at, on both sides of 640 and 1,024 px. */
const LIST_FIELD_WIDTHS = [1440, 1024, 1023, 640, 639, 320] as const;

/**
 * What a list's deep field shows at each of `LIST_FIELD_WIDTHS` (spec #280 "The field under a
 * heading", DESIGN.md §7.8): whether it has its corner glow and how many of its rings show, or "no
 * field". The viewport ends at 320 px.
 */
export async function readListField(page: Page): Promise<Record<number, unknown>> {
	const field = deepField(page);
	const seen: Record<number, unknown> = {};
	for (const width of LIST_FIELD_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] =
			(await field.count()) === 1
				? {
						glow: await field.evaluate((element) =>
							getComputedStyle(element).backgroundImage.includes("radial-gradient"),
						),
						rings: await field
							.locator('[aria-hidden="true"] > span')
							.evaluateAll(
								(spans) => spans.filter((span) => span.getClientRects().length > 0).length,
							),
					}
				: "no field";
	}
	return seen;
}

/** What `readListField` reads on a list's field: the glow, and the large ring from 1,024 px. */
export const LIST_FIELD_LOOK = Object.fromEntries(
	LIST_FIELD_WIDTHS.map((width) => [width, { glow: true, rings: width >= 1024 ? 1 : 0 }]),
);

/**
 * A person's picture in its ring (the Homepage's Leadership strip, the Leadership page; spec #365
 * "Scope of the change"), read from `frame`, the ring's box around the circle: the circle's width,
 * the gap between it and the ring, and the ring's width and colour, the one layer of the frame's
 * `box-shadow` with a spread. Every measure in px.
 */
export function ringedCircle(frame: Locator) {
	return frame.evaluate((element) => {
		const own = element.getBoundingClientRect();
		const circle = element.firstElementChild!.getBoundingClientRect();
		const rings = getComputedStyle(element)
			.boxShadow.split(/,\s*(?![^(]*\))/)
			.map((layer) => /^(.*) 0px 0px 0px ([\d.]+)px$/.exec(layer))
			.filter((match) => match !== null && Number(match[2]) > 0)
			.map((match) => ({ width: Number(match![2]), colour: match![1] }));
		return {
			circle: Math.round(circle.width),
			gap: Math.round(((own.width - circle.width) / 2) * 10) / 10,
			ring: rings.length === 1 ? rings[0] : rings,
		};
	});
}

/**
 * Fail unless a list's heading lies on its deep field at 375 px: the breadcrumb, the label, the
 * H1 and the lead, one under another and each on the field, with every text of the heading in
 * surface-base. `name` names the page in the failures. The viewport ends at 375 px.
 */
async function expectHeadingOnField(
	page: Page,
	name: string,
	heading: ListHeadingParts,
): Promise<void> {
	await page.setViewportSize(PHONE_VIEWPORT);
	const parts: Array<[name: string, part: Locator]> = [
		["the breadcrumb", heading.breadcrumb],
		["the label", heading.label],
		["the H1", heading.title],
		["the lead", heading.lead],
	];
	await expectStacked(`${name} at 375 px`, parts);
	const field = await boxOf(heading.field, "the deep field");
	for (const [partName, part] of parts) {
		const box = await boxOf(part, partName);
		expect(box.y, `${partName} starts on the field`).toBeGreaterThanOrEqual(field.y);
		expect(box.y + box.height, `${partName} ends on the field`).toBeLessThanOrEqual(
			field.y + field.height,
		);
	}

	const white = await tokenColor(page, "surface-base");
	for (const [partName, part] of [
		...(await heading.breadcrumb.getByRole("link").all()).map(
			(link) => ["a breadcrumb's link", link] as const,
		),
		["the breadcrumb's current page", heading.breadcrumb.locator('[aria-current="page"]')],
		["the label", heading.label],
		["the H1", heading.title],
		["the lead", heading.lead],
	] as const) {
		await expect(part, partName).toHaveCSS("color", white);
	}
}

/**
 * The widths a list's heading is read at, on both sides of 640 and 1,024 px, each with the H1's
 * size, the radius of the field's lower corners and how far the heading is under the breadcrumb.
 */
const LIST_HEADING_WIDTHS = [
	[320, "26px", "24px", 24],
	[375, "26px", "24px", 24],
	[639, "26px", "24px", 24],
	[640, "36px", "32px", 32],
	[1023, "36px", "32px", 32],
	[1024, "42px", "32px", 32],
	[1440, "42px", "32px", 32],
] as const;

/**
 * Fail unless a list's heading has, at one of `LIST_HEADING_WIDTHS`, that width's H1 size, lower
 * corners and room under the breadcrumb, with nothing past the window. Returns where the label,
 * the H1, the lead and the breadcrumb, which spans the page's column, lie. The viewport stays at
 * the width.
 */
async function expectHeadingAtWidth(
	page: Page,
	name: string,
	heading: ListHeadingParts,
	[width, titleSize, corner, gap]: (typeof LIST_HEADING_WIDTHS)[number],
) {
	await page.setViewportSize({ width, height: 900 });
	await expectNoHorizontalScroll(page, `${name} at ${width} px`);
	await expect(heading.title, `the H1 at ${width} px`).toHaveCSS("font-size", titleSize);
	for (const side of ["left", "right"]) {
		await expect(heading.field, `the field at ${width} px`).toHaveCSS(
			`border-bottom-${side}-radius`,
			corner,
		);
	}
	const [label, title, lead, column] = await Promise.all([
		boxOf(heading.label, "the label"),
		boxOf(heading.title, "the H1"),
		boxOf(heading.lead, "the lead"),
		boxOf(heading.breadcrumb, "the breadcrumb"),
	]);
	// The heading block starts where its label does.
	expect(
		label.y - (column.y + column.height),
		`the heading is ${gap} px under the breadcrumb at ${width} px`,
	).toBeCloseTo(gap, 0);
	return { label, title, lead, column };
}

/**
 * Fail unless `block`, the first of what follows a list's heading, starts over the field's lower
 * edge by the measure of each width, at the desktop width and 375 px. `name` names it in the
 * failures. The viewport ends at 375 px.
 */
export async function expectStartsOverFieldEdge(
	page: Page,
	block: Locator,
	name: string,
): Promise<void> {
	for (const [viewport, { overlap }] of [
		[DESKTOP_VIEWPORT, FIELD_EDGE.fromSm],
		[PHONE_VIEWPORT, FIELD_EDGE.phone],
	] as const) {
		await page.setViewportSize(viewport);
		const field = await boxOf(deepField(page), "the deep field");
		expect(
			field.y + field.height - (await boxOf(block, name)).y,
			`${name} starts ${overlap} px above the field's edge at ${viewport.width} px`,
		).toBeCloseTo(overlap, 0);
	}
}

/**
 * The parts of `block` that take the keyboard's focus and whose focus ring meets `field` past their
 * own surface, the nearest box that holds them with an opaque background inside `block` (a
 * select's own white does not count), each without the `surfaceBase` band of `focus-ring-banded`:
 * such a ring lies on the deep field beside its card, where `brand-primary` reads under 3:1
 * (CODING_STANDARDS "Public pages"). Each is named by its tag and the first words of its name. In
 * #281 and #312 such a card passed every suite, and only scripts/measure-focus-contrast.ts found
 * it (#312 retro). A disclosure's `summary` takes focus too, as a MOIT's Requirement card's head
 * does over the field's edge (#396).
 */
export async function ringsOverFieldUnbanded(
	block: Locator,
	field: Locator,
	surfaceBase: string,
): Promise<string[]> {
	const fieldElement = await field.elementHandle();
	return block.evaluate(
		(root, [fieldElement, band]) => {
			const fieldBottom = fieldElement.getBoundingClientRect().bottom;
			const opaque = (element: Element) =>
				!/^rgba\(.*,\s*0\)$|^transparent$/.test(getComputedStyle(element).backgroundColor);
			const unbanded: string[] = [];
			for (const part of root.querySelectorAll<HTMLElement>(
				"a[href], button, input, select, textarea, summary, [tabindex]",
			)) {
				if (part.tabIndex < 0 || part.getClientRects().length === 0) continue;
				part.focus({ preventScroll: true });
				const style = getComputedStyle(part);
				const reach =
					Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth);
				const box = part.getBoundingClientRect();
				if (style.outlineStyle === "none" || box.top - reach >= fieldBottom) continue;
				let surface: Element | null = part.parentElement;
				while (surface && root.contains(surface) && !opaque(surface)) {
					surface = surface.parentElement;
				}
				const own = surface && root.contains(surface) ? surface.getBoundingClientRect() : undefined;
				const onItsSurface =
					own !== undefined &&
					box.left - reach >= own.left &&
					box.right + reach <= own.right &&
					box.top - reach >= own.top &&
					box.bottom + reach <= own.bottom;
				if (onItsSurface || style.boxShadow.includes(`${band} 0px 0px 0px`)) continue;
				const labelledBy = part.getAttribute("aria-labelledby");
				const name =
					part.getAttribute("aria-label") ??
					(labelledBy ? document.getElementById(labelledBy)?.textContent : part.textContent) ??
					"";
				const words = name.trim().replace(/\s+/g, " ").slice(0, 30);
				unbanded.push(`<${part.tagName.toLowerCase()}> "${words}"`);
			}
			(document.activeElement as HTMLElement | null)?.blur();
			return unbanded;
		},
		[fieldElement, surfaceBase] as const,
	);
}

/**
 * Fail unless, on both sides of 640 px, `blocks`, what follows a list's heading, lie 32 px one
 * under another and the first of them starts over the lower edge of `field` by that width's
 * measure, where the field's own content, which the lowest of `fieldContent` ends, stops that
 * width's room above the edge, and no part of them with a focus ring meets the field without
 * its white band (ringsOverFieldUnbanded). The viewport ends at the desktop width.
 */
export async function expectBlocksOverFieldEdge(
	page: Page,
	field: Locator,
	fieldContent: Locator[],
	blocks: Array<[name: string, block: Locator]>,
): Promise<void> {
	const surfaceBase = await tokenColor(page, "surface-base");
	for (const [width, { room, overlap }] of [
		[375, FIELD_EDGE.phone],
		[639, FIELD_EDGE.phone],
		[640, FIELD_EDGE.fromSm],
		[1440, FIELD_EDGE.fromSm],
	] as const) {
		await page.setViewportSize({ width, height: 900 });
		const boxes = [];
		for (const [name, block] of blocks) boxes.push(await boxOf(block, name));
		for (const [index, box] of boxes.entries()) {
			if (index === 0) continue;
			const above = boxes[index - 1];
			expect(
				box.y - (above.y + above.height),
				`${blocks[index][0]} is 32 px under ${blocks[index - 1][0]} at ${width} px`,
			).toBeCloseTo(32, 0);
		}
		const fieldBox = await boxOf(field, "the deep field");
		const edge = fieldBox.y + fieldBox.height;
		expect(
			edge - boxes[0].y,
			`${blocks[0][0]} starts ${overlap} px above the field's edge at ${width} px`,
		).toBeCloseTo(overlap, 0);
		const ends = [];
		for (const part of fieldContent) {
			const box = await boxOf(part, "the field's content");
			ends.push(box.y + box.height);
		}
		expect(
			edge - Math.max(...ends),
			`the field's content ends ${room} px above its edge at ${width} px`,
		).toBeCloseTo(room, 0);
		for (const [name, block] of blocks) {
			expect(
				await ringsOverFieldUnbanded(block, field, surfaceBase),
				`${name}: what meets the deep field with focus, without a white band, at ${width} px`,
			).toEqual([]);
		}
	}
}

/** The cards of a list page that its motion case reads. */
export interface MovingCards {
	/** The list that holds the cards, whose place stands for theirs. */
	grid: Locator;
	/** Every row or card the page shows, for a list whose items move. */
	cards?: Locator;
}

/**
 * Fail unless the list page at `path` moves only when motion is allowed. With motion allowed its
 * heading block rises in as the page opens and its lead after it, while its breadcrumb and each of
 * `atOnce` show at once; each of its `cards`, where `moving` names them, reveals as it comes into
 * the window and shows whole while it holds the keyboard's focus; and nothing runs by itself for
 * more than five seconds (WCAG 2.2 SC 2.2.2). A list whose items do not move yet, such as the
 * Documents list until Feature 010's rows (#315), names its `grid` alone. The empty state that
 * `empty.path` shows, reading `empty.message`, shows at once too; a page without one gives none.
 * With reduced motion preferred, and on paper, nothing moves. The page's height and each part's
 * place are the same either way, at the desktop width, 375 px and 320 px. The page ends on a screen
 * with motion allowed.
 */
export async function expectListMovesOnlyWhenAllowed(
	page: Page,
	path: string,
	heading: ListHeadingParts,
	atOnce: Array<[name: string, part: Locator]>,
	moving: MovingCards,
	empty?: { path: string; message: string },
): Promise<void> {
	const { grid } = moving;
	const main = page.getByRole("main");
	const running = () => page.evaluate(() => document.getAnimations().length);
	const parts: Array<[name: string, part: Locator]> = [
		["the deep field", heading.field],
		["the breadcrumb", heading.breadcrumb],
		["the label", heading.label],
		["the H1", heading.title],
		["the lead", heading.lead],
		...atOnce,
		// A card that waits for its reveal lies 28 px under its place; the list that holds the cards
		// does not move.
		["the cards", grid],
	];
	/** The page's height and each part's place at the desktop width, 375 px and 320 px. */
	const layouts = async () => {
		const read = [];
		for (const viewport of [PHONE_VIEWPORT, MOBILE_VIEWPORT, DESKTOP_VIEWPORT]) {
			await page.setViewportSize(viewport);
			await page.evaluate(() => window.scrollTo(0, 0));
			const places: Array<[name: string, box: Awaited<ReturnType<typeof boxOf>>]> = [];
			for (const [name, part] of parts) places.push([name, await boxOf(part, name)]);
			read.push({
				width: viewport.width,
				height: await page.evaluate(() => document.documentElement.scrollHeight),
				places,
			});
		}
		return read;
	};

	const still = await test.step("Reduced motion", async () => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto(path);
		for (const [name, part] of atOnce) await expect(part, name).toBeVisible();
		expect(await running(), "nothing is mid-animation").toBe(0);
		expect(await heldBack(main), "nothing waits for an effect").toEqual([]);
		return layouts();
	});

	await test.step("The heading's entrance", async () => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto(path);
		expect(await entersAfter(heading.title), "the heading enters as the page opens").toBe(0);
		expect(await entersAfter(heading.label), "the label enters with the H1").toBe(0);
		expect(await entersAfter(heading.lead), "the lead enters after the heading").toBeGreaterThan(0);
		for (const [name, part] of [["the breadcrumb", heading.breadcrumb] as const, ...atOnce]) {
			expect(await entersAfter(part), `${name} shows at once`).toBe(-1);
		}
		for (const [name, part] of [["the heading", heading.field] as const, ...atOnce]) {
			await expect
				.poll(() => heldBack(part), { message: `${name} shows whole after the entrance` })
				.toEqual([]);
		}
	});

	await test.step("The same layout with motion", async () => {
		expect(await layouts(), "the page with motion, after its entrance").toEqual(still);
	});

	if (empty)
		await test.step("An empty state", async () => {
			await page.goto(empty.path);
			const message = main.getByText(empty.message, { exact: true });
			await expect(message).toBeVisible();
			expect(await entersAfter(message), "the empty state shows at once").toBe(-1);
			await expect
				.poll(() => heldBack(main), { message: "the page shows whole after the entrance" })
				.toEqual([]);
		});

	await test.step("On paper", async () => {
		await page.emulateMedia({ media: "print", reducedMotion: "no-preference" });
		await page.goto(path);
		await expect(heading.title).toBeVisible();
		expect(await running(), "nothing is mid-animation").toBe(0);
		expect(await heldBack(main), "nothing waits for an effect").toEqual([]);
		await page.emulateMedia({ media: "screen" });
	});

	const { cards } = moving;
	if (cards) {
		await test.step("Each card's reveal", async () => {
			await page.setViewportSize(DESKTOP_VIEWPORT);
			await page.goto(path);
			await pageDrawn(page);
			const last = cards.last();
			expect(
				(await boxOf(last, "the last card")).y,
				"the last card lies below the window as the page opens",
			).toBeGreaterThan(DESKTOP_VIEWPORT.height);
			expect(await shownOpacity(last), "the last card, below the window, waits").toBe(0);
			for (const card of await cards.all()) {
				await card.scrollIntoViewIfNeeded();
				await expect
					.poll(() => shownOpacity(card), { message: "a card, in the window, shows" })
					.toBe(1);
			}
			await page.goto(path);
			expect(
				await readFocusBelowWindow(last),
				"the last card, focused below the window, shows whole",
			).toEqual(SHOWN_BY_FOCUS_ALONE);
		});
	}

	await test.step("Nothing moves by itself for long", async () => {
		// Read as the page opens, while the entrance runs: it is over within five seconds (WCAG 2.2 SC
		// 2.2.2), and the field's decorations stand still.
		await page.goto(path, { waitUntil: "commit" });
		await expect(heading.title).toBeVisible();
		const ends = await selfRunningEnds(page.locator("html"));
		expect(Math.max(0, ...ends), "the last effect to end, in ms").toBeLessThanOrEqual(5_000);
	});
}

/** How long `whileNonePublished` keeps for publishing again, in milliseconds. */
const GIVING_BACK_MS = 30_000;

/**
 * Run `check` while the runtime shows no published entry of `collection`: each one is returned to
 * draft for it and published again at its own date (BorrowedEntries). The test's timeout grows by
 * GIVING_BACK_MS and `check` ends without them: the worker of a test that timed out ends before
 * all are published again (#700 retro: three of five demo entries stayed drafts).
 */
export async function whileNonePublished(
	admin: CmsActor,
	collection: string,
	check: () => Promise<void>,
): Promise<void> {
	const borrowed = new BorrowedEntries();
	const ends = Date.now() + test.info().timeout;
	test.setTimeout(test.info().timeout + GIVING_BACK_MS);
	try {
		for (const { id } of await listPublishedEntries(admin, collection)) {
			await borrowed.borrow(admin, collection, id);
		}
		await test.step(`while no ${collection} is published`, check, {
			timeout: Math.max(ends - Date.now(), 1),
		});
	} finally {
		await borrowed.giveBack(admin);
	}
}

/** What a list's heading on the deep field reads, and where the list is. */
interface HeadingOnField {
	path: string;
	/** The crumbs before the list's own, root first. */
	crumbs: ReadonlyArray<readonly [label: string, href: string]>;
	heading: ListHeadingText;
	/**
	 * The breadcrumb's current page where it is not the H1, such as the search page's
	 * "ค้นหา".
	 */
	current?: string;
	/** The Lucide icon in the heading's tile. */
	icon: string;
}

/**
 * Declare the tests of a list's heading on the deep field (Feature 009 #281, #282; Feature 010
 * #312; Feature 011 #339): its breadcrumb, label, H1 and lead in that order and in surface-base,
 * the icon in its tile, no link on the field but the breadcrumb's, and the H1's size, the field's
 * corners and the room under the breadcrumb on both sides of 640 and 1,024 px.
 */
export function testHeadingOnField(list: HeadingOnField): void {
	const { path, heading: text } = list;

	test(`${path} opens on the deep field with its breadcrumb, the label ${text.label}, the H1 ${text.title} and its lead, one under another on a phone and each in surface-base, with the ${list.icon} icon in the heading's tile and no link on the field but the breadcrumb's`, async ({
		page,
	}) => {
		const response = await page.goto(path);
		expect(response?.status(), `GET ${path}`).toBe(200);
		const main = page.getByRole("main");
		await expect(main.getByRole("heading", { level: 1 })).toHaveText(text.title);
		await expectBreadcrumb(page, list.crumbs, list.current ?? text.title);
		await expect(main.getByText(text.lead, { exact: true })).toBeVisible();

		const heading = listHeading(page, text);
		await expect(heading.label, "the label above the H1").toBeVisible();
		await expect(
			heading.field.getByRole("link"),
			"the field's only links are the breadcrumb's",
		).toHaveText(list.crumbs.map(([label]) => label));
		// Lucide marks each icon's <svg> with the class "lucide-<name>", the one thing on the page that
		// tells two icons apart (Product Owner, 2026-11-12: #248 comment 6827280781, item 1). The
		// tile's icon is its span's child: /search's search pill shows the same icon on the field
		// (#433).
		const icon = await boxOf(
			heading.field.locator(`span > svg.lucide-${list.icon}`),
			"the tile's icon",
		);
		expect([icon.width, icon.height], "the tile's icon is 24 px").toEqual([24, 24]);
		expect(icon.x + icon.width, "the tile is left of the H1").toBeLessThanOrEqual(
			(await boxOf(heading.title, "the H1")).x,
		);
		await expectHeadingOnField(page, path, heading);
	});

	test(`the H1 of ${path} is 26 px below 640 px, 36 px from 640 px and 42 px from 1,024 px, the field's lower corners 24 px and from 640 px 32 px, the heading 24 px under the breadcrumb and from 640 px 32 px, and nothing is past the window at any of these widths`, async ({
		page,
	}) => {
		await page.goto(path);
		const heading = listHeading(page, text);
		for (const row of LIST_HEADING_WIDTHS) await expectHeadingAtWidth(page, path, heading, row);
	});
}

/**
 * When `ListOnField`'s items are published: before any real item and any other test's, so they
 * end a list.
 */
export const LIST_END = "2001-01-01T03:00:00.000Z";

/**
 * A list page of rows that opens on the deep field (Feature 010 #312; spec #311 "Decisions", 3 and
 * 4): the About section's Documents, until their pages' ticket (#712).
 */
export interface ListOnField extends HeadingOnField {
	/** The collection the list shows. */
	collection: string;
	/** The fixed number of items a page of the list shows. */
	pageSize: number;
	/** What the list says with no published item. */
	noneYet: string;
	/** What a page past the last one says. */
	pastLast: string;
	/** The actor whose fixtures the suite makes, once its `beforeAll` has run. */
	admin: () => CmsActor;
	/**
	 * A new item of the list, published at `LIST_END`, before every other item, so it follows them
	 * and the suite's other tests still find their own on the first page.
	 */
	publishItem: (label: string) => Promise<DraftFixture>;
	/**
	 * For a list whose rows move without a picture (Feature 010 #314): the motion case reads each
	 * item's reveal.
	 */
	itemsMove?: "rows";
}

/**
 * Declare the tests of a list's heading on the deep field and of what follows it (Feature 010
 * #312): the list with no item at all, the heading's parts and
 * sizes (`testHeadingOnField`), the items and the
 * pager over the field's lower edge, each empty state there, the keyboard from the breadcrumb with
 * the field's focus ring, the motion case and the page without JavaScript. The suite calls it
 * first, while the runtime holds only its own items: the list with no item returns each to draft
 * and publishes it again at its own date (`whileNonePublished`).
 */
export function testListOnField(list: ListOnField): void {
	const { path, heading: text } = list;
	/** Fail unless the empty state reading `message` lies where the items would be, with no pager. */
	const expectEmptyOverEdge = async (page: Page, message: string) => {
		const state = page.getByRole("main").getByText(message, { exact: true });
		await expect(state).toBeVisible();
		await expect(cardList(page).pager).toHaveCount(0);
		// The message's white card is the block that follows the heading.
		await expectStartsOverFieldEdge(page, state.locator("xpath=.."), "the message's card");
	};
	/** Publish one more item than a page holds, so the page is full and the pager shows. */
	const fillPastOnePage = async (label: string) => {
		for (let index = 0; index <= list.pageSize; index += 1) {
			await list.publishItem(`${label}-${String(index).padStart(2, "0")}`);
		}
	};

	test(`with nothing published, ${path} shows ${list.noneYet} over the field's lower edge, with no item and no pager`, async ({
		page,
	}) => {
		test.setTimeout(90_000);
		await whileNonePublished(list.admin(), list.collection, async () => {
			const response = await page.goto(path);
			expect(response?.status(), `GET ${path}`).toBe(200);
			await expect(cardList(page).cards).toHaveCount(0);
			await expectEmptyOverEdge(page, list.noneYet);
		});
	});

	testHeadingOnField(list);

	test(`what follows the heading of ${path} starts over the field's lower edge, 64 px above it below 640 px and 88 px from 640 px, where the field's own content ends 96 px and 128 px above it: the items and the pager, 32 px apart`, async ({
		page,
	}) => {
		test.setTimeout(90_000);
		await fillPastOnePage("edge");
		await page.goto(path);
		const heading = listHeading(page, text);
		const { cards, grid, pager } = cardList(page);
		await expect(cards).toHaveCount(list.pageSize);
		await expect(pager.getByRole("link", { name: "หน้าถัดไป" })).toBeVisible();
		await expectBlocksOverFieldEdge(
			page,
			heading.field,
			[heading.lead],
			[
				["the items", grid],
				["the pager", pager],
			],
		);
	});

	test(`${path} shows its empty state where its items would be, over the field's lower edge, with its way back and no pager: ${list.pastLast} for a page past the last`, async ({
		page,
	}) => {
		const address = `${path}?page=10000`;
		await expectFilteredEmpty(page, address, {
			message: list.pastLast,
			back: { label: "กลับไปหน้าแรกของรายการ", href: path },
		});
		await page.setViewportSize(DESKTOP_VIEWPORT);
		await page.goto(address);
		await expectEmptyOverEdge(page, list.pastLast);
	});

	test(`on ${path} the keyboard goes from the breadcrumb, on the field with its accent-warm focus ring drawn whole, to the first item`, async ({
		page,
	}) => {
		await list.publishItem("keyboard");
		await page.goto(path);
		await expect(cardList(page).cards.first()).toBeVisible();
		const crumbs = page.getByRole("navigation", { name: "เส้นทางนำทาง" }).getByRole("link");
		await crumbs.first().focus();
		for (const [index, [label]] of list.crumbs.entries()) {
			await expect(crumbs.nth(index), `the ${label} crumb`).toBeFocused();
			await page.keyboard.press("Tab");
		}
		const next = cardList(page).cards.first().getByRole("link").first();
		await expect(next, "what follows the breadcrumb").toBeFocused();

		// The crumbs' ring is read after the order, which today's page already holds, so a red run
		// reaches it before it fails here (CODING_STANDARDS "Tests").
		const accentWarm = await tokenColor(page, "accent-warm");
		for (const [index, [label]] of list.crumbs.entries()) {
			const crumb = listHeading(page, text).breadcrumb.getByRole("link").nth(index);
			await expectFocusRingWhole(crumb, `the ${label} crumb`);
			await expect(crumb, `the ${label} crumb: the field's focus ring`).toHaveCSS(
				"outline-color",
				accentWarm,
			);
		}
	});

	/** What the motion case says the items do. */
	const itemsMotion = list.itemsMove
		? `; each row reveals as it comes into the window and shows whole while it holds the keyboard's focus`
		: "";
	test(`${path} moves only when motion is allowed: the heading and then the lead rise in as the page opens, while the breadcrumb, ${itemsMotion ? "" : "the items, "}the pager and an empty state show at once${itemsMotion}, and nothing moves by itself for more than five seconds; with reduced motion preferred, and on paper, nothing moves, and the page's height and each part's place are the same either way`, async ({
		page,
	}) => {
		test.setTimeout(120_000);
		await fillPastOnePage("motion");
		const { cards, grid, pager } = cardList(page);
		const moving = list.itemsMove ? { grid, cards } : { grid };
		await expectListMovesOnlyWhenAllowed(
			page,
			path,
			listHeading(page, text),
			[...(itemsMotion ? [] : [["the items", grid] as [string, Locator]]), ["the pager", pager]],
			moving,
			{ path: `${path}?page=10000`, message: list.pastLast },
		);
	});

	test.describe(`${path} without JavaScript`, () => {
		test.use({ javaScriptEnabled: false });

		test(`${path} shows its heading with its label, its lead and its items`, async ({ page }) => {
			await list.publishItem("no-js");
			await page.goto(path);
			await expect(cardList(page).cards.first()).toBeVisible();
			await expect(page.getByRole("heading", { level: 1 })).toHaveText(text.title);
			await expect(page.getByRole("main").getByText(text.lead, { exact: true })).toBeVisible();
			await expect(listHeading(page, text).label, "the label above the H1").toBeVisible();
		});
	});
}

/** The Homepage's description, the office summary sentence (src/lib/office-summary.ts). */
export const OFFICE_SUMMARY =
	"ศูนย์กลางข้อมูล บริการ และการประสานงานด้านสุขภาพของประชาชนในอำเภอสอง จังหวัดแพร่";

/**
 * The Homepage hero's headline, which names the hero, and the subline under it (Feature 021 #694;
 * the Product Owner's words, 2026-12-27: #692 comment 8115423830).
 */
export const HOMEPAGE_HEADLINE = "ดูแลสุขภาพ เคียงข้างชุมชน เพื่อคนอำเภอสอง";
export const HOMEPAGE_SUBLINE = "ค้นหาบริการ ข่าวสาร ประกาศ และความรู้สุขภาพ";

/**
 * The Homepage sections' headings, the design's interface text (Feature 021 #694; spec #692 "The
 * Homepage").
 */
export const HOMEPAGE_HEADINGS = {
	leadership: "ผู้บริหาร",
	services: "บริการประชาชน",
	news: "ข่าวประชาสัมพันธ์",
	announcements: "ประกาศ",
	health: "ความรู้สุขภาพ",
	activities: "ภาพกิจกรรม",
	quickAccess: "ข้อมูลและเอกสารสำคัญ",
	contact: "ติดต่อสำนักงาน",
} as const;

/**
 * A Homepage section, the region whose whole name is its heading: a Featured item's card is a
 * region named by its title, which can hold a section's name, as an Announcement's holds "ประกาศ"
 * (#245 retro).
 */
export function homepageSection(page: Page, heading: string) {
	return page.getByRole("region", { name: heading, exact: true });
}

/** What a link is: its address, its text with white space collapsed, and its target or null. */
export function linkFacts(
	link: Locator,
): Promise<{ href: string | null; text: string; target: string | null }> {
	return link.evaluate((element) => ({
		href: element.getAttribute("href"),
		text: (element.textContent ?? "").replace(/\s+/g, " ").trim(),
		target: element.getAttribute("target"),
	}));
}

/**
 * The menu's entry named `label`, a link to its section. It is on the page while the menu is closed
 * too, so a test reads its mark without opening the menu.
 */
export function menuEntry(page: Page, label: string) {
	return page.locator("#site-menu h2").getByText(label, { exact: true });
}

/** The header's identity, the logo and the site title: its first link to the Homepage. */
export function siteIdentityLink(page: Page) {
	return page.getByRole("banner").locator('a[href="/"]').first();
}

/**
 * Fail unless `part` is on the page for assistive technology and out of sight: it takes no more
 * than a pixel of the page, as Tailwind's `sr-only` leaves it.
 */
export async function expectVisuallyHidden(part: Locator, label: string): Promise<void> {
	const box = await boxOf(part, label);
	expect(Math.max(box.width, box.height), `${label} takes no room in sight`).toBeLessThanOrEqual(1);
}

/**
 * The card or row a list page shows for the item titled `title`. On a record's page, whose own
 * `<article>` holds every title it lists, read the rows inside their section instead
 * (`section.getByRole("article")`): this one also matches the page (#316).
 */
export function listedItem(page: Page, title: string) {
	return page.getByRole("main").getByRole("article").filter({ hasText: title });
}

/**
 * What a destination's card on /about shows at the window's width (Feature 014 #420;
 * spec #417 "The cards"): its
 * name's level and type, its surface's fill and radius and from 640 px whether it is 144 px high or
 * more, its icon tile's size, radius and fill and its icon's size and colour, its summary, its
 * arrow's size and colour, the colour 16 px in from its lower right corner (the circle), and below
 * 640 px how far the name's and the arrow's centres lie from the icon's. The
 * summary reads "none" where the card has none, "hidden" where it is not shown, or else its colour,
 * type and words, whether it is cut ("three lines" where its words take more, else "whole") and
 * whether it shows `min(3, its lines)` lines, clamped exactly when it takes more. Read in the page,
 * so a part the card lacks reads as missing rather than stopping the read.
 */
function destinationCardParts(card: Locator, phone: boolean) {
	return card.evaluate((article, phone) => {
		const style = (element: Element) => getComputedStyle(element);
		const centre = (element: Element | null) => {
			if (!element) return undefined;
			const box = element.getBoundingClientRect();
			return box.y + box.height / 2;
		};
		const heading = article.querySelector("h2, h3");
		const summary = article.querySelector("p");
		const arrow = article.querySelector("svg.lucide-arrow-right");
		const icon = article.querySelector('[data-testid="service-icon"]');
		const surface = article.querySelector('[data-testid="service-surface"]');
		const box = (surface ?? article).getBoundingClientRect();
		// 16 px in from the corner, inside the card's 22 px rounding and the circle.
		const corner = document
			.elementsFromPoint(box.right - 16, box.bottom - 16)
			.find(
				(element) =>
					article.contains(element) &&
					!/^rgba\(.*,\s*0\)$|^transparent$/.test(style(element).backgroundColor),
			);
		const readSummary = (summary: HTMLElement) => {
			const line = Number.parseFloat(style(summary).lineHeight);
			const shown = Math.round(summary.getBoundingClientRect().height / line);
			const lines = Math.round(summary.scrollHeight / line);
			const clamped = summary.scrollHeight > summary.clientHeight;
			return {
				colour: style(summary).color,
				type: [style(summary).fontSize, style(summary).lineHeight],
				words: summary.textContent?.trim(),
				cut: lines > 3 ? "three lines" : "whole",
				asCut: shown === Math.min(3, lines) && clamped === lines > 3,
			};
		};
		return {
			heading: heading && {
				level: heading.tagName,
				type: [style(heading).fontSize, style(heading).lineHeight, style(heading).fontWeight],
			},
			surface: surface && {
				fill: style(surface).backgroundColor,
				radius: style(surface).borderTopLeftRadius,
				tall: phone ? undefined : box.height >= 144,
			},
			summary: !summary
				? "none"
				: summary.getClientRects().length === 0
					? "hidden"
					: readSummary(summary),
			tile: icon && {
				size: [icon.getBoundingClientRect().width, icon.getBoundingClientRect().height],
				radius: style(icon).borderTopLeftRadius,
				fill: style(icon).backgroundColor,
				icon: icon.querySelector("svg") && {
					size: [
						icon.querySelector("svg")!.getBoundingClientRect().width,
						icon.querySelector("svg")!.getBoundingClientRect().height,
					],
					colour: style(icon.querySelector("svg")!).color,
				},
			},
			arrow: arrow && {
				size: [arrow.getBoundingClientRect().width, arrow.getBoundingClientRect().height],
				colour: style(arrow).color,
			},
			corner: corner && style(corner).backgroundColor,
			oneLine:
				phone && icon && heading && arrow
					? [centre(heading)! - centre(icon)!, centre(arrow)! - centre(icon)!].map((gap) =>
							Math.round(Math.abs(gap)),
						)
					: undefined,
		};
	}, phone);
}

/**
 * What `destinationCardParts` reads of a destination's card as spec #338 and #417 set it: the name
 * an H2 at 18 / 30 semibold; white, radius 22, from 640 px 144 px high or more; the summary at
 * 14 / 22 in `text-secondary-on-soft` from 640 px, `summary`'s words cut as `summary.cut` says,
 * hidden below 640 px, and "none" for a card with no summary; the `surface-soft` icon tile of 48 px
 * with radius 14 below 640 px and 56 px with radius 18 from 640 px, its icon 24 px in
 * `brand-primary`; the 20 px arrow in `brand-primary`; the `surface-soft` circle in the corner;
 * below 640 px the icon, the name and the arrow centred on one line.
 */
async function destinationCardPartsAsSpecified(
	page: Page,
	phone: boolean,
	summary: { words: string; cut: "three lines" | "whole" } | "none",
) {
	return {
		heading: { level: "H2", type: ["18px", "30px", "600"] },
		surface: {
			fill: await tokenColor(page, "surface-base"),
			radius: "22px",
			tall: phone ? undefined : true,
		},
		summary:
			summary === "none"
				? "none"
				: phone
					? "hidden"
					: {
							colour: await tokenColor(page, "text-secondary-on-soft"),
							type: ["14px", "22px"],
							...summary,
							asCut: true,
						},
		tile: {
			size: phone ? [48, 48] : [56, 56],
			radius: phone ? "14px" : "18px",
			fill: await tokenColor(page, "surface-soft"),
			icon: { size: [24, 24], colour: await tokenColor(page, "brand-primary") },
		},
		arrow: { size: [20, 20], colour: await tokenColor(page, "brand-primary") },
		corner: await tokenColor(page, "surface-soft"),
		// From 640 px the parts sit at the card's top, which this does not read.
		oneLine: phone ? [0, 0] : undefined,
	};
}

/** A destination /about shows as a white card (spec #417 "The cards"). */
export interface DestinationCard {
	title: string;
	href: string;
	/** The Lucide name of its icon: its page's heading icon, or `network`. */
	icon: string;
	/** Its summary's words, or none. */
	summary?: string;
}

/**
 * The destination cards in `items`, the list items of /about's grid, read against
 * `cards`, in order: each one link to its address named by its H2 alone, with its icon in a
 * decorative tile; and at each of `widths` no horizontal scroll, `perRowAt(width)` cards to a row,
 * 12 px apart both ways below 640 px and 20 px from 640 px, each card's parts as specified
 * (`destinationCardParts`) with its summary from 640 px, and each name on one line. The test
 * compares `seen` with `expected`; the viewport ends at the last width.
 */
export async function readDestinationCards(
	page: Page,
	items: Locator,
	cards: readonly DestinationCard[],
	perRowAt: (width: number) => number,
	widths: readonly number[],
) {
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	const each = [];
	for (const [index, { title }] of cards.entries()) {
		const item = items.nth(index);
		const links = item.getByRole("link");
		const one = (await links.count()) === 1;
		const h2 = item.getByRole("heading", { level: 2 });
		each.push({
			links: await links.count(),
			named: await item.getByRole("link", { name: title, exact: true }).count(),
			href: one ? await links.getAttribute("href") : "not one link",
			h2: (await h2.count()) === 1 ? (await h2.textContent())?.trim() : "no H2",
			icon: await item.evaluate((cell) => {
				const tile = cell.querySelector('[data-testid="service-icon"]');
				const svg = tile?.querySelector("svg");
				return tile && svg
					? {
							hidden: tile.getAttribute("aria-hidden"),
							names: [...svg.classList].filter((name) => name.startsWith("lucide-")),
						}
					: "no icon tile";
			}),
		});
	}
	seen.cards = each;
	expected.cards = cards.map(({ title, href, icon }) => ({
		links: 1,
		named: 1,
		href,
		h2: title,
		// Lucide adds an older name's class to some icons, such as `lucide-user-2` to `user-round`.
		icon: { hidden: "true", names: expect.arrayContaining([`lucide-${icon}`]) },
	}));
	for (const width of widths) {
		await page.setViewportSize({ width, height: 900 });
		await page.mouse.move(0, 0);
		const phone = width < 640;
		const boxes = [];
		for (const item of await items.all()) boxes.push(await boxOf(item, `a card at ${width} px`));
		const rows = await itemsPerRow(items);
		const below = boxes[rows[0]];
		const parts = [];
		for (const item of await items.all()) parts.push(await destinationCardParts(item, phone));
		const nameLines = [];
		for (const item of await items.all()) {
			nameLines.push((await shownLines(item.getByRole("heading", { level: 2 }))).lines);
		}
		seen[width] = {
			scrolls: await page.evaluate(
				() => document.documentElement.scrollWidth > document.documentElement.clientWidth,
			),
			rows,
			across: rows[0] > 1 ? Math.round(boxes[1].x - boxes[0].x - boxes[0].width) : undefined,
			down: below ? Math.round(below.y - boxes[0].y - boxes[0].height) : undefined,
			parts,
			nameLines,
		};
		const perRow = perRowAt(width);
		const rowsExpected: number[] = [];
		for (let left = cards.length; left > 0; left -= perRow) {
			rowsExpected.push(Math.min(perRow, left));
		}
		const gap = phone ? 12 : 20;
		const partsExpected = [];
		for (const { summary } of cards) {
			partsExpected.push(
				await destinationCardPartsAsSpecified(
					page,
					phone,
					summary === undefined ? "none" : { words: summary, cut: "whole" },
				),
			);
		}
		expected[width] = {
			scrolls: false,
			rows: rowsExpected,
			across: rowsExpected[0] > 1 ? gap : undefined,
			down: rowsExpected.length > 1 ? gap : undefined,
			parts: partsExpected,
			// Every name takes one line from 320 to 1,440 px (spec #417 "Measured in the prototype").
			nameLines: cards.map(() => 1),
		};
	}
	return { seen, expected };
}

/**
 * The addresses the keyboard reaches, in order, in `count` presses of Tab from `start`: each
 * focused link's `href`.
 */
export async function keyboardHrefsFrom(page: Page, start: Locator, count: number) {
	const order: Array<string | null | undefined> = [];
	if ((await start.count()) !== 1) return order;
	await start.focus();
	for (let press = 0; press < count; press++) {
		await page.keyboard.press("Tab");
		order.push(await page.evaluate(() => document.activeElement?.getAttribute("href")));
	}
	return order;
}

/**
 * Fail unless each of `cards` on the page at `path`, found in `list`, behaves under the pointer and
 * under focus as `HomeServiceCard` does (`expectServiceCardInteraction`), with its name, summary
 * and arrow `surface-base` and its icon tile `accent-warm` with a `brand-dark` icon under the
 * pointer, opens its page by Enter, and with motion allowed rises 8 px under the pointer, a press
 * on the strip it left still opening its page (spec #417 "The cards"). Reduced motion is preferred
 * again at the end.
 */
export async function expectDestinationCardsUnderPointer(
	page: Page,
	path: string,
	list: Locator,
	cards: readonly DestinationCard[],
): Promise<void> {
	for (const { title, href, summary } of cards) {
		const card = list.getByRole("article").filter({ hasText: title });
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto(path);
		await expectServiceCardInteraction(page, card, title);
		await card.getByRole("link").hover();
		const pointed = await card.evaluate((article) => {
			const colour = (selector: string) => {
				const part = article.querySelector(selector);
				return part && getComputedStyle(part).color;
			};
			const tile = article.querySelector('[data-testid="service-icon"]');
			return {
				name: colour("h2"),
				summary: colour("p"),
				arrow: colour("svg.lucide-arrow-right"),
				tile: tile && getComputedStyle(tile).backgroundColor,
				icon: colour('[data-testid="service-icon"] svg'),
			};
		});
		const white = await tokenColor(page, "surface-base");
		expect(pointed, `${title} under the pointer`).toEqual({
			name: white,
			summary: summary === undefined ? null : white,
			arrow: white,
			tile: await tokenColor(page, "accent-warm"),
			icon: await tokenColor(page, "brand-dark"),
		});
		await card.getByRole("link").press("Enter");
		await expect(page, `${title} by Enter`).toHaveURL(href);
		// A press on the tile a citizen points at, and on the card's lower corner, opens the page
		// (CODING_STANDARDS "Tests": a card whose whole surface is one link).
		for (const where of ["its tile", "its lower corner"]) {
			await page.goto(path);
			await card.scrollIntoViewIfNeeded();
			const tile = await boxOf(card.getByTestId("service-icon"), `${title}: the tile`);
			const middle = { x: tile.x + tile.width / 2, y: tile.y + tile.height / 2 };
			if (where === "its tile") {
				await pressInside(page, card.getByRole("link"), middle, `${title}, ${where}`);
			} else {
				await pressLowerCorner(page, card.getByRole("link"), title);
			}
			await expect(page, `${title} from ${where}`).toHaveURL(href);
		}
		await page.goto(path);
		await expectRisesUnderPointer(page, card, card.getByTestId("service-surface"), 8);
		await expect(page, `${title} from the strip the lift left`).toHaveURL(href);
	}
	await page.emulateMedia({ reducedMotion: "reduce" });
}

/** The widest header on the field (a MOIT's page), 48 rem. */
export const HEADER_WIDEST = 768;

/** The page's gutter beside its column: 16 px, 24 px from 768 and 40 px from 1,100 (#693). */
export const gutterAt = (width: number) => (width < 768 ? 16 : width < 1100 ? 24 : 40);

/**
 * A page as it lies on the deep field, such as a MOIT's: the field, the breadcrumb, the header and
 * the title.
 */
export function fieldParts(page: Page) {
	const field = deepField(page);
	return {
		field,
		breadcrumb: field.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		header: field.locator("header"),
		title: field.getByRole("heading", { level: 1 }),
	};
}

/**
 * The border width the stylesheet gives `part`, as written: Chromium draws a border in whole pixels
 * and reports a 1.5 px one as 1 px in its computed style, at one or two device pixels to the CSS
 * pixel alike (Playwright 1.63.0's Chromium), so the drawn width cannot tell 1.5 px from 1 px.
 */
export function declaredBorderWidth(part: Locator) {
	return part.evaluate((element) => {
		const widths: string[] = [];
		const read = (rules: CSSRuleList) => {
			for (const rule of rules) {
				if (rule instanceof CSSStyleRule && element.matches(rule.selectorText)) {
					const width = rule.style.getPropertyValue("border-top-width");
					if (width) widths.push(width);
				} else if ("cssRules" in rule) {
					read((rule as CSSGroupingRule).cssRules);
				}
			}
		};
		for (const sheet of document.styleSheets) read(sheet.cssRules);
		return widths.at(-1) ?? "none";
	});
}

/** Where the field's lower edge lies in the window, as the page is laid out now. */
export async function fieldEdge(field: Locator, label: string): Promise<number> {
	const box = await boxOf(field, `${label}: the field`);
	return box.y + box.height;
}

/** A pill's fill, words' colour, type (size, line, weight) and edge, as the page is now. */
export function pillStyle(pill: Locator) {
	return pill.evaluate((element) => {
		const style = getComputedStyle(element);
		return {
			fill: style.backgroundColor,
			colour: style.color,
			type: [style.fontSize, style.lineHeight, style.fontWeight],
			edge: style.borderTopStyle === "solid" ? style.borderTopWidth : "none",
		};
	});
}

/** One title-named native target over the card's whole surface, and one keyboard stop. */
export async function expectWholeCardLink(
	page: Page,
	card: Locator,
	title: string,
	level: 2 | 3 | 4,
) {
	const link = card.getByRole("link", { name: title, exact: true });
	const heading = card.getByRole("heading", { name: title, level, exact: true });
	await expect(card.getByRole("link")).toHaveCount(1);
	await expect(link).toHaveJSProperty("tagName", "A");
	await expect(link).toHaveAccessibleName(title);
	await expect(link.locator('a, button, input, select, textarea, [tabindex="0"]')).toHaveCount(0);
	await expect(heading).toBeVisible();
	await card.scrollIntoViewIfNeeded();
	await page.mouse.move(0, 0);
	expect(await link.boundingBox()).toEqual(await card.boundingBox());
	await link.focus();
	await page.keyboard.press("Tab");
	expect(
		await card.evaluate((el) => el.contains(document.activeElement)),
		"one stop per card",
	).toBe(false);
	await page.keyboard.press("Shift+Tab");
	await expect(link).toBeFocused();
	return link;
}

/**
 * A destination's card on /about (Feature 014 #420; spec #417 "The cards"): the
 * whole-card link named by the name, an H2; at rest a white card with
 * the `card` shadow; under the pointer the card turns brand-primary with the `deep` shadow and,
 * with reduced motion preferred, stays in its place; the focus ring, the global 3 px outline, lies
 * inside the card's edge, brand-primary at rest and accent-warm while the card is brand-primary
 * under the pointer. Its rise with motion allowed is its own case.
 */
async function expectServiceCardInteraction(page: Page, card: Locator, title: string) {
	const link = await expectWholeCardLink(page, card, title, 2);
	const surface = card.getByTestId("service-surface");
	const green = await tokenColor(page, "brand-primary");
	await link.blur();
	await page.mouse.move(0, 0);
	/** The surface's fill and shadow, and its box. */
	const read = async () => ({
		fill: await surface.evaluate((element) => getComputedStyle(element).backgroundColor),
		shadow: await surface.evaluate((element) => getComputedStyle(element).boxShadow),
		box: await boxOf(surface, "the card's surface"),
	});
	const { box: restingBox, ...resting } = await read();
	await link.hover();
	const { box: pointedBox, ...pointed } = await read();
	await link.focus();
	const ringPointed = await link.evaluate((element) => getComputedStyle(element).outlineColor);
	await page.mouse.move(0, 0);
	const ring = await link.evaluate((element) => {
		const style = getComputedStyle(element);
		return { width: style.outlineWidth, offset: style.outlineOffset, colour: style.outlineColor };
	});
	expect({ resting, pointed, moved: pointedBox.y !== restingBox.y, ring, ringPointed }).toEqual({
		resting: {
			fill: await tokenColor(page, "surface-base"),
			shadow: await tokenShadow(page, "card"),
		},
		pointed: { fill: green, shadow: await tokenShadow(page, "deep") },
		// With reduced motion preferred, as the suites run, the card stays in its place.
		moved: false,
		// 4 px inside the link's box, which is the card's: the 3 px ring lies on the card.
		ring: { width: "3px", offset: "-4px", colour: green },
		ringPointed: await tokenColor(page, "accent-warm"),
	});
	return link;
}

/** What a page's header on the field shows, for `readHeaderOnField`. */
export interface HeaderOnField {
	/**
	 * The pills over the title in order, each its words on the field, outlined in white, as a
	 * MOIT's fiscal year; none for a page whose header has no pill.
	 */
	pills: Array<{ words: string; look: "outlined" }>;
	/**
	 * The words that open the title in `accent-warm`, as a MOIT's "MOIT n" (Feature 013 #395); none
	 * where the whole title is in `surface-base`, as on every other page with this header.
	 */
	titlePrefix?: string;
	/** The line under the title as staff typed it, and on how many lines it shows at 1,440 px. */
	under?: { text: string; lines: number };
}

/**
 * A page's header on the deep field as it is now and as spec #311 and #338 "The three pages: the
 * header" set it (docs/design/DESIGN.md §9.1): at 320, 375 and 1,440 px the breadcrumb in white;
 * 24 px under it the row of pills, each with its 1 px edge in its look, the next 8 px beside the
 * one before it or, where the row wraps, at the row's start 8 px under it; the title under them, or
 * 24 px under the breadcrumb without a pill, its words in `surface-base` after the `titlePrefix`
 * in `accent-warm` where it has one; each on the field, the header 48 rem wide at most; and
 * the line under the title at body-large in white with the line breaks staff typed. The test
 * compares `seen` with `expected`, beside its own reads.
 */
export async function readHeaderOnField(page: Page, header: HeaderOnField) {
	const parts = fieldParts(page);
	const onField = (await parts.field.count()) === 1;
	const seen: Record<string, unknown> = { field: onField };
	const expected: Record<string, unknown> = { field: true };
	if (!onField) return { seen, expected };
	const white = await tokenColor(page, "surface-base");
	const look = {
		outlined: { fill: "rgba(0, 0, 0, 0)", colour: white },
		warm: {
			fill: await tokenColor(page, "accent-warm"),
			colour: await tokenColor(page, "brand-dark"),
		},
	};
	const pills = header.pills.map(({ words }) => parts.field.getByText(words, { exact: true }));
	for (const viewport of [MOBILE_VIEWPORT, PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
		await page.setViewportSize(viewport);
		const at = `at ${viewport.width} px`;
		const field = await boxOf(parts.field, `${at}: the field`);
		const crumbs = await boxOf(parts.breadcrumb, `${at}: the breadcrumb`);
		const title = await boxOf(parts.title, `${at}: the title`);
		const boxes: Array<Awaited<ReturnType<typeof boxOf>>> = [];
		for (const [index, pill] of pills.entries()) {
			boxes.push(await boxOf(pill, `${at}: ${header.pills[index].words}'s pill`));
		}
		const styles = [];
		for (const pill of pills) styles.push(await pillStyle(pill));
		const above = boxes.length > 0 ? boxes[0] : title;
		seen[viewport.width] = {
			onField: [crumbs, ...boxes, title].every(
				(box) => box.y >= field.y && box.y + box.height <= field.y + field.height,
			),
			underCrumbs: Math.round(above.y - crumbs.y - crumbs.height),
			// Each pill follows the one before it 8 px beside it, or starts the next row at the row's
			// start 8 px under it.
			pillsInRow: boxes.slice(1).map((box, index) => {
				const before = boxes[index];
				return Math.abs(box.y - before.y) <= 1
					? Math.round(box.x - before.x - before.width) === 8
					: Math.round(box.x - boxes[0].x) === 0 &&
							Math.round(box.y - before.y - before.height) === 8;
			}),
			titleUnderPills: boxes.every((box) => title.y >= box.y + box.height),
			headerWidth: Math.round((await boxOf(parts.header, `${at}: the header`)).width),
			pills: styles,
			white: [
				await parts.breadcrumb
					.getByRole("link")
					.first()
					.evaluate((link) => getComputedStyle(link).color),
				await parts.breadcrumb
					.locator('[aria-current="page"]')
					.evaluate((crumb) => getComputedStyle(crumb).color),
				await parts.title.evaluate((heading) => getComputedStyle(heading).color),
			],
			// The title's words in runs of one colour, in reading order: the lead's run, then the rest.
			titleRuns: await parts.title.evaluate((heading, prefix) => {
				const runs: Array<{ words: string; colour: string }> = [];
				const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
				for (let node = walker.nextNode(); node; node = walker.nextNode()) {
					const words = node.textContent?.trim();
					if (!words || !node.parentElement) continue;
					const colour = getComputedStyle(node.parentElement).color;
					const last = runs.at(-1);
					if (last?.colour === colour) last.words += ` ${words}`;
					else runs.push({ words, colour });
				}
				return runs.map(({ words, colour }, index) =>
					index === 0 && prefix ? { words, colour } : { colour },
				);
			}, header.titlePrefix),
		};
		expected[viewport.width] = {
			onField: true,
			underCrumbs: 24,
			pillsInRow: boxes.slice(1).map(() => true),
			titleUnderPills: true,
			headerWidth: Math.min(HEADER_WIDEST, viewport.width - 2 * gutterAt(viewport.width)),
			pills: header.pills.map((pill) => ({
				...look[pill.look],
				type: ["13px", "20px", "600"],
				edge: "1px",
			})),
			white: [white, white, white],
			titleRuns: header.titlePrefix
				? [{ words: header.titlePrefix, colour: look.warm.fill }, { colour: white }]
				: [{ colour: white }],
		};
	}

	if (header.under) {
		await page.setViewportSize(DESKTOP_VIEWPORT);
		const under = parts.header.getByText(header.under.text.split("\n")[0]);
		const shown = (await under.count()) === 1;
		seen.under = shown && {
			text: await under.innerText(),
			shown: await shownLines(under),
			colour: await under.evaluate((text) => getComputedStyle(text).color),
			// body-large, 18 / 30.
			type: await under.evaluate((text) => {
				const style = getComputedStyle(text);
				return [style.fontSize, style.lineHeight];
			}),
			underTitle:
				(await boxOf(under, "the line under the title")).y >=
				(await boxOf(parts.title, "the title")).y + (await boxOf(parts.title, "the title")).height,
		};
		expected.under = {
			text: header.under.text,
			shown: { lines: header.under.lines, clamped: false },
			colour: white,
			type: ["18px", "30px"],
			underTitle: true,
		};
	}
	return { seen, expected };
}

/** The value a record page states for one of its details, by the detail's Thai name. */
export function detailOf(page: Page, name: string) {
	return page
		.getByRole("main")
		.locator("dl > div")
		.filter({ has: page.getByRole("term").filter({ hasText: new RegExp(`^${name}$`) }) })
		.getByRole("definition");
}

/** The site title and title separator the native settings name, with the shell's fallbacks. */
export async function siteTitleParts(
	admin: CmsActor,
): Promise<{ siteTitle: string; separator: string }> {
	const read = await cmsRequest(admin, "/_emdash/api/settings");
	expect(read.ok, "the native settings read").toBe(true);
	const settings = (nativeDataOf(read) ?? {}) as {
		title?: string;
		seo?: { titleSeparator?: string };
	};
	return {
		siteTitle: settings.title?.trim() || DEFAULT_SITE_TITLE,
		separator: settings.seo?.titleSeparator || " | ",
	};
}

/**
 * The runtime's own published entries that a suite returns to draft for a test, such as the demo
 * dataset's or the Product Owner's, and publishes again when the test ends at their own
 * publication date (CODING_STANDARDS "Tests", shared runtime state). Their revision history keeps
 * the round trip, which the native API cannot undo. An entry that is scheduled, unpublished, or has
 * unpublished changes that publishing would release, is left alone and the test skips.
 *
 * Platform behaviour relied on (emdash 1.1.0): a content read by id or slug finds an entry outside
 * the trash, and carries `draftRevisionId` while the entry has changes not yet published
 * (src/database/repositories/content.ts findByIdOrSlug, src/emdash-runtime.ts hydrateDraftData).
 * POST …/publish takes `publishedAt` (src/astro/routes/api/content/[collection]/[id]/publish.ts).
 *
 * A test that times out runs on beside its afterEach: @playwright/test 1.63.0 sets the status to
 * "timedOut" and starts the hooks without stopping the test's body. So a borrow refuses once the
 * status is no longer "passed", and giveBack first waits for the unpublishes in flight (#367 retro:
 * a timed-out Homepage test left two demo Activities in draft, and the full suite's demo check
 * failed).
 */
export class BorrowedEntries {
	readonly #entries: Array<{ collection: string; fixture: DraftFixture; publishedAt: string }> = [];
	readonly #inFlight = new Set<Promise<unknown>>();

	/**
	 * The runtime's own entry `idOrSlug`, returned to draft for the running test, or undefined when
	 * there is none. The test skips when the entry is not simply published.
	 */
	async borrow(
		admin: CmsActor,
		collection: string,
		idOrSlug: string,
	): Promise<DraftFixture | undefined> {
		const read = await readEntry(admin, collection, idOrSlug);
		if (!read.ok) {
			expect(read.status, `reading ${collection}/${idOrSlug}: ${nativeRefusalOf(read)}`).toBe(404);
			return undefined;
		}
		const item = nativeItemOf(read)!;
		test.skip(
			item.status !== "published" || typeof item.draftRevisionId === "string",
			`the runtime's ${collection} entry "${idOrSlug}" is ${String(item.status)}${item.draftRevisionId ? " with unpublished changes" : ""}; the suite leaves it alone`,
		);
		const fixture = {
			id: String(item.id),
			slug: typeof item.slug === "string" && item.slug !== "" ? item.slug : idOrSlug,
			title: String((item.data as { title?: unknown }).title),
		};
		const status = test.info().status;
		if (status !== "passed") {
			throw new Error(`borrowing ${collection}/${fixture.slug} after the test ${status}`);
		}
		this.#entries.push({ collection, fixture, publishedAt: String(item.publishedAt) });
		const request = unpublishEntry(admin, collection, fixture.id);
		this.#inFlight.add(request);
		const unpublished = await request.finally(() => this.#inFlight.delete(request));
		expect(unpublished.ok, `unpublish ${fixture.slug}: ${nativeRefusalOf(unpublished)}`).toBe(true);
		return fixture;
	}

	/** A borrowed entry's own publication date, or undefined for any other entry. */
	publishedAtOf(id: string): string | undefined {
		return this.#entries.find((entry) => entry.fixture.id === id)?.publishedAt;
	}

	/** Publish every borrowed entry again at its own date, and fail unless each one is. */
	async giveBack(admin: CmsActor): Promise<void> {
		await Promise.allSettled(this.#inFlight);
		const failures: string[] = [];
		for (const { collection, fixture, publishedAt } of this.#entries.splice(0)) {
			try {
				const status = nativeItemOf(await readEntry(admin, collection, fixture.id))?.status;
				const stored =
					status === "published"
						? nativeItemOf(await readEntry(admin, collection, fixture.id))?.publishedAt
						: await publishEntryAt(admin, collection, fixture.id, publishedAt);
				if (Date.parse(String(stored)) !== Date.parse(publishedAt)) {
					failures.push(
						`${collection}/${fixture.slug} is published at ${String(stored)}, not ${publishedAt}`,
					);
				}
			} catch (error) {
				failures.push(
					`${collection}/${fixture.slug}: ${error instanceof Error ? error.message : String(error)}`,
				);
			}
		}
		expect(failures, "the runtime's own entries are published again as they were").toEqual([]);
	}
}

/** The `day`th of `month` of `year` at 10:00 in Thailand, as a fixture's stored instant. */
export const isoDay = (year: number, month: number, day: number) =>
	`${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T03:00:00.000Z`;

/**
 * The entries a test publishes to lead an ordered list (newest first, a page boundary), returned
 * to draft when the test ends, so a later test's own entries lead in turn (CODING_STANDARDS
 * "Tests"; #314 retro: 2031 Announcements left published pushed the paging test's own off the
 * first page). Call `release` from the suite's `test.afterEach`.
 */
export class LeadingEntries {
	readonly #entries: Array<{ collection: string; fixture: DraftFixture }> = [];

	/** Hold `fixture` of `collection`, which the test has just published, until `release`. */
	hold(collection: string, fixture: DraftFixture): void {
		this.#entries.push({ collection, fixture });
	}

	/**
	 * Unpublish every held entry before any result is judged, so one refusal leaves no other
	 * published, then fail unless each one was.
	 */
	async release(admin: CmsActor): Promise<void> {
		const refused: string[] = [];
		for (const { collection, fixture } of this.#entries.splice(0)) {
			const unpublished = await unpublishEntry(admin, collection, fixture.id);
			if (!unpublished.ok)
				refused.push(`${collection}/${fixture.slug}: ${nativeRefusalOf(unpublished)}`);
		}
		expect(refused, "every leading entry unpublished").toEqual([]);
	}
}

/**
 * The drawings `scope` shows (src/components/drawings), in order, by name, and whether assistive
 * technology is kept from each.
 */
export function drawingsShown(scope: Locator): Promise<{ names: string[]; hidden: boolean }> {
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

/**
 * The box of `part`'s own words, since the part's own box fills its column. An icon outside a link
 * counts with them: a separator that starts a line stands in the middle together with its words.
 */
function wordsBox(part: Locator) {
	return part.evaluate((element) => {
		const lines: DOMRect[] = [...element.querySelectorAll("svg")]
			.filter((icon) => icon.checkVisibility() && !icon.closest("a"))
			.map((icon) => icon.getBoundingClientRect());
		const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			if (!walker.currentNode.textContent?.trim()) continue;
			// A link's words count with the pill around them, which is what stands in the middle.
			const link = walker.currentNode.parentElement?.closest("a");
			const range = document.createRange();
			range.selectNodeContents(walker.currentNode);
			const boxes = link ? link.getClientRects() : range.getClientRects();
			// Words cut with an ellipsis run on, unseen, past the part that cuts them.
			const holder = walker.currentNode.parentElement!;
			const cut = getComputedStyle(holder).overflowX !== "visible";
			const { left, right } = holder.getBoundingClientRect();
			lines.push(
				...[...boxes]
					.filter((line) => line.width > 1)
					.map((line) =>
						cut
							? new DOMRect(
									Math.max(line.left, left),
									line.top,
									Math.min(line.right, right) - Math.max(line.left, left),
									line.height,
								)
							: line,
					),
			);
		}
		const x = Math.min(...lines.map(({ left }) => left));
		const y = Math.min(...lines.map(({ top }) => top));
		return {
			x,
			y,
			width: Math.max(...lines.map(({ right }) => right)) - x,
			height: Math.max(...lines.map(({ bottom }) => bottom)) - y,
		};
	});
}

/**
 * How an inner page's hero lies as the page is laid out now: how many of `words`, its parts in
 * order, show, whether each is under the one before it, whether they are centred on the window,
 * where its card stands, its drawings, and the words they reach.
 */
export async function heroFormOf(
	page: Page,
	parts: { hero: Locator; words: Locator[]; title: Locator; card: Locator },
) {
	const words: Array<{ x: number; y: number; width: number; height: number }> = [];
	for (const part of parts.words) {
		if (await shownBox(part)) words.push(await wordsBox(part));
	}
	const middle = (page.viewportSize()?.width ?? 0) / 2;
	const under = (box: { y: number; height: number }) => box.y + box.height - 0.5;
	const card = await shownBox(parts.card);
	// A page without the hero has no drawing: its count of words tells it.
	const opens = (await parts.hero.count()) > 0;
	const drawings = opens ? await drawingsShown(parts.hero) : { names: [], hidden: true };
	return {
		words: words.length,
		stacked: words.every((box, index) => index === 0 || box.y >= under(words[index - 1])),
		centred: words.every((box) => Math.abs(box.x + box.width / 2 - middle) <= 1),
		aligned:
			(await parts.title.count()) === 1 &&
			(await parts.title.evaluate((title) => getComputedStyle(title).textAlign === "center")),
		card: !card
			? "none"
			: words.slice(1).every((box) => card.x >= box.x + box.width)
				? "beside"
				: card.y >= under(words.at(-1)!)
					? "under"
					: "over",
		drawings: drawings.names,
		hidden: drawings.hidden,
		covered: opens ? await wordsUnderDrawings(parts.hero) : [],
	};
}

/** The hero's words, and its search pill, that a drawing's box reaches as the page is laid out. */
export function wordsUnderDrawings(hero: Locator): Promise<string[]> {
	return hero.evaluate((hero) => {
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
			// Words cut with an ellipsis run on, unseen, past the part that cuts them.
			const holder = text.parentElement!;
			const cut = getComputedStyle(holder).textOverflow === "ellipsis";
			const shown = cut ? [holder.getBoundingClientRect()] : [...range.getClientRects()];
			if (shown.some(reached)) found.push(`<${holder.localName}> ${words}`);
		}
		const search = hero.querySelector('form[role="search"]');
		if (search && reached(search.getBoundingClientRect())) found.push("the search");
		return found;
	});
}

/**
 * How each drawing of `scope` moves, read from the stylesheet as it applies now: how many rounds,
 * whether its last part ends within five seconds of the page's opening, and the properties its
 * keyframes change. A drawing that stands still is left out.
 */
export function drawingRounds(scope: Locator) {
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
	camera: ["scale"],
	care: ["scale"],
	leaf: ["rotate", "translate"],
	ita: ["translate"],
	shield: ["scale"],
	megaphone: ["scale"],
	bulb: ["scale"],
	folder: ["translate"],
	document: ["scale"],
	syringe: ["scale", "translate"],
	station: ["translate"],
	chart: ["translate"],
};

/** The one round of each drawing named, as the page opens unless `waits` says otherwise. */
export const roundsOf = (names: readonly string[], waits = "backwards") =>
	Object.fromEntries(
		names.map((name) => [
			name,
			{ rounds: ["1"], waits: [waits], ended: true, moves: DRAWING_MOVES[name] },
		]),
	);

/**
 * The colour the hero's wave ends in, whether the wave reaches the hero's lower edge and both
 * sides of the window, and the colour of the section under the hero, which may stand outside the
 * article that holds the hero.
 */
export function waveAndNext(hero: Locator) {
	return hero.evaluate((hero) => {
		const wave = hero.querySelector('[data-testid="hero-wave"]');
		const last = wave?.querySelector("path:last-of-type");
		const box = wave?.getBoundingClientRect();
		let holder = hero;
		while (!holder.nextElementSibling && holder.parentElement) holder = holder.parentElement;
		return {
			wave: last ? getComputedStyle(last).fill : "no wave",
			whole:
				!!box &&
				box.bottom >= hero.getBoundingClientRect().bottom &&
				box.left <= 0 &&
				box.right >= document.documentElement.clientWidth,
			next: getComputedStyle(holder.nextElementSibling!).backgroundColor,
		};
	});
}

/**
 * Whether `title` is held to no number of lines and cuts nothing off. Its scroll height says
 * nothing here: Mitr's letters reach past a line of 1.3 to 1.45, so a whole title's is 1 or 2 px
 * over its box.
 */
export function holdsNoLines(title: Locator): Promise<boolean> {
	return title.evaluate((element) => {
		const { overflowY, webkitLineClamp } = getComputedStyle(element);
		return overflowY === "visible" && webkitLineClamp === "none";
	});
}

/** The frame that holds a News' or an Activity's picture, or what stands in for a missing one. */
export const pictureFrame = (item: Locator) => item.getByTestId("card-picture");

/** Each chip of `row`, in order: its words, its address, and whether it shows and says it is on. */
export function chipsOf(row: Locator) {
	return row.getByRole("link").evaluateAll((links) =>
		links.map((link) => {
			const style = getComputedStyle(link);
			return {
				label: link.textContent.trim(),
				href: link.getAttribute("href"),
				current: link.getAttribute("aria-current"),
				ground: style.backgroundColor,
				words: style.color,
				tall: link.getBoundingClientRect().height >= 44,
			};
		}),
	);
}

/** The chips `row` should show: the one named `chosen` in brand-dark, any other in white. */
export async function chipsWith(
	page: Page,
	chips: ReadonlyArray<readonly [label: string, href: string]>,
	chosen: string | undefined,
) {
	const white = await tokenColor(page, "surface-base");
	const dark = await tokenColor(page, "brand-dark");
	const ink = await tokenColor(page, "text-primary");
	return chips.map(([label, href]) => ({
		label,
		href,
		current: label === chosen ? "true" : null,
		ground: label === chosen ? dark : white,
		words: label === chosen ? white : ink,
		tall: true,
	}));
}

/** How the card of an empty list looks: its ground, its edge, and the drawing it holds. */
export async function emptyLook(message: Locator) {
	if ((await message.count()) !== 1) return "missing";
	const { names, hidden } = await drawingsShown(message);
	return {
		...(await message.evaluate((card) => {
			const { backgroundColor, borderTopStyle, borderTopWidth } = getComputedStyle(card);
			return { ground: backgroundColor, edge: `${borderTopStyle} ${borderTopWidth}` };
		})),
		drawings: names,
		hidden,
	};
}

/** The same as DESIGN.md §7.9 has it, with the drawing named `drawing`. */
export const emptyLookAsSpecified = async (page: Page, drawing: string) => ({
	ground: await tokenColor(page, "surface-base"),
	edge: "dashed 1px",
	drawings: [drawing],
	hidden: true,
});

/** The empty state of a list whose collection holds nothing, and the wave its `hero` ends in. */
export async function emptyStateShown(message: Locator, hero: Locator) {
	return {
		message: (await message.allTextContents()).map((words) => words.trim()),
		links: await message.getByRole("link").count(),
		look: await emptyLook(message),
		wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
	};
}

/** The same as DESIGN.md §7.9 has it: `words` alone, with no way back, on the page's tint. */
export async function emptyStateAsSpecified(page: Page, words: string, drawing: string) {
	const tint = await tokenColor(page, "bg-page");
	return {
		message: [words],
		links: 0,
		look: await emptyLookAsSpecified(page, drawing),
		wave: { wave: tint, whole: true, next: tint },
	};
}

/** The places in `stops`, from 0, that Tab does not reach in turn from what has focus now. */
export async function stopsMissed(page: Page, stops: readonly Locator[]): Promise<number[]> {
	const missed: number[] = [];
	for (const [index, stop] of stops.entries()) {
		await page.keyboard.press("Tab");
		if (!(await stop.evaluate((element) => element === document.activeElement))) {
			missed.push(index);
		}
	}
	return missed;
}

/**
 * Press the link `name` in `row`, where it holds one, and give the address the page then shows
 * and how many of `fixtures` it lists.
 */
export async function pressedView(
	row: Locator,
	name: string,
	fixtures: ReadonlyArray<{ title: string }>,
) {
	const page = row.page();
	const link = row.getByRole("link", { name, exact: true });
	if (await link.count()) await link.click();
	return [shownAddress(page), ownTitles(await listedTitles(page), fixtures).length];
}

/** The lines a card of words shows, from its top down. */
export const linesOf = (card: Locator) =>
	card.evaluate((element) =>
		[...element.querySelectorAll<HTMLElement>("p, h2, h3")]
			.filter((line) => line.checkVisibility())
			.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
			.map((line) => line.innerText.replace(/\s+/g, " ").trim()),
	);

/** The space between an inner page's hero and the footer, in px. */
export async function roomUnderHero(page: Page) {
	const hero = await boxOf(page.getByRole("main").getByTestId("page-hero"), "the hero");
	const footer = await boxOf(page.getByRole("contentinfo"), "the footer");
	return Math.round(footer.y - hero.y - hero.height);
}

/** The gradients `hero` draws, its lights: none under forced colours. */
export function lightsOf(hero: Locator): Promise<string[]> {
	return hero.evaluateAll((heroes) =>
		heroes.flatMap((one) =>
			[one, ...one.querySelectorAll("*")]
				.map((part) => getComputedStyle(part).backgroundImage)
				.filter((image) => image.includes("gradient")),
		),
	);
}

/** `share` of the window's width, in px, held between `least` and `most`, as a CSS clamp(). */
export const fluid = (width: number, least: number, share: number, most: number) =>
	Math.min(most, Math.max(least, width * share));

/**
 * The facts of an item in its hero, such as when and where an Activity was held (HeroFacts.astro):
 * their words, their look and where the row of them stands under `over`, the title by itself or the
 * part between the two.
 */
export async function heroFactsForm(
	page: Page,
	{ facts, title, over = title }: { facts: Locator; title: Locator; over?: Locator },
) {
	if (!(await shownBox(facts))) return "none";
	const name = await boxOf(title, "the title");
	const above = await boxOf(over, "the part over the facts");
	const row = await facts.evaluate((list) => {
		const items = [...list.children].map((item) => {
			const style = getComputedStyle(item);
			const [term, value] = [item.querySelector("dt")!, item.querySelector("dd")!];
			const [label, said] = [getComputedStyle(term), getComputedStyle(value)];
			return {
				words: [term.textContent.trim(), value.textContent.replace(/\s+/g, " ").trim()],
				rule: [style.borderLeftWidth, style.borderLeftColor, style.paddingLeft],
				label: label.fontSize,
				value: [said.fontSize, said.fontWeight, said.color],
			};
		});
		const boxes = [...list.children].map((item) => item.getBoundingClientRect());
		const left = Math.min(...boxes.map((box) => box.left));
		const right = Math.max(...boxes.map((box) => box.right));
		const texts = [...list.querySelectorAll("dt, dd")].map((part) => {
			const words = document.createRange();
			words.selectNodeContents(part);
			return [...words.getClientRects()];
		});
		const wraps = texts.some(
			(lines) => new Set(lines.map((line) => Math.round(line.top))).size > 1,
		);
		const end = Math.max(...texts.flat().map((line) => line.right));
		const hugs = wraps || right - end <= 1;
		const edges = new Set(boxes.map((box) => Math.round(box.left))).size;
		return { items, top: boxes[0].top, left, middle: (left + right) / 2, edges, hugs };
	});
	return {
		items: row.items,
		under: Math.round(row.top - above.y - above.height),
		centred: Math.abs(row.middle - page.viewportSize()!.width / 2) <= 1,
		fromTitle: Math.round(row.left - name.x),
		/** How many lines from top to bottom the facts' green rules stand on. */
		edges: row.edges,
		/**
		 * Whether their boxes end with their words, unless a line wraps, so the middle is the words'.
		 */
		hugs: row.hugs,
	};
}

/** The same as DESIGN.md §9.2 has it, for `facts`, each a label and its words. */
export const heroFactsAsSpecified = (
	facts: ReadonlyArray<readonly string[]>,
	{
		width,
		centred,
		rule,
		value,
		over = 0,
	}: {
		width: number;
		centred: boolean;
		rule: string;
		value: string;
		/** The room of the hero's own over the facts, more than theirs, such as under its card. */
		over?: number;
	},
): unknown =>
	facts.length === 0
		? "none"
		: {
				items: facts.map((words) => ({
					words,
					rule: ["3px", rule, "14px"],
					label: "14px",
					value: ["16px", "600", value],
				})),
				under: Math.round(over + fluid(width, 16, 0.02, 24)),
				centred: centred ? true : expect.any(Boolean),
				fromTitle: centred ? expect.any(Number) : 0,
				hugs: centred ? true : expect.any(Boolean),
				edges: !centred ? expect.any(Number) : width < 640 ? 1 : facts.length,
			};

/** What each file row of `rows` says and opens, in order (FileRow.astro). */
export const fileRowsOf = (rows: Locator) =>
	rows.evaluateAll((all) =>
		all.map((row) => {
			const said = (part: Element | null | undefined) =>
				part?.textContent.replace(/\s+/g, " ").trim();
			const kind = row.querySelector('[data-testid="file-kind"]');
			const download = row.querySelector<HTMLAnchorElement>("a[download]");
			return {
				kind: [said(kind), kind?.closest('[aria-hidden="true"]') !== null],
				lines: [...row.querySelectorAll("p, h2, h3")].map(said),
				page: row.querySelector(":is(h2, h3) a")?.getAttribute("href"),
				download: download && [
					said(download),
					download.getAttribute("href"),
					download.getAttribute("download"),
				],
				links: row.querySelectorAll("a").length,
			};
		}),
	);

/** How the first file row in `part` lies as the page is laid out now, its look and the next's. */
export const fileRowsLie = (part: Locator) =>
	part.evaluate((part) => {
		const px = (length: number) => Math.round(length);
		const box = (part: Element | null | undefined) => part?.getBoundingClientRect();
		const bottom = (rect: DOMRect) => rect.top + rect.height;
		const [first, second] = part.querySelectorAll("article");
		if (!first) return "no row";
		const inside = getComputedStyle(first);
		const place = box(first)!;
		const tile = first.querySelector('[data-testid="file-kind"]');
		const [kind, title, get] = [
			box(tile),
			box(first.querySelector("h2, h3")),
			box(first.querySelector("a[download]")),
		];
		const facts = box(first.querySelector("p"));
		const link = first.querySelector(":is(h2, h3) a");
		if (!tile || !kind || !title || !link || !get || !facts) return "a part is missing";
		const [left, right] = [
			place.left + parseFloat(inside.paddingLeft),
			place.right - parseFloat(inside.paddingRight),
		];
		const words = getComputedStyle(tile);
		const button = getComputedStyle(first.querySelector("a[download]")!);
		const typeOf = (selector: string) => {
			const { fontSize, fontWeight, color } = getComputedStyle(first.querySelector(selector)!);
			return [fontSize, fontWeight, color];
		};
		return {
			type: ["p", "h2, h3", "a[download]"].map(typeOf),
			row: [inside.borderTopLeftRadius, inside.backgroundColor, inside.boxShadow],
			inside: [inside.paddingTop, inside.paddingLeft],
			apart: second ? px(box(second)!.top - bottom(place)) : "one row",
			tile: [px(kind.width), px(kind.height), words.borderRadius, words.backgroundColor],
			kind: [words.color, words.fontSize, words.fontWeight],
			atStart: px(kind.left - left),
			toWords: px(title.left - kind.right),
			factsOverTitle: bottom(facts) <= title.top + 1,
			factLines: px(
				facts.height / parseFloat(getComputedStyle(first.querySelector("p")!).lineHeight),
			),
			// A mark stays on the line of the fact it follows.
			marksAtStart: [...first.querySelectorAll('p [aria-hidden="true"]')].filter(
				(mark) => box(mark)!.left <= facts.left + 1,
			).length,
			// The title's ring, 3 px wide, stays in the room under the facts line's letters.
			ringClear:
				box(link)!.top - parseFloat(getComputedStyle(link).outlineOffset) - 3 >= bottom(facts) - 4,
			button: [button.backgroundColor, button.borderTopLeftRadius, px(get.height)],
			buttonAt:
				px(get.width) === px(right - left)
					? { across: px(get.top - Math.max(bottom(kind), bottom(title))) }
					: {
							right: px(right - get.right),
							beside: get.left >= title.right,
							middle: Math.abs(get.top + get.height / 2 - place.top - place.height / 2) <= 1,
						},
		};
	});

/**
 * The same as DESIGN.md §7.3 has it at a width, for rows `onWhite`, such as a card, on the page's
 * tint, and for rows on the tint in white with the soft shadow.
 */
export async function fileRowsAsSpecified(page: Page, { onWhite }: { onWhite: boolean }) {
	const [white, dark, tint, soft, quiet] = [
		await tokenColor(page, "surface-base"),
		await tokenColor(page, "brand-dark"),
		await tokenColor(page, "bg-page"),
		await tokenColor(page, "surface-soft"),
		await tokenColor(page, "text-secondary-on-soft"),
	];
	const shadow: unknown = onWhite ? "none" : await tokenShadow(page, "soft");
	return (width: number, rows = 2) => {
		const wide = width >= 640;
		return {
			type: [
				["14px", "400", quiet],
				["17px", "500", dark],
				["16px", "600", white],
			],
			row: ["20px", onWhite ? tint : white, shadow],
			inside: wide ? ["18px", "24px"] : ["16px", "16px"],
			apart: rows > 1 ? 12 : "one row",
			tile: [52, 60, "14px 18px 14px 14px", soft],
			kind: [dark, "14px", "600"],
			atStart: 0,
			toWords: 16,
			factsOverTitle: true,
			factLines: expect.any(Number) as unknown,
			marksAtStart: 0,
			ringClear: true,
			button: [dark, "999px", 48],
			buttonAt: wide
				? { right: 0, beside: true, middle: true }
				: { across: expect.any(Number) as unknown },
		};
	};
}

/**
 * How the first of the file rows `rows`, on the page as it is, answers the pointer over its title
 * and over its button, and how it should (DESIGN.md §7.3): the title is underlined and the button
 * turns brand-primary, each alone, while the row and what holds it stay as they are.
 */
export async function fileRowAnswers(page: Page, rows: Locator, holder: Locator) {
	const row = rows.first();
	const title = row.getByRole("heading").getByRole("link");
	const button = row.getByRole("link", { name: /^ดาวน์โหลด / });
	const read = async () =>
		(await title.count()) === 1 && (await button.count()) === 1
			? {
					title: await title.evaluate((link) => {
						const { textDecorationLine, textDecorationThickness, textUnderlineOffset } =
							getComputedStyle(link);
						return [textDecorationLine, textDecorationThickness, textUnderlineOffset];
					}),
					button: await button.evaluate((link) => getComputedStyle(link).backgroundColor),
					row: await row.evaluate((row) => {
						const { backgroundColor, boxShadow } = getComputedStyle(row);
						return [backgroundColor, boxShadow, Math.round(row.getBoundingClientRect().y)];
					}),
					holder: await holder.evaluate((holder) => [
						getComputedStyle(holder).boxShadow,
						Math.round(holder.getBoundingClientRect().y),
					]),
				}
			: undefined;
	const rest = await read();
	const seen: Record<string, unknown> = { rest: rest && [rest.title[0], rest.button] };
	for (const [name, part] of [
		["title", title],
		["button", button],
	] as const) {
		if (!rest) break;
		await part.hover();
		await page.waitForTimeout(400);
		seen[name] = await read();
		await page.mouse.move(0, 0);
		await page.waitForTimeout(400);
	}
	const [dark, primary] = [
		await tokenColor(page, "brand-dark"),
		await tokenColor(page, "brand-primary"),
	];
	const expected: Record<string, unknown> = {
		rest: ["none", dark],
		title: { ...rest, title: ["underline", "2px", "4px"] },
		button: { ...rest, button: primary },
	};
	return { seen, expected };
}

/**
 * Whether each drawing of `hero`, and its waves, takes a press, read at nine points over it, since
 * its strokes alone would answer.
 */
export const drawingsPressed = (hero: Locator) =>
	hero.evaluate((hero) =>
		[...hero.querySelectorAll("svg")]
			.filter((svg) => !svg.closest("a, nav") && svg.getBoundingClientRect().width > 0)
			.map((svg) => {
				svg.scrollIntoView({ block: "center" });
				const { left, top, width, height } = svg.getBoundingClientRect();
				return [0.25, 0.5, 0.75].some((x) =>
					[0.25, 0.5, 0.75].some((y) =>
						svg.contains(svg.ownerDocument.elementFromPoint(left + width * x, top + height * y)),
					),
				);
			}),
	);

/** A picture whose size EmDash could not record, as an image field's value (#696 retro). */
export async function unsizedPicture(admin: CmsActor, page: Page) {
	const { mediaId } = await uploadSyntheticMedia(admin, {
		filename: "unsized.jpg",
		file: {
			bytes: new Uint8Array(unsizedPhoto(await canvasJpeg(page, { width: 400, height: 600 }))),
			type: "image/jpeg",
		},
	});
	return { id: mediaId! };
}

/** The widths the ticket's screenshots take, and the edges the hero changes its form at. */
export const HERO_WIDTHS = [1440, 1280, 1279, 1024, 1023, 768, 640, 639, 375, 320];

/** A title as long as the longest the office has published, in words a title can hold. */
export const LONGEST_TITLE =
	"การประชุมเชิงปฏิบัติการพัฒนาศักยภาพอาสาสมัครสาธารณสุขประจำหมู่บ้านเพื่อการคัดกรองความดันโลหิตสูงและเบาหวานในชุมชน "
		.repeat(3)
		.slice(0, PUBLISHED_TITLE_LENGTH)
		.trim();

/** A Health Topic longer than any the office has. */
export const LONGEST_TOPIC =
	"ก การส่งเสริมสุขภาพและป้องกันโรคไม่ติดต่อเรื้อรังในผู้สูงอายุและผู้มีภาวะพึ่งพิงในชุมชน";

/**
 * Whether the breadcrumb's last name on `hero` stands on a line of its own, under every link, as it
 * does in a window under 15 times the visitor's text size (#700 comment 8156577440).
 * `expectNoTextCutOff` cannot see one with no room left, since an ellipsis cuts it.
 */
export async function nameOnOwnLine(hero: Locator): Promise<boolean> {
	const trail = hero.getByRole("navigation", { name: "เส้นทางนำทาง" });
	const name = await shownBox(trail.locator('[aria-current="page"]'));
	const links = await Promise.all((await trail.getByRole("link").all()).map(shownBox));
	if (!name || links.length === 0) return false;
	return links.every((link) => link && name.y >= link.y + link.height - 1);
}

/**
 * Run `use` with a page of a second browser whose text size is 32 px, 200% of the usual one: the
 * visitor's own text size, which the breakpoints follow too, as the header's case reads it
 * (public-shell.spec.ts). A style on the page would leave them at 16 px.
 */
export async function withLargeText(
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
 * Fail unless every text of the main content at each of `paths`, pages on the light hero, is whole
 * at `HERO_WIDTHS`: as it is, with SC 1.4.12's spacing and at a text size of 200%. Nothing is cut
 * off or scrolls the page sideways, a date keeps to one line, no heading is held to a number of
 * lines and no drawing reaches a word of the hero. The test needs four minutes for five pages.
 */
export async function expectTextsWhole(
	{
		page,
		playwright,
		baseURL,
	}: { page: Page } & Pick<PlaywrightWorkerArgs & PlaywrightTestOptions, "playwright" | "baseURL">,
	paths: readonly string[],
): Promise<void> {
	const faults: string[] = [];
	const read = async (view: Page, state: string) => {
		for (const path of paths) {
			await view.goto(path);
			if (state === "spacing") await view.addStyleTag({ content: TEXT_SPACING });
			const main = view.getByRole("main");
			const hero = main.getByTestId("page-hero");
			if (!(await hero.count())) faults.push(`${path}: no light hero`);
			for (const width of HERO_WIDTHS) {
				await view.setViewportSize({ width, height: 900 });
				const where = `${path}, ${state}, at ${width} px`;
				const note = (error: Error) => faults.push(error.message.slice(0, 600));
				await expectNoHorizontalScroll(view, where).catch(note);
				await expectNoTextCutOff(view, where, "main").catch(note);
				const broken = await main
					.locator("time")
					.evaluateAll((dates) => dates.filter((date) => date.getClientRects().length > 1).length);
				if (broken) faults.push(`${where}: ${broken} dates on two lines`);
				for (const [index, title] of (await main.getByRole("heading").all()).entries()) {
					if (!(await holdsNoLines(title))) faults.push(`${where}: heading ${index + 1} held`);
				}
				if (await hero.count()) {
					for (const under of await wordsUnderDrawings(hero)) {
						faults.push(`${where}: a drawing over ${under}`);
					}
				}
			}
		}
	};
	await read(page, "as it is");
	await read(page, "spacing");
	await withLargeText({ playwright, baseURL }, (large) => read(large, "200%"));
	expect(faults).toEqual([]);
}

/** A list on the light hero whose first page has its newest item in the hero's card. */
export interface ListWithHeroCard {
	path: string;
	hero: Locator;
	/** The cards under the hero. */
	cards: Locator;
	/** What shows at once as the page opens, by its name. */
	atOnce: Record<string, Locator>;
	/** The empty state's card. */
	message: Locator;
	/** The drawings at the corners of the hero's card, and around the centred hero. */
	drawings: { card: readonly string[]; centred: readonly string[] };
}

/**
 * How `list` moves, and how it should (DESIGN.md §8.12): with reduced motion preferred, and on
 * paper, nothing does; else its hero and its pager show at once, each drawing plays one round, and
 * the last card waits below the window and shows as it comes in or takes the keyboard's focus,
 * nothing runs by itself for more than five seconds, and the page is as high either way.
 */
export async function listMotion(page: Page, list: ListWithHeroCard) {
	const { path, hero, cards, message, drawings } = list;
	const main = page.getByRole("main");
	const height = () => page.evaluate(() => document.documentElement.scrollHeight);
	const running = () => page.evaluate(() => document.getAnimations().length);
	await page.emulateMedia({ reducedMotion: "reduce", media: "screen" });
	await page.goto(path);
	if ((await cards.count()) === 0) return { seen: "no card under the hero", expected: "cards" };
	const still = { running: await running(), held: await heldBack(main), height: await height() };
	await page.emulateMedia({ reducedMotion: "no-preference", media: "print" });
	await page.goto(path);
	const paper = { running: await running(), held: await heldBack(main) };
	await page.emulateMedia({ media: "screen" });
	await page.goto(path);
	await pageDrawn(page);
	const last = cards.last();
	const atOnce: Record<string, number> = {};
	for (const [name, part] of Object.entries(list.atOnce)) {
		atOnce[name] = (await part.count()) === 1 ? await entersAfter(part) : NaN;
	}
	const moving = {
		atOnce,
		drawings: (await hero.count()) ? await drawingRounds(hero) : "no hero",
		waits: await shownOpacity(last),
		height: await height(),
		longest: Math.max(0, ...(await selfRunningEnds(page.locator("html")))) <= 5_000,
	};
	await last.scrollIntoViewIfNeeded();
	const comes = await settled(() => shownOpacity(last), 1);
	await page.goto(path);
	const focused = await readFocusBelowWindow(last);
	await page.goto(`${path}?page=10000`);
	const empty = {
		enters: (await message.count()) ? await entersAfter(message) : NaN,
		drawings: (await hero.count()) ? await drawingRounds(hero) : "no hero",
	};
	return {
		seen: { still, paper, moving, comes, focused, empty },
		expected: {
			still: { running: 0, held: [], height: still.height },
			paper: { running: 0, held: [] },
			moving: {
				atOnce: Object.fromEntries(Object.keys(list.atOnce).map((name) => [name, -1])),
				drawings: roundsOf(drawings.card),
				waits: 0,
				height: still.height,
				longest: true,
			},
			comes: 1,
			focused: SHOWN_BY_FOCUS_ALONE,
			empty: { enters: -1, drawings: roundsOf(drawings.centred) },
		},
	};
}

/**
 * How four small cards at a page's foot lie at each width, and how they should (DESIGN.md §9.3):
 * four to a row from 1,024 px, two from 640 px and rows beside a 96 px picture below, 12 to 24 px
 * apart.
 */
export async function footCardsLie(page: Page, cards: Locator) {
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const width of [320, 639, 640, 767, 768, 1023, 1024, 1099, 1100, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const first = await boxOf(cards.first(), `the first card at ${width} px`);
		const next = await boxOf(cards.nth(1), `the second card at ${width} px`);
		const frame = await boxOf(pictureFrame(cards.first()), `the first picture at ${width} px`);
		seen[width] = {
			rows: await itemsPerRow(cards),
			apart: Math.round(
				width < 640 ? next.y - first.y - first.height : next.x - first.x - first.width,
			),
			frame:
				width < 640
					? [Math.round(frame.width), Math.round(frame.height)]
					: (frame.width / frame.height).toFixed(2),
		};
		expected[width] = {
			rows: width < 640 ? [1, 1, 1, 1] : width < 1024 ? [2, 2] : [4],
			apart: width >= 1100 ? 24 : width >= 768 ? 16 : 12,
			frame: width < 640 ? [96, 96] : (4 / 3).toFixed(2),
		};
	}
	return { seen, expected };
}

/**
 * Fill the Feedback page's form with a valid Feedback of its second type, ready to send: the
 * Feedback suite sends it, and the shell suite reads the scripts of the page its post answers with
 * (Feature 018 #513, #515).
 */
export async function fillValidFeedback(
	page: Page,
	details = "รายละเอียดสังเคราะห์ของเรื่องที่แจ้ง",
): Promise<void> {
	await page.locator("label:has(> input[type=radio])").nth(1).click();
	await page.getByRole("textbox", { name: /^รายละเอียด/ }).fill(details);
	await page.getByRole("textbox", { name: /^เบอร์โทรศัพท์/ }).fill("000 000 0000");
}

/**
 * The hero of `words` parts with its `drawings` as DESIGN.md §7.9 has it in a window of `width`,
 * beside its card or centred without one, for `heroFormOf`.
 */
export const heroFormAsSpecified = (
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

/** What a list shows where a narrowed view holds nothing: `words` and the way back. */
export const emptyViewShown = async (
	page: Page,
	{
		message,
		rows,
		pager,
		words,
		label,
	}: { message: Locator; rows: Locator; pager: Locator; words: string; label: string },
) => ({
	rows: await rows.count(),
	words: await page.getByRole("main").getByText(words, { exact: true }).count(),
	back: await message
		.getByRole("link", { name: label, exact: true })
		.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
	look: await emptyLook(message),
	pager: await pager.count(),
});

/** The same as DESIGN.md §7.9 has it, its link to `href`. */
export const emptyViewAsSpecified = async (page: Page, href: string, drawing: string) => ({
	rows: 0,
	words: 1,
	back: [href],
	look: await emptyLookAsSpecified(page, drawing),
	pager: 0,
});

/** The Google Maps link the pages build from these coordinates (Maps URLs, search action). */
const mapLinkOf = (latitude: number, longitude: number) =>
	`https://www.google.com/maps/search/?api=1&query=${latitude}%2C${longitude}`;

/** A place in อำเภอสอง, as a Health Service's พิกัด (#546), and the map address it gives. */
export const AT_SONG = { coordinates: "18.4719, 100.1953" };
export const AT_SONG_MAP = mapLinkOf(18.4719, 100.1953);

/** The words and address of the map link of `name`, in a row or in a page's card. */
export const mapOf = (name: string, href = AT_SONG_MAP) => [
	`เปิดแผนที่ ${name} (เปิดในแท็บใหม่)`,
	href,
	"_blank",
	"noopener",
];

/** The colour each Service card of `cards` starts its tint with (ServiceCard.astro). */
export const serviceCardTints = (cards: Locator) =>
	cards
		.getByTestId("service-surface")
		.evaluateAll((all) =>
			all.map(
				(surface) => /135deg[^,]*, (.+?\)) 0%/.exec(getComputedStyle(surface).backgroundImage)?.[1],
			),
		);

/** The ground of the section around `list`, and its room over and under the list, in px. */
export const sectionAround = (list: Locator) =>
	list.evaluate((list) => {
		const band = list.closest("main > *");
		if (!band) return "outside main";
		const [outer, inner] = [band.getBoundingClientRect(), list.getBoundingClientRect()];
		return [
			getComputedStyle(band).backgroundColor,
			Math.round(inner.top - outer.top),
			Math.round(outer.bottom - inner.bottom),
		];
	});

/**
 * How `card`, a Service card on the page at `path`, answers: the address that a press on each of
 * `parts` and on its lower corner, and Enter, each open; its shadow at rest, under the pointer and
 * on the keyboard's focus; and, with motion allowed, the address a press on the strip opens that
 * the card left as it rose 4 px. A focus ring that is not whole, or a card that does not rise,
 * fails here.
 */
export async function serviceCardAnswers(
	page: Page,
	path: string,
	card: Locator,
	parts: Locator[],
) {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(path);
	if ((await card.count()) !== 1) return "no card";
	const link = card.getByRole("link");
	const surface = card.getByTestId("service-surface");
	const opened: string[] = [];
	for (const part of parts) {
		await page.goto(path);
		await card.scrollIntoViewIfNeeded();
		const box = await shownBox(part);
		const middle = box && { x: box.x + box.width / 2, y: box.y + box.height / 2 };
		opened.push(middle ? await pressOpens(page, card, middle, "a part of the card") : "none");
	}
	for (const press of [() => pressLowerCorner(page, card, "the card"), () => link.press("Enter")]) {
		await page.goto(path);
		await press();
		await addressLeaves(page, path);
		opened.push(shownAddress(page));
	}
	await page.goto(path);
	const shadow = () => surface.evaluate((element) => getComputedStyle(element).boxShadow);
	await page.mouse.move(0, 0);
	const atRest = await shadow();
	await link.hover();
	const pointed = await shadow();
	await page.mouse.move(0, 0);
	await page.keyboard.press("Tab");
	await expectFocusRingWhole(link, "the card");
	const shadows = [atRest, pointed, await shadow()];
	await page.goto(path);
	await expectRisesUnderPointer(page, card, surface, 4);
	await addressLeaves(page, path);
	return { opened: [...new Set(opened)], shadows, risen: shownAddress(page) };
}

/** The tile of a directory row, with an icon or a number in it (DirectoryRow.astro). */
export const directoryTile = (row: Locator) => row.locator(':scope > [aria-hidden="true"]').first();

/**
 * The facts of a directory row's line, over its title or under it, that break though the line has
 * room for them, and a broken date.
 */
export const factsBroken = (row: Locator) =>
	row.evaluate((row) => {
		const heading = row.querySelector("h2, h3");
		const line = heading?.previousElementSibling ?? heading?.nextElementSibling;
		if (!line) return ["no facts line"];
		return [...line.children]
			.filter((fact) => {
				const alone = fact.cloneNode(true) as HTMLElement;
				alone.style.cssText =
					"position:absolute;white-space:nowrap;visibility:hidden;max-width:none";
				line.append(alone);
				const width = alone.getBoundingClientRect().width;
				alone.remove();
				const words = document.createRange();
				words.selectNodeContents(fact);
				const tops = new Set([...words.getClientRects()].map(({ top }) => Math.round(top)));
				return tops.size > 1 && (width <= line.clientWidth || fact.querySelector("time") !== null);
			})
			.map((fact) => fact.textContent);
	});

/**
 * What each directory row of `rows` says and opens, in order (DirectoryRow.astro). Its tile reads
 * "none" where it lacks the Lucide `icon`, when one is named.
 */
export const directoryRowsOf = (rows: Locator, icon?: string) =>
	rows.evaluateAll(
		(all, name) =>
			all.map((row) => {
				// The line breaks staff typed stay in an address.
				const said = (part: Element) =>
					(part as HTMLElement).innerText.replace(/[^\S\n]+/g, " ").trim();
				const held = row.querySelector(':scope > [aria-hidden="true"]');
				const tile = !name || held?.querySelector(`svg.lucide-${name}`) ? held : undefined;
				const map = row.querySelector<HTMLAnchorElement>('a[href*="maps"]');
				return {
					tile: tile ? said(tile) : "none",
					level: row.querySelector("h2, h3")?.localName,
					lines: [...row.querySelectorAll("p, h2, h3")].map(said),
					page: row.querySelector('a:not([href*="maps"])')?.getAttribute("href"),
					map: map && [
						map.textContent.replace(/\s+/g, " ").trim(),
						map.getAttribute("href"),
						map.target,
						map.rel,
					],
					links: row.querySelectorAll("a").length,
				};
			}),
		icon,
	);

/** The same for the rows of Health Services (HealthServiceRow.astro). */
export const unitRowsOf = (rows: Locator) => directoryRowsOf(rows, "hospital");

/** The same as a row should give it for `fixture`, with the lines `over` and `under` its title. */
export const directoryRow = (
	list: string,
	fixture: DraftFixture,
	{
		over = [],
		under = [],
		map = false,
		level = "h2",
	}: { over?: string[]; under?: string[]; map?: boolean; level?: "h2" | "h3" } = {},
) => ({
	tile: "",
	level,
	lines: [...over, fixture.title, ...under],
	page: `${list}/${fixture.slug}`,
	map: map ? mapOf(fixture.title) : null,
	links: map ? 2 : 1,
});

/** The same for a Health Service's row. */
export const unitRow = (fixture: DraftFixture, lines?: Parameters<typeof directoryRow>[2]) =>
	directoryRow("/health-services", fixture, lines);

/** The white panel `list` that holds directory rows, and the line between two of them. */
export const panelOf = (list: Locator) =>
	list.evaluate((list) => {
		const look = getComputedStyle(list);
		return {
			panel: [
				look.borderTopLeftRadius,
				look.backgroundColor,
				look.boxShadow,
				look.borderTopWidth,
				look.overflowX,
			],
			lines: [...list.children].map((item) => {
				const { borderTopWidth, borderTopColor, borderBottomWidth } = getComputedStyle(item);
				return borderTopWidth === "0px" && borderBottomWidth === "0px"
					? "none"
					: [borderTopWidth, borderTopColor, borderBottomWidth];
			}),
		};
	});

/**
 * The same as DESIGN.md §7.3 has it, for `rows` rows on the page's tint, or `onWhite` with an edge.
 */
export async function panelAsSpecified(page: Page, rows: number, { onWhite = false } = {}) {
	const line = ["1px", await tokenColor(page, "border-default"), "0px"];
	return {
		panel: [
			"24px",
			await tokenColor(page, "surface-base"),
			onWhite ? "none" : await tokenShadow(page, "soft"),
			onWhite ? "1px" : "0px",
			"clip",
		],
		lines: Array.from({ length: rows }, (_, index) => (index === 0 ? "none" : line)),
	};
}

/**
 * How `row`, a directory row with the Lucide `icon` in its tile, or with words there, lies as the
 * page is laid out now, and the look of its parts (DirectoryRow.astro).
 */
export const directoryRowLies = (row: Locator, icon?: string) =>
	row.evaluate((row, name) => {
		// A length a hair under 0 rounds to -0, which toEqual tells from 0.
		const px = (length: number) => Math.round(length) + 0;
		const box = (part: Element) => part.getBoundingClientRect();
		const type = (part: Element | undefined | null) => {
			if (!part) return "none";
			const { fontSize, fontWeight, color } = getComputedStyle(part);
			return [fontSize, fontWeight, color];
		};
		const holder = row.querySelector(':scope > [aria-hidden="true"]');
		const icon = name ? holder?.querySelector(`svg.lucide-${name}`) : null;
		const heading = row.querySelector("h2, h3");
		const map = row.querySelector('a[href*="maps"]');
		if ((name && !icon) || !holder || !heading) return "a part is missing";
		const [place, tile, words] = [box(row), box(holder), box(heading.parentElement!)];
		const { paddingTop, paddingBottom, paddingLeft, paddingRight } = getComputedStyle(row);
		const [left, right] = [
			place.left + parseFloat(paddingLeft),
			place.right - parseFloat(paddingRight),
		];
		const link = map && box(map);
		const under = [...heading.parentElement!.querySelectorAll(":is(h2, h3) ~ p")];
		const look = getComputedStyle(holder);
		return {
			inside: [paddingTop, paddingBottom, paddingLeft, paddingRight].map((side) =>
				px(parseFloat(side)),
			),
			tile: [px(tile.width), px(tile.height), look.borderTopLeftRadius, look.backgroundColor],
			icon: icon ? [px(box(icon).width), getComputedStyle(icon).color] : "none",
			atStart: px(tile.left - left),
			toWords: px(words.left - tile.right),
			middle: Math.abs(tile.top + tile.height / 2 - words.top - words.height / 2) <= 1,
			facts: type(heading.previousElementSibling),
			name: type(heading.querySelector("a") ?? heading),
			under: under.map((line) => type(line.querySelector("span") ?? line)),
			apart: under.map((line) => px(box(line).top - box(line.previousElementSibling!).bottom)),
			map: !link
				? { wordsEnd: px(right - words.right) }
				: link.left >= words.right
					? {
							right: px(right - link.right),
							fromWords: px(link.left - words.right),
							middle: Math.abs(link.top + link.height / 2 - place.top - place.height / 2) <= 1,
						}
					: { under: link.top >= words.bottom, start: px(link.left - words.left) },
		};
	}, icon);

/**
 * The same as DESIGN.md §7.3 has it at a width, for a row with an icon or without, with a facts
 * line or without, the lines `under` its title and a map link or none.
 */
export async function directoryRowAsSpecified(page: Page) {
	const [dark, soft, quiet, ink] = [
		await tokenColor(page, "brand-dark"),
		await tokenColor(page, "surface-soft"),
		await tokenColor(page, "text-secondary-on-soft"),
		await tokenColor(page, "text-primary"),
	];
	const looks = {
		label: ["14px", "600", dark],
		quiet: ["14px", "400", quiet],
		text: ["15px", "400", ink],
	};
	return (
		width: number,
		{
			icon = true,
			facts = true,
			under = [],
			map = false,
		}: { icon?: boolean; facts?: boolean; under?: Array<keyof typeof looks>; map?: boolean },
	): unknown => {
		const side = Math.round(fluid(width, 16, 0.022, 24));
		return {
			inside: [16, 16, side, side],
			tile: [52, 52, "16px", soft],
			icon: icon ? [24, dark] : "none",
			atStart: 0,
			toWords: 16,
			middle: true,
			facts: facts ? ["14px", "400", quiet] : "none",
			name: ["18px", "500", dark],
			under: under.map((line) => looks[line]),
			apart: under.map((line) => (line === "label" ? 6 : 4)),
			map: !map
				? { wordsEnd: 0 }
				: width >= 640
					? { right: 0, fromWords: 16, middle: true }
					: { under: true, start: 0 },
		};
	};
}

/**
 * How the tile of a directory row lies at a text size of 200%: whether it stands over its words,
 * and whether it keeps its square, 52 px at the usual size, and does not widen to the row's column.
 */
export const tileAtLargeText = (row: Locator) =>
	row.evaluate((row) => {
		const tile = row.querySelector(':scope > [aria-hidden="true"]');
		const words = row.querySelector("h2, h3")?.parentElement;
		if (!tile || !words) return "no tile";
		const { bottom, width, height } = tile.getBoundingClientRect();
		return {
			over: bottom <= words.getBoundingClientRect().top,
			size: [Math.round(width), Math.round(height)],
		};
	});

/** tileAtLargeText as DirectoryRow.astro specifies it in a window `width` wide. */
export const tileAtLargeTextAsSpecified = (width: number) => ({
	over: width === 320,
	size: [104, 104],
});

/**
 * What a directory row that is one link opens, on the page at `path`: whether the link covers the
 * row, and the address that a press on its tile, on each of its lines and on its lower corner, and
 * Enter, each open.
 */
export async function wholeRowOpens(page: Page, { path, row }: { path: string; row: Locator }) {
	// Each press lands on a row at rest.
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(path);
	const covers = await linkCoversRow(row);
	const opened: string[] = [];
	for (const part of [directoryTile(row), ...(await row.locator("p, h2, h3").all())]) {
		await page.goto(path);
		await row.scrollIntoViewIfNeeded();
		const box = await shownBox(part);
		const middle = box && { x: box.x + box.width / 2, y: box.y + box.height / 2 };
		opened.push(middle ? await pressOpens(page, row, middle, "a part of the row") : "none");
	}
	for (const press of [
		() => pressLowerCorner(page, row, "the row"),
		() => row.getByRole("link").press("Enter"),
	]) {
		await page.goto(path);
		await press();
		await addressLeaves(page, path);
		opened.push(shownAddress(page));
	}
	return { covers, opened: [...new Set(opened)] };
}

/**
 * How the section of directory rows at a page's foot lies in a window of `width`, and its ground.
 */
export const rowsAtFootLie = (foot: Locator) =>
	foot.evaluate((foot) => {
		const [heading, list] = [foot.querySelector("h2")!, foot.querySelector("ul")!];
		const above = list.previousElementSibling!.getBoundingClientRect();
		return {
			inArticle: foot.closest("article") !== null,
			ground: getComputedStyle(foot).backgroundColor,
			heading: parseFloat(getComputedStyle(heading).fontSize).toFixed(1),
			rooms: [
				foot.firstElementChild!.getBoundingClientRect().top - foot.getBoundingClientRect().top,
				list.getBoundingClientRect().top - above.bottom,
				foot.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom,
			].map(Math.round),
		};
	});

/** The same as DESIGN.md §7.3 has it, on `ground`. */
export const rowsAtFootAsSpecified = (width: number, ground: string) => ({
	inArticle: false,
	ground,
	heading: fluid(width, 26, 0.032, 38).toFixed(1),
	rooms: [fluid(width, 28, 0.04, 56), fluid(width, 20, 0.03, 36), fluid(width, 28, 0.04, 56)].map(
		Math.round,
	),
});

/** A list on the light hero whose rows stand in one panel, and so show at once. */
export interface ListOfRows {
	/** A first page, and a page that holds nothing. */
	paths: { first: string; empty: string };
	hero: Locator;
	/** What a first page and an empty one show. */
	parts: Locator[];
	emptyParts: Locator[];
	drawings: readonly string[];
}

/**
 * How a list of rows moves, and how it should (DESIGN.md §8.12): with reduced motion preferred, and
 * on paper, nothing does; else each part shows at once and the hero's drawings play one round.
 */
export async function rowsMotion(
	page: Page,
	{ paths, hero, parts, emptyParts, drawings }: ListOfRows,
) {
	const main = page.getByRole("main");
	const running = () => page.evaluate(() => document.getAnimations().length);
	const enters = async (all: Locator[]) => {
		const seconds: unknown[] = [];
		for (const part of all) {
			seconds.push((await part.count()) === 1 ? await entersAfter(part) : "missing");
		}
		return seconds;
	};
	const rounds = async () => ((await hero.count()) ? drawingRounds(hero) : "no hero");
	await page.goto(paths.first);
	const still = [await running(), await heldBack(main)];
	await page.emulateMedia({ reducedMotion: "no-preference", media: "print" });
	await page.goto(paths.first);
	const paper = [await running(), await heldBack(main)];
	await page.emulateMedia({ media: "screen" });
	await page.goto(paths.first);
	await pageDrawn(page);
	const moving = [await enters(parts), await heldBack(main), await rounds()];
	await page.goto(paths.empty);
	const empty = [await enters(emptyParts), await rounds()];
	const once = (all: Locator[]) => all.map(() => -1);
	return {
		seen: { still, paper, moving, empty },
		expected: {
			still: [0, []],
			paper: [0, []],
			moving: [once(parts), [], roundsOf(drawings)],
			empty: [once(emptyParts), roundsOf(drawings)],
		},
	};
}

/** The words and the look of each pill `part` finds in an item's hero, and whether it is a link. */
export const heroPills = (part: Locator) =>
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

/** The label over an item's title (HeroLabel.astro) with `words` on so many `lines`, or none. */
export async function heroLabelAsSpecified(page: Page, words: string, lines: 1 | 2) {
	const [white, ink] = [
		await tokenColor(page, "surface-base"),
		await tokenColor(page, "text-primary"),
	];
	const height = lines === 1 ? 40 : 65;
	return words ? [[words, false, white, ink, "1px", "15px", "400", "999px", "16px", height]] : [];
}

/** The status under an item's title in an accent-warm pill (StatePill.astro), or none. */
export async function heroStatusAsSpecified(page: Page, words: string | undefined) {
	const [warm, dark] = [
		await tokenColor(page, "accent-warm"),
		await tokenColor(page, "brand-dark"),
	];
	// A line of 18 px text whole, its low vowels too, and the edge.
	return words ? [[words, false, warm, dark, "1px", "18px", "600", "999px", "11px", 32]] : [];
}

/**
 * How an item's hero lies in a window of `width`, a label over its title and `under` between the
 * title and the facts, each part by its name with the room over it, beside the same as specified.
 */
export async function itemHeroAt(
	page: Page,
	width: number,
	{
		parts: { hero, breadcrumb, label, title, facts, card },
		under,
		labelled,
		says,
		withCard,
		factsLast = false,
		drawings,
	}: {
		parts: Record<"hero" | "breadcrumb" | "label" | "title" | "facts" | "card", Locator>;
		under: ReadonlyArray<readonly [name: string, part: Locator, room: (width: number) => number]>;
		labelled: boolean;
		/** Each fact's label and words. */
		says: ReadonlyArray<readonly string[]>;
		withCard: boolean;
		/** The facts stand under the card where the card stands under the words. */
		factsLast?: boolean;
		drawings: readonly string[];
	},
) {
	const underCard = factsLast && withCard && width < 1024;
	await page.setViewportSize({ width, height: 900 });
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
	const holder = withCard && width < 1024 ? await shownBox(card) : undefined;
	// The last of the words, over the card where it stands under them. A status and the next one keep
	// their own 12 px under them there too.
	const factsAbove = !underCard && says.length > 0;
	const last = factsAbove ? await shownBox(facts) : above;
	const own = !factsAbove && ["status", "next"].includes(under.at(-1)?.[0] ?? "") ? 12 : 0;
	const seen = {
		hero: await heroFormOf(page, {
			hero,
			// The row of facts starts its words at the left in both forms, so it is read apart.
			words: [
				breadcrumb,
				label,
				title,
				...under.map(([, part]) => part),
				...(withCard && !underCard ? [facts] : []),
			],
			title,
			card,
		}),
		label: kind && top && Math.round(top.y - kind.y - kind.height),
		rooms,
		size: top && Math.round((await textStyle(title)).size * 10),
		facts: await heroFactsForm(page, {
			facts,
			title,
			over: underCard ? card : (under.at(-1)?.[1] ?? title),
		}).catch(() => "no facts row"),
		overCard: holder && last && Math.round(holder.y - last.y - last.height),
		small: await smallTargets(hero),
	};
	const expected = {
		hero: heroFormAsSpecified(width, {
			words:
				2 + under.length + (labelled ? 1 : 0) + (withCard && !underCard && says.length > 0 ? 1 : 0),
			card: withCard,
			drawings,
		}),
		label: labelled ? 12 : undefined,
		rooms: roomsAsSpecified,
		size: Math.round(fluid(width, 26, 0.034, 44) * 10),
		facts: heroFactsAsSpecified(says, {
			width,
			centred: !withCard,
			rule: await tokenColor(page, "brand-primary"),
			value: await tokenColor(page, "brand-dark"),
			over: underCard ? fluid(width, 36, 0.044, 46) : 0,
		}),
		overCard: withCard && width < 1024 ? own + Math.round(fluid(width, 36, 0.044, 46)) : undefined,
		small: [],
	};
	return { seen, expected };
}

/**
 * How the card of a file in an item's hero lies as the page is laid out now, and the look of its
 * parts: its heading, the link to the file's Document where there is one, the kind's tile beside
 * the kind and size, and the button.
 */
export const fileCardLies = (card: Locator) =>
	card.evaluate((card) => {
		const px = (length: number) => Math.round(length);
		const document = card.querySelector('a[href^="/documents/"]');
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
		const link = document?.getBoundingClientRect();
		return {
			card: [look.borderTopLeftRadius, look.backgroundColor, look.boxShadow],
			inside: [px(title.left - holder.left), px(title.top - holder.top)],
			after: px(holder.bottom - get.bottom),
			heading: type(heading),
			document:
				document && link
					? [
							px(link.top - title.bottom),
							link.height >= 44,
							...type(document),
							getComputedStyle(document).textDecorationLine,
						]
					: "none",
			tile: [
				px(kind.top - (link ?? title).bottom),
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

/**
 * The same as DESIGN.md §9.5 has it in a window of `width`, for a PDF of 2 KB; `linked`, with the
 * Document's title as a Health Report's card has it (§9.6).
 */
export async function fileCardAsSpecified(page: Page, { linked = false } = {}) {
	const [white, dark, soft, ink] = [
		await tokenColor(page, "surface-base"),
		await tokenColor(page, "brand-dark"),
		await tokenColor(page, "surface-soft"),
		await tokenColor(page, "text-primary"),
	];
	const lift = await tokenShadow(page, "lift");
	return (width: number): unknown => {
		const inside = Math.round(fluid(width, 16, 0.024, 28));
		return {
			card: ["28px", white, lift],
			inside: [inside, inside],
			after: Math.round(fluid(width, 32, 0.036, 48)),
			heading: ["22px", "500", dark],
			document: linked ? [14, true, "16px", "600", dark, "underline"] : "none",
			tile: [linked ? 12 : 14, 52, 60, "PDF", soft, true],
			words: ["PDF · 2 KB", 14, "16px", "400", ink],
			middle: true,
			button: [16, 0, true, 48, "999px", dark, "16px", "600", white],
			icon: [20, 20],
		};
	};
}

/**
 * How the file card of an item's page answers the pointer on its `download`: the button's colour,
 * the card's place and parts beside those at rest, and whether a drawing of the hero takes a press.
 */
export async function fileCardAnswers(
	page: Page,
	{ hero, card, download }: Record<"hero" | "card" | "download", Locator>,
) {
	const place = async () => [
		await shownBox(card),
		(await fileCardLies(card)) !== "a part is missing",
	];
	const rest = (await card.count()) === 1 && (await place());
	const seen: Record<string, unknown> = {};
	if (rest && (await download.count()) === 1) {
		await download.hover();
		await page.waitForTimeout(400);
		seen.hover = [
			await download.evaluate((link) => getComputedStyle(link).backgroundColor),
			await place(),
		];
	}
	seen.pressed = (await hero.count()) === 1 && new Set(await drawingsPressed(hero));
	const expected = {
		hover: [await tokenColor(page, "brand-primary"), rest],
		pressed: new Set([false]),
	};
	return { seen, expected };
}
