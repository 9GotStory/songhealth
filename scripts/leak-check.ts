// Keeps private names out of the repository, its issues and its pull requests (#527;
// docs/agents/issue-tracker.md "Write as if anyone could read it"):
//
//   node scripts/leak-check.ts <file>...
//   node scripts/leak-check.ts --tree
//   node scripts/leak-check.ts --staged
//
// It reads each file, such as a comment's or a pull request's body; or with --tree every tracked
// file's name and text, as the working tree holds them; or with --staged the lines the staged
// changes add and the names of the files they change, as .githooks/pre-commit does. It checks them
// against the private rules: a Gitleaks configuration the Product Owner keeps outside the
// repository (README "Private names"). While the repository holds the migration script, the files
// and the tree are read against the Legacy site's newest export too, through its leak-check.
//
// A file's commits are looked up in the repository of the folder it runs in, so a mistyped one
// stops the post (#708 retro). Each is printed by its name, once no private name is found.
//
// It prints the file and the line of each finding, never what a rule finds. Exit 0: nothing found,
// or no rule file or export to read, which it says. Exit 1: a finding, or a check that could not be
// made. Exit 2: a wrong use. It reads text in UTF-8 alone.
//
// Gitleaks 8.30.1 passes without a word what it did not read (scripts/leak-check/gitleaks.ts), so
// the command reads the files and the staged changes itself, refuses a configuration Gitleaks
// would pass over, and runs the pinned Gitleaks on its standard input.

import { spawnSync } from "node:child_process";
import { lstatSync, readFileSync, readlinkSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
	errorName,
	failureText,
	isMissing,
	OwnWords,
	runTool,
	toolEnding,
} from "./command-failure.ts";
import { findIn, git, namesFrom, stagedChanges } from "./leak-check/gitleaks.ts";
import { commitNames, linesOf, ruleCount, sharesId, type Line } from "./leak-check/plan.ts";
import { newestExport } from "./migration/newest-export.ts";

const USAGE = `usage: node scripts/leak-check.ts <file>...
       node scripts/leak-check.ts --tree | --staged`;

const RULES = ".config/songhealth/private-rules.toml";

/** What is read: files, by name, and how. */
interface Reading {
	names: string[];
	/**
	 * What stands for the file of that number, counted from 1, when its name is not to be printed.
	 */
	unnamed: (number: number) => string;
	/** Whether a name that holds a private one is a finding itself. */
	namesCount: boolean;
	lines: (name: string) => Line[];
}

/** A tracked file's text as the working tree holds it: a link's is its target, as git keeps it. */
function trackedText(path: string): string {
	try {
		return lstatSync(path).isSymbolicLink() ? readlinkSync(path) : readFileSync(path, "utf8");
	} catch (error) {
		// A file the working tree no longer holds has no text.
		if (isMissing(error)) return "";
		throw error;
	}
}

/** What the arguments name to read. */
function readingOf(args: string[]): Reading {
	if (args[0] !== "--tree" && args[0] !== "--staged") {
		return {
			names: args,
			unnamed: (number) => `file ${number} of those given`,
			namesCount: false,
			lines: (file) => linesOf(file, readFileSync(file, "utf8")),
		};
	}
	const root = git("leak-check", ".", ["rev-parse", "--show-toplevel"]).trimEnd();
	if (args[0] === "--tree") {
		return {
			names: namesFrom("leak-check", root, ["ls-files"]),
			unnamed: (number) => `the file on line ${number} of \`git ls-files\``,
			namesCount: true,
			lines: (file) => linesOf(file, trackedText(join(root, file))),
		};
	}
	const staged = stagedChanges("leak-check", root);
	return {
		names: staged.names,
		unnamed: (number) => `the file on line ${number} of \`${staged.list}\``,
		namesCount: true,
		lines: staged.lines,
	};
}

/** The private rules' file and how many it holds, or none when there is no such file. */
function privateRules(): { file: string; count: number } | undefined {
	const file = join(homedir(), RULES);
	let config;
	let mode;
	try {
		config = readFileSync(file, "utf8");
		mode = statSync(file).mode;
	} catch (error) {
		if (isMissing(error)) return undefined;
		throw new OwnWords(`~/${RULES} cannot be read: ${errorName(error)}`);
	}
	if ((mode & 0o077) !== 0) throw new OwnWords(`~/${RULES} is open to others: chmod 600`);
	const count = ruleCount(config);
	if (count === 0) throw new OwnWords(`~/${RULES} holds no [[rules]]`);
	if (sharesId(config)) throw new OwnWords(`~/${RULES} gives two rules one id`);
	return { file, count };
}

/** The lines that hold a private name. */
const heldIn = (rules: string, lines: Line[]): Line[] => findIn("leak-check", lines, rules);

/** Prints what the private rules find, and gives whether that is nothing. */
function rulesPass(rules: string, reading: Reading, unnamed: Map<string, string>): boolean {
	const shown = (name: string) => unnamed.get(name) ?? name;
	const lines = reading.names.flatMap((name) => {
		try {
			return reading.lines(name);
		} catch (error) {
			if (error instanceof OwnWords) throw error;
			throw new OwnWords(`${shown(name)} cannot be read: ${errorName(error)}`);
		}
	});
	const found = new Set([
		...(reading.namesCount ? [...unnamed.values()].map((name) => `${name}, its name`) : []),
		...heldIn(rules, lines).map(({ file, line }) => `${shown(file)}:${line}`),
	]);
	for (const place of found) console.error(`${place}: a private name`);
	if (found.size > 0)
		console.error("leak-check: take each out, or write it without the name (README)");
	return found.size === 0;
}

/** Prints what the newest export's leak-check finds, and gives whether that is nothing. */
function exportPasses(args: string[], unnamed: Map<string, string>): boolean {
	const siteExport = newestExport();
	if (siteExport === undefined) {
		console.error("leak-check: no Legacy site export read: this machine holds none");
		return true;
	}
	const script = fileURLToPath(new URL("migration.ts", import.meta.url));
	const run = [script, "leak-check", siteExport, ...args];
	const result = spawnSync(process.execPath, run, { encoding: "utf8", maxBuffer: 1 << 28 });
	let printed = result.stderr ?? "";
	for (const [name, stand] of unnamed) {
		// The check names a staged file as git's diff does, which quotes some as JSON would.
		for (const written of [JSON.stringify(name).slice(1, -1), name])
			printed = printed.replaceAll(written, stand);
	}
	process.stderr.write(printed);
	if (result.status !== 0 && result.status !== 1)
		throw new OwnWords(toolEnding("node", ["migration.ts"], result));
	return result.status === 0;
}

/** Prints the commits the files name that the repository lacks, and gives whether there is none. */
function commitsPass(files: string[], unnamed: Map<string, string>): boolean {
	const named = files.flatMap((file) =>
		linesOf(unnamed.get(file) ?? file, readFileSync(file, "utf8")).flatMap(({ text, ...place }) =>
			commitNames(text).map((commit) => ({ ...place, commit })),
		),
	);
	if (named.length === 0) return true;
	const inside = spawnSync("git", ["rev-parse", "--git-dir"], { encoding: "utf8" });
	if (inside.status === 128) {
		console.error("leak-check: no commit looked up: this folder is not in a git repository");
		return true;
	}
	const input = named.map(({ commit }) => `${commit}\n`).join("");
	const asked = { tool: "git", doing: "looking up the commits", input };
	const result = runTool("leak-check", "git", ["cat-file", "--batch-check"], asked);
	if ("failure" in result) throw new OwnWords(result.failure);
	// One line answers each name, in order: "<name> missing" for one git does not know.
	const answers = result.output.split("\n");
	const lost = named.filter((_, index) => answers[index].endsWith(" missing"));
	for (const { file, line, commit } of lost)
		console.error(`${file}:${line}: ${commit} names no commit here`);
	if (lost.length > 0)
		console.error("leak-check: correct it, fetch it, or write a digest after sha256:");
	return lost.length === 0;
}

function check(args: string[]): boolean {
	const rules = privateRules();
	const unnamed = new Map<string, string>();
	let passes = true;
	if (rules === undefined) {
		console.error(`leak-check: no private rules read: ~/${RULES} is not there`);
	} else {
		const reading = readingOf(args);
		const names = reading.names.map((file, index) => ({
			file,
			line: index + 1,
			text: file.replaceAll("\n", " "),
		}));
		for (const { file, line } of heldIn(rules.file, names))
			unnamed.set(file, reading.unnamed(line));
		passes = rulesPass(rules.file, reading, unnamed);
		console.log(`leak-check: private rules read: ${rules.count}`);
	}
	if (args[0] === "--staged") return passes;
	passes = exportPasses(args, unnamed) && passes;
	return passes && (args[0] === "--tree" || commitsPass(args, unnamed));
}

function main(args: string[]): number {
	const option = args.length === 1 && ["--tree", "--staged"].includes(args[0]);
	if (args.length === 0 || (!option && args.some((arg) => arg.startsWith("-")))) {
		console.error(USAGE);
		return 2;
	}
	try {
		return check(args) ? 0 : 1;
	} catch (error) {
		console.error(`leak-check: ${failureText(error)}`);
		return 1;
	}
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
