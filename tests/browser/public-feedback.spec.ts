// The Feedback page, /contact/feedback (Feature 018 #513; spec #512 "The page as built from variant
// A", "Mechanism" and "Testing Decisions"; Product Owner, #513 comment 7557846433; ADR 0010).
//
// A citizen opens /contact/feedback from /contact, picks one of the four Feedback types, writes
// the details, may give a name, telephone and email, and sends. The page answers on its own
// address, with or without JavaScript: the sent state with a Reference number, or the refused
// state with a summary first in the card, each refused field marked and every value kept (Product
// Owner, #513 comment 7568283528). The failed state needs a sender that
// fails, which the development runtime does not have (its JSON transport builds the email and
// sends nothing): tests/node/feedback.test.ts drives it.
//
// The page opens on /contact's deep field and heading, with the handling sentence in a pill under
// the lead; the form lies in one white card over the field's edge, and "ติดต่อทางอื่น" from Office
// Contact follows under it.
//
// The suite drives the single development runtime over public HTTP through the public-page harness.
// It saves synthetic Office Contact values through the native settings API and restores what was
// there afterwards (cms.helpers.ts showOfficeContact). A Feedback it sends reaches the JSON
// transport only.

import type { Locator, Page } from "@playwright/test";

import {
	devAdminActor,
	SYNTHETIC_FIXTURE_MARK,
	withOfficeContact,
	type CmsActor,
	type OfficeContactValues,
} from "./cms.helpers";
import {
	DESKTOP_VIEWPORT,
	HOME_CRUMB,
	MOBILE_VIEWPORT,
	PHONE_VIEWPORT,
	boxOf,
	declaredBorderWidth,
	deepField,
	expect,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	expectNoTextCutOff,
	expectStacked,
	expectVisibleFocusOnEveryStop,
	fieldEdge,
	fillValidFeedback,
	fieldParts,
	itemsPerRow,
	pillStyle,
	readHeaderMotion,
	readWholeAtTwoWidths,
	ringsOverFieldUnbanded,
	test,
	testHeadingOnField,
	textStyle,
	tokenColor,
	tokenShadow,
} from "./public.helpers";

const PATH = "/contact/feedback";
const TITLE = "ร้องเรียน ชมเชย และเสนอแนะ";
const HEADING = {
	label: "ติดต่อ",
	title: TITLE,
	lead: "แจ้งเรื่องถึงสำนักงานสาธารณสุขอำเภอสองได้ที่นี่ ไม่ต้องระบุชื่อก็ได้ ส่งแล้วได้เลขอ้างอิงไว้ติดตามเรื่อง",
};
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

/** The widths the heading and the card are read at (#513 AC14). */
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
		latitude: 18.4686,
		longitude: 100.1834,
	};
}

/** The parts of the Feedback page. */
function feedbackParts(page: Page) {
	const field = deepField(page);
	const card = page.getByTestId("feedback-card");
	const main = page.getByRole("main");
	const textbox = (name: RegExp) => card.getByRole("textbox", { name });
	return {
		...fieldParts(page),
		lead: field.getByText(HEADING.lead, { exact: true }),
		pill: field.getByText(HANDLING, { exact: true }),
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

/** Fill the form with a valid Feedback of the second type and send it. */
async function sendValid(page: Page, details?: string) {
	await fillValidFeedback(page, details);
	await feedbackParts(page).submit.click();
	await page.waitForLoadState("load");
}

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
});

testHeadingOnField({
	path: PATH,
	crumbs: [HOME_CRUMB, ["ติดต่อเรา", "/contact"]],
	heading: HEADING,
	icon: "message-square",
});

test("the handling sentence lies 16 px under the lead in a pill of surface-base at 12 %, with the 16 px clock, at label size, semibold and white; its words wrap inside it at 375 and 320 px, 1 วันทำการ joined by a no-break space; the page's title is its H1", async ({
	page,
}) => {
	const response = await page.goto(PATH);
	expect(response?.status(), `GET ${PATH}`).toBe(200);
	await expect(page).toHaveTitle(new RegExp(`^${TITLE} `));
	const parts = feedbackParts(page);
	const pill = parts.pill.locator("xpath=..");
	await expectStacked("the lead and the pill", [
		["the lead", parts.lead],
		["the handling pill", pill],
	]);
	const white = await tokenColor(page, "surface-base");
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	seen.look = {
		...(await pillStyle(pill)),
		corners: await pill.evaluate((element) => getComputedStyle(element).borderTopLeftRadius),
		clock: await sizeOf(pill.locator("svg.lucide-clock")),
	};
	expected.look = {
		fill: "rgba(255, 255, 255, 0.12)",
		colour: white,
		type: ["14px", "22px", "600"],
		edge: "0px",
		corners: "999px",
		clock: [16, 16],
	};
	const places: Record<number, unknown> = {};
	for (const width of [1440, 375, 320]) {
		await page.setViewportSize({ width, height: 900 });
		const [lead, box, words] = await Promise.all([
			boxOf(parts.lead, "the lead"),
			boxOf(pill, "the pill"),
			boxOf(parts.pill, "the pill's words"),
		]);
		places[width] = {
			underLead: Math.round(box.y - bottomOf(lead)),
			wordsInside:
				words.x >= box.x &&
				words.x + words.width <= box.x + box.width + 0.5 &&
				bottomOf(words) <= bottomOf(box) + 0.5,
		};
	}
	seen.places = places;
	// "1 วันทำการ" stays on one line: a no-break space joins its two words (#513 comment
	// 7568283528, item 2).
	seen.oneDay = (await parts.pill.textContent())?.endsWith("1\u00a0วันทำการ");
	expected.oneDay = true;
	expected.places = {
		1440: { underLead: 16, wordsInside: true },
		375: { underLead: 16, wordsInside: true },
		320: { underLead: 16, wordsInside: true },
	};
	expect(seen, "the handling pill").toEqual(expected);
});

test("the form lies in one white card over the field's edge, 64 px above it below 640 px and 88 px from 640 px, at the column's start and 48 rem wide at most, radius 24 with the deep shadow, 20 px inside and 32 px from 640 px; no focus ring in it meets the field", async ({
	page,
}) => {
	await page.goto(PATH);
	const parts = feedbackParts(page);
	const places: Record<number, unknown> = {};
	const expectedPlaces: Record<number, unknown> = {};
	for (const width of WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		const at = `at ${width} px`;
		const edge = await fieldEdge(parts.field, at);
		const card = await boxOf(parts.card, `${at}: the card`);
		const column = await boxOf(parts.breadcrumb, `${at}: the breadcrumb`);
		places[width] = {
			overEdge: Math.round(edge - card.y),
			start: Math.round(card.x - column.x),
			width: Math.round(card.width),
			inside: await parts.card.evaluate((element) => {
				const style = getComputedStyle(element);
				return [style.paddingTop, style.paddingLeft];
			}),
		};
		expectedPlaces[width] = {
			overEdge: width >= 640 ? 88 : 64,
			start: 0,
			width: Math.min(768, Math.round(column.width)),
			inside: width >= 640 ? ["32px", "32px"] : ["20px", "20px"],
		};
	}
	const white = await tokenColor(page, "surface-base");
	const unbanded: Record<number, string[]> = {};
	for (const viewport of [DESKTOP_VIEWPORT, PHONE_VIEWPORT]) {
		await page.setViewportSize(viewport);
		unbanded[viewport.width] = await ringsOverFieldUnbanded(parts.card, parts.field, white);
	}
	const seen = {
		places,
		look: await parts.card.evaluate((element) => {
			const style = getComputedStyle(element);
			return {
				fill: style.backgroundColor,
				corners: style.borderTopLeftRadius,
				shadow: style.boxShadow,
			};
		}),
		unbanded,
	};
	expect(seen, "the card over the field's edge").toEqual({
		places: expectedPlaces,
		look: { fill: white, corners: "24px", shadow: await tokenShadow(page, "deep") },
		unbanded: { 1440: [], 375: [] },
	});
});

test("the card holds, 32 px apart, the type picker, the corruption note, the details, ข้อมูลติดต่อกลับ with its three fields 32 px under a divider, and the privacy notice and the button 24 px under another; the corruption note is surface-soft, radius 16, with the 20 px shield-alert and its channels semibold in text-primary, 1567 a tel: link in brand-primary", async ({
	page,
}) => {
	await page.goto(PATH);
	const parts = feedbackParts(page);
	const [soft, text, divider] = await Promise.all(
		["surface-soft", "text-primary", "divider"].map((name) => tokenColor(page, name)),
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
		gaps[width] = boxes.slice(1).map((box, index) => Math.round(box.y - bottomOf(boxes[index]!)));
	}
	seen.gaps = gaps;
	expected.gaps = { 375: [32, 32, 32, 32], 1440: [32, 32, 32, 32] };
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
		["1px", divider, "32px"],
		["1px", divider, "24px"],
	];
	seen.contactHeading = (await textStyle(contact)).size;
	expected.contactHeading = 24;
	const note = parts.note.locator("xpath=ancestor::div[1]");
	seen.note = {
		look: await note.evaluate((element) => {
			const style = getComputedStyle(element);
			return [style.backgroundColor, style.borderTopLeftRadius, style.fontSize];
		}),
		icon: await sizeOf(note.locator("svg.lucide-shield-alert")),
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
	const call = parts.note.getByRole("link", { name: "1567", exact: true });
	seen.call = {
		links: await parts.note.getByRole("link").count(),
		look: await call.evaluate((link) => [link.getAttribute("href"), getComputedStyle(link).color]),
	};
	expected.call = { links: 1, look: ["tel:1567", await tokenColor(page, "brand-primary")] };
	expected.note = {
		look: [soft, "16px", "13px"],
		icon: [20, 20],
		channels: [
			["สำนักงานสาธารณสุขจังหวัดแพร่", "600", text],
			["ศูนย์ดำรงธรรม โทร 1567", "600", text],
		],
	};
	expect(seen, "the card's parts").toEqual(expected);
});

test("the type picker is a fieldset named ประเภทเรื่อง, its mark in status-error, of four required radios whose tiles are their labels, in one column below 640 px and two from 640 px, 12 px apart; a tile is 64 px high at least, radius 16, a 1.5 px border-default edge, with its 44 px surface-soft square, radius 14, holding the 20 px icon, and its name semibold; the radio is a real input no one sees", async ({
	page,
}) => {
	await page.goto(PATH);
	const parts = feedbackParts(page);
	await expect(parts.radios).toHaveCount(4);
	const [white, soft, primary, edge, error] = await Promise.all(
		["surface-base", "surface-soft", "brand-primary", "border-default", "status-error"].map(
			(name) => tokenColor(page, name),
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
		look: { fill: white, edge, corners: "16px", tall: true },
		edgeWidth: "1.5px",
		square: { size: [44, 44], look: [soft, primary, "14px"], icon: [20, 20] },
		name: "600",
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
			down: Math.round(boxes[width >= 640 ? 2 : 1]!.y - bottomOf(boxes[0]!)),
			across: width >= 640 ? Math.round(boxes[1]!.x - boxes[0]!.x - boxes[0]!.width) : null,
		};
	}
	seen.layout = layout;
	expected.layout = {
		320: { perRow: [1, 1, 1, 1], down: 12, across: null },
		639: { perRow: [1, 1, 1, 1], down: 12, across: null },
		640: { perRow: [2, 2], down: 12, across: 12 },
		1440: { perRow: [2, 2], down: 12, across: 12 },
	};
	expect(seen, "the type picker").toEqual(expected);
});

test("a tile is chosen by the pointer or by the keyboard: the chosen one has a brand-primary edge on surface-soft, its square brand-primary with a white icon, and the 20 px circle-check-big at its end; the keyboard's focus rings the tile", async ({
	page,
}) => {
	await page.goto(PATH);
	const parts = feedbackParts(page);
	const [white, soft, primary, edge] = await Promise.all(
		["surface-base", "surface-soft", "brand-primary", "border-default"].map((name) =>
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
					fill: style.backgroundColor,
					square: [getComputedStyle(square).backgroundColor, getComputedStyle(square).color],
					mark:
						mark && getComputedStyle(mark).display !== "none"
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
					ring: style.outlineStyle === "none" ? "none" : [style.outlineStyle, style.outlineWidth],
				};
			}),
		);
	const resting = { edge, fill: white, square: [soft, primary], mark: null, ring: "none" };
	const chosen = (ring: boolean) => ({
		edge: primary,
		fill: soft,
		square: [primary, white],
		mark: [20, 20, true],
		ring: ring ? ["solid", "3px"] : "none",
	});
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};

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
	expect(seen, "the tiles chosen").toEqual(expected);
});

test("the fields: the details 7 rows with the static ไม่เกิน 3,000 ตัวอักษร at their end, the name, telephone and email optional, marked (ไม่บังคับ) in text-secondary, with their autocomplete and input types, in two columns from 640 px; each field 52 px high, radius 14, a 1.5 px border-input edge, its label semibold at label size; the replying sentence and the privacy notice with its link, then ส่งเรื่อง, a 52 px brand-primary pill with the 20 px send, the card's width below 640 px", async ({
	page,
}) => {
	await page.goto(PATH);
	const parts = feedbackParts(page);
	const [white, primary, secondary, input] = await Promise.all(
		["surface-base", "brand-primary", "text-secondary", "border-input"].map((name) =>
			tokenColor(page, name),
		),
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
	expected.labels = [1, 2, 3, 4].map(() => ["14px", "600"]);
	const [details, hintBox] = await Promise.all([
		boxOf(parts.details, "the details"),
		boxOf(hint, "the hint"),
	]);
	seen.hint = {
		colour: (await textStyle(hint)).colour,
		atEnd: Math.round(details.x + details.width - hintBox.x - hintBox.width),
		under: hintBox.y > bottomOf(details),
	};
	expected.hint = { colour: secondary, atEnd: 0, under: true };
	seen.reply = {
		colour: (await textStyle(reply)).colour,
		icon: await sizeOf(reply.locator("xpath=..").locator("svg.lucide-info")),
	};
	expected.reply = { colour: secondary, icon: [16, 16] };
	await expect(privacy).toHaveText(PRIVACY_NOTICE);
	seen.privacy = {
		link: await privacy.getByRole("link", { name: "นโยบายความเป็นส่วนตัว" }).getAttribute("href"),
		icon: await sizeOf(privacy.locator("xpath=..").locator("svg.lucide-lock")),
	};
	expected.privacy = { link: "/pages/privacy", icon: [16, 16] };
	seen.button = {
		...(await pillStyle(parts.submit)),
		send: await sizeOf(parts.submit.locator("svg.lucide-send")),
		height: Math.round((await boxOf(parts.submit, "ส่งเรื่อง")).height),
	};
	expected.button = {
		fill: primary,
		colour: white,
		type: ["16px", "26px", "600"],
		edge: "0px",
		send: [20, 20],
		height: 52,
	};
	const layout: Record<number, unknown> = {};
	for (const width of [320, 639, 640, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const card = await boxOf(parts.card, "the card");
		const inside = width >= 640 ? 32 : 20;
		layout[width] = {
			// The honeypot (#514) is an input no one sees, outside the grid.
			perRow: await itemsPerRow(
				parts.card.locator(`input:not([type=radio]):not([name=${HONEYPOT}])`),
			),
			buttonFull:
				Math.round((await boxOf(parts.submit, "ส่งเรื่อง")).width) ===
				Math.round(card.width - 2 * inside),
		};
	}
	seen.layout = layout;
	expected.layout = {
		320: { perRow: [1, 1, 1], buttonFull: true },
		639: { perRow: [1, 1, 1], buttonFull: true },
		640: { perRow: [2, 1], buttonFull: false },
		1440: { perRow: [2, 1], buttonFull: false },
	};
	expect(seen, "the fields and the button").toEqual(expected);
});

test("ติดต่อทางอื่น follows the card with Office Contact's rows in the order โทรศัพท์, เวลาทำการ, ยื่นเรื่องที่สำนักงาน with เปิดแผนที่, อีเมล, each only while it is set, in one column below 640 px and two from 640 px; its H2 is at H3 size; with nothing set there is no section", async ({
	page,
}) => {
	const values = syntheticOfficeContact();
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	await withOfficeContact(admin, values, {}, async () => {
		await page.goto(PATH);
		const parts = feedbackParts(page);
		seen.terms = await parts.other.getByRole("term").allInnerTexts();
		expected.terms = [...OTHER_ROWS];
		seen.heading = (await textStyle(parts.other.getByRole("heading", { level: 2 }))).size;
		expected.heading = 24;
		seen.links = {
			telephone: await parts.other.getByRole("link", { name: "054 591 234" }).getAttribute("href"),
			map: await parts.other.getByRole("link", { name: /เปิดแผนที่/ }).count(),
			email: await parts.other.getByRole("link", { name: String(values.email) }).count(),
		};
		expected.links = { telephone: "tel:054591234", map: 1, email: 1 };
		const layout: Record<number, unknown> = {};
		for (const width of [320, 639, 640, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			layout[width] = {
				perRow: await itemsPerRow(parts.other.locator("dl > div")),
				underCard: Math.round(
					(await boxOf(parts.other, "ติดต่อทางอื่น")).y -
						bottomOf(await boxOf(parts.card, "the card")),
				),
			};
		}
		seen.layout = layout;
		expected.layout = {
			320: { perRow: [1, 1, 1, 1], underCard: 48 },
			639: { perRow: [1, 1, 1, 1], underCard: 48 },
			640: { perRow: [2, 2], underCard: 48 },
			1440: { perRow: [2, 2], underCard: 48 },
		};
	});
	await withOfficeContact(admin, { email: values.email }, {}, async () => {
		await page.goto(PATH);
		seen.emailAlone = await feedbackParts(page).other.getByRole("term").allInnerTexts();
		expected.emailAlone = ["อีเมล"];
	});
	await withOfficeContact(admin, {}, {}, async () => {
		const response = await page.goto(PATH);
		seen.none = { status: response?.status(), other: await feedbackParts(page).other.count() };
		expected.none = { status: 200, other: 0 };
	});
	expect(seen, "ติดต่อทางอื่น").toEqual(expected);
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
	const refused = (message: string) => ({ invalid: "true", message, colour: error, under: true });
	const accepted = { invalid: null, message: null, colour: null, under: null };
	const [input, soft, plainEdge] = await Promise.all([
		tokenColor(page, "border-input"),
		tokenColor(page, "status-error-soft"),
		tokenColor(page, "border-default"),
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
			words: await summary.locator("p").allTextContents(),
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
		words: REFUSED_SUMMARY,
	};
	expected.first = {
		url: PATH,
		radios: TYPES.map(() => refused(REFUSALS.type)),
		details: refused(REFUSALS.empty),
		email: refused(REFUSALS.email),
		name: accepted,
		values: ["   ", "ชื่อสังเคราะห์", "000 000 0000", "no-address"],
		sent: 0,
		signal: refusedSignal,
		edges: { tiles: TYPES.map(() => error), details: error, email: error, name: input },
	};

	await parts.tiles.nth(3).click();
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
		details: refused(REFUSALS.long),
		radios: TYPES.map(() => accepted),
		checked: [false, false, false, true],
		kept: true,
		email: "name@example.com",
		signal: refusedSignal,
		edges: {
			tiles: [plainEdge, plainEdge, plainEdge, await tokenColor(page, "brand-primary")],
			details: error,
			email: input,
		},
	};
	expect(seen, "the refused states").toEqual(expected);
});

test("a sent Feedback answers with its Reference number in a card over the field's edge: the 24 px circle-check-big and ส่งเรื่องเรียบร้อยแล้ว, เลขอ้างอิงของคุณ in text-secondary, the number bold in brand-dark at H2 size from 640 px and H3 below, on one line at 320 px, the keeping sentence, the handling sentence in a surface-soft pill, 1 วันทำการ joined, and กลับหน้าติดต่อเรา to /contact; the copy button beside the number where the line holds both and under it where not, at 320 px for every number; no form, no pill on the field", async ({
	page,
}) => {
	await page.goto(PATH);
	await sendValid(page);
	const parts = feedbackParts(page);
	const number = parts.sent.getByText(REFERENCE_NUMBER);
	await expect(number).toHaveText(REFERENCE_NUMBER);
	const [soft, dark, secondary, primary] = await Promise.all(
		["surface-soft", "brand-dark", "text-secondary", "brand-primary"].map((name) =>
			tokenColor(page, name),
		),
	);
	const back = parts.sent.getByRole("link", { name: "กลับหน้าติดต่อเรา" });
	const heading = parts.sent.getByRole("heading", { level: 2, name: "ส่งเรื่องเรียบร้อยแล้ว" });
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	seen.parts = {
		url: new URL(page.url()).pathname,
		heading: await heading.count(),
		check: await sizeOf(parts.sent.locator("svg.lucide-circle-check-big")),
		caption: (await textStyle(parts.sent.getByText("เลขอ้างอิงของคุณ", { exact: true }))).colour,
		keep: await parts.sent.getByText(KEEP_SENTENCE, { exact: true }).count(),
		pill: await parts.sent
			.getByText(HANDLING, { exact: true })
			.locator("xpath=..")
			.evaluate((pill) => [
				getComputedStyle(pill).backgroundColor,
				pill.textContent?.trim().endsWith("1\u00a0วันทำการ"),
			]),
		back: [await back.getAttribute("href"), await sizeOf(back.locator("svg.lucide-arrow-right"))],
		copy: await parts.sent.getByRole("button", { name: "คัดลอก", exact: true }).count(),
		form: await parts.card.count(),
		fieldPill: await parts.pill.count(),
		other: await parts.other.count(),
		number: await number.evaluate((element) => {
			const style = getComputedStyle(element);
			return [style.fontWeight, style.color, element.getAttribute("translate")];
		}),
	};
	expected.parts = {
		url: PATH,
		heading: 1,
		check: [24, 24],
		caption: secondary,
		keep: 1,
		pill: [soft, true],
		back: ["/contact", [16, 16]],
		copy: 1,
		form: 0,
		fieldPill: 0,
		other: 0,
		// A browser's translation leaves the number as it is (#513's gate).
		number: ["700", dark, "no"],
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
		const box = await boxOf(number, `the Reference number at ${width} px`);
		// Beside: the button starts on the number's line, 12 px after it; under: 12 px below it, at
		// its start. It is beside where the card's line holds the number, the 12 px and the button,
		// and under where not (Product Owner, #515 comment 7577911855, item 4): a random number's
		// letters move that width, so at 375 px the narrowest numbers fit (DESIGN.md §9.12).
		const room = await parts.sent.evaluate((card) => {
			const style = getComputedStyle(card);
			return (
				card.clientWidth -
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
			fits: box.width + 12 + buttonWidth <= room,
			place:
				y < bottomOf(box)
					? ["beside", Math.round(x - (box.x + box.width))]
					: ["under", Math.round(y - bottomOf(box)), Math.round(x - box.x)],
		}));
		sizes[width] = {
			size: style.size,
			lines,
			copy,
			edge: Math.round(
				(await fieldEdge(parts.field, `at ${width} px`)) -
					(await boxOf(parts.sent, `the sent card at ${width} px`)).y,
			),
		};
	}
	seen.sizes = sizes;
	// The fit with the narrowest and the widest letters of the number's alphabet in its place,
	// eight J's and eight W's: under at 320 px for both, beside at 639 px for both, and at 375 px
	// the two sides of the edge, J's beside and W's under.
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
	for (const width of [320, 375, 639]) {
		await page.setViewportSize({ width, height: 900 });
		letters[width] = { J: await placeOf("J"), W: await placeOf("W") };
	}
	seen.letters = letters;
	expected.letters = {
		320: { J: ["under"], W: ["under"] },
		375: { J: ["beside"], W: ["under"] },
		639: { J: ["beside"], W: ["beside"] },
	};
	const under = { fits: false, place: ["under", 12, 0] };
	const beside = { fits: true, place: ["beside", 12] };
	// At 375 px only the narrowest numbers fit beside; every number fits at 639 px and up, none at
	// 320.
	const at375 = (sizes[375] as { copy: { fits: boolean }[] }).copy[0]?.fits ? beside : under;
	expected.sizes = {
		320: { size: 24, lines: 1, copy: [under], edge: 64 },
		375: { size: 24, lines: 1, copy: [at375], edge: 64 },
		639: { size: 24, lines: 1, copy: [beside], edge: 64 },
		640: { size: 34, lines: 1, copy: [beside], edge: 88 },
		1440: { size: 34, lines: 1, copy: [beside], edge: 88 },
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

	test("it is the outlined pill of กลับหน้าติดต่อเรา: white, a border-input edge, brand-primary words, semibold, 44 px high at least, surface-soft under the pointer, the 20 px copy before คัดลอก; the keyboard's focus rings it", async ({
		page,
	}) => {
		const { sent, button } = await sentWithCopy(page);
		const back = sent.getByRole("link", { name: "กลับหน้าติดต่อเรา" });
		const [white, soft, primary, input] = await Promise.all(
			["surface-base", "surface-soft", "brand-primary", "border-input"].map((name) =>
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
		const [backLook] = await looks(back);
		const seen: Record<string, unknown> = {};
		const expected: Record<string, unknown> = {};
		seen.look = await looks(button);
		expected.look = [
			{
				fill: white,
				edge: ["1px", input],
				words: [primary, "600", backLook?.words[2]],
				radius: "999px",
				tall: true,
			},
		];
		// The back link beside it in the card has the same look (Product Owner, #515 comment
		// 7577911855, item 3).
		seen.back = [backLook];
		expected.back = expected.look;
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
		seen.hover = (await looks(button)).map((look) => look.fill);
		expected.hover = [soft];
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

test("/contact/feedback moves only when motion is allowed: the heading block and then the lead rise in while the breadcrumb, the handling pill, the card and ติดต่อทางอื่น show at once; with reduced motion preferred, and on paper, nothing moves", async ({
	page,
}) => {
	await withOfficeContact(admin, syntheticOfficeContact(), {}, async () => {
		const parts = feedbackParts(page);
		const atOnce: Array<[string, Locator]> = [
			["the breadcrumb", parts.breadcrumb],
			["the handling pill", parts.pill],
			["the card", parts.card],
			["ติดต่อทางอื่น", parts.other],
		];
		const { seen, expected } = await readHeaderMotion(
			page,
			PATH,
			[
				["the H1", parts.title],
				["the lead", parts.lead, 0.1],
			],
			atOnce,
			[["the field", parts.field], ["the H1", parts.title], ...atOnce],
			false,
		);
		expect(seen, "the motion, and nothing moving without it").toEqual(expected);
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
		const html = await response.text();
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
				["the handling pill", parts.pill],
				["the card", parts.card],
				["ติดต่อทางอื่น", parts.other],
			]);
			expect(whole.seen, "the page whole without JavaScript").toEqual(whole.expected);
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
				buttons: await parts.sent.getByRole("button").count(),
				hidden: await parts.sent
					.locator("button")
					.evaluateAll((buttons) => buttons.map((button) => getComputedStyle(button).display)),
				userSelect: await number.evaluate((element) => getComputedStyle(element).userSelect),
				selection: await page.evaluate(() => getSelection()?.toString().trim()),
			};
			expect(seen, "the sent state without JavaScript").toEqual({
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
		test(`axe reports no WCAG 2.2 AA violation and focus stays visible on ${PATH} at ${viewport.width} px, in the form, the refused and the sent states`, async ({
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
				await page.goto(PATH);
				await sendValid(page);
				await expect(parts.sent).toBeVisible();
				await expectNoAxeViolations(page, label("sent"));
				await expectVisibleFocusOnEveryStop(page, label("sent"));
			});
		});
	}

	test(`${PATH} does not scroll sideways and cuts no text off at 375 and 320 px in the form, the refused state with 3,000 characters of details and a long email, and the sent state`, async ({
		page,
	}) => {
		await withOfficeContact(admin, syntheticOfficeContact(), {}, async () => {
			for (const viewport of [PHONE_VIEWPORT, MOBILE_VIEWPORT]) {
				await page.setViewportSize(viewport);
				const label = (state: string) => `${PATH} ${state} at ${viewport.width} px`;
				await page.goto(PATH);
				await expectNoHorizontalScroll(page, label("form"));
				await expectNoTextCutOff(page, label("form"));
				const parts = feedbackParts(page);
				await parts.details.fill("ก".repeat(3000));
				await parts.name.fill("ชื่อสังเคราะห์ที่ยาวมากเป็นพิเศษสำหรับการทดสอบการตัดบรรทัด");
				await parts.email.fill(`songhealth-district-public-health-office-${crypto.randomUUID()}`);
				await parts.submit.click();
				await page.waitForLoadState("load");
				await expect(parts.email).toHaveAttribute("aria-invalid", "true");
				await expectNoHorizontalScroll(page, label("refused"));
				await expectNoTextCutOff(page, label("refused"));
				await page.goto(PATH);
				await sendValid(page, "ก".repeat(3000));
				await expect(parts.sent).toBeVisible();
				await expectNoHorizontalScroll(page, label("sent"));
				await expectNoTextCutOff(page, label("sent"));
			}
		});
	});
});
