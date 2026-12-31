// Each place a document names a word, with the words around it, to find the sentences a change made
// false (CODING_STANDARDS "Documents").
//
//   node scripts/document-mentions.ts [--before <heading's start>] <document> <word>...
//
// It prints the line, the heading it stands under and some 110 characters on each side, however
// long the line is (#710 retro: rows of docs/design/DESIGN.md §7.1 run to 2,000 characters, and a
// search cut at 700 hid the sentence that named a component a MOIT's page used). A name is found in
// any case, across a line's end and with a hyphen (#708 retro: "Health Report", wrapped between its
// words, hid a paragraph). It ends with how often each word stands there. --before leaves out what
// follows a heading, such as "## 13." for DESIGN.md's change history.

import { readFileSync } from "node:fs";

import { countOf, mentions } from "./document-mentions/plan.ts";

const args = process.argv.slice(2);
const before = args[0] === "--before" ? args.splice(0, 2)[1] : undefined;
const [document, ...words] = args;
if (document === undefined || words.length === 0) {
	console.error(
		"usage: node scripts/document-mentions.ts [--before <heading's start>] <document> <word>...",
	);
	process.exit(2);
}
const text = readFileSync(document, "utf8");
for (const { line, section, words: excerpt } of mentions(text, words, { before })) {
	console.log(`${line}  §${section}\n  ${excerpt}`);
}
for (const word of words) console.log(`${word}: ${countOf(text, word, { before })}`);
