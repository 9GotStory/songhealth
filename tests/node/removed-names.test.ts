// The name of a removed component, utility or test export, still used (#368 retro item 2).
//
// When a commit removes a file under src/ whose name is a component's, such as DocumentRow.astro,
// a comment, a test or a rule that still names it reads as the current answer: #368 removed
// DocumentRow and another component's comment still said that it shows the facts line, which only
// the review caught. tests/node/cited-source-paths.test.ts reads cited paths, not a bare name. Each
// name the staged commit removes (a rename counts) must be gone, as a word, from src/, tests/,
// scripts/, docs/agents/, CODING_STANDARDS.md and docs/design/DESIGN.md before its §13, where the
// change history keeps it. The same holds for a utility of src/styles/global.css and a name a
// module under tests/ exports, once nothing declares it any more (#715 retro: the review found
// `focus-ring-banded` in docs/agents/ and a removed test helper in CODING_STANDARDS.md). A file of
// src/assets/ is no component: a typeface's licence, OFL.txt, is not one (#693). A name that stays
// in use as something else is looked for only as a component is written, <Name, `Name` or
// Name.astro: an ordinary word (ALSO_WORDS), and one src/lib still exports, such as the type
// AnnouncementStatus beside the component that had its name (#715). A utility's name in a test id
// is the id's while a part under src/ still gives that id (#716). The pre-commit hook runs this;
// with nothing staged, as in CI, there is nothing to check.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { basename, extname } from "node:path";
import { it } from "node:test";

const ROOT = new URL("../../", import.meta.url);

const DESIGN = "docs/design/DESIGN.md";

/** The places a removed name must be gone from. */
const PLACES = ["src", "tests", "scripts", "docs/agents", "CODING_STANDARDS.md", DESIGN];

/** A component's file name: a capital letter, then letters and digits. */
const COMPONENT = /^[A-Z][A-Za-z0-9]+$/;

function git(args: string[]): string {
	return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

/**
 * The component names that are ordinary words too: a spec's heading or an option the Product Owner
 * picked keeps the word ("Pagination B"), so these are looked for only as a component is written.
 */
const ALSO_WORDS = new Set(["Pagination"]);

/** The staged lines under `places` that match `pattern`, each after its file and number. */
function staged(pattern: readonly string[], places: readonly string[]): string[] {
	try {
		const found = git(["grep", "--cached", "-n", ...pattern, "--", ...places]);
		return found.split("\n").filter(Boolean);
	} catch {
		// git grep exits 1 when nothing matches.
		return [];
	}
}

/** Whether a module of src/lib exports `name` in the staged text. */
function exportedByLib(name: string): boolean {
	const declared = `^export (type|interface|const|function|class) ${name}\\b`;
	return staged(["-E", declared], ["src/lib"]).length > 0;
}

/** The names that `declared` reads on the lines the staged commit takes out of `place`. */
function takenOut(declared: RegExp, place: string): string[] {
	const lines = git(["diff", "--cached", "--no-renames", "--unified=0", "--", place]).split("\n");
	return [...new Set(lines.flatMap((line) => declared.exec(line)?.[1] ?? []))];
}

/** The stylesheet's utilities that the staged commit removes. */
function removedUtilities(): string[] {
	return takenOut(/^-@utility ([\w-]+)/, "src/styles/global.css").filter(
		(name) => staged(["-E", `^@utility ${name}( |$)`], ["src/styles"]).length === 0,
	);
}

/** The names modules under tests/ export that the staged commit removes: nothing declares them. */
function removedTestExports(): string[] {
	const declares = "(type|interface|const|let|function|class)";
	return takenOut(
		/^-export (?:async )?(?:type|interface|const|let|function|class) (\w+)/,
		"tests",
	).filter(
		(name) => staged(["-E", `\\b${declares} ${name}\\b`], ["src", "tests", "scripts"]).length === 0,
	);
}

/** The component names of the files under src/ the staged commit removes. */
function removedNames(): string[] {
	return git([
		"diff",
		"--cached",
		"--no-renames",
		"--name-only",
		"--diff-filter=D",
		"--",
		"src",
		":!src/assets",
	])
		.split("\n")
		.filter(Boolean)
		.map((file) => basename(file, extname(file)))
		.filter((name) => COMPONENT.test(name));
}

/** The line DESIGN.md's change history (§13) starts on, in the staged text. */
function historyLine(): number {
	const lines = git(["show", `:${DESIGN}`]).split("\n");
	const at = lines.findIndex((line) => line.startsWith("## 13."));
	return at === -1 ? Infinity : at + 1;
}

/**
 * How a removed utility or test export is looked for: between signs that are no part of a name, not
 * as an object's key, and as code, in backticks, when it is an ordinary word.
 */
function asName(name: string): string {
	return /^[a-z]+$/.test(name) ? `\`${name}\`` : `(^|[^[:alnum:]_-])${name}($|[^[:alnum:]_:-])`;
}

/** How a removed utility is still used: its name as a test id counts once no part gives that id. */
function utilityHits(name: string): string[] {
	const hits = staged(["-E", asName(name)], PLACES);
	if (staged(["-F", `data-testid="${name}"`], ["src"]).length === 0) return hits;
	const asId = /(data-testid=|getByTestId\()"[\w-]+"/g;
	return hits.filter((hit) => hit.replace(asId, "").includes(name));
}

/** How a removed component is looked for. */
function asComponent(name: string): string[] {
	return ALSO_WORDS.has(name) || exportedByLib(name)
		? ["-E", `(^|[^[:alnum:]_])<${name}\\b|\`${name}\`|\\b${name}\\.astro`]
		: ["-w", name];
}

it("a name the staged commit removes is no longer used outside DESIGN.md's change history", () => {
	const utilities = removedUtilities();
	const patterns = [
		...removedNames().map(asComponent),
		...removedTestExports().map((name) => ["-E", asName(name)]),
	];
	if (patterns.length + utilities.length === 0) return;
	const history = historyLine();
	const cited: string[] = [];
	const hits = [
		...patterns.flatMap((pattern) => staged(pattern, PLACES)),
		...utilities.flatMap(utilityHits),
	];
	for (const hit of hits) {
		const [file, line] = hit.split(":");
		if (file === DESIGN && Number(line) >= history) continue;
		cited.push(hit);
	}
	// The message says where the name may go, so a ticket that asks for "X is gone" in a section is
	// met in §13's entry, never with a new claim in that section (#433 retro).
	assert.deepEqual(
		cited,
		[],
		"a removed name still used: name it only in DESIGN.md §13's entry, and state what holds now elsewhere",
	);
});
