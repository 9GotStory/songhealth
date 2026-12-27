// The browser cases a change reaches, and the command that runs each three times (#418 and #385
// retros; scripts/changed-tests/plan.ts).
//
//   node scripts/changed-tests.ts <base>
//
// It reads `git diff -U0 <base> -- tests/browser`, committed or not, and prints each case whose
// lines the diff touches or that reaches a changed function, through the helper files too, as
// file:line; then each changed line that reaches no case, and each changed file that is neither a
// suite nor a helper, which the full suite reads; then the `--repeat-each 3` command for the
// evidence round, and the one that runs each changed suite whole before the review (#696 retro).
// Read-only.

import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";

import { changedTests, hunksOf } from "./changed-tests/plan.ts";

const base = process.argv[2];
if (base === undefined) {
	console.error("usage: node scripts/changed-tests.ts <base>");
	process.exit(2);
}

const FOLDER = "tests/browser";
const hunks = hunksOf(
	execFileSync("git", ["diff", "-U0", base, "--", FOLDER], { encoding: "utf8" }),
);
const files = readdirSync(FOLDER)
	.filter((name) => /\.(?:spec|helpers)\.ts$/.test(name))
	.map((name) => `${FOLDER}/${name}`)
	.map((path) => ({ path, text: readFileSync(path, "utf8") }));

const { tests, outside, others } = changedTests(hunks, files);
for (const test of tests) console.log(test);
for (const line of outside) console.log(`changed, and reaches no case: ${line}`);
for (const path of others) console.log(`changed, and only the full suite reads it: ${path}`);
if (tests.length > 0) {
	console.log(
		`\nscripts/dev-runtime-env.sh npx playwright test ${tests.join(" ")} --repeat-each 3`,
	);
	console.log("with --list in place of --repeat-each 3 it prints the cases and their count");
	console.log("\nbefore /code-review, each changed suite whole:");
	console.log(`scripts/whole-suites.sh .tmp/<ticket>/runs ${base}`);
}
