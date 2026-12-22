// The rules of scripts/mutants.ts: which copies of a module and of its test a list of mutants
// makes, and the line each run prints. No file or process is touched here.

import { dirname, join, relative } from "node:path";

/** One clause changed: `from`, which the module holds once, becomes `to`. */
export interface Mutant {
	name: string;
	from: string;
	to: string;
}

/** A copy of the module with one mutant in it, and the copy of the test that imports it. */
export interface Copy {
	name: string;
	module: { path: string; text: string };
	test: { path: string; text: string };
}

/** The name of the copy that changes nothing: it shows the copies themselves pass. */
export const UNCHANGED = "none";

/** The mutants of a list file: an object, each name to its `[from, to]` pair of texts. */
export function parseMutants(json: string): Mutant[] | { error: string } {
	let list: unknown;
	try {
		list = JSON.parse(json);
	} catch {
		return { error: "the list is not JSON" };
	}
	if (typeof list !== "object" || list === null || Array.isArray(list)) {
		return { error: "the list is not an object of names" };
	}
	const mutants: Mutant[] = [];
	for (const [name, pair] of Object.entries(list)) {
		if (!/^[a-z0-9][a-z0-9-]*$/.test(name) || name === UNCHANGED) {
			return { error: `"${name}" is not a name of small letters, digits and hyphens` };
		}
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

/** How the test at `test` names the module at `module` in its import. */
function specifier(test: string, module: string): string {
	const path = relative(dirname(test), module).replaceAll("\\", "/");
	return path.startsWith(".") ? path : `./${path}`;
}

/**
 * The unchanged copy first, then one copy a mutant. Each copy sits beside its original, as
 * `mut-<name>.ts` and `mut-<name>.test.ts`, so that its own imports resolve as the original's do.
 * It refuses a text the module does not hold exactly once, since the mutant would then change
 * nothing or more than one clause, and a test that does not import the module by its path.
 */
export function copies(
	module: { path: string; text: string },
	test: { path: string; text: string },
	mutants: readonly Mutant[],
): Copy[] | { error: string } {
	const imported = `"${specifier(test.path, module.path)}"`;
	if (!test.text.includes(imported)) {
		return { error: `${test.path} does not import ${imported}` };
	}
	const made: Copy[] = [];
	for (const { name, from, to } of [{ name: UNCHANGED, from: "", to: "" }, ...mutants]) {
		const found = from === "" ? 1 : module.text.split(from).length - 1;
		if (found !== 1) {
			return { error: `"${name}": ${module.path} holds its text ${found} times, not once` };
		}
		const copy = join(dirname(module.path), `mut-${name}.ts`);
		made.push({
			name,
			module: { path: copy, text: from === "" ? module.text : module.text.replace(from, () => to) },
			test: {
				path: join(dirname(test.path), `mut-${name}.test.ts`),
				text: test.text.replaceAll(imported, `"${specifier(test.path, copy)}"`),
			},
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
 * A copy's line, and whether it is as wanted: the unchanged copy passes, and a mutant is caught,
 * which is a run that fails. A caught mutant's line names the first case that failed.
 */
export function verdict(
	name: string,
	run: { status: number | null; output: string },
): { line: string; wanted: boolean } {
	const passed = run.status === 0;
	if (name === UNCHANGED) {
		return {
			line: `${UNCHANGED}: ${passed ? "passes" : "FAILS, before any mutant"}`,
			wanted: passed,
		};
	}
	if (passed) return { line: `${name}: PASSES`, wanted: false };
	const failed = failedCases(run.output);
	const first = failed[0] === undefined ? "no case named" : failed[0].slice(2, 80);
	return { line: `${name}: caught, ${failed.length} failed: ${first}`, wanted: true };
}

/** Where a copy's whole output goes. */
export const outputFile = (folder: string, name: string): string =>
	join(folder, `mutant-${name}.txt`);
