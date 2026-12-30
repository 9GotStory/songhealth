// Edits several files in one step, checking every replacement before it writes any file (#681
// retro; scripts/edit-files/plan.ts):
//
//   node scripts/edit-files.ts <edits.mjs | edits.json>
//
// The edits are an object, each path to its pairs: `{ "<path>": [["<text the file holds once>",
// "<its replacement>"], ...] }`, in a JSON file or as a module's default export (#706 retro: 23 of
// 30 JSON files were written by a program of their own, for a text's tabs and line ends). In a
// module a text goes in String.raw`…`, where only a backtick and ${ need care. A path is read from
// the folder the command runs in, and is named once: of a key held twice the last is kept. Prints
// each file with its count of replacements and exits 0. A pair that is not two texts, a text that
// is not found once, and a file that cannot be read or written are each named; then nothing is
// written, and the command exits 1.

import { accessSync, constants, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { planEdits, type Edits } from "./edit-files/plan.ts";

const [file] = process.argv.slice(2);
if (file === undefined) {
	console.error("usage: node scripts/edit-files.ts <edits.mjs | edits.json>");
	process.exit(2);
}

/** Say why the edit cannot be made, and end without a file written. */
function refuse(reasons: string[]): never {
	for (const reason of reasons) console.error(reason);
	console.error("nothing written");
	process.exit(1);
}

const edits: unknown = file.endsWith(".mjs")
	? ((await import(pathToFileURL(resolve(file)).href)) as { default: unknown }).default
	: JSON.parse(readFileSync(file, "utf8"));
const texts: Record<string, string> = {};
for (const path of typeof edits === "object" && edits !== null ? Object.keys(edits) : []) {
	try {
		texts[path] = readFileSync(path, "utf8");
	} catch {
		// The plan names a file whose text it was not given.
	}
}

const plan = planEdits(texts, edits);
if ("refusals" in plan) refuse(plan.refusals);

const written = Object.entries(plan.texts);
const closed = written.flatMap(([path]) => {
	try {
		accessSync(path, constants.W_OK);
		return [];
	} catch {
		return [`${path}: the file cannot be written`];
	}
});
if (closed.length > 0) refuse(closed);

for (const [path, text] of written) {
	writeFileSync(path, text);
	console.log(`${path}: ${(edits as Edits)[path].length} replacements`);
}
