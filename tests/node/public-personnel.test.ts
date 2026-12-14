// Leadership and Personnel (#61; spec #51 "Public reads" (About), `03` §5, GLOSSARY Personnel and
// Leadership).
//
// - Only Personnel with `public_visible` set appear. Off or unset, a person appears nowhere.
// - Leadership is the publicly visible Personnel that have a `leadership_order`, ascending, with
//   ties broken by name. An empty order means the person is not Leadership.
// - The Homepage's Leadership strip shows the first three of the Leadership, in that order and with
//   that tie rule, and fewer when fewer exist (Feature 008 #243; spec #239 "Leadership strip").
// - Personnel groups by `organizational_unit`. The units holding a visible leader come first, by
//   the lowest Leadership order among their people, ties by the unit's name in Thai order; the
//   other units follow in Thai order (#511, which replaces spec #51's Thai order for them). A
//   person without a unit comes in a last group of its own, a leader too. Inside a group the
//   leaders come first, ascending with ties by name, then everyone else by name.
// - A person is shown by their prefix and display name.
//
// Thai order puts a leading vowel by the consonant after it, so เกด comes before ขวัญ, which code
// point order reverses.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	homepageLeadership,
	leadership,
	personnelByUnit,
	shownName,
	type DirectoryData,
} from "../../src/lib/personnel-directory.ts";

/** A published Personnel entry as the query functions return it, visible unless told otherwise. */
function person(id: string, title: string, data: Partial<DirectoryData> = {}) {
	return { id, data: { title, public_visible: true, ...data } };
}

const ids = (entries: ReadonlyArray<{ id: string }>) => entries.map((entry) => entry.id);

describe("leadership", () => {
	it("lists the visible Personnel with a Leadership order, ascending, and leaves out the rest", () => {
		const entries = [
			person("deputy", "สมชาย", { leadership_order: 2 }),
			person("staff", "สมศรี"),
			person("chief", "สมหญิง", { leadership_order: 1 }),
			person("no-order", "สมปอง", { leadership_order: null }),
			person("third", "สมใจ", { leadership_order: 10 }),
		];

		assert.deepEqual(ids(leadership(entries)), ["chief", "deputy", "third"]);
	});

	it("breaks a tie in Leadership order by name in Thai order", () => {
		const entries = [
			person("khwan", "ขวัญ", { leadership_order: 2 }),
			person("chief", "สมหญิง", { leadership_order: 1 }),
			person("ked", "เกด", { leadership_order: 2 }),
		];

		assert.deepEqual(ids(leadership(entries)), ["chief", "ked", "khwan"]);
	});

	it("never lists a person whose public visibility is off or unset, whatever their order", () => {
		const entries = [
			person("hidden", "กมล", { leadership_order: 1, public_visible: false }),
			person("unset", "กาญจนา", { leadership_order: 1, public_visible: null }),
			person("chief", "สมหญิง", { leadership_order: 2 }),
		];

		assert.deepEqual(ids(leadership(entries)), ["chief"]);
	});
});

describe("homepageLeadership", () => {
	/** Leadership given last first, so the rule must order them: `count` people, orders 1 up. */
	const leaders = (count: number) =>
		Array.from({ length: count }, (_, index) =>
			person(`leader-${count - index}`, `สม${count - index}`, { leadership_order: count - index }),
		);

	it("shows everyone while the Leadership is three or fewer, in Leadership order", () => {
		assert.deepEqual(ids(homepageLeadership(leaders(0))), []);
		assert.deepEqual(ids(homepageLeadership(leaders(1))), ["leader-1"]);
		assert.deepEqual(ids(homepageLeadership(leaders(2))), ["leader-1", "leader-2"]);
		assert.deepEqual(ids(homepageLeadership(leaders(3))), ["leader-1", "leader-2", "leader-3"]);
	});

	it("shows the first three of four Leadership", () => {
		assert.deepEqual(ids(homepageLeadership(leaders(4))), ["leader-1", "leader-2", "leader-3"]);
	});

	it("breaks a tie for the third place by name in Thai order, as the Leadership page does", () => {
		const entries = [
			person("khwan", "ขวัญ", { leadership_order: 3 }),
			person("deputy", "สมชาย", { leadership_order: 2 }),
			person("ked", "เกด", { leadership_order: 3 }),
			person("chief", "สมหญิง", { leadership_order: 1 }),
		];

		assert.deepEqual(ids(homepageLeadership(entries)), ["chief", "deputy", "ked"]);
	});

	it("counts only the Leadership: staff and people out of public sight take no place", () => {
		const entries = [
			person("hidden", "กมล", { leadership_order: 1, public_visible: false }),
			person("staff", "กาญจนา"),
			...leaders(3),
		];

		assert.deepEqual(ids(homepageLeadership(entries)), ["leader-1", "leader-2", "leader-3"]);
	});
});

describe("personnelByUnit", () => {
	it("groups the visible Personnel by unit, the units without Leadership in Thai order, each by name in Thai order", () => {
		const entries = [
			person("a", "ขวัญ", { organizational_unit: "ขนส่ง" }),
			person("b", "เกด", { organizational_unit: "ขนส่ง" }),
			person("c", "สมชาย", { organizational_unit: "เกษตร" }),
			person("d", "อร", { organizational_unit: "คลัง" }),
			person("e", "กมล", { organizational_unit: "คลัง" }),
		];

		assert.deepEqual(
			personnelByUnit(entries).map(({ unit, people }) => [unit, ids(people)]),
			[
				["เกษตร", ["c"]],
				["ขนส่ง", ["b", "a"]],
				["คลัง", ["e", "d"]],
			],
		);
	});

	it("never lists a person whose public visibility is off or unset", () => {
		const entries = [
			person("shown", "สมชาย", { organizational_unit: "คลัง" }),
			person("hidden", "สมศรี", { organizational_unit: "คลัง", public_visible: false }),
			person("unset", "สมใจ", { organizational_unit: "เกษตร", public_visible: undefined }),
		];

		assert.deepEqual(
			personnelByUnit(entries).map(({ unit, people }) => [unit, ids(people)]),
			[["คลัง", ["shown"]]],
		);
	});

	it("puts the Personnel without a unit in a last group, and groups a unit written with spaces around it as one", () => {
		const entries = [
			person("blank", "สมชาย", { organizational_unit: "  " }),
			person("spaced", "เกด", { organizational_unit: " คลัง " }),
			person("none", "กมล"),
			person("plain", "ขวัญ", { organizational_unit: "คลัง" }),
		];

		assert.deepEqual(
			personnelByUnit(entries).map(({ unit, people }) => [unit, ids(people)]),
			[
				["คลัง", ["spaced", "plain"]],
				[undefined, ["none", "blank"]],
			],
		);
	});

	it("puts a unit holding a visible leader before every unit holding none, though Thai order puts it last", () => {
		const entries = [
			person("farmer", "สมชาย", { organizational_unit: "เกษตร" }),
			person("leader", "สมหญิง", { organizational_unit: "อนามัย", leadership_order: 7 }),
			person("clerk", "อร", { organizational_unit: "คลัง" }),
		];

		assert.deepEqual(
			personnelByUnit(entries).map(({ unit }) => unit),
			["อนามัย", "เกษตร", "คลัง"],
		);
	});

	it("orders the units holding Leadership by the lowest order among their people, not their first by name", () => {
		const entries = [
			person("first-of-health", "กมล", { organizational_unit: "อนามัย", leadership_order: 3 }),
			person("lowest-of-health", "อร", { organizational_unit: "อนามัย", leadership_order: 1 }),
			person("transport", "ขวัญ", { organizational_unit: "ขนส่ง", leadership_order: 2 }),
			person("staff", "สมชาย", { organizational_unit: "เกษตร" }),
		];

		assert.deepEqual(
			personnelByUnit(entries).map(({ unit }) => unit),
			["อนามัย", "ขนส่ง", "เกษตร"],
		);
	});

	it("puts the units whose lowest Leadership order is the same in Thai order of the unit's name", () => {
		const entries = [
			person("treasury", "กมล", { organizational_unit: "คลัง", leadership_order: 2 }),
			person("chief", "สมหญิง", { organizational_unit: "อนามัย", leadership_order: 1 }),
			person("farming", "อร", { organizational_unit: "เกษตร", leadership_order: 2 }),
			person("transport", "ขวัญ", { organizational_unit: "ขนส่ง", leadership_order: 2 }),
		];

		assert.deepEqual(
			personnelByUnit(entries).map(({ unit }) => unit),
			["อนามัย", "เกษตร", "ขนส่ง", "คลัง"],
		);
	});

	it("leaves a unit whose only leader is out of public sight among the units without Leadership, in Thai order", () => {
		const entries = [
			person("hidden-leader", "กมล", {
				organizational_unit: "อนามัย",
				leadership_order: 1,
				public_visible: false,
			}),
			person("health-staff", "อร", { organizational_unit: "อนามัย" }),
			person("farmer", "สมชาย", { organizational_unit: "เกษตร" }),
			person("leader", "ขวัญ", { organizational_unit: "คลัง", leadership_order: 2 }),
		];

		assert.deepEqual(
			personnelByUnit(entries).map(({ unit, people }) => [unit, ids(people)]),
			[
				["คลัง", ["leader"]],
				["เกษตร", ["farmer"]],
				["อนามัย", ["health-staff"]],
			],
		);
	});

	it("keeps the Personnel without a unit last, though one of them holds the first Leadership order", () => {
		const entries = [
			person("unitless-chief", "สมหญิง", { leadership_order: 1 }),
			person("farmer", "สมชาย", { organizational_unit: "เกษตร" }),
			person("leader", "ขวัญ", { organizational_unit: "คลัง", leadership_order: 2 }),
		];

		assert.deepEqual(
			personnelByUnit(entries).map(({ unit }) => unit),
			["คลัง", "เกษตร", undefined],
		);
	});

	it("lists a unit's leaders first, ascending with ties by name, then everyone else by name", () => {
		const entries = [
			person("staff-orn", "อร", { organizational_unit: "อนามัย" }),
			person("tie-khwan", "ขวัญ", { organizational_unit: "อนามัย", leadership_order: 5 }),
			person("staff-ked", "เกด", { organizational_unit: "อนามัย" }),
			person("first", "สมหญิง", { organizational_unit: "อนามัย", leadership_order: 2 }),
			person("second", "กมล", { organizational_unit: "อนามัย", leadership_order: 5 }),
			person("unitless-staff", "กาญจนา"),
			person("unitless-leader", "อุษา", { leadership_order: 4 }),
		];

		assert.deepEqual(
			personnelByUnit(entries).map(({ unit, people }) => [unit, ids(people)]),
			[
				["อนามัย", ["first", "second", "tie-khwan", "staff-ked", "staff-orn"]],
				[undefined, ["unitless-leader", "unitless-staff"]],
			],
		);
	});
});

describe("shownName", () => {
	it("puts the prefix before the display name, as Thai writes it", () => {
		assert.equal(shownName({ title: "สมชาย ใจดี", prefix: "นาย" }), "นายสมชาย ใจดี");
	});

	it("keeps the prefix when the display name starts with the same letters", () => {
		assert.equal(shownName({ title: "นางนวล ใจดี", prefix: "นาง" }), "นางนางนวล ใจดี");
	});

	it("shows the display name alone when it has no prefix", () => {
		assert.equal(shownName({ title: "สมชาย ใจดี" }), "สมชาย ใจดี");
		assert.equal(shownName({ title: "สมชาย ใจดี", prefix: " " }), "สมชาย ใจดี");
	});
});
