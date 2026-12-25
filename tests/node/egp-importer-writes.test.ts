// The e-GP importer's writes (Feature 020 #721; spec #680 "From notices to Announcements",
// "Publishing", "Hidden"; `02` §6), read through src/lib/egp-importer-writes.ts with a stand-in
// for what it calls of EmDash (egp-importer.helpers.ts), which can make a step fail part-way as
// the shared development runtime cannot.
//
// - An import keeps the notices it is given, then writes and publishes the e-GP Announcement of
//   each address they belong to: the entry it wrote there before, wherever staff moved it, else
//   the entry at the address, one in the trash restored first, else a new one.
// - A Hidden entry is rewritten and stays off the site, and one deleted for good is made again
//   Hidden.
// - After a save or a publication, an e-GP Announcement whose tick is on is taken off the site,
//   and one that was Hidden is put back once its tick is off. Any other entry is left alone.
// - A step that fails part-way leaves a state the next save, publication or import puts right:
//   the same list given again finishes an import, and the record says Hidden from before an
//   entry is taken off until after it is published again.
// - A tick turned on while the importer puts the entry back is held by the record, whether the
//   step after that save reads the record before the importer clears its mark or after, so the
//   tick turned off again puts the entry back at once. A save that lands before the importer's
//   publication or unpublish stops it: EmDash refuses either for an entry that changed.
// - What no later save asks again is the record's mark alone: where a call failed and left a
//   ticked entry off the site under a record that does not say Hidden, a save that keeps the
//   tick on marks it, and a tick turned off before that waits for the next import of the entry's
//   notice (#721 comment 8069133214).
//
// Every notice here is made up (egp-notices.helpers.ts).

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isDeepStrictEqual } from "node:util";

import type { EgpNotice } from "../../src/lib/egp-announcements.ts";
import { followHiddenTick, importNotices } from "../../src/lib/egp-importer-writes.ts";
import { standIn, type StandIn } from "./egp-importer.helpers.ts";
import { noticeOf, planItem, winnerNotice } from "./egp-notices.helpers.ts";

/** The addresses of the made-up project's two stages and of the made-up plan. */
const RESULT = "egp-99010000001-result";
const INVITATION = "egp-99010000001-invitation";
const PLAN = "egp-plan-m99080000001";

const WINNER_TITLE = "ประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง";

/** The winner notice with another name and text, as e-GP serves a notice it changed. */
const CHANGED = winnerNotice({
	title: "ซื้อเครื่องพิมพ์ตัวอย่างรุ่นใหม่ โดยวิธีเฉพาะเจาะจง",
	lines: ["ข้อความของประกาศที่แก้ไขแล้ว"],
});
const CHANGED_TITLE = "ประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่างรุ่นใหม่";

const STAFF_TITLE = "ชื่อที่เจ้าหน้าที่แก้เอง";
const LINK_TEXT = "ดูประกาศต้นฉบับที่ระบบ e-GP";

/** The text of each paragraph of an entry's details. */
const paragraphs = (details: unknown): string[] =>
	(details as Array<{ children: Array<{ text: string }> }>).map((block) =>
		block.children.map((span) => span.text).join(""),
	);

/** A site whose importer was given `notices` once, the winner notice unless a case says. */
async function imported(notices: EgpNotice[] = [winnerNotice()]): Promise<StandIn> {
	const world = standIn();
	await importNotices(world.access, notices);
	return world;
}

/** The importer's step after a save or a publication of the entry, as EmDash starts it. */
const step = (world: StandIn, key: string): Promise<void> =>
	followHiddenTick(world.access, world.event(key));

/** A save in the entry's edit form, then the importer's step after it. */
async function save(world: StandIn, key: string, data: Record<string, unknown>): Promise<void> {
	world.staff.save(key, data);
	await step(world, key);
}

/** A publication by a person, then the importer's step after it. */
async function publish(world: StandIn, key: string): Promise<void> {
	world.staff.publish(key);
	await step(world, key);
}

/** A site whose importer wrote the winner notice's entry, which staff then made Hidden. */
async function hidden(): Promise<StandIn> {
	const world = await imported();
	await save(world, RESULT, { hidden: true });
	return world;
}

/**
 * A site whose importer wrote the winner notice's entry, whose tick staff then turned on: the
 * entry is still on the site, the step after their save still to run.
 */
async function tickedOnSite(): Promise<StandIn> {
	const world = await imported();
	world.staff.save(RESULT, { hidden: true });
	return world;
}

/** The calls the importer made since `from`, a count of `world.calls` a case took. */
const callsSince = (world: StandIn, from: number) => world.calls.slice(from);

/**
 * What a case reads of an address's e-GP Announcement: the title the site shows at the entry's
 * address, or undefined while it is off the site, the entry's status and tick, and whether the
 * importer's record says Hidden.
 */
function stateOf(world: StandIn, address = RESULT) {
	const record = world.record(address);
	const entry = world.entry(record?.entryId ?? address);
	return {
		shows: world.site(entry.slug)?.title,
		status: entry.status,
		ticked: entry.draft.hidden === true || entry.draft.hidden === 1,
		recordSaysHidden: record?.hidden === true,
	};
}

const onSite = (title: string) => ({
	shows: title,
	status: "published",
	ticked: false,
	recordSaysHidden: false,
});

/** Off the site by its tick, which the record holds too. */
const OFF_HIDDEN = { shows: undefined, status: "draft", ticked: true, recordSaysHidden: true };

/**
 * Everything the stand-in holds, but each entry's count of writes: a step that is tried again
 * writes more often.
 */
function everything(world: StandIn) {
	return {
		entries: world.everyEntry().map((entry) => ({ ...entry, version: 0 })),
		records: [...world.records],
		notices: [...world.notices],
	};
}

/**
 * For each call `act` makes from `from`'s state, that state again with the call failing, then
 * `next`. Says the calls after which the stand-in does not hold what it holds after `act` and
 * `next` without a failure, each by its place and its operation: none, when `next` puts every
 * failure right.
 */
async function notPutRight(
	from: () => Promise<StandIn>,
	act: (world: StandIn) => Promise<unknown>,
	next: (world: StandIn) => Promise<unknown>,
): Promise<string[]> {
	const unfailed = await from();
	const start = unfailed.calls.length;
	await act(unfailed);
	const made = callsSince(unfailed, start);
	assert.ok(made.length > 0, "the step makes a call");
	await next(unfailed);

	const left: string[] = [];
	for (const [index, operation] of made.entries()) {
		const world = await from();
		world.fail("any", index + 1);
		await assert.rejects(act(world), { message: `${operation} failed` });
		await next(world);
		if (!isDeepStrictEqual(everything(world), everything(unfailed))) {
			left.push(`${index + 1}: ${operation}`);
		}
	}
	return left;
}

describe("an import", () => {
	it("makes a published entry at the notice's address, with its title, its lines and the link, its day, no open or close date and the procurement type alone", async () => {
		const world = standIn();

		const counts = await importNotices(world.access, [winnerNotice()]);

		assert.deepEqual(counts, { notices: 1, created: 1, rewritten: 0 });
		const shown = world.site(RESULT);
		assert.equal(shown?.title, WINNER_TITLE);
		assert.deepEqual(paragraphs(shown?.details), [
			...(winnerNotice().lines as string[]),
			LINK_TEXT,
		]);
		assert.equal(shown?.announcement_at, "2031-03-10T17:00:00.000Z");
		assert.equal(shown?.opens_at, null);
		assert.equal(shown?.closes_at, null);
		assert.deepEqual(world.entry(RESULT).types, ["procurement"]);
		assert.deepEqual(world.record(RESULT), { entryId: world.entry(RESULT).id });
		assert.equal(world.everyEntry().length, 1);
		assert.ok(!world.calls.includes("taxonomies.removeEntryTerms"));
	});

	it("given the same notice again rewrites the one entry and keeps its record as it is", async () => {
		const world = await imported();
		const { id } = world.entry(RESULT);
		const start = world.calls.length;

		const counts = await importNotices(world.access, [winnerNotice()]);

		assert.deepEqual(counts, { notices: 1, created: 0, rewritten: 1 });
		assert.equal(world.everyEntry().length, 1);
		assert.equal(world.entry(RESULT).id, id);
		assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
		assert.ok(!callsSince(world, start).includes("entries.put"));
	});

	it("shows a notice's changed text at the same address, and takes back a title, details, a date and types staff changed, an open and a close date they added gone", async () => {
		const world = await imported();
		world.staff.save(RESULT, {
			title: STAFF_TITLE,
			details: [{ children: [{ text: "ข้อความของเจ้าหน้าที่" }] }],
			announcement_at: "2031-01-01T17:00:00.000Z",
			opens_at: "2031-04-01T17:00:00.000Z",
			closes_at: "2031-04-30T17:00:00.000Z",
		});
		world.staff.publish(RESULT);
		world.staff.setTypes(RESULT, "general", "procurement");

		await importNotices(world.access, [CHANGED]);

		const shown = world.site(RESULT);
		assert.equal(shown?.title, CHANGED_TITLE);
		assert.deepEqual(paragraphs(shown?.details), [...(CHANGED.lines as string[]), LINK_TEXT]);
		assert.equal(shown?.announcement_at, "2031-03-10T17:00:00.000Z");
		assert.equal(shown?.opens_at, null);
		assert.equal(shown?.closes_at, null);
		assert.deepEqual(world.entry(RESULT).types, ["procurement"]);
	});

	it("gives the procurement type alone to an entry staff gave another type alone", async () => {
		const world = await imported();
		world.staff.setTypes(RESULT, "general");

		await importNotices(world.access, [winnerNotice()]);

		assert.deepEqual(world.entry(RESULT).types, ["procurement"]);
	});

	it("restores its entry from the trash at its address, as the same entry, and publishes it", async () => {
		const world = await imported();
		const { id } = world.entry(RESULT);
		world.staff.trash(RESULT);
		assert.equal(world.site(RESULT), undefined);

		const counts = await importNotices(world.access, [CHANGED]);

		assert.deepEqual(counts, { notices: 1, created: 0, rewritten: 1 });
		assert.equal(world.entry(RESULT).id, id);
		assert.equal(world.entry(RESULT).trashed, false);
		assert.deepEqual(stateOf(world), onSite(CHANGED_TITLE));
		assert.equal(world.everyEntry().length, 1);
	});

	it("rewrites the entry it wrote where staff moved it, from the trash too, and makes none at the first address", async () => {
		const world = await imported();
		const { id } = world.entry(RESULT);
		world.staff.move(RESULT, "moved-by-staff");

		await importNotices(world.access, [CHANGED]);

		assert.equal(world.site("moved-by-staff")?.title, CHANGED_TITLE);
		assert.equal(world.site(RESULT), undefined);

		world.staff.trash("moved-by-staff");
		await importNotices(world.access, [winnerNotice()]);

		assert.equal(world.site("moved-by-staff")?.title, WINNER_TITLE);
		assert.equal(world.site(RESULT), undefined);
		assert.deepEqual(
			world.everyEntry().map((entry) => entry.id),
			[id],
		);
		assert.deepEqual(world.record(RESULT), { entryId: id });
	});

	it("rewrites the entry it wrote, moved by staff, before one someone else then made at the first address, which it leaves as it is", async () => {
		const world = await imported();
		const { id } = world.entry(RESULT);
		world.staff.move(RESULT, "moved-by-staff");
		world.staff.make(RESULT, { title: STAFF_TITLE });

		const counts = await importNotices(world.access, [CHANGED]);

		assert.deepEqual(counts, { notices: 1, created: 0, rewritten: 1 });
		assert.equal(world.site("moved-by-staff")?.title, CHANGED_TITLE);
		assert.equal(world.entry(RESULT).draft.title, STAFF_TITLE);
		assert.equal(world.entry(RESULT).status, "draft");
		assert.deepEqual(world.record(RESULT), { entryId: id });
	});

	it("takes an entry someone else made at the notice's address for the notice's, a draft and one in the trash", async () => {
		for (const trashed of [false, true]) {
			const world = standIn();
			const id = world.staff.make(RESULT, { title: STAFF_TITLE });
			if (trashed) world.staff.trash(RESULT);

			const counts = await importNotices(world.access, [winnerNotice()]);

			assert.deepEqual(counts, { notices: 1, created: 0, rewritten: 1 });
			assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
			assert.deepEqual(world.record(RESULT), { entryId: id });
			assert.equal(world.everyEntry().length, 1);
		}
	});

	it("publishes again an entry staff unpublished, as the same entry", async () => {
		const world = await imported();
		const { id } = world.entry(RESULT);
		world.staff.unpublish(RESULT);

		await importNotices(world.access, [winnerNotice()]);

		assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
		assert.equal(world.entry(RESULT).id, id);
	});

	it("makes a new entry at the address where its entry was deleted for good, and records that one", async () => {
		const world = await imported();
		const { id } = world.entry(RESULT);
		world.staff.deleteForGood(RESULT);

		const counts = await importNotices(world.access, [winnerNotice()]);

		assert.deepEqual(counts, { notices: 1, created: 1, rewritten: 0 });
		assert.notEqual(world.entry(RESULT).id, id);
		assert.deepEqual(world.record(RESULT), { entryId: world.entry(RESULT).id });
		assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
	});

	it("refuses when the entry it makes comes out at another address, naming the address, and moves that entry to the trash; the next import takes the entry that held the address", async () => {
		const world = standIn();
		let staffEntry = "";
		world.before("content.create", 1, () => {
			staffEntry = world.staff.make(RESULT, { title: STAFF_TITLE });
		});

		await assert.rejects(importNotices(world.access, [winnerNotice()]), {
			message: `the address ${RESULT} is taken`,
		});

		assert.equal(world.entry(`${RESULT}-1`).trashed, true);
		assert.equal(world.site(RESULT), undefined);
		assert.equal(world.record(RESULT), undefined);

		await importNotices(world.access, [winnerNotice()]);

		assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
		assert.deepEqual(world.record(RESULT), { entryId: staffEntry });
	});

	it("writes two Announcements of an invitation and a winner notice of one project, and one Announcement once of two notices of a stage, showing the later", async () => {
		const world = standIn();
		const invitation = noticeOf("D0", 1);

		const counts = await importNotices(world.access, [invitation, winnerNotice({ seqNo: 2 })]);

		assert.deepEqual(counts, { notices: 2, created: 2, rewritten: 0 });
		assert.deepEqual(paragraphs(world.site(INVITATION)?.details), [
			...(invitation.lines as string[]),
			LINK_TEXT,
		]);
		assert.equal(world.site(RESULT)?.title, WINNER_TITLE);

		const start = world.calls.length;
		const cancellation = noticeOf("W1", 4);
		const again = await importNotices(world.access, [cancellation, noticeOf("W0", 3)]);

		assert.deepEqual(again, { notices: 2, created: 0, rewritten: 1 });
		assert.deepEqual(paragraphs(world.site(RESULT)?.details), [
			...(cancellation.lines as string[]),
			LINK_TEXT,
		]);
		assert.equal(callsSince(world, start).filter((call) => call === "content.publish").length, 1);
		assert.equal(world.everyEntry().length, 2);
	});

	it("writes a plan's Announcement from every listing it holds, 100 and 101 of them, those of an earlier import among them", async () => {
		const listings = (count: number) =>
			Array.from({ length: count }, (_, index) =>
				planItem(
					`P9908${String(index + 1).padStart(7, "0")}`,
					`จัดซื้อรายการตัวอย่างที่ ${index + 1}`,
				),
			);
		const world = standIn();

		const counts = await importNotices(world.access, listings(100));

		assert.deepEqual(counts, { notices: 1, created: 1, rewritten: 0 });
		assert.equal(
			world.site(PLAN)?.title,
			"แผนการจัดซื้อจัดจ้าง จัดซื้อรายการตัวอย่างที่ 1 และอีก 99 รายการ",
		);

		await importNotices(world.access, listings(101).slice(100));

		assert.equal(
			world.site(PLAN)?.title,
			"แผนการจัดซื้อจัดจ้าง จัดซื้อรายการตัวอย่างที่ 1 และอีก 100 รายการ",
		);
		assert.equal(world.everyEntry().length, 1);
	});

	it("keeps a notice's text when the notice is given again without text", async () => {
		const world = await imported();

		await importNotices(world.access, [winnerNotice({ lines: [] })]);

		assert.deepEqual(paragraphs(world.site(RESULT)?.details), [
			...(winnerNotice().lines as string[]),
			LINK_TEXT,
		]);
	});

	it("stops where the site has no procurement type, naming it, and publishes nothing", async () => {
		const world = standIn({ types: ["general"] });

		await assert.rejects(importNotices(world.access, [winnerNotice()]), {
			message: "the Announcement type procurement is missing",
		});

		assert.equal(world.site(RESULT), undefined);
	});

	it("stops where its entry is gone between its write and its read of it, naming the address", async () => {
		const world = standIn();
		world.before("content.getVersioned", 2, () => world.staff.deleteForGood(RESULT));

		await assert.rejects(importNotices(world.access, [winnerNotice()]), {
			message: `the entry at ${RESULT} is gone`,
		});
	});
});

describe("an import of a Hidden entry's notice", () => {
	it("rewrites the entry and leaves it off the site, its tick and the record's mark as they were, with no unpublish of an entry that is off the site", async () => {
		const world = await hidden();
		const start = world.calls.length;

		const counts = await importNotices(world.access, [CHANGED]);

		assert.deepEqual(counts, { notices: 1, created: 0, rewritten: 1 });
		assert.deepEqual(stateOf(world), OFF_HIDDEN);
		assert.equal(world.entry(RESULT).draft.title, CHANGED_TITLE);
		assert.ok(!callsSince(world, start).includes("content.unpublish"));
	});

	it("takes off the site an entry whose tick is on and that is on the site, and marks its record Hidden", async () => {
		const world = await tickedOnSite();

		await importNotices(world.access, [winnerNotice()]);

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
	});

	it("takes off the site an entry whose tick staff turn on while the import rewrites it", async () => {
		const world = await imported();
		world.before("content.update", 1, () => world.staff.save(RESULT, { hidden: true }));

		await importNotices(world.access, [CHANGED]);

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
	});

	it("marks Hidden the record of an entry whose tick is on and that is off the site already", async () => {
		const world = await imported();
		world.staff.unpublish(RESULT);
		world.staff.save(RESULT, { hidden: true });

		await importNotices(world.access, [winnerNotice()]);

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
	});

	it("takes a tick the content API answers as 1 for a tick that is on", async () => {
		const world = await imported();
		world.staff.save(RESULT, { hidden: 1 });

		await importNotices(world.access, [winnerNotice()]);

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
	});

	it("takes an entry someone else made at the address with its tick on for the notice's and leaves it off the site", async () => {
		const world = standIn();
		world.staff.make(RESULT, { hidden: true });
		world.staff.publish(RESULT);

		await importNotices(world.access, [winnerNotice()]);

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
		assert.equal(world.entry(RESULT).draft.title, WINNER_TITLE);
	});

	it("restores a Hidden entry from the trash and leaves it off the site", async () => {
		const world = await hidden();
		world.staff.trash(RESULT);

		await importNotices(world.access, [winnerNotice()]);

		assert.equal(world.entry(RESULT).trashed, false);
		assert.deepEqual(stateOf(world), OFF_HIDDEN);
	});

	it("makes a Hidden entry that was deleted for good again with its tick on, off the site, and the tick turned off publishes it", async () => {
		const world = await hidden();
		world.staff.deleteForGood(RESULT);

		const counts = await importNotices(world.access, [winnerNotice()]);

		assert.deepEqual(counts, { notices: 1, created: 1, rewritten: 0 });
		assert.deepEqual(stateOf(world), OFF_HIDDEN);
		assert.deepEqual(world.record(RESULT), { entryId: world.entry(RESULT).id, hidden: true });

		await save(world, RESULT, { hidden: false });

		assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
	});

	it("makes an entry that was deleted for good and never Hidden again without the tick", async () => {
		const world = await imported();
		world.staff.deleteForGood(RESULT);

		await importNotices(world.access, [winnerNotice()]);

		assert.equal(world.entry(RESULT).draft.hidden, undefined);
	});

	it("publishes an entry that was Hidden, whose tick is off and that is off the site, and its record says Hidden no more", async () => {
		const world = await hidden();
		world.staff.save(RESULT, { hidden: false });

		await importNotices(world.access, [CHANGED]);

		assert.deepEqual(stateOf(world), onSite(CHANGED_TITLE));
		assert.deepEqual(world.record(RESULT), { entryId: world.entry(RESULT).id });
	});
});

describe("the step after a save or a publication", () => {
	it("takes an e-GP Announcement whose tick was turned on off the site and marks its record Hidden, the entry's draft as staff saved it", async () => {
		const world = await imported();

		await save(world, RESULT, { hidden: true, title: STAFF_TITLE });

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
		assert.equal(world.entry(RESULT).draft.title, STAFF_TITLE);
	});

	it("takes a tick saved as 1 for a tick that is on", async () => {
		const world = await imported();

		await save(world, RESULT, { hidden: 1 });

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
	});

	it("puts a Hidden entry back with its latest notice's content once its tick is off, and its record says Hidden no more", async () => {
		const world = await hidden();
		world.staff.save(RESULT, { title: STAFF_TITLE });

		await save(world, RESULT, { hidden: false });

		assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
		assert.deepEqual(world.record(RESULT), { entryId: world.entry(RESULT).id });
	});

	it("puts back an entry staff had unpublished before they turned its tick on", async () => {
		const world = await imported();
		world.staff.unpublish(RESULT);
		await save(world, RESULT, { hidden: true });
		assert.deepEqual(stateOf(world), OFF_HIDDEN);

		await save(world, RESULT, { hidden: false });

		assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
	});

	it("puts a Hidden entry back as it stands where the importer holds no notice for its address any more", async () => {
		const world = await hidden();
		world.staff.save(RESULT, { title: STAFF_TITLE });
		world.notices.clear();

		await save(world, RESULT, { hidden: false });

		assert.deepEqual(stateOf(world), onSite(STAFF_TITLE));
		assert.deepEqual(world.record(RESULT), { entryId: world.entry(RESULT).id });
	});

	it("takes off and puts back the entry staff moved to another address, at that address, with its latest notice's content and under the record of its first address alone", async () => {
		const world = await imported();
		const { id } = world.entry(RESULT);
		world.staff.move(RESULT, "moved-by-staff");

		await save(world, id, { hidden: true, title: STAFF_TITLE });

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
		assert.deepEqual([...world.records.keys()], [RESULT]);

		await save(world, id, { hidden: false });

		assert.equal(world.site("moved-by-staff")?.title, WINNER_TITLE);
		assert.deepEqual([...world.records], [[RESULT, { entryId: id }]]);
		assert.equal(world.everyEntry().length, 1);
	});

	it("puts back the entry staff moved as it stands where no notice is held any more, under the record of its first address alone", async () => {
		const world = await hidden();
		const { id } = world.entry(RESULT);
		world.staff.move(RESULT, "moved-by-staff");
		world.notices.clear();

		await save(world, id, { hidden: false });

		assert.equal(world.site("moved-by-staff")?.title, WINNER_TITLE);
		assert.deepEqual([...world.records], [[RESULT, { entryId: id }]]);
	});

	it("takes a Hidden entry someone publishes off the site again", async () => {
		const world = await hidden();

		await publish(world, RESULT);

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
	});

	it("leaves a Hidden entry that is off the site as it is at a save that keeps the tick on", async () => {
		const world = await hidden();
		const start = world.calls.length;

		await save(world, RESULT, { title: STAFF_TITLE });

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
		assert.deepEqual(callsSince(world, start), ["entries.query", "content.getVersioned"]);
	});

	it("leaves an e-GP Announcement staff unpublished without the tick a draft at a save", async () => {
		const world = await imported();
		world.staff.unpublish(RESULT);

		await save(world, RESULT, { title: STAFF_TITLE });

		assert.deepEqual(stateOf(world), {
			shows: undefined,
			status: "draft",
			ticked: false,
			recordSaysHidden: false,
		});
	});

	it("asks for nothing after the importer's own publication of an entry, a first one and a put-back's: two reads and no write", async () => {
		const world = await imported();
		let start = world.calls.length;

		await step(world, RESULT);

		assert.deepEqual(callsSince(world, start), ["entries.query", "content.getVersioned"]);

		await save(world, RESULT, { hidden: true });
		await save(world, RESULT, { hidden: false });
		start = world.calls.length;

		await step(world, RESULT);

		assert.deepEqual(callsSince(world, start), ["entries.query", "content.getVersioned"]);
		assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
	});

	it("leaves alone an Announcement the importer has no record of, with its tick on, published or not", async () => {
		const world = await imported();
		world.staff.make("posted-by-staff", { hidden: true });
		const start = world.calls.length;

		await step(world, "posted-by-staff");
		await publish(world, "posted-by-staff");

		assert.equal(world.site("posted-by-staff")?.title, "posted-by-staff");
		assert.deepEqual(callsSince(world, start), ["entries.query", "entries.query"]);
	});

	it("reads nothing after a save in another collection, or of content without an id", async () => {
		const world = await imported();
		const start = world.calls.length;
		const { id } = world.entry(RESULT);

		await followHiddenTick(world.access, { collection: "news", content: { id } });
		await followHiddenTick(world.access, { collection: "announcements", content: {} });

		assert.deepEqual(callsSince(world, start), []);
	});

	it("writes nothing where the entry is in the trash or gone by the time the step reads it", async () => {
		for (const gone of ["trash", "deleteForGood"] as const) {
			const world = await imported();
			const event = world.event(RESULT);
			world.staff.save(RESULT, { hidden: true });
			world.staff[gone](RESULT);
			const start = world.calls.length;

			await followHiddenTick(world.access, event);

			assert.deepEqual(callsSince(world, start), ["entries.query", "content.getVersioned"]);
		}
	});
});

describe("an import that fails part-way", () => {
	const LIST = [
		noticeOf("D0", 1),
		winnerNotice({ seqNo: 2 }),
		planItem("P99080000012", "จัดซื้อโต๊ะตัวอย่าง"),
		planItem("P99080000011", "จัดซื้อเครื่องพิมพ์ตัวอย่าง"),
	];

	it("between keeping its notices and writing their addresses leaves the notices kept and no entry, and the same list given again writes every address", async () => {
		const world = standIn();
		world.fail("notices.query");

		await assert.rejects(importNotices(world.access, LIST), { message: "notices.query failed" });

		assert.equal(world.notices.size, 4);
		assert.equal(world.everyEntry().length, 0);

		const counts = await importNotices(world.access, LIST);

		assert.deepEqual(counts, { notices: 3, created: 3, rewritten: 0 });
		assert.deepEqual(
			[INVITATION, RESULT, PLAN].map((address) => stateOf(world, address).status),
			["published", "published", "published"],
		);
	});

	it("at its second address leaves the first written, and the same list given again rewrites that one and makes the others", async () => {
		const world = standIn();
		world.fail("entries.get", 2);

		await assert.rejects(importNotices(world.access, LIST), { message: "entries.get failed" });

		assert.deepEqual(
			world.everyEntry().map((entry) => [entry.slug, entry.status]),
			[[INVITATION, "published"]],
		);

		const counts = await importNotices(world.access, LIST);

		assert.deepEqual(counts, { notices: 3, created: 2, rewritten: 1 });
	});

	it("at the write that follows the making of its entry leaves a draft at the address that holds the notice's lines and day under the address as its title, and no record yet", async () => {
		const world = standIn();
		world.fail("content.update");

		await assert.rejects(importNotices(world.access, [winnerNotice()]), {
			message: "content.update failed",
		});

		const { draft, status } = world.entry(RESULT);
		assert.equal(status, "draft");
		assert.equal(draft.title, RESULT);
		assert.deepEqual(paragraphs(draft.details), [...(winnerNotice().lines as string[]), LINK_TEXT]);
		assert.equal(draft.announcement_at, "2031-03-10T17:00:00.000Z");
		assert.equal(world.record(RESULT), undefined);
	});

	it("at its first publication of an entry leaves the entry a draft under its record", async () => {
		const world = standIn();
		world.fail("content.publish");

		await assert.rejects(importNotices(world.access, [winnerNotice()]), {
			message: "content.publish failed",
		});

		assert.equal(world.entry(RESULT).status, "draft");
		assert.deepEqual(world.record(RESULT), { entryId: world.entry(RESULT).id });
	});

	const STARTS: Array<{ name: string; from: () => Promise<StandIn>; notices: EgpNotice[] }> = [
		{
			name: "a first import of an invitation, a result and a plan of two listings",
			from: () => Promise.resolve(standIn()),
			notices: LIST,
		},
		{
			name: "a rewrite of an entry staff changed, gave another type and unpublished",
			from: async () => {
				const world = await imported();
				world.staff.save(RESULT, { title: STAFF_TITLE, opens_at: "2031-04-01T17:00:00.000Z" });
				world.staff.setTypes(RESULT, "general");
				world.staff.unpublish(RESULT);
				return world;
			},
			notices: [CHANGED],
		},
		{
			name: "an entry in the trash",
			from: async () => {
				const world = await imported();
				world.staff.trash(RESULT);
				return world;
			},
			notices: [CHANGED],
		},
		{
			name: "an entry deleted for good",
			from: async () => {
				const world = await imported();
				world.staff.deleteForGood(RESULT);
				return world;
			},
			notices: [winnerNotice()],
		},
		{
			name: "an entry on the site whose tick is on",
			from: tickedOnSite,
			notices: [CHANGED],
		},
		{
			name: "a Hidden entry in the trash",
			from: async () => {
				const world = await hidden();
				world.staff.trash(RESULT);
				return world;
			},
			notices: [CHANGED],
		},
		{
			name: "a Hidden entry deleted for good",
			from: async () => {
				const world = await hidden();
				world.staff.deleteForGood(RESULT);
				return world;
			},
			notices: [winnerNotice()],
		},
		{
			name: "an entry that was Hidden, off the site with its tick off",
			from: async () => {
				const world = await hidden();
				world.staff.save(RESULT, { hidden: false });
				return world;
			},
			notices: [CHANGED],
		},
	];

	for (const { name, from, notices } of STARTS) {
		it(`at any of its calls is finished by the same list given again: ${name}`, async () => {
			const left = await notPutRight(
				from,
				(world) => importNotices(world.access, notices),
				(world) => importNotices(world.access, notices),
			);

			assert.deepEqual(left, []);
		});
	}

	it("at any of its calls while it takes a ticked entry off the site, then the tick turned off: the entry is on the site, as after a take-off that did not fail", async () => {
		const left = await notPutRight(
			tickedOnSite,
			(world) => importNotices(world.access, [winnerNotice()]),
			(world) => save(world, RESULT, { hidden: false }),
		);

		assert.deepEqual(left, []);
	});
});

describe("a take-off whose unpublish fails", () => {
	/** An entry on the site whose tick staff turned on, the step after their save stopped. */
	async function stopped(): Promise<StandIn> {
		const world = await tickedOnSite();
		world.fail("content.unpublish");
		await assert.rejects(step(world, RESULT), { message: "content.unpublish failed" });
		return world;
	}

	it("leaves the entry on the site with its tick on and a record that says Hidden", async () => {
		const world = await stopped();

		assert.deepEqual(stateOf(world), {
			shows: WINNER_TITLE,
			status: "published",
			ticked: true,
			recordSaysHidden: true,
		});
	});

	it("is asked again by the entry's next save, which takes the entry off", async () => {
		const world = await stopped();

		await save(world, RESULT, {});

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
	});

	it("is asked again by the entry's next publication, which takes the entry off", async () => {
		const world = await stopped();

		await publish(world, RESULT);

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
	});

	it("is asked again by the next import of the entry's notice, which rewrites the entry and takes it off", async () => {
		const world = await stopped();

		await importNotices(world.access, [CHANGED]);

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
		assert.equal(world.entry(RESULT).draft.title, CHANGED_TITLE);
	});

	const NEXT: Array<[string, (world: StandIn) => Promise<unknown>]> = [
		["is put right by the entry's next save", (world) => save(world, RESULT, {})],
		["is put right by the entry's next publication", (world) => publish(world, RESULT)],
		[
			"is put right by the next import of the entry's notice",
			(world) => importNotices(world.access, [winnerNotice()]),
		],
		[
			"leaves the entry on the site once the tick is turned off, as after a take-off that did not fail",
			(world) => save(world, RESULT, { hidden: false }),
		],
	];

	for (const [name, next] of NEXT) {
		it(`at any of its calls ${name}`, async () => {
			const left = await notPutRight(tickedOnSite, (world) => step(world, RESULT), next);

			assert.deepEqual(left, []);
		});
	}
});

describe("a put-back whose publication fails", () => {
	const OFF_UNTICKED_HIDDEN = {
		shows: undefined,
		status: "draft",
		ticked: false,
		recordSaysHidden: true,
	};

	/** A Hidden entry whose tick staff turned off, the step after their save stopped. */
	async function stopped(): Promise<StandIn> {
		const world = await hidden();
		world.staff.save(RESULT, { hidden: false });
		world.fail("content.publish");
		await assert.rejects(step(world, RESULT), { message: "content.publish failed" });
		return world;
	}

	it("leaves the entry off the site with its tick off and a record that still says Hidden", async () => {
		const world = await stopped();

		assert.deepEqual(stateOf(world), OFF_UNTICKED_HIDDEN);
	});

	it("is asked again by the entry's next save, which puts the entry back", async () => {
		const world = await stopped();

		await save(world, RESULT, {});

		assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
	});

	it("is asked again by the next import of the entry's notice, which puts the entry back", async () => {
		const world = await stopped();

		await importNotices(world.access, [CHANGED]);

		assert.deepEqual(stateOf(world), onSite(CHANGED_TITLE));
	});

	it("where the importer holds no notice for the address leaves the record Hidden too, and the entry's next save puts the entry back as it stands", async () => {
		const world = await hidden();
		world.notices.clear();
		world.staff.save(RESULT, { hidden: false, title: STAFF_TITLE });
		world.fail("content.publish");
		await assert.rejects(step(world, RESULT), { message: "content.publish failed" });

		assert.deepEqual(stateOf(world), OFF_UNTICKED_HIDDEN);

		await save(world, RESULT, {});

		assert.deepEqual(stateOf(world), onSite(STAFF_TITLE));
	});

	// Left as it is (#721 comment 8068578229, answer 2): an e-GP Announcement staff publish
	// themselves shows what they wrote until the next import of its notice, as any does.
	it("that a person then publishes is on the site as its draft stands, its record says Hidden no more, and the next import of its notice gives it the notice's content", async () => {
		const world = await hidden();
		world.staff.save(RESULT, { title: STAFF_TITLE });
		world.staff.save(RESULT, { hidden: false });
		world.fail("content.update");
		await assert.rejects(step(world, RESULT), { message: "content.update failed" });
		assert.deepEqual(stateOf(world), OFF_UNTICKED_HIDDEN);

		await publish(world, RESULT);

		assert.deepEqual(stateOf(world), onSite(STAFF_TITLE));
		assert.deepEqual(world.record(RESULT), { entryId: world.entry(RESULT).id });

		await importNotices(world.access, [winnerNotice()]);

		assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
	});

	const noticeHeld = (): void => undefined;
	const noticeForgotten = (world: StandIn): void => world.notices.clear();
	const nextSave = (world: StandIn) => save(world, RESULT, {});
	const SWEEPS: Array<[string, (world: StandIn) => void, (world: StandIn) => Promise<unknown>]> = [
		["with its notice held, is put right by the entry's next save", noticeHeld, nextSave],
		[
			"with its notice held, is put right by the next import of that notice",
			noticeHeld,
			(world) => importNotices(world.access, [winnerNotice()]),
		],
		[
			"with no notice held any more, is put right by the entry's next save",
			noticeForgotten,
			nextSave,
		],
	];

	for (const [name, prepare, next] of SWEEPS) {
		it(`at any of its calls, ${name}`, async () => {
			const left = await notPutRight(
				async () => {
					const world = await hidden();
					prepare(world);
					world.staff.save(RESULT, { hidden: false });
					return world;
				},
				(world) => step(world, RESULT),
				next,
			);

			assert.deepEqual(left, []);
		});
	}
});

describe("a save that turns the tick on while the importer puts the entry back", () => {
	/** A Hidden entry whose tick staff turned off: the step after their save is still to run. */
	async function turnedOff(): Promise<StandIn> {
		const world = await hidden();
		world.staff.save(RESULT, { hidden: false });
		return world;
	}

	const PUT_BACKS: Array<[string, (world: StandIn) => Promise<unknown>]> = [
		["the step's put-back from its notice", (world) => step(world, RESULT)],
		[
			"the step's put-back with no notice held any more",
			(world) => {
				world.notices.clear();
				return step(world, RESULT);
			},
		],
		["an import's put-back", (world) => importNotices(world.access, [winnerNotice()])],
	];

	for (const [name, putBack] of PUT_BACKS) {
		it(`before the importer's publication stops the put-back, since EmDash refuses a publication of an entry that changed, and the entry stays off the site, ticked, under a record that says Hidden: ${name}`, async () => {
			const world = await turnedOff();
			world.before("content.publish", 1, () => world.staff.save(RESULT, { hidden: true }));

			await assert.rejects(putBack(world), { message: "Revision precondition did not match" });

			assert.deepEqual(stateOf(world), OFF_HIDDEN);

			await step(world, RESULT);

			assert.deepEqual(stateOf(world), OFF_HIDDEN);

			await save(world, RESULT, { hidden: false });

			assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
		});
	}

	it("after the importer cleared the record's mark is an ordinary take-off: off the site, ticked, under a record that says Hidden", async () => {
		const world = await turnedOff();
		await step(world, RESULT);

		await save(world, RESULT, { hidden: true });

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
	});

	for (const [name, putBack] of PUT_BACKS) {
		it(`between the importer's publication and its clearing of the record's mark, its own step run before the clearing, leaves the entry off the site, ticked, under a record that says Hidden, and the tick turned off puts the entry back: ${name}`, async () => {
			const world = await turnedOff();
			world.before("entries.put", 1, () => save(world, RESULT, { hidden: true }));

			await putBack(world);

			assert.deepEqual(stateOf(world), OFF_HIDDEN);

			await save(world, RESULT, { hidden: false });

			assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
		});
	}

	it("between the importer's publication and its clearing of the record's mark, its own step run after the clearing, is taken off by that step", async () => {
		const world = await turnedOff();
		world.before("entries.put", 1, () => world.staff.save(RESULT, { hidden: true }));

		await step(world, RESULT);
		await step(world, RESULT);

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
	});

	it("leaves a put-back whose entry is gone by the time the record is cleared without a failure, its record saying Hidden no more", async () => {
		const world = await turnedOff();
		const { id } = world.entry(RESULT);
		world.before("entries.put", 1, () => world.staff.deleteForGood(RESULT));

		await step(world, RESULT);

		assert.deepEqual(world.record(RESULT), { entryId: id });
	});

	it("between the importer's publication and its clearing of the record's mark, saved as 1, is held by the record as a tick that is on", async () => {
		const world = await turnedOff();
		world.before("entries.put", 1, () => save(world, RESULT, { hidden: 1 }));

		await step(world, RESULT);

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
	});

	it("between the importer's publication and its clearing of the record's mark, on an entry staff moved to another address, is held by the record of its first address", async () => {
		const world = await turnedOff();
		const { id } = world.entry(RESULT);
		world.staff.move(RESULT, "moved-by-staff");
		world.before("entries.put", 1, () => save(world, id, { hidden: true }));

		await step(world, id);

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
		assert.deepEqual([...world.records.keys()], [RESULT]);
	});

	// EmDash refuses a plugin's content action on an entry while the hooks after a plugin's own
	// action on it run (egp-importer.helpers.ts has no such guard, so the case makes the call throw).
	it("between the importer's publication and its clearing of the record's mark, the unpublish of its own step refused, leaves the entry on the site, ticked, under a record that says Hidden, and the entry's next save takes it off", async () => {
		const world = await turnedOff();
		world.before("entries.put", 1, async () => {
			world.staff.save(RESULT, { hidden: true });
			world.fail("content.unpublish");
			await assert.rejects(step(world, RESULT), { message: "content.unpublish failed" });
		});

		await step(world, RESULT);

		assert.deepEqual(stateOf(world), {
			shows: WINNER_TITLE,
			status: "published",
			ticked: true,
			recordSaysHidden: true,
		});

		await save(world, RESULT, {});

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
	});

	it("turned off again before the importer marks the record again leaves the entry off the site, its tick off, under a record that says Hidden, and the entry's next save puts it back", async () => {
		const world = await turnedOff();
		world.before("entries.put", 1, () => save(world, RESULT, { hidden: true }));
		world.before("entries.put", 2, () => save(world, RESULT, { hidden: false }));

		await step(world, RESULT);

		assert.deepEqual(stateOf(world), {
			shows: undefined,
			status: "draft",
			ticked: false,
			recordSaysHidden: true,
		});

		await save(world, RESULT, {});

		assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
	});

	it("leaves the record without the mark where staff unpublish the entry, its tick off, before the importer clears the record", async () => {
		const world = await turnedOff();
		world.before("entries.put", 1, () => world.staff.unpublish(RESULT));

		await step(world, RESULT);

		assert.deepEqual(stateOf(world), {
			shows: undefined,
			status: "draft",
			ticked: false,
			recordSaysHidden: false,
		});
	});
});

describe("a save that turns the tick off while the importer takes the entry off", () => {
	const TAKE_OFFS: Array<[string, (world: StandIn) => Promise<unknown>]> = [
		["the step's take-off", (world) => step(world, RESULT)],
		["an import's take-off", (world) => importNotices(world.access, [winnerNotice()])],
	];

	for (const [name, takeOff] of TAKE_OFFS) {
		it(`before the importer's unpublish stops the take-off, since EmDash refuses an unpublish of an entry that changed, and the entry stays on the site, its tick off, under a record that does not say Hidden: ${name}`, async () => {
			const world = await tickedOnSite();
			world.before("content.unpublish", 1, () => save(world, RESULT, { hidden: false }));

			await assert.rejects(takeOff(world), { message: "Revision precondition did not match" });

			assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
		});
	}
});

// Left as it is (#721 comment 8069133214): the record's mark is the importer's one memory that an
// entry was Hidden, so a step that failed before it wrote the mark leaves nothing for a tick
// turned off to be read against.
describe("a step that fails before it marked the record of a ticked entry that is off the site", () => {
	const OFF_TICKED_UNMARKED = {
		shows: undefined,
		status: "draft",
		ticked: true,
		recordSaysHidden: false,
	};
	const OFF_UNTICKED_UNMARKED = { ...OFF_TICKED_UNMARKED, ticked: false };

	const CALLS = ["entries.query", "content.getVersioned", "entries.put"] as const;

	/**
	 * An e-GP Announcement staff unpublished and then ticked, the step after that save stopped at
	 * its `nth` call.
	 */
	async function unmarked(nth: number): Promise<StandIn> {
		const world = await imported();
		world.staff.unpublish(RESULT);
		world.staff.save(RESULT, { hidden: true });
		world.fail("any", nth);
		await assert.rejects(step(world, RESULT), { message: `${CALLS[nth - 1]} failed` });
		assert.deepEqual(stateOf(world), OFF_TICKED_UNMARKED);
		return world;
	}

	for (const [index, call] of CALLS.entries()) {
		it(`at ${call} is marked by the entry's next save that keeps the tick on, and the tick turned off after it puts the entry back`, async () => {
			const world = await unmarked(index + 1);

			await save(world, RESULT, {});

			assert.deepEqual(stateOf(world), OFF_HIDDEN);

			await save(world, RESULT, { hidden: false });

			assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
		});

		it(`at ${call} is marked by the next import of the entry's notice`, async () => {
			const world = await unmarked(index + 1);

			await importNotices(world.access, [winnerNotice()]);

			assert.deepEqual(stateOf(world), OFF_HIDDEN);
		});

		it(`at ${call} leaves an entry whose tick is turned off next a draft, until the next import of its notice publishes it`, async () => {
			const world = await unmarked(index + 1);

			await save(world, RESULT, { hidden: false });

			assert.deepEqual(stateOf(world), OFF_UNTICKED_UNMARKED);

			await importNotices(world.access, [winnerNotice()]);

			assert.deepEqual(stateOf(world), onSite(WINNER_TITLE));
		});
	}

	it("is the state too where the importer's read after its clearing of the record fails, a tick-on save having landed before the clearing: the next save that keeps the tick on marks the record", async () => {
		const world = await hidden();
		world.staff.save(RESULT, { hidden: false });
		world.before("entries.put", 1, async () => {
			await save(world, RESULT, { hidden: true });
			world.fail("content.getVersioned");
		});

		await assert.rejects(step(world, RESULT), { message: "content.getVersioned failed" });

		assert.deepEqual(stateOf(world), OFF_TICKED_UNMARKED);

		await save(world, RESULT, {});

		assert.deepEqual(stateOf(world), OFF_HIDDEN);
	});
});
