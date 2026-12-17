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
// It prints the file and the line of each finding, never what a rule finds. Exit 0: nothing found,
// or no rule file or export to read, which it says. Exit 1: a finding, or a check that could not be
// made. Exit 2: a wrong use. It reads text in UTF-8 alone.
//
// Gitleaks 8.30.1 passes, with exit 0, what it did not read: a file that is not there, an input
// that looks like a PDF or an archive, staged changes under some of git's settings, a finding its
// ignore file or a `gitleaks:allow` names, a configuration without a rule and a rule whose id a
// later one repeats (#527 comment 7798605921). So the command reads the files and the staged
// changes itself, refuses such a configuration, and runs Gitleaks on its standard input, in a
// folder without an ignore file.

import { spawnSync } from "node:child_process";
import { lstatSync, readFileSync, readlinkSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
	errorName,
	failureText,
	isMissing,
	keepErrors,
	OwnWords,
	runTool,
	toolEnding,
	toolFailure,
} from "./command-failure.ts";
import {
	addedLines,
	inputOf,
	linesOf,
	pieceAt,
	piecesOf,
	ruleCount,
	sharesId,
	type Line,
} from "./leak-check/plan.ts";
import { newestExport } from "./migration/newest-export.ts";

const USAGE = `usage: node scripts/leak-check.ts <file>...
       node scripts/leak-check.ts --tree | --staged`;

const RULES = ".config/songhealth/private-rules.toml";

/** The exit asked of Gitleaks for a finding: its own, 1, is also its exit for a failure. */
const FOUND = 3;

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

/** What git prints for `args`, run in `cwd`. */
function git(cwd: string, args: string[]): string {
	const doing = "listing what to read";
	// It would override --unified (git 2.56.1, git(1) "GIT_DIFF_OPTS").
	const env = { ...process.env, GIT_DIFF_OPTS: "" };
	const result = runTool("leak-check", "git", args, { tool: "git", doing, cwd, env });
	if ("failure" in result) throw new OwnWords(result.failure);
	return result.output;
}

/** The names `args` lists in the repository, from its root. */
const namesFrom = (root: string, args: string[]) =>
	git(root, [...args, "-z"])
		.split("\0")
		.filter(Boolean);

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
	const root = git(".", ["rev-parse", "--show-toplevel"]).trimEnd();
	if (args[0] === "--tree") {
		return {
			names: namesFrom(root, ["ls-files"]),
			unnamed: (number) => `the file on line ${number} of \`git ls-files\``,
			namesCount: true,
			lines: (file) => linesOf(file, trackedText(join(root, file))),
		};
	}
	const list = ["diff", "--cached", "--name-only", "--no-renames", "--diff-filter=d"];
	// Each option a git setting could change is given, and a binary file is read as text.
	const diff = ["--literal-pathspecs", "diff", "--cached", "--no-renames", "--unified=0"];
	const plain = [
		"--inter-hunk-context=0",
		"--no-color",
		"--no-ext-diff",
		"--no-textconv",
		"--text",
	];
	return {
		names: namesFrom(root, list),
		unnamed: (number) => `the file on line ${number} of \`git ${list.join(" ")}\``,
		namesCount: true,
		lines: (file) => addedLines(file, git(root, [...diff, ...plain, "--", file])),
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

/**
 * The lines that hold a private name. Gitleaks' own text can quote a rule, so a failure's is kept
 * in an owner-only file and never printed.
 */
function heldIn(rules: string, lines: Line[]): Line[] {
	const pieces = piecesOf(lines);
	const options = ["--config", rules, "--redact=100", "--ignore-gitleaks-allow"];
	const output = ["--no-banner", "--no-color", "--log-level=error", "--report-format=json"];
	const result = spawnSync(
		"gitleaks",
		["stdin", ...options, ...output, "--report-path=-", `--exit-code=${FOUND}`],
		{ cwd: "/", encoding: "utf8", input: inputOf(pieces), maxBuffer: 1 << 28 },
	);
	const { status, signal, stderr } = result;
	if (result.error === undefined && (status === 0 || status === FOUND) && stderr === "") {
		const findings = JSON.parse(result.stdout) as { StartLine: number }[];
		return findings.map(({ StartLine }) => pieceAt(pieces, StartLine));
	}
	const started = status !== null || signal !== null;
	const error = result.error === undefined ? undefined : errorName(result.error);
	const kept = started ? keepErrors("leak-check", "gitleaks", Buffer.from(stderr)) : undefined;
	const doing = "checking the private rules";
	throw new OwnWords(toolFailure("gitleaks", doing, { status, signal, error }, kept));
}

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
	return (args[0] === "--staged" || exportPasses(args, unnamed)) && passes;
}

function main(args: string[]): number {
	const option = args.length === 1 && ["--tree", "--staged"].includes(args[0]!);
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
