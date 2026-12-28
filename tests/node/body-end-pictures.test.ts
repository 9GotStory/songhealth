// Which pictures of a News body leave its text for "ภาพเพิ่มเติม" (Feature 021 #699; Product Owner,
// 2026-12-28: #699 comment 8145570671, item 1): the image and gallery blocks at its end, with no
// text after them.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { splitEndPictures } from "../../src/lib/body-pictures.ts";

const text = (words: string) => ({
	_type: "block",
	_key: `t-${words}`,
	children: [{ _type: "span", text: words }],
});
const image = (name: string, more: Record<string, unknown> = {}) => ({
	_type: "image",
	_key: `i-${name}`,
	asset: { _ref: name },
	...more,
});
const gallery = (...names: string[]) => ({
	_type: "gallery",
	_key: `g-${names.join("-")}`,
	images: names.map((name) => image(name)),
});
const refsOf = (pictures: { asset?: { _ref?: string } }[]) =>
	pictures.map(({ asset }) => asset?._ref);

describe("the pictures at the end of a body", () => {
	it("leave the text, in their order, an image block and each picture of a gallery alike", () => {
		const words = text("เรื่อง");
		const { text: kept, pictures } = splitEndPictures([
			words,
			image("a"),
			gallery("b", "c"),
			image("d"),
		]);
		assert.deepEqual(kept, [words]);
		assert.deepEqual(refsOf(pictures), ["a", "b", "c", "d"]);
	});

	it("are all of a body that holds pictures alone, which leaves no text", () => {
		const { text: kept, pictures } = splitEndPictures([image("a"), image("b")]);
		assert.deepEqual(kept, []);
		assert.deepEqual(refsOf(pictures), ["a", "b"]);
	});

	it("do not count one with text after it: it stays where staff put it", () => {
		const body = [image("a"), text("หนึ่ง"), gallery("b"), text("สอง")];
		assert.deepEqual(splitEndPictures(body), { text: body, pictures: [] });
		const { text: kept, pictures } = splitEndPictures([...body, image("c")]);
		assert.deepEqual(kept, body);
		assert.deepEqual(refsOf(pictures), ["c"]);
	});

	it("are found over an empty paragraph after or between them, which goes with them", () => {
		const words = text("เรื่อง");
		const { text: kept, pictures } = splitEndPictures([
			words,
			text(""),
			image("a"),
			text(" \n"),
			image("b"),
			{ _type: "block", _key: "bare" },
		]);
		assert.deepEqual(kept, [words]);
		assert.deepEqual(refsOf(pictures), ["a", "b"]);
	});

	it("stop at any other block, such as a table, a video or a line", () => {
		for (const _type of ["table", "embed", "break"]) {
			const other = { _type, _key: _type };
			const { text: kept, pictures } = splitEndPictures([image("a"), other, image("b")]);
			assert.deepEqual(kept, [image("a"), other], _type);
			assert.deepEqual(refsOf(pictures), ["b"], _type);
		}
	});

	it("stop at a picture staff gave a link, which stays in the text and keeps it", () => {
		// The Admin saves an object, and an import can leave the address alone.
		for (const link of [{ href: "https://example.org/" }, "https://example.org/"]) {
			const linked = image("a", { link });
			const { text: kept, pictures } = splitEndPictures([linked, image("b")]);
			assert.deepEqual(kept, [linked]);
			assert.deepEqual(refsOf(pictures), ["b"]);
			const held = [image("b"), linked];
			assert.deepEqual(splitEndPictures(held), { text: held, pictures: [] }, "one before it");
		}
		assert.deepEqual(
			refsOf(splitEndPictures([image("a", { link: { href: " " } })]).pictures),
			["a"],
			"a link without an address is none",
		);
	});

	it("are none, and the text is as stored, in a body without one or with nothing", () => {
		const body = [text("เรื่อง"), text("")];
		assert.deepEqual(splitEndPictures(body), { text: body, pictures: [] });
		assert.deepEqual(splitEndPictures([]), { text: [], pictures: [] });
		assert.deepEqual(
			splitEndPictures([text(""), text(" ")]),
			{ text: [], pictures: [] },
			"empty paragraphs alone",
		);
		const bare = [text("เรื่อง"), { _type: "gallery", _key: "none" }];
		assert.deepEqual(splitEndPictures(bare).pictures, [], "a gallery without pictures");
		assert.deepEqual(
			splitEndPictures([...bare, image("a")]),
			{ text: [text("เรื่อง")], pictures: [image("a")] },
			"a gallery without pictures before one",
		);
	});
});
