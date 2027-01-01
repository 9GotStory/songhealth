// Feature 003 site shell (#52): what a citizen sees around every public page.
//
// Authority: ticket #52 and spec #51 (Presentation; Testing Decisions, Seam A);
// `03` §2 (global navigation), `04` §4 and §16 (header, accessibility), ADR 0001.
// Compact Header B: #191; spec #190 and PO comment 6707205912.
// The new shell: #240; spec #239 "Header (every page)", "Footer (every page)" and "Accessibility";
// PO, #239 comment 6786536858 (the search link, no utility bar).
// The header with one button, the menu's panel, the footer's card and the two typefaces: Feature
// 021 #693 with its comments 8097453330, 8097722788 and 8098093299; spec #692 "Foundations".
//
// The suite drives the single development runtime over public HTTP, the way a
// citizen does, through the shared public-page harness (third-party request
// guard, axe with the WCAG 2.2 AA tag set, desktop and 320 px mobile widths).
// It asserts what people see and use: text, links, the current-section mark,
// HTTP status and focus. It never asserts Tailwind classes or markup for its
// own sake.

import type { Locator, Page } from "@playwright/test";

import { SYNTHETIC_REFERRER } from "../../playwright.config";
import {
	cleanupOwnedFixtures,
	cmsRequest,
	devAdminActor,
	nativeDataOf,
	SYNTHETIC_FIXTURE_MARK,
	uploadSyntheticMedia,
	withOfficeContact,
	writeSiteSettings,
	type CmsActor,
	type OfficeContactValues,
} from "./cms.helpers";
import {
	boxOf,
	DEFAULT_SITE_TITLE,
	DESKTOP_VIEWPORT,
	MOBILE_VIEWPORT,
	NOT_FOUND_HEADING,
	PHONE_VIEWPORT,
	VIEWPORTS,
	expect,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	expectNoTextCutOff,
	expectFieldLinks,
	expectVisibleFocusOnEveryStop,
	expectVisuallyHidden,
	fillValidFeedback,
	LIST_FIELD_LOOK,
	listHeading,
	NOT_FOUND_CONTENT,
	NOT_FOUND_SENTENCE,
	partsOverFieldEdge,
	readHeaderMotion,
	readListField,
	readWholeAtTwoWidths,
	searchPath,
	searchPill,
	searchPillRings,
	shownAddress,
	keepsEdge,
	shownBox,
	siteIdentityLink,
	test,
	thaiWord,
	tokenColor,
} from "./public.helpers";

/** The office's official name, which no part of the shell shows. */
const OFFICE_NAME = "สำนักงานสาธารณสุขอำเภอสอง จังหวัดแพร่";

/** The footer's line under the site title (spec #239 "Footer (every page)"). */
const FOOTER_AFFILIATION = "จังหวัดแพร่ · กระทรวงสาธารณสุข";

/** An inner page, which carries the same shell as the Homepage. */
const INNER_PAGE = "/news";

/**
 * The menu's six entries, each a link to its section, with the pages under it (`03` §2; #693
 * comments 8097453330 and 8097722788).
 */
const MENU: ReadonlyArray<{ name: string; href: string; pages: Array<[string, string]> }> = [
	{
		name: "เกี่ยวกับเรา",
		href: "/about",
		pages: [
			["โครงสร้างองค์กร", "/about/organization"],
			["ผู้บริหาร", "/about/leadership"],
			["บุคลากร", "/about/personnel"],
			["นโยบาย แผน และผลการดำเนินงาน", "/about"],
		],
	},
	{
		name: "ข่าวสาร",
		href: "/news",
		pages: [
			["ข่าวประชาสัมพันธ์", "/news"],
			["กิจกรรม", "/activities"],
			["ประกาศ", "/announcements"],
			["จัดซื้อจัดจ้าง", "/announcements?type=procurement"],
		],
	},
	{
		name: "บริการประชาชน",
		href: "/services",
		pages: [
			["บริการทั้งหมด", "/services"],
			["สถานบริการสุขภาพ", "/health-services"],
			["ร้องเรียน ชมเชย เสนอแนะ", "/contact/feedback"],
		],
	},
	{
		name: "ข้อมูลสุขภาพ",
		href: "/health",
		pages: [
			["ความรู้สุขภาพ", "/health/content"],
			["รายงานสุขภาพ", "/health/reports"],
			["ข่าวสุขภาพ", "/news/health"],
		],
	},
	{ name: "เอกสารเผยแพร่", href: "/documents", pages: [["เอกสารทั้งหมด", "/documents"]] },
	{ name: "ITA", href: "/ita", pages: [["การประเมินคุณธรรมและความโปร่งใส", "/ita"]] },
];

/** An address no page will ever have, optionally inside a section such as "/news". */
function unknownPath(within = ""): string {
	return `${within}/songhealth-unknown-${crypto.randomUUID()}`;
}

/** The parts of the header and the footer. The menu's panel shows only while the menu is open. */
function shellParts(page: Page) {
	const banner = page.getByRole("banner");
	const footer = page.getByRole("contentinfo");
	return {
		banner,
		identity: siteIdentityLink(page),
		search: banner.getByRole("link", { name: "ค้นหา", exact: true }),
		menu: banner.locator("summary"),
		word: banner.locator("summary").getByText("เมนู", { exact: true }),
		panel: page.getByRole("navigation", { name: "เมนูหลัก", exact: true }),
		footer,
		card: footer.locator(":scope > div"),
		pageLinks: footer.getByRole("navigation", { name: "ลิงก์ท้ายหน้า", exact: true }),
	};
}

/** Open the menu from its button. */
async function openMenu(page: Page): Promise<void> {
	const { menu, panel } = shellParts(page);
	await menu.click();
	await expect(panel, "the menu's panel opens").toBeVisible();
}

/** Each link's words and its address. */
function linkList(links: Locator): Promise<Array<[string, string | null]>> {
	return links.evaluateAll((all) =>
		all.map((link) => [
			(link.textContent ?? "").replace(/\s+/g, " ").trim(),
			link.getAttribute("href"),
		]),
	);
}

/** The links and buttons of `part` that are less than 44 px wide or high as they show now. */
function smallTargets(part: Locator): Promise<string[]> {
	return part.locator("a, summary").evaluateAll((targets) =>
		targets.flatMap((target) => {
			const { width, height } = target.getBoundingClientRect();
			if (width === 0 || (width >= 43.99 && height >= 43.99)) return [];
			// A link of the closed menu has a box, and is not there to press.
			if (!target.checkVisibility()) return [];
			// The skip link stands out of the way until it has focus.
			if (getComputedStyle(target).opacity === "0") return [];
			return [`${target.textContent?.trim()} ${Math.round(width)} × ${Math.round(height)}`];
		}),
	);
}

/** On how many lines the words of `part` stand. */
function lineCount(part: Locator): Promise<number> {
	return part.evaluate((element) => {
		const range = document.createRange();
		range.selectNodeContents(element);
		return new Set([...range.getClientRects()].map((line) => Math.round(line.top))).size;
	});
}

test.use({ viewport: DESKTOP_VIEWPORT });

test("every page carries the shell: the emblem and the name leading to the Homepage, the search link and one button เมนู, with no entry of the menu in the bar; the menu's six entries, each over its own pages, with the entry of the page's section marked and none on the Homepage and on a page of no section; and the footer", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	for (const [path, marked] of [
		["/", undefined],
		["/about/leadership", ["เกี่ยวกับเรา", "true"]],
		["/news", ["ข่าวสาร", "page"]],
		["/activities", ["ข่าวสาร", "true"]],
		["/services", ["บริการประชาชน", "page"]],
		["/health/content", ["ข้อมูลสุขภาพ", "true"]],
		["/documents", ["เอกสารเผยแพร่", "page"]],
		["/ita", ["ITA", "page"]],
		["/contact", undefined],
	] as const) {
		const response = await page.goto(path);
		expect(response?.status(), `GET ${path} must succeed`).toBe(200);
		await expect(page.locator("html")).toHaveAttribute("lang", "th");
		const { banner, panel, footer } = shellParts(page);
		await expect(footer).toBeVisible();
		const bar = await linkList(banner.getByRole("link"));
		const accent = await tokenColor(page, "accent-warm");
		await openMenu(page);
		const sections = await panel.locator("section").evaluateAll((all) =>
			all.map((section) => {
				const link = (anchor: Element | null) => [
					(anchor?.textContent ?? "").replace(/\s+/g, " ").trim(),
					anchor?.getAttribute("href"),
				];
				return {
					entry: link(section.querySelector("h2 > a")),
					pages: [...section.querySelectorAll("li > a")].map(link),
				};
			}),
		);
		seen[path] = {
			bar,
			sections,
			marks: await panel
				.locator("[aria-current]")
				.evaluateAll((all) =>
					all.map((link) => [link.textContent?.trim(), link.getAttribute("aria-current")]),
				),
			lined: await panel.locator("h2 > a").evaluateAll((all) =>
				all
					.map((link) => ({ link, style: getComputedStyle(link) }))
					.filter(({ style }) => style.borderBottomWidth !== "0px")
					.map(({ link, style }) => [
						link.textContent?.trim(),
						style.borderBottomWidth,
						style.borderBottomColor,
						style.fontWeight,
					]),
			),
			contact: await linkList(panel.getByRole("link", { name: "ติดต่อเรา", exact: true })),
		};
		expected[path] = {
			// The skip link, the identity and the search link; the menu's own links are closed away.
			bar: [
				["ข้ามไปยังเนื้อหาหลัก", "#main"],
				[expect.stringContaining(DEFAULT_SITE_TITLE), "/"],
				["ค้นหา", "/search"],
			],
			sections: MENU.map(({ name, href, pages }) => ({ entry: [name, href], pages })),
			marks: marked === undefined ? [] : [[...marked]],
			lined: marked === undefined ? [] : [[marked[0], "3px", accent, "600"]],
			contact: [["ติดต่อเรา", "/contact"]],
		};
	}
	expect(seen, "the bar and the menu's panel on each page").toEqual(expected);
});

test("every address the menu and the footer lead to answers 200", async ({ page }) => {
	await page.goto(INNER_PAGE);
	const { panel, footer } = shellParts(page);
	await openMenu(page);
	const addresses = new Set(
		[...(await linkList(panel.locator("a"))), ...(await linkList(footer.locator("a")))].flatMap(
			([, href]) => (href?.startsWith("/") ? [href] : []),
		),
	);
	const answers = await Promise.all(
		[...addresses].map(async (href) => [href, (await page.request.get(href)).status()]),
	);
	expect(answers.length, "the shell's addresses").toBeGreaterThanOrEqual(MENU.length);
	expect(answers.filter(([, status]) => status !== 200)).toEqual([]);
});

test("the bar is 68 px high on one row at 320, 375, 767, 768, 1099, 1100 and 1440 px: the identity, the search link and the button, in that order, each a 44 px target inside the window and across the row's middle; the name on two lines from 320 to 375 px and on one from 767 px; under 360 px the button is its icon alone, still named เมนู, and from 360 px it shows the word", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	for (const width of [320, 359, 360, 375, 767, 768, 1099, 1100, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.goto(INNER_PAGE);
		const { banner, identity, search, menu, word } = shellParts(page);
		await expectNoHorizontalScroll(page, `the header at ${width} px`);
		const bar = await boxOf(banner, `the header at ${width} px`);
		const middle = bar.y + bar.height / 2;
		const boxes = await Promise.all([identity, search, menu].map(shownBox));
		const wordBox = await shownBox(word);
		seen[width] = {
			height: bar.height,
			acrossMiddle: boxes.map((box) => box && box.y < middle && box.y + box.height > middle),
			inOrder: boxes.every(
				(box, index) =>
					box &&
					box.x >= (index === 0 ? 0 : boxes[index - 1]!.x + boxes[index - 1]!.width) &&
					box.x + box.width <= width,
			),
			small: await smallTargets(banner),
			lines: await lineCount(identity.getByText(DEFAULT_SITE_TITLE, { exact: true })),
			word: wordBox && wordBox.width > 1,
			named: await menu.innerText().then((text) => text.trim()),
		};
		expected[width] = {
			height: 68,
			acrossMiddle: [true, true, true],
			inOrder: true,
			small: [],
			lines: width < 767 ? 2 : 1,
			word: width >= 360,
			named: "เมนู",
		};
	}
	expect(seen, "the bar at each width").toEqual(expected);
});

test("the open panel lies under the bar over the page, in one column at 320 and 767 px, three at 768 and 1099 px and six at 1100 and 1440 px, inside the window and its 1,200 px column, every link in it a 44 px target; in a window it is taller than, it scrolls and its last link can be reached", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	for (const [width, columns] of [
		[320, 1],
		[767, 1],
		[768, 3],
		[1099, 3],
		[1100, 6],
		[1440, 6],
	] as const) {
		await page.setViewportSize({ width, height: 800 });
		await page.goto(INNER_PAGE);
		const { banner, panel } = shellParts(page);
		const main = page.getByRole("main");
		const before = await boxOf(main, "the page's content");
		await openMenu(page);
		await expectNoHorizontalScroll(page, `the open panel at ${width} px`);
		const bar = await boxOf(banner, "the header");
		const box = await shownBox(panel);
		const lefts = await panel
			.locator("section")
			.evaluateAll((all) => all.map((section) => Math.round(section.getBoundingClientRect().left)));
		seen[width] = {
			pageMoved: (await boxOf(main, "the page's content")).y - before.y,
			underBar: box && Math.round(box.y - (bar.y + bar.height)),
			inWindow: box && box.x >= 0 && box.x + box.width <= width && box.y + box.height <= 800,
			columns: new Set(lefts).size,
			small: await smallTargets(panel),
		};
		expected[width] = {
			pageMoved: 0,
			underBar: 0,
			inWindow: true,
			columns,
			small: [],
		};
	}
	// A window lower than the panel: it scrolls inside the window to its foot.
	await page.setViewportSize({ width: 375, height: 500 });
	await page.goto(INNER_PAGE);
	const { panel } = shellParts(page);
	await openMenu(page);
	const contact = panel.getByRole("link", { name: "ติดต่อเรา", exact: true });
	const low = await shownBox(panel);
	if (await contact.isVisible()) await contact.scrollIntoViewIfNeeded();
	const foot = await shownBox(contact);
	seen.low = {
		inWindow: low && low.y + low.height <= 500,
		foot: foot && foot.y >= 68 && foot.y + foot.height <= 500,
		page: await page.evaluate(() => window.scrollY),
	};
	expected.low = { inWindow: true, foot: true, page: 0 };
	expect(seen, "the open panel at each width").toEqual(expected);
});

test("the button opens and closes the panel and shows a cross while it is open; a press outside the panel, on the bar's blank part too, closes it and opens nothing under it, and the bar's own links still lead on; focus that moves on into the page hides the panel, and back at the button shows it; after the skip link a press that takes no focus, as a screen reader's, shows it too", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	for (const viewport of [DESKTOP_VIEWPORT, PHONE_VIEWPORT]) {
		await page.setViewportSize(viewport);
		await page.goto(INNER_PAGE);
		const { menu, panel, search } = shellParts(page);
		const icons = () =>
			menu.evaluate((button) =>
				[...button.querySelectorAll("svg")]
					.filter((icon) => icon.getBoundingClientRect().width > 0)
					.map((icon) => (icon.classList.contains("lucide-x") ? "cross" : "lines")),
			);
		const state = async () => ({ open: await panel.isVisible(), icons: await icons() });
		const steps: Record<string, unknown> = { closed: await state() };
		if (await menu.isVisible()) {
			await menu.click();
			steps.pressed = await state();
			await menu.click();
			steps.pressedAgain = await state();
			await menu.click();
			// A point of the page under the bar's edge and beside the panel, over the page's gutter.
			await page.mouse.click(4, viewport.height - 4);
			steps.pressedOutside = { ...(await state()), address: shownAddress(page) };
			await menu.click();
			// The bar's blank part, in the gap before the search link.
			const link = await boxOf(search, "the search link");
			await page.mouse.click(link.x - 4, link.y + link.height / 2);
			steps.pressedOnBar = { ...(await state()), address: shownAddress(page) };
			await menu.focus();
			await page.keyboard.press("Enter");
			await panel.getByRole("link").last().focus();
			await page.keyboard.press("Tab");
			steps.movedOn = {
				open: await panel.isVisible(),
				inPage: await page.evaluate(() =>
					document.querySelector("main")!.contains(document.activeElement),
				),
			};
			await page.keyboard.press("Shift+Tab");
			steps.movedBack = { onButton: await menu.evaluate((b) => b === document.activeElement) };
			await menu.focus();
			steps.atButton = await state();
			await menu.click();
			await page.locator("#main").focus();
			await menu.evaluate((button: HTMLElement) => button.click());
			steps.pressedWithoutFocus = await state();
			await search.click();
			steps.searched = shownAddress(page);
		}
		seen[viewport.width] = steps;
	}
	const lines = { open: false, icons: ["lines"] };
	const cross = { open: true, icons: ["cross"] };
	const steps = {
		closed: lines,
		pressed: cross,
		pressedAgain: lines,
		pressedOutside: { ...lines, address: INNER_PAGE },
		pressedOnBar: { ...lines, address: INNER_PAGE },
		movedOn: { open: false, inPage: true },
		movedBack: { onButton: true },
		atButton: cross,
		pressedWithoutFocus: cross,
		searched: "/search",
	};
	expect(seen, "what opens and closes the panel").toEqual({
		[DESKTOP_VIEWPORT.width]: steps,
		[PHONE_VIEWPORT.width]: steps,
	});
});

for (const width of [375, 1440]) {
	test(`the header stays at the top of the window while the page scrolls, at ${width} px, and leaves with the page in a window under 480 px high`, async ({
		page,
	}) => {
		const seen: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};
		for (const height of [900, 480, 479]) {
			await page.setViewportSize({ width, height });
			for (const path of ["/", INNER_PAGE]) {
				await page.goto(path);
				const { banner } = shellParts(page);
				expect((await banner.boundingBox())?.y, `${path} before scrolling`).toBe(0);
				await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
				expect(
					await page.evaluate(() => window.scrollY),
					`${path} scrolls further than the header is tall`,
				).toBeGreaterThan(200);
				const top = (await banner.boundingBox())?.y ?? NaN;
				seen[`${path} at ${height} px`] = top === 0 ? "stays" : top < -100 ? "leaves" : top;
				expected[`${path} at ${height} px`] = height >= 480 ? "stays" : "leaves";
			}
		}
		expect(seen, "the header at the page's end").toEqual(expected);
	});
}

test("with a browser text size of 32 px the header is one bar at 320, 375, 768 and 1440 px: the identity, the search link and the button side by side, the name whole and nothing past the window; the open panel's words are whole too", async ({
	playwright,
	baseURL,
}) => {
	// The visitor's own setting, which the breakpoints follow too: a style on the page would leave
	// them at 16 px.
	const browser = await playwright.chromium.launch({
		args: ["--blink-settings=defaultFontSize=32"],
	});
	try {
		const seen: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};
		for (const width of [320, 375, 768, 1440]) {
			const context = await browser.newContext({
				baseURL,
				viewport: { width, height: 900 },
				reducedMotion: "reduce",
				extraHTTPHeaders: { referer: SYNTHETIC_REFERRER },
			});
			const page = await context.newPage();
			await page.goto(INNER_PAGE);
			expect(
				await page.evaluate(() => getComputedStyle(document.documentElement).fontSize),
				"the browser's text size",
			).toBe("32px");
			const { banner, identity, search, menu, panel } = shellParts(page);
			const bar = await boxOf(banner, `the header at ${width} px`);
			const middle = bar.y + bar.height / 2;
			const boxes = await Promise.all([identity, search, menu].map(shownBox));
			const cut = (part: Locator) =>
				part.evaluate((element, windowWidth) => {
					const range = document.createRange();
					return [...element.querySelectorAll("*")].flatMap((one) => {
						const own = [...one.childNodes].filter(
							(node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim(),
						);
						if (own.length === 0 || one.getBoundingClientRect().width <= 1) return [];
						if (!one.checkVisibility()) return [];
						const box = (one.closest("a, summary, p") ?? one).getBoundingClientRect();
						return own.flatMap((node) => {
							range.selectNodeContents(node);
							const past = [...range.getClientRects()].some(
								(line) =>
									line.right > box.right + 1 ||
									line.left < box.left - 1 ||
									line.right > windowWidth,
							);
							return past ? [node.textContent!.trim()] : [];
						});
					});
				}, width);
			const closed = await cut(banner);
			await openMenu(page);
			seen[width] = {
				oneBar: boxes.map((box) => box && box.y < middle && box.y + box.height > middle),
				apart: boxes.every(
					(box, index) =>
						box && (index === 0 || box.x >= boxes[index - 1]!.x + boxes[index - 1]!.width),
				),
				past: Math.max(...boxes.map((box) => (box ? box.x + box.width : Infinity))) > width,
				cut: closed,
				panel: (await panel.isVisible()) ? await cut(panel) : "closed",
			};
			expected[width] = {
				oneBar: [true, true, true],
				apart: true,
				past: false,
				cut: [],
				panel: [],
			};
			await context.close();
		}
		expect(seen, "the header at a 32 px text size").toEqual(expected);
	} finally {
		await browser.close();
	}
});

test("the gutters are 16 px at 320 and 767 px, 24 px at 768 and 1099 px and 40 px at 1100 px, for the header, the page's column and the footer, in a 1,200 px column at 1440 px", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	for (const width of [320, 767, 768, 1099, 1100, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		for (const path of [INNER_PAGE, "/contact"]) {
			await page.goto(path);
			const { identity, menu, card } = shellParts(page);
			const crumbs = page.getByRole("navigation", { name: "เส้นทางนำทาง" });
			const [left, button, column, dark] = await Promise.all(
				[identity, menu, crumbs, card].map(shownBox),
			);
			const gutter = width === 1440 ? 120 : width >= 1100 ? 40 : width >= 768 ? 24 : 16;
			seen[`${path} at ${width} px`] = [
				left?.x,
				button && width - button.x - button.width,
				column?.x,
				dark?.x,
				dark && width - dark.x - dark.width,
			].map((edge) => edge && Math.round(edge));
			expected[`${path} at ${width} px`] = Array(5).fill(gutter);
		}
	}
	expect(seen, "how far each part stands from the window's edges").toEqual(expected);
});

/** Office Contact as the menu's foot can meet it, and what it then shows. */
const OFFICE_CONTACTS: ReadonlyArray<{
	state: string;
	values: OfficeContactValues;
	shown: { telephone: Array<[string, string | null]>; texts: string[] };
}> = [
	{
		state: "the number and the hours",
		values: { telephone: "054 591 234", opening_hours: "จันทร์–ศุกร์ 08:30–16:30 น." },
		shown: {
			telephone: [["โทรศัพท์ 054 591 234", "tel:054591234"]],
			texts: ["054 591 234", "จันทร์–ศุกร์ 08:30–16:30 น."],
		},
	},
	{
		state: "the number alone",
		values: { telephone: "054 591 234" },
		shown: { telephone: [["โทรศัพท์ 054 591 234", "tel:054591234"]], texts: ["054 591 234"] },
	},
	{
		state: "the hours alone",
		values: { opening_hours: "จันทร์–ศุกร์ 08:30–16:30 น." },
		shown: { telephone: [], texts: ["จันทร์–ศุกร์ 08:30–16:30 น."] },
	},
	{
		state: "two numbers, which no link can dial",
		values: { telephone: "054 591 234, 054 591 235" },
		shown: { telephone: [], texts: ["054 591 234, 054 591 235"] },
	},
	{ state: "neither", values: {}, shown: { telephone: [], texts: [] } },
];

test("the footer is a dark card with the emblem, the name, the affiliation and the links to the privacy page and the accessibility page alone: no entry of the menu, no link to Contact, no number, no hours and no official channel; the menu's foot shows Office Contact's number and hours, each when set, on every page but the Homepage", async ({
	page,
}) => {
	const admin = await devAdminActor();
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	for (const { state, values, shown } of OFFICE_CONTACTS) {
		await withOfficeContact(admin, values, { facebook: "songhealth.example" }, async () => {
			for (const path of ["/", INNER_PAGE, "/contact", unknownPath()]) {
				const place = path.includes("unknown") ? "the 404 page" : path;
				await page.goto(path);
				const { footer, pageLinks, panel } = shellParts(page);
				await expect(footer).toContainText(DEFAULT_SITE_TITLE);
				await expect(footer.getByText(FOOTER_AFFILIATION, { exact: true })).toBeVisible();
				await expect(footer.getByText(OFFICE_NAME, { exact: true })).toHaveCount(0);
				await openMenu(page);
				const contactOf = async (part: Locator) => {
					const text = (await part.count()) === 1 ? await part.innerText() : "";
					return {
						telephone: await linkList(part.locator('a[href^="tel:"]')),
						texts: ["054 591 234, 054 591 235", "054 591 234", "จันทร์–ศุกร์ 08:30–16:30 น."]
							.filter((words) => text.includes(words))
							.filter(
								(words, index, all) =>
									!all.some((other, at) => at < index && other.includes(words)),
							),
					};
				};
				seen[`${place}, ${state}`] = {
					headings: await footer.getByRole("heading").allInnerTexts(),
					footer: await contactOf(footer),
					menu: await contactOf(panel),
					pageLinks: await linkList(pageLinks.getByRole("link")),
					links: await footer.getByRole("link").count(),
				};
				const none = { telephone: [], texts: [] };
				expected[`${place}, ${state}`] = {
					headings: [],
					footer: none,
					menu: place === "/" ? none : shown,
					pageLinks: [
						["นโยบายความเป็นส่วนตัว", "/pages/privacy"],
						["การเข้าถึงเว็บไซต์", "/pages/accessibility"],
					],
					links: 2,
				};
			}
		});
	}
	expect(seen, "the footer and the menu's foot, by page and by what Office Contact has").toEqual(
		expected,
	);
});

test("assistive technology hears โทรศัพท์ before the number in the menu's foot, a link or plain text, and people see the number alone", async ({
	page,
}) => {
	const admin = await devAdminActor();
	for (const [telephone, role] of [
		["054 591 234", "link"],
		["054 591 234, 054 591 235", "paragraph"],
	] as const) {
		await withOfficeContact(admin, { telephone }, {}, async () => {
			await page.goto(INNER_PAGE);
			await openMenu(page);
			const { panel } = shellParts(page);
			const number = panel.getByRole(role).filter({ hasText: telephone });
			await expect(number).toBeVisible();
			await expect(number).toHaveText(`โทรศัพท์ ${telephone}`);
			if (role === "link") await expect(number).toHaveAccessibleName(`โทรศัพท์ ${telephone}`);
			await expectVisuallyHidden(number.getByText("โทรศัพท์"), "the number's name");
		});
	}
});

test("the footer's card is brand-dark with rounded corners on the page's own colour, every link in it a 44 px target, at 320, 768, 1100 and 1440 px", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	const read = (part: Locator) =>
		part.evaluate((element) => {
			const { backgroundColor, borderTopLeftRadius, borderBottomRightRadius } =
				getComputedStyle(element);
			return [backgroundColor, borderTopLeftRadius, borderBottomRightRadius];
		});
	for (const width of [320, 768, 1100, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.goto(INNER_PAGE);
		const { footer, card } = shellParts(page);
		const [dark, ground] = await Promise.all([
			tokenColor(page, "brand-dark"),
			tokenColor(page, "bg-page"),
		]);
		seen[width] = {
			card: (await card.count()) === 1 ? await read(card) : "missing",
			around: (await read(footer))[0],
			under: await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
			small: await smallTargets(footer),
		};
		expected[width] = {
			card: [dark, "32px", "32px"],
			around: "rgba(0, 0, 0, 0)",
			under: ground,
			small: [],
		};
	}
	expect(seen, "the footer's card at each width").toEqual(expected);
});

test("an unknown address answers 404 with the site-designed page inside the shell: its title and H1 as before, no section marked, no breadcrumb, and in its main content the label ขออภัย, the H1, the sentence, the search pill and the links to the Homepage and to /contact, with no ค้นหาข้อมูล link", async ({
	page,
}) => {
	// A nested path inside a section: the 404 page still marks no section.
	const response = await page.goto(unknownPath("/news"));
	expect(response?.status(), "an unknown route must answer 404").toBe(404);
	await expect(page.locator("html")).toHaveAttribute("lang", "th");
	await expect(page).toHaveTitle(new RegExp(`^${NOT_FOUND_HEADING}`));

	const main = page.getByRole("main");
	await expect(main.getByRole("heading", { level: 1 })).toHaveText(NOT_FOUND_HEADING);
	await expect(main.getByText(NOT_FOUND_SENTENCE, { exact: true })).toBeVisible();

	const { panel } = shellParts(page);
	await openMenu(page);
	await expect(panel.locator("section")).toHaveCount(MENU.length);
	await expect(panel.locator("[aria-current]"), "the 404 page marks no section").toHaveCount(0);
	await expect(
		page.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		"the 404 page has no breadcrumb",
	).toHaveCount(0);
	await expect(page.getByRole("contentinfo")).toBeVisible();
	// Spec #432 decision 5: the site search stands where the link to /search was.
	expect(
		{
			searchLink: await main.getByRole("link", { name: "ค้นหาข้อมูล" }).count(),
			content: await main.ariaSnapshot(),
		},
		"the 404 page's main content",
	).toEqual({ searchLink: 0, content: NOT_FOUND_CONTENT });
});

/** The 404 page's label above its H1 (spec #432 decision 11). */
const NOT_FOUND_LABEL = "ขออภัย";

/** The placeholder of the 404 page's search pill (spec #432). */
const SEARCH_PLACEHOLDER = "คุณกำลังมองหาอะไร?";

/** The parts of the 404 page on its deep field (spec #432 "The 404 page"). */
function notFoundParts(page: Page) {
	const heading = listHeading(page, { label: NOT_FOUND_LABEL, lead: NOT_FOUND_SENTENCE });
	return {
		...heading,
		tile: heading.field.locator("span:has(> svg.lucide-search-x)"),
		icon: heading.field.locator("span > svg.lucide-search-x"),
		pill: searchPill(page),
		home: heading.field.getByRole("link", { name: "กลับไปหน้าแรก", exact: true }),
		contact: heading.field.getByRole("link", { name: "ติดต่อเรา", exact: true }),
	};
}

/** How far, in px, `lower` starts below where `upper` ends, or "missing". */
async function gapBetween(upper: Locator[], lower: Locator): Promise<number | "missing"> {
	const boxes = await Promise.all([lower, ...upper].map(shownBox));
	if (!boxes.every(Boolean)) return "missing";
	const [low, ...ups] = boxes;
	return Math.round(low!.y - Math.max(...ups.map((box) => box!.y + box!.height)));
}

test.describe("the 404 page", () => {
	test("it opens on the deep field without a breadcrumb: the label ขออภัย, the H1 beside search-x in the accent-warm tile, the sentence at body-large 16 px under the heading, then the search pill and the links to the Homepage and to /contact, one under another 24 px apart below 640 px and 32 px from 640 px, every text in surface-base; no ค้นหาข้อมูล link, no button but the pill's and no 404 numeral", async ({
		page,
	}) => {
		await page.goto(unknownPath());
		const parts = notFoundParts(page);
		const [white, warm, dark] = await Promise.all(
			["surface-base", "accent-warm", "brand-dark"].map((name) => tokenColor(page, name)),
		);
		const colourOf = async (part: Locator) =>
			(await part.count()) === 1
				? part.evaluate((element) => getComputedStyle(element).color)
				: "missing";
		const seen: Record<string, unknown> = {
			tile:
				(await parts.tile.count()) === 1
					? {
							fill: await parts.tile.evaluate(
								(element) => getComputedStyle(element).backgroundColor,
							),
							icon: await colourOf(parts.icon),
							size: await parts.icon.evaluate((element) => {
								const box = element.getBoundingClientRect();
								return [Math.round(box.width), Math.round(box.height)];
							}),
						}
					: "missing",
			colours: {
				label: await colourOf(parts.label),
				title: await colourOf(parts.title),
				sentence: await colourOf(parts.lead),
				home: await colourOf(parts.home),
				contact: await colourOf(parts.contact),
			},
			sentenceSize:
				(await parts.lead.count()) === 1
					? await parts.lead.evaluate((element) => getComputedStyle(element).fontSize)
					: "missing",
			fieldLinks: await parts.field
				.getByRole("link")
				.evaluateAll((links) =>
					links.map((link) => [link.textContent?.trim(), link.getAttribute("href")]),
				),
			fieldButtons: await parts.field.getByRole("button").allTextContents(),
			// The links on the field are words alone, with no fill and no edge (spec #432 decision 11).
			linkFills: await parts.field
				.getByRole("link")
				.evaluateAll((links) =>
					links.map((link) => [
						getComputedStyle(link).backgroundColor,
						getComputedStyle(link).borderTopWidth,
					]),
				),
			numeral: (await page.getByRole("main").innerText()).includes("404"),
		};
		const expected: Record<string, unknown> = {
			tile: { fill: warm, icon: dark, size: [24, 24] },
			colours: { label: white, title: white, sentence: white, home: white, contact: white },
			// body-large, src/styles/global.css --text-body-large: 1.125rem.
			sentenceSize: "18px",
			fieldLinks: [
				["กลับไปหน้าแรก", "/"],
				["ติดต่อเรา", "/contact"],
			],
			fieldButtons: [expect.stringMatching(/^\s*ค้นหา\s*$/)],
			linkFills: [
				["rgba(0, 0, 0, 0)", "0px"],
				["rgba(0, 0, 0, 0)", "0px"],
			],
			numeral: false,
		};
		// The heading block ends where the lower of its tile and its H1 does.
		const heading = [parts.tile, parts.title];
		for (const width of [320, 639, 640, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const apart = width >= 640 ? 32 : 24;
			const [tileBox, titleBox] = await Promise.all([parts.tile, parts.title].map(shownBox));
			seen[width] = {
				tileBeforeTitle: tileBox && titleBox ? tileBox.x + tileBox.width <= titleBox.x : "missing",
				labelAboveTitle: await gapBetween([parts.label], parts.title).then((gap) =>
					gap === "missing" ? gap : gap >= 0,
				),
				sentenceUnderHeading: await gapBetween(heading, parts.lead),
				pillUnderSentence: await gapBetween([parts.lead], parts.pill.form),
				linksUnderPill: await gapBetween([parts.pill.form], parts.home),
			};
			expected[width] = {
				tileBeforeTitle: true,
				labelAboveTitle: true,
				sentenceUnderHeading: 16,
				pillUnderSentence: apart,
				linksUnderPill: apart,
			};
		}
		expect(seen, "the 404 page's parts on its field").toEqual(expected);
	});

	test("its field is a list's: the glow and the large ring from 1,024 px alone, lower corners of 24 px and 32 px from 640 px; its content starts 40 px under the header below 640 px, 56 px from 640 px and 72 px from 1,024 px, the field ends 48, 64 and 80 px under the links, nothing lies over its edge and the footer follows 64 px under it, 80 px from 1,024 px; the H1 is 26, 36 and 42 px; nothing is past the window at 320, 375, 639, 640, 1023, 1024 and 1440 px", async ({
		page,
	}) => {
		await page.goto(unknownPath());
		const parts = notFoundParts(page);
		const seen: Record<string, unknown> = { field: await readListField(page) };
		const expected: Record<string, unknown> = { field: LIST_FIELD_LOOK };
		for (const width of [320, 375, 639, 640, 1023, 1024, 1440]) {
			// A short window, so the page is taller than it and the footer follows the content.
			await page.setViewportSize({ width, height: 300 });
			await expectNoHorizontalScroll(page, `the 404 page at ${width} px`);
			const [header, field, tile, label, home, contact, footer] = await Promise.all(
				[
					page.getByRole("banner"),
					parts.field,
					parts.tile,
					parts.label,
					parts.home,
					parts.contact,
					page.getByRole("contentinfo"),
				].map(shownBox),
			);
			seen[width] =
				header && field && tile && label && home && contact && footer
					? {
							contentUnderHeader: Math.round(
								Math.min(tile.y, label.y) - (header.y + header.height),
							),
							fieldUnderLinks: Math.round(
								field.y + field.height - Math.max(home.y + home.height, contact.y + contact.height),
							),
							footerUnderField: Math.round(footer.y - (field.y + field.height)),
							over: await partsOverFieldEdge(page, parts.field),
							corners: await parts.field.evaluate((element) => [
								getComputedStyle(element).borderBottomLeftRadius,
								getComputedStyle(element).borderBottomRightRadius,
							]),
							titleSize: await parts.title.evaluate(
								(element) => getComputedStyle(element).fontSize,
							),
						}
					: "missing";
			const corner = width >= 640 ? "32px" : "24px";
			expected[width] = {
				contentUnderHeader: width >= 1024 ? 72 : width >= 640 ? 56 : 40,
				fieldUnderLinks: width >= 1024 ? 80 : width >= 640 ? 64 : 48,
				footerUnderField: width >= 1024 ? 80 : 64,
				over: [],
				corners: [corner, corner],
				titleSize: width >= 1024 ? "42px" : width >= 640 ? "36px" : "26px",
			};
		}
		expect(seen, "the 404 page's field at each width").toEqual(expected);
	});

	test("its search pill is the site's: the page's one search landmark, named ค้นหาในเว็บไซต์ as its field is, for assistive technology alone, its button ค้นหา; empty with the hero's placeholder คุณกำลังมองหาอะไร?, as wide as the column up to 540 px and from 1,024 px up to 640 px; under focus the whole pill's accent-warm ring for its field, the button's own ring for the button; a typed query, by Enter or by the button, opens /search with that query alone, and the pill shows no spinner after the submit", async ({
		page,
	}) => {
		const path = unknownPath();
		const pill = searchPill(page);
		const seen: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};
		await page.goto(path);
		seen.landmarks = await page.getByRole("search").count();
		expected.landmarks = 1;
		seen.named = {
			form: await pill.form.count(),
			field: await pill.field.count(),
			button: await pill.button.count(),
		};
		expected.named = { form: 1, field: 1, button: 1 };
		seen.field =
			(await pill.field.count()) === 1
				? {
						value: await pill.field.inputValue(),
						placeholder: await pill.field.getAttribute("placeholder"),
						shown: await pill.field.evaluate((element) => element.matches(":placeholder-shown")),
					}
				: "missing";
		expected.field = { value: "", placeholder: SEARCH_PLACEHOLDER, shown: true };
		// The field's name and the button's word take no room in sight.
		seen.inSight =
			(await pill.form.count()) === 1
				? await pill.form.evaluate((form) =>
						[...form.querySelectorAll("label, button span")]
							.filter((element) => {
								const box = element.getBoundingClientRect();
								return Math.max(box.width, box.height) > 1;
							})
							.map((element) => element.textContent?.trim()),
					)
				: "missing";
		expected.inSight = [];
		for (const width of [320, 1023, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			seen[width] =
				(await pill.form.count()) === 1
					? await pill.form.evaluate((element) => {
							const column = element.parentElement!;
							const style = getComputedStyle(column);
							return {
								width: Math.round(element.getBoundingClientRect().width),
								column: Math.round(
									column.clientWidth -
										parseFloat(style.paddingLeft) -
										parseFloat(style.paddingRight),
								),
							};
						})
					: "missing";
			const column = (seen[width] as { column?: number }).column ?? "no column";
			expected[width] = {
				width: typeof column === "number" ? Math.min(column, width >= 1024 ? 640 : 540) : column,
				column,
			};
		}

		// With focus on the field, the whole pill takes the accent-warm ring and the field none; the
		// button keeps its own brand-primary ring (Product Owner, 2026-11-24: #436 comment 7135305142).
		const [warm, brand] = await Promise.all([
			tokenColor(page, "accent-warm"),
			tokenColor(page, "brand-primary"),
		]);
		seen.focus = await searchPillRings(page);
		expected.focus = {
			field: { field: "none", pill: { colour: warm, width: "3px", offset: "2px" } },
			button: { button: { colour: brand, width: "3px", offset: "2px" }, pill: "none" },
		};

		const query = thaiWord();
		for (const how of ["Enter", "the button"]) {
			await page.goto(path);
			if ((await pill.field.count()) === 1) {
				await pill.field.fill(query);
				if (how === "Enter") await pill.field.press("Enter");
				else await pill.button.click();
				await page.waitForURL(searchPath({ q: query }), { timeout: 5_000 }).catch(() => undefined);
			}
			seen[`sent by ${how}`] = shownAddress(page);
			expected[`sent by ${how}`] = searchPath({ q: query });
		}
		// The result answers 204 No Content, so the page stays in sight after the submit.
		await page.goto(path);
		const result = (url: URL) => url.pathname === "/search";
		await page.route(result, (route) => route.fulfill({ status: 204 }));
		if ((await pill.field.count()) === 1) {
			await pill.field.fill(query);
			await pill.field.press("Enter");
			await page.waitForTimeout(500);
		}
		seen.spinner = await page.getByTestId("submit-spinner").count();
		expected.spinner = 0;
		await page.unroute(result);
		seen.pillShown = (await shownBox(pill.form)) ? "shown" : "missing";
		expected.pillShown = "shown";
		expect(seen, "what the 404 page's search pill is named, holds and sends").toEqual(expected);
	});

	test("its links to the Homepage and to /contact are the field's links: surface-base words, semibold, at label size and underlined, each with a 16 px arrow-right and 44 px high, 24 px apart on one row at 1,440 and at 320 px, keeping their colour under the pointer; with focus each shows the field's accent-warm ring", async ({
		page,
	}) => {
		await page.goto(unknownPath());
		const { home, contact } = notFoundParts(page);
		await expectFieldLinks(
			page,
			[
				["กลับไปหน้าแรก", home],
				["ติดต่อเรา", contact],
			],
			[
				[DESKTOP_VIEWPORT, "one row"],
				[MOBILE_VIEWPORT, "one row"],
			],
		);
		const warm = await tokenColor(page, "accent-warm");
		for (const link of [home, contact]) {
			await link.focus();
			await expect(link).toHaveCSS("outline-style", "solid");
			await expect(link).toHaveCSS("outline-color", warm);
		}
	});

	test("it moves only when motion is allowed: the heading block, then the sentence, then the search pill rise in as the page opens, while the two links show at once; with reduced motion preferred, and on paper, nothing moves, and each part's place is the same either way", async ({
		page,
	}) => {
		const parts = notFoundParts(page);
		const { seen, expected } = await readHeaderMotion(
			page,
			unknownPath(),
			[
				["the H1", parts.title],
				["the sentence", parts.lead, 0.1],
				["the search pill", parts.pill.form, 0.22],
			],
			[
				["กลับไปหน้าแรก", parts.home],
				["ติดต่อเรา", parts.contact],
			],
			[
				["the field", parts.field],
				["the H1", parts.title],
				["the sentence", parts.lead],
				["the search pill", parts.pill.form],
				["กลับไปหน้าแรก", parts.home],
				["ติดต่อเรา", parts.contact],
			],
			false,
		);
		expect(seen, "the 404 page's motion, and nothing moving without it").toEqual(expected);
	});

	test.describe("without JavaScript", () => {
		test.use({ javaScriptEnabled: false });

		test("it shows its label, H1, sentence, search pill and links whole at 375 and 1440 px, and the pill sends its query alone to /search", async ({
			page,
		}) => {
			await page.goto(unknownPath());
			const parts = notFoundParts(page);
			const whole = await readWholeAtTwoWidths(page, [
				["the label", parts.label],
				["the H1", parts.title],
				["the sentence", parts.lead],
				["the search pill", parts.pill.form],
				["กลับไปหน้าแรก", parts.home],
				["ติดต่อเรา", parts.contact],
			]);
			const query = thaiWord();
			if ((await parts.pill.field.count()) === 1) {
				await parts.pill.field.fill(query);
				await parts.pill.field.press("Enter");
				await page.waitForURL(searchPath({ q: query }), { timeout: 5_000 }).catch(() => undefined);
			}
			expect(
				{ whole: whole.seen, sent: shownAddress(page) },
				"the 404 page whole without JavaScript, and what the pill sends",
			).toEqual({ whole: whole.expected, sent: searchPath({ q: query }) });
		});
	});
});

test.describe("at the 320 px mobile width without JavaScript", () => {
	test.use({ viewport: MOBILE_VIEWPORT, javaScriptEnabled: false });

	test("the menu opens and closes from its button by pointer and by keyboard, a press outside the panel closes it, its links lead on, and no page scrolls sideways", async ({
		page,
	}) => {
		await page.goto("/");
		const { menu, panel, search } = shellParts(page);
		await expect(panel, "the menu starts closed").toBeHidden();
		await expect(search).toBeVisible();
		await expectNoHorizontalScroll(page, "/ with the menu closed");

		await openMenu(page);
		await expectNoHorizontalScroll(page, "/ with the menu open");
		await menu.click();
		await expect(panel).toBeHidden();
		await menu.press("Enter");
		await expect(panel).toBeVisible();
		await menu.press("Space");
		await expect(panel).toBeHidden();
		await openMenu(page);
		await page.mouse.click(4, MOBILE_VIEWPORT.height - 4);
		await expect(panel, "a press outside the panel closes it").toBeHidden();

		await openMenu(page);
		await panel.getByRole("link", { name: "เอกสารเผยแพร่", exact: true }).click();
		await expect(page).toHaveURL(/\/documents$/);

		await page.goto(unknownPath());
		await expectNoHorizontalScroll(page, "the 404 page");
	});
});

for (const width of [375, 767, 768, 1099, 1100, 1440]) {
	test(`navigation, focus and accessibility remain usable at ${width} px, the menu closed and open`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 900 });
		await page.goto(INNER_PAGE);
		await expectNoAxeViolations(page, `${INNER_PAGE} at ${width} px`);
		await expectVisibleFocusOnEveryStop(page, `${INNER_PAGE} at ${width} px`);
		const { menu, panel } = shellParts(page);
		await menu.focus();
		await page.keyboard.press("Enter");
		await expect(panel).toBeVisible();
		await expectNoAxeViolations(page, `the open menu at ${width} px`);
		await expectVisibleFocusOnEveryStop(page, `the open menu at ${width} px`);
	});
}

test("the shell's words stay whole with the text spacing of WCAG 2.2 SC 1.4.12 at 320 and 1440 px, the menu closed and open", async ({
	page,
}) => {
	for (const width of [320, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.goto(INNER_PAGE);
		await page.addStyleTag({
			content:
				"* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }",
		});
		for (const state of ["closed", "open"]) {
			if (state === "open") await openMenu(page);
			const where = `the shell at ${width} px, the menu ${state}`;
			await expectNoHorizontalScroll(page, where);
			await expectNoTextCutOff(page, where, ":is(header, footer)");
		}
	}
});

/** Whether the panel's upper and its lower edge are shaded, read at a place no text of it takes. */
async function shadedEdges(page: Page): Promise<{ top: boolean; bottom: boolean }> {
	const box = await boxOf(shellParts(page).panel.locator(":scope > div"), "the panel");
	const [top, bottom] = await Promise.all(
		[box.y + 3, box.y + box.height - 4].map(async (y) => {
			const picture = await page.screenshot({
				clip: { x: Math.round(box.x + box.width - 40), y: Math.round(y), width: 1, height: 1 },
			});
			return page.evaluate(async (data) => {
				const image = new Image();
				image.src = `data:image/png;base64,${data}`;
				await image.decode();
				const canvas = document.createElement("canvas").getContext("2d")!;
				canvas.drawImage(image, 0, 0);
				return canvas.getImageData(0, 0, 1, 1).data[0] < 250;
			}, picture.toString("base64"));
		}),
	);
	return { top, bottom };
}

test("a panel taller than the window is shaded at the edge its entries run past: the lower one as it opens, the upper one at its end; one that fits has no shade, and forced colours draw none", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	for (const [name, viewport] of [
		["a phone", { width: 375, height: 667 }],
		["a desktop", { width: 1440, height: 900 }],
	] as const) {
		await page.setViewportSize(viewport);
		await page.goto(INNER_PAGE);
		await openMenu(page);
		const box = shellParts(page).panel.locator(":scope > div");
		const opened = await shadedEdges(page);
		await box.evaluate((element) => element.scrollTo(0, element.scrollHeight));
		seen[name] = { opened, atItsEnd: await shadedEdges(page) };
		await page.emulateMedia({ forcedColors: "active" });
		seen[`${name}, forced colours`] = await box.evaluate(
			(element) => getComputedStyle(element).backgroundImage,
		);
		await page.emulateMedia({ forcedColors: "none" });
	}
	const none = { top: false, bottom: false };
	expect(seen, "the panel's shaded edges").toEqual({
		"a phone": { opened: { top: false, bottom: true }, atItsEnd: { top: true, bottom: false } },
		"a phone, forced colours": "none",
		"a desktop": { opened: none, atItsEnd: none },
		"a desktop, forced colours": "none",
	});
});

test("under forced colours the search link, the menu's button and its ติดต่อเรา, the open panel and the footer's card each keep an edge", async ({
	page,
}) => {
	await page.emulateMedia({ forcedColors: "active" });
	await page.goto(INNER_PAGE);
	const { search, menu, panel, card } = shellParts(page);
	await openMenu(page);
	expect(
		{
			search: await keepsEdge(search),
			menu: await keepsEdge(menu),
			contact: await keepsEdge(panel.getByRole("link", { name: "ติดต่อเรา", exact: true })),
			panel: await keepsEdge(panel.locator(":scope > div")),
			footer: await keepsEdge(card),
		},
		"which parts of the shell keep an edge",
	).toEqual({ search: true, menu: true, contact: true, panel: true, footer: true });
});

test.describe("keyboard", () => {
	test("the skip link is the first stop and moves focus to the main content", async ({ page }) => {
		await page.goto("/");
		await page.keyboard.press("Tab");
		const skipLink = page.getByRole("link", { name: "ข้ามไปยังเนื้อหาหลัก" });
		await expect(skipLink).toBeFocused();
		await expect(skipLink).toBeInViewport();
		const header = await boxOf(page.getByRole("banner"), "the header");
		const shown = await boxOf(skipLink, "the skip link");
		await page.keyboard.press("Enter");
		await expect(page.getByRole("main")).toBeFocused();
		expect(shown.y, "the skip link shows below the header").toBeGreaterThanOrEqual(
			header.y + header.height,
		);
	});

	test("the Tab order is the header's visual order, then the page; with the menu open its entries, each before its pages, and its foot come between", async ({
		page,
	}) => {
		const named: (string | undefined)[][] = [];
		const stops = MENU.flatMap(({ name, pages }) => [name, ...pages.map(([label]) => label)]);
		stops.push("ติดต่อเรา");
		for (const viewport of [DESKTOP_VIEWPORT, PHONE_VIEWPORT]) {
			await page.setViewportSize(viewport);
			await page.goto("/");
			const { identity, search, menu, panel } = shellParts(page);
			await page.keyboard.press("Tab");
			for (const part of [identity, search, menu]) {
				await page.keyboard.press("Tab");
				await expect(part).toBeFocused();
			}
			await page.keyboard.press("Tab");
			expect(
				await page.evaluate(() => document.querySelector("main")?.contains(document.activeElement)),
				"with the menu closed, the next stop is in the page",
			).toBe(true);

			await menu.focus();
			await page.keyboard.press("Enter");
			const focused = panel.locator("a:focus");
			const names: (string | undefined)[] = [];
			for (let stop = 0; stop < stops.length; stop += 1) {
				await page.keyboard.press("Tab");
				names.push((await focused.allTextContents())[0]?.trim());
			}
			named.push(names);
		}
		expect(named, "the open menu's stops at 1,440 and 375 px").toEqual([stops, stops]);
	});

	test("the focus ring is brand green on the light header and accent-warm on the deep footer", async ({
		page,
	}) => {
		await page.goto(INNER_PAGE);
		const privacy = shellParts(page).pageLinks.getByRole("link").first();
		await privacy.focus();
		await expect(privacy).toHaveCSS("outline-color", await tokenColor(page, "accent-warm"));
		await expect(privacy).toHaveCSS("outline-style", "solid");
		const search = page.getByRole("banner").getByRole("link", { name: "ค้นหา", exact: true });
		await search.focus();
		await expect(search).toHaveCSS("outline-style", "solid");
		await expect(search).toHaveCSS("outline-color", await tokenColor(page, "brand-primary"));
	});

	test("a stop reached backwards is not left under the header", async ({ page }) => {
		for (const viewport of [DESKTOP_VIEWPORT, PHONE_VIEWPORT]) {
			await page.setViewportSize(viewport);
			await page.goto(INNER_PAGE);
			await page.getByRole("contentinfo").getByRole("link").last().focus();
			const header = page.getByRole("banner");
			for (let step = 0; step < 12; step += 1) {
				await page.keyboard.press("Shift+Tab");
				const covered = await page.evaluate(() => {
					const element = document.activeElement!;
					if (document.querySelector("header")!.contains(element)) return false;
					const rect = element.getClientRects()[0] ?? element.getBoundingClientRect();
					const hit = document.elementFromPoint(
						rect.left + rect.width / 2,
						rect.top + rect.height / 2,
					);
					return hit === null || !element.contains(hit);
				});
				expect(covered, `stop ${step} back from the footer at ${viewport.width} px`).toBe(false);
			}
			await expect(header).toBeInViewport();
		}
	});

	test("what a link in the page leads to is not left under the header, at 1440 and 375 px and in a window under 480 px high", async ({
		page,
	}) => {
		const seen: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};
		for (const [width, height] of [
			[1440, 600],
			[375, 600],
			[375, 479],
		]) {
			await page.setViewportSize({ width, height });
			await page.goto("/");
			seen[`${width} × ${height}`] = await page.evaluate(() => {
				// A heading nearer to the page's end than the window is high never reaches the header,
				// whatever room the page keeps for it (#714 retro).
				const end = document.documentElement.scrollHeight - window.innerHeight;
				const target = [...document.querySelectorAll("main h2[id]")].findLast(
					(heading) => heading.getBoundingClientRect().top + window.scrollY <= end,
				);
				if (!target) return "no heading that can reach the window's top";
				window.scrollTo(0, document.documentElement.scrollHeight);
				location.hash = target.id;
				const header = document.querySelector("header")!.getBoundingClientRect();
				const top = target.getBoundingClientRect().top - Math.max(header.bottom, 0);
				return top >= 0 ? "clear" : `${Math.round(-top)} px under the header`;
			});
			expected[`${width} × ${height}`] = "clear";
		}
		expect(seen, "whether the anchor stands clear of the header").toEqual(expected);
	});
	for (const [width, viewport] of Object.entries(VIEWPORTS)) {
		test(`focus is always visible at the ${width} width`, async ({ page }) => {
			await page.setViewportSize(viewport);
			await page.goto("/");
			await expectVisibleFocusOnEveryStop(page, `/ at ${width}`);

			await page.goto(unknownPath());
			// With the menu open, the walk goes from its button through the panel into the page:
			// nothing it opens may cover the page.
			await openMenu(page);
			await expectVisibleFocusOnEveryStop(page, `the 404 page at ${width}`);
		});
	}
});

for (const [width, viewport] of Object.entries(VIEWPORTS)) {
	test(`axe reports no WCAG 2.2 AA violation on / and the 404 page at the ${width} width`, async ({
		page,
	}) => {
		await page.setViewportSize(viewport);
		await page.goto("/");
		await expectNoAxeViolations(page, `/ at ${width}`);
		await openMenu(page);
		await expectNoAxeViolations(page, `/ at ${width} with the menu open`);

		const response = await page.goto(unknownPath());
		expect(response?.status()).toBe(404);
		await expectNoAxeViolations(page, `the 404 page at ${width}`);
	});
}

/**
 * The titles that are no heading: the office's name in the header and the footer, the Homepage's
 * headline, a Quick Access shortcut's label, the words over a MOIT's contents, and a report's
 * Document. A `p` counts only as the headline, the name or those words.
 */
const OTHER_TITLES = [
	'header a[href="/"] > span > span:first-child',
	"footer p",
	"main h1.sr-only + p",
	"main a.min-h-22 > span",
	'main nav[aria-label="สารบัญข้อกำหนด"] > p',
	'main p > a[href^="/documents/"]',
].join(", ");

test("headings and titles are set in Mitr, their numbers too, and every other text and number in Anuphan, from files of the site's own origin with font-display swap, in weights 500 and 600 and 400, 500 and 600; no page asks for Noto Sans Thai", async ({
	page,
	baseURL,
}) => {
	const fontRequests: string[] = [];
	page.on("request", (request) => {
		if (request.resourceType() === "font") fontRequests.push(request.url());
	});
	const session = await page.context().newCDPSession(page);
	await session.send("DOM.enable");
	await session.send("CSS.enable");
	/** The faces Chromium drew the text of each `[data-read]` element in, by the family's name. */
	const facesOf = async (kind: string) => {
		const { root } = await session.send("DOM.getDocument");
		const { nodeIds } = await session.send("DOM.querySelectorAll", {
			nodeId: root.nodeId,
			selector: `[data-read="${kind}"]`,
		});
		const names = new Set<string>();
		const reads = await Promise.all(
			nodeIds.map((nodeId) => session.send("CSS.getPlatformFontsForNode", { nodeId })),
		);
		for (const { fonts } of reads)
			for (const font of fonts) names.add(font.familyName.split(/[ -]/)[0]);
		return { read: nodeIds.length > 0, faces: [...names].sort() };
	};
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	/** The kinds of number met on any page, so neither reading is of nothing. */
	const numbers = new Set<string>();
	for (const path of [
		"/",
		"/news",
		"/news/demo-news-flu-vaccine",
		"/announcements",
		"/documents",
		"/ita",
		"/ita/2570",
		"/ita/demo-moit-2-2570",
		"/health/reports/demo-report-dengue-q4",
		"/about",
		"/about/organization",
		"/about/plans",
		"/contact",
		"/contact/feedback",
		unknownPath(),
	]) {
		const place = path.includes("unknown") ? "the 404 page" : path;
		await page.goto(path);
		// The panel's entries, pages and number are read with the page's texts.
		await openMenu(page);
		await page.evaluate(
			async ([titles, name]) => {
				await document.fonts.ready;
				const headings = "h1, h2, h3, h4, h5, h6";
				for (const title of document.querySelectorAll(titles)) {
					if (
						title.localName !== "p" ||
						title.matches("h1.sr-only + p, nav > p") ||
						title.textContent?.trim() === name
					)
						title.setAttribute("data-title", "");
				}
				const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
				const texts: Text[] = [];
				while (walker.nextNode()) texts.push(walker.currentNode as Text);
				for (const text of texts) {
					const holder = text.parentElement!;
					const words = text.data.trim();
					const shown = holder.checkVisibility() && holder.getClientRects().length > 0;
					if (!words || !shown || holder.closest("script, style, option, textarea")) continue;
					// A text in both kinds is split, so each piece is read alone.
					for (const piece of text.data.split(/([0-9๐-๙]+)/).filter(Boolean)) {
						const part = document.createElement("span");
						part.textContent = piece;
						const kind = holder.closest(`${headings}, [data-title]`) ? "title" : "text";
						if (/^[0-9๐-๙]+$/.test(piece)) part.dataset.read = `number in ${kind}`;
						else if (/[\p{L}]/u.test(piece)) part.dataset.read = kind;
						text.before(part);
					}
					text.remove();
				}
			},
			[OTHER_TITLES, DEFAULT_SITE_TITLE] as const,
		);
		const inTitle = await facesOf("number in title");
		const inText = await facesOf("number in text");
		if (inTitle.read) numbers.add("in a title");
		if (inText.read) numbers.add("in a text");
		seen[place] = {
			title: await facesOf("title"),
			text: await facesOf("text"),
			numbers: [inTitle.faces, inText.faces],
		};
		expected[place] = {
			title: { read: true, faces: ["Mitr"] },
			text: { read: true, faces: ["Anuphan"] },
			numbers: [inTitle.read ? ["Mitr"] : [], inText.read ? ["Anuphan"] : []],
		};
	}
	seen.numbers = [...numbers].sort();
	expected.numbers = ["in a text", "in a title"];
	const faces = await page.evaluate(() =>
		[...document.fonts]
			.map(({ family, weight, display }) => {
				const name = family.replaceAll('"', "").replace(/-\w+$/, "");
				return `${name} ${weight} ${display}`;
			})
			.filter((face) => !face.includes("fallback")),
	);
	seen.faces = [...new Set(faces)].sort();
	expected.faces = [
		"Anuphan 400 swap",
		"Anuphan 500 swap",
		"Anuphan 600 swap",
		"Mitr 500 swap",
		"Mitr 600 swap",
	];
	const siteOrigin = new URL(baseURL ?? "").origin;
	seen.requests = {
		any: fontRequests.length > 0,
		elsewhere: fontRequests.filter((url) => new URL(url).origin !== siteOrigin),
		noto: fontRequests.filter((url) => /noto/i.test(url)),
	};
	expected.requests = { any: true, elsewhere: [], noto: [] };
	expect(seen, "the faces each page's text is drawn in").toEqual(expected);
});

/**
 * The scripts `astro dev` adds to every page for hot reloading: Vite's client
 * and one module per stylesheet. A production page carries none of them.
 */
const DEV_SERVER_SCRIPT_SRC = /^\/@vite\/client$|\.css(\?url)?$/;

/** The script tags in a page's HTML that run JavaScript, the development server's aside. */
function scriptsIn(html: string): string[] {
	return [...html.matchAll(/<script\b[^>]*>/gi)]
		.map((match) => match[0])
		.filter((tag) => {
			const type = /\btype="([^"]*)"/i.exec(tag)?.[1] ?? "";
			// Scripts of a non-JavaScript type, such as JSON-LD, are data.
			if (type !== "" && type !== "module" && !/javascript/i.test(type)) return false;
			const src = /\bsrc="([^"]*)"/i.exec(tag)?.[1];
			return src === undefined || !DEV_SERVER_SCRIPT_SRC.test(src);
		});
}

/** The script tags of the page at `path` that run JavaScript. */
async function pageScripts(page: Page, path: string): Promise<string[]> {
	const response = await page.goto(path);
	return scriptsIn((await response?.text()) ?? "");
}

/** The script tags of the page the Feedback form's post answers with. */
async function postedScripts(page: Page): Promise<string[]> {
	const [response] = await Promise.all([
		page.waitForResponse((answer) => answer.request().method() === "POST"),
		page.getByRole("button", { name: "ส่งเรื่อง", exact: true }).click(),
	]);
	return scriptsIn(await response.text());
}

test("the shell adds no client JavaScript; the Homepage carries one inline script, the submit state, and the Feedback page's sent state another, the copy button", async ({
	page,
}) => {
	for (const path of [
		"/contact",
		"/contact/feedback",
		"/search",
		searchPath({ q: "สุขภาพ" }),
		unknownPath(),
	]) {
		expect(await pageScripts(page, path), `${path} must not run page JavaScript`).toEqual([]);
	}
	// The Homepage's own script (Feature 008 #246; spec #239 "Motion and loading").
	expect(await pageScripts(page, "/"), "/ runs one inline script").toEqual(["<script>"]);
	// The site's second script, the copy button's, on the Feedback page's sent state alone (Feature
	// 018 #515; spec #512 "Mechanism"): the refused answer has none.
	await page.goto("/contact/feedback");
	expect(await postedScripts(page), "the refused answer must not run page JavaScript").toEqual([]);
	await fillValidFeedback(page);
	expect(await postedScripts(page), "the sent answer runs one inline script").toEqual(["<script>"]);
});

test.describe("site identity from the native site settings", () => {
	interface SiteSettingsView {
		title?: string;
		tagline?: string;
		logo?: { mediaId: string; alt?: string; url?: string };
		seo?: { titleSeparator?: string };
	}

	async function writeSettings(
		admin: CmsActor,
		update: Record<string, unknown>,
	): Promise<SiteSettingsView> {
		const result = await writeSiteSettings(admin, update);
		expect(result.ok, `the native settings update must succeed (status ${result.status})`).toBe(
			true,
		);
		return nativeDataOf(result) as SiteSettingsView;
	}

	test("the header, footer and page titles follow the settings, with the placeholder mark and the office name as fallbacks", async ({
		page,
	}) => {
		const admin = await devAdminActor();
		const saved = await cmsRequest(admin, "/_emdash/api/settings");
		expect(saved.ok, "the native settings read must succeed").toBe(true);
		const before = (nativeDataOf(saved) ?? {}) as SiteSettingsView;
		const marker = crypto.randomUUID().slice(0, 8);
		const title = `${SYNTHETIC_FIXTURE_MARK} ชื่อเว็บไซต์สำนักงานสาธารณสุขอำเภอสอง ${marker}`;
		const tagline = `${SYNTHETIC_FIXTURE_MARK} คำโปรย ${marker}`;
		try {
			const media = await uploadSyntheticMedia(admin);
			expect(media.mediaId, "the synthetic logo must upload").toBeDefined();
			const written = await writeSettings(admin, {
				title,
				tagline,
				logo: { mediaId: media.mediaId },
				seo: { titleSeparator: " — " },
			});
			expect(written.logo?.url, "the native settings resolve the logo URL").toBeTruthy();

			await page.goto("/");
			const identity = page.getByRole("banner").getByRole("link", { name: title });
			await expect(identity).toHaveAttribute("href", "/");
			await expect(identity).toContainText(tagline);
			await expect(identity.locator("img")).toHaveAttribute("src", written.logo!.url!);
			await expect(identity.getByTestId("placeholder-mark")).toHaveCount(0);
			await expect(page.getByRole("contentinfo")).toContainText(title);
			await expect(page).toHaveTitle(title);
			for (const width of [320, 410, 411, 767, 768, 1099, 1100]) {
				await page.setViewportSize({ width, height: 900 });
				await page.goto("/");
				// The tagline shows from 768 px (#693 comment 8097453330).
				const tagged = width >= 768;
				await expect(identity).toHaveAccessibleName(tagged ? `${title} ${tagline}` : title);
				await expect(identity.getByText(tagline, { exact: true })).toBeVisible({ visible: tagged });
				await expect(identity.locator("img")).toBeVisible();
				await expectNoHorizontalScroll(page, `configured identity at ${width} px`);
				// 14 px growing with the window to 16 px at 411 px (`header-title`).
				const size = await identity
					.getByText(title, { exact: true })
					.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
				expect(size, `the title's size at ${width} px`).toBeCloseTo(
					Math.min(Math.max(14, width * 0.039), 16),
					2,
				);
				const box = await boxOf(identity, "the identity");
				const { search, menu } = shellParts(page);
				const [searchBox, menuBox] = [
					await boxOf(search, "the search link"),
					await boxOf(menu, "the menu's button"),
				];
				expect(
					box.x + box.width,
					"the identity leaves room for the search link and the button",
				).toBeLessThanOrEqual(searchBox.x);
				expect(box.y, "a long title keeps to the bar").toBeLessThan(menuBox.y + menuBox.height);
				expect(box.y + box.height, "a long title keeps to the bar").toBeGreaterThan(menuBox.y);
			}

			await page.goto(unknownPath());
			await expect(page).toHaveTitle(`${NOT_FOUND_HEADING} — ${title}`);

			// Nothing set: the placeholder mark, the office name and "|" stand in.
			await writeSettings(admin, {
				title: "",
				tagline: "",
				logo: null,
				seo: { titleSeparator: "" },
			});
			await page.goto("/");
			const fallback = page.getByRole("banner").getByRole("link", { name: DEFAULT_SITE_TITLE });
			await expect(fallback).toHaveAttribute("href", "/");
			await expect(fallback.getByTestId("placeholder-mark")).toBeVisible();
			await expect(fallback.locator("img")).toHaveCount(0);
			await expect(page.getByRole("banner")).not.toContainText(tagline);
			for (const width of [320, 767, 768, 1100]) {
				await page.setViewportSize({ width, height: 900 });
				await page.goto("/");
				await expect(fallback).toBeVisible();
				await expectNoHorizontalScroll(page, `fallback identity at ${width} px`);
			}

			await expect(page).toHaveTitle(DEFAULT_SITE_TITLE);
			await page.goto(unknownPath());
			await expect(page).toHaveTitle(`${NOT_FOUND_HEADING} | ${DEFAULT_SITE_TITLE}`);
		} finally {
			// Restore what was there. The native API cannot delete a title, tagline
			// or separator, so an unset one is restored as empty, which renders the same.
			await writeSettings(admin, {
				title: before.title ?? "",
				tagline: before.tagline ?? "",
				logo:
					before.logo === undefined ? null : { mediaId: before.logo.mediaId, alt: before.logo.alt },
				seo: { titleSeparator: before.seo?.titleSeparator ?? "" },
			});
			const report = await cleanupOwnedFixtures(admin, { permanent: true });
			expect(report.complete, "the synthetic logo must be removed").toBe(true);
		}
	});
});
