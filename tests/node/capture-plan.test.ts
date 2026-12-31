// scripts/capture-plan.ts: the screenshots each target of scripts/capture-screenshots.mjs takes,
// and the files another source already took into the folder (#346 retro: two fixture modules named
// a capture health-service-inactive, and the second overwrote the first).

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FORM_FILLINGS, clashes, onlyNamed, planShots } from "../../scripts/capture-plan.ts";

const files = (targets: string[]) => planShots(targets).map(({ file, target }) => [file, target]);

describe("the screenshots a target takes", () => {
	it("takes a named page at one width as one full-page file, and a selector as a close-up", () => {
		assert.deepEqual(files(["services-375=/services@375", "x=/@1440>header"]), [
			["services-375.png", "/services@375"],
			["x.png", "/@1440>header"],
		]);
	});

	it("takes a page at one width with its text at 200 %, named so when the target names no file", () => {
		assert.deepEqual(files(["x-large=/services@320:200%", "/services@320:200%"]), [
			["x-large.png", "/services@320:200%"],
			["services-large-320.png", "/services@320:200%"],
		]);
		const [large, usual] = planShots(["/services@320:200%", "/services@320"]);
		assert.deepEqual([large.large, large.viewport.width, usual.large], [true, 320, false]);
	});

	it("takes a page without a width at the three widths, the first target's mobile ones with its menu open too", () => {
		const shots = planShots(["/news/a", "/about"]);
		assert.deepEqual(
			shots.map(({ file, menu }) => [file, menu?.file]),
			[
				["news-a-desktop.png", undefined],
				["news-a-375.png", "news-a-375-menu.png"],
				["news-a-320.png", "news-a-320-menu.png"],
				["about-desktop.png", undefined],
				["about-375.png", undefined],
				["about-320.png", undefined],
			],
		);
		assert.equal(shots[1].menu!.target, "/news/a@375 menu open");
	});

	it("records a click after the path, and names a bare path at one width by its stem and width", () => {
		assert.deepEqual(files(["/ita@375!ปี 2569"]), [["ita-375.png", "/ita@375!ปี 2569"]]);
	});
});

describe("a form sent before the capture", () => {
	// A state only a POST reaches, such as the Feedback page's refused and sent states, is captured
	// by filling and sending the real form on the runtime's origin: a saved page opened from file://
	// loads no web font (#513 retro).
	it("reads ~name after the path as a named filling, kept in the target, at one width and at three", () => {
		const [one] = planShots(["sent=/contact/feedback~feedback-complete@375"]);
		assert.deepEqual(
			[one.file, one.target, one.path, one.form],
			[
				"sent.png",
				"/contact/feedback~feedback-complete@375",
				"/contact/feedback",
				FORM_FILLINGS["feedback-complete"],
			],
		);
		assert.deepEqual(files(["refused=/contact/feedback~feedback-refused"]), [
			["refused-desktop.png", "/contact/feedback~feedback-refused@1440"],
			["refused-375.png", "/contact/feedback~feedback-refused@375"],
			["refused-320.png", "/contact/feedback~feedback-refused@320"],
		]);
		assert.equal(planShots(["/contact/feedback"])[0].form, undefined);
	});

	it("refuses a filling it does not know, naming the ones it has", () => {
		assert.throws(() => planShots(["x=/contact/feedback~nothing@375"]), {
			message:
				"capture-plan: no form filling named nothing; there are feedback-refused, feedback-complete",
		});
	});

	it("fills the Feedback form refused, and complete with synthetic values", () => {
		assert.deepEqual(FORM_FILLINGS, {
			"feedback-refused": {
				fields: [
					["#feedback-details", "   "],
					["#feedback-email", "ไม่ใช่อีเมล"],
				],
				submit: "ส่งเรื่อง",
			},
			"feedback-complete": {
				radio: "เสนอแนะ",
				fields: [
					["#feedback-details", "[ตัวอย่าง] ข้อความทดสอบสำหรับภาพหลักฐาน"],
					["#feedback-name", "ผู้ทดสอบ ตัวอย่าง"],
					["#feedback-telephone", "080-000-0000"],
					["#feedback-email", "tester@example.invalid"],
				],
				submit: "ส่งเรื่อง",
			},
		});
	});
});

describe("the files another source took", () => {
	const takenBy = new Map([
		["health-service-inactive-1440.png", "scripts/screenshot-fixtures/lists-by-count.ts"],
		["news-a-375-menu.png", "capture-screenshots.mjs"],
	]);
	const inactive = ["health-service-inactive-1440=/health-services/shot-b@1440"];

	it("names a file another module took, with that module", () => {
		assert.deepEqual(
			clashes(planShots(inactive), takenBy, "scripts/screenshot-fixtures/health-service-page.ts"),
			[
				{
					file: "health-service-inactive-1440.png",
					takenBy: "scripts/screenshot-fixtures/lists-by-count.ts",
				},
			],
		);
	});

	it("passes the same module taken again, whose synthetic page has a new path", () => {
		assert.deepEqual(
			clashes(planShots(inactive), takenBy, "scripts/screenshot-fixtures/lists-by-count.ts"),
			[],
		);
	});

	it("passes a file no source took, such as a before image copied in", () => {
		assert.deepEqual(clashes(planShots(["home-1440=/@1440"]), takenBy, "x.ts"), []);
	});

	it("reads a menu's file too", () => {
		assert.deepEqual(
			clashes(planShots(["/news/a"]), takenBy, "x.ts").map(({ file }) => file),
			["news-a-375-menu.png"],
		);
	});
});

describe("a fixtures module's captures under --only (#346 retro)", () => {
	const captures = [
		"/health/reports@1440",
		{ name: "health-reports-list-4-1440", path: "/health/reports@1440" },
		{ name: "health-report-file-gone-1440", path: "/health/reports/shot-a@1440" },
		{ name: "health-report-file-gone-375", path: "/health/reports/shot-a@375" },
	];

	it("keeps the named captures whose name starts with the prefix, in order", () => {
		assert.deepEqual(
			onlyNamed(captures, "health-report-file-gone").map((page) =>
				typeof page === "string" ? page : page.name,
			),
			["health-report-file-gone-1440", "health-report-file-gone-375"],
		);
	});

	it("keeps every capture without a prefix", () => {
		assert.equal(onlyNamed(captures, undefined), captures);
	});

	it("stops on a prefix no capture's name starts with, naming the names there are", () => {
		assert.throws(
			() => onlyNamed(captures, "health-service"),
			/no capture's name starts with health-service: health-reports-list-4-1440, health-report-file-gone-1440, health-report-file-gone-375/,
		);
	});
});
