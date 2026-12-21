// Parsed JSON for the node tests that read a field of it (package.json, the seed, a command's or
// a log's JSON line): each value is narrowed from `unknown`, so a test fails on the spot when the
// text holds another shape, rather than reading a member of `any` (#626).

import assert from "node:assert/strict";

/** A JSON object: not null and not an array. */
export type JsonObject = Record<string, unknown>;

/** Whether `value` is a JSON object. */
function isJsonObject(value: unknown): value is JsonObject {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** `text` parsed, which holds a JSON object. */
export function parseObject(text: string): JsonObject {
	const value: unknown = JSON.parse(text);
	assert.ok(isJsonObject(value), "the text holds a JSON object");
	return value;
}

/** The member `key` of `object`, a JSON object. */
export function objectAt(object: JsonObject, key: string): JsonObject {
	const value = object[key];
	assert.ok(isJsonObject(value), `${key} is a JSON object`);
	return value;
}

/** The member `key` of `object`, a list of JSON objects. */
export function objectsAt(object: JsonObject, key: string): JsonObject[] {
	const value = object[key];
	assert.ok(Array.isArray(value) && value.every(isJsonObject), `${key} is a list of JSON objects`);
	return value;
}

/** The member `key` of `object`, a JSON object whose values are all strings. */
export function stringsAt(object: JsonObject, key: string): Record<string, string> {
	const value = objectAt(object, key);
	const strings: Record<string, string> = {};
	for (const [name, item] of Object.entries(value)) {
		assert.ok(typeof item === "string", `${key}.${name} is a string`);
		strings[name] = item;
	}
	return strings;
}

/** The member `key` of `object`, a string. */
export function stringAt(object: JsonObject, key: string): string {
	const value = object[key];
	assert.ok(typeof value === "string", `${key} is a string`);
	return value;
}
