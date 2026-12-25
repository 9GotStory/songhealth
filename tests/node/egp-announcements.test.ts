// From an e-GP Notice to its e-GP Announcement (Feature 020 #681; spec #680 "From notices to
// Announcements"; GLOSSARY.md).
//
// - A winner notice's Announcement lives at egp-<project number>-result.
// - Its title is the kind of notice, then the project's name without a trailing
//   "โดยวิธีเฉพาะเจาะจง".
// - Its details are the notice's lines as paragraphs, in the notice's own words and numerals, then
//   a paragraph that links to the original on e-GP.
// - Its announcement date is the day the notice went up on e-GP, else the feed's date.
// - A notice the import path is given is read first, and one that is not a whole winner notice is
//   refused with what is wrong.
//
// Every notice here is made up (#680 comment 8050119826, row 23).

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	addressOf,
	egpAnnouncement,
	noticeId,
	readNotice,
	readNoticeIdentity,
	type EgpNotice,
} from "../../src/lib/egp-announcements.ts";

const LINK =
	"https://process.gprocurement.go.th/made-up/notice?projectId=99010000001&type=W0&seqNo=1";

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

/** The text of each details block, a paragraph each. */
const paragraphs = (details: ReturnType<typeof egpAnnouncement>["details"]) =>
	details.map((block) => block.children.map((span) => span.text).join(""));

describe("egpAnnouncement", () => {
	it("puts a winner notice at egp-<project number>-result, whatever its sequence number", () => {
		assert.equal(egpAnnouncement(winnerNotice()).slug, "egp-99010000001-result");
		assert.equal(
			egpAnnouncement(winnerNotice({ projectId: "99020000002", seqNo: 3 })).slug,
			"egp-99020000002-result",
		);
	});

	it("titles it with the kind of notice, then the project's name", () => {
		assert.equal(
			egpAnnouncement(winnerNotice({ title: "จ้างซ่อมรถตัวอย่าง" })).title,
			"ประกาศผู้ชนะการเสนอราคา จ้างซ่อมรถตัวอย่าง",
		);
	});

	it("drops a trailing โดยวิธีเฉพาะเจาะจง from the title, with the space before and after it", () => {
		assert.equal(
			egpAnnouncement(winnerNotice({ title: "ซื้อเครื่องพิมพ์ตัวอย่าง โดยวิธีเฉพาะเจาะจง" })).title,
			"ประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง",
		);
		assert.equal(
			egpAnnouncement(winnerNotice({ title: "  ซื้อเครื่องพิมพ์ตัวอย่างโดยวิธีเฉพาะเจาะจง  " }))
				.title,
			"ประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง",
		);
	});

	it("keeps โดยวิธีเฉพาะเจาะจง in the title where the name does not end with it", () => {
		assert.equal(
			egpAnnouncement(winnerNotice({ title: "ซื้อวัสดุโดยวิธีเฉพาะเจาะจง ครั้งที่ ๒" })).title,
			"ประกาศผู้ชนะการเสนอราคา ซื้อวัสดุโดยวิธีเฉพาะเจาะจง ครั้งที่ ๒",
		);
	});

	it("makes the notice's lines its paragraphs, in the notice's own words and numerals, then the link to the original", () => {
		const notice = winnerNotice();
		const { details } = egpAnnouncement(notice);
		assert.deepEqual(paragraphs(details), [...notice.lines, "ดูประกาศต้นฉบับที่ระบบ e-GP"]);
		assert.deepEqual(
			details.map((block) => [block._type, block.style]),
			Array.from({ length: 5 }, () => ["block", "normal"]),
		);
	});

	it("links only the last paragraph, to the notice's own page on e-GP", () => {
		const { details } = egpAnnouncement(winnerNotice());
		const links = details.map((block) =>
			block.children.flatMap((span) =>
				span.marks.map((mark) => block.markDefs.find((def) => def._key === mark)?.href),
			),
		);
		assert.deepEqual(links, [[], [], [], [], [LINK]]);
	});

	it("gives every block and span a key of its own", () => {
		const { details } = egpAnnouncement(winnerNotice());
		const keys = details.flatMap((block) => [block._key, ...block.children.map((s) => s._key)]);
		assert.equal(new Set(keys).size, keys.length);
	});

	it("dates it by the day the notice went up on e-GP, at the start of that day in Bangkok", () => {
		assert.equal(
			egpAnnouncement(winnerNotice({ feedDate: "2031-03-04", webDate: "2031-03-11" }))
				.announcementAt,
			"2031-03-10T17:00:00.000Z",
		);
	});

	it("dates a notice without that day by the feed's date", () => {
		assert.equal(
			egpAnnouncement(winnerNotice({ feedDate: "2031-03-04", webDate: null })).announcementAt,
			"2031-03-03T17:00:00.000Z",
		);
	});
});

describe("addressOf", () => {
	it("gives the address from the parts that name a notice, the same for every notice of a project", () => {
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
});

describe("noticeId", () => {
	it("names a notice by its type, project number and sequence number", () => {
		assert.equal(noticeId(winnerNotice()), "W0-99010000001-1");
		assert.equal(
			noticeId({ type: "W0", projectId: "99020000002", seqNo: 12 }),
			"W0-99020000002-12",
		);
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

	it("leaves out what a notice does not hold", () => {
		const given = { ...winnerNotice(), key: "made-up", id: "made-up" };
		assert.deepEqual(readNotice(given), { value: winnerNotice() });
	});

	const refusals: Array<[string, unknown, string]> = [
		["something that is no notice", "W0", "a notice is an object"],
		["nothing", null, "a notice is an object"],
		["a list", [winnerNotice()], "a notice is an object"],
		["a kind other than a winner notice", winnerNotice({ type: "W1" as "W0" }), "type"],
		["a project number with a letter", winnerNotice({ projectId: "9901000000a" }), "projectId"],
		["a project number as a number", { ...winnerNotice(), projectId: 99010000001 }, "projectId"],
		["an empty project number", winnerNotice({ projectId: "" }), "projectId"],
		["a project number of 31 digits", winnerNotice({ projectId: "9".repeat(31) }), "projectId"],
		["a sequence number below 0", winnerNotice({ seqNo: -1 }), "seqNo"],
		["a sequence number with a fraction", winnerNotice({ seqNo: 1.5 }), "seqNo"],
		["a sequence number as text", { ...winnerNotice(), seqNo: "1" }, "seqNo"],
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
		["no lines", winnerNotice({ lines: [] }), "lines"],
		["lines as one text", { ...winnerNotice(), lines: "ประกาศ" }, "lines"],
		["a line that is no text", { ...winnerNotice(), lines: ["ประกาศ", 7] }, "lines"],
		["an empty line", winnerNotice({ lines: ["ประกาศ", " "] }), "lines"],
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

	it("reads a project number of 30 digits and a day on the first of 2000", () => {
		const edge = winnerNotice({
			projectId: "9".repeat(30),
			feedDate: "2000-01-01",
			webDate: "2000-01-01",
		});
		assert.deepEqual(readNotice(edge), { value: edge });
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
	it("reads the three parts that name a notice, from a whole notice too", () => {
		assert.deepEqual(readNoticeIdentity({ type: "W0", projectId: "99010000001", seqNo: 2 }), {
			value: { type: "W0", projectId: "99010000001", seqNo: 2 },
		});
		assert.deepEqual(readNoticeIdentity(winnerNotice()), {
			value: { type: "W0", projectId: "99010000001", seqNo: 1 },
		});
	});

	it("refuses a part that is missing or of the wrong kind, naming it", () => {
		const whole = { type: "W0", projectId: "99010000001", seqNo: 2 };
		for (const [given, field] of [
			[{ ...whole, type: "X9" }, "type"],
			[{ ...whole, projectId: "../x" }, "projectId"],
			[{ ...whole, seqNo: undefined }, "seqNo"],
			[undefined, "a notice is an object"],
		] as const) {
			const read = readNoticeIdentity(given);
			assert.ok("refusal" in read, `read ${JSON.stringify(read)}`);
			assert.match(read.refusal, new RegExp(`^${field}\\b`));
		}
	});
});
