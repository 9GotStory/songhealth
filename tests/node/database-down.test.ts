// What scripts/database-down.ts counts as the 500 page shown while the database is down (#716
// retro), by the answers the built image gave before and after astro.config.mjs turned streaming
// off.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { backFault, downFault } from "../../scripts/database-down/plan.ts";

const PAGE =
	'<!doctype html><html lang="th"><body><h1 class="x"><span>เว็บไซต์ขัดข้องชั่วคราว</span></h1></body></html>\n';

describe("an address read while the database is down", () => {
	it("is right with status 500 and the 500 page whole", () => {
		assert.equal(downFault({ status: 500, body: PAGE }), undefined);
	});

	it("is a fault with another status, another page, a page cut off and no answer", () => {
		for (const [reading, fault] of [
			[{ status: 200, body: PAGE }, "answered 200"],
			[{ status: 404, body: PAGE }, "answered 404"],
			[{ status: 500, body: "" }, "an empty answer"],
			[{ status: 500, body: "<html><h1>ระบบค้นหาขัดข้องชั่วคราว</h1></html>" }, "not the 500 page"],
			[{ status: 500, body: "<html><p>เว็บไซต์ขัดข้องชั่วคราว</p></html>" }, "not the 500 page"],
			[{ status: 500, body: PAGE.replace("</html>", "") }, "cut off before its end"],
			[{ error: "terminated" }, "no whole answer: terminated"],
		] as const) {
			assert.equal(downFault(reading), fault);
		}
	});
});

describe("an address read once the database is back", () => {
	it("is right with status 200 alone", () => {
		assert.equal(backFault({ status: 200, body: "" }), undefined);
		assert.equal(backFault({ status: 500, body: PAGE }), "answered 500");
		assert.equal(backFault({ error: "timeout" }), "no whole answer: timeout");
	});
});
