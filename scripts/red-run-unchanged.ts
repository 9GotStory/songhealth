// The fields a red run already passes (#394 retro; scripts/red-run-unchanged/plan.ts).
//
//   node scripts/red-run-unchanged.ts <run output>
//
// It reads a Playwright run's saved output and prints, for each failed test, every field its
// combined `toEqual` diffs leave unmarked: a value the old runtime already gives. The ticket's
// table says of each one either that the ticket keeps that behaviour or which read replaced one
// that could not fail. A test with no such diff prints "no deep-equality diff". Then it prints the
// run's stopped-short list, and exits 1 while that list holds an entry: a red run ends with none
// (CODING_STANDARDS "Tests"; #610 retro). Read-only.

import { readFileSync } from "node:fs";

import { stoppedShort, unchangedFields } from "./red-run-unchanged/plan.ts";

const file = process.argv[2];
if (file === undefined) {
	console.error("usage: node scripts/red-run-unchanged.ts <run output>");
	process.exit(2);
}

const text = readFileSync(file, "utf8");
const failures = unchangedFields(text);
for (const { test, at, message, fields } of failures) {
	console.log(`${at} › ${test}${message === "" ? "" : `\n  ${message}`}`);
	if (fields.length === 0) console.log("  no deep-equality diff");
	for (const field of fields) console.log(`  ${field}`);
}
console.log(`\n${failures.length} failed tests`);

const stopped = stoppedShort(text);
console.log(`stopped short: ${stopped.length === 0 ? "none" : stopped.length}`);
for (const entry of stopped) console.log(`  ${entry}`);
if (stopped.length > 0) process.exitCode = 1;
