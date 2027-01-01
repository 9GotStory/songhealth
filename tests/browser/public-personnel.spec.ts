// The Personnel page (#61; spec #51 "Public reads" (About), `03` §5, GLOSSARY Personnel).
//
// /about/personnel lists the publicly visible Personnel by organizational unit: the units holding a
// visible leader first, by their lowest Leadership order with ties in Thai order, then the others
// in Thai order (#511); each unit's leaders first, ascending, then its people by name. Each person
// shows their profile image, prefix and name, and position. Personnel is non-routable, so nothing
// links to a per-person address, and a person with `public_visible` off or unset does not appear.
// /about/leadership is read in public-about.spec.ts.
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness (third-party request guard, axe with the WCAG 2.2 AA tag set, desktop and 320 px
// widths). Fixtures are synthetic Personnel made through the native API the way the Admin makes
// them, and removed afterwards. Units and names carry the synthetic mark and a per-test ending, so
// the runtime's own Personnel (the demo dataset's, the Product Owner's) never change what the
// assertions read. The empty state needs none of the runtime's own Personnel visible, so that test
// borrows them (public.helpers.ts borrowPersonnel).
//
// The page opens on the About pages' light hero with the six pages as chips, which
// public-about.spec.ts reads on each of the six (Feature 021 #712). Under it stands a white panel
// per unit, with the unit's name, its count and its people as person cards (#713; public.helpers.ts
// personCardLook).
//
// Thai order puts a leading vowel by the consonant after it: เกด before ขวัญ, เกษตร before ขนส่ง.
// Code point order reverses both, so the fixtures tell the two apart.

import type { Locator, Page } from "@playwright/test";

import {
	createSyntheticPerson,
	deleteMedia,
	devAdminActor,
	publishEntryAt,
	removeSuiteFixtures,
	SYNTHETIC_FIXTURE_MARK,
	uploadSyntheticMedia,
	type CmsActor,
	type DraftFixture,
} from "./cms.helpers";
import {
	aboutChips,
	BorrowedEntries,
	borrowPersonnel,
	boxOf,
	DESKTOP_VIEWPORT,
	edgesUnderForcedColours,
	emptyStateAsSpecified,
	emptyStateShown,
	entersAfter,
	expect,
	expectAboutSubpage,
	expectAccessibleAtEachWidth,
	expectNoHorizontalScroll,
	expectSiteNotFound,
	expectTextsWhole,
	fluid,
	HERO_WIDTHS,
	itemPageMotion,
	itemsPerRow,
	listedItem,
	COMMON_NAMES,
	LONG_PERSON,
	namesCutInside,
	OFF_CENTRE_CROP,
	OFF_CENTRE_FOCAL_POINT,
	ownTitles,
	pageDrawn,
	personAsSpecified,
	personCardAsSpecified,
	personCardLook,
	personShown,
	roundsOf,
	sectionAround,
	shownBox,
	shownOpacity,
	shownWhole,
	siteTitleParts,
	test,
	testAccessibilityAndReflow,
	tokenColor,
	tokenShadow,
	withLargeText,
} from "./public.helpers";

const PERSONNEL = {
	path: "/about/personnel",
	title: "บุคลากร",
	lead: "บุคลากรของสำนักงานสาธารณสุขอำเภอสอง แยกตามหน่วยงาน",
} as const;

/** The heading of the Personnel whose unit is not set. */
const NO_UNIT = "ไม่ระบุหน่วยงาน";

let admin: CmsActor;

const borrowed = new BorrowedEntries();

/** A text unique to this test run, marked synthetic: `${mark} ${words} ${ending}`. */
const marked = (words: string, ending: string) => `${SYNTHETIC_FIXTURE_MARK} ${words} ${ending}`;

/** A synthetic, publicly visible Personnel draft named `${mark} ${name} ${ending}`. */
const createPerson = (name: string, data?: Record<string, unknown>) =>
	createSyntheticPerson(admin, name, data);

async function publish(...people: DraftFixture[]): Promise<void> {
	for (const person of people) {
		await publishEntryAt(admin, "personnel", person.id);
	}
}

/** The unit headings /about/personnel shows, in order. */
async function unitHeadings(page: Page): Promise<string[]> {
	return (await page.getByRole("main").getByRole("heading", { level: 2 }).allTextContents()).map(
		(text) => text.trim(),
	);
}

/** The section of /about/personnel for `unit`. */
function unitSection(page: Page, unit: string) {
	return page.getByRole("main").getByRole("region", { name: unit, exact: true });
}

/** The names a unit's section shows, in order. */
async function namesIn(page: Page, unit: string): Promise<string[]> {
	return (
		await unitSection(page, unit).getByRole("article").getByRole("heading").allTextContents()
	).map((text) => text.trim());
}

/** What of a page's hero shows at once as it opens. */
const heroWords = (page: Page) => [
	page.getByRole("heading", { level: 1 }),
	page.getByRole("main").getByTestId("page-hero").locator("h1 ~ p"),
	aboutChips(page),
];

/** Fail unless the page is the About sub-page `title` at `path`, headed and titled `title`. */
async function expectPersonnelPage(page: Page, path: string, title: string): Promise<void> {
	const { siteTitle, separator } = await siteTitleParts(admin);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
	await expect(page).toHaveTitle(`${title}${separator}${siteTitle}`);
	await expectAboutSubpage(page, path, title);
}

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
});

test.afterEach(async () => {
	await borrowed.giveBack(admin);
});

test.afterAll(() => removeSuiteFixtures(admin));

test("while no publicly visible Personnel is published, ยังไม่มีข้อมูลบุคลากร shows in the empty state's card with the people, under the six chips, at once with motion allowed, and keeps an edge under forced colours", async ({
	page,
}) => {
	await borrowPersonnel(admin, borrowed);
	await publish(await createPerson("ซ่อน", { public_visible: false, leadership_order: 1 }));
	const response = await page.goto(PERSONNEL.path);
	expect(response?.status(), `GET ${PERSONNEL.path}`).toBe(200);
	await expectPersonnelPage(page, PERSONNEL.path, PERSONNEL.title);
	await expectAccessibleAtEachWidth(page, `${PERSONNEL.path} empty`);
	const main = page.getByRole("main");
	const message = main.getByTestId("empty-panel");
	const seen: Record<string, unknown> = {
		cards: await main.getByRole("article").count(),
		chips: await aboutChips(page).getByRole("link").count(),
		empty: await emptyStateShown(message, main.getByTestId("page-hero")),
		edge: await edgesUnderForcedColours(page, [message]),
	};
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(PERSONNEL.path);
	seen.enters = (await message.count()) === 1 && (await entersAfter(message));
	expect(seen).toEqual({
		cards: 0,
		chips: 6,
		empty: await emptyStateAsSpecified(page, "ยังไม่มีข้อมูลบุคลากร", "people"),
		edge: [true],
		enters: -1,
	});
});

test("/about/personnel puts the units holding a visible leader first, by their lowest Leadership order with ties in Thai order, then the other units in Thai order, each unit's leaders first then its people by name, the Personnel without a unit last though one leads", async ({
	page,
}) => {
	// The fixtures' units sort เกษตร, ขนส่ง, คลัง, ลับ, อนามัย in Thai order; only #511's rule puts
	// อนามัย first and คลัง before เกษตร.
	const run = crypto.randomUUID().slice(0, 6);
	const [farming, transport, treasury, secret, health, hiddenOnlyUnit] = [
		"เกษตร",
		"ขนส่ง",
		"คลัง",
		"ลับ",
		"อนามัย",
		"ปิด",
	].map((word) => marked(`หน่วย${word}`, run));
	const healthChief = await createPerson("สมหญิง", {
		organizational_unit: health,
		leadership_order: 1,
	});
	// The page reads the newest first (EmDash 1.1.0's default order, created_at DESC:
	// node_modules/emdash/src/loader.ts buildOrderByClause), so each tie reaches the rule in the
	// order it must overturn: กมล is made before ขจร, and คลัง's บุญ, made after ขนส่ง's people,
	// brings คลัง first.
	const orn = await createPerson("อร", { organizational_unit: treasury, leadership_order: 2 });
	const kamon = await createPerson("กมล", { organizational_unit: treasury, leadership_order: 6 });
	const khajon = await createPerson("ขจร", { organizational_unit: treasury, leadership_order: 6 });
	const khwan = await createPerson("ขวัญ", { organizational_unit: transport, leadership_order: 2 });
	const ked = await createPerson("เกด", { organizational_unit: transport });
	const boon = await createPerson("บุญ", { organizational_unit: treasury });
	const hidden = await createPerson("ซ่อน", {
		organizational_unit: treasury,
		public_visible: false,
	});
	const farmer = await createPerson("สมชาย", { organizational_unit: farming });
	const draft = await createPerson("ร่าง", { organizational_unit: farming, leadership_order: 1 });
	const secretStaff = await createPerson("สมศักดิ์", { organizational_unit: secret });
	const secretLeader = await createPerson("ลับ", {
		organizational_unit: secret,
		leadership_order: 1,
		public_visible: false,
	});
	const hiddenOnly = await createPerson("ปิด", {
		organizational_unit: hiddenOnlyUnit,
		public_visible: false,
	});
	const noUnit = await createPerson("ไร้สังกัด", { leadership_order: 1 });
	await publish(
		healthChief,
		orn,
		khajon,
		kamon,
		khwan,
		ked,
		boon,
		hidden,
		farmer,
		secretStaff,
		secretLeader,
		hiddenOnly,
		noUnit,
	);

	const response = await page.goto(PERSONNEL.path);
	expect(response?.status(), `GET ${PERSONNEL.path}`).toBe(200);
	await expectPersonnelPage(page, PERSONNEL.path, PERSONNEL.title);
	await expect(page.getByRole("main").getByText(hidden.title)).toHaveCount(0);
	await expect(page.getByRole("main").getByText(secretLeader.title)).toHaveCount(0);
	await expect(page.getByRole("main").getByText(draft.title)).toHaveCount(0);
	const units = await unitHeadings(page);
	const seen = {
		units: units.filter((unit) => unit.endsWith(run)),
		[health]: await namesIn(page, health),
		[transport]: await namesIn(page, transport),
		[treasury]: await namesIn(page, treasury),
		[farming]: await namesIn(page, farming),
		[secret]: await namesIn(page, secret),
		last: units.at(-1),
		[NO_UNIT]: ownTitles(await namesIn(page, NO_UNIT), [noUnit]),
	};
	expect(seen, "the units' order and each unit's people").toEqual({
		// อนามัย leads at order 1; ขนส่ง and คลัง tie at order 2 and go in Thai order; a draft's or a
		// hidden person's order lifts no unit; no unit whose only person is hidden.
		units: [health, transport, treasury, farming, secret],
		[health]: [healthChief.title],
		// The leader first, then by name: เกด before ขวัญ by name alone.
		[transport]: [khwan.title, ked.title],
		// Leaders ascending, the tie at 6 by name, then the rest by name: กมล before อร by name alone;
		// a hidden person is not listed.
		[treasury]: [orn.title, kamon.title, khajon.title, boon.title],
		[farming]: [farmer.title],
		[secret]: [secretStaff.title],
		last: NO_UNIT,
		[NO_UNIT]: [noUnit.title],
	});
});

test("each person shows their picture, cropped around its top or its focal point, the prefix and name as an H3 and the position, and the tile with a person mark, hidden from assistive technology, without a picture or once it is deleted; a part that is not set leaves nothing, a card leaves out the unit its panel names and the public contact, and nothing links to a per-person address", async ({
	page,
}) => {
	await borrowPersonnel(admin, borrowed);
	const run = crypto.randomUUID().slice(0, 6);
	const unit = marked("หน่วยบริหาร", run);
	const position = marked("นักวิชาการสาธารณสุข", run);
	const [media, goneMedia] = [await uploadSyntheticMedia(admin), await uploadSyntheticMedia(admin)];
	const whole = await createPerson("กมล", {
		prefix: "นาย",
		profile_image: { id: media.mediaId },
		current_assignment: position,
		organizational_unit: unit,
		public_contact: marked("โทร 000-000-0000", run),
	});
	const focused = await createPerson("ขจร", {
		profile_image: { id: media.mediaId, ...OFF_CENTRE_FOCAL_POINT },
		current_assignment: position,
		organizational_unit: unit,
	});
	const plain = await createPerson("คมสัน", {
		current_assignment: position,
		organizational_unit: unit,
		public_contact: marked("อีเมล", run),
	});
	const gone = await createPerson("งามตา", {
		profile_image: { id: goneMedia.mediaId },
		organizational_unit: unit,
	});
	await publish(whole, focused, plain, gone);
	const removed = await deleteMedia(admin, goneMedia.mediaId!);
	expect(removed.ok, "deleting the media item").toBe(true);
	await expectSiteNotFound(page, `/personnel/${whole.slug}`, "a per-person address");

	await page.goto(PERSONNEL.path);
	const cards = await unitSection(page, unit).getByRole("article").all();
	const seen = {
		addresses: await page.locator('a[href*="/personnel/"]').count(),
		people: await Promise.all(cards.map(personShown)),
	};
	expect(seen).toEqual({
		addresses: 0,
		people: [
			personAsSpecified("h3", [whole.title, position], "50% 0%"),
			personAsSpecified("h3", [focused.title, position], OFF_CENTRE_CROP),
			personAsSpecified("h3", [plain.title, position], undefined),
			personAsSpecified("h3", [gone.title], undefined),
		],
	});
});

/**
 * How many of a unit's `count` people sit in each row of its panel at `width`: three to a row from
 * 1,024 px, two from 640 px and one below.
 */
function rowsOf(count: number, width: number): number[] {
	const across = width >= 1024 ? 3 : width >= 640 ? 2 : 1;
	return Array.from({ length: Math.ceil(count / across) }, (_, row) =>
		Math.min(across, count - row * across),
	);
}

/** The units' panels on /about/personnel, in order, and the block that holds them. */
function unitPanels(page: Page) {
	const panels = page.getByRole("main").getByRole("region");
	return { panels, block: panels.first().locator("xpath=..") };
}

/** The head of a unit's panel: its name and its count. */
const panelHead = (panel: Locator) => panel.getByRole("heading", { level: 2 }).locator("xpath=..");

/**
 * Where the panels for `units` lie as the page is laid out now: the room between two panels, and in
 * each panel its people's names, its count's words and where they stand by the unit's name, the
 * rows its people sit in, how far under its head the first row starts, the room between two cards
 * across and down ("none" where there is no such pair), how many cards are not as wide as a column
 * of `across` is, and how many are lower than another in their row.
 */
async function panelsLayout(page: Page, units: string[], across: number) {
	const apart: number[] = [];
	const panels: Record<string, unknown> = {};
	let above: { y: number; height: number } | undefined;
	for (const unit of units) {
		const panel = unitSection(page, unit);
		const box = await boxOf(panel, unit);
		if (above) apart.push(Math.round(box.y - (above.y + above.height)));
		above = box;
		const people = panel.getByRole("listitem").getByRole("article");
		const boxes = await people.evaluateAll((elements) =>
			elements.map((element) => {
				const { x, y, width, height, bottom } = element.getBoundingClientRect();
				return { x, y, width, height, bottom };
			}),
		);
		const tops = [...new Set(boxes.map(({ y }) => Math.round(y)))];
		const secondRow = boxes.find(({ y }) => Math.round(y) === tops[1]);
		const firstRow = boxes.filter(({ y }) => Math.round(y) === tops[0]);
		const head = panelHead(panel);
		const headBox = await boxOf(head, `${unit}: the head`);
		const [name, count] = [head.getByRole("heading"), head.locator(":scope > p")];
		const [nameBox, countBox] = [await boxOf(name, "the unit's name"), await shownBox(count)];
		const right = headBox.x + headBox.width;
		const column = (headBox.width - (across - 1) * 16) / across;
		panels[unit] = {
			names: (await panel.getByRole("heading", { level: 3 }).allTextContents()).map((text) =>
				text.trim(),
			),
			count: (await count.allInnerTexts()).join(),
			counted:
				countBox &&
				(countBox.y >= nameBox.y + nameBox.height
					? ["under", Math.round(countBox.y - nameBox.y - nameBox.height)]
					: ["beside", Math.round(right - countBox.x - countBox.width)]),
			rows: await itemsPerRow(people),
			underHead: Math.round(boxes[0].y - (headBox.y + headBox.height)),
			across:
				firstRow.length > 1
					? Math.round(firstRow[1].x - (firstRow[0].x + firstRow[0].width))
					: "none",
			down: secondRow
				? Math.round(secondRow.y - Math.max(...firstRow.map(({ bottom }) => bottom)))
				: "none",
			offColumn: boxes.filter(({ width }) => Math.abs(width - column) > 1).length,
			uneven: boxes.filter(({ y, height }) =>
				boxes.some((other) => Math.abs(other.y - y) < 1 && Math.abs(other.height - height) > 1),
			).length,
		};
	}
	return { apart, panels };
}

test("the page shows a panel per unit, the units without Leadership in Thai order, 24 px apart, each with its count, at the right of a short name and 4 px under a long one, and its people as H3s by name, one to a row below 640 px, two from 640 px and three from 1,024 px, 16 px apart and under the panel's head, one alone as wide as any and those of a row as high, at one, two and four people; a hidden person is not counted, a unit whose only person is hidden has no panel, and nothing passes the window", async ({
	page,
}) => {
	test.setTimeout(240_000);
	await borrowPersonnel(admin, borrowed);
	const run = crypto.randomUUID().slice(0, 6);
	// The first unit's name is short; the others are the suites' longest, with the longest person's
	// name and position. Their letters keep the units' Thai order.
	const units = [
		`ก${run}`,
		...["ข", "ค"].map((letter) => `${letter}${LONG_PERSON.unit.repeat(3)}${run}`),
	];
	const counts = [1, 2, 4];
	const people: DraftFixture[][] = [];
	for (const [index, count] of counts.entries()) {
		const unitPeople: DraftFixture[] = [];
		for (const letter of "กขคง".slice(0, count)) {
			unitPeople.push(
				await createPerson(`${LONG_PERSON.name}${letter}`, {
					organizational_unit: units[index],
					// The second of a unit is short beside the long first.
					...(letter === "ข" ? {} : { current_assignment: marked(LONG_PERSON.position, run) }),
				}),
			);
		}
		people.push(unitPeople);
	}
	await publish(
		...people.flat(),
		await createPerson("ซ่อน", { organizational_unit: `ง${run}`, public_visible: false }),
		await createPerson("ซ่อนในหน่วย", { organizational_unit: units[1], public_visible: false }),
	);
	await page.goto(PERSONNEL.path);
	expect(
		await unitHeadings(page),
		"a panel per unit, the units without Leadership in Thai order",
	).toEqual(units);

	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		await expectNoHorizontalScroll(page, `${PERSONNEL.path} at ${width} px`);
		seen[`at ${width}`] = await panelsLayout(page, units, rowsOf(3, width)[0]);
		expected[`at ${width}`] = {
			apart: [24, 24],
			panels: Object.fromEntries(
				units.map((unit, index) => {
					const rows = rowsOf(counts[index], width);
					return [
						unit,
						{
							names: people[index].map(({ title }) => title),
							count: `${counts[index]} คน`,
							counted: index === 0 ? ["beside", 0] : ["under", 4],
							rows,
							underHead: 16,
							across: rows[0] > 1 ? 16 : "none",
							down: rows.length > 1 ? 16 : "none",
							offColumn: 0,
							uneven: 0,
						},
					];
				}),
			),
		};
	}
	expect(seen, "the panels and their rows by count").toEqual(expected);
});

/**
 * A unit's panel as the page is laid out now: its surface and padding, the styles of its name and
 * its count, whether the two stand on one line of text, and what its head holds beside them.
 */
function panelLook(panel: Locator) {
	return panel.evaluate((element) => {
		const style = getComputedStyle(element);
		const name = element.querySelector("h2")!;
		const head = name.parentElement!;
		const count = head.querySelector(":scope > p");
		const text = (part: Element | null) => {
			if (!part) return "none";
			const { fontSize, fontWeight, color, fontFamily } = getComputedStyle(part);
			return [/^"?(Mitr|Anuphan)/.exec(fontFamily)?.[1], fontSize, fontWeight, color];
		};
		const own = element.getBoundingClientRect();
		const box = head.getBoundingClientRect();
		// A box without a height stands on its line's baseline.
		const baseline = (part: Element | null) => {
			const mark = document.createElement("span");
			mark.style.display = "inline-block";
			part?.append(mark);
			const { bottom } = mark.getBoundingClientRect();
			mark.remove();
			return bottom;
		};
		return {
			ground: style.backgroundColor,
			shadow: style.boxShadow,
			radius: style.borderTopLeftRadius,
			edge: style.borderTopWidth,
			padding: [box.left - own.left, box.top - own.top].map(Math.floor),
			name: text(name),
			count: text(count),
			oneLine: Math.abs(baseline(name) - baseline(count)) < 1,
			icons: head.querySelectorAll("svg").length,
			rule: getComputedStyle(head).borderBottomWidth,
		};
	});
}

test("a unit's panel is white with the soft shadow and radius 24 and 18 to 28 px of padding; its head is the unit's name at 20 px and from 1,280 px 22 px and its count at 15 px on the same line of text, with no icon and no rule; a person's card in it takes the page's tint and a line of border-default, radius 24, its picture or tile 84 px wide in a 4:5 frame of radius 16 beside the name at 18 px and the position at 15 px, each centred on the other", async ({
	page,
}) => {
	await borrowPersonnel(admin, borrowed);
	// Short enough for its count to stand beside it at every width.
	const unit = `ก${crypto.randomUUID().slice(0, 6)}`;
	const { mediaId } = await uploadSyntheticMedia(admin);
	const facts = { current_assignment: "ตำแหน่ง", organizational_unit: unit };
	const people = [
		await createPerson("กมล", { ...facts, profile_image: { id: mediaId } }),
		await createPerson("ขจร", facts),
	];
	await publish(...people);
	await page.goto(PERSONNEL.path);
	const panel = unitSection(page, unit);
	const [white, dark, quiet, soft] = [
		await tokenColor(page, "surface-base"),
		await tokenColor(page, "brand-dark"),
		await tokenColor(page, "text-secondary-on-soft"),
		await tokenShadow(page, "soft"),
	];
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		const padding = Math.floor(fluid(width, 18, 0.024, 28));
		seen[`the panel at ${width}`] = await panelLook(panel);
		expected[`the panel at ${width}`] = {
			ground: white,
			shadow: soft,
			radius: "24px",
			edge: "0px",
			padding: [padding, padding],
			name: ["Mitr", width >= 1280 ? "22px" : "20px", "500", dark],
			count: ["Anuphan", "15px", "400", quiet],
			oneLine: true,
			icons: 0,
			rule: "0px",
		};
		for (const [index, picture] of [true, false].entries()) {
			seen[`card ${index + 1} at ${width}`] = await personCardLook(
				listedItem(page, people[index].title),
			);
			expected[`card ${index + 1} at ${width}`] = await personCardAsSpecified(page, width, {
				place: "panel",
				picture,
			});
		}
	}
	expect(seen, "a unit's panel and a person's card").toEqual(expected);
});

test("the units' panels stand on the page's colour, 28 to 56 px under the hero and over the footer, and a panel, a person's card and the tile in it keep an edge under forced colours", async ({
	page,
}) => {
	const person = await createPerson("บุคลากรใต้ส่วนหัว");
	await publish(person);
	await page.goto(PERSONNEL.path);
	const { panels, block } = unitPanels(page);
	const tint = await tokenColor(page, "bg-page");
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const width of HERO_WIDTHS) {
		await page.setViewportSize({ width, height: 900 });
		const room = Math.round(fluid(width, 28, 0.04, 56));
		seen[width] = await sectionAround(block);
		expected[width] = [tint, room, room];
	}
	const card = listedItem(page, person.title);
	seen.edges = await edgesUnderForcedColours(page, [
		panels.first(),
		card,
		card.getByTestId("person-visual"),
	]);
	expected.edges = [true, true, true];
	expect(seen).toEqual(expected);
});

test("with motion allowed the heading, the lead and the chips of /about/personnel show at once and the hand with a heart plays one round while the people stand still; with reduced motion preferred, and on paper, nothing moves", async ({
	page,
}) => {
	await publish(await createPerson("บุคลากรเคลื่อนไหว"));
	const hero = page.getByRole("main").getByTestId("page-hero");
	expect(await itemPageMotion(page, PERSONNEL.path, { hero, parts: heroWords(page) })).toEqual({
		still: [0, []],
		paper: [0, []],
		atOnce: [-1, -1, -1],
		drawings: roundsOf(["care"]),
	});
});

test("with motion allowed each unit's panel on /about/personnel waits below the window and shows as it comes into it", async ({
	page,
}) => {
	test.setTimeout(120_000);
	await borrowPersonnel(admin, borrowed);
	const run = crypto.randomUUID().slice(0, 6);
	for (const letter of ["ก", "ข", "ค"]) {
		await publish(
			await createPerson(`บุคลากรปรากฏ${letter}`, {
				organizational_unit: marked(`หน่วยปรากฏ${letter}`, run),
			}),
		);
	}
	// A window shorter than the hero puts the panels well below it as the page opens.
	const short = { width: 1440, height: 200 };
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.setViewportSize(short);
	await page.goto(PERSONNEL.path);
	await pageDrawn(page);
	const { panels } = unitPanels(page);
	await expect(panels, "a panel per unit").toHaveCount(3);
	const seen: Record<string, number> = {};
	const expected: Record<string, number> = {};
	// Every panel is read before any comes into the window.
	for (const [index, panel] of (await panels.all()).entries()) {
		expect((await boxOf(panel, "a panel")).y, "a panel lies below the window").toBeGreaterThan(
			short.height,
		);
		seen[`panel ${index + 1} below the window`] = await shownOpacity(panel);
		expected[`panel ${index + 1} below the window`] = 0;
	}
	for (const panel of await panels.all()) {
		await panel.scrollIntoViewIfNeeded();
		await expect
			.poll(() => shownOpacity(panel), { message: "a panel in the window shows" })
			.toBe(1);
	}
	expect(seen, "each panel waits below the window").toEqual(expected);
});

test.describe("/about/personnel without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("/about/personnel shows its heading, its lead and its chips, and each unit's panel", async ({
		page,
	}) => {
		await borrowPersonnel(admin, borrowed);
		const run = crypto.randomUUID().slice(0, 6);
		const units = ["ก", "ข"].map((letter) => marked(`หน่วยไม่ใช้สคริปต์${letter}`, run));
		for (const unit of units) {
			await publish(await createPerson("บุคลากรไม่ใช้สคริปต์", { organizational_unit: unit }));
		}
		await page.goto(PERSONNEL.path);
		const seen: Record<string, unknown> = {
			title: (await page.getByRole("heading", { level: 1 }).textContent())?.trim(),
			lead: await shownWhole(page.getByRole("main").getByText(PERSONNEL.lead, { exact: true })),
			chips: await shownWhole(aboutChips(page)),
		};
		const expected: Record<string, unknown> = { title: PERSONNEL.title, lead: true, chips: true };
		for (const unit of units) {
			seen[unit] = await shownWhole(unitSection(page, unit));
			expected[unit] = true;
		}
		expect(seen, "the page without JavaScript").toEqual(expected);
	});
});

test("every text is whole from 320 to 1,440 px with a long name, position and unit, as it is, with SC 1.4.12's spacing and at a text size of 200%, where a card's words go under its picture on a phone; the page never scrolls sideways and no drawing reaches a word", async ({
	page,
	playwright,
	baseURL,
}) => {
	test.setTimeout(150_000);
	const person = await createPerson(LONG_PERSON.name, {
		current_assignment: LONG_PERSON.position,
		organizational_unit: marked(LONG_PERSON.unit, crypto.randomUUID().slice(0, 6)),
	});
	await publish(person);
	await expectTextsWhole({ page, playwright, baseURL }, [PERSONNEL.path]);
	const seen: Record<string, unknown> = {};
	await withLargeText({ playwright, baseURL }, async (large) => {
		await large.goto(PERSONNEL.path);
		for (const width of [1440, 768, 375, 320]) {
			await large.setViewportSize({ width, height: 900 });
			const look = await personCardLook(listedItem(large, person.title));
			seen[width] = typeof look === "string" ? look : [look.words !== "under", look.inside];
		}
	});
	expect(seen, "whether the words stand beside the picture, and inside the card").toEqual({
		1440: [true, true],
		768: [true, true],
		375: [false, true],
		320: [false, true],
	});
});

test("a person's name takes a new line at its spaces: no part of it breaks inside where the card has room for it, at a text size of 200% too", async ({
	page,
	playwright,
	baseURL,
}) => {
	await borrowPersonnel(admin, borrowed);
	const unit = marked("หน่วยงาน", crypto.randomUUID().slice(0, 6));
	for (const name of COMMON_NAMES) {
		await publish(await createPerson(name, { organizational_unit: unit }));
	}
	await page.goto(PERSONNEL.path);
	await expect(unitSection(page, unit).getByRole("article")).toHaveCount(COMMON_NAMES.length);
	expect(
		await namesCutInside(page, [1440, 1280, 1024, 768, 640, 375, 320]),
		"the names cut inside",
	).toEqual([]);
	await withLargeText({ playwright, baseURL }, async (large) => {
		await large.goto(PERSONNEL.path);
		expect(
			await namesCutInside(large, [1440, 768, 375, 320]),
			"the names cut inside at a text size of 200%",
		).toEqual([]);
	});
});

test.describe("accessibility and reflow", () => {
	test.beforeAll(async () => {
		const run = crypto.randomUUID().slice(0, 6);
		const media = await uploadSyntheticMedia(admin);
		expect(media.mediaId, "the synthetic profile image must upload").toBeDefined();
		const unit = marked(LONG_PERSON.unit, run);
		await publish(
			await createPerson("ผู้บริหารทดสอบการเข้าถึง", {
				prefix: "นายแพทย์",
				profile_image: { id: media.mediaId },
				current_assignment: marked("สาธารณสุขอำเภอ", run),
				organizational_unit: unit,
				leadership_order: 1,
			}),
			await createPerson("บุคลากรทดสอบการเข้าถึง", { organizational_unit: unit }),
			await createPerson("บุคลากรไม่ระบุหน่วยงาน"),
		);
	});

	testAccessibilityAndReflow("the Personnel page", () => [PERSONNEL.path]);
});
