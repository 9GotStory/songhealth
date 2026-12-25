// From e-GP Notices to their e-GP Announcement (Feature 020 #681, #682; spec #680 "From notices to
// Announcements"; GLOSSARY.md).
//
// - A project's notices make two Announcements, one per stage: 15, B0, D0, D1 and D2 at
//   egp-<project number>-invitation, W0, W1 and W2 at egp-<project number>-result. A plan (P0) is
//   at egp-plan-<plan number>, in lowercase (#682 comment 8056939010, answer 4).
// - A stage shows its latest notice: the highest sequence number, then the later day, which is the
//   day it went up on e-GP, else the feed's date; then the kind that comes last in a procurement's
//   steps (answer 3).
// - The title is the kind of that notice, then the project's name without a trailing
//   "โดยวิธีเฉพาะเจาะจง". A plan's notice comes once for each item the feed lists it as: its title
//   names its first item, the one with the lowest code, and how many more the notice lists
//   (answer 1), and its listings count as one notice.
// - The details are the notice's lines as paragraphs, in the notice's own words and numerals, its
//   rows as a table, then a paragraph that links to the original on e-GP. A notice without text
//   gives one line that says so (answer 2).
// - The announcement date is the day the notice went up on e-GP, else the feed's date.
// - A notice whose text is held stays as it is when it is given again without text.
// - A notice the import path is given is read first, and one that is not whole, or of a kind the
//   importer does not take, is refused with what is wrong.
// - After a save or a publication of an e-GP Announcement (#683; spec #680 "Hidden"): one whose
//   Hidden tick is on leaves the site when it is published, one that was Hidden and is off the
//   site is put back once the tick is off, and any other is left as staff have it.
//
// Every notice here is made up (#680 comment 8050119826, row 23).

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	addressOf,
	countNotices,
	egpAnnouncement,
	hiddenStep,
	noticeId,
	noticeToKeep,
	readNotice,
	readNoticeIdentity,
	type EgpNotice,
} from "../../src/lib/egp-announcements.ts";

const LINK =
	"https://process.gprocurement.go.th/made-up/notice?projectId=99010000001&type=W0&seqNo=1";

const ORIGINAL = "ดูประกาศต้นฉบับที่ระบบ e-GP";
const NO_TEXT = "ระบบ e-GP ไม่มีข้อความของประกาศฉบับนี้ให้แสดง";

/** A made-up winner notice, as the import path is given it. */
function winnerNotice(changes: Partial<EgpNotice> = {}): EgpNotice {
	return {
		type: "W0",
		projectId: "99010000001",
		seqNo: 1,
		title: "ซื้อเครื่องพิมพ์ตัวอย่าง โดยวิธีเฉพาะเจาะจง",
		link: LINK,
		feedDate: "2031-03-04",
		lines: [
			"ประกาศสำนักงานตัวอย่าง",
			"เรื่อง ประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง โดยวิธีเฉพาะเจาะจง",
			"เป็นเงินทั้งสิ้น ๑๒,๓๔๕.๐๐ บาท (หนึ่งหมื่นสองพันสามร้อยสี่สิบห้าบาทถ้วน)",
			"ประกาศ ณ วันที่ ๔ มีนาคม พ.ศ. ๒๕๗๔",
		],
		webDate: "2031-03-11",
		...changes,
	};
}

/** A made-up notice of `type` in the winner notice's project, with a line and a link of its own. */
function noticeOf(
	type: EgpNotice["type"],
	seqNo: number,
	changes: Partial<EgpNotice> = {},
): EgpNotice {
	return winnerNotice({
		type,
		seqNo,
		link: `${LINK}&made-up=${type}-${seqNo}`,
		lines: [`ประกาศฉบับ ${type} ลำดับ ${seqNo}`],
		...changes,
	});
}

const PLAN_HEADER = ["ลำดับที่", "รหัสแผนจัดซื้อจัดจ้าง", "ชื่อโครงการ", "งบประมาณโครงการ (บาท)"];

/**
 * A made-up item of the plan M99080000001, as the feed lists one: the plan's page, an item's name.
 */
function planItem(item: string, title: string, changes: Partial<EgpNotice> = {}): EgpNotice {
	return {
		type: "P0",
		projectId: "M99080000001",
		seqNo: 0,
		item,
		title,
		link: "https://process.gprocurement.go.th/made-up/plan?projectId=M99080000001",
		feedDate: "2031-08-01",
		lines: [
			"ประกาศสำนักงานตัวอย่าง",
			"เรื่อง เผยแพร่แผนการจัดซื้อจัดจ้าง ประจำปีงบประมาณ พ.ศ. ๒๕๗๔",
			PLAN_HEADER,
			["๑", "P๙๙๐๘๐๐๐๐๐๑๑", "จัดซื้อเครื่องพิมพ์ตัวอย่าง", "๙๕,๐๐๐.๐๐"],
			["๒", "P๙๙๐๘๐๐๐๐๐๑๒", "จัดซื้อโต๊ะตัวอย่าง", "๑๘,๐๐๐.๐๐"],
			"ประกาศ ณ วันที่ ๑ สิงหาคม พ.ศ. ๒๕๗๔",
		],
		webDate: "2031-08-02",
		...changes,
	};
}

type Details = ReturnType<typeof egpAnnouncement>["details"];

/**
 * What the details show, a block each: a paragraph's text, or a table's rows of cell texts.
 */
const shown = (details: Details) =>
	details.map((block) =>
		block._type === "table"
			? block.rows.map((row) => row.cells.map((cell) => cell.content.map((s) => s.text).join("")))
			: block.children.map((span) => span.text).join(""),
	);

/** Every order `items` can be given in. */
function orders<T>(items: T[]): T[][] {
	if (items.length < 2) return [items];
	return items.flatMap((item, index) =>
		orders(items.toSpliced(index, 1)).map((rest) => [item, ...rest]),
	);
}

/** What the Announcement of `notices` shows, the same in whatever order they are given. */
function announcementInAnyOrder(notices: EgpNotice[]): ReturnType<typeof egpAnnouncement> {
	const [first, ...others] = orders(notices).map((order) => egpAnnouncement(order));
	assert.ok(first);
	for (const other of others) assert.deepEqual(other, first);
	return first;
}

describe("egpAnnouncement, of one winner notice", () => {
	it("puts a winner notice at egp-<project number>-result, whatever its sequence number", () => {
		assert.equal(egpAnnouncement([winnerNotice()]).slug, "egp-99010000001-result");
		assert.equal(
			egpAnnouncement([winnerNotice({ projectId: "99020000002", seqNo: 3 })]).slug,
			"egp-99020000002-result",
		);
	});

	it("titles it with the kind of notice, then the project's name", () => {
		assert.equal(
			egpAnnouncement([winnerNotice({ title: "จ้างซ่อมรถตัวอย่าง" })]).title,
			"ประกาศผู้ชนะการเสนอราคา จ้างซ่อมรถตัวอย่าง",
		);
	});

	it("drops a trailing โดยวิธีเฉพาะเจาะจง from the title, with the space before and after it", () => {
		assert.equal(
			egpAnnouncement([winnerNotice({ title: "ซื้อเครื่องพิมพ์ตัวอย่าง โดยวิธีเฉพาะเจาะจง" })])
				.title,
			"ประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง",
		);
		assert.equal(
			egpAnnouncement([winnerNotice({ title: "  ซื้อเครื่องพิมพ์ตัวอย่างโดยวิธีเฉพาะเจาะจง  " })])
				.title,
			"ประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง",
		);
	});

	it("keeps โดยวิธีเฉพาะเจาะจง in the title where the name does not end with it", () => {
		assert.equal(
			egpAnnouncement([winnerNotice({ title: "ซื้อวัสดุโดยวิธีเฉพาะเจาะจง ครั้งที่ ๒" })]).title,
			"ประกาศผู้ชนะการเสนอราคา ซื้อวัสดุโดยวิธีเฉพาะเจาะจง ครั้งที่ ๒",
		);
	});

	it("makes the notice's lines its paragraphs, in the notice's own words and numerals, then the link to the original", () => {
		const notice = winnerNotice();
		const { details } = egpAnnouncement([notice]);
		assert.deepEqual(shown(details), [...notice.lines, ORIGINAL]);
		assert.deepEqual(
			details.map((block) => [block._type, block._type === "block" && block.style]),
			Array.from({ length: 5 }, () => ["block", "normal"]),
		);
	});

	it("links only the last paragraph, to the notice's own page on e-GP", () => {
		const { details } = egpAnnouncement([winnerNotice()]);
		const links = details.map((block) =>
			block._type === "block"
				? block.children.flatMap((span) =>
						span.marks.map((mark) => block.markDefs.find((def) => def._key === mark)?.href),
					)
				: "a table",
		);
		assert.deepEqual(links, [[], [], [], [], [LINK]]);
	});

	it("dates it by the day the notice went up on e-GP, at the start of that day in Bangkok", () => {
		assert.equal(
			egpAnnouncement([winnerNotice({ feedDate: "2031-03-04", webDate: "2031-03-11" })])
				.announcementAt,
			"2031-03-10T17:00:00.000Z",
		);
	});

	it("dates a notice without that day by the feed's date", () => {
		assert.equal(
			egpAnnouncement([winnerNotice({ feedDate: "2031-03-04", webDate: null })]).announcementAt,
			"2031-03-03T17:00:00.000Z",
		);
	});
});

describe("egpAnnouncement, the kind that opens the title", () => {
	const kinds: Array<[EgpNotice["type"], string]> = [
		["W0", "ประกาศผู้ชนะการเสนอราคา"],
		["W1", "ยกเลิกประกาศผู้ชนะการเสนอราคา"],
		["W2", "เปลี่ยนแปลงประกาศผู้ชนะการเสนอราคา"],
		["D0", "ประกาศเชิญชวน"],
		["D1", "ยกเลิกประกาศเชิญชวน"],
		["D2", "เปลี่ยนแปลงประกาศเชิญชวน"],
		["15", "ประกาศราคากลาง"],
		["B0", "ร่างเอกสารประกวดราคา"],
	];
	for (const [type, words] of kinds) {
		it(`titles a notice of the type ${type} "${words}", then the project's name`, () => {
			assert.equal(
				egpAnnouncement([noticeOf(type, 1, { title: "จ้างซ่อมรถตัวอย่าง โดยวิธีเฉพาะเจาะจง" })])
					.title,
				`${words} จ้างซ่อมรถตัวอย่าง`,
			);
		});
	}

	it('titles a plan "แผนการจัดซื้อจัดจ้าง", then its item\'s name', () => {
		assert.equal(
			egpAnnouncement([planItem("P99080000011", "จัดซื้อเครื่องพิมพ์ตัวอย่าง")]).title,
			"แผนการจัดซื้อจัดจ้าง จัดซื้อเครื่องพิมพ์ตัวอย่าง",
		);
	});
});

describe("egpAnnouncement, the latest notice of a stage", () => {
	it("shows a cancellation given after its winner notice: the title opens with ยกเลิก, and the text, link and date are the cancellation's", () => {
		const winner = noticeOf("W0", 1, { feedDate: "2031-03-04", webDate: "2031-03-11" });
		const cancellation = noticeOf("W1", 2, { feedDate: "2031-04-01", webDate: "2031-04-02" });

		const announcement = announcementInAnyOrder([winner, cancellation]);

		assert.deepEqual(
			{
				slug: announcement.slug,
				title: announcement.title,
				shown: shown(announcement.details),
				announcementAt: announcement.announcementAt,
			},
			{
				slug: "egp-99010000001-result",
				title: "ยกเลิกประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง",
				shown: ["ประกาศฉบับ W1 ลำดับ 2", ORIGINAL],
				announcementAt: "2031-04-01T17:00:00.000Z",
			},
		);
		const last = announcement.details.at(-1);
		assert.equal(last?._type === "block" && last.markDefs[0]?.href, cancellation.link);
	});

	it("shows the winner notice again when it is re-issued after a cancellation", () => {
		const announcement = announcementInAnyOrder([
			noticeOf("W0", 1),
			noticeOf("W1", 2),
			noticeOf("W0", 3, { title: "ซื้อเครื่องพิมพ์ตัวอย่าง ครั้งที่ ๒ โดยวิธีเฉพาะเจาะจง" }),
		]);

		assert.equal(announcement.title, "ประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง ครั้งที่ ๒");
		assert.deepEqual(shown(announcement.details), ["ประกาศฉบับ W0 ลำดับ 3", ORIGINAL]);
	});

	it("takes the higher sequence number over a later day and a later kind", () => {
		const announcement = announcementInAnyOrder([
			noticeOf("W0", 3, { feedDate: "2031-03-01", webDate: "2031-03-02" }),
			noticeOf("W1", 2, { feedDate: "2031-05-01", webDate: "2031-05-02" }),
		]);

		assert.equal(announcement.title, "ประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง");
	});

	it("shows, of two notices of one sequence number on different days, the one of the later day, whatever its kind", () => {
		const announcement = announcementInAnyOrder([
			noticeOf("W1", 2, { feedDate: "2031-03-20", webDate: "2031-03-21" }),
			noticeOf("W0", 2, { feedDate: "2031-03-19", webDate: "2031-03-22" }),
		]);

		assert.deepEqual(shown(announcement.details), ["ประกาศฉบับ W0 ลำดับ 2", ORIGINAL]);
	});

	it("takes the day a notice went up over its feed date, and the feed's date for a notice without that day", () => {
		// By the feed's dates alone the cancellation is the later one.
		const byWebDate = announcementInAnyOrder([
			noticeOf("W0", 2, { feedDate: "2031-03-01", webDate: "2031-03-25" }),
			noticeOf("W1", 2, { feedDate: "2031-03-10", webDate: "2031-03-12" }),
		]);
		// The winner notice has no day of its own, and its feed date is the later day.
		const byFeedDate = announcementInAnyOrder([
			noticeOf("W0", 2, { feedDate: "2031-03-20", webDate: null }),
			noticeOf("W1", 2, { feedDate: "2031-03-01", webDate: "2031-03-15" }),
		]);

		assert.deepEqual(
			[byWebDate.title, byFeedDate.title],
			[
				"ประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง",
				"ประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง",
			],
		);
	});

	it("shows a later notice that has no day and no text: the sequence number decides before the day", () => {
		const winner = noticeOf("W0", 1, { feedDate: "2031-03-04", webDate: "2031-03-11" });
		// Its feed date is before every day of the winner notice.
		const gone = noticeOf("W1", 2, { feedDate: "2031-03-01", webDate: null, lines: [] });

		const announcement = announcementInAnyOrder([winner, gone]);

		assert.deepEqual(
			{
				title: announcement.title,
				shown: shown(announcement.details),
				announcementAt: announcement.announcementAt,
			},
			{
				title: "ยกเลิกประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง",
				shown: [NO_TEXT, ORIGINAL],
				announcementAt: "2031-02-28T17:00:00.000Z",
			},
		);
	});

	// Two notices of one stage with the same sequence number and the same day: the kind that comes
	// last in a procurement's steps shows (#682 comment 8056939010, answer 3). Each pair is two
	// neighbours of that order, the later one second.
	const neighbours: Array<[EgpNotice["type"], EgpNotice["type"]]> = [
		["W0", "W2"],
		["W2", "W1"],
		["B0", "15"],
		["15", "D0"],
		["D0", "D2"],
		["D2", "D1"],
	];
	for (const [earlier, later] of neighbours) {
		it(`shows ${later} over ${earlier} when their sequence number and day are the same`, () => {
			const announcement = announcementInAnyOrder([noticeOf(earlier, 1), noticeOf(later, 1)]);

			assert.deepEqual(shown(announcement.details), [`ประกาศฉบับ ${later} ลำดับ 1`, ORIGINAL]);
		});
	}
});

describe("addressOf", () => {
	it("gives the address from the parts that name a notice, the same for every notice of a project's stage", () => {
		assert.equal(
			addressOf({ type: "W0", projectId: "99020000002", seqNo: 1 }),
			"egp-99020000002-result",
		);
		assert.equal(
			addressOf({ type: "W0", projectId: "99020000002", seqNo: 7 }),
			"egp-99020000002-result",
		);
		assert.equal(addressOf(winnerNotice()), "egp-99010000001-result");
	});

	it("puts an invitation and a result of one project at two addresses, each kind at its stage's", () => {
		const addresses = (["15", "B0", "D0", "D1", "D2", "W0", "W1", "W2"] as const).map((type) => [
			type,
			addressOf({ type, projectId: "99020000002", seqNo: 1 }),
		]);

		assert.deepEqual(addresses, [
			["15", "egp-99020000002-invitation"],
			["B0", "egp-99020000002-invitation"],
			["D0", "egp-99020000002-invitation"],
			["D1", "egp-99020000002-invitation"],
			["D2", "egp-99020000002-invitation"],
			["W0", "egp-99020000002-result"],
			["W1", "egp-99020000002-result"],
			["W2", "egp-99020000002-result"],
		]);
	});

	it("puts a plan at egp-plan-<plan number> in lowercase, the same for each of its items", () => {
		assert.equal(
			addressOf(planItem("P99080000011", "จัดซื้อเครื่องพิมพ์ตัวอย่าง")),
			"egp-plan-m99080000001",
		);
		assert.equal(
			addressOf({ type: "P0", projectId: "M99080000001", seqNo: 0, item: "P99080000012" }),
			"egp-plan-m99080000001",
		);
		assert.equal(
			addressOf({ type: "P0", projectId: "99080000003", seqNo: 0, item: "P99080000031" }),
			"egp-plan-99080000003",
		);
	});
});

describe("egpAnnouncement, of a plan", () => {
	const first = planItem("P99080000011", "จัดซื้อเครื่องพิมพ์ตัวอย่าง");
	const second = planItem("P99080000012", "จัดซื้อโต๊ะตัวอย่าง");
	const third = planItem("P99080000021", "จัดซื้อเก้าอี้ตัวอย่าง");

	it("makes one Announcement of a plan given as three items, titled with the item of the lowest code and how many more it lists", () => {
		const announcement = announcementInAnyOrder([third, first, second]);

		assert.deepEqual(
			{ slug: announcement.slug, title: announcement.title },
			{
				slug: "egp-plan-m99080000001",
				title: "แผนการจัดซื้อจัดจ้าง จัดซื้อเครื่องพิมพ์ตัวอย่าง และอีก 2 รายการ",
			},
		);
	});

	it("counts the items beside the first: one more of two, and no such words for a plan of one item", () => {
		assert.equal(
			announcementInAnyOrder([second, first]).title,
			"แผนการจัดซื้อจัดจ้าง จัดซื้อเครื่องพิมพ์ตัวอย่าง และอีก 1 รายการ",
		);
		assert.equal(egpAnnouncement([second]).title, "แผนการจัดซื้อจัดจ้าง จัดซื้อโต๊ะตัวอย่าง");
	});

	it("makes its rows a table between its paragraphs, the first row the table's header", () => {
		const { details } = egpAnnouncement([first]);

		assert.deepEqual(shown(details), [
			"ประกาศสำนักงานตัวอย่าง",
			"เรื่อง เผยแพร่แผนการจัดซื้อจัดจ้าง ประจำปีงบประมาณ พ.ศ. ๒๕๗๔",
			[
				PLAN_HEADER,
				["๑", "P๙๙๐๘๐๐๐๐๐๑๑", "จัดซื้อเครื่องพิมพ์ตัวอย่าง", "๙๕,๐๐๐.๐๐"],
				["๒", "P๙๙๐๘๐๐๐๐๐๑๒", "จัดซื้อโต๊ะตัวอย่าง", "๑๘,๐๐๐.๐๐"],
			],
			"ประกาศ ณ วันที่ ๑ สิงหาคม พ.ศ. ๒๕๗๔",
			ORIGINAL,
		]);
		const table = details.find((block) => block._type === "table");
		assert.deepEqual(
			table && {
				hasHeaderRow: table.hasHeaderRow,
				rows: table.rows.map((row) => row._type),
				cells: table.rows.map((row) => row.cells.map((cell) => cell._type)),
				headers: table.rows.map((row) => row.cells.map((cell) => cell.isHeader === true)),
				spans: table.rows[1]?.cells[0]?.content.map(({ _type, text, marks }) => ({
					_type,
					text,
					marks,
				})),
			},
			{
				hasHeaderRow: true,
				rows: ["tableRow", "tableRow", "tableRow"],
				cells: Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => "tableCell")),
				headers: [
					[true, true, true, true],
					[false, false, false, false],
					[false, false, false, false],
				],
				spans: [{ _type: "span", text: "๑", marks: [] }],
			},
		);
	});

	it("makes a table of each run of rows: rows that a line parts are two tables", () => {
		const { details } = egpAnnouncement([
			planItem("P99080000011", "จัดซื้อเครื่องพิมพ์ตัวอย่าง", {
				lines: [["ก", "ข"], ["๑", "๒"], "คั่นกลาง", ["ค"], "ท้าย"],
			}),
		]);

		assert.deepEqual(shown(details), [
			[
				["ก", "ข"],
				["๑", "๒"],
			],
			"คั่นกลาง",
			[["ค"]],
			"ท้าย",
			ORIGINAL,
		]);
	});

	it("gives every block, row, cell and span a key of its own, a winner notice's too", () => {
		for (const notice of [
			winnerNotice(),
			planItem("P99080000011", "จัดซื้อเครื่องพิมพ์ตัวอย่าง", {
				lines: ["ต้น", ["ก", "ข"], ["๑", "๒"], "คั่นกลาง", ["ค"], ["ง"]],
			}),
		]) {
			const keys = egpAnnouncement([notice]).details.flatMap((block) =>
				block._type === "table"
					? [
							block._key,
							...block.rows.flatMap((row) => [
								row._key,
								...row.cells.flatMap((cell) => [cell._key, ...cell.content.map((s) => s._key)]),
							]),
						]
					: [block._key, ...block.children.map((span) => span._key)],
			);
			assert.ok(keys.every((key) => typeof key === "string" && key !== ""));
			assert.equal(new Set(keys).size, keys.length);
		}
	});

	it("shows a plan's notice of a higher sequence number alone: its lowest item names the title, and the items of the earlier notice are not counted", () => {
		const earlier = [first, second, third];
		const later = [
			planItem("P99080000011", "จัดซื้อเครื่องพิมพ์ตัวอย่าง ฉบับแก้ไข", {
				seqNo: 1,
				lines: ["ข้อความของฉบับแก้ไข"],
			}),
			planItem("P99080000012", "จัดซื้อโต๊ะตัวอย่าง ฉบับแก้ไข", {
				seqNo: 1,
				lines: ["ข้อความของฉบับแก้ไข รายการที่สอง"],
			}),
		];

		const announcement = announcementInAnyOrder([...earlier, ...later]);

		assert.deepEqual(
			{ title: announcement.title, shown: shown(announcement.details) },
			{
				title: "แผนการจัดซื้อจัดจ้าง จัดซื้อเครื่องพิมพ์ตัวอย่าง ฉบับแก้ไข และอีก 1 รายการ",
				shown: ["ข้อความของฉบับแก้ไข", ORIGINAL],
			},
		);
	});

	it("takes a shorter item code for the lower one, as P9 is before P10", () => {
		const announcement = announcementInAnyOrder([
			planItem("P10", "รายการที่สิบ", { lines: ["ข้อความของรายการที่สิบ"] }),
			planItem("P9", "รายการที่เก้า", { lines: ["ข้อความของรายการที่เก้า"] }),
		]);

		assert.deepEqual(
			{ title: announcement.title, shown: shown(announcement.details) },
			{
				title: "แผนการจัดซื้อจัดจ้าง รายการที่เก้า และอีก 1 รายการ",
				shown: ["ข้อความของรายการที่เก้า", ORIGINAL],
			},
		);
	});

	it("writes a plan's Announcement from the listing of the lowest code, title, text, link and date, whatever the listings' days", () => {
		const lowest = planItem("P99080000011", "จัดซื้อเครื่องพิมพ์ตัวอย่าง", {
			lines: ["ข้อความของรายการแรก"],
			link: "https://process.gprocurement.go.th/made-up/plan?projectId=M99080000001&made-up=1",
			webDate: "2031-08-02",
		});
		// A later day, and a later feed date without the day it went up, do not make a listing show.
		const laterDay = planItem("P99080000012", "จัดซื้อโต๊ะตัวอย่าง", {
			lines: ["ข้อความของรายการที่สอง"],
			webDate: "2031-08-05",
		});
		const withoutText = planItem("P99080000021", "จัดซื้อเก้าอี้ตัวอย่าง", {
			lines: [],
			webDate: null,
			feedDate: "2031-08-09",
		});

		const announcement = announcementInAnyOrder([laterDay, withoutText, lowest]);

		assert.deepEqual(
			{
				title: announcement.title,
				shown: shown(announcement.details),
				announcementAt: announcement.announcementAt,
			},
			{
				title: "แผนการจัดซื้อจัดจ้าง จัดซื้อเครื่องพิมพ์ตัวอย่าง และอีก 2 รายการ",
				shown: ["ข้อความของรายการแรก", ORIGINAL],
				announcementAt: "2031-08-01T17:00:00.000Z",
			},
		);
		const last = announcement.details.at(-1);
		assert.equal(last?._type === "block" && last.markDefs[0]?.href, lowest.link);
	});
});

describe("egpAnnouncement, of a notice without text", () => {
	it("gives one line that says e-GP serves no text for it, then the link, and the feed's date", () => {
		const { title, details, announcementAt } = egpAnnouncement([
			winnerNotice({ lines: [], webDate: null, feedDate: "2031-03-04" }),
		]);

		assert.deepEqual(
			{ title, shown: shown(details), announcementAt },
			{
				title: "ประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง",
				shown: [NO_TEXT, ORIGINAL],
				announcementAt: "2031-03-03T17:00:00.000Z",
			},
		);
		const last = details.at(-1);
		assert.equal(last?._type === "block" && last.markDefs[0]?.href, LINK);
	});
});

describe("noticeToKeep", () => {
	const held = winnerNotice();

	it("keeps the notice whose text is held, whole, when it is given again without text", () => {
		const given = winnerNotice({
			lines: [],
			webDate: null,
			feedDate: "2031-06-06",
			title: "ชื่อที่ให้มาใหม่",
		});

		assert.deepEqual(noticeToKeep(held, given), held);
	});

	it("takes the notice given when it has text, changed or not", () => {
		const changed = winnerNotice({ lines: ["ข้อความที่แก้ไข"], webDate: "2031-03-12" });

		assert.deepEqual(noticeToKeep(held, changed), changed);
		assert.deepEqual(noticeToKeep(held, winnerNotice()), winnerNotice());
	});

	it("takes the notice given when none is held, or the one held has no text either", () => {
		const without = winnerNotice({ lines: [], webDate: null });
		const again = winnerNotice({ lines: [], webDate: null, feedDate: "2031-06-06" });

		assert.deepEqual(noticeToKeep(undefined, without), without);
		assert.deepEqual(noticeToKeep(without, again), again);
		assert.deepEqual(noticeToKeep(without, held), held);
	});
});

describe("hiddenStep", () => {
	const ticked = { ticked: true };
	const unticked = { ticked: false };

	it("takes a published entry whose tick is on off the site, whether the tick took it off before or not", () => {
		assert.equal(hiddenStep({ ...ticked, published: true }, false), "take off");
		assert.equal(hiddenStep({ ...ticked, published: true }, true), "take off");
	});

	it("leaves an entry whose tick is on and that is not published as it is", () => {
		assert.equal(hiddenStep({ ...ticked, published: false }, false), "leave");
		assert.equal(hiddenStep({ ...ticked, published: false }, true), "leave");
	});

	it("puts back an entry that was Hidden and is off the site once the tick is off", () => {
		assert.equal(hiddenStep({ ...unticked, published: false }, true), "put back");
	});

	it("leaves an entry that is on the site with its tick off as it is, one that was Hidden too", () => {
		assert.equal(hiddenStep({ ...unticked, published: true }, true), "leave");
		assert.equal(hiddenStep({ ...unticked, published: true }, false), "leave");
	});

	it("leaves an entry staff unpublished that was never Hidden off the site", () => {
		assert.equal(hiddenStep({ ...unticked, published: false }, false), "leave");
	});
});

describe("noticeId", () => {
	it("names a notice by its type, project number and sequence number", () => {
		assert.equal(noticeId(winnerNotice()), "W0-99010000001-1");
		assert.equal(
			noticeId({ type: "W1", projectId: "99020000002", seqNo: 12 }),
			"W1-99020000002-12",
		);
	});

	it("ends the id of a plan's listing with its item's code, so each item of one plan is kept on its own", () => {
		assert.equal(
			noticeId(planItem("P99080000011", "จัดซื้อเครื่องพิมพ์ตัวอย่าง")),
			"P0-M99080000001-0-P99080000011",
		);
		assert.notEqual(
			noticeId(planItem("P99080000011", "จัดซื้อเครื่องพิมพ์ตัวอย่าง")),
			noticeId(planItem("P99080000012", "จัดซื้อโต๊ะตัวอย่าง")),
		);
	});
});

describe("countNotices", () => {
	it("counts a plan's listings, one for each item, as one notice", () => {
		assert.equal(
			countNotices([
				planItem("P99080000011", "จัดซื้อเครื่องพิมพ์ตัวอย่าง"),
				planItem("P99080000012", "จัดซื้อโต๊ะตัวอย่าง"),
				planItem("P99080000021", "จัดซื้อเก้าอี้ตัวอย่าง"),
			]),
			1,
		);
	});

	it("counts notices that differ in their type, their number or their sequence number each, and a repeat once", () => {
		const plan = planItem("P99080000011", "จัดซื้อเครื่องพิมพ์ตัวอย่าง");
		assert.equal(countNotices([noticeOf("W0", 1), noticeOf("W1", 1)]), 2);
		assert.equal(countNotices([noticeOf("W0", 1), noticeOf("W0", 2)]), 2);
		assert.equal(
			countNotices([noticeOf("W0", 1), noticeOf("W0", 1, { projectId: "99020000002" })]),
			2,
		);
		assert.equal(
			countNotices([plan, { ...plan, seqNo: 1 }, { ...plan, projectId: "M99080000002" }]),
			3,
		);
		assert.equal(countNotices([noticeOf("W0", 1), noticeOf("W0", 1)]), 1);
		assert.equal(countNotices([]), 0);
	});
});

describe("readNotice", () => {
	it("reads a whole winner notice as it is, with or without the day it went up", () => {
		assert.deepEqual(readNotice(winnerNotice()), { value: winnerNotice() });
		assert.deepEqual(readNotice(winnerNotice({ webDate: null })), {
			value: winnerNotice({ webDate: null }),
		});
		assert.deepEqual(readNotice(winnerNotice({ seqNo: 0 })), {
			value: winnerNotice({ seqNo: 0 }),
		});
	});

	it("leaves out what a notice does not hold, an item's code on a notice that is no plan too", () => {
		const given = { ...winnerNotice(), key: "made-up", id: "made-up", item: "P99080000011" };
		assert.deepEqual(readNotice(given), { value: winnerNotice() });
	});

	for (const type of ["15", "B0", "D0", "D1", "D2", "W0", "W1", "W2"] as const) {
		it(`reads a notice of the type ${type}`, () => {
			assert.deepEqual(readNotice(noticeOf(type, 2)), { value: noticeOf(type, 2) });
		});
	}

	it("reads a plan's item, with its rows, and a plan's number with or without its letter", () => {
		const item = planItem("P99080000011", "จัดซื้อเครื่องพิมพ์ตัวอย่าง");
		const digits = planItem("P99080000031", "จัดซื้อตู้ตัวอย่าง", { projectId: "99080000003" });

		assert.deepEqual(readNotice(item), { value: item });
		assert.deepEqual(readNotice(digits), { value: digits });
	});

	it("reads a notice without text, and a row with an empty cell beside one with text", () => {
		const without = winnerNotice({ lines: [], webDate: null });
		const row = winnerNotice({ lines: ["ประกาศ", ["", "๑๒.๐๐"]] });

		assert.deepEqual(readNotice(without), { value: without });
		assert.deepEqual(readNotice(row), { value: row });
	});

	const plan = planItem("P99080000011", "จัดซื้อเครื่องพิมพ์ตัวอย่าง");
	const refusals: Array<[string, unknown, string]> = [
		["something that is no notice", "W0", "a notice is an object"],
		["nothing", null, "a notice is an object"],
		["a list", [winnerNotice()], "a notice is an object"],
		["a kind the importer does not take", winnerNotice({ type: "W3" as "W0" }), "type"],
		["a kind in lowercase", winnerNotice({ type: "w0" as "W0" }), "type"],
		["a kind as a number", { ...winnerNotice(), type: 15 }, "type"],
		["a project number with a letter", winnerNotice({ projectId: "9901000000a" }), "projectId"],
		[
			"a plan's number on a notice that is no plan",
			winnerNotice({ projectId: "M99080000001" }),
			"projectId",
		],
		["a project number as a number", { ...winnerNotice(), projectId: 99010000001 }, "projectId"],
		["a project number in a list", { ...winnerNotice(), projectId: ["99010000001"] }, "projectId"],
		["an empty project number", winnerNotice({ projectId: "" }), "projectId"],
		["a project number of 31 digits", winnerNotice({ projectId: "9".repeat(31) }), "projectId"],
		["a plan's number with two letters", { ...plan, projectId: "MM99080000001" }, "projectId"],
		["a plan's number with a small letter", { ...plan, projectId: "m99080000001" }, "projectId"],
		["a plan's number of a letter alone", { ...plan, projectId: "M" }, "projectId"],
		["a plan's number of 31 characters", { ...plan, projectId: `M${"9".repeat(30)}` }, "projectId"],
		["a sequence number below 0", winnerNotice({ seqNo: -1 }), "seqNo"],
		["a sequence number with a fraction", winnerNotice({ seqNo: 1.5 }), "seqNo"],
		["a sequence number as text", { ...winnerNotice(), seqNo: "1" }, "seqNo"],
		["a plan's item without its code", { ...plan, item: undefined }, "item"],
		["a plan's item with an empty code", { ...plan, item: "" }, "item"],
		["a plan's item whose code has a small letter", { ...plan, item: "p99080000011" }, "item"],
		["a plan's item whose code has a mark", { ...plan, item: "P9908-0000011" }, "item"],
		["a plan's item whose code is a number", { ...plan, item: 99080000011 }, "item"],
		["a plan's item with a code of 31 characters", { ...plan, item: "9".repeat(31) }, "item"],
		["a title of spaces", winnerNotice({ title: "   " }), "title"],
		["a title of the method alone", winnerNotice({ title: " โดยวิธีเฉพาะเจาะจง " }), "title"],
		[
			"a title of the method and a character nobody sees",
			winnerNotice({ title: "\u200B โดยวิธีเฉพาะเจาะจง" }),
			"title",
		],
		["a title of marks alone", winnerNotice({ title: "--- ..." }), "title"],
		["no title", { ...winnerNotice(), title: undefined }, "title"],
		["a link that is no address", winnerNotice({ link: "not a link" }), "link"],
		[
			"a link without https",
			winnerNotice({ link: "http://process.gprocurement.go.th/made-up/notice" }),
			"link",
		],
		[
			"a link to another site",
			winnerNotice({ link: "https://gprocurement.go.th.example.invalid/made-up/notice" }),
			"link",
		],
		[
			"a link to a name that only ends like e-GP's",
			winnerNotice({ link: "https://not-gprocurement.go.th/made-up/notice" }),
			"link",
		],
		[
			"a link to a name that only holds e-GP's",
			winnerNotice({ link: "https://process.gprocurement.go.th.example.invalid/made-up/notice" }),
			"link",
		],
		["a feed date that is no day", winnerNotice({ feedDate: "4 มีนาคม 2574" }), "feedDate"],
		["a feed date without its day", winnerNotice({ feedDate: "2031-03" }), "feedDate"],
		["a feed date the calendar lacks", winnerNotice({ feedDate: "2031-02-30" }), "feedDate"],
		["a feed date before 2000", winnerNotice({ feedDate: "1999-12-31" }), "feedDate"],
		["a feed date in the year 0000", winnerNotice({ feedDate: "0000-01-01" }), "feedDate"],
		["no feed date", { ...winnerNotice(), feedDate: null }, "feedDate"],
		["no lines at all", { ...winnerNotice(), lines: undefined }, "lines"],
		["lines as one text", { ...winnerNotice(), lines: "ประกาศ" }, "lines"],
		["a line that is no text", { ...winnerNotice(), lines: ["ประกาศ", 7] }, "lines"],
		["an empty line", winnerNotice({ lines: ["ประกาศ", " "] }), "lines"],
		["a row without a cell", winnerNotice({ lines: ["ประกาศ", []] }), "lines"],
		["a row of empty cells alone", winnerNotice({ lines: ["ประกาศ", ["", " "]] }), "lines"],
		["a row with a cell that is no text", { ...winnerNotice(), lines: [["ก", 7]] }, "lines"],
		[
			"a day it went up that the calendar lacks",
			winnerNotice({ webDate: "2031-13-01" }),
			"webDate",
		],
		["a day it went up before 2000", winnerNotice({ webDate: "1999-12-31" }), "webDate"],
		["a day it went up left out", { ...winnerNotice(), webDate: undefined }, "webDate"],
	];
	for (const [label, given, field] of refusals) {
		it(`refuses ${label}, naming ${field}`, () => {
			const read = readNotice(given);
			assert.ok("refusal" in read, `read ${JSON.stringify(read)}`);
			assert.match(read.refusal, new RegExp(`^${field}\\b`));
		});
	}

	it("names the nine kinds it takes when it refuses another", () => {
		const read = readNotice(winnerNotice({ type: "W3" as "W0" }));
		assert.ok("refusal" in read);
		for (const type of ["P0", "15", "B0", "D0", "D1", "D2", "W0", "W1", "W2"]) {
			assert.match(read.refusal, new RegExp(`\\b${type}\\b`));
		}
	});

	it("reads a project number of 30 digits, a plan's number and an item's code of 30 characters, and a day on the first of 2000", () => {
		const edge = winnerNotice({
			projectId: "9".repeat(30),
			feedDate: "2000-01-01",
			webDate: "2000-01-01",
		});
		const planEdge = { ...plan, projectId: `M${"9".repeat(29)}`, item: "9".repeat(30) };
		assert.deepEqual(readNotice(edge), { value: edge });
		assert.deepEqual(readNotice(planEdge), { value: planEdge });
	});

	it("accepts a link on e-GP's own name and on a host under it", () => {
		for (const link of [
			"https://gprocurement.go.th/made-up/notice",
			"https://process3.gprocurement.go.th/made-up/notice",
		]) {
			assert.deepEqual(readNotice(winnerNotice({ link })), { value: winnerNotice({ link }) });
		}
	});
});

describe("readNoticeIdentity", () => {
	it("reads the parts that name a notice, from a whole notice too, and a plan item's code with them", () => {
		assert.deepEqual(readNoticeIdentity({ type: "W0", projectId: "99010000001", seqNo: 2 }), {
			value: { type: "W0", projectId: "99010000001", seqNo: 2 },
		});
		assert.deepEqual(readNoticeIdentity(winnerNotice()), {
			value: { type: "W0", projectId: "99010000001", seqNo: 1 },
		});
		assert.deepEqual(readNoticeIdentity(planItem("P99080000011", "จัดซื้อเครื่องพิมพ์ตัวอย่าง")), {
			value: { type: "P0", projectId: "M99080000001", seqNo: 0, item: "P99080000011" },
		});
	});

	it("refuses a part that is missing or of the wrong kind, naming it", () => {
		const whole = { type: "W0", projectId: "99010000001", seqNo: 2 };
		for (const [given, field] of [
			[{ ...whole, type: "X9" }, "type"],
			[{ ...whole, projectId: "../x" }, "projectId"],
			[{ ...whole, seqNo: undefined }, "seqNo"],
			[{ type: "P0", projectId: "M99080000001", seqNo: 0 }, "item"],
			[undefined, "a notice is an object"],
		] as const) {
			const read = readNoticeIdentity(given);
			assert.ok("refusal" in read, `read ${JSON.stringify(read)}`);
			assert.match(read.refusal, new RegExp(`^${field}\\b`));
		}
	});
});
