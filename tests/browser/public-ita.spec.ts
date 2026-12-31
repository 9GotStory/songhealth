// The MOIT page (#123; spec #121 "Public routes" and "Testing Decisions", ADR 0006).
//
// A citizen or an assessor opens a MOIT at /ita/{slug} and reads its Evidence grouped under the
// manual's Requirements: one card per Requirement, with its sub-Requirements inside, and each piece
// of Evidence says what it is (a file with its type and size, a page of this site, another website,
// an email address or telephone number), its Round, and whether it is current information. One
// without an address to open is plain words, not a pill. A file whose media is gone shows
// "ไฟล์ไม่พร้อมให้บริการ" and nothing about storage. A draft, unpublished or trashed MOIT answers the
// site 404 unless a signed preview asks for the draft.
//
// The suite drives the single development runtime over public HTTP through the public-page harness
// (third-party request guard, axe with the WCAG 2.2 AA tag set, desktop and 320 px widths).
// Fixtures are synthetic MOITs whose Evidence blocks hold synthetic PDFs, made through the native
// API the way the Admin makes them and removed afterwards; the block types are the runtime's own
// model. The runtime may hold other MOITs (the demo dataset, the Product Owner's own), so the
// fixtures take a fiscal year no real MOIT has, and assertions look only at their own pages.
//
// Platform behaviour relied on (emdash 1.1.0):
// - A new entry's blocks need no `_key` or `_version` (src/schema/block-values.ts
//   normalizeBlockArray). A file inside a block, sent as the Admin's file picker sends it, is
//   normalised on save as a file field's is (src/emdash-runtime.ts, the block-field loop).
// - Deleting a media item removes its stored file, and the blocks that hold it keep their value
//   (src/api/handlers/media.ts handleMediaDelete).
// - EmDash serves a PDF as an attachment (src/astro/routes/api/media/file/[...key].ts).

import type { Locator, Page } from "@playwright/test";

import {
	createSyntheticMoit,
	deleteMedia,
	devAdminActor,
	fileBlock,
	linkBlock,
	MOIT_YEARS,
	nativeRefusalOf,
	publishEntryAt,
	removeSuiteFixtures,
	requirementBlock,
	SYNTHETIC_FIXTURE_MARK,
	syntheticSlug,
	trashEntry,
	unpublishEntry,
	uploadSyntheticPdf,
	type CmsActor,
	type DraftFields,
	type MoitFixture,
	type SyntheticPdf,
} from "./cms.helpers";
import {
	DESKTOP_VIEWPORT,
	HERO_WIDTHS,
	HOME_CRUMB,
	MOBILE_VIEWPORT,
	PHONE_VIEWPORT,
	SECTION_CRUMBS,
	boxOf,
	expect,
	expectBreadcrumb,
	expectFocusRingWhole,
	expectPreviewRenders,
	expectSiteNotFound,
	expectTextsWhole,
	fluid,
	gutterAt,
	heroLabelAsSpecified,
	heroPills,
	itemHeroAt,
	itemPageKeyboard,
	itemPageMotion,
	itemPageMotionAsSpecified,
	itemsPerRow,
	keepsEdge,
	lightsOf,
	linkFacts,
	readWholeAtTwoWidths,
	shownBox,
	siteTitleParts,
	sitemapLocations,
	smallTargets,
	test,
	testAccessibilityAndReflow,
	textStyle,
	thaiDate,
	tokenColor,
	tokenShadow,
	waveAndNext,
} from "./public.helpers";

/** The suite's fiscal year, so the fixtures stay apart from the runtime's own. */
const FISCAL_YEAR = MOIT_YEARS["public-ita.spec.ts"].only;

let admin: CmsActor;
let origin: string;

/** A synthetic MOIT draft of FISCAL_YEAR, numbered `number`, with `evidence` as its blocks. */
const createMoit = (
	label: string,
	number: number,
	evidence: Record<string, unknown>[],
	fields?: DraftFields,
) => createSyntheticMoit(admin, label, { year: FISCAL_YEAR, number, evidence }, fields);

/** Publish now. */
async function publish(moit: MoitFixture): Promise<void> {
	await publishEntryAt(admin, "moit", moit.id);
}

/** A card of the page: the Requirement headed `heading`, with its Evidence. */
function card(page: Page, heading: string) {
	return page
		.getByRole("main")
		.getByRole("group")
		.filter({ has: page.getByRole("heading", { level: 2, name: heading }) });
}

/** The label over the H1: "ITA ปีงบประมาณ พ.ศ. YYYY", its year on one line with "พ.ศ.". */
const YEAR_LABEL = `ITA ปีงบประมาณ พ.ศ.\u00a0${FISCAL_YEAR}`;

/** The facts in the hero, each its label and its words. */
const factsOf = (page: Page) =>
	page
		.getByTestId("page-hero")
		.locator("dl > div")
		.evaluateAll((all) =>
			all.map((fact) => ["dt", "dd"].map((part) => fact.querySelector(part)?.textContent?.trim())),
		);

/** The page's table of contents, its panel. */
const tableOfContents = (page: Page) => page.getByRole("navigation", { name: "สารบัญข้อกำหนด" });

/** The white card around the Evidence before the first Requirement, a part with no role. */
const leadCard = (page: Page) => page.getByTestId("lead-evidence");

/**
 * A Requirement title of 238 characters, the length of the longest the office has published (spec
 * #392 "Measured in the prototype"), in made-up words.
 */
const LONGEST_REQUIREMENT = "ข้อกำหนดทดสอบความยาวของชื่อข้อกำหนดที่ยาวที่สุดของตัวชี้วัด "
	.repeat(5)
	.slice(0, 237)
	.concat("ก");

/** A box's fill, shadow and corner. */
const boxLook = (part: Locator) =>
	part.evaluate((element) => {
		const style = getComputedStyle(element);
		return {
			fill: style.backgroundColor,
			shadow: style.boxShadow,
			radius: style.borderTopLeftRadius,
		};
	});

/** A box's padding, top, right, bottom and left, in px. */
const paddingOf = (part: Locator) =>
	part.evaluate((element) => {
		const style = getComputedStyle(element);
		return [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(
			(side) => Math.round(Number.parseFloat(side)),
		);
	});

/**
 * The words of `part` that show, leaving out a visually hidden text: one inside a box of 1 px or
 * less that clips what it holds, as `sr-only` makes it.
 */
const visibleWords = (part: Locator) =>
	part.evaluate((element) => {
		const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
		const words: string[] = [];
		const clipped = (box: Element) => {
			const { width, height } = box.getBoundingClientRect();
			return width <= 1 && height <= 1 && getComputedStyle(box).overflow !== "visible";
		};
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			let hidden = false;
			for (let box = node.parentElement; box && element.contains(box); box = box.parentElement) {
				hidden ||= clipped(box);
			}
			if (!hidden) words.push(node.textContent ?? "");
		}
		return words.join("").replace(/\s+/g, " ").trim();
	});

/** The parts of a Requirement card's head, its `summary`. */
function cardHead(group: Locator) {
	const head = group.locator("summary");
	return {
		head,
		tile: head.locator(':scope > [aria-hidden="true"]:not(svg)'),
		title: head.getByRole("heading", { level: 2 }),
		count: head.getByText(/^\d+ รายการ$/),
		chevron: head.locator("svg"),
	};
}

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
	origin = admin.baseUrl;
});

test.afterAll(() => removeSuiteFixtures(admin));

test("a MOIT page shows its header, and its Evidence grouped under its Requirements in block order, each pill with its Round, what it is and where it leads", async ({
	page,
	request,
}) => {
	const memo = await uploadSyntheticPdf(
		admin,
		`${SYNTHETIC_FIXTURE_MARK}-นโยบาย-${crypto.randomUUID().slice(0, 6)}.pdf`,
	);
	const report = await uploadSyntheticPdf(admin);
	const summary = `${SYNTHETIC_FIXTURE_MARK} ข้อมูลพื้นฐาน แผนและผลการดำเนินงาน`;
	// 23 Sep 2026 17:30 UTC is already 24 Sep in Bangkok.
	const updatedOn = "2026-09-23T17:30:00.000Z";
	const moit = await createMoit(
		"detail",
		2,
		[
			requirementBlock("1", "ข้อมูลพื้นฐานที่เป็นปัจจุบัน"),
			linkBlock("1.1 ข้อมูลผู้บริหาร แสดงรายนาม", "/contact", { current: true }),
			fileBlock("1.2 นโยบายของผู้บริหาร", memo),
			linkBlock("1.3 กฎหมายที่เกี่ยวข้องกับการดำเนินงาน", "https://stopcorruption.moph.go.th/"),
			linkBlock("1.4 ช่องทางรับฟังความคิดเห็น", "mailto:saraban@example.go.th"),
			requirementBlock("2", "รายงานผลการดำเนินงานตามแผนปฏิบัติการประจำปี"),
			requirementBlock("2.1", "รายงานครึ่งปีแรก"),
			fileBlock("รายงานผลการดำเนินงานครึ่งปีแรก", report, {
				round: "รอบ 6 เดือน",
				note: "ต.ค. 2569 – มี.ค. 2570",
			}),
			requirementBlock("2.2", "รายงานทั้งปี"),
			fileBlock("รายงานผลการดำเนินงานทั้งปี", report, { round: "รอบ 12 เดือน" }),
		],
		{ data: { summary, updated_on: updatedOn } },
	);
	await publish(moit);

	const response = await page.goto(`/ita/${moit.slug}`);
	expect(response?.status(), "GET the MOIT page").toBe(200);
	const main = page.getByRole("main");
	await expect(main.getByRole("heading", { level: 1 })).toHaveText(moit.heading);
	await expect(main.getByText(YEAR_LABEL)).toBeVisible();
	await expect(main.getByText(summary)).toBeVisible();
	await expectBreadcrumb(
		page,
		[HOME_CRUMB, SECTION_CRUMBS.ita, [`ปีงบประมาณ ${FISCAL_YEAR}`, `/ita/${FISCAL_YEAR}`]],
		"MOIT 2",
	);

	const entries = tableOfContents(page).getByRole("link");
	await expect(entries).toHaveCount(2);
	await expect(entries.nth(0)).toHaveAccessibleName(
		/^1\s*ข้อมูลพื้นฐานที่เป็นปัจจุบัน\s*4 รายการ$/,
	);
	await expect(entries.nth(1)).toHaveAccessibleName(
		/^2\s*รายงานผลการดำเนินงานตามแผนปฏิบัติการประจำปี\s*2 รายการ$/,
	);

	await expect(main.getByRole("group").getByRole("heading", { level: 2 })).toHaveText([
		"1. ข้อมูลพื้นฐานที่เป็นปัจจุบัน",
		"2. รายงานผลการดำเนินงานตามแผนปฏิบัติการประจำปี",
	]);
	const first = card(page, "1. ข้อมูลพื้นฐานที่เป็นปัจจุบัน");
	await expect(first).toContainText("4 รายการ");
	await expect(first.getByRole("link")).toHaveText([
		/1\.1 ข้อมูลผู้บริหาร แสดงรายนาม/,
		/1\.2 นโยบายของผู้บริหาร/,
		/1\.3 กฎหมายที่เกี่ยวข้องกับการดำเนินงาน/,
		/1\.4 ช่องทางรับฟังความคิดเห็น/,
	]);
	// Each sub-Requirement's heading, then its own Evidence, in the order the card reads.
	const second = card(page, "2. รายงานผลการดำเนินงานตามแผนปฏิบัติการประจำปี");
	await expect(second.getByRole("heading", { level: 3 }).or(second.getByRole("link"))).toHaveText([
		"2.1 รายงานครึ่งปีแรก",
		/รายงานผลการดำเนินงานครึ่งปีแรก/,
		"2.2 รายงานทั้งปี",
		/รายงานผลการดำเนินงานทั้งปี/,
	]);

	const sitePage = first.getByRole("link", { name: /1\.1 ข้อมูลผู้บริหาร/ });
	await expect(sitePage, "a page of this site opens in place").toHaveAttribute("href", "/contact");
	await expect(sitePage).not.toHaveAttribute("target");
	await expect(sitePage).toContainText("หน้าเว็บของสำนักงาน");
	await expect(sitePage, "marked as current information").toContainText("ข้อมูลปัจจุบัน");

	const file = first.getByRole("link", { name: /1\.2 นโยบายของผู้บริหาร/ });
	await expect(file).toHaveAttribute("href", `/_emdash/api/media/file/${memo.storageKey}`);
	await expect(file, "downloads under its uploaded name").toHaveAttribute(
		"download",
		memo.filename,
	);
	await expect(file).toContainText("PDF, 2 KB");
	await expect(file, "ไม่ระบุรอบ shows no Round").not.toContainText("รอบ");
	await expect(file).not.toContainText("ข้อมูลปัจจุบัน");

	const external = first.getByRole("link", { name: /1\.3 กฎหมาย/ });
	await expect(external).toHaveAttribute("href", "https://stopcorruption.moph.go.th/");
	await expect(external, "another website opens in a new tab").toHaveAttribute("target", "_blank");
	await expect(external).toHaveAttribute("rel", "noopener");
	await expect(external).toContainText("stopcorruption.moph.go.th (เว็บไซต์ภายนอก)");
	await expect(external).not.toContainText("ข้อมูลปัจจุบัน");

	const mail = first.getByRole("link", { name: /1\.4 ช่องทางรับฟังความคิดเห็น/ });
	await expect(mail, "an email address opens in place").toHaveAttribute(
		"href",
		"mailto:saraban@example.go.th",
	);
	await expect(mail).not.toHaveAttribute("target");
	await expect(mail).toContainText("saraban@example.go.th");

	const firstHalf = second.getByRole("link", { name: /รายงานผลการดำเนินงานครึ่งปีแรก/ });
	await expect(firstHalf).toContainText("รอบ 6 เดือน");
	await expect(firstHalf, "the file's note").toContainText("ต.ค. 2569 – มี.ค. 2570");
	await expect(second.getByRole("link", { name: /รายงานผลการดำเนินงานทั้งปี/ })).toContainText(
		"รอบ 12 เดือน",
	);

	const served = await request.get(`/_emdash/api/media/file/${memo.storageKey}`);
	expect(served.status(), "EmDash serves the file at that address").toBe(200);
	expect(served.headers()["content-type"]).toBe("application/pdf");
	expect(served.headers()["content-disposition"], "as a download").toMatch(/^attachment/);
	expect(await factsOf(page), "the facts").toEqual([
		["หลักฐาน", "6 รายการ"],
		["ข้อกำหนด", "2 ข้อ"],
		["ปรับปรุงล่าสุด", thaiDate(updatedOn)],
	]);
});

test("a link block to the site's own full address leads to a page of this site and opens in place", async ({
	page,
}) => {
	// Without a file, so the production image's read-only media takes it too (#610).
	const moit = await createMoit("own-address", 3, [
		requirementBlock("1", "ช่องทางการติดต่อ"),
		linkBlock("1.1 ช่องทางการติดต่อสำนักงาน", `${origin}/contact`),
	]);
	await publish(moit);

	await page.goto(`/ita/${moit.slug}`);
	const { href, text, target } = await linkFacts(
		card(page, "1. ช่องทางการติดต่อ").getByRole("link", {
			name: /1\.1 ช่องทางการติดต่อสำนักงาน/,
		}),
	);
	expect({
		href,
		target,
		sitePage: text.includes("หน้าเว็บของสำนักงาน"),
		external: text.includes("เว็บไซต์ภายนอก"),
	}).toEqual({ href: `${origin}/contact`, target: null, sitePage: true, external: false });
});

/**
 * The text and address of each link the page's lists hold, the table of contents' and the pills',
 * leaving out the pill that shows `pill`.
 */
async function listedLinks(page: Page, pill: string): Promise<string[]> {
	return page
		.getByRole("main")
		.getByRole("listitem")
		.filter({ hasNotText: pill })
		.getByRole("link")
		.evaluateAll((links) =>
			links.map(
				(link) =>
					`${link.textContent?.replace(/\s+/g, " ").trim()} -> ${link.getAttribute("href")}`,
			),
		);
}

test("a file deleted from the library shows the unavailable pill with status 200 and no storage detail, and the rest of the page stays as it was", async ({
	page,
}) => {
	const kept = await uploadSyntheticPdf(admin);
	const gone = await uploadSyntheticPdf(
		admin,
		`${SYNTHETIC_FIXTURE_MARK}-ฟอร์มเผยแพร่-${crypto.randomUUID().slice(0, 6)}.pdf`,
	);
	const goneLabel = "1.2 ฟอร์มเผยแพร่";
	const moit = await createMoit("file-gone", 1, [
		requirementBlock("1", "คำสั่ง / ประกาศ ที่ระบุกรอบแนวทาง"),
		fileBlock("1.1 บันทึกข้อความเสนอ ผบห.", kept),
		fileBlock(goneLabel, gone, { round: "รอบ 12 เดือน" }),
		linkBlock("1.3 ข้อมูลการติดต่อหน่วยงาน", "/contact", { current: true }),
	]);
	await publish(moit);
	await page.goto(`/ita/${moit.slug}`);
	const main = page.getByRole("main");
	await expect(main.getByRole("link", { name: new RegExp(goneLabel) })).toBeVisible();
	const linksBefore = await listedLinks(page, goneLabel);
	const headingsBefore = await main.getByRole("heading").allTextContents();

	const removed = await deleteMedia(admin, gone.mediaId);
	expect(removed.ok, `deleting the media item: ${nativeRefusalOf(removed)}`).toBe(true);

	const response = await page.goto(`/ita/${moit.slug}`);
	expect(response?.status(), "the page still renders").toBe(200);
	const pill = main.getByRole("listitem").filter({ hasText: goneLabel });
	await expect(pill).toContainText("ไฟล์ไม่พร้อมให้บริการ");
	await expect(pill, "the Round still shows").toContainText("รอบ 12 เดือน");
	await expect(pill.getByRole("link", { name: goneLabel })).toHaveCount(0);
	await expect(pill.getByRole("link", { name: "ติดต่อเรา" })).toHaveAttribute("href", "/contact");
	const html = await page.content();
	for (const detail of [gone.storageKey, gone.mediaId, gone.filename]) {
		expect(html.includes(detail), `the page must not reveal ${detail}`).toBe(false);
	}
	expect(await listedLinks(page, goneLabel), "every other link stays").toEqual(linksBefore);
	expect(await main.getByRole("heading").allTextContents(), "every heading stays").toEqual(
		headingsBefore,
	);
	expect(await factsOf(page), "the facts count the file apart").toEqual([
		["หลักฐาน", "3 รายการ"],
		["ข้อกำหนด", "1 ข้อ"],
		["ไฟล์ที่ไม่พร้อมให้บริการ", "1 ไฟล์"],
	]);
});

test("a draft, unpublished or trashed MOIT and an unknown slug answer the site 404, and a signed preview renders the draft with the same hero", async ({
	page,
}) => {
	const evidence = [requirementBlock("1", "ข้อกำหนดของฉบับร่าง")];
	const draft = await createMoit("hidden-draft", 4, evidence);
	const unpublished = await createMoit("hidden-unpublished", 5, evidence);
	const trashed = await createMoit("hidden-trashed", 6, evidence);
	await publish(unpublished);
	await publish(trashed);
	expect((await unpublishEntry(admin, "moit", unpublished.id)).ok, "unpublish").toBe(true);
	expect((await trashEntry(admin, "moit", trashed.id)).ok, "trash").toBe(true);

	for (const moit of [draft, unpublished, trashed]) {
		await expectSiteNotFound(page, `/ita/${moit.slug}`, moit.title);
	}
	await expectSiteNotFound(page, `/ita/${syntheticSlug("no-such-moit")}`, "an unknown MOIT");
	await expectPreviewRenders(
		page,
		admin,
		"moit",
		{ ...draft, title: draft.heading },
		`/ita/${draft.slug}`,
	);
	await expect(card(page, "1. ข้อกำหนดของฉบับร่าง")).toBeVisible();
	// The same hero as a published MOIT's: the year's label, "MOIT 4" over the title, the facts.
	const hero = page.getByTestId("page-hero");
	expect(
		{
			label: await hero.getByText(YEAR_LABEL, { exact: true }).count(),
			prefix: await hero
				.getByRole("heading", { level: 1 })
				.getByText(/^MOIT 4$/)
				.count(),
			facts: await factsOf(page),
		},
		"the preview shows the hero",
	).toEqual({
		label: 1,
		prefix: 1,
		facts: [
			["หลักฐาน", "0 รายการ"],
			["ข้อกำหนด", "1 ข้อ"],
		],
	});
});

test("a MOIT page carries its title, description, absolute canonical address and OG tags, with the SEO fields first, and the sitemap lists it but never a draft", async ({
	page,
	request,
}) => {
	const { siteTitle, separator } = await siteTitleParts(admin);
	const meta = (selector: string) => page.locator(selector).first();
	const summary = `${SYNTHETIC_FIXTURE_MARK} สรุปตัวชี้วัดสำหรับเครื่องมือค้นหา`;
	const plain = await createMoit("seo-plain", 7, [], { data: { summary } });
	const seoTitle = `${SYNTHETIC_FIXTURE_MARK} ชื่อตัวชี้วัดสำหรับเครื่องมือค้นหา`;
	const seoDescription = `${SYNTHETIC_FIXTURE_MARK} คำอธิบายตัวชี้วัดจากช่อง SEO`;
	const tuned = await createMoit("seo-tuned", 8, [], {
		data: { summary },
		seo: { title: seoTitle, description: seoDescription },
	});
	const draft = await createMoit("seo-draft", 9, []);
	await publish(plain);
	await publish(tuned);

	const plainTitle = `MOIT 7 ${plain.title} · ITA ปีงบประมาณ ${FISCAL_YEAR}`;
	const plainAddress = `${origin}/ita/${plain.slug}`;
	await page.goto(`/ita/${plain.slug}`);
	await expect(page).toHaveTitle(`${plainTitle}${separator}${siteTitle}`);
	await expect(meta('meta[name="description"]')).toHaveAttribute("content", summary);
	await expect(meta('link[rel="canonical"]')).toHaveAttribute("href", plainAddress);
	await expect(meta('meta[property="og:title"]')).toHaveAttribute("content", plainTitle);
	await expect(meta('meta[property="og:url"]')).toHaveAttribute("content", plainAddress);
	await expect(meta('meta[name="robots"]')).toHaveCount(0);

	await page.goto(`/ita/${tuned.slug}`);
	await expect(page).toHaveTitle(`${seoTitle}${separator}${siteTitle}`);
	await expect(meta('meta[name="description"]')).toHaveAttribute("content", seoDescription);
	await expect(meta('meta[property="og:title"]')).toHaveAttribute("content", seoTitle);
	await expect(page.getByRole("heading", { level: 1 }), "the heading keeps its own").toHaveText(
		tuned.heading,
	);

	expect(await sitemapLocations(request, "/sitemap.xml")).toContain(`${origin}/sitemap-moit.xml`);
	const listed = await sitemapLocations(request, "/sitemap-moit.xml");
	expect(listed).toEqual(expect.arrayContaining([plainAddress, `${origin}/ita/${tuned.slug}`]));
	expect(
		listed.filter((address) => address.endsWith(`/${draft.slug}`)),
		"the sitemap must not list the draft",
	).toEqual([]);
});

test("the table of contents leads to each card at its #requirement-n address, as a row at the mobile width and as a column at 1,440 px, and a card collapses and expands with the keyboard, showing its head alone while closed", async ({
	page,
}) => {
	await page.setViewportSize(MOBILE_VIEWPORT);
	const pdf = await uploadSyntheticPdf(admin);
	const moit = await createMoit("keyboard", 10, [
		requirementBlock("1", "ข้อกำหนดข้อแรก"),
		fileBlock("หลักฐานของข้อแรก", pdf),
		requirementBlock("2", "ข้อกำหนดข้อที่สอง"),
		fileBlock("หลักฐานของข้อที่สอง", pdf),
	]);
	await publish(moit);
	await page.goto(`/ita/${moit.slug}`);

	const second = card(page, "2. ข้อกำหนดข้อที่สอง");
	const evidence = second.getByRole("link", { name: /หลักฐานของข้อที่สอง/ });
	const links = tableOfContents(page).getByRole("link");
	await expect(tableOfContents(page)).toBeVisible();
	await links.nth(1).focus();
	await page.keyboard.press("Enter");
	await expect(page, "the address names the card").toHaveURL(/#requirement-2$/);
	await expect(second, "the card is in view").toBeInViewport();

	// The next stop after the card the link led to is the card's own toggle, its summary.
	await page.keyboard.press("Tab");
	await expect(second.locator("summary")).toBeFocused();
	await expect(evidence, "a card is open at first").toBeVisible();
	await page.keyboard.press("Enter");
	await expect(evidence, "Enter collapses it").toBeHidden();
	const [closed, head] = [
		await boxOf(second, "the closed card"),
		await boxOf(second.locator("summary"), "its head"),
	];
	expect(Math.round(closed.height), "a closed card shows its head alone").toBe(
		Math.round(head.height),
	);
	await page.keyboard.press("Space");
	await expect(evidence, "Space expands it again").toBeVisible();

	await page.setViewportSize(DESKTOP_VIEWPORT);
	await page.goto(`/ita/${moit.slug}`);
	const reached: string[] = [];
	for (const [index, heading] of ["1. ข้อกำหนดข้อแรก", "2. ข้อกำหนดข้อที่สอง"].entries()) {
		await links.nth(index).click();
		await expect(card(page, heading), `${heading} is in view at 1,440 px`).toBeInViewport();
		reached.push(new URL(page.url()).hash);
	}
	expect(reached, "each link of the column leads to its card").toEqual([
		"#requirement-1",
		"#requirement-2",
	]);
});

/**
 * Evidence as long as the largest legacy MOIT's, about 60 blocks: 18 Requirements unless
 * `requirements` says how many, some with a sub-Requirement, files with and without a Round, and
 * links to this site and another.
 */
function longEvidence(pdf: SyntheticPdf, requirements = 18): Record<string, unknown>[] {
	const blocks: Record<string, unknown>[] = [];
	for (let number = 1; number <= requirements; number += 1) {
		blocks.push(
			requirementBlock(String(number), `ข้อกำหนดที่ ${number} ของตัวชี้วัดที่มีหลักฐานมาก`),
			fileBlock(`${number}.1 บันทึกข้อความเสนอ ผบห. ของข้อ ${number}`, pdf),
		);
		if (number % 2 === 0) {
			blocks.push(fileBlock(`${number}.2 รายงานผลของข้อ ${number}`, pdf, { round: "รอบ 6 เดือน" }));
		}
		if (number % 4 === 0) {
			blocks.push(
				requirementBlock(`${number}.3`, `ข้อย่อยของข้อ ${number}`),
				linkBlock(`ข้อมูลปัจจุบันของข้อ ${number}`, "/news", { current: true }),
				linkBlock(`เว็บไซต์ภายนอกของข้อ ${number}`, "https://www.moph.go.th/", {
					round: "รอบ 12 เดือน",
				}),
			);
		}
	}
	return blocks;
}

/**
 * A MOIT's page (Feature 021 #710; spec #692 "The pages"; docs/design/DESIGN.md §9.11): the centred
 * light hero, the contents over or beside the Requirement cards on the page's tint, the Evidence,
 * and the two buttons to the MOITs around it.
 */
test.describe("the page", () => {
	const summary = `${SYNTHETIC_FIXTURE_MARK} สรุปตัวชี้วัดใต้ชื่อเรื่อง`;
	const updatedOn = "2026-09-23T17:30:00.000Z";
	/** Summary, date, two Requirements and Evidence. */
	let full: MoitFixture;
	/** No summary, no date, and a file that cannot be served. */
	let bare: MoitFixture;
	/** Evidence and no Requirement. */
	let noRequirement: MoitFixture;
	/** Neither Evidence nor a summary. */
	let empty: MoitFixture;
	/** A Requirement without Evidence (#396 comment 7080124411, item 1). */
	let zero: MoitFixture;
	/** Each kind of Evidence under one Requirement, and a Requirement without any. */
	let kinds: MoitFixture;
	/**
	 * Evidence before the first Requirement; a Requirement of 238 characters with a sub-Requirement;
	 * one without a number, with a label and a host that have no space; one without Evidence.
	 */
	let shapes: MoitFixture;
	/** Eighteen Requirements. */
	let many: MoitFixture;

	test.beforeAll(async () => {
		const pdf = await uploadSyntheticPdf(admin);
		const gone = await uploadSyntheticPdf(admin);
		full = await createMoit(
			"page-full",
			14,
			[
				requirementBlock("1", "ข้อกำหนดใต้ส่วนหัว"),
				fileBlock("1.1 หลักฐานใต้ส่วนหัว", pdf),
				requirementBlock("2", "ข้อกำหนดข้อที่สองใต้ส่วนหัว"),
				fileBlock("2.1 หลักฐานข้อที่สอง", pdf, { round: "รอบ 6 เดือน" }),
			],
			{ data: { summary, updated_on: updatedOn } },
		);
		bare = await createMoit("page-bare", 15, [
			requirementBlock("1", "ข้อกำหนดที่มีไฟล์ที่ถูกลบ"),
			fileBlock("1.1 ไฟล์ที่ยังอยู่", pdf),
			fileBlock("1.2 ไฟล์ที่ถูกลบ", gone),
		]);
		noRequirement = await createMoit(
			"page-no-requirement",
			16,
			[fileBlock("คู่มือการประเมินของตัวชี้วัด", pdf)],
			{ data: { updated_on: updatedOn } },
		);
		empty = await createMoit("page-empty", 17, []);
		zero = await createMoit("page-zero", 18, [
			requirementBlock("1", "ข้อกำหนดที่ยังไม่มีหลักฐานเลย"),
		]);
		kinds = await createMoit("page-kinds", 19, [
			requirementBlock("1", "หลักฐานทุกแบบ"),
			fileBlock("รายงานครึ่งปี", pdf, { round: "รอบ 6 เดือน", note: "ต.ค. – มี.ค." }),
			linkBlock("หน้าติดต่อ", "/contact", { current: true }),
			linkBlock("เว็บไซต์อื่น", "https://www.example.org/manual", { round: "รอบ 12 เดือน" }),
			linkBlock("อีเมล", "mailto:saraban@example.go.th"),
			linkBlock("โทรศัพท์", "tel:054000000"),
			linkBlock("ไม่มีที่อยู่ให้เปิด", "#no-page", { round: "รอบ 6 เดือน", current: true }),
			fileBlock("ไฟล์ที่ถูกลบ", gone, { round: "รอบ 12 เดือน" }),
			requirementBlock("2", "ข้อกำหนดที่ยังไม่มีหลักฐาน"),
		]);
		shapes = await createMoit("page-shapes", 20, [
			fileBlock("คู่มือการประเมินก่อนข้อแรก", pdf),
			requirementBlock("1", LONGEST_REQUIREMENT),
			fileBlock("1.1 หลักฐานของข้อที่ยาวที่สุด", pdf),
			requirementBlock("1.2", "ข้อย่อยของข้อแรก"),
			fileBlock("หลักฐานของข้อย่อย", pdf, { round: "รอบ 6 เดือน" }),
			requirementBlock(".", "ข้อกำหนดที่ไม่มีเลขข้อ"),
			linkBlock("x".repeat(90), `https://${"a".repeat(60)}.example.org/`),
			requirementBlock("2", "ข้อกำหนดที่ยังไม่มีหลักฐาน"),
		]);
		many = await createMoit("page-many", 22, longEvidence(pdf));
		const all = [full, bare, noRequirement, empty, zero, kinds, shapes, many];
		for (const moit of all) await publish(moit);
		const removed = await deleteMedia(admin, gone.mediaId);
		expect(removed.ok, `deleting the media item: ${nativeRefusalOf(removed)}`).toBe(true);
	});

	/** The page's parts, its hero's first. */
	function moitParts(page: Page) {
		const main = page.getByRole("main");
		const hero = main.getByTestId("page-hero");
		const title = hero.getByRole("heading", { level: 1 });
		return {
			main,
			hero,
			breadcrumb: hero.getByRole("navigation", { name: "เส้นทางนำทาง" }),
			label: hero.locator("p").filter({ hasText: /^ITA ปีงบประมาณ/ }),
			title,
			prefix: title.getByText(/^MOIT \d+$/),
			summary: hero.getByText(summary, { exact: true }),
			facts: hero.locator("dl"),
			card: hero.locator("section"),
			neighbours: main.getByRole("navigation", { name: "ตัวชี้วัดอื่นในปีงบประมาณเดียวกัน" }),
		};
	}

	const DRAWINGS = ["ita", "document"];
	/** The room over and under the section on the page's tint. */
	const sectionRoom = (width: number) => Math.round(fluid(width, 28, 0.04, 56));

	test("a MOIT's page opens on the centred hero without a card: the breadcrumb, ITA ปีงบประมาณ พ.ศ. YYYY in the white label with its year on one line with พ.ศ., the H1 of 26 to 44 px with MOIT n on a line of its own over the title, 0.6 of its size in brand-primary, the summary when it has one, and the facts, each only when set: หลักฐาน, 0 too, ข้อกำหนด, ไฟล์ที่ไม่พร้อมให้บริการ and ปรับปรุงล่าสุด; from 1,024 px the ITA and document drawings at the top corners, over no word; the wave is the page's tint, as the section under it", async ({
		page,
	}) => {
		test.setTimeout(150_000);
		await page.goto(`/ita/${full.slug}`);
		const [tint, green, dark] = await Promise.all(
			["bg-page", "brand-primary", "brand-dark"].map((name) => tokenColor(page, name)),
		);
		const date = thaiDate(updatedOn);
		const parts = moitParts(page);
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const [name, moit, says] of [
			[
				"full",
				full,
				[
					["หลักฐาน", "2 รายการ"],
					["ข้อกำหนด", "2 ข้อ"],
					["ปรับปรุงล่าสุด", date],
				],
			],
			[
				"bare",
				bare,
				[
					["หลักฐาน", "2 รายการ"],
					["ข้อกำหนด", "1 ข้อ"],
					["ไฟล์ที่ไม่พร้อมให้บริการ", "1 ไฟล์"],
				],
			],
			[
				"noRequirement",
				noRequirement,
				[
					["หลักฐาน", "1 รายการ"],
					["ปรับปรุงล่าสุด", date],
				],
			],
			[
				"zero",
				zero,
				[
					["หลักฐาน", "0 รายการ"],
					["ข้อกำหนด", "1 ข้อ"],
				],
			],
			["empty", empty, [["หลักฐาน", "0 รายการ"]]],
		] as const) {
			await page.setViewportSize(DESKTOP_VIEWPORT);
			await page.goto(`/ita/${moit.slug}`);
			const open = (await parts.hero.count()) === 1;
			seen[name] = open && {
				named: await page
					.getByRole("heading", { level: 1, name: moit.heading, exact: true })
					.count(),
				label: await heroPills(parts.label),
				prefix: (await parts.prefix.count()) === 1 && {
					colour: (await textStyle(parts.prefix)).colour,
					share:
						Math.round(
							((await textStyle(parts.prefix)).size / (await textStyle(parts.title)).size) * 100,
						) / 100,
					ownLine: await parts.prefix.evaluate((prefix) => {
						const rest = document.createRange();
						rest.setStartAfter(prefix);
						rest.setEndAfter(prefix.parentElement!.lastChild!);
						const end = prefix.getBoundingClientRect().bottom;
						return [...rest.getClientRects()]
							.filter(({ width }) => width > 1)
							.every((line) => line.top + line.height / 2 > end);
					}),
				},
				title: (await textStyle(parts.title)).colour,
				icons:
					(await parts.hero.locator("svg.lucide").count()) -
					(await parts.breadcrumb.locator("svg.lucide").count()),
				wave: await waveAndNext(parts.hero),
			};
			expected[name] = {
				named: 1,
				label: await heroLabelAsSpecified(page, YEAR_LABEL, 1),
				prefix: { colour: green, share: 0.6, ownLine: true },
				title: dark,
				icons: 0,
				wave: { wave: tint, whole: true, next: tint },
			};
			for (const width of HERO_WIDTHS) {
				const read = await itemHeroAt(page, width, {
					parts,
					under: moit === full ? [["summary", parts.summary, () => 8]] : [],
					labelled: true,
					says,
					withCard: false,
					drawings: DRAWINGS,
				});
				seen[`${name} at ${width} px`] = read.seen;
				expected[`${name} at ${width} px`] = read.expected;
			}
		}
		expect(seen).toEqual(expected);
	});

	test("the body lies on the page's tint, 28 to 56 px under the hero, and the two buttons 24 px under it; a MOIT without any block has the buttons alone in its place; the footer follows 28 to 56 px under them", async ({
		page,
	}) => {
		const parts = moitParts(page);
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const [name, moit, first, last] of [
			["full", full, tableOfContents(page), page.getByRole("main").getByRole("group").last()],
			["noRequirement", noRequirement, leadCard(page), leadCard(page)],
			["empty", empty, parts.neighbours, undefined],
		] as const) {
			await page.goto(`/ita/${moit.slug}`);
			const tint = await tokenColor(page, "bg-page");
			for (const width of [320, 1024, 1440]) {
				// A low window: the footer of a page shorter than its window stands at the window's foot.
				await page.setViewportSize({ width, height: 200 });
				const where = `${name} at ${width} px`;
				const [hero, start, end, buttons, footer] = [
					await shownBox(parts.hero),
					await shownBox(first),
					last && (await shownBox(last)),
					await shownBox(parts.neighbours),
					await shownBox(page.getByRole("contentinfo")),
				];
				seen[where] = hero &&
					start &&
					buttons &&
					footer && {
						ground: await parts.neighbours.evaluate((part) => {
							const fill = (box: Element) => getComputedStyle(box).backgroundColor;
							let ground: Element = part;
							while (fill(ground) === "rgba(0, 0, 0, 0)") ground = ground.parentElement!;
							return fill(ground);
						}),
						underHero: Math.round(start.y - hero.y - hero.height),
						underBody: end ? Math.round(buttons.y - end.y - end.height) : "no body",
						toFooter: Math.round(footer.y - buttons.y - buttons.height),
					};
				expected[where] = {
					ground: tint,
					underHero: sectionRoom(width),
					underBody: last ? 24 : "no body",
					toFooter: sectionRoom(width),
				};
			}
		}
		expect(seen).toEqual(expected);
	});

	test("the contents: up to 1,023 px a white panel over the cards, 20 px apart, its entries a row of numbers that wraps, each 44 px high and wide at least with a 1 px border-default edge, 8 px apart, their titles and counts for assistive technology alone; from 1,024 px 19 rem wide at the left, the cards 32 px beside it, the entries a column 4 px apart without an edge, each its number, its whole title and its count; the panel white with the soft shadow, radius 24 and 16 px inside, headed สารบัญ at 16 px without an icon; under the pointer an entry takes a brand-primary edge", async ({
		page,
	}) => {
		await page.goto(`/ita/${shapes.slug}`);
		const toc = tableOfContents(page);
		const links = toc.getByRole("link");
		const heading = toc.getByText("สารบัญ", { exact: true });
		const [white, soft, green, dark, line] = await Promise.all(
			["surface-base", "surface-soft", "brand-primary", "brand-dark", "border-default"].map(
				(name) => tokenColor(page, name),
			),
		);
		const clear = "rgba(0, 0, 0, 0)";
		const seen: Record<string, unknown> = {
			panel: await boxLook(toc),
			heading: await textStyle(heading),
			icons: await toc.locator("svg").count(),
			names: await links.evaluateAll((all) =>
				all.map((link) => link.textContent?.replace(/\s+/g, "")),
			),
		};
		const expected: typeof seen = {
			panel: { fill: white, shadow: await tokenShadow(page, "soft"), radius: "24px" },
			heading: { size: 16, weight: "500", colour: dark, underline: false },
			icons: 0,
			names: [
				`1${LONGEST_REQUIREMENT}2รายการ`,
				"–ข้อกำหนดที่ไม่มีเลขข้อ1รายการ",
				"2ข้อกำหนดที่ยังไม่มีหลักฐาน0รายการ",
			].map((name) => name.replace(/\s+/g, "")),
		};
		for (const width of [320, 375, 639, 640, 1023, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const [first, second] = [
				await boxOf(links.nth(0), `the first entry at ${width} px`),
				await boxOf(links.nth(1), `the second entry at ${width} px`),
			];
			const look = () =>
				links.nth(1).evaluate((link) => {
					const style = getComputedStyle(link);
					const number = getComputedStyle(link.firstElementChild!);
					return {
						edge: [style.borderTopWidth, style.borderTopColor],
						radius: style.borderTopLeftRadius,
						number: [number.backgroundColor, number.color, number.fontWeight, number.height],
					};
				});
			await page.mouse.move(0, 0);
			const atRest = await look();
			const sameLine = Math.round(second.y) === Math.round(first.y);
			await links.nth(1).hover();
			seen[width] = {
				...atRest,
				large: [first, second].every((box) => box.width >= 44 && box.height >= 44),
				lie: sameLine ? "row" : "column",
				apart: Math.round(
					sameLine ? second.x - first.x - first.width : second.y - first.y - first.height,
				),
				words: (await visibleWords(links.nth(0))).replace(/\s+/g, ""),
				// Below 1,024 px the title is out of sight.
				whole:
					width < 1024 ||
					(await links.nth(0).evaluate((link) => {
						const title = link.children[1];
						return (
							title.scrollWidth <= title.clientWidth && title.scrollHeight <= title.clientHeight
						);
					})),
				pointed: (await look()).edge,
			};
			expected[width] = {
				edge: ["1px", width < 1024 ? line : clear],
				radius: "14px",
				number: [soft, dark, "600", "28px"],
				large: true,
				lie: width < 1024 ? "row" : "column",
				apart: width < 1024 ? 8 : 4,
				words: width < 1024 ? "1" : `1${LONGEST_REQUIREMENT}2`.replace(/\s+/g, ""),
				whole: true,
				pointed: ["1px", green],
			};
		}

		// The panel over the first card, or beside it.
		await page.goto(`/ita/${full.slug}`);
		const firstCard = card(page, "1. ข้อกำหนดใต้ส่วนหัว");
		for (const width of [320, 639, 640, 1023, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const [panel, box] = [
				await boxOf(toc, `the panel at ${width} px`),
				await boxOf(firstCard, `the first card at ${width} px`),
			];
			const beside = panel.x + panel.width <= box.x;
			seen[`the layout at ${width} px`] = {
				place: beside ? "at the left" : panel.y + panel.height <= box.y ? "over" : "other",
				apart: Math.round(beside ? box.x - panel.x - panel.width : box.y - panel.y - panel.height),
				width: beside ? Math.round(panel.width) : panel.width === box.width && "the cards'",
				padding: await paddingOf(toc),
			};
			expected[`the layout at ${width} px`] = {
				...(width < 1024
					? { place: "over", apart: 20, width: "the cards'" }
					: { place: "at the left", apart: 32, width: 304 }),
				padding: [16, 16, 16, 16],
			};
		}

		// Eighteen numbers wrap, and none lies past the panel.
		await page.goto(`/ita/${many.slug}`);
		for (const [width, rows] of [
			[320, [5, 5, 5, 3]],
			[375, [6, 6, 6]],
		] as const) {
			await page.setViewportSize({ width, height: 900 });
			seen[`eighteen at ${width} px`] = {
				rows: await itemsPerRow(links),
				past: await toc.getByRole("list").evaluate((row) => row.scrollWidth > row.clientWidth),
			};
			expected[`eighteen at ${width} px`] = { rows, past: false };
		}
		expect(seen).toEqual(expected);
	});

	test("from 1,024 px the contents stay in view 24 px under the header while the cards scroll, and with eighteen Requirements scroll on their own; a focused entry of the row at 375 px and of the column at 1,440 px is shown whole", async ({
		page,
	}) => {
		await page.goto(`/ita/${many.slug}`);
		const toc = tableOfContents(page);
		const links = toc.getByRole("link");
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const width of [1023, 1024, 1440]) {
			await page.setViewportSize({ width, height: 768 });
			const top = await page.evaluate(
				() =>
					Number.parseFloat(
						getComputedStyle(document.documentElement).getPropertyValue("--header-offset"),
					) *
						16 +
					24,
			);
			const end = await page.evaluate(
				() => document.documentElement.scrollHeight - window.innerHeight - 600,
			);
			const places = [];
			for (const share of [0.3, 0.6, 0.9]) {
				await page.evaluate((y) => window.scrollTo(0, y), Math.round(end * share));
				places.push(
					await toc.evaluate((panel) => {
						const box = panel.getBoundingClientRect();
						return box.bottom < 0
							? "scrolled away"
							: [Math.round(box.top), box.bottom <= window.innerHeight + 1];
					}),
				);
			}
			const ownScroll = await toc.evaluate((panel) => {
				const before = window.scrollY;
				panel.scrollTop = 120;
				return panel.scrollTop > 0 && window.scrollY === before;
			});
			seen[width] = { places, ownScroll };
			expected[width] = {
				places: [0.3, 0.6, 0.9].map(() =>
					width < 1024 ? "scrolled away" : [Math.round(top), true],
				),
				ownScroll: width >= 1024,
			};
		}

		// A focused entry is scrolled whole into its row or column, its ring uncut.
		const inside = () =>
			links.last().evaluate((link) => {
				const own = link.getBoundingClientRect();
				const panel = link.closest("nav")!.getBoundingClientRect();
				return (
					own.top >= panel.top &&
					own.bottom <= panel.bottom &&
					own.left >= panel.left &&
					own.right <= panel.right
				);
			});
		for (const viewport of [DESKTOP_VIEWPORT, PHONE_VIEWPORT]) {
			await page.setViewportSize(viewport);
			await page.reload();
			await expectFocusRingWhole(links.last(), `the last entry at ${viewport.width} px`);
			seen[`the last entry at ${viewport.width} px`] = await inside();
			expected[`the last entry at ${viewport.width} px`] = true;
		}
		expect(seen, "the contents in view, their focused entries whole").toEqual(expected);
	});

	test("an entry of the contents leads to its Requirement's card with its head clear of the header, at 1,023 and 1,024 px, and so does an address with #requirement-n opened from outside, the card open; an entry whose card is closed leaves it closed; the card it led to alone has a 2 px brand-primary outline", async ({
		page,
	}) => {
		const links = tableOfContents(page).getByRole("link");
		const cards = page.getByRole("main").getByRole("group");
		/**
		 * Whether the head of the card in `place` is in the window under the header, and it is open.
		 */
		const arrived = async (place: number) => {
			const head = await cards
				.nth(place - 1)
				.locator("summary")
				.boundingBox();
			const header = await boxOf(page.getByRole("banner"), "the header");
			return {
				clear: !!head && head.y >= header.y + header.height && head.y < 900,
				open: await cards.nth(place - 1).evaluate((one) => (one as HTMLDetailsElement).open),
				marked: await cards.evaluateAll((all) =>
					all.flatMap((one, index) => {
						const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(one);
						return outlineStyle === "none" ? [] : [[index + 1, outlineWidth, outlineColor]];
					}),
				),
			};
		};
		await page.goto(`/ita/${many.slug}`);
		const green = await tokenColor(page, "brand-primary");
		const seen: Record<string, unknown> = { "no address to a card": (await arrived(1)).marked };
		const expected: typeof seen = { "no address to a card": [] };
		for (const width of [1023, 1024]) {
			await page.setViewportSize({ width, height: 900 });
			for (const place of [1, 9, 18]) {
				await page.goto(`/ita/${many.slug}`);
				await links.nth(place - 1).click();
				seen[`${place} pressed at ${width} px`] = await arrived(place);
				await page.goto("/ita");
				await page.goto(`/ita/${many.slug}#requirement-${place}`);
				seen[`${place} from outside at ${width} px`] = await arrived(place);
				for (const way of ["pressed", "from outside"]) {
					expected[`${place} ${way} at ${width} px`] = {
						clear: true,
						open: true,
						marked: [[place, "2px", green]],
					};
				}
			}
			await page.goto(`/ita/${many.slug}`);
			await cards.nth(1).locator("summary").click();
			await page.evaluate(() => window.scrollTo(0, 0));
			await links.nth(1).click();
			seen[`a closed one at ${width} px`] = await arrived(2);
			expected[`a closed one at ${width} px`] = {
				clear: true,
				open: false,
				marked: [[2, "2px", green]],
			};
		}
		expect(seen).toEqual(expected);
	});

	test("a Requirement card's head: white with the soft shadow and radius 24, the cards 16 px apart; 16 px inside, 20 px from 640 px; the number on a surface-soft tile, 40 px at least with radius 14, hidden from assistive technology; the H2 at 18 px in brand-dark, reading the number, a full stop and the title; n รายการ on a surface-soft pill; the chevron turned while open; one line from 640 px, and below it the count's pill 8 px under the first line and the chevron on the tile, a one-line title centred on the tile; a Requirement without a number has no tile", async ({
		page,
	}) => {
		await page.goto(`/ita/${shapes.slug}`);
		const longest = card(page, `1. ${LONGEST_REQUIREMENT}`);
		const unnumbered = card(page, "ข้อกำหนดที่ไม่มีเลขข้อ");
		const parts = cardHead(longest);
		const bareHead = cardHead(unnumbered);
		// A title on one line below 640 px: centred on the tile, the pill 8 px under the tile's line
		// (Product Owner, #396 review). It fits one line at 639 px and wraps at 320.
		const short = cardHead(card(page, "2. ข้อกำหนดที่ยังไม่มีหลักฐาน"));
		const [white, soft, green, dark] = await Promise.all(
			["surface-base", "surface-soft", "brand-primary", "brand-dark"].map((name) =>
				tokenColor(page, name),
			),
		);
		const turn = () => parts.chevron.evaluate((icon) => getComputedStyle(icon).rotate);
		const opened = await turn();
		await parts.head.click();
		const closed = await turn();
		await parts.head.click();
		const seen: Record<string, unknown> = {
			card: await boxLook(longest),
			tile: {
				...(await boxLook(parts.tile)),
				size: await parts.tile.evaluate((tile) => {
					const { width, height } = tile.getBoundingClientRect();
					return [width, height];
				}),
				number: await parts.tile.evaluate((tile) => {
					const { fontSize, fontWeight, color } = getComputedStyle(tile.firstElementChild ?? tile);
					return [fontSize, fontWeight, color];
				}),
				words: (await parts.tile.textContent())?.trim(),
			},
			title: { ...(await textStyle(parts.title)), shown: await visibleWords(parts.title) },
			named: await longest
				.getByRole("heading", { level: 2, name: `1. ${LONGEST_REQUIREMENT}`, exact: true })
				.count(),
			count: {
				...(await textStyle(parts.count)),
				fill: await parts.count.evaluate((pill) => getComputedStyle(pill).backgroundColor),
			},
			chevron: {
				size: await parts.chevron.getAttribute("width"),
				colour: await parts.chevron.evaluate((icon) => getComputedStyle(icon).color),
				open: opened,
				closed,
			},
			unnumberedTiles: await bareHead.tile.count(),
		};
		const expected: typeof seen = {
			card: { fill: white, shadow: await tokenShadow(page, "soft"), radius: "24px" },
			tile: {
				fill: soft,
				shadow: "none",
				radius: "14px",
				size: [40, 40],
				number: ["16px", "600", dark],
				words: "1",
			},
			title: {
				size: 18,
				weight: "500",
				colour: dark,
				underline: false,
				shown: LONGEST_REQUIREMENT,
			},
			named: 1,
			count: { size: 14, weight: "400", colour: dark, underline: false, fill: soft },
			chevron: { size: "16", colour: green, open: "180deg", closed: "none" },
			unnumberedTiles: 0,
		};

		const centre = (box: { y: number; height: number }) => box.y + box.height / 2;
		// -0 is no 0 to toEqual.
		const round = (values: number[]) => values.map((value) => Math.round(value) + 0);
		for (const width of [320, 639, 640, 1023, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const at = `at ${width} px`;
			const [head, tile, title, count, chevron] = [
				await boxOf(parts.head, `${at}: the head`),
				await boxOf(parts.tile, `${at}: the tile`),
				await boxOf(parts.title, `${at}: the title`),
				await boxOf(parts.count, `${at}: the count`),
				await boxOf(parts.chevron, `${at}: the chevron`),
			];
			const bareTitle = await boxOf(bareHead.title, `${at}: the title without a number`);
			const bareChevron = await boxOf(bareHead.chevron, `${at}: its chevron`);
			const [shortTile, shortTitle, shortCount] = [
				await boxOf(short.tile, `${at}: the one-line title's tile`),
				await boxOf(short.title, `${at}: the one-line title`),
				await boxOf(short.count, `${at}: its count`),
			];
			const nextCard = await boxOf(unnumbered, `${at}: the card after it`);
			const thisCard = await boxOf(longest, `${at}: the card`);
			const phone = width < 640;
			const inside = phone ? 16 : 20;
			seen[at] = {
				padding: await paddingOf(parts.head),
				target: await page
					.getByRole("main")
					.locator("summary")
					.evaluateAll((heads) => heads.every((one) => one.getBoundingClientRect().height >= 44)),
				cardsApart: Math.round(nextCard.y - thisCard.y - thisCard.height),
				apart: round(
					phone
						? [title.x - tile.x - tile.width, chevron.x - title.x - title.width]
						: [
								title.x - tile.x - tile.width,
								count.x - title.x - title.width,
								chevron.x - count.x - count.width,
							],
				),
				places: phone
					? {
							firstLine: round([tile.y - head.y, title.y - head.y]),
							chevronOnTile: Math.round(centre(chevron) - centre(tile)),
							countUnder: round([count.y - title.y - title.height, count.x - title.x]),
							// Its title's first line is 26 px high.
							unnumberedChevron: Math.round(centre(bareChevron) - (bareTitle.y + 13)),
							oneLine:
								width === 639
									? round([
											shortTitle.height,
											centre(shortTitle) - centre(shortTile),
											shortCount.y - shortTile.y - shortTile.height,
										])
									: "wraps at 320 px",
						}
					: round([centre(tile), centre(count), centre(chevron)].map((y) => y - centre(title))),
			};
			expected[at] = {
				padding: [inside, inside, inside, inside],
				target: true,
				cardsApart: 16,
				apart: phone ? [14, 14] : [14, 14, 14],
				places: phone
					? {
							firstLine: [16, 16],
							chevronOnTile: 0,
							countUnder: [8, 0],
							unnumberedChevron: 0,
							oneLine: width === 639 ? [26, 0, 8] : "wraps at 320 px",
						}
					: [0, 0, 0],
			};
		}
		expect(seen, "a Requirement card's head").toEqual(expected);
	});

	test("a Requirement card's head takes the site's focus ring, whole at 320 and 1,440 px, without a band around it", async ({
		page,
	}) => {
		await page.goto(`/ita/${full.slug}`);
		const { head } = cardHead(card(page, "1. ข้อกำหนดใต้ส่วนหัว"));
		for (const width of [320, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			await expectFocusRingWhole(head, `a card's head at ${width} px`);
		}
		expect(await head.evaluate((part) => getComputedStyle(part).boxShadow)).toBe("none");
	});

	test("a Requirement's number longer than its tile widens the tile, and its pill in the contents, and is whole", async ({
		page,
	}) => {
		const moit = await createMoit("page-numbers", 23, [
			requirementBlock("ภาคผนวก", "ข้อกำหนดที่เลขข้อเป็นคำ"),
			requirementBlock("10", "ข้อกำหนดที่มีเลขสองหลัก"),
		]);
		await publish(moit);
		await page.goto(`/ita/${moit.slug}`);
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const width of [320, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			for (const [name, heading] of [
				["ภาคผนวก", "ภาคผนวก. ข้อกำหนดที่เลขข้อเป็นคำ"],
				["10", "10. ข้อกำหนดที่มีเลขสองหลัก"],
			] as const) {
				const { tile } = cardHead(card(page, heading));
				const pill = tableOfContents(page).getByText(name, { exact: true });
				const whole = [];
				for (const part of [tile, pill]) {
					whole.push(
						(await part.count()) === 1 &&
							(await part.evaluate((box) => {
								const words = document.createRange();
								words.selectNodeContents(box);
								const [own, inner] = [box.getBoundingClientRect(), words.getBoundingClientRect()];
								return (
									inner.left >= own.left &&
									inner.right <= own.right &&
									inner.top >= own.top &&
									inner.bottom <= own.bottom &&
									own.height <= 41
								);
							})),
					);
				}
				seen[`${name} at ${width} px`] = whole;
				expected[`${name} at ${width} px`] = [true, true];
			}
		}
		expect(seen).toEqual(expected);
	});

	test("a Requirement card's body, while open and holding Evidence or a sub-Requirement: a 1 px border-default rule under the head, 16 px inside and 20 px from 640 px, the Requirement's Evidence, then each sub-Requirement's section under an H3 at 16 px in text-primary, 20 px apart; a card holding neither shows its head alone", async ({
		page,
	}) => {
		await page.goto(`/ita/${shapes.slug}`);
		const longest = card(page, `1. ${LONGEST_REQUIREMENT}`);
		const body = longest.locator(":scope > :not(summary)");
		const sub = longest.getByRole("heading", { level: 3, name: "1.2 ข้อย่อยของข้อแรก" });
		const [edgeColour, primary] = await Promise.all(
			["border-default", "text-primary"].map((name) => tokenColor(page, name)),
		);
		const seen: Record<string, unknown> = {
			rule: await body.evaluate((part) => {
				const style = getComputedStyle(part);
				return [style.borderTopWidth, style.borderTopStyle, style.borderTopColor];
			}),
			empty: await card(page, "2. ข้อกำหนดที่ยังไม่มีหลักฐาน").evaluate(
				(group) => group.children.length,
			),
			sub: await textStyle(sub),
		};
		const expected: typeof seen = {
			rule: ["1px", "solid", edgeColour],
			empty: 1,
			sub: { size: 16, weight: "500", colour: primary, underline: false },
		};
		for (const width of [375, 639, 640, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const evidence = await boxOf(
				longest.getByRole("list").first(),
				`at ${width} px: the Evidence`,
			);
			const section = await boxOf(sub, `at ${width} px: the sub-Requirement`);
			seen[width] = {
				inside: await paddingOf(body),
				apart: Math.round(section.y - evidence.y - evidence.height),
			};
			expected[width] = { inside: Array(4).fill(width < 640 ? 16 : 20), apart: 20 };
		}
		expect(seen, "a card's body").toEqual(expected);
	});

	test("Evidence before the first Requirement lies in a white card with the soft shadow and radius 24, 20 px inside and 24 px from 640 px: first in the cards' column, 16 px above the first Requirement, and alone across the page where the MOIT has no Requirement, which has no contents", async ({
		page,
	}) => {
		await page.goto(`/ita/${shapes.slug}`);
		const look = {
			fill: await tokenColor(page, "surface-base"),
			shadow: await tokenShadow(page, "soft"),
			radius: "24px",
		};
		const first = card(page, `1. ${LONGEST_REQUIREMENT}`);
		const seen: Record<string, unknown> = {
			evidence: await leadCard(page)
				.getByRole("link", { name: /คู่มือการประเมินก่อนข้อแรก/ })
				.count(),
			look: await boxLook(leadCard(page)),
		};
		const expected: typeof seen = { evidence: 1, look };
		const widths = [375, 639, 640, 1440];
		for (const width of widths) {
			await page.setViewportSize({ width, height: 900 });
			const [lead, next] = [
				await boxOf(leadCard(page), `at ${width} px: the Evidence card`),
				await boxOf(first, `at ${width} px: the first Requirement`),
			];
			seen[width] = {
				padding: await paddingOf(leadCard(page)),
				above: [Math.round(next.y - lead.y - lead.height), Math.round(next.x - lead.x)],
			};
			expected[width] = { padding: Array(4).fill(width < 640 ? 20 : 24), above: [16, 0] };
		}

		await page.goto(`/ita/${noRequirement.slug}`);
		seen.alone = {
			look: await boxLook(leadCard(page)),
			contents: await tableOfContents(page).count(),
		};
		expected.alone = { look, contents: 0 };
		for (const width of widths) {
			await page.setViewportSize({ width, height: 900 });
			const { x, width: wide } = await boxOf(leadCard(page), `alone at ${width} px`);
			seen[`alone at ${width} px`] = [x, wide].map(Math.round);
			const gutter = Math.max(gutterAt(width), (width - 1200) / 2);
			expected[`alone at ${width} px`] = [gutter, width - 2 * gutter];
		}
		expect(seen, "the Evidence before the first Requirement").toEqual(expected);
	});

	test("an Evidence is as wide as its words, 44 px high at least, 8 px from the next, and says what it is: a file with the download icon, its Round, its note, its type and size; a page of this site with arrow-right and its status in accent-warm; another website with its host, (เว็บไซต์ภายนอก) and arrow-up-right; an email address; a telephone number; one without a page to open its words alone on a line of their own, no edge and no link; a file that cannot be served in a dashed edge with ติดต่อเรา, 44 px high; under the pointer a link takes a brand-primary edge on white and the others stay", async ({
		page,
	}) => {
		await page.goto(`/ita/${kinds.slug}`);
		const items = card(page, "1. หลักฐานทุกแบบ").getByRole("listitem");
		const [white, tint, green, line, input, dark, warm] = await Promise.all(
			[
				"surface-base",
				"bg-page",
				"brand-primary",
				"border-default",
				"border-input",
				"brand-dark",
				"accent-warm",
			].map((name) => tokenColor(page, name)),
		);
		const clear = "rgba(0, 0, 0, 0)";
		const lookOf = (item: Locator) =>
			item.locator(":scope > *").evaluate((pill) => {
				const style = getComputedStyle(pill);
				return [
					pill.localName,
					style.backgroundColor,
					style.borderTopWidth,
					style.borderTopStyle,
					style.borderTopColor,
				];
			});
		/** Each item's words, icons, tags, look, and its look under the pointer. */
		const read = [];
		for (const item of await items.all()) {
			await page.mouse.move(0, 0);
			const look = await lookOf(item);
			await item.locator(":scope > *").hover({ position: { x: 8, y: 20 } });
			const pointed = await lookOf(item);
			read.push({
				// The parts are apart by the pill's gap, not by a space.
				words: (await visibleWords(item)).replace(/\s/g, ""),
				icons: await item
					.locator("svg")
					.evaluateAll((icons) =>
						icons.map((icon) => [
							icon.getAttribute("class")?.match(/lucide-(\S+)/)?.[1],
							icon.getAttribute("width"),
							icon.getAttribute("aria-hidden"),
						]),
					),
				look,
				pointed: pointed.join() === look.join() ? "as it is" : pointed,
				links: await item.getByRole("link").count(),
			});
		}
		const link = ["a", tint, "1px", "solid", line];
		const pointed = ["a", white, "1px", "solid", green];
		const seen: Record<string, unknown> = { read };
		const expected: typeof seen = {
			read: [
				{
					words: "รอบ6เดือนรายงานครึ่งปี(ต.ค.–มี.ค.)PDF,2KB",
					icons: [["download", "20", "true"]],
					look: link,
					pointed,
					links: 1,
				},
				{
					words: "หน้าติดต่อหน้าเว็บของสำนักงานข้อมูลปัจจุบัน",
					icons: [["arrow-right", "16", "true"]],
					look: link,
					pointed,
					links: 1,
				},
				{
					words: "รอบ12เดือนเว็บไซต์อื่นwww.example.org(เว็บไซต์ภายนอก)",
					icons: [["arrow-up-right", "16", "true"]],
					look: link,
					pointed,
					links: 1,
				},
				{ words: "อีเมลsaraban@example.go.th", icons: [], look: link, pointed, links: 1 },
				{ words: "โทรศัพท์054000000", icons: [], look: link, pointed, links: 1 },
				{
					words: "รอบ6เดือนไม่มีที่อยู่ให้เปิดข้อมูลปัจจุบัน",
					icons: [],
					look: ["span", clear, "0px", "solid", dark],
					pointed: "as it is",
					links: 0,
				},
				{
					words: "รอบ12เดือนไฟล์ที่ถูกลบไฟล์ไม่พร้อมให้บริการติดต่อเรา",
					icons: [],
					look: ["span", clear, "1px", "dashed", input],
					pointed: "as it is",
					links: 1,
				},
			],
		};
		seen.tags = await items.evaluateAll((all) =>
			all.flatMap((item) =>
				[...item.querySelectorAll("span")]
					.filter((part) => /^(รอบ \d+ เดือน|ข้อมูลปัจจุบัน)$/.test(part.textContent.trim()))
					.map((part) => {
						const { backgroundColor, color } = getComputedStyle(part);
						return [part.textContent.trim(), backgroundColor, color];
					}),
			),
		);
		expected.tags = [
			["รอบ 6 เดือน", dark, white],
			["ข้อมูลปัจจุบัน", warm, dark],
			["รอบ 12 เดือน", dark, white],
			["รอบ 6 เดือน", dark, white],
			["ข้อมูลปัจจุบัน", warm, dark],
			["รอบ 12 เดือน", dark, white],
		];
		await expect(items.nth(2).getByRole("link")).toHaveAccessibleName(
			/www\.example\.org \(เว็บไซต์ภายนอก\)\s*\(เปิดในแท็บใหม่\)$/,
		);
		for (const width of [320, 375, 768, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			seen[width] = {
				...(await items.evaluateAll((all) => {
					const boxes = all.map((item) => item.firstElementChild!.getBoundingClientRect());
					return {
						// A pill on one line is its parts, 16 px of padding and its edge at each side; an
						// Evidence that leads nowhere is its words alone.
						hugs: all.every((item, index) => {
							const parts = [...item.firstElementChild!.children]
								.map((part) => part.getBoundingClientRect())
								.filter((part) => part.width > 1);
							const left = Math.min(...parts.map((part) => part.left));
							const right = Math.max(...parts.map((part) => part.right));
							const { width, height } = boxes[index];
							const room = item.querySelector("a") ? 34 : 0;
							return height > 48 || Math.abs(width - (right - left) - room) <= 1;
						}),
						// The words alone, on a line that holds no other.
						ownLine: all.map((item, index) => {
							const { top, bottom } = item.getBoundingClientRect();
							return boxes.every(
								(box, other) => other === index || box.top >= bottom || box.bottom <= top,
							);
						})[5],
						high: boxes.every(({ height }) => height >= 44),
						apart: boxes.slice(1).every((box, index) => {
							const before = boxes[index];
							const beside = Math.abs(box.left - before.right - 8) <= 1;
							return beside || box.top - before.bottom >= 7;
						}),
					};
				})),
				small: await smallTargets(items),
			};
			expected[width] = { hugs: true, ownLine: true, high: true, apart: true, small: [] };
		}
		expect(seen).toEqual(expected);
	});

	test("the keyboard goes from the breadcrumb to each entry of the contents, each card's head, its Evidence, and the two buttons, each ring whole and through no text, and every target is 44 px high and wide at least at 320, 375, 1,023 and 1,440 px", async ({
		page,
	}) => {
		test.setTimeout(120_000);
		await page.setViewportSize(DESKTOP_VIEWPORT);
		await page.goto(`/ita/${kinds.slug}`);
		const { main, breadcrumb, neighbours } = moitParts(page);
		const order = [
			"#requirement-1",
			"#requirement-2",
			// A card's head is no link.
			null,
			expect.stringMatching(/^\/_emdash\/api\/media\/file\//),
			"/contact",
			"https://www.example.org/manual",
			"mailto:saraban@example.go.th",
			"tel:054000000",
			"/contact",
			null,
			`/ita/${zero.slug}`,
			`/ita/${shapes.slug}`,
		];
		const seen = await itemPageKeyboard(page, {
			main,
			breadcrumb,
			parts: [breadcrumb, tableOfContents(page), card(page, "1. หลักฐานทุกแบบ"), neighbours],
			stops: order.length,
		});
		expect(seen).toEqual({ order, small: [[], [], [], []], crossed: [] });
	});

	test("a MOIT's page shows its hero, its contents, its cards, their Evidence and its buttons at once with motion allowed, its drawings playing one round, and a card the contents lead to is whole when the page arrives; with reduced motion preferred, and on paper, nothing moves; under forced colours the panel, an entry, a card, its number's tile, an Evidence and a button keep an edge, and the hero draws no light", async ({
		page,
	}) => {
		const { hero, label, title, summary: lead, facts, neighbours } = moitParts(page);
		const first = card(page, "1. ข้อกำหนดใต้ส่วนหัว");
		const evidence = first.getByRole("link", { name: /1\.1 หลักฐานใต้ส่วนหัว/ });
		const path = `/ita/${full.slug}`;
		const motion = await itemPageMotion(page, path, {
			hero,
			parts: [label, title, lead, facts, tableOfContents(page), first, evidence, neighbours],
		});

		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto(path);
		await tableOfContents(page).getByRole("link").nth(1).click();
		const second = card(page, "2. ข้อกำหนดข้อที่สองใต้ส่วนหัว");
		await expect(second).toBeInViewport();
		const reached = await second.evaluate((group) => ({
			running: group.getAnimations({ subtree: true }).length,
			opacity: getComputedStyle(group).opacity,
		}));

		await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
		const edges: Record<string, unknown> = {};
		await page.goto(`/ita/${shapes.slug}`);
		edges.lead = await keepsEdge(leadCard(page));
		await page.goto(path);
		for (const [name, part] of [
			["contents", tableOfContents(page)],
			["entry", tableOfContents(page).getByRole("link").first()],
			["card", first],
			["tile", first.locator('summary > [aria-hidden="true"]').first()],
			["evidence", evidence],
			["button", neighbours.getByRole("link").first()],
		] as const) {
			edges[name] = await keepsEdge(part);
		}
		const { still, paper, atOnce, drawings } = itemPageMotionAsSpecified(DRAWINGS, 8);
		expect({ ...motion, reached, edges, lights: await lightsOf(hero) }).toEqual({
			still,
			paper,
			atOnce,
			drawings,
			reached: { running: 0, opacity: "1" },
			edges: {
				lead: true,
				contents: true,
				entry: true,
				card: true,
				tile: true,
				evidence: true,
				button: true,
			},
			lights: [],
		});
	});

	test("every text of a MOIT's page is whole from 320 to 1,440 px with a Requirement of 238 characters, a label and a host without a space, and each kind of Evidence, as it is, with SC 1.4.12's spacing and at a text size of 200%; a date stays on one line, the page never scrolls sideways, no title is held to a number of lines and no drawing reaches a word", async ({
		page,
		playwright,
		baseURL,
	}) => {
		test.setTimeout(300_000);
		await expectTextsWhole(
			{ page, playwright, baseURL },
			[full, kinds, shapes].map(({ slug }) => `/ita/${slug}`),
		);
	});

	test.describe("without JavaScript", () => {
		test.use({ javaScriptEnabled: false });

		test("a MOIT's page shows its hero, its contents, its cards and its buttons whole, at 375 and 1,440 px, an entry leads to its card, and a card closes to its head and opens again by a press", async ({
			page,
		}) => {
			await page.goto(`/ita/${full.slug}`);
			const parts = moitParts(page);
			const second = card(page, "2. ข้อกำหนดข้อที่สองใต้ส่วนหัว");
			const evidence = second.getByRole("link", { name: /2\.1 หลักฐานข้อที่สอง/ });
			const { seen, expected } = await readWholeAtTwoWidths(page, [
				["the breadcrumb", parts.breadcrumb],
				["the year's label", parts.label],
				["the H1", parts.title],
				["the summary", parts.summary],
				["the facts", parts.facts],
				["the contents", tableOfContents(page)],
				["the first card", card(page, "1. ข้อกำหนดใต้ส่วนหัว")],
				["the buttons", parts.neighbours],
			]);
			await tableOfContents(page).getByRole("link").nth(1).click();
			const answers: Record<string, unknown> = { address: new URL(page.url()).hash };
			for (const state of ["open", "closed", "open again"]) {
				if (state !== "open") await second.locator("summary").click();
				answers[state] = await evidence.isVisible();
			}
			expect({ ...seen, answers }, "whole without JavaScript").toEqual({
				...expected,
				answers: { address: "#requirement-2", open: true, closed: false, "open again": true },
			});
		});
	});
});

test.describe("accessibility and reflow", () => {
	let paths: string[];

	test.beforeAll(async () => {
		const pdf = await uploadSyntheticPdf(admin);
		const gone = await uploadSyntheticPdf(admin);
		const summary = `${SYNTHETIC_FIXTURE_MARK} สรุปตัวชี้วัดสำหรับตรวจการเข้าถึง`;
		const short = await createMoit(
			"a11y-short",
			11,
			[
				requirementBlock("1", "คำสั่ง / ประกาศ ที่ระบุกรอบแนวทาง"),
				fileBlock("1.1 บันทึกข้อความเสนอ ผบห.", pdf),
				linkBlock("1.2 ข้อมูลการติดต่อหน่วยงาน", "/contact", { current: true }),
				requirementBlock("2", "รายงานการกำกับติดตาม"),
				fileBlock("2.1 รายงานผลการกำกับติดตาม", pdf, { round: "รอบ 12 เดือน" }),
			],
			{ data: { summary, updated_on: "2026-09-23T17:30:00.000Z" } },
		);
		const long = await createMoit("a11y-long", 12, longEvidence(pdf), { data: { summary } });
		const edge = await createMoit("a11y-edge", 13, [
			fileBlock("คู่มือการประเมินก่อนข้อแรก", pdf),
			requirementBlock("1", "ข้อที่ยังไม่มีหลักฐาน"),
			requirementBlock("2", "ข้อที่มีข้อย่อย"),
			requirementBlock("2.1", "ข้อย่อยที่ยังไม่มีหลักฐาน"),
			requirementBlock("2.2", "ข้อย่อยที่มีไฟล์ที่ถูกลบ"),
			fileBlock("ไฟล์ที่ถูกลบออกจากคลังสื่อ", gone, { round: "รอบ 6 เดือน" }),
			linkBlock("ลิงก์ที่เปิดเป็นหน้าเว็บไม่ได้", "mailto:saraban@example.go.th", {
				current: true,
			}),
		]);
		// The most Requirements the office has published in one MOIT, the first with the longest title.
		const most = await createMoit(
			"a11y-most",
			21,
			Array.from({ length: 37 }, (_, index) => [
				requirementBlock(
					String(index + 1),
					index === 0
						? LONGEST_REQUIREMENT
						: `ข้อกำหนดที่ ${index + 1} ของตัวชี้วัดที่มีข้อมากที่สุด`,
				),
				fileBlock(`${index + 1}.1 หลักฐานของข้อ ${index + 1}`, pdf),
			]).flat(),
		);
		for (const moit of [short, long, edge, most]) await publish(moit);
		const removed = await deleteMedia(admin, gone.mediaId);
		expect(removed.ok, `deleting the media item: ${nativeRefusalOf(removed)}`).toBe(true);
		paths = [short, long, edge, most].map((moit) => `/ita/${moit.slug}`);
	});

	testAccessibilityAndReflow("the MOIT pages", () => paths);
});
