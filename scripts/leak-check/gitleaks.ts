// What scripts/leak-check.ts (#527) and scripts/secret-scan.ts (#617) share: git's lists and diffs
// of what they read, and Gitleaks at the pinned version on its standard input.
//
// Gitleaks 8.30.1 passes, with exit 0, what it did not read: a file that is not there, an input
// that looks like a PDF or an archive, staged changes under some of git's settings, a finding its
// ignore file or a `gitleaks:allow` names, a configuration without a rule and a rule whose id a
// later one repeats (#527 comment 7798605921). So the commands read the files and the changes
// themselves, and run Gitleaks on its standard input, in a folder without an ignore file.

import { spawnSync } from "node:child_process";

import { errorName, keepErrors, OwnWords, runTool, toolFailure } from "../command-failure.ts";
import { versionRefusal } from "../secret-scan/plan.ts";
import { addedLines, inputOf, pieceAt, piecesOf, type Line } from "./plan.ts";

/** What git prints for `args`, run in `cwd`, for the named command. */
export function git(command: string, cwd: string, args: string[]): string {
	const doing = "listing what to read";
	// It would override --unified (git 2.56.1, git(1) "GIT_DIFF_OPTS").
	const env = { ...process.env, GIT_DIFF_OPTS: "" };
	const result = runTool(command, "git", args, { tool: "git", doing, cwd, env });
	if ("failure" in result) throw new OwnWords(result.failure);
	return result.output;
}

/** The names `args` lists in the repository, from its root. */
export const namesFrom = (command: string, root: string, args: string[]) =>
	git(command, root, [...args, "-z"])
		.split("\0")
		.filter(Boolean);

/** Each option a git setting could change, given, and a binary file read as text. */
const PLAIN = ["--inter-hunk-context=0", "--no-color", "--no-ext-diff", "--no-textconv", "--text"];

/** What a diff reads: the files it changes, by name, and the lines each gains. */
export interface Changes {
	/** The git command that lists the names, as a message gives it. */
	list: string;
	names: string[];
	lines: (name: string) => Line[];
}

/** The staged changes. */
export function stagedChanges(command: string, root: string): Changes {
	const list = ["diff", "--cached", "--name-only", "--no-renames", "--diff-filter=d"];
	const diff = ["--literal-pathspecs", "diff", "--cached", "--no-renames", "--unified=0"];
	return {
		list: `git ${list.join(" ")}`,
		names: namesFrom(command, root, list),
		lines: (file) => addedLines(file, git(command, root, [...diff, ...PLAIN, "--", file])),
	};
}

/** A commit's changes against its parent, or against every parent for a merge (`--cc`). */
export function commitChanges(command: string, root: string, commit: string): Changes {
	const tree = ["diff-tree", "--cc", "--root", "-r", "--no-commit-id", "--no-renames"];
	const list = [...tree, "--name-only", "--diff-filter=d", commit];
	const diff = ["--literal-pathspecs", ...tree, "-p", "--unified=0", ...PLAIN, commit];
	return {
		list: `git ${list.join(" ")}`,
		names: namesFrom(command, root, list),
		lines: (file) => addedLines(file, git(command, root, [...diff, "--", file])),
	};
}

/** The exit asked of Gitleaks for a finding: its own, 1, is also its exit for a failure. */
const FOUND = 3;

/** A line, or a piece of one, that a rule found, and the rule's id. */
export interface Found extends Line {
	rule: string;
}

/** Why the Gitleaks `program` runs is refused, or nothing when it is the pinned version (#617). */
export function versionProblem(command: string, program = "gitleaks"): string | undefined {
	const doing = "reading its version";
	const result = runTool(command, program, ["version"], { tool: "gitleaks", doing });
	return "failure" in result ? result.failure : versionRefusal(result.output);
}

let versionChecked = false;

/** Stops when the Gitleaks on the PATH is not the pinned version. */
function checkVersion(command: string): void {
	if (versionChecked) return;
	const refusal = versionProblem(command);
	if (refusal !== undefined) throw new OwnWords(refusal);
	versionChecked = true;
}

/**
 * The lines Gitleaks finds something in: by the rules of `config`, or by its own default rules.
 * Its own text can quote a rule or what it found, so a failure's is kept in an owner-only file and
 * never printed.
 */
export function findIn(command: string, lines: Line[], config?: string): Found[] {
	checkVersion(command);
	const pieces = piecesOf(lines);
	const rules = config === undefined ? [] : ["--config", config];
	const options = [...rules, "--redact=100", "--ignore-gitleaks-allow"];
	const output = ["--no-banner", "--no-color", "--log-level=error", "--report-format=json"];
	// Without --config, Gitleaks reads a configuration these name, then the folder's .gitleaks.toml,
	// before its default rules (gitleaks 8.30.1, cmd/root.go `initConfig`); the folder is "/".
	const env = { ...process.env };
	delete env["GITLEAKS_CONFIG"];
	delete env["GITLEAKS_CONFIG_TOML"];
	const result = spawnSync(
		"gitleaks",
		["stdin", ...options, ...output, "--report-path=-", `--exit-code=${FOUND}`],
		{ cwd: "/", encoding: "utf8", env, input: inputOf(pieces), maxBuffer: 1 << 28 },
	);
	const { status, signal, stderr } = result;
	if (result.error === undefined && (status === 0 || status === FOUND) && stderr === "") {
		const findings = JSON.parse(result.stdout) as { StartLine: number; RuleID: string }[];
		return findings.map(({ StartLine, RuleID }) => ({
			...pieceAt(pieces, StartLine),
			rule: RuleID,
		}));
	}
	const started = status !== null || signal !== null;
	const error = result.error === undefined ? undefined : errorName(result.error);
	const kept = started ? keepErrors(command, "gitleaks", Buffer.from(stderr)) : undefined;
	const doing = config === undefined ? "checking for secrets" : "checking the private rules";
	throw new OwnWords(toolFailure("gitleaks", doing, { status, signal, error }, kept));
}
