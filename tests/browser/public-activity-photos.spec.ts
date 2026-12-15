// An Activity's photos (Feature 006 #148; spec #144 "An Activity's photos (its gallery field)" and
// "Testing Decisions", Seam A).
//
// An Activity's photos show as square thumbnails, four to a row from lg, 1024 px, and three below,
// each a link to its photo's file named by its alt text, with its caption under it on at most two
// lines. The first eight show, and the rest show while the control under them is open, so the
// control stays under the photos it opens. It reads "ดูรูปทั้งหมด (N รูป)" while closed and
// "ซ่อนรูป M รูป" while open, where N counts the photos the page can show and M those it folds. An
// Activity with eight photos or fewer has no control. Nothing needs JavaScript, and the control is
// reached and operated with the keyboard and tells assistive technology whether it is expanded.
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness. Its fixtures are synthetic Activities and photos made through the native API and
// removed afterwards: twenty landscape photos, each its own picture with alt text and a caption,
// the first caption longer than two lines at any width. One Activity has the twenty, with a photo
// whose media item was deleted among them, so the page can show twenty; others have the first
// nine, where the fold starts, and the first eight; another has two photos without alt text, one
// with a caption and one without.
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
	DESKTOP_VIEWPORT,
	MOBILE_VIEWPORT,
	OFF_CENTRE_CROP,
	OFF_CENTRE_FOCAL_POINT,
	PHONE_VIEWPORT,
	boxOf,
	deepField,
	entersAfter,
	expect,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	expectStacked,
	expectVisibleFocusOnEveryStop,
	heldBack,
	itemsPerRow,
	test,
	testAccessibilityAndReflow,
	tokenColor,
} from "./public.helpers";

/** The control's labels: while the photos are folded, and while they all show. */
interface Labels {
	closed: string;
	open: string;
}

/** The labels for twenty photos and for nine. */
const TWENTY: Labels = { closed: "ดูรูปทั้งหมด (20 รูป)", open: "ซ่อนรูป 12 รูป" };
const NINE: Labels = { closed: "ดูรูปทั้งหมด (9 รูป)", open: "ซ่อนรูป 1 รูป" };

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
 * The Activities with the twenty photos, the first nine and the first eight, and one with photos
 * without alt text.
 */
let many: Activity;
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

/**
 * `jpeg` with fill bytes before its first marker, which the format allows (ITU-T T.81 B.1.1.2) and
 * browsers read, but EmDash's reader does not, so the upload records no size (emdash 1.1.0
 * src/media/placeholder.ts `readDimensions`, which gives none where image-size throws).
 */
const unsizedPhoto = (jpeg: Buffer) =>
	Buffer.concat([jpeg.subarray(0, 2), Buffer.alloc(3, 0xff), jpeg.subarray(2)]);

/** The Activity's photos, the region its heading names. */
const photosOf = (page: Page) => page.getByRole("main").getByRole("region", { name: "ภาพกิจกรรม" });

/** The small label over the photos' heading, which has no role; a crumb reads the same. */
const labelIn = (scope: Locator) => scope.locator("p").filter({ hasText: /^\s*กิจกรรม\s*$/ });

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

/**
 * Fail unless the control reads `text` and shows under every photo that shows, caption included.
 */
async function expectControlUnder(photos: Locator, text: string, label: string): Promise<void> {
	const { y: top } = await boxOf(controlOf(photos, text), `${label}: the control reads ${text}`);
	const bottom = await photos
		.getByRole("figure")
		.evaluateAll((figures) =>
			Math.max(...figures.map((figure) => figure.getBoundingClientRect().bottom)),
		);
	expect(top, `${label}: the control is under the photos`).toBeGreaterThanOrEqual(bottom - 0.5);
}

/**
 * Fail unless `activity`, whose photos are `all`, shows the first eight with the control under them
 * reading `labels.closed`, all of them above it reading `labels.open` once it is activated, and the
 * first eight again once it is activated again.
 */
async function expectPhotosFold(
	page: Page,
	activity: Activity,
	all: readonly Photo[],
	labels: Labels,
	label: string,
): Promise<void> {
	await page.goto(activity.path);
	const photos = photosOf(page);
	await expectShown(photos, all.slice(0, 8), `${label}, closed`);
	for (const photo of all.slice(8)) {
		const folded = photos.getByRole("link", { name: photo.alt, exact: true, includeHidden: true });
		await expect(folded, `${label}, closed: ${photo.alt} is in the page`).toHaveCount(1);
		await expect(folded, `${label}, closed: ${photo.alt} is folded`).toBeHidden();
	}
	await expectControlUnder(photos, labels.closed, `${label}, closed`);

	await controlOf(photos, labels.closed).click();
	await expectShown(photos, all, `${label}, open`);
	await expectControlUnder(photos, labels.open, `${label}, open`);
	await expect(
		controlOf(photos, labels.closed),
		`${label}, open: no ${labels.closed}`,
	).toBeHidden();

	await controlOf(photos, labels.open).click();
	await expectShown(photos, all.slice(0, 8), `${label}, closed again`);
	await expectControlUnder(photos, labels.closed, `${label}, closed again`);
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

	// Chromium writes the JPEG the two odd files are made from.
	const page = await browser.newPage();
	const jpeg = Buffer.from(
		await page.evaluate(() => {
			const canvas = document.createElement("canvas");
			canvas.width = 600;
			canvas.height = 400;
			canvas.getContext("2d")!.fillRect(0, 0, 600, 200);
			return canvas.toDataURL("image/jpeg").split(",")[1]!;
		}),
		"base64",
	);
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

test("an Activity with twenty photos shows the first eight with ดูรูปทั้งหมด (20 รูป) under them, all twenty with ซ่อนรูป 12 รูป under them once it is activated, and the eight again after, at 375 and 1440 px", async ({
	page,
}) => {
	for (const viewport of [PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
		await page.setViewportSize(viewport);
		await expectPhotosFold(page, many, PHOTOS, TWENTY, `at ${viewport.width} px`);
	}
});

test("an Activity's photos open under the Homepage's section heading, its icon tile, the label กิจกรรม and the H2 ภาพกิจกรรม, 48 px under the columns below 640 px and 64 px from 640 px, 24 and 28 px above the photos, shown at once with no effect and nothing past the window; an Activity without photos shows no heading", async ({
	page,
}) => {
	await page.goto(none.path);
	const main = page.getByRole("main");
	await expect(
		main.getByRole("heading", { level: 1 }),
		"the Activity without photos",
	).toBeVisible();
	await expect(
		main.getByRole("heading", { name: "ภาพกิจกรรม" }),
		"no heading without photos",
	).toHaveCount(0);
	await expect(labelIn(main), "no label without photos").toHaveCount(0);

	// The heading and the photos show at once, with no effect, even where motion is allowed.
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(many.path);
	const photos = photosOf(page);
	const heading = photos.getByRole("heading", { level: 2, name: "ภาพกิจกรรม", exact: true });
	expect(await heldBack(photos), "nothing in the photos held back").toEqual([]);
	expect(await entersAfter(heading), "the heading has no entrance").toBe(-1);
	await page.emulateMedia({ reducedMotion: "reduce" });
	// The tile is decorative, hidden from assistive technology.
	const label = labelIn(photos);
	const tile = photos.locator('[aria-hidden="true"]').filter({ has: page.locator("svg") });
	// The end of the columns: the deep field under the header, as the Activity has no details and no
	// picture (Feature 009 #285).
	const field = deepField(page);
	for (const [width, under, above] of [
		[320, 48, 24],
		[375, 48, 24],
		[639, 48, 24],
		[640, 64, 28],
		[1024, 64, 28],
		[1440, 64, 28],
	] as const) {
		await page.setViewportSize({ width, height: 900 });
		const at = `at ${width} px`;
		await expectNoHorizontalScroll(page, at);
		await expectStacked(at, [
			["the field", field],
			["the label", label],
			["the H2", heading],
			["the first photo", photos.getByRole("link").first()],
		]);
		await expect(tile, `${at}: the gradient tile`).toHaveCSS("background-image", /linear-gradient/);
		await expect(tile.locator("svg"), `${at}: the images icon`).toHaveClass(
			/(?:^| )lucide-images(?: |$)/,
		);
		const tileBox = await boxOf(tile, `${at}: the tile`);
		const headingBox = await boxOf(heading, `${at}: the H2`);
		expect(tileBox.x + tileBox.width, `${at}: the tile is left of the H2`).toBeLessThanOrEqual(
			headingBox.x,
		);
		const fieldBox = await boxOf(field, `${at}: the field`);
		const region = await boxOf(photos, `${at}: the photos`);
		expect(
			region.y - fieldBox.y - fieldBox.height,
			`${at}: the heading is ${under} px under the columns`,
		).toBeCloseTo(under, 0);
		const first = await boxOf(photos.getByRole("link").first(), `${at}: the first photo`);
		expect(
			first.y - headingBox.y - headingBox.height,
			`${at}: the photos are ${above} px under the H2`,
		).toBeCloseTo(above, 0);
	}
});

test.describe("without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("the twenty photos fold and unfold the same way at 375 and 1440 px", async ({ page }) => {
		for (const viewport of [PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
			await page.setViewportSize(viewport);
			await expectPhotosFold(
				page,
				many,
				PHOTOS,
				TWENTY,
				`without JavaScript at ${viewport.width} px`,
			);
		}
	});

	test("a thumbnail opens its photo's file", async ({ page }) => {
		await page.goto(many.path);
		await expectFileOpens(page, photoLink(page, PHOTOS[0]!.alt));
	});
});

test("an Activity with nine photos folds the ninth under ดูรูปทั้งหมด (9 รูป), which reads ซ่อนรูป 1 รูป once it is activated", async ({
	page,
}) => {
	await expectPhotosFold(page, nine, PHOTOS.slice(0, 9), NINE, "nine photos");
});

test("an Activity with eight photos shows them all and has no control", async ({ page }) => {
	await page.goto(eight.path);
	const photos = photosOf(page);
	await expectShown(photos, PHOTOS.slice(0, 8), "eight photos");
	await expect(photos.getByText(/^(ดูรูปทั้งหมด|ซ่อนรูป)/), "no control").toHaveCount(0);
});

test("the control follows the eighth photo in the Tab order, opens with Enter, closes with Space, and tells assistive technology whether it is expanded and which list it controls", async ({
	page,
}) => {
	await page.goto(many.path);
	const photos = photosOf(page);
	const focused = page.locator(":focus");
	await photos.getByRole("link").nth(7).focus();
	await page.keyboard.press("Tab");
	await expect(focused, "Tab from the eighth photo reaches the control").toHaveAccessibleName(
		TWENTY.closed,
	);
	const closed = await exposedDisclosure(page, TWENTY.closed);
	expect(closed.expanded, "closed, it is exposed as collapsed").toBe(false);
	expect(closed.controls, "it controls one element").toHaveLength(1);
	const controlled = page.locator(`[id="${closed.controls[0]}"]`);
	await expect(controlled.getByRole("link"), "it controls the photos that show").toHaveCount(8);

	await page.keyboard.press("Enter");
	await expectShown(photos, PHOTOS, "after Enter");
	await expect(focused, "the control keeps the focus").toHaveAccessibleName(TWENTY.open);
	expect((await exposedDisclosure(page, TWENTY.open)).expanded, "open, it is expanded").toBe(true);
	await expect(controlled.getByRole("link"), "the list it controls holds all twenty").toHaveCount(
		20,
	);

	await page.keyboard.press("Space");
	await expectShown(photos, PHOTOS.slice(0, 8), "after Space");
	await expect(focused, "the control keeps the focus").toHaveAccessibleName(TWENTY.closed);
	expect(
		(await exposedDisclosure(page, TWENTY.closed)).expanded,
		"closed again, it is collapsed",
	).toBe(false);
});

test("the thumbnails are square, cropped around their middle or around a photo's focal point, four to a row from 1024 px and three below, and the folded photos carry on the rows", async ({
	page,
}) => {
	await page.goto(many.path);
	const photos = photosOf(page);
	const widths = [
		[1440, [4, 4], [4, 4, 4, 4, 4]],
		[1024, [4, 4], [4, 4, 4, 4, 4]],
		[1023, [3, 3, 2], [3, 3, 3, 3, 3, 3, 2]],
		[375, [3, 3, 2], [3, 3, 3, 3, 3, 3, 2]],
	] as const;
	/** The second photo's crop at each width: its focal point is OFF_CENTRE_FOCAL_POINT. */
	const focusedCrops: string[] = [];
	for (const [width, closed, open] of widths) {
		await page.setViewportSize({ width, height: 900 });
		expect(await itemsPerRow(photos.getByRole("link")), `at ${width} px, closed`).toEqual(closed);
		await controlOf(photos, TWENTY.closed).click();
		expect(await itemsPerRow(photos.getByRole("link")), `at ${width} px, open`).toEqual(open);
		// The crop is the photo's object-fit and object-position as computed, which decide whether the
		// square shows the middle of the photo or squeezes all of it in; expectPictureWhole
		// (public.helpers.ts) reads the same values. Its aspect ratio alone cannot tell the two apart.
		const shapes = await photos.getByRole("img").evaluateAll((images) =>
			images.map((image) => {
				const { width, height } = image.getBoundingClientRect();
				const style = getComputedStyle(image);
				return { width, height, crop: [style.objectFit, style.objectPosition] };
			}),
		);
		for (const [index, shape] of shapes.entries()) {
			const label = `at ${width} px, photo ${index + 1}`;
			expect(Math.abs(shape.width - shape.height), `${label} is square`).toBeLessThan(1);
			expect(shape.crop[0], `${label} is cropped, not squashed`).toBe("cover");
			// The others have no focal point.
			if (index === 1) focusedCrops.push(shape.crop[1]!);
			else expect(shape.crop[1], `${label} is cropped around its middle`).toBe("50% 50%");
		}
		await controlOf(photos, TWENTY.open).click();
	}
	// Every width is read before the focal point is judged, so a failing run names each.
	expect(focusedCrops, "the second photo is cropped around its focal point at each width").toEqual(
		widths.map(() => OFF_CENTRE_CROP),
	);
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

test("each caption shows under its thumbnail, on two lines at most, at 375 and 1440 px", async ({
	page,
}) => {
	for (const viewport of [PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
		await page.setViewportSize(viewport);
		await page.goto(many.path);
		const photos = photosOf(page);
		for (const photo of PHOTOS.slice(0, 8)) {
			const figure = photos.getByRole("figure", { name: photo.caption, exact: true });
			await expectStacked(`${photo.alt} at ${viewport.width} px`, [
				["the thumbnail", figure.getByRole("link")],
				["its caption", figure.getByText(photo.caption, { exact: true })],
			]);
		}
		const long = photos.getByText(PHOTOS[0]!.caption, { exact: true });
		const lines = await long.evaluate((caption) => ({
			shown: caption.clientHeight / Number.parseFloat(getComputedStyle(caption).lineHeight),
			cut: caption.scrollHeight > caption.clientHeight + 1,
		}));
		expect(lines.cut, `at ${viewport.width} px the long caption needs more lines`).toBe(true);
		expect(lines.shown, `at ${viewport.width} px it shows two`).toBeCloseTo(2, 1);
	}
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
			await expect(picture, label).toHaveAccessibleName(PHOTOS[number - 1]!.alt);
		};
		await photoLink(page, PHOTOS[2]!.alt).click();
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
		await photoLink(page, PHOTOS[11]!.alt).click();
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
		await photoLink(page, PHOTOS[0]!.alt).click();
		await expect(picture).toHaveAccessibleName(PHOTOS[0]!.alt);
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
		const href = (await photoLink(page, PHOTOS[1]!.alt).getAttribute("href"))!;
		const { lost, secondTry } = await failOnce(page, href);
		await photoLink(page, PHOTOS[0]!.alt).click();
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
		await expect(picture, "the photo shows").toHaveAccessibleName(PHOTOS[1]!.alt);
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
			const link = photoLink(page, PHOTOS[6]!.alt);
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

	test("the page behind it does not scroll, by the keys that scroll a page or the wheel", async ({
		page,
	}) => {
		const { picture, close } = lightboxOf(page);
		await page.goto(many.path);
		const link = photoLink(page, PHOTOS[2]!.alt);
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
			await photoLink(page, PHOTOS[0]!.alt).click();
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
		const link = photoLink(page, PHOTOS[0]!.alt);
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
		await expectFileOpens(page, photoLink(page, PHOTOS[0]!.alt));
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
		const link = photoLink(page, PHOTOS[0]!.alt);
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
			await photoLink(page, PHOTOS[1]!.alt).click();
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
			expect(boxes[0]!.x + boxes[0]!.width, `${at}: counter, zoom`).toBeLessThan(boxes[1]!.x);
			expect(boxes[1]!.x + boxes[1]!.width, `${at}: zoom, close`).toBeLessThan(boxes[2]!.x);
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
		await photoLink(page, PHOTOS[0]!.alt).click();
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
