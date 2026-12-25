// The Admin's page "ประกาศจาก e-GP" (Feature 020 #684; spec #680 "Runs"; #684 comment
// 8071312175): what it shows staff in each state of a run, and the form that asks for one. The
// shared development runtime can show few of these states, so they are read here; the browser
// suite reads the page itself (tests/browser/cms-egp-announcements.spec.ts).

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { importerPage, startedMessage } from "../../src/lib/egp-importer-page.ts";
import type { Run } from "../../src/lib/egp-run.ts";

const bangkok = (time: string): string => new Date(`${time.replace(" ", "T")}+07:00`).toISOString();

const run = (changes: Partial<Run> = {}): Run => ({
	kind: "manual",
	from: "2031-03-04",
	to: "2031-03-06",
	startedAt: bangkok("2031-03-10 18:00:00"),
	next: 12,
	pages: [],
	refused: 0,
	failed: 0,
	notices: 5,
	written: { a: "created", b: "created", c: "rewritten" },
	skipped: 0,
	...changes,
});

/** What the page shows at a Bangkok time: its fields by their labels, its banners and its lines. */
function shown(
	held: Run | null,
	at: string,
	refused?: { refusal: string; from?: unknown; to?: unknown },
) {
	const blocks = importerPage(held, new Date(bangkok(at)), refused);
	return {
		blocks,
		fields: Object.fromEntries(
			blocks.flatMap((block) =>
				block.type === "fields" ? block.fields.map(({ label, value }) => [label, value]) : [],
			),
		) as Record<string, string>,
		banners: blocks.filter((block) => block.type === "banner"),
		lines: blocks.flatMap((block) => ("text" in block ? [block.text] : [])).join("\n"),
		form: blocks.find((block) => block.type === "form"),
	};
}

const ERROR = {
	message: "นำเข้าประกาศเลขที่ 99010000001 ไม่ได้: e-GP ตอบกลับด้วยรหัส 500",
	at: bangkok("2031-03-10 18:01:00"),
};

describe("the page's state", () => {
	it("is that no run was ever made, with nothing else about a run, and the form", () => {
		const page = shown(null, "2031-03-10 18:05:00");
		assert.deepEqual(page.fields, { สถานะ: "ยังไม่เคยดึง" });
		assert.deepEqual(page.banners, []);
		assert.ok(page.form);
	});

	for (const [words, held, at, state] of [
		["running", run(), "2031-03-10 18:05:00", "กำลังดึง"],
		["waiting for the feed to open", run(), "2031-03-11 08:25:00", "รอเวลา 17:05 น."],
		[
			"stopped on an error, with the time it goes on by itself",
			run({ error: ERROR, failed: 1, waitUntil: bangkok("2031-03-10 18:07:00") }),
			"2031-03-10 18:05:00",
			"สะดุด จะดึงต่อเอง 10 มี.ค. 2574 18:07 น.",
		],
		[
			"stopped for the night, with the day too, in the closed hours as well",
			run({ error: ERROR, waitUntil: bangkok("2031-03-11 17:05:00") }),
			"2031-03-11 10:00:00",
			"สะดุด จะดึงต่อเอง 11 มี.ค. 2574 17:05 น.",
		],
		[
			"running again once the wait is over",
			run({ error: ERROR, failed: 1, waitUntil: bangkok("2031-03-10 18:07:00") }),
			"2031-03-10 18:07:00",
			"กำลังดึง",
		],
		[
			"finished, in the closed hours too",
			run({ next: 27, finishedAt: bangkok("2031-03-10 18:09:00") }),
			"2031-03-11 10:00:00",
			"เสร็จแล้ว",
		],
	] as const) {
		it(`is ${words}`, () => {
			assert.equal(shown(held, at).fields["สถานะ"], state);
		});
	}
});

describe("the page's account of a run", () => {
	it("is its kind, range, start, end, progress and counts", () => {
		const finished = run({
			next: 27,
			skipped: 2,
			finishedAt: bangkok("2031-03-11 00:09:30"),
		});
		assert.deepEqual(shown(finished, "2031-03-11 10:00:00").fields, {
			สถานะ: "เสร็จแล้ว",
			รอบล่าสุด: "ดึงเอง",
			ช่วงวันที่: "4 มี.ค. 2574 ถึง 6 มี.ค. 2574",
			เริ่ม: "10 มี.ค. 2574 18:00 น.",
			เสร็จ: "11 มี.ค. 2574 00:09 น.",
			ความคืบหน้า: "อ่านฟีดแล้ว 27 จาก 27 ครั้ง",
			ประกาศที่พบ: "5",
			สร้างใหม่: "2",
			ปรับปรุง: "1",
			ข้ามไป: "2",
		});
	});

	it("names the one day of a range of a day, and no end while it runs", () => {
		const { fields } = shown(run({ to: "2031-03-04", next: 3 }), "2031-03-10 18:05:00");
		assert.equal(fields["ช่วงวันที่"], "4 มี.ค. 2574");
		assert.equal(fields["เสร็จ"], "-");
		assert.equal(fields["ความคืบหน้า"], "อ่านฟีดแล้ว 3 จาก 9 ครั้ง");
	});

	it("says to load the page again while the run is unfinished, and not after", () => {
		const reload = /โหลดหน้านี้ใหม่/;
		assert.match(shown(run(), "2031-03-10 18:05:00").lines, reload);
		assert.match(shown(run(), "2031-03-11 10:00:00").lines, reload);
		const finished = run({ finishedAt: bangkok("2031-03-10 18:09:00") });
		assert.doesNotMatch(shown(finished, "2031-03-10 18:10:00").lines, reload);
		assert.doesNotMatch(shown(null, "2031-03-10 18:10:00").lines, reload);
	});

	it("gives the last error whole with its time, as a warning only while the run is stopped on it", () => {
		const banner = {
			type: "banner",
			title: "ข้อผิดพลาดล่าสุด",
			description: `${ERROR.message} (10 มี.ค. 2574 18:01 น.)`,
		};
		const stopped = run({ error: ERROR, waitUntil: bangkok("2031-03-10 18:07:00") });
		assert.deepEqual(shown(stopped, "2031-03-10 18:05:00").banners, [
			{ ...banner, variant: "alert" },
		]);
		assert.deepEqual(shown(run({ error: ERROR }), "2031-03-10 18:05:00").banners, [
			{ ...banner, variant: "default" },
		]);
	});
});

describe("the page's form", () => {
	it("asks for a start day and an end day, and says the most days and what the closed hours do", () => {
		const { form, lines } = shown(null, "2031-03-10 18:05:00");
		assert.deepEqual(form, {
			type: "form",
			fields: [
				{ type: "date_input", action_id: "from", label: "ตั้งแต่วันที่" },
				{ type: "date_input", action_id: "to", label: "ถึงวันที่" },
			],
			submit: { label: "ดึงจาก e-GP", action_id: "fetch" },
		});
		assert.match(lines, /ไม่เกิน 31 วัน/);
		assert.match(lines, /17:05 น\. ของวันเดียวกัน/);
	});

	it("says why a run was refused right above the form, and keeps the days that were picked", () => {
		const { blocks, form } = shown(null, "2031-03-10 18:05:00", {
			refusal: "วันที่สิ้นสุดอยู่ก่อนวันที่เริ่มต้น",
			from: "2031-03-05",
			to: "2031-03-04",
		});
		assert.deepEqual(blocks.at(-2), {
			type: "banner",
			variant: "error",
			title: "ยังไม่ได้เริ่มดึง",
			description: "วันที่สิ้นสุดอยู่ก่อนวันที่เริ่มต้น",
		});
		assert.equal(blocks.at(-1), form);
		assert.deepEqual(
			form?.fields.map((field) => field.initial_value),
			["2031-03-05", "2031-03-04"],
		);
	});

	it("answers a run that starts with when it begins", () => {
		assert.match(startedMessage(new Date(bangkok("2031-03-10 17:05:00"))), /ภายใน 1 นาที/);
		assert.match(startedMessage(new Date(bangkok("2031-03-10 12:00:00"))), /เวลา 17:05 น\./);
	});

	it("keeps no day that was left empty or is no text", () => {
		const { form } = shown(null, "2031-03-10 18:05:00", { refusal: "ไม่ครบ", from: "", to: 5 });
		assert.deepEqual(
			form?.fields.map((field) => "initial_value" in field),
			[false, false],
		);
	});
});
