// The Feedback page, /contact/feedback (Feature 018 #513; spec #512 "The page as built from variant
// A", "Mechanism" and "Testing Decisions"; Product Owner, #513 comment 7557846433; ADR 0010).
//
// A citizen opens /contact/feedback from /contact, picks one of the four Feedback types, writes
// the details, may give a name, telephone and email, and sends. The page answers on its own
// address, with or without JavaScript: the sent state with a Reference number, or the refused
// state with a summary first in the card, each refused field marked and every value kept (Product
// Owner, #513 comment 7568283528). The failed state needs a sender that fails, which the
// development runtime does not have (its JSON transport builds the email and sends nothing):
// tests/node/feedback.test.ts drives it, and here a post without the site's own Origin reaches it.
//
// The page's look is Feature 021's (#711; Product Owner, comment 8255348948): the centred light
// hero with the handling promise as a white chip, then the form in one white card with
// "ติดต่อทางอื่น" from Office Contact in another beside it from 1,024 px.
//
// The suite drives the single development runtime over public HTTP through the public-page harness.
// It saves synthetic Office Contact values through the native settings API and restores what was
// there afterwards (cms.helpers.ts showOfficeContact). A Feedback it sends reaches the JSON
// transport only.

import type { Locator, Page } from "@playwright/test";

import { SYNTHETIC_REFERRER } from "../../playwright.config.ts";
import {
	devAdminActor,
	SYNTHETIC_FIXTURE_MARK,
	withOfficeContact,
	type CmsActor,
	type OfficeContactValues,
} from "./cms.helpers";
import {
	DESKTOP_VIEWPORT,
	HERO_WIDTHS,
	HOME_CRUMB,
	MOBILE_VIEWPORT,
	PHONE_VIEWPORT,
	boxOf,
	declaredBorderWidth,
	expect,
	expectBreadcrumb,
	expectNoAxeViolations,
	expectTextsWhole,
	expectVisibleFocusOnEveryStop,
	fillValidFeedback,
	fluid,
	gutterAt,
	heroFormAsSpecified,
	heroFormOf,
	itemPageMotion,
	itemPageMotionAsSpecified,
	itemsPerRow,
	keepsEdge,
	lightsOf,
	pillStyle,
	readWholeAtTwoWidths,
	shownBox,
	stopsMissed,
	test,
	textStyle,
	tokenColor,
	tokenShadow,
	waveAndNext,
	withLargeText,
} from "./public.helpers";

const PATH = "/contact/feedback";
const TITLE = "ร้องเรียน ชมเชย และเสนอแนะ";
const LEAD =
	"แจ้งเรื่องถึงสำนักงานสาธารณสุขอำเภอสองได้ที่นี่ ไม่ต้องระบุชื่อก็ได้ ส่งแล้วได้เลขอ้างอิงไว้ติดตามเรื่อง";
/** The hero's two drawings, at its top corners from 1,024 px. */
const DRAWINGS = ["complaint", "megaphone"] as const;
const HANDLING = "สำนักงานตรวจสอบเรื่องทุกวันทำการ และรับเรื่องเพื่อประสานแก้ไขภายใน 1 วันทำการ";
const CORRUPTION_NOTE =
	"เรื่องทุจริต หากไม่สะดวกแจ้งผ่านสำนักงาน แจ้งได้ที่ สำนักงานสาธารณสุขจังหวัดแพร่ หรือ ศูนย์ดำรงธรรม โทร 1567";
const REPLY_SENTENCE =
	"หากไม่ให้ช่องทางติดต่อ สำนักงานจะตอบกลับไม่ได้ แต่ยังติดตามเรื่องด้วยเลขอ้างอิงได้";
const PRIVACY_NOTICE =
	"ข้อมูลที่กรอกส่งถึงผู้รับผิดชอบงานร้องเรียนของสำนักงานทางอีเมลเท่านั้น เว็บไซต์ไม่เก็บข้อมูลนี้ไว้ นโยบายความเป็นส่วนตัว";
const REFUSED_TITLE = `แก้ไขข้อมูล – ${TITLE} `;
const REFUSED_SUMMARY = ["ส่งเรื่องไม่ได้", "ตรวจสอบช่องที่ทำเครื่องหมายด้านล่าง"];
const KEEP_SENTENCE = "จดหรือถ่ายภาพหน้าจอเก็บไว้ ใช้แจ้งเมื่อโทรสอบถามความคืบหน้า";
const REFUSALS = {
	type: "เลือกประเภทเรื่อง",
	empty: "กรอกรายละเอียดของเรื่อง",
	long: "รายละเอียดยาวเกิน 3,000 ตัวอักษร",
	email: "อีเมลไม่ถูกต้อง เช่น name@example.com",
};

/** The four types in order: the tile's name and its icon. */
const TYPES = [
	["ร้องเรียนการให้บริการ", "message-square-warning"],
	["ร้องเรียนการทุจริต", "shield-alert"],
	["ชมเชย", "thumbs-up"],
	["เสนอแนะ", "lightbulb"],
] as const;

/** "ติดต่อทางอื่น"'s rows in order (#512; Product Owner, #513 comment 7557846433, item 4). */
const OTHER_ROWS = ["โทรศัพท์", "เวลาทำการ", "ยื่นเรื่องที่สำนักงาน", "อีเมล"] as const;

/** The widths the two cards are read at. */
const WIDTHS = [320, 375, 639, 640, 768, 1023, 1024, 1440] as const;

/** The honeypot field's name, which only a robot fills (#514). */
const HONEYPOT = "website";

const REFERENCE_NUMBER = /^SH-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;

let admin: CmsActor;

/** A full synthetic Office Contact, unique to this run. */
function syntheticOfficeContact(): OfficeContactValues {
	const marker = crypto.randomUUID().slice(0, 8);
	return {
		address: `${SYNTHETIC_FIXTURE_MARK} 45 หมู่ 2 ${marker}\nอำเภอสอง จังหวัดแพร่ 54120`,
		telephone: "054 591 234",
		email: `office-${marker}@example.invalid`,
		opening_hours: `จันทร์–ศุกร์ 08:30–16:30 น. ${marker}\nเว้นวันหยุดราชการ`,
		coordinates: "18.4686, 100.1834",
	};
}

/** The parts of the Feedback page. */
function feedbackParts(page: Page) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	const card = page.getByTestId("feedback-card");
	const chipWords = hero.getByText(HANDLING, { exact: true });
	const textbox = (name: RegExp) => card.getByRole("textbox", { name });
	return {
		main,
		hero,
		breadcrumb: hero.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		title: hero.getByRole("heading", { level: 1 }),
		lead: hero.getByText(LEAD, { exact: true }),
		chipWords,
		chip: chipWords.locator("xpath=.."),
		card,
		parts: card.locator(":scope > *"),
		picker: card.getByRole("group", { name: "ประเภทเรื่อง" }),
		radios: card.getByRole("radio"),
		tiles: card.locator("label:has(> input[type=radio])"),
		note: card.getByText(/^เรื่องทุจริต/),
		details: textbox(/^รายละเอียด/),
		name: textbox(/^ชื่อ–นามสกุล/),
		telephone: textbox(/^เบอร์โทรศัพท์/),
		email: textbox(/^อีเมล/),
		submit: card.getByRole("button", { name: "ส่งเรื่อง", exact: true }),
		other: main.getByRole("region", { name: "ติดต่อทางอื่น" }),
		sent: page.getByTestId("feedback-sent"),
	};
}

/** Where a part's box ends in the window. */
const bottomOf = (box: { y: number; height: number }) => box.y + box.height;

/** A part's width and height, rounded. */
const sizeOf = (part: Locator) =>
	part.evaluate((element) => {
		const { width, height } = element.getBoundingClientRect();
		return [Math.round(width), Math.round(height)];
	});

/** The lines of each of `lists`: its upper edge, as width and colour. */
const linesUnder = (lists: Locator) =>
	lists.evaluateAll((all) =>
		all.map((one) => {
			const { borderTopWidth, borderTopColor } = getComputedStyle(one);
			return `${borderTopWidth} ${borderTopColor}`;
		}),
	);

/** Fill the form with a valid Feedback of the second type and send it. */
async function sendValid(page: Page, details?: string) {
	await fillValidFeedback(page, details);
	await feedbackParts(page).submit.click();
	await page.waitForLoadState("load");
}

/**
 * Send a valid Feedback the page answers with the failed state: the development runtime's sender
 * never fails, but a post whose `Origin` is not the site's own does (#514), and under the referrer
 * policy `no-referrer` Chromium posts a form with `Origin: null`. It stops such a post with
 * `net::ERR_BLOCKED_BY_CLIENT` while the suites' own `Referer` is on it, so that header leaves for
 * the post alone (both seen in Playwright 1.63.0's Chromium).
 */
async function sendFailing(page: Page, details?: string) {
	await page.goto(PATH);
	await page.evaluate(() => {
		const policy = document.createElement("meta");
		policy.name = "referrer";
		policy.content = "no-referrer";
		document.head.append(policy);
	});
	await page.context().setExtraHTTPHeaders({});
	await sendValid(page, details);
	await page.context().setExtraHTTPHeaders({ referer: SYNTHETIC_REFERRER });
	await expect(page.getByRole("alert")).toBeVisible();
}

/** Send a Feedback the page refuses for its kind, its details and its email. */
async function openRefused(page: Page, details = "   ") {
	await page.goto(PATH);
	const parts = feedbackParts(page);
	await parts.details.fill(details);
	await parts.name.fill("ชื่อสังเคราะห์ที่ยาวมากเป็นพิเศษสำหรับการทดสอบการตัดบรรทัด");
	await parts.email.fill("songhealth-district-public-health-office");
	await parts.submit.click();
	await page.waitForLoadState("load");
	await expect(parts.email).toHaveAttribute("aria-invalid", "true");
}

/** The page's four states, each with how it is opened; the sent one with the widest number. */
const STATES: ReadonlyArray<readonly [state: string, open: (page: Page) => Promise<unknown>]> = [
	["the form", (page) => page.goto(PATH)],
	["refused", (page) => openRefused(page, "ก".repeat(3000))],
	["failed", sendFailing],
	[
		"sent",
		async (page) => {
			await page.goto(PATH);
			await sendValid(page, "ก".repeat(3000));
			await feedbackParts(page)
				.sent.locator("[data-reference-number]")
				.evaluate((number) => {
					// The letters alone change, so the number's own places to break stay.
					const texts = document.createTreeWalker(number, NodeFilter.SHOW_TEXT);
					for (let text = texts.nextNode(); text; text = texts.nextNode()) {
						text.textContent = text.textContent!.replace(/[A-Z2-9]{4}/g, "WWWW");
					}
				});
		},
	],
];

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
});

test("the page opens on the centred light hero: its breadcrumb, H1, lead and the handling promise one under another in the middle, with no label and no icon over the H1, two speech bubbles and a megaphone at its top corners from 1,024 px that reach no word, and none below; its H1 is 52 px at most, its lead 46 rem wide at most, and its wave ends in the page's tint under it", async ({
	page,
}) => {
	const response = await page.goto(PATH);
	expect(response?.status(), `GET ${PATH}`).toBe(200);
	await expect(page).toHaveTitle(new RegExp(`^${TITLE} `));
	await expectBreadcrumb(page, [HOME_CRUMB, ["ติดต่อเรา", "/contact"]], TITLE);
	const { main, hero, breadcrumb, title, lead, chip } = feedbackParts(page);
	const tint = await tokenColor(page, "bg-page");
	const seen: Record<string, unknown> = {
		title: await title.allTextContents(),
		label: await main.getByText("ติดต่อ", { exact: true }).count(),
		tile: await main.locator("svg.lucide-message-square").count(),
		wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
		lead: await lead.evaluateAll((all) => all.map((one) => getComputedStyle(one).maxWidth)),
	};
	const expected: typeof seen = {
		title: [TITLE],
		label: 0,
		tile: 0,
		wave: { wave: tint, whole: true, next: tint },
		lead: ["736px"],
	};
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		seen[width] = {
			form: await heroFormOf(page, {
				hero,
				words: [breadcrumb, title, lead],
				title,
				card: hero.locator("section"),
			}),
			size: (await title.count()) === 1 && Math.round((await textStyle(title)).size * 10),
			chip: (await shownBox(chip)) !== undefined,
		};
		expected[width] = {
			form: heroFormAsSpecified(width, { words: 3, card: false, drawings: DRAWINGS }),
			size: Math.round(fluid(width, 30, 0.044, 52) * 10),
			chip: true,
		};
	}
	expect(seen).toEqual(expected);
});

test("the handling promise is a white chip 16 px under the lead, in the middle: a 1 px border-default edge, radius 22, 18 px at its sides, its words at 15 px and 500 in brand-dark from the left after the 16 px clock in brand-primary, hidden from assistive technology; the words wrap inside it at 375 and 320 px, 1 วันทำการ joined by a no-break space; it is no link", async ({
	page,
}) => {
	await page.goto(PATH);
	const { lead, chip, chipWords } = feedbackParts(page);
	const [white, edge, dark, primary] = await Promise.all(
		["surface-base", "border-default", "brand-dark", "brand-primary"].map((name) =>
			tokenColor(page, name),
		),
	);
	const clock = chip.locator("svg.lucide-clock");
	const seen: Record<string, unknown> = {
		look: await chip.evaluateAll((all) =>
			all.map((one) => {
				const style = getComputedStyle(one);
				return [
					style.backgroundColor,
					`${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`,
					style.borderTopLeftRadius,
					[style.paddingTop, style.paddingLeft],
					[style.fontSize, style.fontWeight, style.color, style.textAlign],
				];
			}),
		),
		clock: await clock.evaluateAll((all) =>
			all.map((one) => [
				one.getBoundingClientRect().width,
				getComputedStyle(one).color,
				one.closest('[aria-hidden="true"]') !== null,
			]),
		),
		links: await chip.locator("a").count(),
		// "1 วันทำการ" stays on one line: a no-break space joins its two words (#513 comment
		// 7568283528, item 2).
		oneDay: (await chipWords.allTextContents()).map((words) => words.endsWith("1\u00a0วันทำการ")),
	};
	const expected: typeof seen = {
		look: [[white, `1px solid ${edge}`, "22px", ["8px", "18px"], ["15px", "500", dark, "left"]]],
		clock: [[16, primary, true]],
		links: 0,
		oneDay: [true],
	};
	for (const width of [1440, 375, 320]) {
		await page.setViewportSize({ width, height: 900 });
		const [over, box, words] = [
			await shownBox(lead),
			await shownBox(chip),
			await shownBox(chipWords),
		];
		seen[width] = over &&
			box &&
			words && {
				underLead: Math.round(box.y - bottomOf(over)),
				centred: Math.abs(box.x + box.width / 2 - width / 2) <= 1,
				wordsInside:
					words.x >= box.x &&
					words.x + words.width <= box.x + box.width + 0.5 &&
					bottomOf(words) <= bottomOf(box) + 0.5,
			};
		expected[width] = { underLead: 16, centred: true, wordsInside: true };
	}
	expect(seen, "the handling promise").toEqual(expected);
});

test("the form lies in one white card and ติดต่อทางอื่น in another, 21 rem wide, 32 px beside it from 1,024 px with their tops level, and 24 px under it below; both have radius 24 and the soft shadow, 20 to 36 px inside; the section is on the page's tint, 28 to 56 px under the hero and over the footer", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await withOfficeContact(admin, syntheticOfficeContact(), {}, async () => {
		await page.goto(PATH);
		const { hero, card, other } = feedbackParts(page);
		const white = await tokenColor(page, "surface-base");
		const shadow = await tokenShadow(page, "soft");
		const look = (part: Locator) =>
			part.evaluateAll((all) =>
				all.map((one) => {
					const style = getComputedStyle(one);
					return [style.backgroundColor, style.borderTopLeftRadius, style.boxShadow];
				}),
			);
		seen.look = [await look(card), await look(other)];
		expected.look = [[[white, "24px", shadow]], [[white, "24px", shadow]]];
		for (const width of WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			const footer = await boxOf(page.getByRole("contentinfo"), "the footer");
			const [top, form, second] = [
				await shownBox(hero),
				await shownBox(card),
				await shownBox(other),
			];
			const inside = await Promise.all(
				[card, other].map((part) =>
					part.evaluate((one) => {
						const style = getComputedStyle(one);
						return [style.paddingTop, style.paddingLeft].map((side) =>
							Math.round(Number.parseFloat(side)),
						);
					}),
				),
			);
			const beside = width >= 1024;
			const column = Math.min(1200, width - 2 * gutterAt(width));
			seen[width] = top &&
				form &&
				second && {
					underHero: Math.round(form.y - bottomOf(top)),
					overFooter: Math.round(footer.y - Math.max(bottomOf(form), bottomOf(second))),
					start: Math.round(form.x),
					widths: [Math.round(form.width), Math.round(second.width)],
					second: [
						Math.round(second.x - (beside ? form.x + form.width : form.x)),
						Math.round(second.y - (beside ? form.y : bottomOf(form))),
					],
					// Each card is as high as its own words.
					ownHeight: second.height < form.height - 100,
					inside,
				};
			const room = Math.round(fluid(width, 28, 0.04, 56));
			const pad = Math.round(fluid(width, 20, 0.03, 36));
			expected[width] = {
				underHero: room,
				overFooter: room,
				start: Math.round((width - column) / 2),
				widths: beside ? [column - 336 - 32, 336] : [column, column],
				second: beside ? [32, 0] : [0, 24],
				ownHeight: true,
				inside: [
					[pad, pad],
					[pad, pad],
				],
			};
		}
	});
	expect(seen, "the two cards").toEqual(expected);
});

test("the card holds, 24 px apart, the kinds, the corruption note, the details, ข้อมูลติดต่อกลับ, an H2 at 17 px, with its three fields 24 px under a 1 px rule, and the privacy notice and the button 24 px under another; the corruption note is on the page's tint, radius 18, at 15 px in text-primary with the 20 px shield-alert and its channels semibold, 1567 on the line of its โทร", async ({
	page,
}) => {
	await page.goto(PATH);
	const parts = feedbackParts(page);
	const [tint, text, rule, dark, primary] = await Promise.all(
		["bg-page", "text-primary", "border-default", "brand-dark", "brand-primary"].map((name) =>
			tokenColor(page, name),
		),
	);
	await expect(parts.note).toHaveText(CORRUPTION_NOTE);
	const contact = parts.card.getByRole("heading", { level: 2, name: "ข้อมูลติดต่อกลับ" });
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	const gaps: Record<number, number[]> = {};
	for (const width of [375, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const boxes = await parts.parts.evaluateAll((elements) =>
			elements.map((element) => element.getBoundingClientRect().toJSON() as DOMRect),
		);
		gaps[width] = boxes.slice(1).map((box, index) => Math.round(box.y - bottomOf(boxes[index])));
	}
	seen.gaps = gaps;
	expected.gaps = { 375: [24, 24, 24, 24], 1440: [24, 24, 24, 24] };
	seen.order = await parts.parts.evaluateAll((elements) =>
		elements.map((element) => {
			if (element.matches("fieldset")) return "picker";
			if (element.querySelector("textarea")) return "details";
			if (element.querySelector("h2")) return "contact";
			if (element.querySelector("button[type=submit]")) return "send";
			return element.textContent?.trim().startsWith("เรื่องทุจริต") ? "note" : "other";
		}),
	);
	expected.order = ["picker", "note", "details", "contact", "send"];
	seen.dividers = await parts.parts.evaluateAll((elements) =>
		elements.slice(3).map((element) => {
			const style = getComputedStyle(element);
			return [style.borderTopWidth, style.borderTopColor, style.paddingTop];
		}),
	);
	expected.dividers = [
		["1px", rule, "24px"],
		["1px", rule, "24px"],
	];
	seen.contactHeading = await textStyle(contact);
	expected.contactHeading = { size: 17, weight: "500", colour: dark, underline: false };
	const note = parts.note.locator("xpath=ancestor::div[1]");
	seen.note = {
		look: await note.evaluate((element) => {
			const style = getComputedStyle(element);
			return [style.backgroundColor, style.borderTopLeftRadius, style.fontSize, style.color];
		}),
		icon: await sizeOf(note.locator("svg.lucide-shield-alert")),
		iconColour: await note
			.locator("svg.lucide-shield-alert")
			.evaluate((icon) => getComputedStyle(icon).color),
		channels: await parts.note
			.locator("b, strong")
			.evaluateAll((elements) =>
				elements.map((element) => [
					element.textContent,
					getComputedStyle(element).fontWeight,
					getComputedStyle(element).color,
				]),
			),
	};
	expected.note = {
		look: [tint, "18px", "15px", text],
		icon: [20, 20],
		iconColour: primary,
		channels: [
			["สำนักงานสาธารณสุขจังหวัดแพร่", "600", text],
			["ศูนย์ดำรงธรรม โทร 1567", "600", text],
		],
	};
	// The number stays on the line of its "โทร".
	const apart: number[] = [];
	for (const width of [320, 375, 640, 768, 1024, 1280, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const together = await parts.note.getByRole("link").evaluate((link) => {
			const range = document.createRange();
			const words = link.previousSibling!;
			range.setStart(words, words.textContent!.indexOf("โทร"));
			range.setEnd(words, words.textContent!.indexOf("โทร") + 1);
			const { top, bottom } = range.getBoundingClientRect();
			const box = link.getBoundingClientRect();
			return box.top < bottom && box.bottom > top && box.bottom - bottom < 20;
		});
		if (!together) apart.push(width);
	}
	seen.apart = apart;
	expected.apart = [];
	expect(seen, "the card's parts").toEqual(expected);
});

test("a link in a sentence of the form, 1567 and นโยบายความเป็นส่วนตัว, is semibold, underlined and in brand-dark, 44 px to touch without moving a line, and its underline thickens under the pointer", async ({
	page,
}) => {
	await page.goto(PATH);
	const { card, note } = feedbackParts(page);
	const dark = await tokenColor(page, "brand-dark");
	const privacy = card.getByText(/^ข้อมูลที่กรอกส่งถึง/);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [name, holder, href] of [
		["1567", note, "tel:1567"],
		["นโยบายความเป็นส่วนตัว", privacy, "/pages/privacy"],
	] as const) {
		const link = holder.getByRole("link");
		const thickness = () => link.evaluate((one) => getComputedStyle(one).textDecorationThickness);
		await page.mouse.move(0, 0);
		const rest = await thickness();
		await link.hover();
		const { size: _size, ...look } = await textStyle(link);
		seen[name] = {
			named: (await link.textContent())?.trim(),
			href: await link.getAttribute("href"),
			look,
			thickness: [rest, await thickness()],
			tall: (await boxOf(link, name)).height >= 44,
			// The sentence is as high as its lines, the link's room to touch left out of it.
			lines: await holder.evaluate((one) => {
				const lines =
					one.getBoundingClientRect().height / parseFloat(getComputedStyle(one).lineHeight);
				return Math.abs(lines - Math.round(lines)) < 0.05;
			}),
		};
		expected[name] = {
			named: name,
			href,
			look: { weight: "600", colour: dark, underline: true },
			thickness: ["auto", "2px"],
			tall: true,
			lines: true,
		};
	}
	expect(seen).toEqual(expected);
});

test("the kinds are a fieldset named ประเภทเรื่อง at 16 px and 500, its mark in status-error, of four required radios whose cards are their labels, in one column below 640 px and two from 640 px, 10 px apart; a card is 64 px high at least, radius 18, a 1.5 px border-input edge, with its 44 px surface-soft square, radius 14, holding the 20 px icon in brand-dark, and its name at 500; the radio is a real input no one sees, and none is chosen as the page opens", async ({
	page,
}) => {
	await page.goto(PATH);
	const parts = feedbackParts(page);
	await expect(parts.radios).toHaveCount(4);
	const [white, soft, dark, edge, error] = await Promise.all(
		["surface-base", "surface-soft", "brand-dark", "border-input", "status-error"].map((name) =>
			tokenColor(page, name),
		),
	);
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	seen.names = await Promise.all(
		TYPES.map(([name]) =>
			parts.picker.getByRole("radio", { name, exact: true }).evaluate((radio) => ({
				required: (radio as HTMLInputElement).required,
				// Drawn as nothing, at full opacity, over its whole tile.
				drawn: (({ appearance, backgroundColor, borderTopWidth, opacity }) => [
					appearance,
					backgroundColor,
					borderTopWidth,
					opacity,
				])(getComputedStyle(radio)),
				overTile: (() => {
					const own = radio.getBoundingClientRect();
					const tile = radio.closest("label")!.getBoundingClientRect();
					const inside = (side: "left" | "right" | "top" | "bottom") =>
						Math.abs(own[side] - tile[side]) <= 2;
					return inside("left") && inside("right") && inside("top") && inside("bottom");
				})(),
				inTile: radio.closest("label")?.textContent?.trim(),
			})),
		),
	);
	expected.names = TYPES.map(([name]) => ({
		required: true,
		drawn: ["none", "rgba(0, 0, 0, 0)", "0px", "1"],
		overTile: true,
		inTile: name,
	}));
	seen.mark = await parts.picker
		.locator("legend [aria-hidden=true]")
		.evaluate((mark) => [mark.textContent, getComputedStyle(mark).color]);
	expected.mark = ["*", error];
	const { size, weight } = await textStyle(parts.picker.locator("legend"));
	seen.legend = [size, weight];
	expected.legend = [16, "500"];
	seen.chosen = await parts.radios.evaluateAll(
		(radios) => radios.filter((radio) => (radio as HTMLInputElement).checked).length,
	);
	expected.chosen = 0;
	const tiles: unknown[] = [];
	for (const [index, [name, icon]] of TYPES.entries()) {
		const tile = parts.tiles.nth(index);
		const square = tile.locator("span[aria-hidden=true]").first();
		tiles.push({
			look: await tile.evaluate((element) => {
				const style = getComputedStyle(element);
				return {
					fill: style.backgroundColor,
					edge: style.borderTopColor,
					corners: style.borderTopLeftRadius,
					tall: element.getBoundingClientRect().height >= 64,
				};
			}),
			edgeWidth: await declaredBorderWidth(tile),
			square: {
				size: await sizeOf(square),
				look: await square.evaluate((element) => {
					const style = getComputedStyle(element);
					return [style.backgroundColor, style.color, style.borderTopLeftRadius];
				}),
				icon: await sizeOf(square.locator(`svg.lucide-${icon}`)),
			},
			name: (await textStyle(tile.getByText(name, { exact: true }))).weight,
			chosenMark: await tile.locator("svg.lucide-circle-check-big").isVisible(),
		});
	}
	seen.tiles = tiles;
	expected.tiles = TYPES.map(() => ({
		look: { fill: white, edge, corners: "18px", tall: true },
		edgeWidth: "1.5px",
		square: { size: [44, 44], look: [soft, dark, "14px"], icon: [20, 20] },
		name: "500",
		chosenMark: false,
	}));
	const layout: Record<number, unknown> = {};
	for (const width of [320, 639, 640, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const boxes = await parts.tiles.evaluateAll((elements) =>
			elements.map((element) => element.getBoundingClientRect().toJSON() as DOMRect),
		);
		layout[width] = {
			perRow: await itemsPerRow(parts.tiles),
			down: Math.round(boxes[width >= 640 ? 2 : 1].y - bottomOf(boxes[0])),
			across: width >= 640 ? Math.round(boxes[1].x - boxes[0].x - boxes[0].width) : null,
		};
	}
	seen.layout = layout;
	expected.layout = {
		320: { perRow: [1, 1, 1, 1], down: 10, across: null },
		639: { perRow: [1, 1, 1, 1], down: 10, across: null },
		640: { perRow: [2, 2], down: 10, across: 10 },
		1440: { perRow: [2, 2], down: 10, across: 10 },
	};
	expect(seen, "the kinds").toEqual(expected);
});

test("a kind is chosen by the pointer or by the keyboard, whose arrows move among the four and whose Tab leaves them: the chosen card has a brand-dark edge, doubled inside, on surface-soft, a white square and the 20 px circle-check-big at its end, whose room is kept so no name moves; the keyboard's focus rings the card; under the pointer an unchosen card's edge turns brand-primary and the chosen one's stays", async ({
	page,
}) => {
	await page.goto(PATH);
	const parts = feedbackParts(page);
	const [white, soft, primary, dark, edge] = await Promise.all(
		["surface-base", "surface-soft", "brand-primary", "brand-dark", "border-input"].map((name) =>
			tokenColor(page, name),
		),
	);
	const looks = () =>
		parts.tiles.evaluateAll((elements) =>
			elements.map((tile) => {
				const square = tile.querySelector("span[aria-hidden=true]")!;
				const mark = tile.querySelector("svg.lucide-circle-check-big");
				const style = getComputedStyle(tile);
				return {
					edge: style.borderTopColor,
					doubled: style.boxShadow.includes(`${style.borderTopColor} 0px 0px 0px 1px inset`),
					fill: style.backgroundColor,
					square: [getComputedStyle(square).backgroundColor, getComputedStyle(square).color],
					mark: mark?.checkVisibility({ visibilityProperty: true })
						? (() => {
								// At the tile's end: its right edge on the content box's, within half a pixel
								// of a fractional edge.
								const { width, height, right } = mark.getBoundingClientRect();
								const end =
									tile.getBoundingClientRect().right -
									Number.parseFloat(style.borderRightWidth) -
									Number.parseFloat(style.paddingRight) -
									right;
								return [width, height, Math.abs(end) <= 0.5];
							})()
						: null,
					// Chromium computes an outline's width as `medium` while its style is none.
					ring:
						style.outlineStyle === "none"
							? "none"
							: [style.outlineStyle, style.outlineWidth, style.outlineColor, style.outlineOffset],
				};
			}),
		);
	const resting = {
		edge,
		doubled: false,
		fill: white,
		square: [soft, dark],
		mark: null,
		ring: "none",
	};
	const chosen = (ring: boolean) => ({
		edge: dark,
		doubled: true,
		fill: soft,
		square: [white, dark],
		mark: [20, 20, true],
		ring: ring ? ["solid", "3px", primary, "3px"] : "none",
	});
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};

	// The longest name wraps beside the check's room at 320 px, and a choice wraps it no further.
	const nameAt = () =>
		parts.tiles
			.first()
			.getByText(TYPES[0][0], { exact: true })
			.evaluate((name) => {
				const { x, width, height } = name.getBoundingClientRect();
				return [x, width, height];
			});
	await page.setViewportSize(MOBILE_VIEWPORT);
	const before = await nameAt();
	await parts.tiles.first().click();
	seen.nameAt = await nameAt();
	expected.nameAt = before;
	await page.setViewportSize(DESKTOP_VIEWPORT);
	await parts.tiles.nth(2).click();
	await page.mouse.move(0, 0);
	seen.pointer = {
		checked: await parts.radios.evaluateAll((radios) =>
			radios.map((radio) => (radio as HTMLInputElement).checked),
		),
		looks: await looks(),
	};
	expected.pointer = {
		checked: [false, false, true, false],
		looks: [resting, resting, chosen(false), resting],
	};
	const edgeUnderPointer = async (index: number) => {
		await parts.tiles.nth(index).hover();
		return (await looks())[index].edge;
	};
	seen.hover = [await edgeUnderPointer(0), await edgeUnderPointer(2)];
	expected.hover = [primary, dark];

	await page.goto(PATH);
	await parts.radios.first().focus();
	await page.keyboard.press("Space");
	await page.keyboard.press("ArrowDown");
	seen.keyboard = {
		checked: await parts.radios.evaluateAll((radios) =>
			radios.map((radio) => (radio as HTMLInputElement).checked),
		),
		looks: await looks(),
	};
	expected.keyboard = {
		checked: [false, true, false, false],
		looks: [resting, chosen(true), resting, resting],
	};
	await page.keyboard.press("Tab");
	seen.after = await page.evaluate(() => document.activeElement?.getAttribute("href"));
	expected.after = "tel:1567";
	expect(seen, "the kinds chosen").toEqual(expected);
});

test("the fields: the details 7 rows with the static ไม่เกิน 3,000 ตัวอักษร under them at their start, the name, telephone and email optional, marked (ไม่บังคับ) in text-secondary-on-soft, with their autocomplete and input types, one under another below 768 px and from it the name and the telephone in two equal columns over the email across both, 16 px apart; each field 52 px high, radius 14, a 1.5 px border-input edge, its label at 16 px and 500; the replying sentence and the privacy notice at 15 px in text-primary, then ส่งเรื่อง, a 48 px brand-dark pill with the 20 px send, 12 rem wide at least and brand-primary under the pointer", async ({
	page,
}) => {
	await page.goto(PATH);
	const parts = feedbackParts(page);
	const [white, primary, dark, ink, secondary, input] = await Promise.all(
		[
			"surface-base",
			"brand-primary",
			"brand-dark",
			"text-primary",
			"text-secondary-on-soft",
			"border-input",
		].map((name) => tokenColor(page, name)),
	);
	const iconOf = (sentence: Locator, icon: string) =>
		sentence
			.locator("xpath=..")
			.locator(`svg.lucide-${icon}`)
			.evaluateAll((icons) =>
				icons.map((one) => [one.getBoundingClientRect().width, getComputedStyle(one).color]),
			);
	const hint = parts.card.getByText("ไม่เกิน 3,000 ตัวอักษร", { exact: true });
	const reply = parts.card.getByText(REPLY_SENTENCE, { exact: true });
	const privacy = parts.card.getByText(/^ข้อมูลที่กรอกส่งถึง/);
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	seen.attributes = await Promise.all(
		[parts.details, parts.name, parts.telephone, parts.email].map((field) =>
			field.evaluate((element) => [
				element.tagName.toLowerCase(),
				element.getAttribute("type"),
				element.getAttribute("autocomplete"),
				(element as HTMLInputElement).required,
				element.getAttribute("maxlength"),
				element.getAttribute("rows"),
				element.getAttribute("spellcheck"),
			]),
		),
	);
	expected.attributes = [
		["textarea", null, null, true, "3000", "7", null],
		["input", "text", "name", false, null, null, null],
		["input", "tel", "tel", false, null, null, null],
		// An address is no word to check (Web Interface Guidelines, #513's gate).
		["input", "email", "email", false, null, null, "false"],
	];
	seen.optional = await parts.card
		.getByText("(ไม่บังคับ)", { exact: true })
		.evaluateAll((marks) => marks.map((mark) => getComputedStyle(mark).color));
	expected.optional = [secondary, secondary, secondary];
	seen.fields = await Promise.all(
		[parts.details, parts.name, parts.telephone, parts.email].map(async (field) => ({
			look: await field.evaluate((element) => {
				const style = getComputedStyle(element);
				return [style.borderTopLeftRadius, style.borderTopColor];
			}),
			edgeWidth: await declaredBorderWidth(field),
			tall: (await boxOf(field, "a field")).height,
		})),
	);
	expected.fields = [
		{ look: ["14px", input], edgeWidth: "1.5px", tall: expect.any(Number) },
		...[1, 2, 3].map(() => ({ look: ["14px", input], edgeWidth: "1.5px", tall: 52 })),
	];
	seen.labels = await parts.card
		.locator("label[for]")
		.evaluateAll((labels) =>
			labels.map((label) => [getComputedStyle(label).fontSize, getComputedStyle(label).fontWeight]),
		);
	expected.labels = [1, 2, 3, 4].map(() => ["16px", "500"]);
	const [details, hintBox] = await Promise.all([
		boxOf(parts.details, "the details"),
		boxOf(hint, "the hint"),
	]);
	seen.hint = {
		size: (await textStyle(hint)).size,
		colour: (await textStyle(hint)).colour,
		atStart: Math.round(hintBox.x - details.x),
		under: hintBox.y > bottomOf(details),
	};
	expected.hint = { size: 14, colour: secondary, atStart: 0, under: true };
	await expect(privacy).toHaveText(PRIVACY_NOTICE);
	for (const [name, sentence, icon] of [
		["reply", reply, "info"],
		["privacy", privacy, "lock"],
	] as const) {
		const { size, colour } = await textStyle(sentence);
		seen[name] = { size, colour, icon: await iconOf(sentence, icon) };
		expected[name] = { size: 15, colour: ink, icon: [[16, primary]] };
	}
	seen.button = {
		...(await pillStyle(parts.submit)),
		send: await sizeOf(parts.submit.locator("svg.lucide-send")),
		height: Math.round((await boxOf(parts.submit, "ส่งเรื่อง")).height),
	};
	expected.button = {
		fill: dark,
		colour: white,
		type: ["16px", "27.2px", "600"],
		edge: "1px",
		send: [20, 20],
		height: 48,
	};
	await parts.submit.hover();
	seen.buttonHover = (await pillStyle(parts.submit)).fill;
	expected.buttonHover = primary;
	const layout: Record<number, unknown> = {};
	for (const width of [320, 767, 768, 1024, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		// The honeypot (#514) is an input no one sees, outside the grid.
		const inputs = parts.card.locator(`input:not([type=radio]):not([name=${HONEYPOT}])`);
		const [first, second, email] = await inputs.evaluateAll((elements) =>
			elements.map((element) => element.getBoundingClientRect().toJSON() as DOMRect),
		);
		layout[width] = {
			perRow: await itemsPerRow(inputs),
			across: width >= 768 ? Math.round(second.x - first.x - first.width) : null,
			equal: width >= 768 ? Math.abs(second.width - first.width) < 1 : null,
			emailEnds: [email.x - first.x, email.right - (width >= 768 ? second : first).right].map(
				Math.round,
			),
			button: Math.round((await boxOf(parts.submit, "ส่งเรื่อง")).width),
		};
	}
	seen.layout = layout;
	const alone = { perRow: [1, 1, 1], across: null, equal: null, emailEnds: [0, 0], button: 192 };
	const pair = { perRow: [2, 1], across: 16, equal: true, emailEnds: [0, 0], button: 192 };
	expected.layout = { 320: alone, 767: alone, 768: pair, 1024: pair, 1440: pair };
	expect(seen, "the fields and the button").toEqual(expected);
});

test("ติดต่อทางอื่น lists Office Contact in one column, in the order โทรศัพท์, เวลาทำการ, ยื่นเรื่องที่สำนักงาน with เปิดแผนที่, อีเมล, each only while it is set, under an H2 at 17 px over a 1 px rule, with no icon tile; the telephone and the email have their 20 px icon before underlined semibold words in brand-dark, 44 px high, whose underline thickens under the pointer, and are plain text while they are more than one number", async ({
	page,
}) => {
	const values = syntheticOfficeContact();
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	await withOfficeContact(admin, values, {}, async () => {
		await page.goto(PATH);
		const { other } = feedbackParts(page);
		const [dark, ink, soft, primary, rule] = await Promise.all(
			[
				"brand-dark",
				"text-primary",
				"text-secondary-on-soft",
				"brand-primary",
				"border-default",
			].map((name) => tokenColor(page, name)),
		);
		seen.terms = await other.getByRole("term").allInnerTexts();
		expected.terms = [...OTHER_ROWS];
		// The hours and the address keep the line breaks the office typed.
		const [hours, address] = [
			await other.getByRole("definition").nth(1).innerText(),
			await other.getByRole("definition").nth(2).innerText(),
		];
		seen.lines = [hours.trim(), address.trim().slice(0, String(values.address).length)];
		expected.lines = [values.opening_hours, values.address];
		const heading = other.getByRole("heading", { level: 2, name: "ติดต่อทางอื่น" });
		seen.heading = [await textStyle(heading), await linesUnder(other.locator("dl"))];
		expected.heading = [
			{ size: 17, weight: "500", colour: dark, underline: false },
			[`1px ${rule}`],
		];
		const [term, value] = [
			await textStyle(other.getByRole("term").nth(1)),
			await textStyle(other.getByRole("definition").nth(1)),
		];
		seen.words = [term.size, term.colour, value.size, value.colour];
		expected.words = [14, soft, 16, ink];
		const telephone = other.getByRole("link", { name: "054 591 234", exact: true });
		const email = other.getByRole("link", { name: String(values.email), exact: true });
		const map = other.getByRole("link", { name: /^เปิดแผนที่/ });
		seen.addresses = [
			await telephone.getAttribute("href"),
			await email.getAttribute("href"),
			await map.getAttribute("target"),
		];
		expected.addresses = ["tel:054591234", `mailto:${values.email}`, "_blank"];
		seen.icons = await other
			.locator("svg")
			.evaluateAll((icons) =>
				icons.map((icon) => [
					[...icon.classList].find((name) => /^lucide-(?!icon$)/.test(name)),
					icon.getBoundingClientRect().width,
					icon.closest('[aria-hidden="true"]') !== null,
					icon.closest("a") !== null,
				]),
			);
		expected.icons = [
			["lucide-phone", 20, true, true],
			["lucide-map-pin", 20, true, true],
			["lucide-arrow-up-right", 16, true, true],
			["lucide-mail", 20, true, true],
		];
		seen.iconColour = await telephone
			.locator("svg")
			.evaluateAll((all) => all.map((one) => getComputedStyle(one).color));
		expected.iconColour = [primary];
		for (const [name, link] of [
			["telephone", telephone],
			["map", map],
			["email", email],
		] as const) {
			const thickness = () => link.evaluate((one) => getComputedStyle(one).textDecorationThickness);
			await page.mouse.move(0, 0);
			const rest = await thickness();
			await link.hover();
			seen[name] = {
				look: await textStyle(link),
				tall: (await boxOf(link, name)).height >= 44,
				thickness: [rest, await thickness()],
			};
			expected[name] = {
				look: { size: 16, weight: "600", colour: dark, underline: true },
				tall: true,
				thickness: ["auto", "2px"],
			};
		}
		for (const width of [320, 640, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			seen[width] = await itemsPerRow(other.locator("dl > div"));
			expected[width] = [1, 1, 1, 1];
		}
	});
	await withOfficeContact(
		admin,
		{ telephone: "054 591 234 ต่อ 101", email: "one@example.invalid, two@example.invalid" },
		{},
		async () => {
			await page.goto(PATH);
			const { other } = feedbackParts(page);
			seen.plain = [
				await other.getByRole("definition").allInnerTexts(),
				await other.getByRole("link").count(),
			];
			expected.plain = [["054 591 234 ต่อ 101", "one@example.invalid, two@example.invalid"], 0];
		},
	);
	await withOfficeContact(admin, { email: values.email }, {}, async () => {
		await page.goto(PATH);
		seen.emailAlone = await feedbackParts(page).other.getByRole("term").allInnerTexts();
		expected.emailAlone = ["อีเมล"];
	});
	expect(seen, "ติดต่อทางอื่น").toEqual(expected);
});

test("with no Office Contact set there is no ติดต่อทางอื่น, and the form stands in the middle of the page, 46 rem wide at most", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await withOfficeContact(admin, {}, {}, async () => {
		const response = await page.goto(PATH);
		const { card, other } = feedbackParts(page);
		seen.status = response?.status();
		expected.status = 200;
		seen.other = await other.count();
		expected.other = 0;
		for (const width of [320, 1023, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const box = await boxOf(card, `the card at ${width} px`);
			const wide = Math.min(736, width - 2 * gutterAt(width));
			seen[width] = [Math.round(box.x), Math.round(box.width)];
			expected[width] = [Math.round((width - wide) / 2), wide];
		}
	});
	expect(seen).toEqual(expected);
});

test("a refused Feedback answers on the page with ส่งเรื่องไม่ได้ first in the card in the failed alert's look, the title แก้ไขข้อมูล – before the page's, each refused field marked aria-invalid with its edge and message in status-error, the message under it and linked by aria-describedby, and every value kept: no type, whitespace-only details and an email that is no address; then 3,001 characters", async ({
	page,
}) => {
	await page.goto(PATH);
	const parts = feedbackParts(page);
	const error = await tokenColor(page, "status-error");
	const refusalOf = (field: Locator) =>
		field.evaluate((element) => {
			const id = element.getAttribute("aria-describedby") ?? "";
			const message = id
				.split(" ")
				.map((part) => document.getElementById(part))
				.find((part) => part?.getAttribute("data-refusal") !== null);
			return {
				invalid: element.getAttribute("aria-invalid"),
				hinted: id.split(" ").includes("feedback-details-hint"),
				message: message?.textContent?.trim() ?? null,
				colour: message ? getComputedStyle(message).color : null,
				// A radio's message lies under the tiles, a field's under the field.
				under: message
					? message.getBoundingClientRect().top >=
						(element.getAttribute("type") === "radio"
							? element.closest("label")!.parentElement!
							: element
						).getBoundingClientRect().bottom -
							0.5
					: null,
			};
		});
	const refused = (message: string, hinted = false) => ({
		invalid: "true",
		hinted,
		message,
		colour: error,
		under: true,
	});
	const accepted = { invalid: null, hinted: false, message: null, colour: null, under: null };
	const [input, soft] = await Promise.all([
		tokenColor(page, "border-input"),
		tokenColor(page, "status-error-soft"),
	]);
	const edgeOf = (part: Locator) =>
		part.evaluate((element) => getComputedStyle(element).borderTopColor);
	// The refused state's signal (#513 comment 7568283528, item 1): the summary first in the card,
	// in the failed alert's look, the refused fields' edges in status-error, and the title.
	const signal = async () => {
		const summary = parts.card.getByRole("alert");
		return {
			title: (await page.title()).slice(0, REFUSED_TITLE.length),
			summary: await summary.evaluate((element) => {
				const style = getComputedStyle(element);
				return {
					first: element.parentElement?.firstElementChild === element,
					look: [style.borderTopColor, style.backgroundColor],
					icon: element.querySelector("svg.lucide-circle-alert") !== null,
				};
			}),
			edgeWidth: await declaredBorderWidth(summary),
			corners: await summary.evaluate((element) => getComputedStyle(element).borderTopLeftRadius),
			words: await summary.locator("p").allTextContents(),
			sizes: await summary
				.locator("p")
				.evaluateAll((words) => words.map((one) => getComputedStyle(one).fontSize)),
		};
	};

	await parts.details.fill("   ");
	await parts.name.fill("ชื่อสังเคราะห์");
	await parts.telephone.fill("000 000 0000");
	await parts.email.fill("no-address");
	await parts.submit.click();
	await page.waitForLoadState("load");
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	seen.first = {
		url: new URL(page.url()).pathname,
		radios: await Promise.all(TYPES.map((_, index) => refusalOf(parts.radios.nth(index)))),
		details: await refusalOf(parts.details),
		email: await refusalOf(parts.email),
		name: await refusalOf(parts.name),
		values: [
			await parts.details.inputValue(),
			await parts.name.inputValue(),
			await parts.telephone.inputValue(),
			await parts.email.inputValue(),
		],
		sent: await parts.sent.count(),
		signal: await signal(),
		edges: {
			tiles: await Promise.all(TYPES.map((_, index) => edgeOf(parts.tiles.nth(index)))),
			details: await edgeOf(parts.details),
			email: await edgeOf(parts.email),
			name: await edgeOf(parts.name),
		},
	};
	const refusedSignal = {
		title: REFUSED_TITLE,
		summary: { first: true, look: [error, soft], icon: true },
		edgeWidth: "1.5px",
		corners: "18px",
		words: REFUSED_SUMMARY,
		sizes: ["16px", "15px"],
	};
	// Focus stays where the browser puts it, so the summary shows in the first window of a phone.
	await page.setViewportSize({ width: 375, height: 667 });
	seen.focus = await page.evaluate(() => document.activeElement === document.body);
	expected.focus = true;
	seen.inFirstWindow =
		(await page.evaluate(() => scrollY)) === 0 &&
		bottomOf(
			await boxOf(parts.card.getByText(REFUSED_SUMMARY[0], { exact: true }), "the summary"),
		) < 667;
	expected.inFirstWindow = true;
	const messages = parts.card.locator("[data-refusal]");
	seen.messages = await messages.evaluateAll((all) =>
		all.map((one) => [getComputedStyle(one).fontSize, getComputedStyle(one).fontWeight]),
	);
	expected.messages = [1, 2, 3].map(() => ["15px", "500"]);
	// The hint comes under the refusal, at the details' start.
	const hint = parts.card.getByText("ไม่เกิน 3,000 ตัวอักษร", { exact: true });
	const refusal = await boxOf(messages.nth(1), "the details' refusal");
	const hintBox = await boxOf(hint, "the hint");
	seen.hint = [hintBox.y >= bottomOf(refusal) - 0.5, Math.round(hintBox.x - refusal.x)];
	expected.hint = [true, 0];
	await page.setViewportSize(DESKTOP_VIEWPORT);
	expected.first = {
		url: PATH,
		radios: TYPES.map(() => refused(REFUSALS.type)),
		details: refused(REFUSALS.empty, true),
		email: refused(REFUSALS.email),
		name: accepted,
		values: ["   ", "ชื่อสังเคราะห์", "000 000 0000", "no-address"],
		sent: 0,
		signal: refusedSignal,
		edges: { tiles: TYPES.map(() => error), details: error, email: error, name: input },
	};

	// A kind chosen before the next answer looks chosen and keeps its refused edge.
	await parts.tiles.nth(3).click();
	seen.chosenAfter = await parts.tiles.nth(3).evaluate((tile) => {
		const style = getComputedStyle(tile);
		return [style.borderTopColor, style.backgroundColor];
	});
	expected.chosenAfter = [error, await tokenColor(page, "surface-soft")];
	const long = `${"ก".repeat(2999)}ขค`;
	await parts.details.evaluate((element, value) => {
		(element as HTMLTextAreaElement).value = value;
	}, long);
	await parts.email.fill("name@example.com");
	await parts.submit.click();
	await page.waitForLoadState("load");
	seen.second = {
		details: await refusalOf(parts.details),
		radios: await Promise.all(TYPES.map((_, index) => refusalOf(parts.radios.nth(index)))),
		checked: await parts.radios.evaluateAll((radios) =>
			radios.map((radio) => (radio as HTMLInputElement).checked),
		),
		kept: (await parts.details.inputValue()) === long,
		email: await parts.email.inputValue(),
		signal: await signal(),
		edges: {
			tiles: await Promise.all(TYPES.map((_, index) => edgeOf(parts.tiles.nth(index)))),
			details: await edgeOf(parts.details),
			email: await edgeOf(parts.email),
		},
	};
	expected.second = {
		details: refused(REFUSALS.long, true),
		radios: TYPES.map(() => accepted),
		checked: [false, false, false, true],
		kept: true,
		email: "name@example.com",
		signal: refusedSignal,
		edges: {
			tiles: [input, input, input, await tokenColor(page, "brand-dark")],
			details: error,
			email: input,
		},
	};
	expect(seen, "the refused states").toEqual(expected);
});

test("a failed Feedback answers on the page with ส่งเรื่องไม่สำเร็จ first in the card in the refused state's look, the page's own title, the chip and ติดต่อทางอื่น, every value kept and no Reference number; its telephone is a link, semibold and underlined in brand-dark, 44 px to touch, while it is one number", async ({
	page,
}) => {
	await page.goto(PATH);
	const [error, soft, dark] = [
		await tokenColor(page, "status-error"),
		await tokenColor(page, "status-error-soft"),
		await tokenColor(page, "brand-dark"),
	];
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	// The HTML parser drops a textarea's first line break, which is a part of what was typed.
	const details = "\nรายละเอียดสังเคราะห์ที่ขึ้นต้นด้วยบรรทัดว่าง";
	for (const [state, contact, sentence] of [
		[
			"with a telephone",
			syntheticOfficeContact(),
			"ข้อความที่กรอกยังอยู่ ลองกดส่งอีกครั้ง หรือโทร 054 591 234 ในเวลาทำการ",
		],
		["without one", {}, "ข้อความที่กรอกยังอยู่ ลองกดส่งอีกครั้ง หรือติดต่อสำนักงานในเวลาทำการ"],
	] as const) {
		await withOfficeContact(admin, contact, {}, async () => {
			await sendFailing(page, details);
			const parts = feedbackParts(page);
			const alert = parts.card.getByRole("alert");
			const link = alert.getByRole("link");
			seen[state] = {
				title: (await page.title()).startsWith(TITLE),
				words: (await alert.locator("p").allInnerTexts()).map((words) =>
					words.replace(/\s+/g, " ").trim(),
				),
				look: await alert.evaluate((one) => {
					const style = getComputedStyle(one);
					return [
						one.parentElement?.firstElementChild === one,
						style.borderTopColor,
						style.backgroundColor,
						style.borderTopLeftRadius,
					];
				}),
				kept: [
					await parts.radios.nth(1).isChecked(),
					await parts.details.inputValue(),
					await parts.telephone.inputValue(),
				],
				shown: [
					await parts.chip.count(),
					await parts.other.count(),
					await parts.sent.count(),
					await page.getByText(REFERENCE_NUMBER).count(),
				],
				link:
					(await link.count()) === 0
						? "none"
						: [
								await link.getAttribute("href"),
								(await textStyle(link)).weight,
								(await textStyle(link)).colour,
								(await textStyle(link)).underline,
								(await boxOf(link, "the telephone")).height >= 44,
							],
			};
			const telephone = "telephone" in contact;
			expected[state] = {
				title: true,
				words: ["ส่งเรื่องไม่สำเร็จ", sentence],
				look: [true, error, soft, "18px"],
				kept: [true, details, "000 000 0000"],
				shown: [1, telephone ? 1 : 0, 0, 0],
				link: telephone ? ["tel:054591234", "600", dark, true, true] : "none",
			};
		});
	}
	expect(seen, "the failed state").toEqual(expected);
});

test("a sent Feedback answers with its Reference number in one white card in the middle, 46 rem wide at most, radius 24 with the soft shadow: the 24 px circle-check-big and ส่งเรื่องเรียบร้อยแล้ว; a surface-soft box, radius 20, with เลขอ้างอิงของคุณ, the number in Anuphan at 34 px from 640 px, 24 px below it and 19 px where the box cannot hold the widest number at 24, on one line at each, and the keeping sentence; the handling promise as a plain line with the clock, 1 วันทำการ joined, and กลับหน้าติดต่อเรา to /contact as underlined text; the copy button beside the number where the line holds both and under it where not; no form, no chip and no ติดต่อทางอื่น", async ({
	page,
}) => {
	await page.goto(PATH);
	await sendValid(page);
	const parts = feedbackParts(page);
	const number = parts.sent.getByText(REFERENCE_NUMBER);
	await expect(number).toHaveText(REFERENCE_NUMBER);
	const [white, soft, dark, ink, primary] = await Promise.all(
		["surface-base", "surface-soft", "brand-dark", "text-primary", "brand-primary"].map((name) =>
			tokenColor(page, name),
		),
	);
	const caption = parts.sent.getByText("เลขอ้างอิงของคุณ", { exact: true });
	const box = caption.locator("xpath=..");
	const promise = parts.sent.getByText(HANDLING, { exact: true });
	const back = parts.sent.getByRole("link", { name: "กลับหน้าติดต่อเรา" });
	const heading = parts.sent.getByRole("heading", { level: 2, name: "ส่งเรื่องเรียบร้อยแล้ว" });
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	seen.parts = {
		url: new URL(page.url()).pathname,
		heading: await heading.count(),
		check: await sizeOf(parts.sent.locator("svg.lucide-circle-check-big")),
		card: await parts.sent.evaluate((card) => {
			const style = getComputedStyle(card);
			return [style.backgroundColor, style.borderTopLeftRadius, style.boxShadow, style.rowGap];
		}),
		headingLook: await textStyle(heading),
		box: await box.evaluate((one) => {
			const style = getComputedStyle(one);
			return [
				style.backgroundColor,
				style.borderTopLeftRadius,
				style.paddingTop,
				style.paddingLeft,
				one.querySelector("[data-reference-number]") !== null,
				one.querySelector("[data-copy-reference]") !== null,
			];
		}),
		caption: [(await textStyle(caption)).size, (await textStyle(caption)).colour],
		keep: await box
			.getByText(KEEP_SENTENCE, { exact: true })
			.evaluateAll((all) =>
				all.map((one) => [getComputedStyle(one).fontSize, getComputedStyle(one).color]),
			),
		promise: [
			(await textStyle(promise)).size,
			(await textStyle(promise)).colour,
			await promise
				.locator("xpath=..")
				.evaluate((line) => [
					getComputedStyle(line).backgroundColor,
					line.textContent?.trim().endsWith("1\u00a0วันทำการ"),
					line.querySelector("svg.lucide-clock")?.getBoundingClientRect().width,
				]),
		],
		back: [await back.getAttribute("href"), await sizeOf(back.locator("svg.lucide-arrow-right"))],
		backLook: await back.evaluate((link) => {
			const style = getComputedStyle(link);
			return [style.color, style.fontWeight, style.fontSize, style.borderTopWidth];
		}),
		backLine: await back
			.locator("span")
			.evaluateAll((spans) =>
				spans.slice(0, 1).map((words) => getComputedStyle(words).borderBottomWidth),
			),
		copy: await parts.sent.getByRole("button", { name: "คัดลอก", exact: true }).count(),
		form: await parts.card.count(),
		chip: await parts.chip.count(),
		other: await parts.other.count(),
		number: await number.evaluate((element) => {
			const style = getComputedStyle(element);
			return [
				style.fontWeight,
				style.color,
				element.getAttribute("translate"),
				style.fontFamily.split(",")[0] === getComputedStyle(document.body).fontFamily.split(",")[0],
			];
		}),
	};
	expected.parts = {
		url: PATH,
		heading: 1,
		check: [24, 24],
		card: [white, "24px", await tokenShadow(page, "soft"), "20px"],
		headingLook: { size: 30, weight: "500", colour: dark, underline: false },
		box: [soft, "20px", "18px", "20px", true, true],
		caption: [15, ink],
		keep: [["14px", ink]],
		promise: [15, ink, ["rgba(0, 0, 0, 0)", true, 16]],
		back: ["/contact", [16, 16]],
		backLook: [dark, "600", "16px", "0px"],
		backLine: ["2px"],
		copy: 1,
		form: 0,
		chip: 0,
		other: 0,
		// A browser's translation leaves the number as it is (#513's gate).
		number: ["700", dark, "no", true],
	};
	await expect(heading.locator("xpath=..").locator("svg.lucide-circle-check-big")).toHaveCSS(
		"color",
		primary,
	);
	const sizes: Record<number, unknown> = {};
	for (const width of [320, 375, 639, 640, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const style = await textStyle(number);
		const lines = await number.evaluate((element) => {
			const range = document.createRange();
			range.selectNodeContents(element);
			return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
		});
		const numberBox = await boxOf(number, `the Reference number at ${width} px`);
		// Beside: the button starts on the number's line, 12 px after it; under: 12 px below it, at
		// its start. It is beside where the box's line holds the number, the 12 px and the button,
		// and under where not (Product Owner, #515 comment 7577911855, item 4): a random number's
		// letters move that width (DESIGN.md §9.12).
		const room = await box.evaluate((one) => {
			const style = getComputedStyle(one);
			return (
				one.clientWidth -
				Number.parseFloat(style.paddingLeft) -
				Number.parseFloat(style.paddingRight)
			);
		});
		const copy = (
			await parts.sent.getByRole("button", { name: "คัดลอก", exact: true }).evaluateAll((buttons) =>
				buttons.map((button) => {
					const { x, y, width } = button.getBoundingClientRect();
					return { x, y, width };
				}),
			)
		).map(({ x, y, width: buttonWidth }) => ({
			fits: numberBox.width + 12 + buttonWidth <= room,
			place:
				y < bottomOf(numberBox)
					? ["beside", Math.round(x - (numberBox.x + numberBox.width))]
					: ["under", Math.round(y - bottomOf(numberBox)), Math.round(x - numberBox.x)],
		}));
		const card = await boxOf(parts.sent, `the sent card at ${width} px`);
		sizes[width] = {
			size: style.size,
			lines,
			copy,
			card: [Math.round(card.x), Math.round(card.width)],
		};
	}
	seen.sizes = sizes;
	// The fit with the narrowest and the widest letters of the number's alphabet in its place,
	// eight L's and eight W's: under at 320 and 375 px for both, beside at 639 px for both, and at
	// 440 px the two sides of the edge, L's beside and W's under. W's are on one line inside the box
	// at each, at 367 and 368 px too, the two sides of the edge between 19 and 24 px.
	const placeOf = async (letter: string) => {
		const numberBox = await number.evaluate(
			(element, text) => {
				element.textContent = text;
				const { x, y, width, height } = element.getBoundingClientRect();
				return { x, y, width, height };
			},
			`SH-${letter.repeat(4)}-${letter.repeat(4)}`,
		);
		return parts.sent
			.locator("button")
			.evaluateAll(
				(buttons, box) =>
					buttons.map((button) =>
						button.getBoundingClientRect().top < box.y + box.height ? "beside" : "under",
					),
				numberBox,
			);
	};
	const letters: Record<number, unknown> = {};
	const widest: Record<number, unknown> = {};
	for (const width of [320, 367, 368, 375, 440, 639]) {
		await page.setViewportSize({ width, height: 900 });
		letters[width] = { L: await placeOf("L"), W: await placeOf("W") };
		widest[width] = await number.evaluate((element) => {
			const holder = element.closest("div:has(> [role=status])")!;
			const { fontSize, lineHeight } = getComputedStyle(element);
			const own = element.getBoundingClientRect();
			const { right } = holder.getBoundingClientRect();
			return [
				parseFloat(fontSize),
				Math.round(own.height / parseFloat(lineHeight)),
				own.right <= right - parseFloat(getComputedStyle(holder).paddingRight) + 0.5,
			];
		});
	}
	seen.letters = letters;
	expected.letters = {
		320: { L: ["under"], W: ["under"] },
		367: { L: ["under"], W: ["under"] },
		368: { L: ["under"], W: ["under"] },
		375: { L: ["under"], W: ["under"] },
		440: { L: ["beside"], W: ["under"] },
		639: { L: ["beside"], W: ["beside"] },
	};
	seen.widest = widest;
	expected.widest = {
		320: [19.2, 1, true],
		367: [19.2, 1, true],
		368: [24, 1, true],
		375: [24, 1, true],
		440: [24, 1, true],
		639: [24, 1, true],
	};
	const under = { fits: false, place: ["under", 12, 0] };
	const beside = { fits: true, place: ["beside", 12] };
	// No number fits beside at 320 and 375 px; every number does at 639 px and up.
	expected.sizes = {
		320: { size: 19.2, lines: 1, copy: [under], card: [16, 288] },
		375: { size: 24, lines: 1, copy: [under], card: [16, 343] },
		639: { size: 24, lines: 1, copy: [beside], card: [16, 607] },
		640: { size: 34, lines: 1, copy: [beside], card: [16, 608] },
		1440: { size: 34, lines: 1, copy: [beside], card: [352, 736] },
	};
	expect(seen, "the sent state").toEqual(expected);
});

/**
 * The copy button's label and what it announces in each answer (Product Owner, #515 comment
 * 7577911855).
 */
const COPY = {
	copied: { label: "คัดลอกแล้ว", status: "คัดลอกเลขอ้างอิงแล้ว" },
	failed: { label: "คัดลอกไม่ได้", status: "คัดลอกไม่ได้ เลือกเลขอ้างอิงไว้ให้คัดลอกเองแล้ว" },
} as const;

test.describe("the copy button", () => {
	test.use({ permissions: ["clipboard-read", "clipboard-write"] });

	/** Each button's width, rounded. */
	const widthsOf = (button: Locator) =>
		button.evaluateAll((elements) =>
			elements.map((element) => Math.round(element.getBoundingClientRect().width)),
		);

	/** A press or a move the red run's old page has no button for gives up quietly. */
	const quietly = (action: Promise<unknown>) => action.catch(() => undefined);
	const SHORT = { timeout: 5_000 };

	/** Send a valid Feedback and return the sent state's number, copy button and status. */
	async function sentWithCopy(page: Page) {
		await page.goto(PATH);
		await sendValid(page);
		const { sent } = feedbackParts(page);
		const button = sent.locator("button");
		const number = sent.getByText(REFERENCE_NUMBER);
		/** The labels the button answers to by its accessible name. */
		const named = async () =>
			Object.fromEntries(
				await Promise.all(
					["คัดลอก", COPY.copied.label, COPY.failed.label].map(
						async (name) =>
							[name, await sent.getByRole("button", { name, exact: true }).count()] as const,
					),
				),
			);
		/** What the button shows and says, what the status says, the clipboard and the selection. */
		const read = async () => ({
			named: await named(),
			words: await button.evaluateAll((elements) =>
				elements.flatMap((element) =>
					[...element.querySelectorAll("span")]
						.filter((span) => span.children.length === 0)
						.filter((span) => getComputedStyle(span).visibility === "visible")
						.map((span) => span.textContent?.trim()),
				),
			),
			icons: await button.evaluateAll((elements) =>
				elements.flatMap((element) =>
					[...element.querySelectorAll("svg")]
						.filter((svg) => getComputedStyle(svg).visibility === "visible")
						.map((svg) => [
							[...svg.classList].find((name) => /^lucide-(?!icon$)/.test(name)),
							Math.round(svg.getBoundingClientRect().width),
						]),
				),
			),
			width: await widthsOf(button),
			status: await sent
				.getByRole("status")
				.evaluateAll((elements) => elements.map((element) => element.textContent?.trim())),
			clipboard: await page.evaluate(() => navigator.clipboard.readText()),
			selection: await page.evaluate(() => getSelection()?.toString().trim() ?? ""),
		});
		/** The press's answer is written once the clipboard answers: wait for the status's words. */
		const settled = () => quietly(expect(sent.getByRole("status")).toHaveText(/\S/, SHORT));
		return { sent, button, number, read, settled };
	}

	test("it is an outlined pill: white, a border-input edge, brand-primary words, semibold, 14 px, 44 px high at least, bg-page with a brand-primary edge under the pointer, the 20 px copy before คัดลอก; the keyboard's focus rings it", async ({
		page,
	}) => {
		const { sent, button } = await sentWithCopy(page);
		const back = sent.getByRole("link", { name: "กลับหน้าติดต่อเรา" });
		const [white, ground, primary, input] = await Promise.all(
			["surface-base", "bg-page", "brand-primary", "border-input"].map((name) =>
				tokenColor(page, name),
			),
		);
		const looks = (part: Locator) =>
			part.evaluateAll((elements) =>
				elements.map((element) => {
					const style = getComputedStyle(element);
					return {
						fill: style.backgroundColor,
						edge: [style.borderTopWidth, style.borderTopColor],
						words: [style.color, style.fontWeight, style.fontSize],
						radius: style.borderTopLeftRadius,
						tall: element.getBoundingClientRect().height >= 44,
					};
				}),
			);
		const seen: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};
		seen.look = await looks(button);
		expected.look = [
			{
				fill: white,
				edge: ["1px", input],
				words: [primary, "600", "14px"],
				radius: "999px",
				tall: true,
			},
		];
		// What shows: the label's icon and words, the hidden labels left out.
		seen.parts = await button.evaluateAll((elements) =>
			elements.flatMap((element) =>
				[...element.querySelectorAll("svg, span:not(:has(*))")]
					.filter((part) => getComputedStyle(part).visibility === "visible")
					.map((part) =>
						part.tagName === "svg"
							? `svg ${Math.round(part.getBoundingClientRect().width)}`
							: part.textContent?.trim(),
					),
			),
		);
		expected.parts = ["svg 20", "คัดลอก"];
		await quietly(button.hover(SHORT));
		seen.hover = (await looks(button)).map(({ fill, edge }) => ({ fill, edge }));
		expected.hover = [{ fill: ground, edge: ["1px", primary] }];
		await page.mouse.move(0, 0);
		// The keyboard reaches the button from the back link after it (a click in the card focuses
		// `main`, the skip link's target, so Tab would start from the page's top).
		await back.focus();
		await page.keyboard.press("Shift+Tab");
		seen.ring = await button.evaluateAll((elements) =>
			elements.map((element) => {
				const style = getComputedStyle(element);
				return [
					element === document.activeElement,
					style.outlineStyle,
					style.outlineWidth,
					style.outlineColor,
					style.outlineOffset,
				];
			}),
		);
		expected.ring = [[true, "solid", "3px", primary, "2px"]];
		expect(seen, "the copy button's look").toEqual(expected);
	});

	test("a press by pointer, Enter or Space puts exactly the Reference number on the clipboard, says คัดลอกแล้ว with the 20 px check until the next press, and announces คัดลอกเลขอ้างอิงแล้ว; the button keeps its width", async ({
		page,
	}) => {
		// The page's clock, so a minute passes after a press without waiting for it.
		await page.clock.install();
		const seen: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};
		// Each press starts from a sent state of its own, so a key that did nothing cannot pass on
		// the state the one before it left.
		for (const press of ["pointer", "Enter", "Space"]) {
			const { button, number, read, settled } = await sentWithCopy(page);
			const reference = (await number.textContent())?.trim();
			const copied = {
				named: { คัดลอก: 0, [COPY.copied.label]: 1, [COPY.failed.label]: 0 },
				words: [COPY.copied.label],
				icons: [["lucide-check", 20]],
				width: await widthsOf(button),
				status: [COPY.copied.status],
				clipboard: reference,
				selection: "",
			};
			await page.evaluate(() => navigator.clipboard.writeText(""));
			seen[`${press} resting`] = await read();
			expected[`${press} resting`] = {
				...copied,
				named: { คัดลอก: 1, [COPY.copied.label]: 0, [COPY.failed.label]: 0 },
				words: ["คัดลอก"],
				icons: [["lucide-copy", 20]],
				status: [""],
				clipboard: "",
			};
			if (press === "pointer") await quietly(button.click(SHORT));
			else {
				await quietly(button.focus(SHORT));
				await page.keyboard.press(press);
			}
			await settled();
			seen[press] = await read();
			expected[press] = copied;
			// Until the next press: a minute later nothing has changed by itself (Product Owner, #515
			// comment 7577911855, item 1).
			await page.clock.runFor(60_000);
			seen[`${press} a minute later`] = await read();
			expected[`${press} a minute later`] = copied;
		}
		expect(seen, "the copy button pressed").toEqual(expected);
	});

	test("when the browser refuses the copy, the button says คัดลอกไม่ได้, the Reference number is selected for a copy by hand and the status says so; a browser without the Clipboard API shows no button", async ({
		page,
	}) => {
		await page.addInitScript(() => {
			Clipboard.prototype.writeText = () =>
				Promise.reject(new DOMException("Write permission denied.", "NotAllowedError"));
		});
		const { button, number, read, settled } = await sentWithCopy(page);
		const reference = (await number.textContent())?.trim();
		const width = await widthsOf(button);
		await page.evaluate(() => getSelection()?.removeAllRanges());
		await quietly(button.click(SHORT));
		await settled();
		const seen: Record<string, unknown> = { refused: await read() };
		const expected: Record<string, unknown> = {
			refused: {
				named: { คัดลอก: 0, [COPY.copied.label]: 0, [COPY.failed.label]: 1 },
				words: [COPY.failed.label],
				icons: [["lucide-copy", 20]],
				width,
				status: [COPY.failed.status],
				// The refused write leaves the clipboard as it was.
				clipboard: expect.any(String),
				selection: reference,
			},
		};

		const without = await page.context().newPage();
		await without.addInitScript(() => {
			Object.defineProperty(Navigator.prototype, "clipboard", { get: () => undefined });
		});
		await without.goto(PATH);
		await sendValid(without);
		const sent = feedbackParts(without).sent;
		seen.withoutApi = {
			number: await sent.getByText(REFERENCE_NUMBER).count(),
			button: await sent.getByRole("button").count(),
		};
		expected.withoutApi = { number: 1, button: 0 };
		expect(seen, "the copy refused").toEqual(expected);
	});
});

test("nothing of the page waits as it opens, its hero, its card and ติดต่อทางอื่น alike, and its drawings play one round; with reduced motion preferred, and on paper, nothing moves", async ({
	page,
}) => {
	await withOfficeContact(admin, syntheticOfficeContact(), {}, async () => {
		const { hero, breadcrumb, title, lead, chip, card, other } = feedbackParts(page);
		const motion = await itemPageMotion(page, PATH, {
			hero,
			parts: [breadcrumb, title, lead, chip, card, other],
		});
		const { still, paper, atOnce, drawings } = itemPageMotionAsSpecified(DRAWINGS, 6);
		expect(motion).toEqual({ still, paper, atOnce, drawings });
	});
});

test("the honeypot lies in the form out of sight, out of the tab order and hidden from assistive technology; filled, the page answers the sent state with a Reference number", async ({
	page,
}) => {
	await page.goto(PATH);
	const parts = feedbackParts(page);
	const honeypot = parts.card.locator(`input[name="${HONEYPOT}"]`);
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	seen.count = await honeypot.count();
	expected.count = 1;
	seen.honeypot =
		seen.count === 1
			? await honeypot.evaluate((input) => {
					const hidden = input.closest('[aria-hidden="true"]');
					const box = hidden?.getBoundingClientRect();
					return {
						hiddenFromAssistiveTechnology: hidden !== null,
						outOfSight:
							box !== undefined &&
							box.width * box.height <= 1 &&
							getComputedStyle(hidden!).overflow === "hidden",
						tabIndex: input.tabIndex,
						autocomplete: input.getAttribute("autocomplete"),
						// Password managers that ignore autocomplete="off" skip it (Product Owner, #514
						// comment 7575334985, item 2).
						passwordManagers: [
							"data-1p-ignore",
							"data-lpignore",
							"data-bwignore",
							"data-form-type",
						].map((name) => input.getAttribute(name)),
					};
				})
			: undefined;
	expected.honeypot = {
		hiddenFromAssistiveTechnology: true,
		outOfSight: true,
		tabIndex: -1,
		autocomplete: "off",
		passwordManagers: ["", "true", "", "other"],
	};
	// Every Tab stop from the page's start to the button, by name.
	const stops: string[] = [];
	for (let step = 0; step < 80; step += 1) {
		await page.keyboard.press("Tab");
		const stop = await page.evaluate(() => document.activeElement?.getAttribute("name") ?? "");
		stops.push(stop);
		if (await parts.submit.evaluate((button) => button === document.activeElement)) break;
	}
	seen.tabStops = { reachesButton: stops.length < 80, reachesHoneypot: stops.includes(HONEYPOT) };
	expected.tabStops = { reachesButton: true, reachesHoneypot: false };
	if (seen.count === 1) {
		await honeypot.evaluate((input: HTMLInputElement) => {
			input.value = "https://spam.invalid";
		});
	}
	await sendValid(page);
	seen.sent = await parts.sent.getByText(REFERENCE_NUMBER).count();
	expected.sent = 1;
	expect(seen, "the honeypot").toEqual(expected);
});

test("a post from another site, or with no Origin, answers the failed state with the values kept and no Reference number; one with the site's own Origin is sent", async ({
	page,
	baseURL,
}) => {
	const details = `รายละเอียดสังเคราะห์ ${crypto.randomUUID().slice(0, 8)}`;
	const answer = async (origin: string | undefined) => {
		const response = await page.request.post(`${PATH}?_action=feedback`, {
			form: { type: "service", details, name: "", telephone: "", email: "" },
			headers: origin === undefined ? {} : { origin },
		});
		// The number has a place to break after each hyphen (#711).
		const html = (await response.text()).replaceAll("<wbr>", "");
		return {
			status: response.status(),
			failed: html.includes("ส่งเรื่องไม่สำเร็จ"),
			sent: html.includes("ส่งเรื่องเรียบร้อยแล้ว"),
			number: /SH-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}/.test(html),
			kept: html.includes(details),
		};
	};
	const refused = { status: 200, failed: true, sent: false, number: false, kept: true };
	const seen = {
		otherSite: await answer("https://other-site.invalid"),
		otherPort: await answer(`${new URL(baseURL!).protocol}//${new URL(baseURL!).hostname}:1`),
		none: await answer(undefined),
		own: await answer(new URL(baseURL!).origin),
	};
	expect(seen, "the answers by Origin").toEqual({
		otherSite: refused,
		otherPort: refused,
		none: refused,
		own: { status: 200, failed: false, sent: true, number: true, kept: false },
	});
});

test("the keyboard goes from the breadcrumb through the kinds, the note's link, each field, the privacy notice's link and the button to ติดต่อทางอื่น, as the page is seen; and every link, kind, field and button is 44 px high and wide at least at 320, 375, 1,023 and 1,440 px, in the form, the refused, the failed and the sent states", async ({
	page,
}) => {
	test.setTimeout(90_000);
	const small: string[] = [];
	const missed: number[][] = [];
	await withOfficeContact(admin, syntheticOfficeContact(), {}, async () => {
		const parts = feedbackParts(page);
		for (const [state, open] of STATES) {
			await open(page);
			for (const width of [320, 375, 1023, 1440]) {
				await page.setViewportSize({ width, height: 900 });
				const names = await parts.main
					.locator(
						`a, button, textarea, label:has(> input[type=radio]), input:not([type=radio]):not([name=${HONEYPOT}])`,
					)
					.evaluateAll((all) =>
						all
							.filter((one) => one.checkVisibility())
							.filter((one) => {
								const { width, height } = one.getBoundingClientRect();
								return width < 44 || height < 43.95;
							})
							.map((one) => one.textContent.trim() || one.id),
					);
				small.push(...names.map((name) => `${state} at ${width} px: ${name}`));
			}
		}
		for (const width of [375, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			await page.goto(PATH);
			await parts.breadcrumb.getByRole("link").last().focus();
			missed.push(
				await stopsMissed(page, [
					parts.radios.first(),
					parts.note.getByRole("link"),
					parts.details,
					parts.name,
					parts.telephone,
					parts.email,
					parts.card.getByRole("link", { name: "นโยบายความเป็นส่วนตัว" }),
					parts.submit,
					...(await parts.other.getByRole("link").all()),
				]),
			);
		}
	});
	expect({ small, missed }).toEqual({ small: [], missed: [[], []] });
});

test("under forced colours the chip, both cards, each kind and its square, the note, a field, the alert, the sent card, the number's box and the copy button keep an edge, the chosen kind's thicker than another's with no word moved, and the hero draws no light", async ({
	page,
}) => {
	await page.emulateMedia({ forcedColors: "active" });
	const seen: Record<string, unknown> = {};
	await withOfficeContact(admin, syntheticOfficeContact(), {}, async () => {
		const parts = feedbackParts(page);
		await openRefused(page);
		const nameAt = () =>
			parts.tiles
				.nth(2)
				.getByText(TYPES[2][0], { exact: true })
				.evaluate((name) => {
					const { x, y } = name.getBoundingClientRect();
					return [x, y + scrollY].map(Math.round);
				});
		const before = await nameAt();
		await parts.tiles.nth(2).click();
		seen.still = String(await nameAt()) === String(before);
		const widthOf = (index: number) =>
			parts.tiles
				.nth(index)
				.evaluate((tile) => Number.parseFloat(getComputedStyle(tile).borderTopWidth));
		for (const [name, part] of [
			["chip", parts.chip],
			["form", parts.card],
			["other", parts.other],
			...TYPES.flatMap(
				([kind], index) =>
					[
						[kind, parts.tiles.nth(index)],
						[`${kind}: its square`, parts.tiles.nth(index).locator("span[aria-hidden=true]")],
					] as const,
			),
			["note", parts.note.locator("xpath=ancestor::div[1]")],
			["field", parts.details],
			["alert", parts.card.getByRole("alert")],
			["submit", parts.submit],
		] as const) {
			seen[name] = await keepsEdge(part);
		}
		seen.chosen = (await widthOf(2)) > (await widthOf(0));
		seen.lights = await lightsOf(parts.hero);
		await page.goto(PATH);
		await sendValid(page);
		seen.sent = await keepsEdge(parts.sent);
		seen.box = await keepsEdge(
			parts.sent.getByText("เลขอ้างอิงของคุณ", { exact: true }).locator("xpath=.."),
		);
		seen.copy = await keepsEdge(parts.sent.getByRole("button"));
	});
	const { chosen, still, lights, ...edges } = seen;
	expect({ chosen, still, lights, edges }).toEqual({
		chosen: true,
		still: true,
		lights: [],
		edges: Object.fromEntries(Object.keys(edges).map((name) => [name, true])),
	});
});

test("every text of the page is whole from 320 to 1,440 px in the form, the refused state with 3,000 characters of details, the failed and the sent states with the widest number, beside an address, an email and hours that are long, as it is, with SC 1.4.12's spacing and at a text size of 200%; the page never scrolls sideways and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(300_000);
	const long = syntheticOfficeContact();
	await withOfficeContact(
		admin,
		{
			...long,
			address: `${long.address} ${"ชั้นสองอาคารอำนวยการหลังใหม่ ".repeat(4)}`,
			email: `songhealth-district-public-health-office-of-the-province@example.invalid`,
			opening_hours: `${long.opening_hours} และวันหยุดที่ทางราชการประกาศเพิ่มเติมเป็นครั้งคราว`,
		},
		{},
		async () => {
			await expectTextsWhole({ page, playwright, baseURL }, STATES);
		},
	);
});

test("at a text size of 200% on a 320 px screen, where no line holds it, the widest Reference number breaks after a hyphen alone, the copy button's word stays on one line, a kind's name goes under its square and a refusal's sentence breaks inside no word", async ({
	playwright,
	baseURL,
}) => {
	await withLargeText({ playwright, baseURL }, async (large) => {
		await large.setViewportSize(MOBILE_VIEWPORT);
		await STATES.at(-1)![1](large);
		const under = () =>
			feedbackParts(large)
				.tiles.first()
				.evaluate((tile) => {
					const [square, name] = tile.querySelectorAll("span");
					return name.getBoundingClientRect().top >= square.getBoundingClientRect().bottom;
				});
		const lines = await feedbackParts(large)
			.sent.locator("[data-reference-number]")
			.evaluate((number) => {
				const range = document.createRange();
				const rows = new Map<number, string>();
				for (const node of number.childNodes) {
					for (let at = 0; at < (node.textContent?.trimEnd().length ?? 0); at += 1) {
						range.setStart(node, at);
						range.setEnd(node, at + 1);
						const top = Math.round(range.getBoundingClientRect().top);
						if (range.toString().trim()) rows.set(top, (rows.get(top) ?? "") + range.toString());
					}
				}
				return [...rows.values()];
			});
		const label = await feedbackParts(large)
			.sent.locator("[data-copy-reference]")
			.getByText("คัดลอก", { exact: true })
			.evaluate(
				(words) =>
					words.getBoundingClientRect().height / parseFloat(getComputedStyle(words).lineHeight),
			);
		await openRefused(large);
		const names = [await under()];
		await large.setViewportSize(DESKTOP_VIEWPORT);
		names.push(await under());
		await large.setViewportSize(MOBILE_VIEWPORT);
		const word = await feedbackParts(large)
			.card.getByText(REFUSED_SUMMARY[1], { exact: true })
			.evaluate((sentence) => {
				const words = sentence.firstChild!;
				const range = document.createRange();
				range.setStart(words, words.textContent!.indexOf("เครื่องหมาย"));
				range.setEnd(words, words.textContent!.indexOf("เครื่องหมาย") + "เครื่องหมาย".length);
				return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size;
			});
		expect({ lines, label, word, names }, "the texts at 320 px and 200%").toEqual({
			names: [true, false],
			lines: ["SH-", "WWWW-", "WWWW"],
			label: 1,
			word: 1,
		});
	});
});

test.describe("without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("the page shows whole, a tile is chosen, and a Feedback is sent to its Reference number, on one line at 320 px, as selectable text with no copy button", async ({
		page,
	}) => {
		await withOfficeContact(admin, syntheticOfficeContact(), {}, async () => {
			await page.goto(PATH);
			const parts = feedbackParts(page);
			const whole = await readWholeAtTwoWidths(page, [
				["the breadcrumb", parts.breadcrumb],
				["the H1", parts.title],
				["the lead", parts.lead],
				["the handling promise", parts.chip],
				["the card", parts.card],
				["ติดต่อทางอื่น", parts.other],
			]);
			await page.setViewportSize(MOBILE_VIEWPORT);
			await sendValid(page);
			const number = parts.sent.getByText(REFERENCE_NUMBER);
			await expect(number).toHaveText(REFERENCE_NUMBER);
			const box = await boxOf(number, "the Reference number");
			expect(box.height, "the Reference number on one line").toBeLessThan(
				(await textStyle(number)).size * 2,
			);
			expect(new URL(page.url()).pathname).toBe(PATH);
			// A progressive enhancement: without the script the button stays out of sight and out of
			// the accessibility tree, and the number is text a person selects (#515).
			await number.click({ clickCount: 3 });
			const seen = {
				whole: whole.seen,
				buttons: await parts.sent.getByRole("button").count(),
				hidden: await parts.sent
					.locator("button")
					.evaluateAll((buttons) => buttons.map((button) => getComputedStyle(button).display)),
				userSelect: await number.evaluate((element) => getComputedStyle(element).userSelect),
				selection: await page.evaluate(() => getSelection()?.toString().trim()),
			};
			expect(seen, "the page and its sent state without JavaScript").toEqual({
				whole: whole.expected,
				buttons: 0,
				hidden: ["none"],
				userSelect: "auto",
				selection: (await number.textContent())?.trim(),
			});
		});
	});
});

test.describe("accessibility and reflow", () => {
	for (const viewport of [DESKTOP_VIEWPORT, PHONE_VIEWPORT, MOBILE_VIEWPORT]) {
		test(`axe reports no WCAG 2.2 AA violation and focus stays visible on ${PATH} at ${viewport.width} px, in the form, the refused, the failed and the sent states`, async ({
			page,
		}) => {
			await page.setViewportSize(viewport);
			await withOfficeContact(admin, syntheticOfficeContact(), {}, async () => {
				const label = (state: string) => `${PATH} ${state} at ${viewport.width} px`;
				const response = await page.goto(PATH);
				expect(response?.status(), `GET ${PATH}`).toBe(200);
				await expectNoAxeViolations(page, label("form"));
				await expectVisibleFocusOnEveryStop(page, label("form"));
				const parts = feedbackParts(page);
				await parts.email.fill("no-address");
				await parts.submit.click();
				await page.waitForLoadState("load");
				await expect(parts.email).toHaveAttribute("aria-invalid", "true");
				await expectNoAxeViolations(page, label("refused"));
				await expectVisibleFocusOnEveryStop(page, label("refused"));
				await sendFailing(page);
				await expect(parts.card.getByRole("alert")).toBeVisible();
				await expectNoAxeViolations(page, label("failed"));
				await expectVisibleFocusOnEveryStop(page, label("failed"));
				await page.goto(PATH);
				await sendValid(page);
				await expect(parts.sent).toBeVisible();
				await expectNoAxeViolations(page, label("sent"));
				await expectVisibleFocusOnEveryStop(page, label("sent"));
			});
		});
	}
});
