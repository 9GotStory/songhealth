// The rules of scripts/mutants.ts: which copies of a module and of its test a list of mutants
// makes, and the line each run prints. No file or process is touched here.

import { dirname, join, relative } from "node:path";

/** One clause changed: `from`, which the module holds once, becomes `to`. */
export interface Mutant {
	name: string;
	from: string;
	to: string;
}

interface File {
	path: string;
	text: string;
}

/**
 * A copy of the module with one mutant in it, and the copy of the test that imports it. `through`
 * is the copy of the file between them, for a module the test reaches through a command.
 */
export interface Copy {
	name: string;
	module: File;
	test: File;
	through?: File;
}

/** The name of the copy that changes nothing: it shows the copies themselves pass. */
export const UNCHANGED = "none";

/** The entries of a list file: an object, each name one that makes a file name. */
export function namedEntries(json: string): [string, unknown][] | { error: string } {
	let list: unknown;
	try {
		list = JSON.parse(json);
	} catch {
		return { error: "the list is not JSON" };
	}
	if (typeof list !== "object" || list === null || Array.isArray(list)) {
		return { error: "the list is not an object of names" };
	}
	const entries = Object.entries(list);
	for (const [name] of entries) {
		if (!/^[a-z0-9][a-z0-9-]*$/.test(name) || name === UNCHANGED) {
			return { error: `"${name}" is not a name of small letters, digits and hyphens` };
		}
	}
	return entries;
}

/** The mutants of a list file: an object, each name to its `[from, to]` pair of texts. */
export function parseMutants(json: string): Mutant[] | { error: string } {
	const entries = namedEntries(json);
	if ("error" in entries) return entries;
	const mutants: Mutant[] = [];
	for (const [name, pair] of entries) {
		if (
			!Array.isArray(pair) ||
			pair.length !== 2 ||
			pair.some((text) => typeof text !== "string")
		) {
			return { error: `"${name}" is not a pair of texts` };
		}
		const [from, to] = pair as [string, string];
		if (from === "" || from === to) return { error: `"${name}" changes nothing` };
		mutants.push({ name, from, to });
	}
	return mutants;
}

/** How the file at `from` names the module at `module` in its import, in its quotes. */
function specifier(from: string, module: string): string {
	const path = relative(dirname(from), module).replaceAll("\\", "/");
	return `"${path.startsWith(".") ? path : `./${path}`}"`;
}

/** The refusal of a file that does not name a module by its path. */
function unnamed(file: File, module: string): { error: string } | undefined {
	const imported = specifier(file.path, module);
	return file.text.includes(imported)
		? undefined
		: { error: `${file.path} does not import ${imported}` };
}

/** `file`'s text at a path of its own in the same folder, naming `copy` where it named `module`. */
const pointedAt = (file: File, path: string, module: string, copy: string): File => ({
	path,
	text: file.text.replaceAll(specifier(file.path, module), specifier(file.path, copy)),
});

/**
 * The unchanged copy first, then one copy a mutant. Each copy sits beside its original, as
 * `mut-<name>.ts` and `mut-<name>.test.ts`, so that its own imports resolve as the original's do.
 * It refuses a text the module does not hold exactly once, since the mutant would then change
 * nothing or more than one clause, and a test that does not import the module by its path.
 *
 * With `through`, a file that imports the module itself, the test names that file in its place:
 * each copy gets one of it too, `mut-<name>.through.ts`. Another file that imports the module, the
 * test included, goes on reading the unchanged one.
 */
export function copies(
	module: File,
	test: File,
	mutants: readonly Mutant[],
	through?: File,
): Copy[] | { error: string } {
	const refused =
		(through && unnamed(through, module.path)) ?? unnamed(test, (through ?? module).path);
	if (refused !== undefined) return refused;
	const made: Copy[] = [];
	for (const { name, from, to } of [{ name: UNCHANGED, from: "", to: "" }, ...mutants]) {
		const found = from === "" ? 1 : module.text.split(from).length - 1;
		if (found !== 1) {
			return { error: `"${name}": ${module.path} holds its text ${found} times, not once` };
		}
		const copy = join(dirname(module.path), `mut-${name}.ts`);
		const between =
			through &&
			pointedAt(through, join(dirname(through.path), `mut-${name}.through.ts`), module.path, copy);
		made.push({
			name,
			module: { path: copy, text: from === "" ? module.text : module.text.replace(from, () => to) },
			test: pointedAt(
				test,
				join(dirname(test.path), `mut-${name}.test.ts`),
				(through ?? module).path,
				(between ?? { path: copy }).path,
			),
			...(between && { through: between }),
		});
	}
	return made;
}

/** The cases a run of node:test failed, by the reporter's own mark, each once. */
function failedCases(output: string): string[] {
	const failed = output
		.split("\n")
		.filter((line) => /^\s+✖ /.test(line))
		.map((line) => line.trim().replace(/ \([\d.]+ms\)$/, ""));
	return [...new Set(failed)];
}

/**
 * How long a mutant's run may take, from the unchanged copy's own time: that ran alone, and the
 * mutants run side by side (#687 retro: a test of 40 s alone met a fixed limit of 60 s so).
 */
export const limitAfter = (unchangedMs: number): number => 60_000 + 4 * unchangedMs;

/**
 * A copy's line, and whether it is as wanted: the unchanged copy passes, and a mutant is caught,
 * which is a run that fails. A caught mutant's line names the first case that failed. `limitMs` is
 * there for a run that was ended at that limit, and the line says so.
 */
export function verdict(
	name: string,
	run: { status: number | null; output: string; limitMs?: number },
): { line: string; wanted: boolean } {
	const passed = run.status === 0;
	const ended = run.limitMs === undefined ? "" : `ended at its limit of ${run.limitMs / 1000} s`;
	if (name === UNCHANGED) {
		return {
			line: `${UNCHANGED}: ${passed ? "passes" : `${ended || "FAILS"}, before any mutant`}`,
			wanted: passed,
		};
	}
	if (passed) return { line: `${name}: PASSES`, wanted: false };
	const failed = failedCases(run.output);
	const first = failed[0] === undefined ? "no case named" : failed[0].slice(2, 80);
	const how = ended === "" ? "caught" : `caught, ${ended}`;
	return { line: `${name}: ${how}, ${failed.length} failed: ${first}`, wanted: true };
}

/** Where a copy's whole output goes. */
export const outputFile = (folder: string, name: string): string =>
	join(folder, `mutant-${name}.txt`);
