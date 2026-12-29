// An Activity's photos (Feature 006 #148; Feature 021 #701; spec #692 "Activities").
//
// An Activity's photos show under the heading ภาพกิจกรรม and their count, on the page's colour, as
// 4:3 thumbnails, two to a row below 640 px and three from it, each a link to its photo's file
// named by its alt text, with its whole caption under it. A set of more than nine folds after its
// first eight below 640 px and its first nine from it, and the rest show while the control under
// them is open, so the control stays under the photos it opens. It reads "ดูรูปทั้งหมด (N รูป)" while
// closed and "ซ่อนรูป M รูป" while open, where N counts the photos the page can show and M those it
// folds at that width. A set of nine or fewer is whole and has no control, and on paper every set
// is. Nothing needs JavaScript, and the control is reached and operated with the keyboard and tells
// assistive technology whether it is expanded.
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness. Its fixtures are synthetic Activities and photos made through the native API and
// removed afterwards: twenty landscape photos, each its own picture with alt text and a caption,
// the first caption longer than two lines at any width. One Activity has the twenty, with a photo
// whose media item was deleted among them, so the page can show twenty; others have the first ten,
// the smallest set that folds, the first nine and the first eight; another has two photos without
// alt text, one with a caption and one without.
//
// Chromium's accessibility tree is read through the DevTools protocol (Playwright 1.63.0
// `newCDPSession`), because Playwright's own role model gives a `<summary>` no role
// (playwright-core 1.63.0 lib/coreBundle.js `kImplicitRoleByTagName`): Chromium exposes it to
// assistive technology as a disclosure that is expanded or collapsed and controls the list of
// photos.
//
// A photo opens over the page in the lightbox (Feature 019 #552; spec #551): the photos are one
// set with the folded ones, a counter says which of how many shows, and the page is where it was
// once it closes. Its fixtures are an Activity with one photo and one with four, whose files are
// what the demo content lacks: a photo larger than the window, one taken with the phone turned,
// and one whose size EmDash could not read, which opens its file and is no part of the set.

import type { Locator, Page } from "@playwright/test";

import { SYNTHETIC_REFERRER } from "../../playwright.config.ts";
import {
	createSyntheticDraft,
	deleteMedia,
	devAdminActor,
	gradientPng,
	nativeItemOf,
	publishEntryAt,
	removeSuiteFixtures,
	setMediaAlt,
	SYNTHETIC_FIXTURE_MARK,
	uploadSyntheticMedia,
	uploadSyntheticPicture,
	type CmsActor,
} from "./cms.helpers";
import {
	expectFocusKeptFromPage,
	drawFingers,
	groundBeside,
	isLibrary,
	isLightboxCode,
	lightboxOf,
	PICTURE_FAILED,
	requestsOf,
	settledBox,
	standing,
} from "./lightbox.helpers";
import {
	boxOf,
	canvasJpeg,
	DESKTOP_VIEWPORT,
	expect,
	expectFocusRingWhole,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	expectStacked,
	expectVisibleFocusOnEveryStop,
	heldBack,
	holdsNoLines,
	itemsPerRow,
	keepsEdge,
	MOBILE_VIEWPORT,
	OFF_CENTRE_CROP,
	OFF_CENTRE_FOCAL_POINT,
	PHONE_VIEWPORT,
	readFocusBelowWindow,
	settled,
	shownBox,
	SHOWN_BY_FOCUS_ALONE,
	shownOpacity,
	test,
	testAccessibilityAndReflow,
	textStyle,
	smallTargets,
	tokenColor,
	unsizedPhoto,
} from "./public.helpers";

/** The control's labels: while the photos are folded, and while they all show. */
interface Labels {
	closed: string;
	open: string;
}

/** How many photos of a set that folds show before it is opened, in a window of `width`. */
const shownAt = (width: number) => (width >= 640 ? 9 : 8);

/** The labels for `count` photos in a window of `width`. */
const labelsOf = (count: number, width: number): Labels => ({
	closed: `ดูรูปทั้งหมด (${count} รูป)`,
	open: `ซ่อนรูป ${count - shownAt(width)} รูป`,
});

/** The labels for twenty photos at the desktop width. */
const TWENTY = labelsOf(20, DESKTOP_VIEWPORT.width);

/** A fixture photo: its alt text, its caption and its file. */
interface Photo {
	alt: string;
	caption: string;
	png: Uint8Array<ArrayBuffer>;
}

/** A published fixture Activity: its address. */
interface Activity {
	path: string;
}

let admin: CmsActor;
/** The twenty photos, in the order the Activities list them. */
const PHOTOS: Photo[] = [];
/**
 * The Activities with the twenty photos, the first ten, nine and eight, and one with photos without
 * alt text.
 */
let many: Activity;
let ten: Activity;
let nine: Activity;
let eight: Activity;
let unnamed: Activity;
/** An Activity without photos. */
let none: Activity;
/** An Activity with one photo. */
let single: Activity;
/**
 * An Activity with a photo larger than the window, one taken with the phone turned, one without a
 * recorded size and a plain one, in that order.
 */
let mixed: Activity;
const MIXED = {
	large: `${SYNTHETIC_FIXTURE_MARK} ภาพขนาดใหญ่`,
	turned: `${SYNTHETIC_FIXTURE_MARK} ภาพจากโทรศัพท์แนวตั้ง`,
	unsized: `${SYNTHETIC_FIXTURE_MARK} ภาพที่ไม่มีขนาด`,
	plain: `${SYNTHETIC_FIXTURE_MARK} ภาพทั่วไป`,
};
/** The caption of the photo without alt text that has one; the other has none. */
let unnamedCaption: string;

/** Publish a synthetic Activity labelled `label` with `gallery` as its photos. */
async function publishActivity(label: string, gallery: unknown[]): Promise<Activity> {
	const draft = await createSyntheticDraft(admin, "activities", "กิจกรรม", label, {
		data: { gallery },
	});
	await publishEntryAt(admin, "activities", draft.id);
	return { path: `/activities/${draft.slug}` };
}

/** Upload `bytes`, a JPEG, named `alt`, and give the size EmDash recorded for it. */
async function uploadJpeg(alt: string, bytes: Buffer) {
	const uploaded = await uploadSyntheticMedia(admin, {
		filename: `${alt.replaceAll(" ", "-")}.jpg`,
		file: { bytes: new Uint8Array(bytes), type: "image/jpeg" },
	});
	expect(uploaded.mediaId, alt).toBeDefined();
	expect((await setMediaAlt(admin, uploaded.mediaId!, alt)).ok, `${alt}: its alt text`).toBe(true);
	const { width, height } = nativeItemOf(uploaded.result) as Record<string, unknown>;
	return { id: uploaded.mediaId!, recorded: [width ?? null, height ?? null] };
}

/**
 * `jpeg` as a phone held upright writes it: the same pixels with an Exif orientation of 6, "turn
 * a quarter clockwise to show" (Exif 2.32 §4.6.4). EmDash reads the size before the turn when the
 * upload names none, as the WordPress migration's does (docs/agents/emdash-1.1.0.md "Media").
 */
function turnedPhoto(jpeg: Buffer): Buffer {
	const tiff = Buffer.alloc(26);
	tiff.write("MM\0*", "latin1");
	tiff.writeUInt32BE(8, 4); // the first directory's place
	tiff.writeUInt16BE(1, 8); // its one entry: Orientation, a SHORT, 6
	tiff.writeUInt16BE(0x0112, 10);
	tiff.writeUInt16BE(3, 12);
	tiff.writeUInt32BE(1, 14);
	tiff.writeUInt16BE(6, 18);
	const body = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]);
	const marker = Buffer.from([0xff, 0xe1, 0, body.length + 2]);
	return Buffer.concat([jpeg.subarray(0, 2), marker, body, jpeg.subarray(2)]);
}

/** The Activity's photos, the region its heading names. */
const photosOf = (page: Page) => page.getByRole("main").getByRole("region", { name: "ภาพกิจกรรม" });

/**
 * Lose the first request for the file at `href` and hold the second. `lost` settles once the first
 * has failed, and `secondTry()` lets the second through and waits until it has come. It fails where
 * the file was asked for a third time by then.
 */
async function failOnce(page: Page, href: string) {
	const isFile = (url: URL) => url.pathname === href;
	const lost = page.waitForEvent("requestfailed", (request) => isFile(new URL(request.url())));
	let release = () => undefined as void;
	const held = new Promise<void>((resolve) => (release = resolve));
	let tries = 0;
	await page.route(isFile, async (route) => {
		tries += 1;
		if (tries === 1) return route.abort();
		await held;
		return route.continue();
	});
	return {
		lost,
		secondTry: async () => {
			const came = page.waitForEvent("requestfinished", (request) =>
				isFile(new URL(request.url())),
			);
			release();
			await came;
			expect(tries, "the second try is the one that came").toBe(2);
		},
	};
}

/** The thumbnail's link of the photo named `alt`. */
const photoLink = (page: Page, alt: string) =>
	photosOf(page).getByRole("link", { name: alt, exact: true });

/** Fail unless a press on `link` leaves the page for the file it links to. */
async function expectFileOpens(page: Page, link: Locator): Promise<void> {
	const href = (await link.getAttribute("href"))!;
	await link.click();
	await expect(page, "the link opens its file").toHaveURL((url) => url.pathname === href);
}

/** The control that reads `label`. */
const controlOf = (photos: Locator, label: string) => photos.getByText(label, { exact: true });

/**
 * Fail unless the photos that show are `shown`, in their order, each a link named by its alt text.
 */
async function expectShown(photos: Locator, shown: readonly Photo[], label: string): Promise<void> {
	const links = photos.getByRole("link");
	await expect(links, `${label}: ${shown.length} photos show`).toHaveCount(shown.length);
	for (const [index, photo] of shown.entries()) {
		await expect(links.nth(index), `${label}: photo ${index + 1}`).toHaveAccessibleName(photo.alt);
	}
}

/** The control under the photos, whatever it reads. */
const summaryOf = (photos: Locator) => photos.locator("summary");

/**
 * The photos that show, by their alt text and in their order, how many more the page holds, what
 * the control reads, and whether it is under every photo that shows, caption included.
 */
async function foldOf(photos: Locator) {
	const control = await shownBox(summaryOf(photos));
	const shown = photos.getByRole("figure");
	const bottoms = await shown.evaluateAll((all) =>
		all.map((figure) => figure.getBoundingClientRect().bottom),
	);
	const alts = (scope: Locator) =>
		scope.evaluateAll((all) => all.map((figure) => figure.querySelector("img")!.alt));
	const inPage = await alts(photos.locator("figure"));
	const names = await alts(shown);
	return {
		shown: names,
		folded: inPage.filter((alt) => !names.includes(alt)),
		control: control ? (await summaryOf(photos).innerText()).trim() : "none",
		under: control ? control.y >= Math.max(...bottoms) - 0.5 : "no control",
	};
}

/** The alt texts of `photos`. */
const altsOf = (photos: readonly Photo[]) => photos.map(({ alt }) => alt);

/** What foldOf reads of `all`, folded or `open`, in a window of `width`. */
function foldAsSpecified(all: readonly Photo[], width: number, open = false) {
	const [labels, count] = [labelsOf(all.length, width), open ? all.length : shownAt(width)];
	return {
		shown: altsOf(all.slice(0, count)),
		folded: altsOf(all.slice(count)),
		control: open ? labels.open : labels.closed,
		under: true,
	};
}

/**
 * Fail unless each `[activity, all]`, whose photos are `all`, shows its first ones at each of
 * `widths`, eight or nine by the width, with the control under them reading how many there are, all
 * of them above it reading how many it folds once it is activated, and the first ones again after.
 */
async function expectPhotosFold(
	page: Page,
	activities: ReadonlyArray<readonly [activity: Activity, all: readonly Photo[]]>,
	widths: readonly number[],
): Promise<void> {
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const width of widths) {
		await page.setViewportSize({ width, height: 900 });
		for (const [activity, all] of activities) {
			await page.goto(activity.path);
			const photos = photosOf(page);
			const closed = await foldOf(photos);
			await summaryOf(photos).click();
			const open = await foldOf(photos);
			await summaryOf(photos).click();
			const where = `${all.length} photos at ${width} px`;
			seen[where] = { closed, open, again: await foldOf(photos) };
			expected[where] = {
				closed: foldAsSpecified(all, width),
				open: foldAsSpecified(all, width, true),
				again: foldAsSpecified(all, width),
			};
		}
	}
	expect(seen).toEqual(expected);
}

/**
 * What Chromium exposes to assistive technology on the node named `name` that states whether it is
 * expanded: that state, and the ids of the elements it controls (the DevTools protocol's
 * Accessibility.queryAXTree).
 */
async function exposedDisclosure(
	page: Page,
	name: string,
): Promise<{ expanded?: boolean; controls: string[] }> {
	const session = await page.context().newCDPSession(page);
	try {
		const { root } = await session.send("DOM.getDocument", { depth: 0 });
		const { nodes } = await session.send("Accessibility.queryAXTree", {
			nodeId: root.nodeId,
			accessibleName: name,
		});
		const properties = nodes
			.map((node) => node.properties ?? [])
			.find((list) => list.some((property) => property.name === "expanded"));
		const value = (property: string) => properties?.find(({ name }) => name === property)?.value;
		return {
			expanded: value("expanded")?.value as boolean | undefined,
			controls: (value("controls")?.relatedNodes ?? []).map((node) => node.idref ?? ""),
		};
	} finally {
		await session.detach();
	}
}

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async ({ browser }) => {
	admin = await devAdminActor();
	for (let number = 1; number <= 20; number += 1) {
		const alt = `${SYNTHETIC_FIXTURE_MARK} ภาพบรรยากาศ ${number}`;
		const caption =
			number === 1
				? `${SYNTHETIC_FIXTURE_MARK} คำบรรยายภาพบรรยากาศ 1 ผู้เข้าร่วมกิจกรรมจากทุกตำบลรับฟังการบรรยายเรื่องการป้องกันโรคไข้เลือดออก การตรวจคัดกรองเบาหวานและความดันโลหิตสูง และการดูแลผู้สูงอายุในชุมชนอย่างต่อเนื่องตลอดทั้งปี`
				: `${SYNTHETIC_FIXTURE_MARK} คำบรรยายภาพบรรยากาศ ${number}`;
		// Each photo is its own landscape picture, so a link's file tells which photo it is.
		const png = gradientPng("#0b6b57", `#${(64 + number * 8).toString(16)}d0c0`, {
			width: 400,
			height: 250,
		});
		PHOTOS.push({ alt, caption, png });
	}
	const items = [];
	for (const [index, photo] of PHOTOS.entries()) {
		items.push({
			// The second photo has a focal point off its middle, as the field keeps one.
			image: {
				id: await uploadSyntheticPicture(admin, photo.alt, photo.png),
				...(index === 1 && OFF_CENTRE_FOCAL_POINT),
			},
			caption: photo.caption,
		});
	}
	const goneId = await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพที่ถูกลบ`);
	many = await publishActivity("many-photos", [
		...items.slice(0, 2),
		{ image: { id: goneId }, caption: `${SYNTHETIC_FIXTURE_MARK} ภาพที่ไม่มีแล้ว` },
		...items.slice(2),
	]);
	expect((await deleteMedia(admin, goneId)).ok, "deleting the media item").toBe(true);
	ten = await publishActivity("ten-photos", items.slice(0, 10));
	nine = await publishActivity("nine-photos", items.slice(0, 9));
	eight = await publishActivity("eight-photos", items.slice(0, 8));

	const withoutAlt = async () => {
		const uploaded = await uploadSyntheticMedia(admin, {
			file: {
				bytes: gradientPng("#123c33", "#f2d17a", { width: 400, height: 250 }),
				type: "image/png",
			},
		});
		expect(uploaded.mediaId, "a photo without alt text").toBeDefined();
		return uploaded.mediaId!;
	};
	unnamedCaption = `${SYNTHETIC_FIXTURE_MARK} คำบรรยายภาพที่ไม่มีข้อความแทนภาพ`;
	unnamed = await publishActivity("unnamed-photos", [
		{ image: { id: await withoutAlt() }, caption: unnamedCaption },
		{ image: { id: await withoutAlt() } },
	]);
	none = await publishActivity("no-photos", []);
	single = await publishActivity("one-photo", items.slice(0, 1));

	// The two odd files are made from one JPEG.
	const page = await browser.newPage();
	const jpeg = await canvasJpeg(page, { width: 600, height: 400 });
	await page.close();
	const turned = await uploadJpeg(MIXED.turned, turnedPhoto(jpeg));
	expect(turned.recorded, "the turned photo's recorded size is swapped").toEqual([600, 400]);
	const unsized = await uploadJpeg(MIXED.unsized, unsizedPhoto(jpeg));
	expect(unsized.recorded, "EmDash recorded no size").toEqual([null, null]);
	const large = gradientPng("#0b6b57", "#bae0cf", { width: 2400, height: 1500 });
	const plain = gradientPng("#123c33", "#f2d17a", { width: 400, height: 250 });
	mixed = await publishActivity("mixed-photos", [
		{ image: { id: await uploadSyntheticPicture(admin, MIXED.large, large) } },
		{ image: { id: turned.id } },
		{ image: { id: unsized.id } },
		{ image: { id: await uploadSyntheticPicture(admin, MIXED.plain, plain) } },
	]);
});

test.afterAll(() => removeSuiteFixtures(admin));

/** The widths a set folds at, on both sides of 640 px. */
const FOLD_WIDTHS = [375, 639, 640, 1440];

test("a set of ten or twenty photos shows its first eight below 640 px and its first nine from it, with ดูรูปทั้งหมด (N รูป) under them; activated, the control shows them all and reads how many it hides at that width, and the first ones show again after", async ({
	page,
}) => {
	test.setTimeout(60_000);
	const folding = [
		[ten, PHOTOS.slice(0, 10)],
		[many, PHOTOS],
	] as const;
	await expectPhotosFold(page, folding, FOLD_WIDTHS);
});

test("an Activity with nine, eight or one photo shows them all on both sides of 640 px and has no control", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [activity, count] of [
		[single, 1],
		[eight, 8],
		[nine, 9],
	] as const) {
		await page.goto(activity.path);
		for (const width of [639, 640]) {
			await page.setViewportSize({ width, height: 900 });
			const where = `${count} photos at ${width} px`;
			seen[where] = await foldOf(photosOf(page));
			expected[where] = {
				shown: altsOf(PHOTOS.slice(0, count)),
				folded: [],
				control: "none",
				under: "no control",
			};
		}
	}
	expect(seen).toEqual(expected);
});

test("on paper a folded set shows every photo and no control", async ({ page }) => {
	await page.emulateMedia({ media: "print" });
	await page.goto(many.path);
	expect(await foldOf(photosOf(page))).toEqual({
		shown: altsOf(PHOTOS),
		folded: [],
		control: "none",
		under: "no control",
	});
});

test("an Activity's photos stand on the page's colour under the H2 ภาพกิจกรรม and how many there are, with no icon and no label over it, and the control in the middle under them, each 44 px high and wide at least; an Activity without photos has no such section", async ({
	page,
}) => {
	await page.goto(none.path);
	await expect(page.getByRole("heading", { level: 1 }), "the page without photos").toBeVisible();
	await expect(page.getByRole("heading", { name: "ภาพกิจกรรม" }), "no heading").toHaveCount(0);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await page.goto(many.path);
	const photos = photosOf(page);
	const control = photos.locator("summary");
	for (const width of [320, 639, 640, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await expectNoHorizontalScroll(page, `at ${width} px`);
		const box = await boxOf(control, `the control at ${width} px`);
		seen[width] = {
			words: (await photos.innerText())
				.split("\n")
				.filter((line) => line.trim())
				.slice(0, 2),
			icons: await photos.locator("svg:not(a svg)").count(),
			ground: await photos.evaluate((section) => getComputedStyle(section).backgroundColor),
			middle: Math.abs(box.x + box.width / 2 - width / 2) <= 1,
			control: [box.height >= 44 && box.width >= 44, (await textStyle(control)).size],
			small: await smallTargets(photos),
		};
		expected[width] = {
			words: ["ภาพกิจกรรม", "20 รูป"],
			icons: 0,
			ground: await tokenColor(page, "bg-page"),
			middle: true,
			control: [true, 16],
			small: [],
		};
	}
	expect(seen).toEqual(expected);
});

test("under the pointer and on the keyboard's focus a photo grows by 4 % inside its frame where motion is allowed, and stays with reduced motion preferred; under forced colours a thumbnail and the control keep an edge", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const motion of ["reduce", "no-preference"] as const) {
		await page.emulateMedia({ reducedMotion: motion });
		await page.goto(eight.path);
		const link = photoLink(page, PHOTOS[4].alt);
		await link.scrollIntoViewIfNeeded();
		await expect.poll(() => shownOpacity(link), { message: "the photo has come in" }).toBe(1);
		const grown = async () => {
			const [image, frame] = [
				await boxOf(link.getByRole("img"), motion),
				await boxOf(link, motion),
			];
			return (image.width / frame.width).toFixed(2);
		};
		const answered = motion === "reduce" ? "1.00" : "1.04";
		await page.mouse.move(0, 0);
		const rest = await settled(grown, "1.00");
		await link.hover();
		const pointed = await settled(grown, answered);
		await page.mouse.move(0, 0);
		const left = await settled(grown, "1.00");
		await page.keyboard.press("Tab");
		await expectFocusRingWhole(link, "a thumbnail");
		const cut = await link.evaluate((frame) => getComputedStyle(frame).overflow);
		seen[motion] = [rest, pointed, left, await settled(grown, answered), cut];
		expected[motion] = ["1.00", answered, "1.00", answered, "hidden"];
	}
	await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
	await page.goto(many.path);
	seen.edges = [
		await keepsEdge(photosOf(page).getByRole("link").first()),
		await keepsEdge(photosOf(page).locator("summary")),
	];
	expected.edges = [true, true];
	expect(seen).toEqual(expected);
});

test("a photo below the window waits and shows as it comes in or takes the keyboard's focus, where motion is allowed, and the photos the control opens never wait; with reduced motion preferred nothing does", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const width of [1440, 639]) {
		await page.setViewportSize({ width, height: 300 });
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto(many.path);
		const photos = photosOf(page);
		const items = photos.getByRole("listitem");
		// The last photo that shows: the ninth or the eighth, by the width.
		const shown = await items.count();
		const last = items.nth(shown - 1);
		const still = await heldBack(photos);
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto(many.path);
		const focused = await readFocusBelowWindow(last);
		await page.goto(many.path);
		await last.scrollIntoViewIfNeeded();
		const comes = await settled(() => shownOpacity(last), 1);
		await summaryOf(photos).click();
		const opened: number[] = [];
		for (const item of (await items.all()).slice(shown)) opened.push(await shownOpacity(item));
		seen[width] = { shown, still, focused, comes, opened };
		expected[width] = {
			shown: shownAt(width),
			still: [],
			focused: SHOWN_BY_FOCUS_ALONE,
			comes: 1,
			opened: Array.from({ length: 20 - shownAt(width) }, () => 1),
		};
	}
	expect(seen).toEqual(expected);
});

test.describe("without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("the twenty photos fold and unfold the same way on both sides of 640 px", async ({
		page,
	}) => {
		await expectPhotosFold(page, [[many, PHOTOS]], [639, 640]);
	});

	test("a thumbnail opens its photo's file", async ({ page }) => {
		await page.goto(many.path);
		await expectFileOpens(page, photoLink(page, PHOTOS[0].alt));
	});
});

test("the control follows the ninth photo in the Tab order, opens with Enter, closes with Space, and tells assistive technology whether it is expanded and which list it controls", async ({
	page,
}) => {
	await page.goto(many.path);
	const photos = photosOf(page);
	const focused = page.locator(":focus");
	/** The control as the keyboard and assistive technology have it, and the photos that show. */
	const read = async () => {
		const reads = (await focused.innerText()).trim();
		const { expanded, controls } = await exposedDisclosure(page, reads);
		const controlled = page.locator(`[id="${controls[0]}"]`);
		return {
			reads,
			expanded,
			controls: controls.length,
			shown: await photos.getByRole("link").count(),
			controlled: await controlled.getByRole("link").count(),
		};
	};
	await photos.getByRole("link").last().focus();
	const last = await focused.getByRole("img").getAttribute("alt");
	await page.keyboard.press("Tab");
	const seen: Record<string, unknown> = { last, closed: await read() };
	await page.keyboard.press("Enter");
	seen["after Enter"] = await read();
	await page.keyboard.press("Space");
	seen["after Space"] = await read();
	const closed = { reads: TWENTY.closed, expanded: false, controls: 1, shown: 9, controlled: 9 };
	expect(seen).toEqual({
		last: PHOTOS[8].alt,
		closed,
		"after Enter": {
			reads: TWENTY.open,
			expanded: true,
			controls: 1,
			shown: 20,
			controlled: 20,
		},
		"after Space": closed,
	});
});

test("the thumbnails are 4:3 with corners of 18 px, cropped around their middle or around a photo's focal point, three to a row from 640 px and two below, 8, 12 and 16 px apart, the rows 16 px apart below 640 px so a caption stays with its photo, and the folded photos carry on the rows", async ({
	page,
}) => {
	await page.goto(many.path);
	const photos = photosOf(page);
	const links = photos.getByRole("link");
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const width of [1440, 1024, 1023, 640, 639, 375, 320]) {
		await page.setViewportSize({ width, height: 900 });
		const perRow = width >= 640 ? 3 : 2;
		const closed = await itemsPerRow(links);
		await summaryOf(photos).click();
		// The crop is the photo's object-fit and object-position as computed, which decide whether the
		// frame shows the middle of the photo or squeezes all of it in; expectPictureWhole
		// (public.helpers.ts) reads the same values. Its aspect ratio alone cannot tell the two apart.
		const shapes = await links.evaluateAll((all) =>
			all.map((link) => {
				const { width, height } = link.getBoundingClientRect();
				const { objectFit, objectPosition } = getComputedStyle(link.querySelector("img")!);
				const corner = getComputedStyle(link).borderTopLeftRadius;
				return [(width / height).toFixed(2), corner, objectFit, objectPosition].join(" ");
			}),
		);
		const [first, next] = [
			await boxOf(links.first(), "the first photo"),
			await boxOf(links.nth(1), "the second photo"),
		];
		seen[width] = {
			closed,
			open: await itemsPerRow(links),
			gap: Math.round(next.x - first.x - first.width),
			down: await photos.getByRole("listitem").evaluateAll((items, count) => {
				const boxes = items.map((item) => item.getBoundingClientRect());
				const over = Math.max(...boxes.slice(0, count).map(({ bottom }) => bottom));
				return Math.round(boxes[count].top - over);
			}, perRow),
			second: shapes[1],
			others: [...new Set(shapes.filter((_, index) => index !== 1))],
		};
		expected[width] = {
			closed: perRow === 3 ? [3, 3, 3] : [2, 2, 2, 2],
			open: perRow === 3 ? [3, 3, 3, 3, 3, 3, 2] : Array.from({ length: 10 }, () => 2),
			gap: width >= 1024 ? 16 : width >= 640 ? 12 : 8,
			down: width >= 640 && width < 1024 ? 12 : 16,
			second: `1.33 18px cover ${OFF_CENTRE_CROP}`,
			others: ["1.33 18px cover 50% 50%"],
		};
		await summaryOf(photos).click();
	}
	expect(seen).toEqual(expected);
});

test("each thumbnail links to its own photo's file", async ({ page }) => {
	await page.goto(many.path);
	const photos = photosOf(page);
	await controlOf(photos, TWENTY.closed).click();
	for (const photo of PHOTOS) {
		const href = await photos
			.getByRole("link", { name: photo.alt, exact: true })
			.getAttribute("href");
		const file = await page.request.get(href!);
		expect(file.status(), `${photo.alt} opens a file`).toBe(200);
		expect(
			Buffer.from(await file.body()).equals(Buffer.from(photo.png)),
			`${photo.alt} opens its own file`,
		).toBe(true);
	}
});

test("each caption shows whole under its thumbnail, at 14 px, at 320 and 1440 px", async ({
	page,
}) => {
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const width of [320, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.goto(many.path);
		const photos = photosOf(page);
		for (const photo of PHOTOS.slice(0, 8)) {
			const figure = photos.getByRole("figure", { name: photo.caption, exact: true });
			await expectStacked(`${photo.alt} at ${width} px`, [
				["the thumbnail", figure.getByRole("link")],
				["its caption", figure.getByText(photo.caption, { exact: true })],
			]);
		}
		const long = photos.getByText(PHOTOS[0].caption, { exact: true });
		seen[`the long caption at ${width} px`] = [
			(await textStyle(long)).size,
			await holdsNoLines(long),
		];
		expected[`the long caption at ${width} px`] = [14, true];
	}
	expect(seen).toEqual(expected);
});

test("a photo without alt text is named by its caption, and one without a caption either by its place", async ({
	page,
}) => {
	await page.goto(unnamed.path);
	const links = photosOf(page).getByRole("link");
	await expect(links).toHaveCount(2);
	await expect(links.nth(0)).toHaveAccessibleName(unnamedCaption);
	await expect(links.nth(1)).toHaveAccessibleName("ภาพที่ 2");
});

test.describe("the lightbox", () => {
	test("a thumbnail opens its photo over the page, counted among all twenty whether or not the folded ones are unfolded, by itself without its caption; the buttons and the left and right arrow keys move between photos, and the last is followed by the first", async ({
		page,
	}) => {
		await page.goto(many.path);
		const photos = photosOf(page);
		const { dialog, picture, counter, previous, next, close } = lightboxOf(page);
		const shows = async (number: number, label: string) => {
			await expect(counter, label).toHaveText(`${number} / 20`);
			await expect(picture, label).toHaveAccessibleName(PHOTOS[number - 1].alt);
		};
		await photoLink(page, PHOTOS[2].alt).click();
		await shows(3, "the third thumbnail");
		await expect(page, "the page stays").toHaveURL((url) => url.pathname === many.path);
		await expect(dialog.getByText(/คำบรรยาย/), "no caption in the lightbox").toHaveCount(0);
		await next.click();
		await shows(4, "the next button");
		await page.keyboard.press("ArrowRight");
		await shows(5, "the right arrow key");
		await previous.click();
		await shows(4, "the previous button");
		await page.keyboard.press("ArrowLeft");
		await shows(3, "the left arrow key");
		for (const number of [2, 1, 20]) {
			await page.keyboard.press("ArrowLeft");
			await shows(number, "back past the first");
		}
		await next.click();
		await shows(1, "on past the last");
		await close.click();
		await expect(dialog, "closed").toHaveCount(0);

		await controlOf(photos, TWENTY.closed).click();
		await expectShown(photos, PHOTOS, "unfolded");
		await photoLink(page, PHOTOS[11].alt).click();
		await shows(12, "the twelfth, unfolded");
	});

	test("with two photos it stops at each end, and the focus stays inside; one photo has no buttons and no counter; a set of three goes round", async ({
		page,
	}) => {
		const { dialog, picture, counter, previous, next, zoom } = lightboxOf(page);
		await page.goto(unnamed.path);
		await photoLink(page, unnamedCaption).click();
		await expect(picture, "named by its caption").toHaveAccessibleName(unnamedCaption);
		await expect(counter).toHaveText("1 / 2");
		await page.keyboard.press("ArrowLeft");
		await expect(counter, "nothing before the first").toHaveText("1 / 2");
		await expect(previous, "no way back from the first").toHaveCount(0);
		// With the key: the library keeps a mouse press from moving the focus to the button
		// (photoswipe 5.4.4 src/js/gestures/gestures.js `_preventPointerEventBehaviour`).
		await next.press("Enter");
		await expect(counter).toHaveText("2 / 2");
		await expect(picture, "named by its place").toHaveAccessibleName("ภาพที่ 2");
		await expect(next, "no way on from the last").toHaveCount(0);
		await expect(previous, "the focus goes to the button that is left").toBeFocused();
		await page.keyboard.press("ArrowRight");
		await expect(counter, "nothing after the last").toHaveText("2 / 2");

		await page.goto(single.path);
		await photoLink(page, PHOTOS[0].alt).click();
		await expect(picture).toHaveAccessibleName(PHOTOS[0].alt);
		for (const part of [counter, previous, next]) await expect(part).toBeHidden();
		await expect(zoom, "shown at its full size, it has no zoom button").toHaveCount(0);

		// Four photos, one without a recorded size: three in the set.
		await page.goto(mixed.path);
		await photoLink(page, MIXED.plain).click();
		await expect(counter).toHaveText("3 / 3");
		await next.click();
		await expect(counter, "the last of three is followed by the first").toHaveText("1 / 3");
		await expect(zoom, "a photo larger than the window has a zoom button").toBeVisible();
		await expect(dialog).toBeVisible();
	});

	test("a photo whose recorded size is swapped shows upright in its true proportions, opened and come to from the photo before it; one without a recorded size opens its file and is no part of the set", async ({
		page,
	}) => {
		await page.goto(mixed.path);
		const { picture, counter, next, close } = lightboxOf(page);
		const upright = async (label: string) => {
			await expect(picture, label).toHaveAccessibleName(MIXED.turned);
			const { width, height } = await settledBox(picture, label);
			expect([Math.round(width), Math.round(height)], label).toEqual([400, 600]);
		};
		await photoLink(page, MIXED.turned).click();
		await upright("opened from its thumbnail");
		await expect(counter, "the photo without a size is not counted").toHaveText("2 / 3");
		await next.click();
		await expect(picture, "nor shown").toHaveAccessibleName(MIXED.plain);
		await close.click();
		await photoLink(page, MIXED.large).click();
		await settledBox(picture, "the photo before it");
		await next.click();
		await upright("come to from the photo before it");
		await close.click();
		await expectFileOpens(page, photoLink(page, MIXED.unsized));
	});

	test("a photo that fails to load shows ไม่สามารถแสดงภาพนี้ได้ without a zoom button, and the controls go on working", async ({
		page,
	}) => {
		await page.goto(mixed.path);
		const { dialog, counter, next, previous, close, zoom } = lightboxOf(page);
		const href = (await photoLink(page, MIXED.turned).getAttribute("href"))!;
		await page.route(
			(url) => url.pathname === href,
			(route) => route.abort(),
		);
		const failed = dialog.getByText(PICTURE_FAILED, { exact: true });
		await photoLink(page, MIXED.large).click();
		await expect(zoom).toBeVisible();
		await next.click();
		await expect(counter).toHaveText("2 / 3");
		await expect(failed, "the message").toBeInViewport();
		await expect(zoom, "nothing to zoom").toHaveCount(0);
		await next.click();
		await expect(counter).toHaveText("3 / 3");
		await expect(failed, "gone with its photo").not.toBeInViewport();
		await previous.click();
		await expect(failed, "the message again").toBeInViewport();
		await close.click();
		await expect(dialog).toHaveCount(0);
	});

	test("the zoom button shows an upright photo from its middle, as any other photo", async ({
		page,
	}) => {
		await page.setViewportSize(MOBILE_VIEWPORT);
		await page.goto(mixed.path);
		const { picture, zoom } = lightboxOf(page);
		await photoLink(page, MIXED.turned).click();
		await settledBox(picture, "the photo");
		await zoom.click();
		const { x, width } = await settledBox(picture, "zoomed");
		expect(width, "at its file's own size").toBe(400);
		expect(x + width / 2, "its middle").toBeCloseTo(MOBILE_VIEWPORT.width / 2, 0);
	});

	test("a photo that failed while its neighbour showed, and loads when it is come to, shows in place of the message", async ({
		page,
	}) => {
		await page.goto(mixed.path);
		const { dialog, picture, counter, next } = lightboxOf(page);
		const href = (await photoLink(page, MIXED.turned).getAttribute("href"))!;
		const isPhoto = (url: URL) => url.pathname === href;
		// Its first request, sent ahead while the photo before it shows, is lost.
		const lost = page.waitForEvent("requestfailed", (request) => isPhoto(new URL(request.url())));
		await page.route(isPhoto, (route) => route.abort(), { times: 1 });
		await photoLink(page, MIXED.large).click();
		await lost;
		await next.click();
		await expect(counter).toHaveText("2 / 3");
		await expect(picture, "the photo shows").toBeVisible();
		await expect(picture).toHaveAccessibleName(MIXED.turned);
		const { width, height } = await settledBox(picture, "the photo");
		expect([Math.round(width), Math.round(height)], "upright").toEqual([400, 600]);
		await expect(
			dialog.getByText(PICTURE_FAILED, { exact: true }),
			"no message beside it",
		).toHaveCount(0);
	});

	test("a photo whose second try succeeds after its neighbour is moved to shows when it is come back to, and has no zoom button beside its message meanwhile", async ({
		page,
	}) => {
		await page.goto(mixed.path);
		const { dialog, picture, counter, next, previous, zoom } = lightboxOf(page);
		const href = (await photoLink(page, MIXED.turned).getAttribute("href"))!;
		const { lost, secondTry } = await failOnce(page, href);
		// Small enough that the photo has something to zoom once it is there.
		await page.setViewportSize(MOBILE_VIEWPORT);
		await photoLink(page, MIXED.large).click();
		await lost;
		await next.click();
		const failed = dialog.getByText(PICTURE_FAILED, { exact: true });
		await expect(failed, "the message while it is tried again").toBeInViewport();
		await expect(zoom, "nothing to zoom yet").toBeHidden();
		await next.click();
		await expect(counter).toHaveText("3 / 3");
		await secondTry();
		await previous.click();
		await expect(counter).toHaveText("2 / 3");
		await expect(picture, "the photo shows").toHaveAccessibleName(MIXED.turned);
		const { width, height } = await settledBox(picture, "the photo");
		expect(height / width, "upright").toBeCloseTo(1.5, 1);
		await expect(failed, "no message beside it").toHaveCount(0);
		await expect(zoom, "it can be zoomed").toBeVisible();
	});

	test("a photo whose second try succeeds while it is two photos away shows when it is come back to", async ({
		page,
	}) => {
		await page.goto(many.path);
		const { dialog, picture, counter, next, previous } = lightboxOf(page);
		const href = (await photoLink(page, PHOTOS[1].alt).getAttribute("href"))!;
		const { lost, secondTry } = await failOnce(page, href);
		await photoLink(page, PHOTOS[0].alt).click();
		await lost;
		await next.click();
		const failed = dialog.getByText(PICTURE_FAILED, { exact: true });
		await expect(failed, "the message while it is tried again").toBeInViewport();
		for (const number of [3, 4]) {
			await next.click();
			await expect(counter).toHaveText(`${number} / 20`);
		}
		await secondTry();
		for (const number of [3, 2]) {
			await previous.click();
			await expect(counter).toHaveText(`${number} / 20`);
		}
		await expect(picture, "the photo shows").toHaveAccessibleName(PHOTOS[1].alt);
		await settledBox(picture, "the photo");
		await expect(failed, "no message beside it").toHaveCount(0);
	});

	test("the close button, Escape, Back and a press on the ground each close it with the page where it was and the focus on the thumbnail; Back stays on the page, and after any other way the next Back leaves it as before; Forward shows no lightbox", async ({
		page,
	}) => {
		const { dialog, picture, close, next } = lightboxOf(page);
		const ways: Array<[name: string, back: boolean, act: () => Promise<unknown>]> = [
			["the close button", false, () => close.click()],
			["Escape", false, () => page.keyboard.press("Escape")],
			[
				"the ground",
				false,
				async () => {
					const { x, y } = await groundBeside(page, picture);
					await page.mouse.click(x, y);
				},
			],
			["Back", true, () => page.evaluate(() => history.back())],
		];
		for (const [way, back, act] of ways) {
			await page.goto(none.path);
			await page.goto(many.path);
			const link = photoLink(page, PHOTOS[6].alt);
			await link.evaluate((element) => element.scrollIntoView({ block: "center" }));
			const href = await link.getAttribute("href");
			const before = await standing(page);
			expect(before.scrolled, "the page is scrolled").toBeGreaterThan(0);
			await link.click();
			await settledBox(picture, way);
			await next.click();
			await act();
			await expect(dialog, `${way} closes it`).toHaveCount(0);
			await expect
				.poll(() => standing(page), { message: `${way}: the page after it` })
				.toEqual({ ...before, focused: href });

			// Forward from the page, then Back once: the page before this one.
			await page.evaluate(() => history.forward());
			await page.waitForTimeout(300);
			await expect(dialog, `${way}: Forward shows no lightbox`).toHaveCount(0);
			expect((await standing(page)).address, `${way}: Forward stays`).toBe(many.path);
			if (back) await expect(link, "the focus stays on the thumbnail").toBeFocused();
			await page.goBack();
			await expect(page, `${way}: the next Back leaves the page`).toHaveURL(
				(url) => url.pathname === none.path,
			);
		}
	});

	// The suites' browser, Chromium's headless shell, never lost the focus here, and the whole
	// Chromium did in most tries (#701 comment 8168702766), so the case opens the latter, and more
	// than once. After the skip link the address ends in the main content's fragment, and stepping
	// back over the lightbox's history entry moves the focus there.
	test("after the skip link the close button, Escape and Back each leave the focus on the thumbnail, with reduced motion and where motion is allowed, in the whole Chromium", async ({
		playwright,
		baseURL,
	}) => {
		test.setTimeout(120_000);
		const whole = await playwright.chromium.launch({ channel: "chromium" });
		try {
			/** Where the focus was after each try, by the motion and the way it closed. */
			const focused: Record<string, string[]> = {};
			const expected: Record<string, string[]> = {};
			for (const [reducedMotion, tries] of [
				["reduce", 6],
				["no-preference", 2],
			] as const) {
				const page = await whole.newPage({
					baseURL,
					reducedMotion,
					viewport: DESKTOP_VIEWPORT,
					extraHTTPHeaders: { referer: SYNTHETIC_REFERRER },
				});
				const { dialog, picture, close } = lightboxOf(page);
				const ways: Array<[name: string, act: () => Promise<unknown>]> = [
					["the close button", () => close.click()],
					["Escape", () => page.keyboard.press("Escape")],
					["Back", () => page.evaluate(() => history.back())],
				];
				for (const [way, act] of ways) {
					const label = `${way}, ${reducedMotion}`;
					focused[label] = [];
					expected[label] = Array.from({ length: tries }, () => PHOTOS[1].alt);
					for (let count = 0; count < tries; count += 1) {
						await page.goto(single.path);
						await page.goto(many.path);
						await page.keyboard.press("Tab");
						await page.keyboard.press("Enter");
						await expect(page, "the skip link was followed").toHaveURL(/#main$/);
						await photoLink(page, PHOTOS[1].alt).focus();
						await page.keyboard.press("Enter");
						await settledBox(picture, label);
						await act();
						await expect(dialog, `${label}: it closes`).toHaveCount(0);
						// The step back can end after the lightbox has gone, so the focus is read once it is
						// over.
						await page.waitForTimeout(400);
						focused[label].push(
							await page.evaluate(() => {
								const { activeElement: part } = document;
								return part?.querySelector(":scope > img")?.getAttribute("alt") ?? part?.id ?? "";
							}),
						);
					}
				}
				await page.close();
			}
			expect(focused, "where the focus is after each try").toEqual(expected);
		} finally {
			await whole.close();
		}
	});

	test("the page behind it does not scroll, by the keys that scroll a page or the wheel", async ({
		page,
	}) => {
		const { picture, close } = lightboxOf(page);
		await page.goto(many.path);
		const link = photoLink(page, PHOTOS[2].alt);
		await link.evaluate((element) => element.scrollIntoView({ block: "center" }));
		await link.click();
		await settledBox(picture, "the photo");
		const scrolled = () => page.evaluate(() => Math.round(window.scrollY));
		const before = await scrolled();
		const moves: Record<string, number> = {};
		for (const key of ["Space", "Shift+Space", "PageDown", "PageUp", "End", "Home", "ArrowDown"]) {
			await page.keyboard.press(key);
			await page.waitForTimeout(150);
			moves[key] = (await scrolled()) - before;
			await page.evaluate((top) => window.scrollTo(0, top), before);
		}
		await page.mouse.move(700, 450);
		await page.mouse.wheel(0, 400);
		await page.waitForTimeout(150);
		moves.wheel = (await scrolled()) - before;
		expect(Object.entries(moves).filter(([, by]) => by !== 0)).toEqual([]);
		await close.press("Space");
		await expect(picture, "Space still presses a button").toHaveCount(0);
	});

	test("a page loaded again with the lightbox open, or come back to, shows no lightbox, and its next Back leaves it", async ({
		page,
	}) => {
		const { dialog, picture } = lightboxOf(page);
		for (const again of ["loaded again", "come back to"]) {
			await page.goto(none.path);
			await page.goto(many.path);
			await photoLink(page, PHOTOS[0].alt).click();
			await expect(picture, again).toBeVisible();
			if (again === "loaded again") await page.reload();
			else {
				await page.goto(eight.path);
				await page.goBack();
			}
			await expect(photosOf(page), again).toBeVisible();
			await page.waitForTimeout(300);
			await expect(dialog, `${again}: no lightbox`).toHaveCount(0);
			await page.goBack();
			await expect(page, `${again}: the next Back`).toHaveURL((url) => url.pathname === none.path);
		}
	});

	test("a thumbnail opens its file when the lightbox's code does not load, and Ctrl+click opens the file in a new tab and leaves the page as it is", async ({
		page,
		context,
	}) => {
		await page.goto(many.path);
		const link = photoLink(page, PHOTOS[0].alt);
		const href = (await link.getAttribute("href"))!;
		const [tab] = await Promise.all([
			context.waitForEvent("page"),
			link.click({ modifiers: ["ControlOrMeta"] }),
		]);
		await expect(tab, "the new tab").toHaveURL((url) => url.pathname === href);
		await tab.close();
		await expect(page, "the page stays").toHaveURL((url) => url.pathname === many.path);
		await expect(lightboxOf(page).dialog, "no lightbox").toHaveCount(0);

		await page.route(
			(url) => isLibrary(url.href),
			(route) => route.abort(),
		);
		await expectFileOpens(page, link);
	});

	test("a thumbnail opens its file in a browser that cannot run the lightbox's code", async ({
		page,
	}) => {
		await page.goto(many.path);
		// Syntax newer than the browser, as an old one meets it.
		await page.route(
			(url) => isLibrary(url.href),
			(route) => route.fulfill({ contentType: "text/javascript", body: "export const = ;" }),
		);
		await expectFileOpens(page, photoLink(page, PHOTOS[0].alt));
	});

	test("a thumbnail opens its file when the lightbox's code has not come within five seconds", async ({
		page,
	}) => {
		await page.goto(many.path);
		// A connection that stalls: the request gets no answer.
		await page.route(
			(url) => isLibrary(url.href),
			() => undefined,
		);
		const link = photoLink(page, PHOTOS[0].alt);
		const href = (await link.getAttribute("href"))!;
		await link.click();
		await page.waitForTimeout(1_000);
		expect(new URL(page.url()).pathname, "it waits for the code first").toBe(many.path);
		await expect(page, "then opens the file").toHaveURL((url) => url.pathname === href, {
			timeout: 7_000,
		});
	});

	test("the dialog takes the focus and keeps it, forward and backward, and every control shows a ring of accent-warm; axe reports no WCAG 2.2 AA violation with it open at 1440 and 320 px", async ({
		page,
	}) => {
		for (const viewport of [DESKTOP_VIEWPORT, MOBILE_VIEWPORT]) {
			const at = `at ${viewport.width} px`;
			await page.setViewportSize(viewport);
			await page.goto(mixed.path);
			const { dialog, picture, close, zoom, previous, next } = lightboxOf(page);
			await photoLink(page, MIXED.large).focus();
			await page.keyboard.press("Enter");
			await settledBox(picture, at);
			await expect(dialog, `${at}: the dialog has the focus`).toBeFocused();
			await expectNoAxeViolations(page, `the lightbox ${at}`);
			const walk = async (key: string) => {
				const names = [];
				for (let step = 0; step < 4; step += 1) {
					await page.keyboard.press(key);
					names.push(await page.locator(":focus").getAttribute("aria-label"));
				}
				return names;
			};
			const order = ["ซูมภาพ", "ปิด", "ภาพก่อนหน้า", "ภาพถัดไป"];
			expect(await walk("Tab"), `${at}: forward`).toEqual(order);
			await expectFocusKeptFromPage(page, dialog, ["Tab", 6], `${at}: round again`);
			await next.focus();
			const back = [];
			for (let step = 0; step < 3; step += 1) {
				await page.keyboard.press("Shift+Tab");
				back.push(await page.locator(":focus").getAttribute("aria-label"));
			}
			expect(back, `${at}: backward`).toEqual(order.slice(0, 3).reverse());
			for (const control of [zoom, close, previous, next]) {
				await control.focus();
				await page.keyboard.press("Shift");
				await expect(control, `${at}: the ring`).toHaveCSS("outline-width", "3px");
				await expect(control, `${at}: the ring`).toHaveCSS(
					"outline-color",
					await tokenColor(page, "accent-warm"),
				);
			}
		}
	});

	test("its ground is text-primary at 95 %, and the counter and the controls are surface-base on it, each control a Lucide icon in a target of 44 px or more that lies inside the window at 1440 and 320 px", async ({
		page,
	}) => {
		await page.goto(mixed.path);
		await photoLink(page, MIXED.large).click();
		const { dialog, picture, counter, close, zoom, previous, next } = lightboxOf(page);
		const white = await tokenColor(page, "surface-base");
		const ground = await tokenColor(page, "text-primary");
		await settledBox(picture, "the photo");
		for (const viewport of [DESKTOP_VIEWPORT, MOBILE_VIEWPORT]) {
			await page.setViewportSize(viewport);
			const at = `at ${viewport.width} px`;
			for (const [control, icon] of [
				[close, "x"],
				[zoom, "zoom-in"],
				[previous, "chevron-left"],
				[next, "chevron-right"],
			] as const) {
				const box = await boxOf(control, `${at}: ${icon}`);
				expect(Math.min(box.width, box.height), `${at}: ${icon}'s target`).toBeGreaterThanOrEqual(
					44,
				);
				expect(Math.min(box.x, box.y), `${at}: ${icon} in the window`).toBeGreaterThanOrEqual(0);
				expect(box.x + box.width, `${at}: ${icon} in the window`).toBeLessThanOrEqual(
					viewport.width,
				);
				expect(box.y + box.height, `${at}: ${icon} in the window`).toBeLessThanOrEqual(
					viewport.height,
				);
				await expect(control, `${at}: ${icon}`).toHaveCSS("color", white);
				await expect(control, `${at}: ${icon}'s solid disc`).toHaveCSS("background-color", ground);
				await expect(control.locator("svg:visible"), `${at}: the icon`).toHaveClass(
					new RegExp(`(?:^| )lucide-${icon}(?: |$)`),
				);
			}
			await expect(counter, `${at}: the counter`).toHaveCSS("color", white);
			await expect(counter, `${at}: the counter's disc`).toHaveCSS("background-color", ground);
		}
		const layers = await dialog.evaluate((element) =>
			[...element.children].map((child) => {
				const { backgroundColor, opacity } = getComputedStyle(child);
				return [backgroundColor, opacity];
			}),
		);
		expect(layers[0], "the ground").toEqual([ground, "0.95"]);
	});

	test("with text at twice its size the counter keeps one line and the controls stay round, apart and inside the window at 320 and 375 px", async ({
		page,
	}) => {
		const { counter, zoom, close, previous } = lightboxOf(page);
		for (const viewport of [PHONE_VIEWPORT, MOBILE_VIEWPORT]) {
			await page.setViewportSize(viewport);
			await page.goto(many.path);
			await photoLink(page, PHOTOS[1].alt).click();
			await previous.click();
			await previous.click();
			await expect(counter).toHaveText("20 / 20");
			await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
			const at = `at ${viewport.width} px`;
			const boxes = [];
			for (const [name, part] of [
				["the counter", counter],
				["zoom", zoom],
				["close", close],
			] as const) {
				const box = await boxOf(part, `${at}: ${name}`);
				if (part !== counter) {
					expect(box.width, `${at}: ${name} is round`).toBeCloseTo(box.height, 0);
				}
				expect(box.x, `${at}: ${name} in the window`).toBeGreaterThanOrEqual(0);
				expect(box.x + box.width, `${at}: ${name} in the window`).toBeLessThanOrEqual(
					viewport.width,
				);
				boxes.push(box);
			}
			const lines = await counter.evaluate((element) => {
				const text = document.createRange();
				text.selectNodeContents(element);
				return new Set([...text.getClientRects()].map(({ top }) => Math.round(top))).size;
			});
			expect(lines, `${at}: the counter's one line`).toBe(1);
			expect(boxes[0].x + boxes[0].width, `${at}: counter, zoom`).toBeLessThan(boxes[1].x);
			expect(boxes[1].x + boxes[1].width, `${at}: zoom, close`).toBeLessThan(boxes[2].x);
		}
	});

	test("with reduced motion it opens, zooms and closes without animation; where motion is allowed, Back, the close button and Escape each close it while it still opens", async ({
		page,
	}) => {
		const running = () => page.evaluate(() => document.getAnimations().length);
		await page.goto(mixed.path);
		const { dialog, picture, zoom, close } = lightboxOf(page);
		const link = photoLink(page, MIXED.large);
		await link.click();
		await expect(picture).toBeVisible();
		expect(await running(), "opened").toBe(0);
		await expect(dialog, "whole at once").toHaveCSS("opacity", "1");
		await settledBox(picture, "the photo");
		await zoom.click();
		expect(await running(), "zoomed").toBe(0);
		// Read in the same turn as the press, so a fade on its way out still shows.
		expect(
			await close.evaluate((button: HTMLElement) => {
				button.click();
				return new Promise((done) =>
					setTimeout(() => done(document.querySelectorAll('[role="dialog"]').length), 50),
				);
			}),
			"closed at once",
		).toBe(0);

		await page.emulateMedia({ reducedMotion: "no-preference" });
		const ways: Array<[name: string, act: () => Promise<unknown>]> = [
			["Back", () => page.evaluate(() => history.back())],
			["the close button", () => close.dispatchEvent("click")],
			["Escape", () => page.keyboard.press("Escape")],
		];
		for (const [way, act] of ways) {
			await page.goto(mixed.path);
			await link.click();
			await dialog.waitFor({ state: "attached" });
			expect(await running(), `${way}: it fades in where motion is allowed`).toBeGreaterThan(0);
			await act();
			await expect(dialog, `${way} while it opens`).toHaveCount(0);
			await expect(link, `${way} while it opens`).toBeFocused();
		}
	});

	test("the library is asked for only when a photo is first opened, and opening and moving ask for the photos' own files alone; a page without photos or a picture asks for none of it", async ({
		page,
	}) => {
		const requests = requestsOf(page);
		for (const path of [none.path, "/activities", "/contact"]) {
			await page.goto(path, { waitUntil: "networkidle" });
			expect(requests.filter(isLightboxCode), `${path} asks for none of it`).toEqual([]);
		}
		await page.goto(many.path, { waitUntil: "networkidle" });
		expect(requests.filter(isLibrary), "not before a photo is opened").toEqual([]);
		requests.length = 0;
		const files = await photosOf(page)
			.locator("li a")
			.evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href));
		expect(files.length, "the photos' files").toBe(20);
		const { counter, next } = lightboxOf(page);
		await photoLink(page, PHOTOS[0].alt).click();
		for (const number of [2, 3, 4]) {
			await next.click();
			await expect(counter).toHaveText(`${number} / 20`);
		}
		await page.waitForLoadState("networkidle");
		expect(requests.filter(isLibrary).length, "asked for when opened").toBeGreaterThan(0);
		const pictures = requests.filter((url) => /\/_image|\/media\//.test(new URL(url).pathname));
		expect(pictures, "the photos that showed").toEqual(expect.arrayContaining(files.slice(0, 4)));
		expect(
			pictures.filter((url) => !files.includes(url)),
			"nothing but the photos' files, no rendition",
		).toEqual([]);
	});

	test.describe("on a touch screen", () => {
		test.use({ hasTouch: true, viewport: PHONE_VIEWPORT });

		test("the previous and next buttons show and work with single taps, a tap on the photo keeps the controls, a double tap zooms it, and a tap on the ground closes it", async ({
			page,
		}) => {
			await page.goto(mixed.path);
			const { dialog, picture, counter, previous, next, close } = lightboxOf(page);
			await photoLink(page, MIXED.large).tap();
			const whole = await settledBox(picture, "the photo");
			const middle = { x: whole.x + whole.width / 2, y: whole.y + whole.height / 2 };
			await next.tap();
			await expect(counter).toHaveText("2 / 3");
			await previous.tap();
			await expect(counter).toHaveText("1 / 3");
			await page.touchscreen.tap(middle.x, middle.y);
			// Past the library's wait for a second tap, 300 ms (photoswipe 5.4.4 src/js/gestures).
			await page.waitForTimeout(500);
			for (const control of [close, previous, next, counter]) {
				// The library hides a control by an opacity that still counts as visible.
				const opacity = await control.evaluate((element) => {
					let seen = 1;
					for (let part: Element | null = element; part; part = part.parentElement) {
						seen *= Number(getComputedStyle(part).opacity);
					}
					return seen;
				});
				expect(opacity, "the controls stay").toBe(1);
			}
			await page.touchscreen.tap(middle.x, middle.y);
			await page.touchscreen.tap(middle.x, middle.y);
			await expect
				.poll(async () => (await picture.boundingBox())?.width, { message: "a double tap zooms" })
				.toBeGreaterThan(whole.width * 2);
			await page.touchscreen.tap(middle.x, middle.y);
			await page.touchscreen.tap(middle.x, middle.y);
			const { x, y } = await groundBeside(page, picture);
			await page.touchscreen.tap(x, y);
			await expect(dialog, "a tap on the ground").toHaveCount(0);
		});

		test("a swipe to the side goes to the next photo and back, two fingers apart zoom the photo, and a swipe up or down closes it with the page where it was and the focus on the thumbnail", async ({
			page,
		}) => {
			const { dialog, picture, counter } = lightboxOf(page);
			const at = (x: number, y: number) => ({ x, y });
			for (const towards of [200, -200]) {
				const label = towards < 0 ? "a swipe up" : "a swipe down";
				await page.goto(mixed.path);
				const link = photoLink(page, MIXED.large);
				await link.evaluate((element) => element.scrollIntoView({ block: "center" }));
				const href = await link.getAttribute("href");
				const before = await standing(page);
				await link.tap();
				const whole = await settledBox(picture, label);
				await drawFingers(page, [[at(300, 400), at(80, 405)]]);
				await expect(counter, "a swipe to the left").toHaveText("2 / 3");
				await drawFingers(page, [[at(80, 400), at(300, 405)]]);
				await expect(counter, "a swipe to the right").toHaveText("1 / 3");
				await settledBox(picture, label);
				await drawFingers(page, [[at(187, 400), at(190, 400 + towards)]]);
				await expect(dialog, `${label} closes it`).toHaveCount(0);
				await expect
					.poll(() => standing(page), { message: `${label}: the page after it` })
					.toEqual({ ...before, focused: href });

				// A tap right after a swipe got no click in Playwright 1.63.0's Chromium, and one 400 ms
				// later did (read on this page, #552).
				await page.waitForTimeout(500);
				await link.tap();
				await settledBox(picture, "opened again");
				await drawFingers(page, [
					[at(170, 400), at(60, 400)],
					[at(205, 400), at(315, 400)],
				]);
				expect(
					(await settledBox(picture, "two fingers apart")).width,
					"two fingers apart zoom it",
				).toBeGreaterThan(whole.width * 1.5);
			}
		});
	});
});

test.describe("accessibility and reflow", () => {
	testAccessibilityAndReflow("the Activities with photos", () => [
		many.path,
		eight.path,
		unnamed.path,
	]);

	for (const viewport of [PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
		test(`axe reports no WCAG 2.2 AA violation and focus stays visible on the Activity with twenty photos at ${viewport.width} px, closed and open`, async ({
			page,
		}) => {
			await page.setViewportSize(viewport);
			await page.goto(many.path);
			await expectNoAxeViolations(page, `closed at ${viewport.width} px`);
			await expectVisibleFocusOnEveryStop(page, `closed at ${viewport.width} px`);
			await controlOf(photosOf(page), TWENTY.closed).click();
			// The walk starts again at the main content, the skip link's target, past the header.
			await page.getByRole("main").focus();
			await expectNoAxeViolations(page, `open at ${viewport.width} px`);
			await expectVisibleFocusOnEveryStop(page, `open at ${viewport.width} px`);
		});
	}

	test("the Activity with twenty photos does not scroll sideways at 320 px with its photos open", async ({
		page,
	}) => {
		await page.setViewportSize(MOBILE_VIEWPORT);
		await page.goto(many.path);
		await controlOf(photosOf(page), TWENTY.closed).click();
		await expectShown(photosOf(page), PHOTOS, "open at 320 px");
		await expectNoHorizontalScroll(page, "open at 320 px");
	});
});
