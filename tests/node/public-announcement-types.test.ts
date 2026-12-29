// The Announcements list by type (Feature 021 #702; spec #692 "New rules" 2): the type an address
// names, the Announcements of a type, the types the chips offer, and a view's address.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	announcementListPath,
	namedType,
	ofType,
	offeredTypes,
} from "../../src/lib/announcement-types.ts";

const RECRUITMENT = { slug: "recruitment", label: "รับสมัครงาน" };
const PROCUREMENT = { slug: "procurement", label: "จัดซื้อจัดจ้าง" };
const GENERAL = { slug: "general", label: "ประกาศทั่วไป" };

/** An Announcement called `id` that carries `types`, as the query functions give it. */
const announcement = (id: string, ...types: { slug: string; label: string }[]) => ({
	id,
	data: { terms: { announcement_type: types, topic: [{ slug: "vaccine", label: "วัคซีน" }] } },
});
const bare = { id: "bare", data: {} };
const idsOf = (entries: { id: string }[]) => entries.map(({ id }) => id);

const listed = [
	announcement("a", RECRUITMENT),
	announcement("b", GENERAL),
	announcement("c", PROCUREMENT, RECRUITMENT),
	bare,
	announcement("d", RECRUITMENT),
];

describe("the type an address names", () => {
	it("is its value, without the spaces around it", () => {
		assert.equal(namedType("recruitment"), "recruitment");
		assert.equal(namedType(" recruitment "), "recruitment");
	});

	it("is none without the parameter, with an empty one and with spaces alone", () => {
		for (const value of [null, "", "  "]) assert.equal(namedType(value), "");
	});
});

describe("the Announcements of a type", () => {
	it("are those that carry it, in the list's order, whichever of their types it is", () => {
		assert.deepEqual(idsOf(ofType(listed, "recruitment")), ["a", "c", "d"]);
		assert.deepEqual(idsOf(ofType(listed, "procurement")), ["c"]);
	});

	it("are none for a slug no Announcement carries, a type's label and another taxonomy's slug", () => {
		for (const type of ["no-such-type", "รับสมัครงาน", "vaccine"]) {
			assert.deepEqual(ofType(listed, type), [], type);
		}
	});

	it("are all of them, one without a type too, when no type is named", () => {
		assert.deepEqual(idsOf(ofType(listed, "")), ["a", "b", "c", "bare", "d"]);
	});
});

describe("the types the chips offer", () => {
	it("are those an Announcement carries, each once, by name in Thai order", () => {
		assert.deepEqual(offeredTypes(listed), [PROCUREMENT, GENERAL, RECRUITMENT]);
	});

	it("hold every type of an Announcement that carries two, not its first alone", () => {
		assert.deepEqual(offeredTypes([announcement("a", PROCUREMENT, RECRUITMENT)]), [
			PROCUREMENT,
			RECRUITMENT,
		]);
	});

	it("order a name by its first consonant, not by a vowel written before it", () => {
		const leading = { slug: "leading", label: "เกณฑ์" };
		const later = { slug: "later", label: "ขาย" };
		assert.deepEqual(offeredTypes([announcement("a", later), announcement("b", leading)]), [
			leading,
			later,
		]);
	});

	it("are none when no Announcement carries a type", () => {
		assert.deepEqual(offeredTypes([bare, announcement("untyped")]), []);
		assert.deepEqual(offeredTypes([]), []);
	});
});

describe("a view's address", () => {
	it("is the list's own without a type, and carries the type's slug with one, encoded", () => {
		assert.equal(announcementListPath(), "/announcements");
		assert.equal(announcementListPath(""), "/announcements");
		assert.equal(announcementListPath("procurement"), "/announcements?type=procurement");
		assert.equal(announcementListPath("a&page=2"), "/announcements?type=a%26page%3D2");
	});
});
