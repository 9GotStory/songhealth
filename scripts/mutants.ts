// Shows that a test file fails for each clause of a module: it runs the test against copies of the
// module, each with one clause changed (#631 retro: six tickets had each copied a script for it;
// scripts/mutants/plan.ts).
//
//   node scripts/mutants.ts <module> <test> <list.json> <out-dir>
//
// <list.json> is an object, each mutant's name to its pair of texts: the one the module holds
// once, and the one that takes its place.
//
//   { "threshold-two": ["const THRESHOLD = 1;", "const THRESHOLD = 2;"] }
//
// The unchanged copy runs first, as "none", and must pass. Each copy is written beside its
// original (mut-<name>.ts, mut-<name>.test.ts) and removed after its run, four at a time. A line
// a copy: "caught" with the first case that failed, or "PASSES" for a mutant no case notices. The
// whole output of each run goes to <out-dir>/mutant-<name>.txt. It exits 1 when a mutant passes or
// the unchanged copy fails, and 2 when it cannot start.
//
// A host command's own file is a module here too (#644 retro): its command test holds the path as
// the text an import would, such as `new URL("../../scripts/watch.ts", import.meta.url)`, so each
// copy is the command the test starts. A mutant that changes two places takes the whole text
// between them as its first text.

import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

import { type Copy, copies, outputFile, parseMutants, verdict } from "./mutants/plan.ts";

/** Longer than any single test file here takes; a mutant that hangs its test counts as caught. */
const LIMIT_MS = 60_000;
const AT_ONCE = 4;

const [modulePath, testPath, listPath, folder] = process.argv.slice(2);
if (
	modulePath === undefined ||
	testPath === undefined ||
	listPath === undefined ||
	folder === undefined
) {
	console.error("usage: node scripts/mutants.ts <module> <test> <list.json> <out-dir>");
	process.exit(2);
}

const mutants = parseMutants(readFileSync(listPath, "utf8"));
if ("error" in mutants) {
	console.error(`mutants: ${listPath}: ${mutants.error}`);
	process.exit(2);
}
const made = copies(
	{ path: modulePath, text: readFileSync(modulePath, "utf8") },
	{ path: testPath, text: readFileSync(testPath, "utf8") },
	mutants,
);
if ("error" in made) {
	console.error(`mutants: ${made.error}`);
	process.exit(2);
}
mkdirSync(folder, { recursive: true });

/** One copy's run of the test, its files written before and removed after, whatever it did. */
function run(copy: Copy): Promise<{ status: number | null; output: string }> {
	writeFileSync(copy.module.path, copy.module.text);
	writeFileSync(copy.test.path, copy.test.text);
	return new Promise((resolve) => {
		let output = "";
		const child = spawn("node", ["--test", "--test-isolation=none", copy.test.path], {
			stdio: ["ignore", "pipe", "pipe"],
			timeout: LIMIT_MS,
			killSignal: "SIGKILL",
		});
		child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
		child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
		child.on("error", (error) => resolve({ status: null, output: `${output}${error.message}\n` }));
		child.on("close", (status) => resolve({ status, output }));
	}).finally(() => {
		rmSync(copy.module.path, { force: true });
		rmSync(copy.test.path, { force: true });
	}) as Promise<{ status: number | null; output: string }>;
}

const lines: { line: string; wanted: boolean }[] = [];
let next = 0;
await Promise.all(
	Array.from({ length: AT_ONCE }, async () => {
		while (next < made.length) {
			const index = next++;
			const copy = made[index];
			if (copy === undefined) return;
			const result = await run(copy);
			writeFileSync(outputFile(folder, copy.name), result.output);
			lines[index] = verdict(copy.name, result);
		}
	}),
);
for (const { line } of lines) console.log(line);
process.exit(lines.every(({ wanted }) => wanted) ? 0 : 1);
