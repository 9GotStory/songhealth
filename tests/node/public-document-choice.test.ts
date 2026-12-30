// What the Documents pages choose to show (#705; spec #692 "New rules" 4 and 6).
//
// - A Document's page ends with the first three others of its Document Type and its fiscal year, in
//   the list's order. The page's own, known by its database id, is left out before they are
//   counted. One without a type or without a year has none.
// - The list's filter form holds only the fields that have a value to offer.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	fieldsWithValues,
	othersOfTypeAndYear,
	typeAndYear,
} from "../../src/lib/document-choice.ts";

const PLAN = { slug: "plan", label: "แผนงาน" };
const ORDER = { slug: "order", label: "คำสั่ง" };

const document = (id: string, types = [PLAN], fiscal_year: number | null | undefined = 2570) => ({
	id: `slug-of-${id}`,
	data: { id, fiscal_year, terms: { document_type: types } },
});
const ids = (documents: { data: { id: string } }[]) => documents.map(({ data }) => data.id);

describe("othersOfTypeAndYear", () => {
	const own = document("own");

	it("takes the first three of the same type and year in the order they came in", () => {
		const listed = ["d", "a", "c", "b"].map((id) => document(id));
		assert.deepEqual(ids(othersOfTypeAndYear(listed, own)), ["d", "a", "c"]);
	});

	it("leaves the page's own out before the three are counted, wherever it stands", () => {
		const [a, b, c, d] = ["a", "b", "c", "d"].map((id) => document(id));
		for (const listed of [
			[own, a, b, c, d],
			[a, own, b, c, d],
			[a, b, c, own, d],
		]) {
			assert.deepEqual(ids(othersOfTypeAndYear(listed, own)), ["a", "b", "c"]);
		}
	});

	it("knows the page's own by its database id, not by its slug", () => {
		const twin = { ...document("other"), id: own.id };
		assert.deepEqual(ids(othersOfTypeAndYear([own, twin], own)), ["other"]);
	});

	it("leaves out another type of the same year, and another year of the same type", () => {
		const listed = [document("type", [ORDER]), document("year", [PLAN], 2569), document("both")];
		assert.deepEqual(ids(othersOfTypeAndYear(listed, own)), ["both"]);
	});

	it("goes by the first type of a page's own with several, and takes one that carries it among others", () => {
		const several = document("own", [PLAN, ORDER]);
		const listed = [document("order", [ORDER]), document("mixed", [ORDER, PLAN])];
		assert.deepEqual(ids(othersOfTypeAndYear(listed, several)), ["mixed"]);
	});

	it("has none without a type", () => {
		const listed = [document("a", []), document("b")];
		assert.deepEqual(othersOfTypeAndYear(listed, document("own", [])), []);
		assert.deepEqual(othersOfTypeAndYear(listed, { data: { id: "own", fiscal_year: 2570 } }), []);
	});

	it("has none without a fiscal year", () => {
		for (const year of [undefined, null]) {
			const listed = [document("a", [PLAN], year), document("b")];
			const yearless = { data: { id: "own", fiscal_year: year, terms: { document_type: [PLAN] } } };
			assert.deepEqual(othersOfTypeAndYear(listed, yearless), []);
		}
	});

	it("is empty when no other exists", () => {
		assert.deepEqual(othersOfTypeAndYear([own], own), []);
		assert.deepEqual(othersOfTypeAndYear([], own), []);
	});
});

describe("typeAndYear", () => {
	it("gives the first type and the year, and nothing without both", () => {
		assert.deepEqual(typeAndYear(document("own", [ORDER, PLAN])), { type: ORDER, year: 2570 });
		assert.equal(typeAndYear(document("own", [])), undefined);
		assert.equal(typeAndYear(document("own", [PLAN], null)), undefined);
	});

	it("takes a year from 1 to 9999, as the list's filter does, and no other", () => {
		const years = [-1, 0, 1, 9999, 10_000, 25_690];
		const taken = years.filter((year) => typeAndYear(document("own", [PLAN], year)));
		assert.deepEqual(taken, [1, 9999]);
	});
});

describe("fieldsWithValues", () => {
	const field = (name: string, ...values: string[]) => ({
		name,
		options: values.map((value) => ({ value, label: value })),
	});

	it("keeps the fields that have a value to offer, in their order", () => {
		const [type, topic, year] = [field("type", "plan"), field("topic"), field("year", "2570")];
		assert.deepEqual(fieldsWithValues([type, topic, year]), [type, year]);
		const carried = field("topic", "vaccine");
		assert.deepEqual(fieldsWithValues([type, carried, year]), [type, carried, year]);
	});

	it("leaves out a type or a year with no value too, down to no field at all", () => {
		assert.deepEqual(fieldsWithValues([field("type"), field("topic"), field("year", "2570")]), [
			field("year", "2570"),
		]);
		assert.deepEqual(fieldsWithValues([field("type"), field("topic"), field("year")]), []);
	});
});
