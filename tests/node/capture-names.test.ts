// The names the fixtures modules give their pictures (#706 retro). scripts/capture-screenshots.mjs
// refuses a picture that another module took into the folder, but only when the second module
// runs, which for a ticket is its last round: two modules' "health-service-bare" cost a commit and
// a promotion there. So no two modules write the same name.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

const FOLDER = new URL("../../scripts/screenshot-fixtures/", import.meta.url);

/** A name as a module writes it: `atWidths("x"`, `name: "x"`, `name: \`x-${…}`, `["x", …]`. */
const NAME = /(?:atWidths\(\s*|\bname: |^\s*\[)["`]([a-z0-9]+(?:-[a-z0-9]+)*)(?:["`]|-\$\{)/gm;

const namesIn = (source: string) => new Set([...source.matchAll(NAME)].map((match) => match[1]));

describe("the pictures' names", () => {
	it("are read in each form a module writes them", () => {
		assert.deepEqual(
			[
				...namesIn(
					[
						'\treturn [...atWidths("one-list", "/one"), ...atWidths(',
						'\t\t\t"two-list", "/two")];',
						'\t\t{ name: "three", path: "/three" },',
						"\t\tname: `four-open-${width}`,",
						'\t\t["five-bare", bare],',
						'\t\tname: "[ตัวอย่าง] คนหนึ่ง",',
					].join("\n"),
				),
			],
			["one-list", "two-list", "three", "four-open", "five-bare"],
		);
	});

	it("are each written by one module", () => {
		const modules = new Map<string, string[]>();
		for (const file of readdirSync(FOLDER)) {
			for (const name of namesIn(readFileSync(new URL(file, FOLDER), "utf8"))) {
				modules.set(name, [...(modules.get(name) ?? []), file]);
			}
		}
		assert.ok(modules.size > 50, `${modules.size} names read`);
		assert.deepEqual(
			[...modules].filter(([, files]) => files.length > 1),
			[],
		);
	});
});
