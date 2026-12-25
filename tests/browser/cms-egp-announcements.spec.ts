// e-GP Announcements (Feature 020 #681, #682; spec #680 "The importer is a Songhealth plugin",
// "From notices to Announcements", "Publishing"; GLOSSARY.md).
//
// An Administrator hands the importer's import path an e-GP Notice that was already read, and the
// site shows it as a published Announcement of the type จัดซื้อจัดจ้าง. The suite checks, on the
// single development runtime, that:
// - a winner notice appears at /announcements/egp-<project number>-result with its title, its
//   lines as paragraphs, the link to its original, its announcement date and its type, that the
//   Announcements list shows it in the order it gives any Announcement, and that /search finds it;
// - the same notice given again makes no second entry, changed text shows at the same address,
//   and what staff changed in the Admin is the notice's again after the next import: the title,
//   details, date and type, and an open or close date they added is gone (#681 comment
//   8052723849, answer 2);
// - an entry whose slug staff changed is still the one the next import rewrites (answer 3);
// - an entry the importer did not make, at a notice's address, becomes the notice's (#681 comment
//   8053431900);
// - an e-GP Announcement in the trash is restored at its address, since a slug held there would
//   send a new entry to another address (src/plugins/egp-importer.ts), one staff unpublished is
//   published again, and one deleted for good is made again at its address;
// - a cancellation given after its winner notice changes the title at the same address, and the
//   winner notice given again alone leaves the cancellation showing;
// - an invitation notice and a winner notice of one project are two Announcements, and a list
//   with two notices of one stage writes its Announcement once;
// - a plan the feed lists as three items is one notice and one Announcement at
//   /announcements/egp-plan-<plan number>, titled with its first item and how many more it lists
//   (#682 comment 8056939010), with its rows in a table, and one of 101 items counts them all;
// - a notice without text shows one line that says so and the link, and a notice whose text is
//   held keeps it when it is given again without text;
// - a notice without the day it went up takes the feed's date, and a name's trailing
//   "โดยวิธีเฉพาะเจาะจง" leaves the title and stays in the text;
// - the import path is the Administrator's alone: it asks for the native `plugins:manage`
//   permission (@emdash-cms/auth 1.1.0 src/rbac.ts), so an Editor, an Author and a visitor are
//   refused, a notice of a kind it does not take is refused with the list it came in, and a
//   notice it forgets is not held any more.
//
// Every notice is made up (#680 comment 8050119826, row 23): its project number opens with 99, its
// name carries the suites' synthetic mark, and no request goes to e-GP. Each test removes the
// Announcements it made and has the importer forget the notices it gave. The Editor phase
// switches the role fixture account with withNativeRole and restores it.

import type { Page } from "@playwright/test";

import {
	anonymousRequest,
	cmsRequest,
	configuredDevelopmentOrigin,
	devAdminActor,
	nativeDataOf,
	nativeItemOf,
	nativeRefusalOf,
	NATIVE_ROLES,
	permanentlyDeleteEntry,
	portableTextBlock,
	publishEntry,
	readEntry,
	removeSuiteFixtures,
	ROLE_FIXTURE_CREDENTIAL_ENV,
	roleFixtureActor,
	statusOfItem,
	SYNTHETIC_FIXTURE_MARK,
	syntheticSlug,
	trashEntry,
	unpublishEntry,
	updateEntry,
	withNativeRole,
	type CmsActor,
} from "./cms.helpers";
import { detailOf, expect, listedTitles, searchPath, test, thaiWord } from "./public.helpers";

/** The importer's routes (emdash 1.1.0 src/astro/routes/api/plugins/[pluginId]/[...path].ts). */
const IMPORTER = "/_emdash/api/plugins/songhealth-egp-importer";

/** The words of the paragraph that links to a notice's original. */
const ORIGINAL = "ดูประกาศต้นฉบับที่ระบบ e-GP";

/** The one line of a notice e-GP serves no text for (#682 comment 8056939010, answer 2). */
const NO_TEXT = "ระบบ e-GP ไม่มีข้อความของประกาศฉบับนี้ให้แสดง";

/** An e-GP Notice as the import path takes it (src/lib/egp-announcements.ts EgpNotice). */
interface Notice {
	type: string;
	projectId: string;
	seqNo: number;
	/** Of a plan's item alone: its code. */
	item?: string;
	title: string;
	link: string;
	feedDate: string;
	/** A line, or a row of a table as its cells. */
	lines: Array<string | string[]>;
	webDate: string | null;
}

/** The words that open the title of each kind of notice the suite gives. */
const KIND_WORDS: Record<string, string> = {
	W0: "ประกาศผู้ชนะการเสนอราคา",
	W1: "ยกเลิกประกาศผู้ชนะการเสนอราคา",
	D0: "ประกาศเชิญชวน",
	P0: "แผนการจัดซื้อจัดจ้าง",
};

let admin: CmsActor;
let roleFixture: CmsActor | undefined;

/** The notices this test gave the import path, whatever it answered. */
const given: Notice[] = [];

/** The id of each entry this test read, to remove one it moved or left in the trash too. */
const readIds = new Set<string>();

/**
 * The first address of each entry whose slug a test changed: its redirect is removed at the end.
 */
const movedSlugs: string[] = [];

test.beforeAll(async () => {
	admin = await devAdminActor();
	roleFixture = await roleFixtureActor(admin);
});

/**
 * The address the e-GP Announcement of a notice lives at: its plan's, or its project's result or
 * invitation.
 */
function slugOf({ type, projectId }: Notice): string {
	if (type === "P0") return `egp-plan-${projectId.toLowerCase()}`;
	return `egp-${projectId}-${type.startsWith("W") ? "result" : "invitation"}`;
}

/**
 * A made-up winner notice of a project of its own: its name ends with the method, and its lines
 * hold Thai numerals and a word no other fixture has.
 */
function madeUpNotice(label: string, changes: Partial<Notice> = {}): Notice {
	const projectId = `99${String(Math.floor(Math.random() * 1e9)).padStart(9, "0")}`;
	const word = thaiWord();
	const name = `${SYNTHETIC_FIXTURE_MARK} ซื้อวัสดุ${word} ${label}`;
	return {
		type: "W0",
		projectId,
		seqNo: 1,
		title: `${name} โดยวิธีเฉพาะเจาะจง`,
		link: `https://process.gprocurement.go.th/made-up/notice?projectId=${projectId}&seqNo=1`,
		feedDate: "2033-03-04",
		lines: [
			`ประกาศสำนักงานตัวอย่าง ${word}`,
			`เรื่อง ประกาศผู้ชนะการเสนอราคา ${name} โดยวิธีเฉพาะเจาะจง`,
			`เป็นเงินทั้งสิ้น ๑๒,๓๔๕.๐๐ บาท ${word}`,
		],
		webDate: "2033-03-11",
		...changes,
	};
}

/** The title the importer gives a made-up notice: its kind, then its name without the method. */
const titleOf = (notice: Notice) =>
	`${KIND_WORDS[notice.type]} ${notice.title.replace(" โดยวิธีเฉพาะเจาะจง", "")}`;

/** Hand `notices` to the import path as `actor`, and say what it answered. */
async function importNotices(actor: CmsActor, notices: Notice[]): Promise<unknown> {
	const answer = await cmsRequest(actor, `${IMPORTER}/import`, {
		method: "POST",
		body: { notices },
	});
	given.push(...notices);
	return answer.ok ? nativeDataOf(answer) : nativeRefusalOf(answer);
}

/** Have the importer forget `notices` as `actor`, and say what it answered. */
async function forgetNotices(actor: CmsActor, notices: Notice[]): Promise<unknown> {
	const answer = await cmsRequest(actor, `${IMPORTER}/forget`, {
		method: "POST",
		body: {
			notices: notices.map(({ type, projectId, seqNo, item }) => ({
				type,
				projectId,
				seqNo,
				item,
			})),
		},
	});
	return answer.ok ? nativeDataOf(answer) : nativeRefusalOf(answer);
}

/** The entry at `slug` as the native API holds it: its id and status, or nothing. */
async function entryAt(slug: string): Promise<{ id: string; status?: string } | undefined> {
	const item = nativeItemOf(await readEntry(admin, "announcements", slug));
	if (!item) return undefined;
	readIds.add(String(item.id));
	return { id: String(item.id), status: statusOfItem(item) };
}

/** What an Announcement page shows a citizen. */
interface Shown {
	status?: number;
	title?: string;
	type?: string;
	date?: string;
	/** How many of the open date, the close date, the status and the related Documents show. */
	others: number;
	/** The paragraphs of the details, without a table's own. */
	paragraphs: string[];
	/** Each table of the details: its column headers, then each row's cells. */
	tables: string[][][];
	original?: string | null;
}

/** The column headers of each table in the details, then each row's cells. */
async function tablesOf(page: Page): Promise<string[][][]> {
	const tables = [];
	for (const table of await page.getByRole("main").getByRole("table").all()) {
		const rows = [await table.getByRole("columnheader").allTextContents()];
		for (const row of await table.getByRole("row").all()) {
			const cells = await row.getByRole("cell").allTextContents();
			if (cells.length > 0) rows.push(cells);
		}
		tables.push(rows.map((cells) => cells.map((text) => text.trim())));
	}
	return tables;
}

/**
 * What /announcements/{slug} shows, read only while the native API holds a published entry there,
 * so a notice that made none leaves no miss in the 404 log.
 */
async function shownAt(page: Page, slug: string): Promise<Shown | undefined> {
	if ((await entryAt(slug))?.status !== "published") return undefined;
	const response = await page.goto(`/announcements/${slug}`);
	const main = page.getByRole("main");
	const others = await Promise.all([
		detailOf(page, "วันที่เริ่มต้น").count(),
		detailOf(page, "วันที่สิ้นสุด").count(),
		detailOf(page, "สถานะ").count(),
		main.getByRole("region", { name: "เอกสารที่เกี่ยวข้อง" }).count(),
	]);
	return {
		status: response?.status(),
		title: (await main.getByRole("heading", { level: 1 }).textContent())?.trim(),
		type: (await detailOf(page, "ประเภทประกาศ").allTextContents()).join("|").trim(),
		date: (await detailOf(page, "วันที่ประกาศ").allTextContents()).join("|").trim(),
		others: others.reduce((sum, count) => sum + count, 0),
		paragraphs: (await main.locator(".rich-text > p").allTextContents()).map((text) => text.trim()),
		tables: await tablesOf(page),
		original: await main
			.getByRole("link", { name: ORIGINAL })
			.getAttribute("href", { timeout: 5_000 })
			.catch(() => undefined),
	};
}

/** What the page of `notice`'s Announcement shows when the importer wrote it from the notice. */
const written = (notice: Notice, date: string): Shown => ({
	status: 200,
	title: titleOf(notice),
	type: "จัดซื้อจัดจ้าง",
	date,
	others: 0,
	paragraphs: [...notice.lines.filter((line) => typeof line === "string"), ORIGINAL],
	tables: [],
	original: notice.link,
});

test.afterAll(() => removeSuiteFixtures(admin, { movedSlugs }));

test.afterEach(async () => {
	const notices = given.splice(0);
	const failures: string[] = [];
	// Each entry at a notice's address, and each the test read: one it moved is at another slug,
	// and one it left in the trash is not read at any. A step with nothing to do answers 404: the
	// trash of an entry already there, and the permanent deletion of one that is gone (emdash 1.1.0
	// src/api/handlers/content.ts handleContentDelete, handleContentPermanentDelete).
	for (const slug of new Set(notices.map(slugOf))) await entryAt(slug);
	for (const id of readIds) {
		for (const remove of [trashEntry, permanentlyDeleteEntry]) {
			const removed = await remove(admin, "announcements", id);
			if (!removed.ok && removed.status !== 404) {
				failures.push(`${id}: ${nativeRefusalOf(removed)}`);
			}
		}
	}
	readIds.clear();
	if (notices.length > 0) {
		const forgotten = await forgetNotices(admin, notices);
		if (typeof forgotten === "string") failures.push(`forget: ${forgotten}`);
	}
	expect(failures, "every Announcement the test made removed, and its notices forgotten").toEqual(
		[],
	);
});

test("a made-up winner notice given to the import path is published at /announcements/egp-<project number>-result with its title, its lines as paragraphs, the link to its original, the day it went up on e-GP and the type จัดซื้อจัดจ้าง, and without open or close dates or Documents", async ({
	page,
}) => {
	const notice = madeUpNotice("ฉบับแรก");

	const imported = await importNotices(admin, [notice]);
	const entry = await entryAt(slugOf(notice));
	const shown = await shownAt(page, slugOf(notice));

	expect({ imported, entry: entry?.status, shown }).toEqual({
		imported: { notices: 1, created: 1, rewritten: 0 },
		entry: "published",
		shown: written(notice, "11 มี.ค. 2576"),
	});
});

test("the Announcements list shows e-GP Announcements as any Announcement, by announcement date and within one day the one published later first, and /search finds them", async ({
	page,
}) => {
	const word = thaiWord();
	const named = (label: string, webDate: string) => {
		const notice = madeUpNotice(label, { webDate });
		return { ...notice, title: `${word} ${notice.title}` };
	};
	// The day before goes in last: by publication alone it would lead the list.
	const earlier = named("วันเดียวกัน ฉบับก่อน", "2033-03-11");
	const later = named("วันเดียวกัน ฉบับหลัง", "2033-03-11");
	const dayBefore = named("วันก่อนหน้า", "2033-03-10");
	const notices = [earlier, later, dayBefore];
	const own = new Set(notices.map(titleOf));

	const imported = [];
	for (const notice of notices) imported.push(await importNotices(admin, [notice]));

	await page.goto("/announcements");
	const listed = (await listedTitles(page)).filter((title) => own.has(title));
	await page.goto(searchPath({ q: word }));
	const found = (await listedTitles(page)).filter((title) => own.has(title)).toSorted();

	expect({ imported, listed, found }).toEqual({
		imported: notices.map(() => ({ notices: 1, created: 1, rewritten: 0 })),
		listed: [later, earlier, dayBefore].map(titleOf),
		found: notices.map(titleOf).toSorted(),
	});
});

test("the same notice given twice makes one entry, changed text shows at the same address, and a title, details, date and type staff changed in the Admin are the notice's again after the next import, an open and close date they added gone", async ({
	page,
}) => {
	const notice = madeUpNotice("ฉบับเดิม");
	const changed: Notice = {
		...notice,
		title: notice.title.replace("ฉบับเดิม", "ฉบับแก้ไข"),
		lines: [
			...notice.lines.slice(0, 2),
			`เป็นเงินทั้งสิ้น ๙,๘๗๖.๐๐ บาท ${thaiWord()}`,
			"ฉบับแก้ไข",
		],
	};
	const slug = slugOf(notice);
	const staffTitle = `${SYNTHETIC_FIXTURE_MARK} เจ้าหน้าที่แก้ชื่อเรื่อง ${thaiWord()}`;
	const staffText = `เจ้าหน้าที่แก้รายละเอียด ${thaiWord()}`;

	const first = await importNotices(admin, [notice]);
	const made = await entryAt(slug);
	const again = await importNotices(admin, [notice]);
	const afterAgain = await entryAt(slug);
	const withChange = await importNotices(admin, [changed]);
	const afterChange = await entryAt(slug);
	const shownChanged = await shownAt(page, slug);

	// A staff member rewrites the entry and publishes it, as the Admin's editor does.
	let edited: string | undefined;
	let shownEdited: Pick<Shown, "title" | "type" | "date" | "paragraphs" | "others"> | undefined;
	if (made) {
		const update = await updateEntry(admin, "announcements", made.id, {
			data: {
				title: staffTitle,
				details: [portableTextBlock(staffText)],
				announcement_at: "2033-05-05T03:00:00.000Z",
				opens_at: "2033-05-06T03:00:00.000Z",
				closes_at: "2033-05-20T03:00:00.000Z",
			},
			taxonomies: { announcement_type: ["general"] },
		});
		const published = update.ok ? await publishEntry(admin, "announcements", made.id) : update;
		edited = published.ok ? "published" : nativeRefusalOf(published);
		const shown = await shownAt(page, slug);
		shownEdited = shown && {
			title: shown.title,
			type: shown.type,
			date: shown.date,
			paragraphs: shown.paragraphs,
			others: shown.others,
		};
	}
	const afterEdit = await importNotices(admin, [changed]);
	const shownAfterEdit = await shownAt(page, slug);

	expect({
		first,
		again,
		oneEntry: made !== undefined && afterAgain?.id === made.id && afterChange?.id === made.id,
		withChange,
		shownChanged,
		edited,
		shownEdited,
		afterEdit,
		shownAfterEdit,
	}).toEqual({
		first: { notices: 1, created: 1, rewritten: 0 },
		again: { notices: 1, created: 0, rewritten: 1 },
		oneEntry: true,
		withChange: { notices: 1, created: 0, rewritten: 1 },
		shownChanged: written(changed, "11 มี.ค. 2576"),
		edited: "published",
		shownEdited: {
			title: staffTitle,
			type: "ประกาศทั่วไป",
			date: "5 พ.ค. 2576",
			paragraphs: [staffText],
			// The open date, the close date and the status they give the page.
			others: 3,
		},
		afterEdit: { notices: 1, created: 0, rewritten: 1 },
		shownAfterEdit: written(changed, "11 มี.ค. 2576"),
	});
});

test("an e-GP Announcement staff moved to the trash is restored at its address by the next import of its notice, as the same entry", async ({
	page,
}) => {
	const notice = madeUpNotice("ย้ายไปถังขยะ");
	const slug = slugOf(notice);

	const first = await importNotices(admin, [notice]);
	const made = await entryAt(slug);
	const trashed = made ? (await trashEntry(admin, "announcements", made.id)).ok : undefined;
	const inTrash = await entryAt(slug);
	const again = await importNotices(admin, [notice]);
	const back = await entryAt(slug);
	const shown = await shownAt(page, slug);

	expect({
		first,
		trashed,
		inTrash,
		again,
		sameEntry: made !== undefined && back?.id === made.id,
		back: back?.status,
		shown,
	}).toEqual({
		first: { notices: 1, created: 1, rewritten: 0 },
		trashed: true,
		inTrash: undefined,
		again: { notices: 1, created: 0, rewritten: 1 },
		sameEntry: true,
		back: "published",
		shown: written(notice, "11 มี.ค. 2576"),
	});
});

test("an e-GP Announcement whose slug staff changed is still the entry the next import rewrites, after its notice was forgotten and from the trash too, and no second entry is made at its first address", async ({
	page,
}) => {
	const notice = madeUpNotice("ย้ายที่อยู่");
	const changed: Notice = { ...notice, lines: [...notice.lines, `ฉบับแก้ไข ${thaiWord()}`] };
	const slug = slugOf(notice);
	const moved = syntheticSlug("egp-moved");

	const first = await importNotices(admin, [notice]);
	const made = await entryAt(slug);
	let renamed: string | undefined;
	if (made) {
		movedSlugs.push(slug);
		const update = await updateEntry(admin, "announcements", made.id, { slug: moved });
		const published = update.ok ? await publishEntry(admin, "announcements", made.id) : update;
		renamed = published.ok ? "published" : nativeRefusalOf(published);
	}
	// Forgetting the notice leaves the importer's record of the entry, which is still there.
	const forgotten = await forgetNotices(admin, [notice]);
	const again = await importNotices(admin, [changed]);
	const atFirst = await entryAt(slug);
	const atMoved = await entryAt(moved);
	const shown = await shownAt(page, moved);
	const trashed = made ? (await trashEntry(admin, "announcements", made.id)).ok : undefined;
	const fromTrash = await importNotices(admin, [changed]);
	const atFirstStill = await entryAt(slug);
	const back = await entryAt(moved);

	expect({
		first,
		renamed,
		forgotten,
		again,
		atFirst,
		sameEntry: made !== undefined && atMoved?.id === made.id,
		shown,
		trashed,
		fromTrash,
		atFirstStill,
		back: made !== undefined && back?.id === made.id ? back.status : back,
	}).toEqual({
		first: { notices: 1, created: 1, rewritten: 0 },
		renamed: "published",
		forgotten: { forgotten: 1 },
		again: { notices: 1, created: 0, rewritten: 1 },
		atFirst: undefined,
		sameEntry: true,
		shown: written(changed, "11 มี.ค. 2576"),
		trashed: true,
		fromTrash: { notices: 1, created: 0, rewritten: 1 },
		atFirstStill: undefined,
		back: "published",
	});
});

test("an Announcement staff made at a notice's address and moved to the trash is restored by the import and becomes the notice's e-GP Announcement", async ({
	page,
}) => {
	const notice = madeUpNotice("ที่อยู่มีรายการอยู่");
	const slug = slugOf(notice);
	const staffTitle = `${SYNTHETIC_FIXTURE_MARK} ประกาศของเจ้าหน้าที่ ${thaiWord()}`;

	const made = await cmsRequest(admin, "/_emdash/api/content/announcements", {
		method: "POST",
		body: { slug, data: { title: staffTitle, announcement_at: "2033-05-05T03:00:00.000Z" } },
	});
	const staffId = nativeItemOf(made)?.id;
	let trashed: unknown = nativeRefusalOf(made);
	if (typeof staffId === "string") {
		readIds.add(staffId);
		trashed = (await trashEntry(admin, "announcements", staffId)).ok;
	}
	const imported = await importNotices(admin, [notice]);
	const entry = await entryAt(slug);
	const shown = await shownAt(page, slug);

	expect({ trashed, imported, sameEntry: entry?.id === staffId, shown }).toEqual({
		trashed: true,
		imported: { notices: 1, created: 0, rewritten: 1 },
		sameEntry: true,
		shown: written(notice, "11 มี.ค. 2576"),
	});
});

test("a notice without the day it went up on e-GP takes the feed's date, and a name that ends in โดยวิธีเฉพาะเจาะจง loses it in the title and keeps it in the text", async ({
	page,
}) => {
	const notice = madeUpNotice("ไม่มีวันขึ้นเว็บ", { feedDate: "2033-03-04", webDate: null });
	expect(notice.lines[1], "the made-up text names the method").toContain("โดยวิธีเฉพาะเจาะจง");

	const imported = await importNotices(admin, [notice]);
	const shown = await shownAt(page, slugOf(notice));

	expect({
		imported,
		date: shown?.date,
		title: shown?.title,
		methodInTitle: shown?.title?.includes("โดยวิธีเฉพาะเจาะจง"),
		subjectLine: shown?.paragraphs[1],
	}).toEqual({
		imported: { notices: 1, created: 1, rewritten: 0 },
		date: "4 มี.ค. 2576",
		title: titleOf(notice),
		methodInTitle: false,
		subjectLine: notice.lines[1],
	});
});

test("the import path refuses an Editor, an Author and a visitor, to import and to forget, and makes nothing for them", async () => {
	test.skip(
		roleFixture === undefined,
		`set ${ROLE_FIXTURE_CREDENTIAL_ENV} to the role fixture PAT`,
	);
	const notice = madeUpNotice("ไม่มีสิทธิ์");
	const body = { notices: [notice] };
	const origin = configuredDevelopmentOrigin();

	const refusals: Record<string, unknown> = {};
	for (const [name, role] of [
		["editor", NATIVE_ROLES.editor],
		["author", NATIVE_ROLES.author],
	] as const) {
		await withNativeRole(admin, roleFixture!, role, async (actor) => {
			refusals[`${name} import`] = await importNotices(actor, [notice]);
			refusals[`${name} forget`] = await forgetNotices(actor, [notice]);
		});
	}
	for (const route of ["import", "forget"]) {
		refusals[`visitor ${route}`] = nativeRefusalOf(
			await anonymousRequest(origin, `${IMPORTER}/${route}`, { method: "POST", body }),
		);
	}
	const made = await entryAt(slugOf(notice));

	expect({ refusals, made }).toEqual({
		refusals: {
			"editor import": "403 FORBIDDEN",
			"editor forget": "403 FORBIDDEN",
			"author import": "403 FORBIDDEN",
			"author forget": "403 FORBIDDEN",
			"visitor import": "401 UNAUTHORIZED",
			"visitor forget": "401 UNAUTHORIZED",
		},
		made: undefined,
	});
});

test("the import path refuses a notice of a kind it does not take, naming the kinds it takes, and makes nothing of the notices given with it", async () => {
	const whole = madeUpNotice("มาพร้อมชนิดที่ไม่รับ");
	const other = { ...madeUpNotice("ชนิดที่ไม่รับ"), type: "W3" };

	const answer = await cmsRequest(admin, `${IMPORTER}/import`, {
		method: "POST",
		body: { notices: [whole, other] },
	});
	const refusal = `${nativeRefusalOf(answer)}: ${
		(answer.body as { error?: { message?: string } } | null)?.error?.message ?? ""
	}`;
	const made = [
		await entryAt(slugOf(whole)),
		await entryAt(`egp-${other.projectId}-result`),
		await entryAt(`egp-${other.projectId}-invitation`),
	];
	// Nothing was kept: the importer does not hold the whole notice to forget.
	const held = await forgetNotices(admin, [whole]);
	const alone = await importNotices(admin, [whole]);

	expect({ made, held, alone, refusal }).toEqual({
		made: [undefined, undefined, undefined],
		held: { forgotten: 0 },
		alone: { notices: 1, created: 1, rewritten: 0 },
		refusal: "400 BAD_REQUEST: notice 2: type is one of P0, B0, 15, D0, D2, D1, W0, W2, W1",
	});
});

test("a notice the importer forgets is not held any more: forgetting it again finds nothing, and its Announcement stays until it is removed", async () => {
	const notice = madeUpNotice("ลืมได้");
	const other = madeUpNotice("ไม่เคยให้");

	const imported = await importNotices(admin, [notice]);
	const forgotten = await forgetNotices(admin, [notice, other]);
	const again = await forgetNotices(admin, [notice]);
	const entry = await entryAt(slugOf(notice));

	expect({ imported, forgotten, again, entry: entry?.status }).toEqual({
		imported: { notices: 1, created: 1, rewritten: 0 },
		forgotten: { forgotten: 1 },
		again: { forgotten: 0 },
		entry: "published",
	});
});

/** A made-up notice of the project and name of `notice`, of another kind and sequence number. */
function noticeBeside(notice: Notice, type: string, seqNo: number, label: string): Notice {
	return {
		...notice,
		type,
		seqNo,
		link: `${notice.link}&type=${type}&made-up=${seqNo}`,
		feedDate: "2033-04-01",
		lines: [`ประกาศสำนักงานตัวอย่าง ${thaiWord()}`, `${label} ${thaiWord()}`],
		webDate: "2033-04-02",
	};
}

test("a cancellation given after its winner notice changes the title at the same address, in the same entry, and the winner notice given again alone leaves the cancellation showing", async ({
	page,
}) => {
	const winner = madeUpNotice("ถูกยกเลิก");
	const cancellation = noticeBeside(winner, "W1", 2, "ยกเลิกประกาศผู้ชนะการเสนอราคา");
	const slug = slugOf(winner);

	const first = await importNotices(admin, [winner]);
	const made = await entryAt(slug);
	const shownFirst = await shownAt(page, slug);
	const second = await importNotices(admin, [cancellation]);
	const after = await entryAt(slug);
	const shownSecond = await shownAt(page, slug);
	const again = await importNotices(admin, [winner]);
	const shownAgain = await shownAt(page, slug);

	expect({
		first,
		shownFirst,
		second,
		sameEntry: made !== undefined && after?.id === made.id,
		shownSecond,
		again,
		shownAgain,
	}).toEqual({
		first: { notices: 1, created: 1, rewritten: 0 },
		shownFirst: written(winner, "11 มี.ค. 2576"),
		second: { notices: 1, created: 0, rewritten: 1 },
		sameEntry: true,
		shownSecond: written(cancellation, "2 เม.ย. 2576"),
		again: { notices: 1, created: 0, rewritten: 1 },
		shownAgain: written(cancellation, "2 เม.ย. 2576"),
	});
});

test("an invitation notice and a winner notice of one project given in one list are two Announcements, at -invitation and -result, and a list with two notices of one stage rewrites its Announcement once", async ({
	page,
}) => {
	const winner = madeUpNotice("สองขั้น");
	const invitation = noticeBeside(winner, "D0", 1, "ประกาศเชิญชวน");
	const cancellation = noticeBeside(winner, "W1", 2, "ยกเลิกประกาศผู้ชนะการเสนอราคา");

	const both = await importNotices(admin, [invitation, winner]);
	const atInvitation = await entryAt(`egp-${winner.projectId}-invitation`);
	const atResult = await entryAt(`egp-${winner.projectId}-result`);
	const shownInvitation = await shownAt(page, `egp-${winner.projectId}-invitation`);
	const shownResult = await shownAt(page, `egp-${winner.projectId}-result`);
	const oneStage = await importNotices(admin, [cancellation, winner]);
	const shownAfter = await shownAt(page, `egp-${winner.projectId}-result`);

	expect({
		both,
		twoEntries:
			atInvitation !== undefined && atResult !== undefined && atInvitation.id !== atResult.id,
		shownInvitation,
		shownResult,
		oneStage,
		shownAfter,
	}).toEqual({
		both: { notices: 2, created: 2, rewritten: 0 },
		twoEntries: true,
		shownInvitation: written(invitation, "2 เม.ย. 2576"),
		shownResult: written(winner, "11 มี.ค. 2576"),
		oneStage: { notices: 2, created: 0, rewritten: 1 },
		shownAfter: written(cancellation, "2 เม.ย. 2576"),
	});
});

/**
 * A made-up listing of the plan `number`: its item `code`, that item's name and the plan's text.
 */
function planListing(number: string, code: string, name: string, lines: Notice["lines"]): Notice {
	return {
		type: "P0",
		projectId: `M99${number}`,
		seqNo: 0,
		item: `P99${number}${code}`,
		title: `${SYNTHETIC_FIXTURE_MARK} ${name}`,
		link: `https://process.gprocurement.go.th/made-up/plan?projectId=M99${number}`,
		feedDate: "2033-08-01",
		lines,
		webDate: "2033-08-02",
	};
}

/** A made-up plan's number without its opening M99. */
const planNumber = () => String(Math.floor(Math.random() * 1e9)).padStart(9, "0");

test("a plan given as three items is one notice and one Announcement at /announcements/egp-plan-<plan number>, titled with the item of the lowest code and how many more it lists, with its rows in a table, and the importer forgets each of its three listings", async ({
	page,
}) => {
	const number = planNumber();
	const word = thaiWord();
	const header = ["ลำดับที่", "รหัสแผนจัดซื้อจัดจ้าง", "ชื่อโครงการ", "งบประมาณโครงการ (บาท)"];
	const rows = [
		["๑", `P๙๙${word}๑`, `จัดซื้อเครื่องพิมพ์ตัวอย่าง ${word}`, "๙๕,๐๐๐.๐๐"],
		["๒", `P๙๙${word}๒`, `จัดซื้อโต๊ะตัวอย่าง ${word}`, "๑๘,๐๐๐.๐๐"],
		["๓", `P๙๙${word}๓`, `จัดซื้อเก้าอี้ตัวอย่าง ${word}`, "๕,๕๐๐.๐๐"],
	];
	const lines = [
		`ประกาศสำนักงานตัวอย่าง ${word}`,
		"เรื่อง เผยแพร่แผนการจัดซื้อจัดจ้าง ประจำปีงบประมาณ พ.ศ. ๒๕๗๖",
		header,
		...rows,
		"ประกาศ ณ วันที่ ๑ สิงหาคม พ.ศ. ๒๕๗๖",
	];
	const first = planListing(number, "1", `จัดซื้อเครื่องพิมพ์ตัวอย่าง ${word}`, lines);
	const second = planListing(number, "2", `จัดซื้อโต๊ะตัวอย่าง ${word}`, lines);
	const third = planListing(number, "3", `จัดซื้อเก้าอี้ตัวอย่าง ${word}`, lines);
	const slug = `egp-plan-m99${number}`;

	// The item of the lowest code goes in between the two others.
	const imported = await importNotices(admin, [third, first, second]);
	const shown = await shownAt(page, slug);
	const again = await importNotices(admin, [second]);
	const forgotten = await forgetNotices(admin, [third, first, second]);
	const forgottenAgain = await forgetNotices(admin, [third, first, second]);

	expect({ imported, shown, again, forgotten, forgottenAgain }).toEqual({
		imported: { notices: 1, created: 1, rewritten: 0 },
		shown: {
			...written(first, "2 ส.ค. 2576"),
			title: `${titleOf(first)} และอีก 2 รายการ`,
			tables: [[header, ...rows]],
		},
		again: { notices: 1, created: 0, rewritten: 1 },
		forgotten: { forgotten: 3 },
		forgottenAgain: { forgotten: 0 },
	});
});

test("a plan given as 101 items is one Announcement whose title counts every one of them", async ({
	page,
}) => {
	const number = planNumber();
	const word = thaiWord();
	const listings = Array.from({ length: 101 }, (_, index) =>
		planListing(
			number,
			String(index + 1).padStart(3, "0"),
			`จัดซื้อวัสดุตัวอย่าง ${word} รายการที่ ${index + 1}`,
			[`ประกาศสำนักงานตัวอย่าง ${word}`],
		),
	);
	const [first] = listings;
	if (first === undefined) throw new Error("the plan has no item");

	const imported = await importNotices(admin, listings);
	const shown = await shownAt(page, `egp-plan-m99${number}`);

	expect({ imported, shown }).toEqual({
		imported: { notices: 1, created: 1, rewritten: 0 },
		shown: { ...written(first, "2 ส.ค. 2576"), title: `${titleOf(first)} และอีก 100 รายการ` },
	});
});

test("a notice without text shows one line that says e-GP serves no text for it, then the link, under the feed's date, and a notice whose text is held keeps it when it is given again without text", async ({
	page,
}) => {
	const gone = madeUpNotice("ไม่มีข้อความ", { lines: [], webDate: null });
	const held = madeUpNotice("ข้อความยังอยู่");
	const heldGone: Notice = { ...held, lines: [], webDate: null, feedDate: "2033-06-06" };

	const importedGone = await importNotices(admin, [gone]);
	const shownGone = await shownAt(page, slugOf(gone));
	const first = await importNotices(admin, [held]);
	const again = await importNotices(admin, [heldGone]);
	const shownHeld = await shownAt(page, slugOf(held));

	expect({ first, again, shownHeld, importedGone, shownGone }).toEqual({
		first: { notices: 1, created: 1, rewritten: 0 },
		again: { notices: 1, created: 0, rewritten: 1 },
		shownHeld: written(held, "11 มี.ค. 2576"),
		importedGone: { notices: 1, created: 1, rewritten: 0 },
		shownGone: { ...written(gone, "4 มี.ค. 2576"), paragraphs: [NO_TEXT, ORIGINAL] },
	});
});

test("an e-GP Announcement staff unpublished is published again by the next import of its notice, as the same entry, and one staff deleted for good is made again at its address", async ({
	page,
}) => {
	const unpublished = madeUpNotice("ยกเลิกเผยแพร่");
	const deleted = madeUpNotice("ลบถาวร");

	const first = await importNotices(admin, [unpublished, deleted]);
	const madeUnpublished = await entryAt(slugOf(unpublished));
	const madeDeleted = await entryAt(slugOf(deleted));
	const taken = {
		unpublished:
			madeUnpublished !== undefined &&
			(await unpublishEntry(admin, "announcements", madeUnpublished.id)).ok,
		trashed:
			madeDeleted !== undefined && (await trashEntry(admin, "announcements", madeDeleted.id)).ok,
		deleted:
			madeDeleted !== undefined &&
			(await permanentlyDeleteEntry(admin, "announcements", madeDeleted.id)).ok,
	};
	const away = [
		(await entryAt(slugOf(unpublished)))?.status,
		(await entryAt(slugOf(deleted)))?.status,
	];
	const again = await importNotices(admin, [unpublished, deleted]);
	const backUnpublished = await entryAt(slugOf(unpublished));
	const backDeleted = await entryAt(slugOf(deleted));
	const shownUnpublished = await shownAt(page, slugOf(unpublished));
	const shownDeleted = await shownAt(page, slugOf(deleted));

	expect({
		first,
		taken,
		away,
		again,
		sameEntry: madeUnpublished !== undefined && backUnpublished?.id === madeUnpublished.id,
		newEntry: backDeleted !== undefined && backDeleted.id !== madeDeleted?.id,
		shownUnpublished,
		shownDeleted,
	}).toEqual({
		first: { notices: 2, created: 2, rewritten: 0 },
		taken: { unpublished: true, trashed: true, deleted: true },
		away: ["draft", undefined],
		again: { notices: 2, created: 1, rewritten: 1 },
		sameEntry: true,
		newEntry: true,
		shownUnpublished: written(unpublished, "11 มี.ค. 2576"),
		shownDeleted: written(deleted, "11 มี.ค. 2576"),
	});
});
