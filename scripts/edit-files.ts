// Edits several files in one step, checking every replacement before it writes any file (#681
// retro; scripts/edit-files/plan.ts):
//
//   node scripts/edit-files.ts <edits.json>
//
// The JSON file is an object, each path to its pairs: `{ "<path>": [["<text the file holds
// once>", "<its replacement>"], ...] }`. A path is read from the folder the command runs in.
// Prints each file with its count of replacements; a text that is not found once is named with
// its file and pair, nothing is written, and the command exits 1.

import { readFileSync, writeFileSync } from "node:fs";

import { planEdits, type Edits } from "./edit-files/plan.ts";

const [file] = process.argv.slice(2);
if (file === undefined) {
	console.error("usage: node scripts/edit-files.ts <edits.json>");
	process.exit(2);
}

const edits = JSON.parse(readFileSync(file, "utf8")) as Edits;
const texts: Record<string, string> = {};
for (const path of Object.keys(edits)) {
	try {
		texts[path] = readFileSync(path, "utf8");
	} catch {
		// The plan names a file that cannot be read.
	}
}

const plan = planEdits(texts, edits);
if ("refusals" in plan) {
	for (const refusal of plan.refusals) console.error(refusal);
	console.error("nothing written");
	process.exit(1);
}
for (const [path, text] of Object.entries(plan.texts)) {
	writeFileSync(path, text);
	console.log(`${path}: ${edits[path].length} replacements`);
}
