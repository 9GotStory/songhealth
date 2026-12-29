// e-GP Announcements (Feature 020 #681 to #685; spec #680 "The importer is a Songhealth plugin",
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
//   notice it forgets is not held any more;
// - the Hidden tick (#683; spec #680 "Hidden"; #683 comment 8061591774) takes an e-GP
//   Announcement off its address, the list, /search and the Homepage, an import of its notice
//   leaves it off, and the tick turned off brings it back with the latest text; a Hidden one
//   staff publish themselves is taken off again, one in the trash is restored unpublished, and
//   one deleted for good is made again Hidden; the tick changes nothing on an Announcement staff
//   posted, and brings back only what was Hidden; and the Admin's edit form shows it as a switch
//   named with its help text, which acts without a press of Save;
// - the importer's page in the Admin (#684; spec #680 "Runs") shows the Administrator that no run
//   was ever made and the form for one, refuses a range it cannot take with a message, answers
//   an Editor and refuses an Author, a Contributor and a visitor. No case starts a run, which would
//   ask e-GP: what a run does is read in tests/node/egp-run.test.ts, and every state of the page
//   in tests/node/egp-importer-page.test.ts;
// - the pause switch (#685; spec #680 "Runs"; #685 comment 8079100629): with nothing kept for it,
//   as on a new installation, the page says the importer is paused and refuses a fetch for that;
//   with it off the page says so no more, shows the next weekly run, and refuses 32 days for their
//   number (answer 2: the suite starts no run); only the Administrator reads or turns it; and the
//   suite puts it back as it found it, after a case that was cut short too. Every other case
//   runs with the switch as it finds it, on unless someone turned it off: the import path and
//   the Hidden tick work while the importer is paused (answer 1). The page case has the switch
//   off for the seconds it reads the page so: a weekly start that came due in them, on a Sunday
//   at 19:00, would begin a run, which the switch put back drops within the minute. With a run
//   kept on the runtime the case fails before it touches the switch, which would drop it.
//
// It opens the Admin in the browser for two cases, which skip without the development session.
// Every notice is made up (#680 comment 8050119826, row 23): its project number opens with 99, its
// name carries the suites' synthetic mark, and no request goes to e-GP. Each test removes the
// Announcements it made and has the importer forget the notices it gave. The Editor phase
// switches the role fixture account with withNativeRole and restores it.

import type { Page } from "@playwright/test";

import {
	ADMIN_SESSION_ENV,
	anonymousRequest,
	closeDevAdminSession,
	cmsRequest,
	configuredDevelopmentOrigin,
	devAdminActor,
	devAdminSessionRequested,
	nativeDataOf,
	nativeItemOf,
	nativeRefusalOf,
	NATIVE_ROLES,
	openDevAdminSession,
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
import {
	detailOf,
	expect,
	listedTitles,
	searchPath,
	test,
	thaiDate,
	thaiWord,
} from "./public.helpers";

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
	const hero = main.getByTestId("page-hero");
	const types = hero.getByRole("navigation", { name: "ประเภทประกาศ", exact: true });
	const others = await Promise.all([
		detailOf(page, "เปิดรับ").count(),
		detailOf(page, "ปิดรับ").count(),
		hero.getByText(/^(ยังไม่เปิด|เปิดอยู่|ปิดแล้ว)$/).count(),
		main.getByRole("region", { name: "เอกสารที่เกี่ยวข้อง" }).count(),
	]);
	return {
		status: response?.status(),
		title: (await main.getByRole("heading", { level: 1 }).textContent())?.trim(),
		type: (await types.getByRole("link").allTextContents()).map((text) => text.trim()).join("|"),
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
	// First of all, since nothing below may keep it from running; and what it throws keeps
	// nothing below from running.
	const pause = await restorePause().catch((error: unknown) => String(error));
	if (pause !== "untouched" && pause !== "saved") failures.push(`the pause switch: ${pause}`);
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

/**
 * The Hidden tick's label in the Admin's edit form: its name, then its help text in brackets
 * (seed/seed.json; #683 comment 8061591774, answer 1).
 */
const HIDDEN_LABEL =
	"ซ่อนประกาศนี้จากหน้าเว็บ (มีผลเฉพาะประกาศจาก e-GP: เปิดแล้วประกาศออกจากหน้าเว็บทันที จนกว่าจะปิด ส่วนช่องอื่นของประกาศจาก e-GP เว็บเขียนทับจาก e-GP เองทุกครั้งที่ดึงข้อมูล)";

/**
 * How long the importer has to act on a save or a publication, whose answer does not wait for it
 * (emdash 1.1.0 src/after.ts).
 */
const ACTS_WITHIN_MS = 10_000;

/** An entry's status once it is `wanted`, or what it still is when the importer's time is up. */
async function statusOnce(id: string, wanted: string): Promise<string | undefined> {
	const deadline = Date.now() + ACTS_WITHIN_MS;
	for (;;) {
		const status = statusOfItem(nativeItemOf(await readEntry(admin, "announcements", id)));
		if (status === wanted || Date.now() >= deadline) return status;
		await new Promise((resolve) => setTimeout(resolve, 250));
	}
}

/**
 * Save an entry's Hidden tick as the Admin's edit form does, and say the status the entry comes
 * to, which is `wanted` once the importer acted on the save. A refused save says why.
 */
async function saveHidden(id: string, hidden: boolean, wanted: string): Promise<string> {
	const saved = await updateEntry(admin, "announcements", id, { data: { hidden } });
	return saved.ok ? String(await statusOnce(id, wanted)) : nativeRefusalOf(saved);
}

/**
 * A published Announcement a staff member posted, at `slug` when one is given, with its id when
 * it was made and published.
 */
async function staffAnnouncement(
	title: string,
	slug = syntheticSlug("staff-announcement"),
): Promise<{ id?: string; slug: string }> {
	const made = await cmsRequest(admin, "/_emdash/api/content/announcements", {
		method: "POST",
		body: { slug, data: { title, announcement_at: "2033-05-05T03:00:00.000Z" } },
	});
	const id = nativeItemOf(made)?.id;
	if (typeof id !== "string") return { slug };
	readIds.add(id);
	return (await publishEntry(admin, "announcements", id)).ok ? { id, slug } : { slug };
}

/** Where the site shows an Announcement. */
interface OnSite {
	/** What its address answers. */
	address?: number;
	/** Whether the Announcements list, /search for its word and the Homepage name it. */
	listed: boolean;
	found: boolean;
	home: boolean;
}

const ON_SITE: OnSite = { address: 200, listed: true, found: true, home: true };
const OFF_SITE: OnSite = { address: 404, listed: false, found: false, home: false };

async function onSite(page: Page, slug: string, title: string, word: string): Promise<OnSite> {
	const address = (await page.goto(`/announcements/${slug}`))?.status();
	await page.goto("/announcements");
	const listed = (await listedTitles(page)).includes(title);
	await page.goto(searchPath({ q: word }));
	const found = (await listedTitles(page)).includes(title);
	await page.goto("/");
	const home = (await page.getByRole("main").getByText(title, { exact: true }).count()) > 0;
	return { address, listed, found, home };
}

test("an e-GP Announcement whose Hidden tick is turned on leaves its address, the Announcements list, /search and the Homepage, an import of its notice with changed text rewrites it and leaves it off, and the tick turned off brings it back with the notice's text, over a title staff gave it meanwhile", async ({
	page,
}) => {
	const word = thaiWord();
	const made = madeUpNotice("ซ่อนจากหน้าเว็บ");
	const notice: Notice = { ...made, title: `${word} ${made.title}` };
	const changed: Notice = { ...notice, lines: [...notice.lines, `ฉบับแก้ไข ${thaiWord()}`] };
	const slug = slugOf(notice);
	const where = () => onSite(page, slug, titleOf(notice), word);

	const first = await importNotices(admin, [notice]);
	const entry = await entryAt(slug);
	const before = await where();
	const ticked = entry && (await saveHidden(entry.id, true, "draft"));
	const hidden = await where();
	const again = await importNotices(admin, [changed]);
	const afterImport = await entryAt(slug);
	const stillHidden = await where();
	// What the import wrote into the Hidden entry's draft, then a title staff give that draft: the
	// tick turned off publishes the notice's own.
	const draft = entry && nativeItemOf(await readEntry(admin, "announcements", entry.id))?.data;
	const draftBlocks = (draft as { details?: unknown[] } | undefined)?.details?.length;
	const retitled =
		entry &&
		(
			await updateEntry(admin, "announcements", entry.id, {
				data: { title: `${SYNTHETIC_FIXTURE_MARK} ชื่อที่เจ้าหน้าที่แก้ ${thaiWord()}` },
			})
		).ok;
	const unticked = entry && (await saveHidden(entry.id, false, "published"));
	const back = await where();
	const shown = await shownAt(page, slug);

	expect({
		first,
		before,
		ticked,
		hidden,
		again,
		afterImport:
			entry !== undefined && afterImport?.id === entry.id ? afterImport.status : afterImport,
		stillHidden,
		draftBlocks,
		retitled,
		unticked,
		back,
		shown,
	}).toEqual({
		first: { notices: 1, created: 1, rewritten: 0 },
		before: ON_SITE,
		ticked: "draft",
		hidden: OFF_SITE,
		again: { notices: 1, created: 0, rewritten: 1 },
		afterImport: "draft",
		stillHidden: OFF_SITE,
		// Each line of the changed notice, then the link to the original.
		draftBlocks: changed.lines.length + 1,
		retitled: true,
		unticked: "published",
		back: ON_SITE,
		shown: written(changed, "11 มี.ค. 2576"),
	});
});

test("a Hidden e-GP Announcement staff publish themselves is taken off again, one in the trash is restored unpublished by the next import of its notice, and one deleted for good is made again Hidden and is published when its tick is turned off", async ({
	page,
}) => {
	const byHand = madeUpNotice("ซ่อนแล้วเผยแพร่เอง");
	const inTrash = madeUpNotice("ซ่อนแล้วย้ายไปถังขยะ");
	const deleted = madeUpNotice("ซ่อนแล้วลบถาวร");
	const notices = [byHand, inTrash, deleted];

	const first = await importNotices(admin, notices);
	const made = [];
	for (const notice of notices) made.push(await entryAt(slugOf(notice)));
	const ticked = [];
	for (const entry of made) ticked.push(entry && (await saveHidden(entry.id, true, "draft")));
	const [madeByHand, madeInTrash, madeDeleted] = made;

	// A staff member presses Publish on a Hidden one. Without the tick saved there is nothing to
	// wait for.
	let published: string | undefined;
	if (madeByHand && ticked[0] === "draft") {
		const answer = await publishEntry(admin, "announcements", madeByHand.id);
		published = answer.ok ? await statusOnce(madeByHand.id, "draft") : nativeRefusalOf(answer);
	}
	const taken = {
		trashed:
			madeInTrash !== undefined && (await trashEntry(admin, "announcements", madeInTrash.id)).ok,
		deleted:
			madeDeleted !== undefined &&
			(await trashEntry(admin, "announcements", madeDeleted.id)).ok &&
			(await permanentlyDeleteEntry(admin, "announcements", madeDeleted.id)).ok,
	};
	const again = await importNotices(admin, [inTrash, deleted]);
	const restored = await entryAt(slugOf(inTrash));
	const remade = await entryAt(slugOf(deleted));
	const unticked =
		remade && remade.id !== madeDeleted?.id
			? await saveHidden(remade.id, false, "published")
			: undefined;
	const shown = await shownAt(page, slugOf(deleted));

	expect({
		first,
		ticked,
		published,
		taken,
		again,
		restored:
			madeInTrash !== undefined && restored?.id === madeInTrash.id ? restored.status : restored,
		remade: remade?.status,
		unticked,
		shown,
	}).toEqual({
		first: { notices: 3, created: 3, rewritten: 0 },
		ticked: ["draft", "draft", "draft"],
		published: "draft",
		taken: { trashed: true, deleted: true },
		again: { notices: 2, created: 1, rewritten: 1 },
		restored: "draft",
		remade: "draft",
		unticked: "published",
		shown: written(deleted, "11 มี.ค. 2576"),
	});
});

test("the Hidden tick acts on e-GP Announcements alone and brings back only what was Hidden: ticked on an Announcement staff posted it changes nothing on the site, a save without it leaves an e-GP Announcement staff unpublished a draft, one ticked while unpublished is published when the tick is turned off, and a Hidden one whose notice the importer forgot is published as it stands", async ({
	page,
}) => {
	const staffTitle = `${SYNTHETIC_FIXTURE_MARK} ประกาศของเจ้าหน้าที่ ${thaiWord()}`;
	const unpublished = madeUpNotice("ยกเลิกเผยแพร่แล้วบันทึก");
	const forgotten = madeUpNotice("ซ่อนแล้วลืมประกาศ");

	const staff = await staffAnnouncement(staffTitle);
	const first = await importNotices(admin, [unpublished, forgotten]);
	const madeUnpublished = await entryAt(slugOf(unpublished));
	const madeForgotten = await entryAt(slugOf(forgotten));
	const taken =
		madeUnpublished !== undefined &&
		(await unpublishEntry(admin, "announcements", madeUnpublished.id)).ok;

	// The importer acts after a save's answer, and neither of the first two saves shows when it
	// has: the wait for the third entry to leave the site gives them their time.
	const staffTicked = staff.id && (await saveHidden(staff.id, true, "published"));
	const savedWithout = madeUnpublished && (await saveHidden(madeUnpublished.id, false, "draft"));
	const hidden = madeForgotten && (await saveHidden(madeForgotten.id, true, "draft"));
	const staffAfter = {
		status: (await entryAt(staff.slug))?.status,
		address: (await page.goto(`/announcements/${staff.slug}`))?.status(),
		title: (await page.getByRole("main").getByRole("heading", { level: 1 }).textContent())?.trim(),
	};
	const unpublishedAfter = (await entryAt(slugOf(unpublished)))?.status;

	// The same wait, for the tick saved on the unpublished entry.
	const forgot = await forgetNotices(admin, [forgotten]);
	const tickedUnpublished =
		madeUnpublished && (await saveHidden(madeUnpublished.id, true, "draft"));
	const forgottenBack = madeForgotten && (await saveHidden(madeForgotten.id, false, "published"));
	const shownForgotten = await shownAt(page, slugOf(forgotten));
	const unpublishedBack =
		madeUnpublished && (await saveHidden(madeUnpublished.id, false, "published"));
	const shownUnpublished = await shownAt(page, slugOf(unpublished));

	expect({
		first,
		taken,
		staffTicked,
		savedWithout,
		hidden,
		staffAfter,
		unpublishedAfter,
		forgot,
		tickedUnpublished,
		forgottenBack,
		shownForgotten,
		unpublishedBack,
		shownUnpublished,
	}).toEqual({
		first: { notices: 2, created: 2, rewritten: 0 },
		taken: true,
		staffTicked: "published",
		savedWithout: "draft",
		hidden: "draft",
		staffAfter: { status: "published", address: 200, title: staffTitle },
		unpublishedAfter: "draft",
		forgot: { forgotten: 1 },
		tickedUnpublished: "draft",
		forgottenBack: "published",
		shownForgotten: written(forgotten, "11 มี.ค. 2576"),
		unpublishedBack: "published",
		shownUnpublished: written(unpublished, "11 มี.ค. 2576"),
	});
});

/**
 * What the Admin's edit form says when a save is refused because the entry changed after the
 * form read it (@emdash-cms/admin 1.1.0 dist/index.js, the banner's title, message id "zQsEi8").
 */
const CHANGED_ELSEWHERE = "This entry changed somewhere else after you opened it.";

/** What the edit form's Publish panel says of an entry that has a published version. */
const LIVE_VERSION = "Visitors still see the published version";

test("the Announcement's edit form shows the Hidden switch, named with its help text, on an e-GP Announcement and on one staff posted; turned on in the form it takes the e-GP Announcement off the site without a press of Save, the form left open still shows a live version and its next change meets the Admin's notice that the entry changed, whose Save anyway saves the switch as the form holds it, and turned off in the form opened again it puts it back", async ({
	page,
	context,
}) => {
	test.skip(
		!devAdminSessionRequested(),
		`set ${ADMIN_SESSION_ENV}=dev-bypass to open the Admin's edit form`,
	);
	// Three loads of the Admin's edit form, and three of its saves, each two seconds after a change.
	test.setTimeout(90_000);
	const notice = madeUpNotice("สวิตช์ในแบบฟอร์ม");
	const staff = await staffAnnouncement(`${SYNTHETIC_FIXTURE_MARK} ประกาศในแบบฟอร์ม ${thaiWord()}`);
	const imported = await importNotices(admin, [notice]);
	const entry = await entryAt(slugOf(notice));
	const toggle = page.getByRole("switch", { name: HIDDEN_LABEL, exact: true });

	/** Whether the open form comes to say that the entry changed after the form read it. */
	const refusal = () =>
		page
			.getByText(CHANGED_ELSEWHERE)
			.waitFor({ timeout: 10_000 })
			.then(
				() => "the notice",
				() => "no notice",
			);

	/** The switch's state in the edit form of the entry `id`, or that the form has none. */
	const switchIn = async (id: string | undefined): Promise<string | null | undefined> => {
		if (id === undefined) return undefined;
		await page.goto(`/_emdash/admin/content/announcements/${id}`);
		await page.locator("#emdash-boot-loader").waitFor({ state: "detached", timeout: 20_000 });
		await page.locator("#field-title").waitFor({ timeout: 20_000 });
		return toggle.getAttribute("aria-checked", { timeout: 5_000 }).catch(() => "no switch");
	};

	await openDevAdminSession(context);
	const seen: Record<string, unknown> = {};
	let turnedOn: string | undefined;
	let turnedOff: string | undefined;
	try {
		seen.staff = await switchIn(staff.id);
		seen.egp = await switchIn(entry?.id);
		// The form saves by itself two seconds after a change (@emdash-cms/admin 1.1.0
		// dist/index.js AUTOSAVE_DELAY), and the importer acts on that save.
		if (entry && seen.egp === "false") {
			await toggle.click({ timeout: 10_000 });
			turnedOn = await statusOnce(entry.id, "draft");
			// The form's save was answered with the entry as it stood before the importer acted on it,
			// and the open form holds that: it still shows a live version, and its next save is refused
			// (emdash 1.1.0 src/api/rev.ts validateRev), which the form says.
			seen.stillShownLive = await page.getByText(LIVE_VERSION).isVisible();
			await toggle.click({ timeout: 10_000 });
			seen.sameForm = await refusal();
			seen.afterNotice = (await entryAt(slugOf(notice)))?.status;
			seen.reopened = await switchIn(entry.id);
			await toggle.click({ timeout: 10_000 });
			turnedOff = await statusOnce(entry.id, "published");
			await toggle.click({ timeout: 10_000 });
			seen.sameFormAfterOff = await refusal();
			seen.afterSecondNotice = (await entryAt(slugOf(notice)))?.status;
			// The notice's own button saves what the form holds over the newer entry: the switch as
			// it stands in the form, on, which the importer then follows.
			await page.getByRole("button", { name: "Save anyway" }).click({ timeout: 10_000 });
			seen.savedAnyway = await statusOnce(entry.id, "draft");
		}
	} finally {
		seen.logout = await closeDevAdminSession(context);
	}

	expect({ imported, seen, turnedOn, turnedOff }).toEqual({
		imported: { notices: 1, created: 1, rewritten: 0 },
		seen: {
			staff: "false",
			egp: "false",
			stillShownLive: true,
			sameForm: "the notice",
			afterNotice: "draft",
			reopened: "true",
			sameFormAfterOff: "the notice",
			afterSecondNotice: "published",
			savedAnyway: "draft",
			logout: 200,
		},
		turnedOn: "draft",
		turnedOff: "published",
	});
});

test("an Announcement staff made at a notice's address with its Hidden tick on is taken off the site by the import that makes it the notice's e-GP Announcement, and is published with the notice's content when the tick is turned off", async ({
	page,
}) => {
	const notice = madeUpNotice("ที่อยู่มีรายการที่ซ่อนไว้");
	const slug = slugOf(notice);

	const staff = await staffAnnouncement(
		`${SYNTHETIC_FIXTURE_MARK} ประกาศของเจ้าหน้าที่ที่ซ่อนไว้ ${thaiWord()}`,
		slug,
	);
	// The entry is no e-GP Announcement yet: the tick leaves it published.
	const ticked = staff.id && (await saveHidden(staff.id, true, "published"));
	const imported = await importNotices(admin, [notice]);
	const taken = await entryAt(slug);
	const unticked = staff.id && (await saveHidden(staff.id, false, "published"));
	const shown = await shownAt(page, slug);

	expect({
		ticked,
		imported,
		taken: staff.id !== undefined && taken?.id === staff.id ? taken.status : taken,
		unticked,
		shown,
	}).toEqual({
		ticked: "published",
		imported: { notices: 1, created: 0, rewritten: 1 },
		taken: "draft",
		unticked: "published",
		shown: written(notice, "11 มี.ค. 2576"),
	});
});

/** The importer's page in the Admin, under the path the plugin gives it. */
const IMPORTER_PAGE = "/_emdash/admin/plugins/songhealth-egp-importer/egp";

/**
 * The importer's settings, its pause switch alone (emdash 1.1.0
 * src/astro/routes/api/admin/plugins/[id]/settings.ts; src/lib/egp-importer-page.ts
 * IMPORTER_SETTINGS). GET answers `values.paused`, true while nothing is kept for it, and PUT
 * `{ values: { paused } }` keeps true or false, or nothing again for null
 * (src/api/handlers/plugin-settings.ts).
 */
const PAUSE_SWITCH = "/_emdash/api/admin/plugins/songhealth-egp-importer/settings";

/** What the importer answers a fetch with while it is paused (#685 comment 8079100629). */
const PAUSED_FETCH = "ผู้ดูแลระบบหยุดการดึงจาก e-GP ไว้ จึงยังสั่งดึงไม่ได้";

/** Whether the pause switch is on, as the Administrator reads it, or the refusal. */
async function readPause(actor: CmsActor): Promise<unknown> {
	const read = await cmsRequest(actor, PAUSE_SWITCH);
	if (!read.ok) return nativeRefusalOf(read);
	return (nativeDataOf(read)?.values as { paused?: unknown } | undefined)?.paused;
}

/** Turn the pause switch on or off, or with null keep nothing for it, and say how it went. */
async function writePause(actor: CmsActor, paused: boolean | null): Promise<string> {
	const written = await cmsRequest(actor, PAUSE_SWITCH, {
		method: "PUT",
		body: { values: { paused } },
	});
	return written.ok ? "saved" : nativeRefusalOf(written);
}

/**
 * The pause switch as a case found it, held from before the case's first write of it until the
 * case has put it back. A case that was cut short, by its time limit or a step that threw, leaves
 * it here, and `afterEach` puts the switch back: left off, it would have the runtime ask e-GP
 * the next Sunday.
 */
let pauseFound: { was: unknown } | undefined;

/**
 * Put the pause switch back as it was found: off when it was off, and else with nothing kept for
 * it, which is a new installation's state and reads as on. The settings API does not tell a
 * switch saved on from one never saved. "untouched" when no case holds it changed.
 */
async function restorePause(): Promise<string> {
	if (pauseFound === undefined) return "untouched";
	const restored = await writePause(admin, pauseFound.was === false ? false : null);
	if (restored === "saved") pauseFound = undefined;
	return restored;
}

/** The Sunday 19:00 in Bangkok, 12:00 UTC, that comes first after `now`, as the page writes it. */
function nextWeeklyAfter(now: Date): string {
	const next = new Date(now);
	next.setUTCHours(12, 0, 0, 0);
	next.setUTCDate(next.getUTCDate() + ((7 - next.getUTCDay()) % 7));
	if (next <= now) next.setUTCDate(next.getUTCDate() + 7);
	return `${thaiDate(next.toISOString())} 19:00 น.`;
}

test("the page ประกาศจาก e-GP says on a fresh state that the importer is paused and refuses a fetch for that; with the pause switch off it says so no more, shows that no run was ever made, the next weekly run and the form, and refuses 32 days, an end before the start, a day to come and a day left empty for their days, starting none; and the switch is put back as it was found", async ({
	page,
	context,
}) => {
	test.skip(
		!devAdminSessionRequested(),
		`set ${ADMIN_SESSION_ENV}=dev-bypass to open the importer's page`,
	);
	// Three loads of the Admin and five answers of the page.
	test.setTimeout(120_000);
	const main = page.getByRole("main");
	const days = main.locator('input[type="date"]');
	const submit = main.getByRole("button", { name: "ดึงจาก e-GP", exact: true });

	/** Ask for a run over the days given, and read the page's answer. */
	const ask = async (from: string, to: string, refusal: string) => {
		await days.nth(0).fill(from);
		await days.nth(1).fill(to);
		await submit.click({ timeout: 10_000 });
		return main
			.getByText(refusal)
			.waitFor({ timeout: 10_000 })
			.then(
				() => "refused",
				() => "no such message",
			);
	};

	/** How many times the page shows the words given, alone in their element. */
	const shows = (words: string) => main.getByText(words, { exact: true }).count();
	/** Load the page, and wait for its form. */
	const open = async () => {
		await page.goto(IMPORTER_PAGE);
		await days
			.first()
			.waitFor({ timeout: 20_000 })
			.catch(() => undefined);
	};

	const seen: Record<string, unknown> = {};
	const found = await readPause(admin);
	const before = new Date();
	await openDevAdminSession(context);
	try {
		// The pause this case turns on drops a run for good (#685 comment 8079100629, answer 3,
		// item 4), so with a run kept on this runtime it changes nothing. "รอบล่าสุด" is the first
		// line of a run's account, which the page shows of any run, whatever the switch.
		// The form's two days show that the page was drawn, without which no line means anything.
		await open();
		expect(
			{ days: await days.count(), runs: await shows("รอบล่าสุด") },
			'the page is drawn and no run is kept on this runtime: its owner ends it and deletes it first (docs/operations/development-quadlet.md "Residue")',
		).toEqual({ days: 2, runs: 0 });
		pauseFound = { was: found };
		// A fresh state: nothing kept for the switch.
		seen.fresh = await writePause(admin, null);
		seen.freshSwitch = await readPause(admin);
		await open();
		seen.days = await days.count();
		seen.pausedNotice = await shows("หยุดดึงชั่วคราว");
		seen.pausedState = await shows("หยุดไว้");
		// The pause is what refuses, before the days are read: 32 days start no run either way.
		seen.pausedFetch =
			seen.days === 2 ? await ask("2020-01-01", "2020-02-01", PAUSED_FETCH) : "no form";

		seen.off = await writePause(admin, false);
		await open();
		seen.offNotice = await shows("หยุดดึงชั่วคราว");
		seen.offState = await shows("หยุดไว้");
		seen.neverRun = await shows("ยังไม่เคยดึง");
		const text = await main.innerText({ timeout: 10_000 }).catch(() => "");
		seen.nextWeekly = /รอบประจำสัปดาห์ถัดไป\s+([^\n]+)/.exec(text)?.[1];
		if (seen.days === 2) {
			seen.of32 = await ask("2020-01-01", "2020-02-01", "ช่วงที่เลือกมี 32 วัน");
			seen.offPausedFetch = await shows(PAUSED_FETCH);
			seen.backwards = await ask("2020-01-02", "2020-01-01", "วันที่สิ้นสุดอยู่ก่อนวันที่เริ่มต้น");
			seen.toCome = await ask("2099-01-01", "2099-01-02", "เลือกวันที่หลังวันนี้ไม่ได้");
			seen.empty = await ask("2020-01-01", "", "ให้ครบทั้งสองวัน");
			await open();
			seen.after = await shows("ยังไม่เคยดึง");
		}
	} finally {
		seen.restored = await restorePause();
		seen.logout = await closeDevAdminSession(context);
	}
	seen.switchAfter = await readPause(admin);

	// A run made on this runtime leaves its account in the plugin's store, under `state:run`, which
	// nothing in the plugin clears: whoever made one deletes it (#684). The next weekly run is the
	// Sunday at 19:00 that follows the test, whichever side of one it began on.
	const weekly = [nextWeeklyAfter(before), nextWeeklyAfter(new Date())];
	expect({
		...seen,
		nextWeekly: weekly.includes(String(seen.nextWeekly)) || seen.nextWeekly,
	}).toEqual({
		fresh: "saved",
		freshSwitch: true,
		days: 2,
		pausedNotice: 1,
		pausedState: 1,
		pausedFetch: "refused",
		off: "saved",
		offNotice: 0,
		offState: 0,
		neverRun: 1,
		nextWeekly: true,
		of32: "refused",
		offPausedFetch: 0,
		backwards: "refused",
		toCome: "refused",
		empty: "refused",
		after: 1,
		restored: "saved",
		logout: 200,
		switchAfter: found,
	});
});

test("the pause switch is the Administrator's alone: an Editor, an Author, a Contributor and a visitor are refused to read it and to turn it the other way, and it stays as it was", async () => {
	test.skip(
		roleFixture === undefined,
		`set ${ROLE_FIXTURE_CREDENTIAL_ENV} to the role fixture PAT`,
	);
	const found = await readPause(admin);
	// What each tries to save: the other side of the switch, so one that got through would show.
	const other = found === false;
	const answers: Record<string, unknown> = {};
	pauseFound = { was: found };
	try {
		for (const role of ["editor", "author", "contributor"] as const) {
			await withNativeRole(admin, roleFixture!, NATIVE_ROLES[role], async (actor) => {
				answers[`${role} read`] = await readPause(actor);
				answers[`${role} write`] = await writePause(actor, other);
			});
		}
		const origin = configuredDevelopmentOrigin();
		answers["visitor read"] = nativeRefusalOf(await anonymousRequest(origin, PAUSE_SWITCH));
		answers["visitor write"] = nativeRefusalOf(
			await anonymousRequest(origin, PAUSE_SWITCH, {
				method: "PUT",
				body: { values: { paused: other } },
			}),
		);
		answers.after = await readPause(admin);
	} finally {
		answers.restored = await restorePause();
	}

	expect(answers).toEqual({
		"editor read": "403 FORBIDDEN",
		"editor write": "403 FORBIDDEN",
		"author read": "403 FORBIDDEN",
		"author write": "403 FORBIDDEN",
		"contributor read": "403 FORBIDDEN",
		"contributor write": "403 FORBIDDEN",
		"visitor read": "401 NOT_AUTHENTICATED",
		// A write with neither a credential nor the `X-EmDash-Request` header is refused for that,
		// before the permission is read (docs/agents/emdash-1.1.0.md).
		"visitor write": "403 CSRF_REJECTED",
		after: found,
		restored: "saved",
	});
});

test("the page ประกาศจาก e-GP answers an Editor, and refuses an Author, a Contributor and a visitor, to read and to ask for a run", async () => {
	test.skip(
		roleFixture === undefined,
		`set ${ROLE_FIXTURE_CREDENTIAL_ENV} to the role fixture PAT`,
	);
	const requests = {
		read: { type: "page_load", page: "/egp" },
		// A range that is refused whoever asks, so no answer can start a run.
		fetch: {
			type: "form_submit",
			action_id: "fetch",
			values: { from: "2020-01-02", to: "2020-01-01" },
		},
	};

	const answers: Record<string, unknown> = {};
	for (const [what, body] of Object.entries(requests)) {
		for (const role of ["editor", "author", "contributor"] as const) {
			await withNativeRole(admin, roleFixture!, NATIVE_ROLES[role], async (actor) => {
				const answer = await cmsRequest(actor, `${IMPORTER}/admin`, { method: "POST", body });
				answers[`${role} ${what}`] = answer.ok ? "the page" : nativeRefusalOf(answer);
			});
		}
		answers[`visitor ${what}`] = nativeRefusalOf(
			await anonymousRequest(configuredDevelopmentOrigin(), `${IMPORTER}/admin`, {
				method: "POST",
				body,
			}),
		);
	}

	expect(answers).toEqual({
		"editor read": "the page",
		"author read": "403 FORBIDDEN",
		"contributor read": "403 FORBIDDEN",
		"visitor read": "401 UNAUTHORIZED",
		"editor fetch": "the page",
		"author fetch": "403 FORBIDDEN",
		"contributor fetch": "403 FORBIDDEN",
		"visitor fetch": "401 UNAUTHORIZED",
	});
});
