// Post pages: News, Activity and Health Content (Feature 006 #147; spec #144 "Post pages: News,
// Activity and Health Content" and "Testing Decisions", Seam A).
//
// A News item's page has the illustration-led look (Feature 021 #699; spec #692 "A News item") and
// cases of its own, "a News item's page", by the shape of its picture; what follows here is the
// Activity's and Health Content's, which keep the deep field until their tickets. The lightbox is
// the same on all three.
//
// A post states its story in words: a News or Health Content post shows its summary under its
// title, as an Activity post does (grill Q14), so a story told only in its One Page still reaches a
// citizen who cannot see the picture.
//
// A post opens on the deep field (Feature 009 #285; spec #280 "Post page: the header", "Post page:
// the picture", "Post page: the text"): its breadcrumb in white, a row of "เผยแพร่" and the date in
// an accent-warm pill, the title as the one H1, the summary and Health Content's review date. Its
// picture shows whole in a white frame with "เปิดภาพขนาดเต็ม" under it, one link that opens the
// picture over the page in the lightbox (Feature 019 #552; spec #551), alone and zoomable, and its
// file where the lightbox cannot. From lg, 1024 px, a post with a picture reads in two columns: the
// text column on the left and the frame's 28 rem column on the right, the frame starting on the
// field and staying in view while the text scrolls, stopping where the two columns end, so it never
// covers what follows them, such as an Activity's photos. Below lg a post reads in one column: the
// header on the field, the frame over the field's lower edge, then the text, an Activity's details
// card first (Product Owner, 2026-11-14: #285 comment 6877659654, item 1). A post without a picture
// keeps one column. The header rises in as the page opens and the frame after it, only where motion
// is allowed. Each template, with a picture and without, passes the axe, focus and reflow checks at
// the harness's widths and at 375 px.
//
// A Health Content post ends with what it holds (#198; spec #190 "Empty trailing content
// on News/Health Content Post pages", #190 comment 6707205912, Empty Post page row B): its body,
// its source and its Health Topics show only when it has them, in that order, 2 rem apart and the
// first 32 px under the field below lg and 40 px from lg, or 32 px under the frame where the frame
// comes before it (#285 comment 6877659654, item 2); a post with none of the three ends with its
// field, or with its frame where the frame is the taller, with no empty row after it. Each case
// (none, each alone, all three) is checked with a picture and without, at 320, 375 and 1023 px in
// one column and at 1024 and 1440 px in two. A post whose long summary makes its header taller
// than its picture shows where the empty row was, and its frame stops where its field ends.
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness. Its fixtures are synthetic News, Activities and Health Content, a News category and a
// Health Topic made through the native API and removed afterwards, each post with a summary, and
// those with a picture carry a portrait A4 stand-in for a One Page. The News with a picture has a
// category and two Health Topics, it and the Health Content post with one a summary of two lines,
// and each Health Content post a review date. The Activity's
// participants run to many lines, so its left column outlasts the picture on a 1440 × 900 window
// and the picture follows it for a while.

import type { Locator, Page } from "@playwright/test";

import {
	createOwnedTerm,
	createSyntheticDraft,
	deleteMedia,
	devAdminActor,
	gradientPng,
	mintPreviewLink,
	nativeRefusalOf,
	ONE_PAGE_SIZE,
	portableTextBlock,
	portableTextImage,
	publishEntryAt,
	removeSuiteFixtures,
	setMediaAlt,
	SYNTHETIC_FIXTURE_MARK,
	uploadSyntheticMedia,
	uploadSyntheticPicture,
	type CmsActor,
	type SyntheticTerm,
} from "./cms.helpers";
import {
	expectFocusKeptFromPage,
	groundBeside,
	isLightboxCode,
	isLibrary,
	lightboxOf,
	requestsOf,
	settledBox,
} from "./lightbox.helpers";
import {
	DESKTOP_VIEWPORT,
	HEADER_WIDEST,
	HERO_WIDTHS,
	LONGEST_TITLE,
	LONGEST_TOPIC,
	MOBILE_VIEWPORT,
	PHONE_VIEWPORT,
	SHOWN_BY_FOCUS_ALONE,
	TEXT_SPACING,
	boxOf,
	canvasJpeg,
	deepField,
	drawingRounds,
	expect,
	expectFocusRingWhole,
	expectImageLoaded,
	entersAfter,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	expectNoTextCutOff,
	expectPictureFillsBox,
	expectPictureWhole,
	expectStacked,
	expectVisibleFocusOnEveryStop,
	gutterAt,
	heldBack,
	heroFormOf,
	holdsNoLines,
	itemsPerRow,
	keepsEdge,
	pageDrawn,
	readFocusBelowWindow,
	roundsOf,
	selfRunningEnds,
	settled,
	shownBox,
	shownLines,
	smallTargets,
	shownOpacity,
	test,
	testAccessibilityAndReflow,
	textStyle,
	thaiDate,
	tokenColor,
	unsizedPhoto,
	waveAndNext,
	withLargeText,
	wordsUnderDrawings,
} from "./public.helpers";

/**
 * The post templates, by collection: the kind a post's title names, the address of a post, and what
 * a post holds besides its title, summary and picture.
 */
const TEMPLATES = {
	news: {
		kind: "ข่าว",
		path: (slug: string) => `/news/${slug}`,
		content: () => ({ body: [portableTextBlock(BODY)], source_text: SOURCE }),
	},
	activities: {
		kind: "กิจกรรม",
		path: (slug: string) => `/activities/${slug}`,
		content: () => ({
			location_text: `${SYNTHETIC_FIXTURE_MARK} ห้องประชุมสำนักงาน`,
			participants_text: Array.from(
				{ length: 48 },
				(_, index) => `${SYNTHETIC_FIXTURE_MARK} ผู้แทนหน่วยงานที่ ${index + 1}`,
			).join("\n"),
		}),
	},
	health_content: {
		kind: "ความรู้สุขภาพ",
		path: (slug: string) => `/health/content/${slug}`,
		content: () => ({ body: [portableTextBlock(BODY)], source_text: SOURCE }),
	},
} as const;

type Template = keyof typeof TEMPLATES;

const ALL_TEMPLATES = Object.keys(TEMPLATES) as Template[];

/** The templates whose posts open on the deep field. */
const FIELD_TEMPLATES = ["activities", "health_content"] as const;

/** The body of a News or Health Content fixture, and the source it names. */
const BODY = `${SYNTHETIC_FIXTURE_MARK} เนื้อหาของโพสต์`;
const SOURCE = `${SYNTHETIC_FIXTURE_MARK} สำนักงานสาธารณสุขอำเภอสอง`;

/** The words of the picture's link, under the picture. */
const FULL_SIZE = "เปิดภาพขนาดเต็ม";

/** The heading over a post's Health Topics (TopicPills.astro). */
const TOPICS_HEADING = "ประเด็นสุขภาพ";

/**
 * The templates on the field whose posts hold a body, a source and Health Topics after the header.
 */
const TEXT_TEMPLATES = ["health_content"] as const;

type TextTemplate = (typeof TEXT_TEMPLATES)[number];

/** What a Health Content post can hold after its header and picture, in its order. */
type TrailingPart = "body" | "source" | "topic";

/**
 * The trailing parts of each case: each one alone, all three, and none, last, so a test reaches the
 * cases with parts before the one with none.
 */
const TRAILING_CASES: ReadonlyArray<readonly TrailingPart[]> = [
	["body"],
	["source"],
	["topic"],
	["body", "source", "topic"],
	[],
];

/** The widths a post's layout is checked at: one column up to 1023 px, two columns from 1024. */
const LAYOUT_VIEWPORTS = [
	MOBILE_VIEWPORT,
	PHONE_VIEWPORT,
	{ width: 1023, height: 900 },
	{ width: 1024, height: 900 },
	DESKTOP_VIEWPORT,
];

/** A window the One Page stand-in, 600 × 848 px, is larger than both ways at its full size. */
const ZOOM_VIEWPORT = { width: 375, height: 500 };

/**
 * A picture wider than tall that ZOOM_VIEWPORT shows at its file's own size when zoomed: the
 * library stops at three times the fitted size (photoswipe 5.4.4 src/js/slide/zoom-level.js
 * `_getSecondary`).
 */
const WIDE_SIZE = { width: 1000, height: 560 };

/** The frame's column from lg, 28 rem, and the gap between it and the text column, 3 rem. */
const FRAME_COLUMN = 448;
const COLUMN_GAP = 48;

/** The text column's widest, 44 rem, beside the frame from lg. */
const TEXT_COLUMN = 704;

/** The frame's padding around the picture and its link. */
const FRAME_PADDING = 10;

/** From lg the frame starts 4.25 rem under the field's top; below lg 48 px above its lower edge. */
const FRAME_FROM_FIELD_TOP = 68;
const FRAME_OVER_EDGE = 48;

/** The frame's widest below lg, 48 rem. */
const FRAME_WIDEST = 768;

/** The space between a post's trailing parts, 2 rem. */
const TRAILING_GAP = 32;

/** How far under the field a post's text starts, below lg and from lg. */
const TEXT_UNDER_FIELD = { belowLg: 32, fromLg: 40 };

/** How far under the frame a post's text starts below lg, where the frame comes before it. */
const TEXT_UNDER_FRAME = 32;

/** How far the field reaches under its header, below `sm` and from `sm`; below lg with a frame. */
const FIELD_UNDER_HEADER = { belowSm: 40, fromSm: 48, withFrame: 80 };

/** The breadcrumb's accessible name (Breadcrumb.astro). */
const BREADCRUMB = "เส้นทางนำทาง";

/** When the Health Content fixtures were last reviewed, so their header ends with ทบทวนล่าสุด. */
const REVIEWED_AT = "2026-09-23T17:30:00.000Z";

/** A summary of 48 lines, which staff's line breaks keep, so its header outlasts the picture. */
const LONG_SUMMARY = Array.from(
	{ length: 48 },
	(_, index) => `${SYNTHETIC_FIXTURE_MARK} สรุปบรรทัดที่ ${index + 1}`,
).join("\n");

/** A published fixture post: its address, title and summary. */
interface Post {
	path: string;
	title: string;
	summary: string;
}

/** A picture's alt text and its file. */
interface Picture {
	alt: string;
	png: Uint8Array<ArrayBuffer>;
}

/** A published fixture post with a picture. */
type PicturedPost = Post & Picture;

/** A part of a page, with the name the failures give it. */
type NamedPart = [name: string, part: Locator];

/** A part's box in the window. */
type Box = Awaited<ReturnType<typeof boxOf>>;

/**
 * A published Health Content fixture: its trailing parts, and its picture if it has one.
 */
interface TrailingPost extends Post {
	template: TextTemplate;
	parts: readonly TrailingPart[];
	picture?: Picture;
}

let admin: CmsActor;
/** The category of the News with a picture, and its two Health Topics. */
let category: SyntheticTerm;
let newsTopics: SyntheticTerm[];
/** Each template's post with a One Page as its picture; the Activity's has photos too. */
const pictured = {} as Record<Template, PicturedPost>;
/** A News post whose picture is wider than tall, and larger than the window. */
let wide: Post;
/** Each template's post without a picture. */
const plain = {} as Record<Template, Post>;
/** Synthetic terms this suite created, removed at the end. */
const ownedTerms: SyntheticTerm[] = [];

/**
 * Create and publish a post of `template` labelled `label`, with `data`, `summary` or a short one
 * naming its label, and `taxonomies`.
 */
async function publishPost(
	template: Template,
	label: string,
	data: Record<string, unknown>,
	{ summary, taxonomies }: { summary?: string; taxonomies?: Record<string, string[]> } = {},
): Promise<Post> {
	const { kind, path } = TEMPLATES[template];
	const shown = summary ?? `${SYNTHETIC_FIXTURE_MARK} สรุป${kind} ${label}`;
	const draft = await createSyntheticDraft(admin, template, kind, label, {
		data: { summary: shown, ...data },
		...(taxonomies === undefined ? {} : { taxonomies }),
	});
	await publishEntryAt(admin, template, draft.id);
	return { path: path(draft.slug), title: draft.title, summary: shown };
}

/** Whether two boxes share any area. */
function overlap(a: Box, b: Box): boolean {
	return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** The picture of a post with one, by its alt text. */
const pictureOf = (page: Page, picture: Picture) =>
	page.getByRole("main").getByRole("img", { name: picture.alt });

/** A post's title, the page's one H1. */
const titleOf = (page: Page, post: Post) =>
	page.getByRole("main").getByRole("heading", { level: 1, name: post.title });

/** The white frame around the one link of a post's picture and its words, a part with no role. */
const frameOf = (page: Page) => page.getByTestId("picture-frame");

/** The page's breadcrumb, on the field. */
const breadcrumbOf = (page: Page) => deepField(page).getByRole("navigation", { name: BREADCRUMB });

/** An Activity's photos, which follow the columns, as a part to place; none for another kind. */
const photosOf = (page: Page, template: Template): NamedPart[] =>
	template === "activities"
		? [["the photos", page.getByRole("main").getByRole("region", { name: "ภาพกิจกรรม" })]]
		: [];

/** The one link a post's picture and เปิดภาพขนาดเต็ม under it make. */
const pictureLink = (page: Page) => frameOf(page).getByRole("link", { name: FULL_SIZE });

/**
 * A post's picture, the เปิดภาพขนาดเต็ม under it and the frame that holds them, and the picture and
 * the words as named parts in their order.
 */
function pictureParts(page: Page, picture: Picture) {
	const shown = pictureOf(page, picture);
	const words = pictureLink(page).getByText(FULL_SIZE, { exact: true });
	const named: NamedPart[] = [
		["the picture", shown],
		[FULL_SIZE, words],
	];
	return { shown, words, frame: frameOf(page), named };
}

/**
 * Fail unless, as the page is laid out now, `frame` is white with its corners of 24 px and its
 * shadow, and holds `picture`, whose corners are 18 px, 10 px inside it, and under the picture the
 * เปิดภาพขนาดเต็ม. Gives the frame's box.
 */
async function expectFramed(
	page: Page,
	frame: Locator,
	picture: Locator,
	label: string,
): Promise<Box> {
	await expect(frame, `${label}: the white frame`).toHaveCSS(
		"background-color",
		await tokenColor(page, "surface-base"),
	);
	await expect(frame, `${label}: the frame's corners`).toHaveCSS("border-top-left-radius", "24px");
	// The deep shadow (DESIGN.md §3.1), after Tailwind's empty ring and inset layers.
	await expect(frame, `${label}: the frame's deep shadow`).toHaveCSS(
		"box-shadow",
		/rgba\(13, 46, 36, 0\.35\) 0px 30px 60px -20px$/,
	);
	await expect(picture, `${label}: the picture's corners`).toHaveCSS(
		"border-top-left-radius",
		"18px",
	);
	await expectPictureFillsBox(picture, label);
	const box = await boxOf(frame, `${label}: the frame`);
	const shown = await boxOf(picture, `${label}: the picture`);
	const words = await boxOf(
		frame.getByRole("link").getByText(FULL_SIZE, { exact: true }),
		`${label}: ${FULL_SIZE} in the frame`,
	);
	expect(shown.x - box.x, `${label}: the picture 10 px inside the frame`).toBeCloseTo(
		FRAME_PADDING,
		0,
	);
	expect(shown.y - box.y, `${label}: the picture 10 px under the frame's top`).toBeCloseTo(
		FRAME_PADDING,
		0,
	);
	expect(shown.width, `${label}: the picture fills the frame's width`).toBeCloseTo(
		box.width - 2 * FRAME_PADDING,
		0,
	);
	expect(words.y, `${label}: ${FULL_SIZE} under the picture`).toBeGreaterThanOrEqual(
		shown.y + shown.height - 0.5,
	);
	expect(
		words.y + words.height,
		`${label}: ${FULL_SIZE} inside the frame, 10 px above its foot`,
	).toBeCloseTo(box.y + box.height - FRAME_PADDING, 0);
	return box;
}

/**
 * Fail unless, as the page is laid out now, `picture` shows whole on the right of `title` and
 * beside it, and each of `text` on its left.
 */
async function expectPictureBeside(
	picture: Locator,
	title: Locator,
	text: NamedPart[],
	label: string,
): Promise<Box> {
	// The picture fills its own box, so the placeholder EmDash's Image paints behind it never shows
	// beside it (#147 comment 6628040681).
	await expectPictureFillsBox(picture, label);
	const shown = await boxOf(picture, label);
	const heading = await boxOf(title, `${label}: the title`);
	expect(shown.x, `${label}: the picture is on the right of the title`).toBeGreaterThanOrEqual(
		heading.x + heading.width,
	);
	expect(shown.y, `${label}: the picture is beside the title, not below it`).toBeLessThan(
		heading.y + heading.height,
	);
	for (const [name, part] of text) {
		const box = await boxOf(part, `${label}: ${name}`);
		expect(
			box.x + box.width,
			`${label}: ${name} is on the left of the picture`,
		).toBeLessThanOrEqual(shown.x);
	}
	return shown;
}

/** Fail unless the link of the post's picture is to `png`, the picture's own file. */
async function expectFullSizeLinks(
	page: Page,
	png: Uint8Array<ArrayBuffer>,
	label: string,
): Promise<void> {
	const file = await page.request.get((await pictureLink(page).getAttribute("href"))!);
	expect(file.status(), `${label}: ${FULL_SIZE} links to a file`).toBe(200);
	expect(
		Buffer.from(await file.body()).equals(Buffer.from(png)),
		`${label}: ${FULL_SIZE} links to the picture's own file`,
	).toBe(true);
}

/** Fail unless เปิดภาพขนาดเต็ม, without JavaScript, opens `png`, the picture's own file. */
async function expectFullSizeOpens(
	page: Page,
	png: Uint8Array<ArrayBuffer>,
	label: string,
): Promise<void> {
	const opened = page.waitForResponse((response) => response.request().isNavigationRequest());
	await pictureLink(page).click();
	const file = await opened;
	expect(file.status(), `${label}: ${FULL_SIZE} opens a file`).toBe(200);
	expect(
		Buffer.from(await file.body()).equals(Buffer.from(png)),
		`${label}: ${FULL_SIZE} opens the picture's own file`,
	).toBe(true);
}

/**
 * Scroll the page from its top to its end 100 px at a time, and give at each offset the boxes of
 * `parts` in the window.
 */
async function scrolledBoxes(
	page: Page,
	parts: Locator[],
): Promise<Array<{ at: number; boxes: Box[] }>> {
	const end = await page.evaluate(
		() => document.documentElement.scrollHeight - document.documentElement.clientHeight,
	);
	const offsets = [];
	for (let offset = 0; offset < end + 100; offset += 100) {
		const at = Math.min(offset, end);
		await page.evaluate((top) => window.scrollTo(0, top), at);
		offsets.push({
			at,
			boxes: await Promise.all(parts.map((part) => boxOf(part, `scrolled ${at} px`))),
		});
	}
	return offsets;
}

/**
 * Scroll the page through at 1440 px and fail unless the frame of the picture stays in view,
 * 1.5 rem below the sticky header, while the left column scrolls (its `title` above the window and
 * its last part, `end`, below it), as it does at some offsets, and the frame never passes the
 * bottom of `end`, where the two columns end, and stops there. Gives the boxes at each offset of
 * the frame and each of `more`.
 */
async function expectFrameFollows(
	page: Page,
	title: Locator,
	end: Locator,
	more: Locator[] = [],
): Promise<Array<{ at: number; frame: Box; more: Box[] }>> {
	const windowHeight = DESKTOP_VIEWPORT.height;
	// The sticky header covers the top of the window (#240).
	const headerHeight = (await page.getByRole("banner").boundingBox())!.height;
	const offsets = await scrolledBoxes(page, [frameOf(page), title, end, ...more]);
	const outOfView: string[] = [];
	const pastTheEnd: string[] = [];
	let following = 0;
	let stuck = 0;
	let stopped = 0;
	for (const {
		at,
		boxes: [frame, titleBox, endBox],
	} of offsets) {
		const frameBottom = frame.y + frame.height;
		const endBottom = endBox.y + endBox.height;
		if (frameBottom > endBottom + 0.5)
			pastTheEnd.push(`at ${at} px: by ${frameBottom - endBottom} px`);
		if (Math.abs(frameBottom - endBottom) <= 0.5) stopped += 1;
		if (titleBox.y + titleBox.height < 0 && endBottom > windowHeight) {
			following += 1;
			if (frame.y < headerHeight || frameBottom > windowHeight) {
				outOfView.push(`at ${at} px: from ${frame.y} to ${frameBottom}`);
			}
			if (Math.abs(frame.y - headerHeight - 24) <= 0.5) stuck += 1;
		}
	}
	expect(following, "the left column scrolls past the window at some offsets").toBeGreaterThan(0);
	expect(outOfView, "the frame stays in view while the left column scrolls").toEqual([]);
	expect(stuck, "the frame stays 1.5 rem under the site's header").toBeGreaterThan(0);
	expect(pastTheEnd, "the frame never passes the end of the left column").toEqual([]);
	expect(stopped, "the frame stops at the end of the left column").toBeGreaterThan(0);
	return offsets.map(({ at, boxes: [frame, , , ...moreBoxes] }) => ({
		at,
		frame: frame,
		more: moreBoxes,
	}));
}

/**
 * How far the post runs on below the lowest of `parts`, as the page is laid out now: from that
 * part's bottom to the end of the article's content, inside its padding. 0 means nothing empty
 * follows the post's last part.
 */
async function spaceAfter(page: Page, parts: NamedPart[], label: string): Promise<number> {
	let lowest = -Infinity;
	for (const [name, part] of parts) {
		const box = await boxOf(part, `${label}: ${name}`);
		lowest = Math.max(lowest, box.y + box.height);
	}
	const end = await page
		.getByRole("main")
		.getByRole("article")
		.evaluate(
			(article) =>
				article.getBoundingClientRect().bottom -
				Number.parseFloat(getComputedStyle(article).paddingBottom),
		);
	return end - lowest;
}

/**
 * A post's header as it reads on its field: the publication date, the title, the summary and, on
 * Health Content, the review date.
 */
function headerOf(page: Page, post: Post, template: Template): NamedPart[] {
	const field = deepField(page);
	const header: NamedPart[] = [
		["the date", field.getByText(/^เผยแพร่ /)],
		["the title", field.getByRole("heading", { level: 1, name: post.title })],
		["the summary", field.getByText(post.summary, { exact: true })],
	];
	if (template === "health_content") {
		header.push(["the review date", field.getByText(/^ทบทวนล่าสุด /)]);
	}
	return header;
}

/** A post's text after its header and frame, as `expectStacked` reads it: its first part. */
function textOf(page: Page, template: Template): NamedPart {
	const main = page.getByRole("main");
	return template === "activities"
		? ["the details", main.locator("dl")]
		: ["the body", main.getByText(BODY, { exact: true })];
}

/** What each trailing part shows, in its order: the topic's are its heading, then its list. */
function trailingOf(page: Page, topic: SyntheticTerm): Record<TrailingPart, NamedPart[]> {
	const main = page.getByRole("main");
	return {
		body: [["the body", main.getByText(BODY, { exact: true })]],
		source: [["the source", main.getByText(`แหล่งที่มา: ${SOURCE}`, { exact: true })]],
		topic: [
			["the topics' heading", main.getByRole("heading", { name: TOPICS_HEADING })],
			[
				"the topics",
				main.getByRole("list").filter({ has: page.getByRole("link", { name: topic.label }) }),
			],
		],
	};
}

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
	category = await createOwnedTerm(admin, "news_category", "ประชาสัมพันธ์", ownedTerms);
	newsTopics = [
		await createOwnedTerm(admin, "topic", "โรคไม่ติดต่อ", ownedTerms),
		await createOwnedTerm(admin, "topic", "อาหารปลอดภัย", ownedTerms),
	];
	const photos = [];
	for (const number of [1, 2, 3, 4]) {
		const caption = `${SYNTHETIC_FIXTURE_MARK} ภาพกิจกรรมที่ ${number}`;
		photos.push({ image: { id: await uploadSyntheticPicture(admin, caption) }, caption });
	}
	for (const [template, colours] of [
		["news", ["#123c33", "#bae0cf"]],
		["activities", ["#0b6b57", "#e8f0d9"]],
		["health_content", ["#bae0cf", "#f2d17a"]],
	] as const) {
		const { kind, content } = TEMPLATES[template];
		const alt = `${SYNTHETIC_FIXTURE_MARK} ภาพ One Page ${kind}`;
		const png = gradientPng(colours[0], colours[1], ONE_PAGE_SIZE);
		const post = await publishPost(
			template,
			"pictured",
			{
				...content(),
				featured_image: { id: await uploadSyntheticPicture(admin, alt, png) },
				...(template === "activities" ? { gallery: photos } : {}),
				...(template === "health_content" ? { reviewed_at: REVIEWED_AT } : {}),
			},
			{
				...(template === "activities"
					? {}
					: {
							summary: `${SYNTHETIC_FIXTURE_MARK} สรุป${kind}บรรทัดแรก\n${SYNTHETIC_FIXTURE_MARK} บรรทัดที่สอง`,
						}),
				...(template === "news"
					? {
							taxonomies: {
								news_category: [category.slug],
								topic: newsTopics.map(({ slug }) => slug),
							},
						}
					: {}),
			},
		);
		pictured[template] = { ...post, alt, png };
		plain[template] = await publishPost(template, "plain", {
			...content(),
			...(template === "health_content" ? { reviewed_at: REVIEWED_AT } : {}),
		});
	}
	const alt = `${SYNTHETIC_FIXTURE_MARK} ภาพแนวนอน`;
	const png = gradientPng("#123c33", "#f2d17a", WIDE_SIZE);
	wide = await publishPost("news", "wide", {
		featured_image: { id: await uploadSyntheticPicture(admin, alt, png) },
	});
});

test.afterAll(() => removeSuiteFixtures(admin, { terms: ownedTerms }));

test("an Activity and a Health Content post open on the deep field: the breadcrumb in white, 24 px under it เผยแพร่ and the date in an accent-warm pill, the title as the page's one H1, the summary with its line breaks and Health Content's ทบทวนล่าสุด, in that order, each on the field in surface-base, at 375 and 1440 px; a part the post lacks is left out", async ({
	page,
}) => {
	const colours = {} as Record<"white" | "warm" | "dark", string>;
	for (const template of FIELD_TEMPLATES) {
		const post = pictured[template];
		await page.goto(post.path);
		colours.white ??= await tokenColor(page, "surface-base");
		colours.warm ??= await tokenColor(page, "accent-warm");
		colours.dark ??= await tokenColor(page, "brand-dark");
		const field = deepField(page);
		const breadcrumb = breadcrumbOf(page);
		const header = headerOf(page, post, template);
		const [[, date], [, title], [, summary]] = header;
		await expect(page.getByRole("heading", { level: 1 }), `${template}: one H1`).toHaveCount(1);
		for (const viewport of [MOBILE_VIEWPORT, PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
			await page.setViewportSize(viewport);
			const label = `${post.title} at ${viewport.width} px`;
			await expectStacked(label, [["the breadcrumb", breadcrumb], ...header]);
			const fieldBox = await boxOf(field, `${label}: the field`);
			for (const [name, part] of [["the breadcrumb", breadcrumb] as const, ...header]) {
				const box = await boxOf(part, `${label}: ${name}`);
				expect(box.y, `${label}: ${name} starts on the field`).toBeGreaterThanOrEqual(fieldBox.y);
				expect(box.y + box.height, `${label}: ${name} ends on the field`).toBeLessThanOrEqual(
					fieldBox.y + fieldBox.height,
				);
			}
			const crumbs = await boxOf(breadcrumb, `${label}: the breadcrumb`);
			expect(
				(await boxOf(date, `${label}: the date`)).y - crumbs.y - crumbs.height,
				`${label}: the date's row 24 px under the breadcrumb`,
			).toBeCloseTo(24, 0);
			for (const [name, part] of [
				["the breadcrumb's current page", breadcrumb.locator('[aria-current="page"]')],
				["a breadcrumb's link", breadcrumb.getByRole("link").first()],
				...header.slice(1),
			] as const) {
				await expect(part, `${label}: ${name} in surface-base`).toHaveCSS("color", colours.white);
			}
			await expect(date, `${label}: the date's accent-warm pill`).toHaveCSS(
				"background-color",
				colours.warm,
			);
			await expect(date, `${label}: the date in brand-dark`).toHaveCSS("color", colours.dark);
			await expect(date, `${label}: the date at 13 px`).toHaveCSS("font-size", "13px");
			await expect(date, `${label}: the date's 20 px line`).toHaveCSS("line-height", "20px");
			await expect(date, `${label}: the date semibold`).toHaveCSS("font-weight", "600");
			// Staff's line break keeps the summary's second line; at 1440 px each line fits.
			if (template === "health_content" && viewport === DESKTOP_VIEWPORT) {
				expect((await shownLines(summary)).lines, `${label}: the summary's two lines`).toBe(2);
			}
		}
		// The title in today's sizes: H3 below 640 px, H2 from 640 px and H1 from 1,024 px.
		for (const [width, size] of [
			[639, "24px"],
			[640, "34px"],
			[1023, "34px"],
			[1024, "46px"],
		] as const) {
			await page.setViewportSize({ width, height: 900 });
			await expect(title, `${template}: the title at ${width} px`).toHaveCSS("font-size", size);
		}
	}
	// The date stands alone on its row.
	await page.goto(plain.activities.path);
	const date = deepField(page).getByText(/^เผยแพร่ /);
	await expect(date.locator("xpath=.."), "the row holds the date alone").toHaveText(
		(await date.textContent())!,
	);
	// A draft has no publication date and an Activity no category, so its preview has no row:
	// its title follows the breadcrumb.
	const draft = await createSyntheticDraft(admin, "activities", "กิจกรรม", "draft", {
		data: { summary: `${SYNTHETIC_FIXTURE_MARK} สรุปกิจกรรมฉบับร่าง` },
	});
	await page.goto((await mintPreviewLink(admin, "activities", draft.id)).toString());
	const field = deepField(page);
	await expect(field.getByRole("heading", { level: 1 }), "the draft's title").toHaveText(
		draft.title,
	);
	await expect(field.getByText(/เผยแพร่/), "no publication date").toHaveCount(0);
	const crumbs = await boxOf(breadcrumbOf(page), "the draft");
	expect(
		(await boxOf(field.getByRole("heading", { level: 1 }), "the draft's title")).y -
			crumbs.y -
			crumbs.height,
		"the draft's title 24 px under the breadcrumb, with no row of pills between",
	).toBeCloseTo(24, 0);
});

test("a Post page's field has the small glow in its upper right corner from 640 px and the phone glow below, no ring or other decoration, lower corners of 32 and 24 px, and reaches 48 px under the header from 640 px and 40 px below, or 80 px below 1,024 px where the frame follows; its focus ring is accent-warm, and the frame's link keeps the page's", async ({
	page,
}) => {
	for (const [post, template, widths] of [
		[plain.health_content, "health_content", [375, 639, 640, 1024, 1440]],
		[pictured.health_content, "health_content", [375, 1023, 1024, 1440]],
		[plain.activities, "activities", [375, 1440]],
	] as const) {
		await page.goto(post.path);
		const field = deepField(page);
		await expect(
			field.locator(':scope > [aria-hidden="true"] > *'),
			`${post.title}: no ring or other decoration`,
		).toHaveCount(0);
		const header = headerOf(page, post, template);
		for (const width of widths) {
			await page.setViewportSize({ width, height: 900 });
			const label = `${post.title} at ${width} px`;
			const glow = await field.evaluate((element) =>
				getComputedStyle(element).getPropertyValue("--deep-field-glow").trim(),
			);
			expect(glow, `${label}: the field's glow`).toBe(
				width < 640 ? "45% 18rem at 100% 0%" : "28% 12rem at 100% 0%",
			);
			for (const side of ["left", "right"]) {
				await expect(field, `${label}: the field's lower corners`).toHaveCSS(
					`border-bottom-${side}-radius`,
					width < 640 ? "24px" : "32px",
				);
			}
			const last = await boxOf(header.at(-1)![1], `${label}: the header's last part`);
			const fieldBox = await boxOf(field, `${label}: the field`);
			const room =
				post === pictured.health_content && width < 1024
					? FIELD_UNDER_HEADER.withFrame
					: width < 640
						? FIELD_UNDER_HEADER.belowSm
						: FIELD_UNDER_HEADER.fromSm;
			expect(
				fieldBox.y + fieldBox.height - last.y - last.height,
				`${label}: the field reaches ${room} px under the header`,
			).toBeCloseTo(room, 0);
		}
	}

	await page.setViewportSize(DESKTOP_VIEWPORT);
	await page.goto(pictured.health_content.path);
	const crumbs = breadcrumbOf(page).getByRole("link");
	await expectFocusRingWhole(crumbs.first(), "the breadcrumb's first link");
	await expect(crumbs.first(), "the field's focus ring").toHaveCSS(
		"outline-color",
		await tokenColor(page, "accent-warm"),
	);
	await crumbs.last().focus();
	await page.keyboard.press("Tab");
	const link = pictureLink(page);
	await expect(link, "the keyboard goes from the breadcrumb to the frame's link").toBeFocused();
	await expect(link, "the page's focus ring in the white frame").toHaveCSS(
		"outline-color",
		await tokenColor(page, "brand-primary"),
	);
	await expect(link, "a whole focus ring").toHaveCSS("outline-width", "3px");
});

test("from 1,024 px an Activity and a Health Content post with a picture read in two columns: the text column at most 44 rem, 3 rem from the frame's 28 rem column; the frame, white with the picture whole 10 px inside it and เปิดภาพขนาดเต็ม under the picture, starts on the field 4.25 rem under its top, level with the date's row, and runs over the field's lower edge; the field is as high as the header, the text starts 40 px under it, and เปิดภาพขนาดเต็ม links to the picture's file", async ({
	page,
}) => {
	let levelRead = 0;
	for (const template of FIELD_TEMPLATES) {
		const post = pictured[template];
		await page.goto(post.path);
		const field = deepField(page);
		const breadcrumb = breadcrumbOf(page);
		const header = headerOf(page, post, template);
		const text = textOf(page, template);
		const { shown, frame } = pictureParts(page, post);
		for (const width of [1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const label = `${post.title} at ${width} px`;
			await expectNoHorizontalScroll(page, label);
			await expectPictureBeside(shown, header[1][1], [...header, text], label);
			const box = await expectFramed(page, frame, shown, label);
			// The breadcrumb spans the text column.
			const crumbs = await boxOf(breadcrumb, `${label}: the text column`);
			const fieldBox = await boxOf(field, `${label}: the field`);
			expect(box.width, `${label}: the frame's 28 rem column`).toBeCloseTo(FRAME_COLUMN, 0);
			expect(crumbs.width, `${label}: the text column`).toBeCloseTo(
				Math.min(TEXT_COLUMN, width - 2 * gutterAt(width) - FRAME_COLUMN - COLUMN_GAP),
				0,
			);
			expect(box.x - crumbs.x - crumbs.width, `${label}: 3 rem between the columns`).toBeCloseTo(
				COLUMN_GAP,
				0,
			);
			expect(box.y - fieldBox.y, `${label}: the frame 4.25 rem under the field's top`).toBeCloseTo(
				FRAME_FROM_FIELD_TOP,
				0,
			);
			// Level with the date's row where the breadcrumb takes one line; a breadcrumb that wraps
			// moves the row down, and the frame keeps its place.
			if (crumbs.height <= 20.5) {
				levelRead += 1;
				expect(
					Math.abs((await boxOf(header[0][1], `${label}: the date`)).y - box.y),
					`${label}: the frame level with the date's row`,
				).toBeLessThanOrEqual(1);
			}
			expect(
				box.y + box.height,
				`${label}: the frame runs over the field's lower edge`,
			).toBeGreaterThan(fieldBox.y + fieldBox.height);
			const last = await boxOf(header.at(-1)![1], `${label}: the header's last part`);
			expect(
				fieldBox.y + fieldBox.height - last.y - last.height,
				`${label}: the field as high as the header`,
			).toBeCloseTo(FIELD_UNDER_HEADER.fromSm, 0);
			expect(
				(await boxOf(text[1], `${label}: ${text[0]}`)).y - fieldBox.y - fieldBox.height,
				`${label}: ${text[0]} 40 px under the field`,
			).toBeCloseTo(TEXT_UNDER_FIELD.fromLg, 0);
		}
		await expectFullSizeLinks(page, post.png, `${post.title} at 1440 px`);
	}
	expect(levelRead, "the frame read level with a one-line breadcrumb's date row").toBeGreaterThan(
		0,
	);
});

test("at 1440 px an Activity and a Health Content post without a picture keep one column, the text wider than beside a picture", async ({
	page,
}) => {
	for (const template of FIELD_TEMPLATES) {
		const textWidth = async (post: Post) => {
			await page.goto(post.path);
			const summary = page.getByRole("main").getByText(post.summary, { exact: true });
			return (await boxOf(summary, `${post.title}: the summary`)).width;
		};
		const beside = await textWidth(pictured[template]);
		const alone = await textWidth(plain[template]);
		const label = plain[template].title;
		await expect(page.getByRole("main").getByRole("img"), `${label}: no picture`).toHaveCount(0);
		await expect(frameOf(page), `${label}: no frame`).toHaveCount(0);
		await expect(
			page.getByRole("main").getByRole("link", { name: FULL_SIZE }),
			`${label}: no ${FULL_SIZE}`,
		).toHaveCount(0);
		expect(alone, `${label}: the text keeps the one column's width`).toBeGreaterThan(beside + 1);
		expect(
			(await boxOf(breadcrumbOf(page), `${label}: the breadcrumb`)).width,
			`${label}: the header, its breadcrumb with it, at most 48 rem wide`,
		).toBeLessThanOrEqual(HEADER_WIDEST + 0.5);
	}
});

test("while an Activity post with photos scrolls at 1440 px, its frame stays in view beside the details, stops where they end, and never overlaps the photos, which follow the columns across the page", async ({
	page,
}) => {
	const post = pictured.activities;
	await page.goto(post.path);
	const main = page.getByRole("main");
	await expectImageLoaded(pictureOf(page, post), "the picture");
	const photos = main.getByRole("region", { name: "ภาพกิจกรรม" });
	const overlaps: string[] = [];
	for (const {
		at,
		frame,
		more: [photosBox],
	} of await expectFrameFollows(
		page,
		main.getByRole("heading", { level: 1 }),
		// The details card, the end of the left column, which is the longer.
		main.locator("dl"),
		[photos],
	)) {
		if (overlap(frame, photosBox)) overlaps.push(`the frame at ${at} px`);
	}
	expect(overlaps, "the frame never overlaps the photos").toEqual([]);
	await page.evaluate(() => window.scrollTo(0, 0));
	const column = await boxOf(breadcrumbOf(page), "the text column");
	const frame = await boxOf(frameOf(page), "the frame");
	// The section spans the page's column with the gutter inside it.
	const region = await boxOf(photos, "the photos");
	const gutter = gutterAt(DESKTOP_VIEWPORT.width);
	expect(region.x + gutter, "the photos start at the page's column").toBeCloseTo(column.x, 0);
	expect(region.x + region.width - gutter, "the photos reach the frame's right edge").toBeCloseTo(
		frame.x + frame.width,
		0,
	);
});

test("below 1,024 px an Activity and a Health Content post with a picture read in one column: the header on the field, the frame at most 48 rem wide starting 48 px above the field's lower edge with the picture whole and เปิดภาพขนาดเต็ม inside it, then the text 32 px under the frame, an Activity's details card first and its photos after, at 320, 375, 768 and 1023 px", async ({
	page,
}) => {
	for (const template of FIELD_TEMPLATES) {
		const post = pictured[template];
		await page.goto(post.path);
		const field = deepField(page);
		const header = headerOf(page, post, template);
		const text = textOf(page, template);
		const { shown, words, frame } = pictureParts(page, post);
		for (const width of [320, 375, 768, 1023]) {
			await page.setViewportSize({ width, height: 900 });
			const label = `${post.title} at ${width} px`;
			await expectNoHorizontalScroll(page, label);
			await expectStacked(label, [
				...header,
				["the picture", shown],
				[FULL_SIZE, words],
				text,
				...photosOf(page, template),
			]);
			const box = await expectFramed(page, frame, shown, label);
			const fieldBox = await boxOf(field, `${label}: the field`);
			expect(box.width, `${label}: the frame at most 48 rem wide`).toBeCloseTo(
				Math.min(FRAME_WIDEST, width - 2 * gutterAt(width)),
				0,
			);
			expect(
				fieldBox.y + fieldBox.height - box.y,
				`${label}: the frame starts 48 px above the field's lower edge`,
			).toBeCloseTo(FRAME_OVER_EDGE, 0);
			expect(
				(await boxOf(text[1], `${label}: ${text[0]}`)).y - box.y - box.height,
				`${label}: ${text[0]} 32 px under the frame`,
			).toBeCloseTo(TEXT_UNDER_FRAME, 0);
		}
	}
});

test("an Activity and a Health Content post move only when motion is allowed: the header rises in as the page opens and the frame after it, while the breadcrumb, the text, an Activity's details card and its photos show at once, and nothing moves by itself for more than five seconds; with reduced motion preferred, and on paper, nothing moves, and the page's height and each part's place are the same either way", async ({
	page,
}) => {
	const main = page.getByRole("main");
	const running = () => page.evaluate(() => document.getAnimations().length);
	for (const template of FIELD_TEMPLATES) {
		const post = pictured[template];
		const field = deepField(page);
		const header = headerOf(page, post, template);
		const frame = frameOf(page);
		const atOnce: NamedPart[] = [
			["the breadcrumb", breadcrumbOf(page)],
			textOf(page, template),
			...photosOf(page, template),
		];
		const parts: NamedPart[] = [["the field", field], ...header, ["the frame", frame], ...atOnce];
		const layouts = async () => {
			const read = [];
			for (const viewport of [PHONE_VIEWPORT, MOBILE_VIEWPORT, DESKTOP_VIEWPORT]) {
				await page.setViewportSize(viewport);
				await page.evaluate(() => window.scrollTo(0, 0));
				const places = [];
				for (const [name, part] of parts) places.push([name, await boxOf(part, name)]);
				read.push({
					width: viewport.width,
					height: await page.evaluate(() => document.documentElement.scrollHeight),
					places,
				});
			}
			return read;
		};
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto(post.path);
		expect(await running(), `${template}: nothing is mid-animation`).toBe(0);
		expect(await heldBack(main), `${template}: nothing waits for an effect`).toEqual([]);
		const still = await layouts();

		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto(post.path, { waitUntil: "commit" });
		await expect(header[1][1]).toBeVisible();
		const ends = await selfRunningEnds(page.locator("html"));
		expect(Math.max(0, ...ends), `${template}: the last effect to end, in ms`).toBeLessThanOrEqual(
			5_000,
		);
		const headerEnters = await entersAfter(header[1][1]);
		expect(headerEnters, `${template}: the header enters as the page opens`).toBe(0);
		for (const [name, part] of header) {
			expect(await entersAfter(part), `${template}: ${name} enters with the header`).toBe(0);
		}
		expect(
			await entersAfter(frame),
			`${template}: the frame enters after the header`,
		).toBeGreaterThan(headerEnters);
		for (const [name, part] of atOnce) {
			expect(await entersAfter(part), `${template}: ${name} shows at once`).toBe(-1);
		}
		await expect
			.poll(() => heldBack(main), {
				message: `${template}: the page shows whole after the entrance`,
			})
			.toEqual([]);
		expect(await layouts(), `${template}: the page with motion, after its entrance`).toEqual(still);

		await page.emulateMedia({ media: "print", reducedMotion: "no-preference" });
		await page.goto(post.path);
		await expect(header[1][1]).toBeVisible();
		expect(await running(), `${template} on paper: nothing is mid-animation`).toBe(0);
		expect(await heldBack(main), `${template} on paper: nothing waits for an effect`).toEqual([]);
		await page.emulateMedia({ media: "screen", reducedMotion: "reduce" });
	}
});

test.describe("the lightbox", () => {
	test("on a News, an Activity and a Health Content post the picture and เปิดภาพขนาดเต็ม are one link and one keyboard stop, and a press on either opens the picture over the page, alone, with no counter and no side buttons, also on an Activity with photos, whose photos stay a set of their own", async ({
		page,
	}) => {
		const { dialog, picture, counter, previous, next, close } = lightboxOf(page);
		for (const template of ALL_TEMPLATES) {
			const post = pictured[template];
			await page.goto(post.path);
			const link = pictureLink(page);
			const { shown, words, frame } = pictureParts(page, post);
			await shown.hover();
			await expect(words, `${template}: the pointer on the picture underlines the words`).toHaveCSS(
				"text-decoration-line",
				"underline",
			);
			for (const [name, part] of [
				["the picture", shown],
				["the words", words],
			] as const) {
				const label = `${template}: a press on ${name}`;
				await part.click();
				await expect(dialog, label).toBeVisible({ timeout: 5_000 });
				await expect(picture, label).toHaveAccessibleName(post.alt);
				await expect(page, `${label} stays on the page`).toHaveURL(
					(url) => url.pathname === post.path,
				);
				for (const absent of [counter, previous, next]) {
					await expect(absent, `${label}: alone`).toBeHidden();
				}
				await page.keyboard.press("ArrowRight");
				await expect(picture, `${label}: no other picture`).toHaveAccessibleName(post.alt);
				await close.click();
				await expect(dialog, `${label}, closed`).toHaveCount(0);
				await expect(link, `${label}, closed: the focus`).toBeFocused();
			}
			await expect(frame.getByRole("link"), `${template}: one link`).toHaveCount(1);
			await expect(frame.locator("a, button, [tabindex]"), `${template}: one stop`).toHaveCount(1);
		}

		await page.goto(pictured.activities.path);
		await photosOf(page, "activities")[0][1].getByRole("link").first().click();
		await expect(counter, "the photos without the picture").toHaveText("1 / 4");
	});

	test("the zoom button and the Z key show a picture taller than wide from its top left corner, clear of the controls, and a wider one from its middle; a click zooms where it is", async ({
		page,
	}) => {
		await page.setViewportSize(ZOOM_VIEWPORT);
		const { picture, zoom, close } = lightboxOf(page);
		const ways = [
			["the zoom button", () => zoom.click()],
			["the Z key", () => page.keyboard.press("z")],
		] as const;
		await page.goto(pictured.news.path);
		await pictureLink(page).press("Enter");
		await settledBox(picture, "the One Page");
		const controls = await boxOf(close, "the controls");
		const foot = controls.y + controls.height;
		for (const [way, act] of ways) {
			await act();
			const { x, y, width } = await settledBox(picture, way);
			expect(width, `${way} zooms it`).toBe(ONE_PAGE_SIZE.width);
			expect(x, `${way}: its left edge at the window's`).toBe(0);
			expect(y, `${way}: its top under the controls`).toBeGreaterThanOrEqual(foot);
			expect(y, `${way}: and no lower than their gap`).toBeLessThanOrEqual(foot + 8);
			await act();
			await settledBox(picture, `${way} again`);
		}
		// Right of the middle and below it: that point of the picture stays under the pointer.
		const whole = await settledBox(picture, "whole again");
		const at = { x: whole.x + whole.width * 0.7, y: whole.y + whole.height * 0.6 };
		await page.mouse.click(at.x, at.y);
		const clicked = await settledBox(picture, "a click");
		expect(clicked.width, "a click zooms it").toBe(ONE_PAGE_SIZE.width);
		expect((at.x - clicked.x) / clicked.width, "a click: across").toBeCloseTo(0.7, 1);
		expect((at.y - clicked.y) / clicked.height, "a click: down").toBeCloseTo(0.6, 1);

		await page.goto(wide.path);
		await pictureLink(page).press("Enter");
		await settledBox(picture, "the wide picture");
		for (const [way, act] of ways) {
			await act();
			const { x, y, width, height } = await settledBox(picture, way);
			expect(width, `${way} zooms it`).toBe(WIDE_SIZE.width);
			expect(x + width / 2, `${way}: its middle`).toBeCloseTo(ZOOM_VIEWPORT.width / 2, -1);
			expect(y + height / 2, `${way}: its middle`).toBeCloseTo(ZOOM_VIEWPORT.height / 2, -1);
			await act();
			await settledBox(picture, `${way} again`);
		}
	});

	test("a picture opens whole, and a click on it, the zoom button and the Z key, on a Thai layout too, each zoom it and back; zoomed, it is dragged with the mouse and moved with the arrow keys, its top clear of the controls; at its full size it has no zoom button", async ({
		page,
	}) => {
		const post = pictured.news;
		await page.setViewportSize(ZOOM_VIEWPORT);
		await page.goto(post.path);
		await pictureLink(page).press("Enter");
		const { picture, zoom, close } = lightboxOf(page);
		const whole = await settledBox(picture, "opened");
		expect(whole.x, "whole: its left edge").toBeGreaterThanOrEqual(0);
		expect(whole.y, "whole: its top").toBeGreaterThanOrEqual(0);
		expect(whole.x + whole.width, "whole: its right edge").toBeLessThanOrEqual(ZOOM_VIEWPORT.width);
		expect(whole.y + whole.height, "whole: its foot").toBeLessThanOrEqual(ZOOM_VIEWPORT.height);
		expect(whole.width / whole.height, "whole: its shape").toBeCloseTo(
			ONE_PAGE_SIZE.width / ONE_PAGE_SIZE.height,
			1,
		);
		const middle = { x: ZOOM_VIEWPORT.width / 2, y: ZOOM_VIEWPORT.height / 2 };
		// A Thai layout types ผ with the Z key.
		const thaiZ = () =>
			page.evaluate(() =>
				document.activeElement!.dispatchEvent(
					new KeyboardEvent("keydown", { key: "ผ", code: "KeyZ", bubbles: true, cancelable: true }),
				),
			);
		const widthOf = async () => Math.round((await settledBox(picture, "the picture")).width);
		for (const [way, act] of [
			["a click", () => page.mouse.click(middle.x, middle.y)],
			["the zoom button", () => zoom.click()],
			["the Z key", () => page.keyboard.press("z")],
			["the Z key on a Thai layout", thaiZ],
		] as const) {
			await act();
			expect(await widthOf(), `${way} zooms to the file's own size`).toBe(ONE_PAGE_SIZE.width);
			await expect(zoom, `${way}: the button is pressed`).toHaveAttribute("aria-pressed", "true");
			await act();
			expect(await widthOf(), `${way} again shows it whole`).toBe(Math.round(whole.width));
			await expect(zoom, `${way} again: not pressed`).toHaveAttribute("aria-pressed", "false");
		}
		await page.keyboard.press("Control+z");
		expect(await widthOf(), "Ctrl+Z is not the zoom key").toBe(Math.round(whole.width));

		await zoom.click();
		const zoomed = await settledBox(picture, "zoomed");
		await page.mouse.move(middle.x, middle.y);
		await page.mouse.down();
		await page.mouse.move(middle.x - 60, middle.y - 80, { steps: 8 });
		await page.mouse.up();
		const dragged = await settledBox(picture, "dragged");
		expect(dragged.x, "dragged to the left").toBeLessThan(zoomed.x - 20);
		expect(dragged.y, "dragged up").toBeLessThan(zoomed.y - 20);
		expect(dragged.width, "a drag does not zoom").toBe(zoomed.width);
		for (const [key, axis, towards] of [
			["ArrowLeft", "x", 1],
			["ArrowRight", "x", -1],
			["ArrowUp", "y", 1],
			["ArrowDown", "y", -1],
		] as const) {
			const before = await settledBox(picture, key);
			await page.keyboard.press(key);
			const after = await settledBox(picture, key);
			expect((after[axis] - before[axis]) * towards, `${key} moves it`).toBeGreaterThan(20);
		}
		for (let press = 0; press < 12; press += 1) await page.keyboard.press("ArrowUp");
		const controls = await boxOf(close, "the controls");
		expect(
			(await settledBox(picture, "at its top")).y,
			"its top comes out from under the controls",
		).toBeGreaterThanOrEqual(controls.y + controls.height);
		await close.click();

		// 600 × 848 px fits a window 900 px high at its full size.
		await page.setViewportSize(DESKTOP_VIEWPORT);
		await pictureLink(page).press("Enter");
		expect((await settledBox(picture, "at 1440 px")).width, "its full size").toBe(
			ONE_PAGE_SIZE.width,
		);
		await expect(zoom, "at its full size").toBeHidden();
		const { x, y } = await groundBeside(page, picture);
		await page.mouse.click(x, y);
		await expect(picture, "a press on the ground closes it").toHaveCount(0);
	});

	test("axe reports no WCAG 2.2 AA violation with a One Page open, whole and zoomed, at 1440 and 320 px, and the focus never goes to the page behind it", async ({
		page,
	}) => {
		const { dialog, picture, zoom, close } = lightboxOf(page);
		for (const viewport of [DESKTOP_VIEWPORT, MOBILE_VIEWPORT]) {
			const at = `at ${viewport.width} px`;
			await page.setViewportSize(viewport);
			await page.goto(pictured.health_content.path);
			await pictureLink(page).press("Enter");
			await settledBox(picture, at);
			await expectNoAxeViolations(page, `a One Page open ${at}`);
			for (const key of ["Tab", "Shift+Tab"]) {
				await expectFocusKeptFromPage(page, dialog, [key, 5], at);
			}
			if (viewport === MOBILE_VIEWPORT) {
				await zoom.click();
				await settledBox(picture, `zoomed ${at}`);
				await expectNoAxeViolations(page, `a One Page zoomed ${at}`);
			}
			await close.click();
		}
	});

	test("a post without a picture asks for none of the lightbox's code, and one with a picture for the library only when the picture is first opened", async ({
		page,
	}) => {
		const requests = requestsOf(page);
		for (const template of ALL_TEMPLATES) {
			await page.goto(plain[template].path, { waitUntil: "networkidle" });
			expect(requests.filter(isLightboxCode), `${template} without a picture`).toEqual([]);
		}
		await page.goto(pictured.news.path, { waitUntil: "networkidle" });
		expect(requests.filter(isLibrary), "not before the picture is opened").toEqual([]);
		await pictureLink(page).click();
		await expect(lightboxOf(page).picture).toBeVisible({ timeout: 5_000 });
		expect(requests.filter(isLibrary).length, "asked for when opened").toBeGreaterThan(0);
	});
});

test.describe("without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("an Activity and a Health Content post show their header on the field, the frame with its picture and เปิดภาพขนาดเต็ม, and their text, at 375 and 1440 px, and the link opens the picture's file", async ({
		page,
	}) => {
		for (const template of FIELD_TEMPLATES) {
			const post = pictured[template];
			await page.goto(post.path);
			const { shown, words } = pictureParts(page, post);
			for (const viewport of [PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
				await page.setViewportSize(viewport);
				const label = `${post.title} without JavaScript at ${viewport.width} px`;
				for (const [name, part] of [
					...headerOf(page, post, template),
					["the picture", shown],
					[FULL_SIZE, words],
					textOf(page, template),
				] as NamedPart[]) {
					await expect(part, `${label}: ${name}`).toBeVisible();
				}
			}
			await expectFullSizeOpens(page, post.png, `${post.title} without JavaScript`);
		}
	});
});

/**
 * Declare testAccessibilityAndReflow's tests of `pages`, and its axe and focus checks at 375 px,
 * which spec #144 names for the post pages.
 */
function testPostAccessibility(pages: string, paths: () => readonly string[]): void {
	testAccessibilityAndReflow(pages, paths);

	test(`axe reports no WCAG 2.2 AA violation and focus stays visible on ${pages} at 375 px`, async ({
		page,
	}) => {
		await page.setViewportSize(PHONE_VIEWPORT);
		for (const path of paths()) {
			const response = await page.goto(path);
			expect(response?.status(), `GET ${path}`).toBe(200);
			await expectNoAxeViolations(page, `${path} at 375 px`);
			await expectVisibleFocusOnEveryStop(page, `${path} at 375 px`);
		}
	});
}

test.describe("a Health Content post's body, source and topics", () => {
	let topic: SyntheticTerm;
	/** A post of each template for each trailing case, with a picture and without. */
	const posts: TrailingPost[] = [];
	/** Each template's post with no trailing part whose long summary outlasts its picture. */
	const tallHeader = {} as Record<TextTemplate, TrailingPost>;
	/** A Health Content post with two Health Topics, whose chips share a row. */
	let twoTopics: Post;

	/** Publish a `template` post holding `parts`, with `picture` and `summary` when given. */
	async function publishTrailingPost(
		template: TextTemplate,
		parts: readonly TrailingPart[],
		picture?: Picture & { id: string },
		summary?: string,
	): Promise<TrailingPost> {
		const label = [parts.join("-") || "none", picture && "pictured", summary && "tall"]
			.filter(Boolean)
			.join("-");
		const post = await publishPost(
			template,
			label,
			{
				...(parts.includes("body") ? { body: [portableTextBlock(BODY)] } : {}),
				...(parts.includes("source") ? { source_text: SOURCE } : {}),
				reviewed_at: REVIEWED_AT,
				...(picture ? { featured_image: { id: picture.id } } : {}),
			},
			{ summary, ...(parts.includes("topic") ? { taxonomies: { topic: [topic.slug] } } : {}) },
		);
		return { ...post, template, parts, ...(picture ? { picture } : {}) };
	}

	/** The paths of the posts with no body, source or topics. */
	const emptyPaths = () => [
		...posts.filter(({ parts }) => parts.length === 0).map(({ path }) => path),
		...TEXT_TEMPLATES.map((template) => tallHeader[template].path),
	];

	test.beforeAll(async () => {
		topic = await createOwnedTerm(admin, "topic", "ผู้สูงอายุ", ownedTerms);
		const alt = `${SYNTHETIC_FIXTURE_MARK} ภาพ One Page ของโพสต์`;
		const png = gradientPng("#0b6b57", "#f2d17a", ONE_PAGE_SIZE);
		const picture = { alt, png, id: await uploadSyntheticPicture(admin, alt, png) };
		for (const template of TEXT_TEMPLATES) {
			for (const withPicture of [true, false]) {
				for (const parts of TRAILING_CASES) {
					posts.push(await publishTrailingPost(template, parts, withPicture ? picture : undefined));
				}
			}
			tallHeader[template] = await publishTrailingPost(template, [], picture, LONG_SUMMARY);
		}
		const second = await createOwnedTerm(admin, "topic", "ไข้เลือดออก", ownedTerms);
		twoTopics = await publishPost(
			"health_content",
			"two-topics",
			{},
			{
				taxonomies: { topic: [topic.slug, second.slug] },
			},
		);
	});

	for (const template of TEXT_TEMPLATES) {
		const { kind } = TEMPLATES[template];
		for (const withPicture of [true, false]) {
			test(`a ${kind} post ${withPicture ? "with" : "without"} a picture shows its body, source and topics only when it has them, in their order 2 rem apart, the first 32 px under the field below 1,024 px and 40 px from it, or 32 px under the frame where it follows the frame, and ends with its last part, at 320, 375, 1023, 1024 and 1440 px`, async ({
				page,
			}) => {
				const cases = posts.filter(
					(post) => post.template === template && (post.picture !== undefined) === withPicture,
				);
				for (const post of cases) {
					await page.goto(post.path);
					const field = deepField(page);
					const trailing = trailingOf(page, topic);
					const shown = post.parts.flatMap((part) => trailing[part]);
					const pictureShown = post.picture && pictureParts(page, post.picture);
					const picture = pictureShown?.named ?? [];
					const framed: NamedPart[] = pictureShown ? [["the frame", pictureShown.frame]] : [];
					for (const viewport of LAYOUT_VIEWPORTS) {
						await page.setViewportSize(viewport);
						const label = `${post.title} at ${viewport.width} px`;
						const header = headerOf(page, post, template);
						const twoColumns = pictureShown !== undefined && viewport.width >= 1024;
						// From lg the frame is beside the text; below it, it comes after the header.
						const column = twoColumns ? [...header, ...shown] : [...header, ...picture, ...shown];
						await expectStacked(label, column);
						if (twoColumns) {
							await expectPictureBeside(
								pictureShown.shown,
								titleOf(page, post),
								[...header, ...shown],
								label,
							);
							expect(
								(await boxOf(pictureShown.frame, `${label}: the frame`)).width,
								`${label}: the frame fills its 28 rem column`,
							).toBeCloseTo(FRAME_COLUMN, 0);
						}
						for (const part of (["body", "source", "topic"] as const).filter(
							(part) => !post.parts.includes(part),
						)) {
							const [name, absent] = trailing[part][0];
							await expect(absent, `${label}: no ${name}`).toHaveCount(0);
						}
						if (shown.length > 0) {
							// The text starts under the frame where the frame comes before it, else under the
							// field (Product Owner, 2026-11-14: #285 comment 6877659654, item 2).
							const [aboveName, above] =
								pictureShown && !twoColumns ? framed[0] : (["the field", field] as NamedPart);
							const under =
								pictureShown && !twoColumns
									? TEXT_UNDER_FRAME
									: viewport.width >= 1024
										? TEXT_UNDER_FIELD.fromLg
										: TEXT_UNDER_FIELD.belowLg;
							const [firstName, first] = shown[0];
							const aboveBox = await boxOf(above, `${label}: ${aboveName}`);
							const firstBox = await boxOf(first, `${label}: ${firstName}`);
							const gap = firstBox.y - aboveBox.y - aboveBox.height;
							if (post.parts[0] === "topic") {
								// The topics' heading sits under their own divider and padding (TopicPills.astro),
								// so the space before the section is a lower bound on the heading's space.
								expect(
									gap,
									`${label}: ${firstName} is at least ${under} px under ${aboveName}`,
								).toBeGreaterThanOrEqual(under - 0.5);
							} else {
								expect(gap, `${label}: ${firstName} is ${under} px under ${aboveName}`).toBeCloseTo(
									under,
									0,
								);
							}
							for (const [index, [name, part]] of shown.entries()) {
								if (index === 0 || name === "the topics") continue;
								const [prevName, prev] = shown[index - 1];
								const prevBox = await boxOf(prev, `${label}: ${prevName}`);
								const box = await boxOf(part, `${label}: ${name}`);
								const apart = box.y - prevBox.y - prevBox.height;
								if (name === "the topics' heading") {
									expect(
										apart,
										`${label}: ${name} at least 2 rem under ${prevName}`,
									).toBeGreaterThanOrEqual(TRAILING_GAP - 0.5);
								} else {
									expect(apart, `${label}: ${name} 2 rem under ${prevName}`).toBeCloseTo(
										TRAILING_GAP,
										0,
									);
								}
							}
						}
						expect(
							await spaceAfter(
								page,
								[["the field", field], ...header, ...framed, ...picture, ...shown],
								label,
							),
							`${label}: nothing empty follows the post's last part`,
						).toBeCloseTo(0, 0);
					}
				}
			});
		}
	}

	test("at 1440 px a Health Content post with no body, source or topics ends with the frame where the frame is the taller, and with the field where the header is, with no empty row after it; เปิดภาพขนาดเต็ม links to the file", async ({
		page,
	}) => {
		for (const template of TEXT_TEMPLATES) {
			const pictureTaller = posts.find(
				(post) => post.template === template && post.parts.length === 0 && post.picture,
			)!;
			for (const [post, taller] of [
				[pictureTaller, "frame"],
				[tallHeader[template], "field"],
			] as const) {
				await page.goto(post.path);
				const label = `${post.title} at 1440 px, its ${taller} the taller`;
				const field = deepField(page);
				const header = headerOf(page, post, template);
				const picture = pictureParts(page, post.picture!);
				await expectStacked(label, header);
				await expectPictureBeside(picture.shown, titleOf(page, post), header, label);
				const fieldEnd = await boxOf(field, label);
				const frameEnd = await boxOf(picture.frame, label);
				expect(
					taller === "field"
						? fieldEnd.y + fieldEnd.height > frameEnd.y + frameEnd.height
						: frameEnd.y + frameEnd.height > fieldEnd.y + fieldEnd.height,
					`${label}: the ${taller} is the taller`,
				).toBe(true);
				const space = await spaceAfter(
					page,
					[["the field", field], ...header, ["the frame", picture.frame], ...picture.named],
					label,
				);
				await expectFullSizeLinks(page, post.picture!.png, label);
				expect(
					space,
					`${label}: the post ends with its ${taller}, with no empty row after it`,
				).toBeCloseTo(0, 0);
			}
		}
	});

	test("while a Health Content post whose header is taller than its picture scrolls at 1440 px, the frame stays in view beside the header and stops where the field ends", async ({
		page,
	}) => {
		for (const template of TEXT_TEMPLATES) {
			const post = tallHeader[template];
			await page.goto(post.path);
			await expectImageLoaded(pictureOf(page, post.picture!), `${post.title}: the picture`);
			await expectFrameFollows(page, titleOf(page, post), deepField(page));
		}
	});

	test("a Health Content post's Health Topics are chips under ประเด็นสุขภาพ: white with a 1.5 px border-default edge and brand-primary words, brand-primary with white words under the pointer, 44 px high at 320, 375 and 1440 px, 13 / 20 then 14 / 22 from 640 px and 8 then 10 px apart, each opening the list it narrows, shown at once with no effect and nothing past the window; a post without a topic shows neither the heading nor a chip", async ({
		page,
	}) => {
		const colours = {} as Record<"white" | "edge" | "primary", string>;
		for (const template of TEXT_TEMPLATES) {
			const { kind } = TEMPLATES[template];
			const withTopic = posts.find(
				(post) =>
					post.template === template && post.parts.length === 1 && post.parts[0] === "topic",
			)!;
			const withoutTopic = posts.find(
				(post) => post.template === template && !post.parts.includes("topic"),
			)!;
			await page.goto(withoutTopic.path);
			const absent = page.getByRole("main");
			await expect(
				absent.getByRole("heading", { name: TOPICS_HEADING }),
				`${kind}: no heading`,
			).toHaveCount(0);
			await expect(absent.getByRole("link", { name: topic.label }), `${kind}: no chip`).toHaveCount(
				0,
			);

			await page.goto(withTopic.path);
			colours.white ??= await tokenColor(page, "surface-base");
			colours.edge ??= await tokenColor(page, "border-default");
			colours.primary ??= await tokenColor(page, "brand-primary");
			const chip = page.getByRole("main").getByRole("link", { name: topic.label, exact: true });
			const list = "/health/content";
			await expect(chip, `${kind}: the chip's address`).toHaveAttribute(
				"href",
				`${list}?topic=${topic.slug}`,
			);
			// The heading and the chips show at once, with no effect, even where motion is allowed.
			await page.emulateMedia({ reducedMotion: "no-preference" });
			await page.reload();
			const heading = page.getByRole("main").getByRole("heading", { name: TOPICS_HEADING });
			const chips = page
				.getByRole("main")
				.getByRole("list")
				.filter({ has: page.getByRole("link", { name: topic.label, exact: true }) });
			expect(await heldBack(chips), `${kind}: no chip held back`).toEqual([]);
			expect(await heldBack(heading), `${kind}: the heading not held back`).toEqual([]);
			expect(await entersAfter(chip), `${kind}: the chip has no entrance`).toBe(-1);
			expect(await entersAfter(heading), `${kind}: the heading has no entrance`).toBe(-1);
			await page.emulateMedia({ reducedMotion: "reduce" });
			for (const viewport of [MOBILE_VIEWPORT, PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
				await page.setViewportSize(viewport);
				const label = `${kind} at ${viewport.width} px`;
				await expectNoHorizontalScroll(page, label);
				expect((await boxOf(chip, label)).height, `${label}: the chip is 44 px high`).toBeCloseTo(
					44,
					0,
				);
				await page.mouse.move(0, 0);
				await expect(chip, `${label}: white`).toHaveCSS("background-color", colours.white);
				// Chromium draws the 1.5 px edge on a whole CSS pixel and reads it 1px
				// (docs/agents/playwright-test-1.63.0.md "Computed styles").
				await expect(chip, `${label}: the 1.5 px edge`).toHaveCSS("border-top-width", "1px");
				await expect(chip, `${label}: a border-default edge`).toHaveCSS(
					"border-top-color",
					colours.edge,
				);
				await expect(chip, `${label}: brand-primary words`).toHaveCSS("color", colours.primary);
				await chip.hover();
				await expect(chip, `${label}, under the pointer: brand-primary`).toHaveCSS(
					"background-color",
					colours.primary,
				);
				await expect(chip, `${label}, under the pointer: white words`).toHaveCSS(
					"color",
					colours.white,
				);
			}
			await chip.click();
			await expect(page, `${kind}: the chip opens the list it narrows`).toHaveURL(
				`${list}?topic=${topic.slug}`,
			);
			await expect(page.getByLabel(TOPICS_HEADING), `${kind}: the list's topic`).toHaveValue(
				topic.slug,
			);
		}

		// The chip changes its type, side padding and spacing at 640 px (Product Owner,
		// #286 comment 6876267675, item 1).
		await page.goto(twoTopics.path);
		const pair = page
			.getByRole("main")
			.getByRole("list")
			.filter({ has: page.getByRole("link", { name: topic.label, exact: true }) })
			.getByRole("link");
		await expect(pair, "the post's two chips").toHaveCount(2);
		for (const [width, font, padding, gap] of [
			[639, "13px", "12px", 8],
			[640, "14px", "16px", 10],
		] as const) {
			await page.setViewportSize({ width, height: 900 });
			const at = `two chips at ${width} px`;
			for (const chip of await pair.all()) {
				await expect(chip, `${at}: the chip's type`).toHaveCSS("font-size", font);
				await expect(chip, `${at}: the chip's side padding`).toHaveCSS("padding-left", padding);
			}
			const first = await boxOf(pair.nth(0), `${at}: the first`);
			const next = await boxOf(pair.nth(1), `${at}: the second`);
			// A synthetic label is long, so the second chip may wrap: the gap is the same across rows.
			const sameRow = Math.abs(next.y - first.y) < 0.5;
			const apart = sameRow ? next.x - first.x - first.width : next.y - first.y - first.height;
			expect(apart, `${at}: the chips are ${gap} px apart`).toBeCloseTo(gap, 0);
		}
	});

	testPostAccessibility("the post pages with no body, source or topics", emptyPaths);
	testPostAccessibility("the post pages with a body, a source and Health Topics", () =>
		posts.filter(({ parts }) => parts.length === 3).map(({ path }) => path),
	);
});

// A News item's page (Feature 021 #699; spec #692 "A News item"; Product Owner, 2026-12-28: #699
// comment 8145570671): the light hero with the picture whole in its card, or centred without one;
// the text in one column; the pictures at the end of its body under ภาพเพิ่มเติม. The newest News at
// its foot are in public-news.spec.ts.
test.describe("a News item's page", () => {
	const MORE = "ภาพเพิ่มเติม";
	/** Hardly wider than high, so in the card its height holds it back, as a square one's does. */
	const BROAD = { width: 1000, height: 900 };
	const SQUARE = { width: 900, height: 900 };
	const TALL = { width: 900, height: 1300 };
	/** Smaller than its place in the card at every width. */
	const SMALL = { width: 200, height: 120 };
	/** The size of a file EmDash could not read the size of. */
	const UNSIZED = { width: 400, height: 600 };
	const MIDDLE_TEXT = `${SYNTHETIC_FIXTURE_MARK} ข้อความหลังภาพประกอบ`;

	/** A News whose picture has one of the shapes a card shows. */
	interface Shape {
		name: string;
		path: string;
		alt: string;
		size: { width: number; height: number };
		/** Whether the picture is recorded as higher than it is wide. */
		portrait: boolean;
	}
	const shapes: Shape[] = [];
	/** A News without a picture that has two Health Topics, and one whose picture was deleted. */
	let topical: Post;
	let gone: Post;
	/** A News with its body alone, one with its source alone, and one with its title alone. */
	let bodyAlone: Post;
	let sourceAlone: Post;
	let titleAlone: { path: string; title: string };
	/** A News with a picture between its paragraphs and four at the end of its body. */
	let gallery: Post;
	/** The words that name each of the four, in order, the caption of the second, and their files. */
	const further: { name: string; png: Uint8Array<ArrayBuffer> }[] = [];
	let betweenAlt: string;
	let caption: string;
	/** A News with a picture whose body holds one more picture and no words. */
	let picturesAlone: Post;

	/** The parts of a News item's page, as the page shows them now. */
	function newsParts(page: Page, post: { title: string; summary?: string }) {
		const main = page.getByRole("main");
		const hero = main.getByTestId("page-hero");
		const more = main.getByRole("region", { name: MORE, exact: true });
		return {
			main,
			hero,
			breadcrumb: hero.getByRole("navigation", { name: BREADCRUMB }),
			date: hero.getByText(/^เผยแพร่ /),
			title: hero.getByRole("heading", { level: 1, name: post.title, exact: true }),
			summary: hero.getByText(post.summary ?? "no summary", { exact: true }),
			topics: hero.getByRole("navigation", { name: TOPICS_HEADING, exact: true }),
			card: hero.getByTestId("picture-frame"),
			body: main.getByText(BODY, { exact: true }),
			source: main.getByText(`แหล่งที่มา: ${SOURCE}`, { exact: true }),
			more,
			pictures: more.getByRole("list").getByRole("link"),
		};
	}

	/** How the hero of a News item's page lies as the page is laid out now. */
	function newsHeroForm(page: Page, post: { title: string; summary?: string }) {
		const { hero, breadcrumb, date, title, summary, topics, card } = newsParts(page, post);
		return heroFormOf(page, {
			hero,
			words: [breadcrumb, date, title, summary, topics],
			title,
			card,
		});
	}

	/** `share` of the window's width, in px, held between `least` and `most`. */
	const fluid = (width: number, least: number, share: number, most: number) =>
		Math.min(most, Math.max(least, width * share));

	/** The box of the section `part` stands in, and the section's ground. */
	const sectionOf = (part: Locator) =>
		part.evaluate((element) => {
			let section = element;
			while (getComputedStyle(section).backgroundColor === "rgba(0, 0, 0, 0)") {
				section = section.parentElement!;
			}
			const { top, bottom } = section.getBoundingClientRect();
			return { top, bottom, ground: getComputedStyle(section).backgroundColor };
		});

	/** An image block for the body, of a picture whose alt text the media library holds. */
	async function bodyPicture(
		block: { alt?: string; caption?: string },
		png: Uint8Array<ArrayBuffer>,
		libraryAlt?: string,
	) {
		const uploaded = await uploadSyntheticMedia(admin, { file: { bytes: png, type: "image/png" } });
		if (libraryAlt !== undefined) {
			const described = await setMediaAlt(admin, uploaded.mediaId!, libraryAlt);
			expect(described.ok, `the alt text: ${nativeRefusalOf(described)}`).toBe(true);
		}
		const image = portableTextImage(uploaded, block.alt ?? "");
		return { mediaId: uploaded.mediaId!, block: { ...image, ...block } };
	}

	test.beforeAll(async ({ browser }) => {
		shapes.push({
			name: "a One Page",
			path: pictured.news.path,
			alt: pictured.news.alt,
			size: ONE_PAGE_SIZE,
			portrait: true,
		});
		for (const [name, size] of [
			["a landscape picture", BROAD],
			["a square picture", SQUARE],
			["a tall picture", TALL],
			["a small picture", SMALL],
		] as const) {
			const alt = `${SYNTHETIC_FIXTURE_MARK} ภาพ ${name}`;
			const id = await uploadSyntheticPicture(admin, alt, gradientPng("#0b6b57", "#f2d17a", size));
			const { path } = await publishPost("news", name.replaceAll(" ", "-"), {
				featured_image: { id },
			});
			shapes.push({ name, path, alt, size, portrait: size.height > size.width });
		}
		const canvas = await browser.newPage();
		const jpeg = unsizedPhoto(await canvasJpeg(canvas, UNSIZED));
		await canvas.close();
		const { mediaId } = await uploadSyntheticMedia(admin, {
			filename: "news-page-unsized.jpg",
			file: { bytes: new Uint8Array(jpeg), type: "image/jpeg" },
		});
		const unsizedAlt = `${SYNTHETIC_FIXTURE_MARK} ภาพที่ไม่ทราบขนาด`;
		expect((await setMediaAlt(admin, mediaId!, unsizedAlt)).ok, "its alt text").toBe(true);
		const { path } = await publishPost("news", "unsized", { featured_image: { id: mediaId } });
		const name = "a picture of no recorded size";
		shapes.push({ name, path, alt: unsizedAlt, size: UNSIZED, portrait: false });

		topical = await publishPost(
			"news",
			"topical",
			{ body: [portableTextBlock(BODY)] },
			{ taxonomies: { topic: newsTopics.map(({ slug }) => slug) } },
		);
		const deleted = await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพที่ถูกลบ`);
		gone = await publishPost("news", "picture-gone", { featured_image: { id: deleted } });
		bodyAlone = await publishPost("news", "body-alone", { body: [portableTextBlock(BODY)] });
		sourceAlone = await publishPost("news", "source-alone", { source_text: SOURCE });
		const bare = await createSyntheticDraft(admin, "news", "ข่าว", "title-alone");
		await publishEntryAt(admin, "news", bare.id);
		titleAlone = { path: TEMPLATES.news.path(bare.slug), title: bare.title };

		const png = (from: string, size = BROAD) => gradientPng(from, "#bae0cf", size);
		betweenAlt = `${SYNTHETIC_FIXTURE_MARK} ภาพระหว่างย่อหน้า`;
		caption = `${SYNTHETIC_FIXTURE_MARK} คำบรรยายภาพที่สอง`;
		const names = [
			`${SYNTHETIC_FIXTURE_MARK} ภาพท้ายเนื้อข่าว`,
			`${SYNTHETIC_FIXTURE_MARK} ชื่อภาพจากคลังสื่อ`,
			`${SYNTHETIC_FIXTURE_MARK} คำบรรยายแทนชื่อภาพ`,
			"ภาพที่ 4",
		];
		const files = [png("#0b6b57"), png("#123c33", TALL), png("#f2d17a"), png("#e8f0d9", SQUARE)];
		further.push(...names.map((name, index) => ({ name, png: files[index] })));
		const between = await bodyPicture({ alt: betweenAlt }, png("#d1ebde"));
		const first = await bodyPicture({ alt: names[0] }, files[0]);
		const second = await bodyPicture({ caption }, files[1], names[1]);
		const third = await bodyPicture({ caption: names[2] }, files[2]);
		const fourth = await bodyPicture({}, files[3]);
		const lost = await bodyPicture({ alt: `${SYNTHETIC_FIXTURE_MARK} ภาพที่หาย` }, png("#bfdcce"));
		gallery = await publishPost("news", "gallery", {
			body: [
				portableTextBlock(BODY),
				between.block,
				portableTextBlock(MIDDLE_TEXT),
				first.block,
				lost.block,
				{ _type: "gallery", _key: "gallery", images: [second.block, third.block], columns: 2 },
				fourth.block,
				portableTextBlock(""),
			],
		});
		const own = await bodyPicture({ alt: names[0] }, files[0]);
		const lead = await uploadSyntheticPicture(admin, `${SYNTHETIC_FIXTURE_MARK} ภาพนำ`, files[2]);
		picturesAlone = await publishPost("news", "pictures-alone", {
			body: [own.block],
			featured_image: { id: lead },
		});
		for (const id of [deleted, lost.mediaId]) {
			const removed = await deleteMedia(admin, id);
			expect(removed.ok, `deleting the picture: ${nativeRefusalOf(removed)}`).toBe(true);
		}
	});

	test("with a picture it opens on the light hero: the breadcrumb, เผยแพร่ and the date, the title as the page's one H1, the summary with its line breaks and the Health Topics as chips to their lists, one under another, with no category and no ประเด็นสุขภาพ under the text; the card stands at their right from 1,024 px, 45 to 55 and 56 px between, and 36 px under them below, two drawings at its corners reach no word, and the wave takes the white of the next section", async ({
		page,
	}) => {
		const post = pictured.news;
		await page.goto(post.path);
		const { main, hero, date, title, summary, topics, card } = newsParts(page, post);
		const white = await tokenColor(page, "surface-base");
		const seen: Record<string, unknown> = {
			headings: await page.getByRole("heading", { level: 1 }).allTextContents(),
			date: (await date.count()) === 1 && (await date.textContent())?.replace(/\s+/g, " ").trim(),
			dateLook:
				(await date.count()) === 1 &&
				(await date.evaluate((element) => {
					const { color, fontSize, backgroundColor } = getComputedStyle(element);
					return { color, fontSize, backgroundColor };
				})),
			topics: await topics.getByRole("link").evaluateAll((links) =>
				links.map((link) => ({
					label: link.textContent.trim(),
					href: link.getAttribute("href"),
					current: link.getAttribute("aria-current"),
					ground: getComputedStyle(link).backgroundColor,
					tall: link.getBoundingClientRect().height >= 44,
				})),
			),
			// The words after staff's line break start a line, wherever the column wraps the rest.
			summaryBreaks:
				(await summary.count()) === 1 &&
				(await summary.evaluate((element) => {
					const words = element.firstChild as Text;
					const line = (at: number) => {
						const range = document.createRange();
						range.setStart(words, at);
						range.setEnd(words, at + 1);
						return range.getBoundingClientRect();
					};
					const typed = words.data.trimEnd().indexOf("\n");
					const after = line(typed + 1);
					return typed > 0 && after.top > line(typed - 1).top && after.left < line(typed - 1).left;
				})),
			category: await main.getByText(category.label).count(),
			topicsUnderText: await main.getByRole("heading", { name: TOPICS_HEADING }).count(),
			wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
		};
		const expected: typeof seen = {
			headings: [post.title],
			date: `เผยแพร่ ${thaiDate(new Date().toISOString())}`,
			dateLook: {
				color: await tokenColor(page, "text-secondary-on-soft"),
				fontSize: "14px",
				backgroundColor: "rgba(0, 0, 0, 0)",
			},
			topics: newsTopics.map(({ label, slug }) => ({
				label,
				href: `/news/health?topic=${slug}`,
				current: null,
				ground: white,
				tall: true,
			})),
			summaryBreaks: true,
			category: 0,
			topicsUnderText: 0,
			wave: { wave: white, whole: true, next: white },
		};
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			const box = await shownBox(card);
			const heading = await shownBox(title);
			const chips = await shownBox(topics);
			seen[width] = {
				form: await newsHeroForm(page, post),
				titleSize: heading && Math.round((await textStyle(title)).size * 10) / 10,
				columns:
					box &&
					heading &&
					(width >= 1024
						? [
								Math.round(box.x - heading.x - heading.width),
								(heading.width / box.width).toFixed(2),
							]
						: chips && Math.round(box.y - chips.y - chips.height)),
			};
			expected[width] = {
				form: {
					words: 5,
					stacked: true,
					centred: false,
					aligned: false,
					card: width >= 1024 ? "beside" : "under",
					drawings: ["megaphone", "heart"],
					hidden: true,
					covered: [],
				},
				titleSize: Math.round(fluid(width, 26, 0.034, 44) * 10) / 10,
				columns: width >= 1024 ? [56, (45 / 55).toFixed(2)] : 36,
			};
		}
		expect(seen, "the hero of a News with a picture").toEqual(expected);
	});

	test("the picture shows whole in a white card, 14 px inside it and centred on surface-soft, never enlarged: 480 px high at most and 66% of the window, a portrait one 620 px and 78%, a picture of no recorded size as a landscape one; เปิดภาพขนาดเต็ม stands under it at the card's right, 44 px high; from 1,024 px the words start at the top beside a portrait picture and stand half-way beside any other", async ({
		page,
	}) => {
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const { name, path, alt, size, portrait } of shapes) {
			await page.goto(path);
			const card = frameOf(page);
			const picture = page.getByRole("main").getByRole("img", { name: alt, exact: true });
			const words = pictureLink(page).getByText(FULL_SIZE, { exact: true });
			const soft = await tokenColor(page, "surface-soft");
			const white = await tokenColor(page, "surface-base");
			for (const [width, height] of [
				[1440, 900],
				[1440, 720],
				[1024, 900],
				[1023, 900],
				[640, 900],
				[639, 900],
				[375, 812],
				[320, 640],
			]) {
				await page.setViewportSize({ width, height });
				const key = `${name} at ${width} × ${height}`;
				if (!(await shownBox(card))) {
					seen[key] = "no card";
					expected[key] = "a card";
					continue;
				}
				// It scrolls the page to the picture, so the boxes are read after it.
				const shown = await expectPictureWhole(picture, key);
				const box = await boxOf(card, `${key}: the card`);
				const at = await boxOf(picture, key);
				const label = await boxOf(words, `${key}: ${FULL_SIZE}`);
				const firstWords = await boxOf(page.getByText(/^เผยแพร่ /), `${key}: the date`);
				const lastWords = await boxOf(
					page.getByTestId("page-hero").getByText(/สรุปข่าว/),
					`${key}: the summary`,
				);
				const middleOf = (from: number, to: number) => (from + to) / 2;
				const apart =
					middleOf(firstWords.y, lastWords.y + lastWords.height) - box.y - box.height / 2;
				const ceiling = portrait ? Math.min(620, height * 0.78) : Math.min(480, height * 0.66);
				const scale = Math.min(1, ceiling / size.height, (box.width - 28) / size.width);
				const [wide, tall] = [size.width * scale, size.height * scale];
				const near = Math.abs(shown.width - wide) <= 1 && Math.abs(shown.height - tall) <= 1;
				seen[key] = {
					size: near ? [wide, tall] : [shown.width, shown.height],
					top: Math.round(at.y - box.y),
					centred: Math.abs(at.x + at.width / 2 - box.x - box.width / 2) <= 1,
					ground: (await sectionOf(picture)).ground,
					card: await card.evaluate((element) => {
						const { backgroundColor, borderTopLeftRadius } = getComputedStyle(element);
						return [backgroundColor, borderTopLeftRadius];
					}),
					wordsUnder: label.y >= at.y + at.height,
					wordsTall: label.height >= 44,
					wordsFromRight: Math.round(box.x + box.width - label.x - label.width),
					beside:
						width < 1024
							? "under"
							: portrait
								? Math.round(firstWords.y - box.y)
								: Math.abs(apart) <= 1,
				};
				expected[key] = {
					size: [wide, tall],
					top: 14,
					centred: true,
					ground: soft,
					card: [white, "28px"],
					wordsUnder: true,
					wordsTall: true,
					wordsFromRight: 20,
					beside: width < 1024 ? "under" : portrait ? Math.round(fluid(width, 16, 0.03, 44)) : true,
				};
			}
		}
		expect(seen, "the picture in the hero's card").toEqual(expected);
	});

	test("without a picture, or with one whose file was deleted, the hero is one centred column with its chips, from 1,024 px at most 864 px wide with a heart and a megaphone at its top corners and none below, and no card, no picture and no เปิดภาพขนาดเต็ม", async ({
		page,
	}) => {
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const [post, words] of [
			[topical, 5],
			[gone, 4],
		] as const) {
			await page.goto(post.path);
			const { main, title } = newsParts(page, post);
			seen[post.title] = {
				pictures: await main.getByTestId("page-hero").locator("img").count(),
				links: await main.getByRole("link", { name: FULL_SIZE }).count(),
			};
			expected[post.title] = { pictures: 0, links: 0 };
			for (const width of HERO_WIDTHS) {
				await page.setViewportSize({ width, height: 900 });
				const wide = await shownBox(title);
				seen[`${post.title} at ${width} px`] = {
					form: await newsHeroForm(page, post),
					width: wide && (width < 1024 || wide.width <= 864.5),
				};
				expected[`${post.title} at ${width} px`] = {
					form: {
						words,
						stacked: true,
						centred: true,
						aligned: true,
						card: "none",
						drawings: width >= 1024 ? ["heart", "megaphone"] : [],
						hidden: true,
						covered: [],
					},
					width: true,
				};
			}
		}
		expect(seen, "the hero of a News without a picture").toEqual(expected);
	});

	test("the text is one centred column on white, 960 px wide at most, 12 to 28 px under the hero with 28 to 56 px under it, the source after the body; the picture scrolls away with the hero; a body or a source stands alone, and a News with neither has no text section and no gap for one", async ({
		page,
	}) => {
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		const white = await (async () => {
			await page.goto(pictured.news.path);
			return tokenColor(page, "surface-base");
		})();
		for (const [name, post, has] of [
			["both", pictured.news, ["body", "source"]],
			["a body", bodyAlone, ["body"]],
			["a source", sourceAlone, ["source"]],
		] as const) {
			await page.goto(post.path);
			const parts = newsParts(page, post);
			seen[name] = [await parts.body.count(), await parts.source.count()];
			expected[name] = (["body", "source"] as const).map((part) =>
				(has as readonly string[]).includes(part) ? 1 : 0,
			);
			for (const width of [320, 375, 767, 768, 1007, 1008, 1024, 1440]) {
				await page.setViewportSize({ width, height: 900 });
				const key = `${name} at ${width} px`;
				const hero = await shownBox(parts.hero);
				const first = await boxOf(parts[has[0]], key);
				const last = await boxOf(parts[has.at(-1)!], key);
				const section = await sectionOf(parts[has[0]]);
				seen[key] = hero && {
					under: Math.round(first.y - hero.y - hero.height),
					width: Math.round(first.width),
					centred: Math.abs(first.x + first.width / 2 - width / 2) <= 1,
					sourceUnderBody: has.length === 2 && Math.round(last.y - first.y - first.height),
					ground: section.ground,
					after: Math.round(section.bottom - last.y - last.height),
				};
				expected[key] = {
					under: Math.round(fluid(width, 12, 0.02, 28)),
					width: Math.min(960, width - 2 * gutterAt(width)),
					centred: true,
					sourceUnderBody: has.length === 2 && 32,
					ground: white,
					after: Math.round(fluid(width, 28, 0.04, 56)),
				};
			}
		}
		await page.setViewportSize({ width: 1440, height: 500 });
		await page.goto(pictured.news.path);
		const before = await boxOf(frameOf(page), "the card");
		await page.evaluate(() => window.scrollTo(0, 300));
		seen.scrolled = Math.round(before.y - (await boxOf(frameOf(page), "the card")).y);
		expected.scrolled = 300;

		// The next section, the newest News, follows the hero at once.
		await page.goto(titleAlone.path);
		const { hero, main } = newsParts(page, titleAlone);
		const latest = main.getByRole("region", { name: "ข่าวล่าสุด", exact: true });
		const heroBox = await shownBox(hero);
		const latestBox = await shownBox(latest);
		seen.titleAlone = {
			form: await newsHeroForm(page, titleAlone),
			gap: heroBox && latestBox && Math.round(latestBox.y - heroBox.y - heroBox.height),
		};
		expected.titleAlone = {
			form: {
				words: 3,
				stacked: true,
				centred: true,
				aligned: true,
				card: "none",
				drawings: ["heart", "megaphone"],
				hidden: true,
				covered: [],
			},
			gap: 0,
		};
		expect(seen, "the text of a News").toEqual(expected);
	});

	test("the pictures at the end of the body stand under ภาพเพิ่มเติม with their count, on the page's colour, whole and as wide as their place, three to a row from 640 px and two below, each a link named by its alt text, else the library's, else its caption, else its place, its caption under it; a picture between paragraphs stays in the text, a deleted one is left out and not counted, and a News without such pictures has no section", async ({
		page,
	}) => {
		await page.goto(gallery.path);
		const { main, hero, body, more, pictures } = newsParts(page, gallery);
		const text = main.getByText(MIDDLE_TEXT, { exact: true });
		const between = main.getByRole("img", { name: betweenAlt, exact: true });
		const seen: Record<string, unknown> = {
			sections: await more.count(),
			heading: await more.getByRole("heading", { level: 2 }).allTextContents(),
			count: await more.getByText("4 รูป", { exact: true }).count(),
			names: await pictures
				.getByRole("img")
				.evaluateAll((images) => images.map((image) => image.getAttribute("alt"))),
			captionUnder: await more.getByText(caption, { exact: true }).evaluateAll((captions) =>
				captions.map((words) => {
					const link = words.parentElement!.querySelector("a")!;
					return Math.round(
						words.getBoundingClientRect().top - link.getBoundingClientRect().bottom,
					);
				}),
			),
			ground: (await more.count()) === 1 && (await sectionOf(more)).ground,
			between: [await between.count(), await more.getByRole("img", { name: betweenAlt }).count()],
		};
		const expected: typeof seen = {
			sections: 1,
			heading: [MORE],
			count: 1,
			names: further.map(({ name }) => name),
			captionUnder: [6],
			ground: await tokenColor(page, "bg-page"),
			between: [1, 0],
		};
		await expectStacked("the text around its picture", [
			["the first paragraph", body],
			["the picture", between],
			["the second paragraph", text],
		]);
		for (const width of [320, 375, 639, 640, 767, 768, 1024, 1099, 1100, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const boxes = await Promise.all((await pictures.all()).map((link) => link.boundingBox()));
			const [first, second] = boxes;
			const section = await shownBox(more);
			const perRow = width >= 640 ? 3 : 2;
			const gap = width >= 1100 ? 24 : width >= 768 ? 16 : 12;
			const column = Math.min(1200, width - 2 * gutterAt(width));
			seen[width] = first &&
				second &&
				section && {
					rows: await itemsPerRow(more.getByRole("listitem")),
					gap: Math.round(second.x - first.x - first.width),
					width: Math.round(first.width),
					above: Math.round((await boxOf(more.getByRole("heading"), MORE)).y - section.y),
				};
			expected[width] = {
				rows: perRow === 3 ? [3, 1] : [2, 2],
				gap,
				width: Math.round((column - (perRow - 1) * gap) / perRow),
				above: Math.round(fluid(width, 28, 0.04, 56)),
			};
		}
		for (const [index, picture] of (await pictures.getByRole("img").all()).entries()) {
			await expectImageLoaded(picture, `picture ${index + 1}`);
			await expectPictureFillsBox(picture, `picture ${index + 1}`);
		}

		// With no words in the body the section follows the hero, whose wave takes its colour.
		await page.goto(picturesAlone.path);
		const alone = newsParts(page, picturesAlone);
		seen.alone = {
			count: await alone.more.getByText("1 รูป", { exact: true }).count(),
			wave: (await alone.hero.count()) === 1 && (await waveAndNext(alone.hero)),
		};
		const tint = await tokenColor(page, "bg-page");
		expected.alone = { count: 1, wave: { wave: tint, whole: true, next: tint } };
		await page.goto(pictured.news.path);
		seen.none = await newsParts(page, pictured.news).more.count();
		expected.none = 0;
		expect((await hero.count()) <= 1, "one hero").toBe(true);
		expect(seen, "ภาพเพิ่มเติม").toEqual(expected);
	});

	test("the pictures of ภาพเพิ่มเติม open in the lightbox as one set with its counter, apart from the hero's picture, which opens alone; closed, the focus is back on the link, and each link is to the picture's own file", async ({
		page,
	}) => {
		const { counter, picture, next, close } = lightboxOf(page);
		await page.goto(picturesAlone.path);
		await pictureLink(page).click();
		await expect(picture).toBeVisible();
		await expect(counter, "the hero's picture alone").toBeHidden();

		await page.goto(gallery.path);
		const { pictures } = newsParts(page, gallery);
		await expect(pictures, "the four pictures").toHaveCount(4);
		for (const [index, { name, png }] of further.entries()) {
			const file = await page.request.get((await pictures.nth(index).getAttribute("href"))!);
			expect(Buffer.from(await file.body()).equals(Buffer.from(png)), `${name}: its file`).toBe(
				true,
			);
		}
		await pictures.nth(1).click();
		await expect(counter).toHaveText("2 / 4");
		await expect(picture).toHaveAccessibleName(further[1].name);
		await next.click();
		await expect(counter).toHaveText("3 / 4");
		await close.click();
		await expect(pictures.nth(1), "the focus on the picture that was pressed").toBeFocused();
	});

	test("nothing of the hero or the text waits as the page opens and its drawings play one round, where ภาพเพิ่มเติม shows as it comes into the window or takes the keyboard's focus; the hero's card keeps its place under the pointer; with reduced motion preferred, and on paper, nothing moves, and the page is as high either way", async ({
		page,
	}) => {
		const height = () => page.evaluate(() => document.documentElement.scrollHeight);
		const running = () => page.evaluate(() => document.getAnimations().length);
		const main = page.getByRole("main");
		await page.setViewportSize({ width: 1440, height: 500 });
		await page.goto(gallery.path);
		const { hero, title, summary, body, more, pictures } = newsParts(page, gallery);
		await expect(pictures, "the four pictures").toHaveCount(4);
		const still = { running: await running(), held: await heldBack(main), height: await height() };
		await page.emulateMedia({ reducedMotion: "no-preference", media: "print" });
		await page.goto(gallery.path);
		const paper = { running: await running(), held: await heldBack(main) };
		await page.emulateMedia({ media: "screen" });
		await page.goto(gallery.path);
		await pageDrawn(page);
		const last = more.getByRole("listitem").last();
		const moving = {
			atOnce: [await entersAfter(title), await entersAfter(summary), await entersAfter(body)],
			drawings: await drawingRounds(hero),
			waits: await shownOpacity(last),
			height: await height(),
			longest: Math.max(0, ...(await selfRunningEnds(page.locator("html")))) <= 5_000,
		};
		await last.scrollIntoViewIfNeeded();
		const comes = await settled(() => shownOpacity(last), 1);
		await page.goto(gallery.path);
		const focused = await readFocusBelowWindow(last);
		await page.setViewportSize(DESKTOP_VIEWPORT);
		await page.goto(pictured.news.path);
		const before = await boxOf(frameOf(page), "the card");
		await frameOf(page).hover();
		await page.waitForTimeout(400);
		expect({
			still,
			paper,
			moving,
			comes,
			focused,
			card: await boxOf(frameOf(page), "the card under the pointer"),
			drawings: await drawingRounds(newsParts(page, pictured.news).hero),
		}).toEqual({
			still: { running: 0, held: [], height: still.height },
			paper: { running: 0, held: [] },
			moving: {
				atOnce: [-1, -1, -1],
				drawings: roundsOf(["heart", "megaphone"]),
				waits: 0,
				height: still.height,
				longest: true,
			},
			comes: 1,
			focused: SHOWN_BY_FOCUS_ALONE,
			card: before,
			drawings: roundsOf(["megaphone", "heart"]),
		});
	});

	test("every text is whole from 320 to 1,440 px with the longest title and topic and a long web address in the summary, the source and a caption, as it is, with SC 1.4.12's spacing and at a text size of 200%; the page never scrolls sideways, the title is held to no number of lines and no drawing reaches a word", async ({
		page,
		playwright,
		baseURL,
	}) => {
		test.setTimeout(180_000);
		const topic = await createOwnedTerm(admin, "topic", LONGEST_TOPIC, ownedTerms);
		const address =
			"https://example.invalid/news/annual-health-service-plan-of-the-district-public-health-office-2570.pdf";
		const words = `${SYNTHETIC_FIXTURE_MARK} ${address}`;
		const own = await bodyPicture({ caption: words }, gradientPng("#0b6b57", "#f2d17a", BROAD));
		const paths: string[] = [];
		for (const image of [{ featured_image: { id: own.mediaId } }, {}]) {
			const draft = await createSyntheticDraft(admin, "news", LONGEST_TITLE, "long-page", {
				data: {
					summary: words,
					source_text: words,
					body: [portableTextBlock(words), own.block],
					...image,
				},
				taxonomies: { topic: [topic.slug, newsTopics[0].slug] },
			});
			await publishEntryAt(admin, "news", draft.id);
			paths.push(TEMPLATES.news.path(draft.slug));
		}
		const faults: string[] = [];
		const read = async (view: Page, state: string) => {
			for (const path of paths) {
				await view.goto(path);
				if (state === "spacing") await view.addStyleTag({ content: TEXT_SPACING });
				const hero = view.getByTestId("page-hero");
				const title = view.getByRole("heading", { level: 1 });
				if (!(await hero.count())) faults.push(`${path}: no hero`);
				for (const width of HERO_WIDTHS) {
					await view.setViewportSize({ width, height: 900 });
					const where = `${path}, ${state}, at ${width} px`;
					for (const check of [
						() => expectNoHorizontalScroll(view, where),
						() => expectNoTextCutOff(view, where, "main"),
					]) {
						await check().catch((error: Error) => faults.push(error.message.slice(0, 600)));
					}
					if (!(await holdsNoLines(title))) faults.push(`${where}: the title held`);
					if (await hero.count()) {
						for (const reached of await wordsUnderDrawings(hero)) {
							faults.push(`${where}: a drawing over ${reached}`);
						}
					}
				}
			}
		};
		await read(page, "as it is");
		await read(page, "spacing");
		await withLargeText({ playwright, baseURL }, (large) => read(large, "200%"));
		expect(faults).toEqual([]);
	});

	test("under forced colours the hero's card, its chips and the pictures of ภาพเพิ่มเติม keep an edge, and the hero draws no light", async ({
		page,
	}) => {
		await page.emulateMedia({ forcedColors: "active" });
		await page.goto(pictured.news.path);
		const { hero, topics, card } = newsParts(page, pictured.news);
		const seen: Record<string, unknown> = {
			card: await keepsEdge(card),
			chip: await keepsEdge(topics.getByRole("link").first()),
			lights: await hero.evaluateAll((heroes) =>
				heroes.flatMap((one) =>
					[one, ...one.querySelectorAll("*")]
						.map((part) => getComputedStyle(part).backgroundImage)
						.filter((image) => image.includes("gradient")),
				),
			),
		};
		await page.goto(gallery.path);
		seen.picture = await keepsEdge(newsParts(page, gallery).pictures.first());
		expect(seen).toEqual({ card: true, chip: true, lights: [], picture: true });
	});

	test("on the keyboard the focus goes from the breadcrumb to the chips, the picture's link and each picture of ภาพเพิ่มเติม, each ring whole; every target of the page is 44 px high and wide at least, at 320, 375 and 1440 px", async ({
		page,
	}) => {
		await page.goto(pictured.news.path);
		const { breadcrumb, topics } = newsParts(page, pictured.news);
		await breadcrumb.getByRole("link").last().focus();
		const order: boolean[] = [];
		for (const stop of [...(await topics.getByRole("link").all()), pictureLink(page)]) {
			await page.keyboard.press("Tab");
			order.push(await stop.evaluate((element) => element === document.activeElement));
			await expectFocusRingWhole(stop, "a stop of the hero");
		}
		await page.goto(gallery.path);
		const { pictures } = newsParts(page, gallery);
		await expect(pictures).toHaveCount(4);
		for (const picture of await pictures.all()) await expectFocusRingWhole(picture, "a picture");
		const small: string[][] = [];
		for (const { path } of [gallery, pictured.news]) {
			await page.goto(path);
			for (const width of [320, 375, 1440]) {
				await page.setViewportSize({ width, height: 900 });
				small.push(await smallTargets(page.getByRole("main")));
			}
		}
		expect({ order, small }).toEqual({
			order: [true, true, true],
			small: Array.from({ length: 6 }, () => []),
		});
	});

	test.describe("without JavaScript", () => {
		test.use({ javaScriptEnabled: false });

		test("the page shows its hero, its picture whole, its text, ภาพเพิ่มเติม and ข่าวล่าสุด, and each picture's link opens its file", async ({
			page,
		}) => {
			await page.goto(pictured.news.path);
			await expectPictureWhole(pictureOf(page, pictured.news), "the hero's picture");
			await expectFullSizeOpens(page, pictured.news.png, "the hero's picture");
			await page.goto(pictured.news.path);
			const { date, title, summary, topics, body } = newsParts(page, pictured.news);
			for (const part of [body, title, date, summary, topics]) await expect(part).toBeVisible();
			await page.goto(gallery.path);
			const { pictures } = newsParts(page, gallery);
			for (const picture of await pictures.getByRole("img").all()) {
				await expectPictureWhole(picture, "a further picture");
			}
			await expect(pictures).toHaveCount(4);
			const latest = page.getByRole("region", { name: "ข่าวล่าสุด", exact: true });
			for (const card of await latest.getByRole("article").all()) {
				await card.scrollIntoViewIfNeeded();
				await expect(card.getByRole("heading")).toBeVisible();
			}
			await expect(latest.getByRole("article")).toHaveCount(4);
		});
	});

	testPostAccessibility("the News pages with chips, a source and further pictures", () => [
		pictured.news.path,
		topical.path,
		gallery.path,
		titleAlone.path,
	]);
});

test.describe("accessibility and reflow", () => {
	/** Each template's post with a picture and without. */
	const paths = () =>
		ALL_TEMPLATES.flatMap((template) => [pictured[template].path, plain[template].path]);

	testPostAccessibility("the post pages", paths);
});
