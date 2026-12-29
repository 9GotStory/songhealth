// The Announcements list by type (Feature 021 #702; spec #692 "New rules" 2): the type an address
// names, the Announcements of a type, the types the chips offer, and a view's address; the
// Homepage's two groups (Feature 021 #703; spec #692 "New rules" 1); and the others of its type at
// the foot of an Announcement's page (Feature 021 #704; spec #692 "New rules" 4).

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	announcementListPath,
	homepageGroups,
	namedType,
	ofType,
	offeredTypes,
	othersOfItsType,
} from "../../src/lib/announcement-types.ts";

const RECRUITMENT = { slug: "recruitment", label: "รับสมัครงาน" };
const PROCUREMENT = { slug: "procurement", label: "จัดซื้อจัดจ้าง" };
const GENERAL = { slug: "general", label: "ประกาศทั่วไป" };

interface Entry {
	id: string;
	data: { id: string; terms?: Record<string, { slug: string; label: string }[]> };
}

/** An Announcement called `id` that carries `types`, as the query functions give it. */
const announcement = (id: string, ...types: { slug: string; label: string }[]): Entry => ({
	id,
	data: {
		id: `db-${id}`,
		terms: { announcement_type: types, topic: [{ slug: "vaccine", label: "วัคซีน" }] },
	},
});
const bare: Entry = { id: "bare", data: { id: "db-bare" } };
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

describe("the Homepage's two groups", () => {
	/** The ids of each group of `entries`, with the entry whose id is `featured` in the hero. */
	const groupsOf = (entries: readonly Entry[], featured?: string) => {
		const { others, procurement } = homepageGroups(entries, featured && `db-${featured}`);
		return { others: idsOf(others), procurement: idsOf(procurement) };
	};

	it("are procurement, and every other category with those that have none", () => {
		const later = { slug: "added-later", label: "จัดซื้อจัดจ้าง" };
		assert.deepEqual(
			groupsOf([
				announcement("recruitment", RECRUITMENT),
				announcement("procurement", PROCUREMENT),
				bare,
			]),
			{ others: ["recruitment", "bare"], procurement: ["procurement"] },
		);
		assert.deepEqual(
			groupsOf([announcement("general", GENERAL), announcement("later", later)]),
			{ others: ["general", "later"], procurement: [] },
			"known by the slug, not by the label",
		);
	});

	it("take an Announcement of two categories by its first", () => {
		assert.deepEqual(
			groupsOf([
				announcement("first", PROCUREMENT, GENERAL),
				announcement("second", GENERAL, PROCUREMENT),
			]),
			{ others: ["second"], procurement: ["first"] },
		);
	});

	it("show the first three of each, in the order they came in", () => {
		assert.deepEqual(
			groupsOf([
				announcement("p1", PROCUREMENT),
				announcement("p3", PROCUREMENT),
				announcement("p2", PROCUREMENT),
				announcement("p4", PROCUREMENT),
				announcement("p5", PROCUREMENT),
				announcement("o2", GENERAL),
				announcement("o1", RECRUITMENT),
				announcement("o3"),
				announcement("o4", GENERAL),
			]),
			{ others: ["o2", "o1", "o3"], procurement: ["p1", "p3", "p2"] },
		);
	});

	it("leave the Featured Announcement out before the three are counted", () => {
		const entries = [
			announcement("p1", PROCUREMENT),
			announcement("o1", GENERAL),
			announcement("p2", PROCUREMENT),
			announcement("o2"),
			announcement("p3", PROCUREMENT),
			announcement("o3", RECRUITMENT),
			announcement("p4", PROCUREMENT),
			announcement("o4", GENERAL),
		];
		assert.deepEqual(groupsOf(entries, "p2"), {
			others: ["o1", "o2", "o3"],
			procurement: ["p1", "p3", "p4"],
		});
		assert.deepEqual(groupsOf(entries, "o1"), {
			others: ["o2", "o3", "o4"],
			procurement: ["p1", "p2", "p3"],
		});
	});

	it("are empty where no Announcement belongs, one alone and both", () => {
		assert.deepEqual(groupsOf([announcement("p", PROCUREMENT)]), {
			others: [],
			procurement: ["p"],
		});
		assert.deepEqual(groupsOf([bare]), { others: ["bare"], procurement: [] });
		assert.deepEqual(groupsOf([announcement("p", PROCUREMENT)], "p"), {
			others: [],
			procurement: [],
		});
		assert.deepEqual(groupsOf([]), { others: [], procurement: [] });
	});
});

describe("the others of its type at the foot of an Announcement's page", () => {
	const own = announcement("own", RECRUITMENT);

	it("are the first three that carry its type, in the list's order", () => {
		assert.deepEqual(
			idsOf(
				othersOfItsType(
					[
						announcement("r3", RECRUITMENT),
						announcement("g1", GENERAL),
						announcement("r1", RECRUITMENT),
						bare,
						announcement("r4", RECRUITMENT),
						announcement("r2", RECRUITMENT),
						own,
					],
					own,
				),
			),
			["r3", "r1", "r4"],
		);
	});

	it("leave the page's own out before the three are counted, wherever it stands", () => {
		const others = ["r1", "r2", "r3", "r4"].map((id) => announcement(id, RECRUITMENT));
		for (const place of [0, 1, 2, 3, 4]) {
			assert.deepEqual(
				idsOf(othersOfItsType(others.toSpliced(place, 0, own), own)),
				["r1", "r2", "r3"],
				`the page's own at ${place}`,
			);
		}
	});

	it("know the page's own by its database id, not by its address", () => {
		const draft = { ...announcement("own", RECRUITMENT), id: "another-address" };
		assert.deepEqual(othersOfItsType([own], draft), []);
	});

	it("follow the first type of a page that has two, and take one that has the type second", () => {
		const two = announcement("own", PROCUREMENT, RECRUITMENT);
		assert.deepEqual(
			idsOf(
				othersOfItsType(
					[
						announcement("r", RECRUITMENT),
						announcement("second", GENERAL, PROCUREMENT),
						announcement("p", PROCUREMENT),
					],
					two,
				),
			),
			["second", "p"],
		);
	});

	it("are none for a page without a type, with terms of another taxonomy or none at all", () => {
		const others = [announcement("untyped"), bare, announcement("r", RECRUITMENT)];
		assert.deepEqual(othersOfItsType(others, announcement("own")), []);
		assert.deepEqual(othersOfItsType(others, { id: "own", data: { id: "db-own" } }), []);
	});

	it("are none when no other of the type is published", () => {
		assert.deepEqual(othersOfItsType([own, announcement("g", GENERAL)], own), []);
		assert.deepEqual(othersOfItsType([], own), []);
	});
});
