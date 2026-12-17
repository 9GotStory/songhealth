// Keeps private names out of the repository, its issues and its pull requests (#527;
// docs/agents/issue-tracker.md "Write as if anyone could read it"):
//
//   node scripts/leak-check.ts <file>...
//   node scripts/leak-check.ts --tree
//   node scripts/leak-check.ts --staged
//
// It reads each file, such as a comment's or a pull request's body, or with --tree every tracked
// file's name and text, as the working tree holds them, or with --staged the lines and the names
// the staged changes add, as .githooks/pre-commit does. It checks them against the private rules: a
// Gitleaks configuration the Product Owner keeps outside the repository (README "Private names").
// While the repository holds the migration script, the files and the tree are read against the
// Legacy site's newest export too, through its leak-check, which prints its own findings.
// It names the file and the line of each finding, never the term. Exit 0: nothing found, or no rule
// file or export to read, which it says. Exit 1: a finding, or a check that could not be made. Exit
// 2: a wrong use.
//
// Gitleaks 8.30.1 passes, with exit 0, a file that is not there, a configuration without a rule, a
// rule whose id a later one repeats, staged changes under git's color.diff=always and, from a
// subfolder, the ones outside it (the tests). So the command reads the files itself, hands Gitleaks
// their text, refuses such rules, and runs it on the staged changes from the root, with that colour
// off. Of those it reads no line git takes for binary.

import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
	errorName,
	failureText,
	isMissing,
	keepErrors,
	OwnWords,
	toolFailure,
} from "./command-failure.ts";
import {
	inputOf,
	linesOf,
	placesOf,
	ruleCount,
	sharesId,
	type Document,
	type Place,
} from "./leak-check/plan.ts";
import { newestExport } from "./migration/newest-export.ts";

const USAGE = `usage: node scripts/leak-check.ts <file>...
       node scripts/leak-check.ts --tree | --staged`;

const RULES = ".config/songhealth/private-rules.toml";

/** The exit asked of Gitleaks for a finding: its own, 1, is also its exit for a failure. */
const FOUND = 3;

/** A file's text, or the command's refusal. */
function textOf(file: string): string {
	try {
		return readFileSync(file, "utf8");
	} catch (error) {
		throw new OwnWords(`${file} cannot be read: ${errorName(error)}`);
	}
}

/** The refusal that names a failed tool, whose own text it keeps in an owner-only file. */
function failed(tool: string, doing: string, result: SpawnSyncReturns<string>): OwnWords {
	const { status, signal } = result;
	const started = status !== null || signal !== null;
	const error = result.error === undefined ? undefined : errorName(result.error);
	const kept = started ? keepErrors("leak-check", tool, Buffer.from(result.stderr)) : undefined;
	return new OwnWords(toolFailure(tool, doing, { status, signal, error }, kept));
}

/** What git prints for `args`, run in `cwd`. */
function git(cwd: string, args: string[]): string {
	const result = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });
	if (result.error !== undefined || result.status !== 0)
		throw failed("git", "listing the files", result);
	return result.stdout;
}

const repositoryRoot = () => git(".", ["rev-parse", "--show-toplevel"]).trimEnd();

/** The private rules' file and how many it holds, or none when there is no such file. */
function privateRules(): { file: string; count: number } | undefined {
	const file = join(homedir(), RULES);
	let config;
	try {
		config = readFileSync(file, "utf8");
	} catch (error) {
		if (isMissing(error)) return undefined;
		throw new OwnWords(`~/${RULES} cannot be read: ${errorName(error)}`);
	}
	const count = ruleCount(config);
	if (count === 0) throw new OwnWords(`~/${RULES} holds no [[rules]]`);
	if (sharesId(config)) throw new OwnWords(`~/${RULES} gives two rules one id`);
	return { file, count };
}

/**
 * What Gitleaks finds with the private rules: each finding's file, which is empty for its standard
 * input, and line. Its own text can quote a rule, so it is never printed.
 */
function gitleaks(rules: string, args: string[], run: { input?: string; cwd?: string }): Place[] {
	const options = ["--config", rules, "--redact=100", "--ignore-gitleaks-allow"];
	const output = ["--no-banner", "--no-color", "--log-level=error", "--report-format=json"];
	const result = spawnSync(
		"gitleaks",
		[...args, ...options, ...output, "--report-path=-", `--exit-code=${FOUND}`],
		{
			...run,
			encoding: "utf8",
			maxBuffer: 1 << 28,
			env: {
				...process.env,
				GIT_CONFIG_COUNT: "1",
				GIT_CONFIG_KEY_0: "color.diff",
				GIT_CONFIG_VALUE_0: "never",
			},
		},
	);
	const { status, stderr } = result;
	if (result.error === undefined && (status === 0 || status === FOUND) && stderr === "") {
		const findings = JSON.parse(result.stdout) as { File: string; StartLine: number }[];
		return findings.map(({ File, StartLine }) => ({ file: File, line: StartLine }));
	}
	throw failed("gitleaks", "checking the private rules", result);
}

/** The places in the documents that hold a private name. */
function placesIn(rules: string, documents: Document[]): Place[] {
	const found = gitleaks(rules, ["stdin"], { input: inputOf(documents) });
	return placesOf(
		documents,
		found.map(({ line }) => line),
	);
}

/** The lines that name what the private rules find in the files given. */
function inFiles(rules: string, files: string[]): string[] {
	const documents = files.map((file) => ({ file, text: textOf(file) }));
	return linesOf(placesIn(rules, documents), [], [], "");
}

/** The lines of `names` that hold a private name, counted from 1. */
const heldNames = (rules: string, names: string[]) =>
	placesIn(rules, [{ file: "names", text: names.join("\n") }]).map(({ line }) => line);

/** The lines that name what the private rules find in the tracked files. */
function inTree(rules: string): string[] {
	const root = repositoryRoot();
	const names = git(root, ["ls-files", "-z"]).split("\0").filter(Boolean);
	const documents = names.flatMap((file) => {
		try {
			return [{ file, text: readFileSync(join(root, file), "utf8") }];
		} catch (error) {
			// A file the working tree no longer holds has no text.
			if (isMissing(error)) return [];
			throw new OwnWords(`a tracked file cannot be read: ${errorName(error)}`);
		}
	});
	const places = documents.length === 0 ? [] : placesIn(rules, documents);
	return linesOf(places, names, heldNames(rules, names), "git ls-files");
}

/** The lines that name what the private rules find in what the staged changes add. */
function inStaged(rules: string): string[] {
	const root = repositoryRoot();
	const list = ["diff", "--cached", "--name-only", "--diff-filter=d"];
	const names = git(root, [...list, "-z"])
		.split("\0")
		.filter(Boolean);
	const places = gitleaks(rules, ["git", "--pre-commit", "--staged"], { cwd: root });
	return linesOf(places, names, heldNames(rules, names), `git ${list.join(" ")}`);
}

/** The lines that name what the private rules find, or none when there is no rule file. */
function privateNames(args: string[]): string[] {
	const rules = privateRules();
	if (rules === undefined) {
		console.error(`leak-check: no private rules read: ~/${RULES} is not there`);
		return [];
	}
	let found;
	if (args[0] === "--tree") found = inTree(rules.file);
	else if (args[0] === "--staged") found = inStaged(rules.file);
	else found = inFiles(rules.file, args);
	console.log(`leak-check: private rules read: ${rules.count}`);
	return found;
}

/** Whether the newest export passes the files, or the tree with --tree, or there is none. */
function exportPasses(args: string[]): boolean {
	const siteExport = newestExport();
	if (siteExport === undefined) {
		console.error("leak-check: no Legacy site export read: this machine holds none");
		return true;
	}
	const result = spawnSync(
		process.execPath,
		[fileURLToPath(new URL("migration.ts", import.meta.url)), "leak-check", siteExport, ...args],
		{ encoding: "utf8" },
	);
	if (result.error !== undefined) throw failed("migration.ts", "reading the export", result);
	process.stderr.write(result.stderr);
	return result.status === 0;
}

function main(args: string[]): number {
	const option = args.length === 1 && ["--tree", "--staged"].includes(args[0]!);
	if (args.length === 0 || (!option && args.some((arg) => arg.startsWith("-")))) {
		console.error(USAGE);
		return 2;
	}
	try {
		const passes = args[0] === "--staged" || exportPasses(args);
		const found = privateNames(args);
		for (const line of found) console.error(line);
		if (found.length > 0)
			console.error("leak-check: take each out, or write it without the name (README)");
		return passes && found.length === 0 ? 0 : 1;
	} catch (error) {
		console.error(`leak-check: ${failureText(error)}`);
		return 1;
	}
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
