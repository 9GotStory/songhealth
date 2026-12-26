// Shows that a test file fails for each clause of a module: it runs the test against copies of the
// module, each with one clause changed (#631 retro: six tickets had each copied a script for it;
// scripts/mutants/plan.ts).
//
//   node scripts/mutants.ts <module> <test> <list.json> <out-dir> [<through>]
//
// <list.json> is an object, each mutant's name to its pair of texts: the one the module holds
// once, and the one that takes its place.
//
//   { "threshold-two": ["const THRESHOLD = 1;", "const THRESHOLD = 2;"] }
//
// The unchanged copy runs first, alone, as "none": it must pass before any mutant runs, and its
// time sets how long a mutant's run may take. Each copy is written beside its original
// (mut-<name>.ts, mut-<name>.test.ts) and removed after its run, four at a time. A line a copy:
// "caught" with the first case that failed, or "PASSES" for a mutant no case notices. The whole
// output of each run goes to <out-dir>/mutant-<name>.txt. It exits 1 when a mutant passes or the
// unchanged copy fails, and 2 when it cannot start.
//
// A host command's own file is a module here too (#644 retro): its command test holds the path as
// the text an import would, such as `new URL("../../scripts/watch.ts", import.meta.url)`, so each
// copy is the command the test starts. A mutant that changes two places takes the whole text
// between them as its first text.
//
// <through> is for a module a command imports while the test starts the command: the command's
// file. Each mutant then has a copy of it too, which imports the module's copy.

import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

import {
	type Copy,
	copies,
	limitAfter,
	outputFile,
	parseMutants,
	verdict,
} from "./mutants/plan.ts";

/** The unchanged copy's own limit, longer than any single test file here takes alone. */
const FIRST_LIMIT_MS = 300_000;
const AT_ONCE = 4;

const [modulePath, testPath, listPath, folder, throughPath] = process.argv.slice(2);
if (
	modulePath === undefined ||
	testPath === undefined ||
	listPath === undefined ||
	folder === undefined
) {
	console.error("usage: node scripts/mutants.ts <module> <test> <list.json> <out-dir> [<through>]");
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
	throughPath === undefined
		? undefined
		: { path: throughPath, text: readFileSync(throughPath, "utf8") },
);
if ("error" in made) {
	console.error(`mutants: ${made.error}`);
	process.exit(2);
}
mkdirSync(folder, { recursive: true });

interface Run {
	status: number | null;
	output: string;
	limitMs?: number;
}

/** One copy's run of the test, its files written before and removed after, whatever it did. */
function run(copy: Copy, limitMs: number): Promise<Run> {
	const files = [copy.module, copy.test, ...(copy.through ? [copy.through] : [])];
	for (const { path, text } of files) writeFileSync(path, text);
	return new Promise<Run>((resolve) => {
		let output = "";
		const child = spawn("node", ["--test", "--test-isolation=none", copy.test.path], {
			stdio: ["ignore", "pipe", "pipe"],
			timeout: limitMs,
			killSignal: "SIGKILL",
		});
		child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
		child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
		child.on("error", (error) => resolve({ status: null, output: `${output}${error.message}\n` }));
		// Node sets `killed` once its own time limit has ended the child.
		child.on("close", (status) =>
			resolve({ status, output, ...(child.killed && status === null && { limitMs }) }),
		);
	}).finally(() => {
		for (const { path } of files) rmSync(path, { force: true });
	});
}

/** Runs a copy, keeps its whole output and gives its line. */
async function judged(copy: Copy, limitMs: number): Promise<ReturnType<typeof verdict>> {
	const result = await run(copy, limitMs);
	writeFileSync(outputFile(folder, copy.name), result.output);
	return verdict(copy.name, result);
}

const [unchanged, ...changed] = made as [Copy, ...Copy[]];
const started = performance.now();
const first = await judged(unchanged, FIRST_LIMIT_MS);
console.log(first.line);
if (!first.wanted) process.exit(1);
const limitMs = Math.round(limitAfter(performance.now() - started) / 1000) * 1000;

const lines: ReturnType<typeof verdict>[] = [];
let next = 0;
await Promise.all(
	Array.from({ length: AT_ONCE }, async () => {
		while (next < changed.length) {
			const index = next++;
			const copy = changed[index];
			if (copy === undefined) return;
			lines[index] = await judged(copy, limitMs);
		}
	}),
);
for (const { line } of lines) console.log(line);
process.exit(lines.every(({ wanted }) => wanted) ? 0 : 1);
