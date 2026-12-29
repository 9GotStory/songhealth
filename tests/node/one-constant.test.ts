// A constant one module exports, declared again in another (#703 retro).
//
// CODING_STANDARDS keeps a value in one place, and jscpd finds copied blocks, not a copied line:
// #703 exported PROCUREMENT_TYPE from src/lib/announcement-types.ts while the e-GP importer's
// module exported the same name with the same value, and only the review saw it. A constant that a
// module under src/ or scripts/ exports with a string is declared in no other module there,
// exported or not, with that name and that string: the other imports it. Two constants of one name
// with different values are two things, and a constant no module exports is its file's own. Tests
// write their expected words themselves, so they are not read.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { it } from "node:test";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

/** A constant at the start of a line: whether it is exported, its name, and its string. */
const CONSTANT =
	/^(export )?const ([A-Z][A-Z0-9_]*)(?::[^=\n]+)? =\s*("[^"\n]*"|`[^`$\n]*`)(?: as const)?;/gm;

/**
 * The constants declared in more than one of `files`, one of them exported: each with its files.
 */
function declaredAgain(files: readonly (readonly [name: string, text: string])[]): string[] {
	const found = new Map<string, { files: string[]; exported: boolean }>();
	for (const [name, text] of files)
		for (const [, exported, constant = "", value = ""] of text.matchAll(CONSTANT)) {
			const key = `${constant} = ${value}`;
			const entry = found.get(key) ?? { files: [], exported: false };
			entry.files.push(name);
			entry.exported ||= exported !== undefined;
			found.set(key, entry);
		}
	return [...found]
		.filter(([, entry]) => entry.exported && entry.files.length > 1)
		.map(([key, entry]) => `${key}: ${entry.files.join(", ")}`);
}

it("finds a constant declared again beside the module that exports it", () => {
	const exporting = ["a.ts", 'export const TYPE = "procurement";\n'] as const;
	const again = ['TYPE = "procurement": a.ts, b.ts'];
	assert.deepEqual(
		declaredAgain([exporting, ["b.ts", 'export const TYPE = "procurement" as const;\n']]),
		again,
	);
	assert.deepEqual(
		declaredAgain([exporting, ["b.ts", 'const TYPE: string =\n\t"procurement";\n']]),
		again,
	);
	assert.deepEqual(declaredAgain([exporting, ["b.ts", 'const TYPE = "general";\n']]), []);
	assert.deepEqual(
		declaredAgain([
			["a.ts", 'const TYPE = "procurement";\n'],
			["b.ts", 'const TYPE = "procurement";\n'],
		]),
		[],
	);
});

it("a constant a module under src/ or scripts/ exports is declared there once", () => {
	const files = execFileSync(
		"git",
		["ls-files", "--cached", "--others", "--exclude-standard", "--", "src", "scripts"],
		{ cwd: ROOT, encoding: "utf8" },
	)
		.split("\n")
		.filter((name) => /\.(?:ts|mjs|js|astro)$/.test(name) && existsSync(`${ROOT}${name}`));
	assert.deepEqual(
		declaredAgain(files.map((name) => [name, readFileSync(`${ROOT}${name}`, "utf8")])),
		[],
		"import the constant from the module that exports it",
	);
});
