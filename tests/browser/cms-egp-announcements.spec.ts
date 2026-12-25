// e-GP Announcements (Feature 020 #681; spec #680 "The importer is a Songhealth plugin", "From
// notices to Announcements", "Publishing"; GLOSSARY.md).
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
//   send a new entry to another address (src/plugins/egp-importer.ts);
// - a notice without the day it went up takes the feed's date, and a name's trailing
//   "โดยวิธีเฉพาะเจาะจง" leaves the title and stays in the text;
// - the import path is the Administrator's alone: it asks for the native `plugins:manage`
//   permission (@emdash-cms/auth 1.1.0 src/rbac.ts), so an Editor, an Author and a visitor are
//   refused, and a notice it forgets is not held any more.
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
	updateEntry,
	withNativeRole,
	type CmsActor,
} from "./cms.helpers";
import { detailOf, expect, listedTitles, searchPath, test, thaiWord } from "./public.helpers";

/** The importer's routes (emdash 1.1.0 src/astro/routes/api/plugins/[pluginId]/[...path].ts). */
const IMPORTER = "/_emdash/api/plugins/songhealth-egp-importer";

/** The words of the paragraph that links to a notice's original. */
const ORIGINAL = "ดูประกาศต้นฉบับที่ระบบ e-GP";

/** An e-GP Notice as the import path takes it (src/lib/egp-announcements.ts EgpNotice). */
interface Notice {
	type: string;
	projectId: string;
	seqNo: number;
	title: string;
	link: string;
	feedDate: string;
	lines: string[];
	webDate: string | null;
}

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

/** The address an e-GP Announcement of a winner notice lives at. */
const slugOf = (notice: Notice) => `egp-${notice.projectId}-result`;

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
	`ประกาศผู้ชนะการเสนอราคา ${notice.title.replace(" โดยวิธีเฉพาะเจาะจง", "")}`;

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
		body: { notices: notices.map(({ type, projectId, seqNo }) => ({ type, projectId, seqNo })) },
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
	paragraphs: string[];
	original?: string | null;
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
		paragraphs: (await main.locator(".rich-text p").allTextContents()).map((text) => text.trim()),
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
	paragraphs: [...notice.lines, ORIGINAL],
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

test("the import path refuses a notice that is not whole, naming what is wrong, and makes nothing of the notices given with it", async () => {
	const whole = madeUpNotice("มาพร้อมฉบับที่ไม่ครบ");
	const broken = { ...madeUpNotice("ไม่ครบ"), lines: [] };

	const answer = await cmsRequest(admin, `${IMPORTER}/import`, {
		method: "POST",
		body: { notices: [whole, broken] },
	});
	const refusal = `${nativeRefusalOf(answer)}: ${
		(answer.body as { error?: { message?: string } } | null)?.error?.message ?? ""
	}`;
	const made = [await entryAt(slugOf(whole)), await entryAt(slugOf(broken))];
	// Nothing was kept: the importer holds neither notice to forget.
	const held = await forgetNotices(admin, [whole, broken]);
	const alone = await importNotices(admin, [whole]);

	expect({ refusal, made, held, alone }).toEqual({
		refusal: "400 BAD_REQUEST: notice 2: lines is the notice's text, one line or more, none empty",
		made: [undefined, undefined],
		held: { forgotten: 0 },
		alone: { notices: 1, created: 1, rewritten: 0 },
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
