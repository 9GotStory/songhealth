// Shows that a browser suite's cases fail for the styles they are for: it runs each case against
// the page with one wrong style in it (#697 retro: the review found eight clauses with no check
// that could fail, and a script written for them found a ninth; scripts/mutants/style-plan.ts).
// The counterpart for a module's clauses is scripts/mutants.ts.
//
//   scripts/dev-runtime-env.sh node scripts/style-mutants.ts <suite> <list.json> <out-dir>
//
// <list.json> is an object, each wrong style's name to the words of the case's title that must
// fail and the CSS, which needs `!important` to beat a utility:
//
//   { "date-wraps": { "case": "a text card's date stays whole",
//                     "css": "article time { white-space: normal !important }" } }
//
// It stops before the first run when no title of the suite holds the words of a case. The unchanged
// suite runs the named cases first, as "none": they must pass. Each wrong style then runs its own
// case, one at a time, since the suites share the one runtime. A line each: "caught" with the
// failed check's own message and the first value that differs, "PASSES" for a style no check
// notices, with whether it changed the page as it opened (a style of a state, such as hover,
// changes nothing then), or "DID NOT RUN". The copies (mut-<name>.spec.ts, beside the suite) are
// removed after their run, and each whole output goes to <out-dir>/mutant-<name>.txt. The last line
// counts them, for the evidence log (#705 retro: a log typed 21 of 23 where the file held 20 of
// 22). It exits 1 when a style is not caught, and 2 when it cannot start, such as without the
// variables dev-runtime-env.sh sets.
//
// The style reaches the pages of the `page` fixture and those a browser the case launches itself
// opens by `newPage`, as the cases at a text size of 200 % do. A page of a new context and a page
// without JavaScript stay as they are.

import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

import { outputFile, UNCHANGED } from "./mutants/plan.ts";
import {
	grepFor,
	parseStyleMutants,
	styleCopy,
	styleTally,
	styleVerdict,
	unknownCases,
} from "./mutants/style-plan.ts";

const [suitePath, listPath, folder] = process.argv.slice(2);
if (suitePath === undefined || listPath === undefined || folder === undefined) {
	console.error(
		"usage: scripts/dev-runtime-env.sh node scripts/style-mutants.ts <suite> <list.json> <out-dir>",
	);
	process.exit(2);
}
// Without them the unchanged suite fails on its fixtures, and its line names no cause (#715 retro).
if (process.env.SONGHEALTH_DEV_ACCESS === undefined) {
	console.error(
		"style-mutants: no credentials for the suite's fixtures: run it through scripts/dev-runtime-env.sh",
	);
	process.exit(2);
}
const mutants = parseStyleMutants(readFileSync(listPath, "utf8"));
if ("error" in mutants) {
	console.error(`style-mutants: ${listPath}: ${mutants.error}`);
	process.exit(2);
}
const suite = { path: suitePath, text: readFileSync(suitePath, "utf8") };
const list = spawnSync("npx", ["playwright", "test", suitePath, "--list"], { encoding: "utf8" });
if (list.status !== 0) {
	console.error(`style-mutants: ${suitePath} lists no case: ${list.stdout}${list.stderr}`);
	process.exit(2);
}
const unknown = unknownCases(
	list.stdout,
	mutants.map((mutant) => mutant.case),
);
if (unknown.length > 0) {
	console.error(`style-mutants: no title of ${suitePath} holds: ${unknown.join(" | ")}`);
	process.exit(2);
}
mkdirSync(folder, { recursive: true });

/** Runs `cases` of the suite's copy with `css` in its pages, and gives the run's line. */
function judged(name: string, cases: string[], css?: string): ReturnType<typeof styleVerdict> {
	const copy = styleCopy(suite, name, css);
	writeFileSync(copy.path, copy.text);
	try {
		const { status, stdout, stderr } = spawnSync(
			"npx",
			["playwright", "test", copy.path, "-g", grepFor(cases)],
			{
				encoding: "utf8",
				maxBuffer: 64 * 1024 * 1024,
				env: {
					...process.env,
					PLAYWRIGHT_OUTPUT_DIR: join(folder, `mutant-${name}-failed`),
					// The suite the copy is made from: a made-up fiscal year belongs to one suite
					// (tests/browser/cms.helpers.ts createSyntheticMoit).
					MUTATED_SUITE: basename(suite.path),
				},
			},
		);
		const output = `${stdout}${stderr}`;
		writeFileSync(outputFile(folder, name), output);
		return styleVerdict(name, { status, output });
	} finally {
		rmSync(copy.path, { force: true });
	}
}

const unchanged = judged(
	UNCHANGED,
	mutants.map((mutant) => mutant.case),
);
console.log(unchanged.line);
if (!unchanged.wanted) process.exit(1);
const verdicts: ReturnType<typeof styleVerdict>[] = [];
for (const { name, case: title, css } of mutants) {
	const verdict = judged(name, [title], css);
	console.log(verdict.line);
	verdicts.push(verdict);
}
console.log(styleTally(verdicts.map(({ line }) => line)));
process.exit(verdicts.every(({ wanted }) => wanted) ? 0 : 1);
