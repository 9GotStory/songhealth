// Keeps secrets out of the commits (#617; #506 D17), with Gitleaks' default rules:
//
//   node scripts/secret-scan.ts --staged
//   node scripts/secret-scan.ts --commits <range>
//   node scripts/secret-scan.ts --ci
//
// It reads the lines the staged changes add, as .githooks/pre-commit does; or each commit of a
// `git rev-list` range, a merge's own lines too; or, in CI, the commits of the workflow's pull
// request or push (scripts/secret-scan/plan.ts `ciRange`). Each finding an exception in
// `.gitleaksignore` names is passed: the file's every exception names its reason and the Product
// Owner's approval, or the command reads nothing (README "Secret scanning"). An inline
// `gitleaks:allow` excepts nothing.
//
// It prints the file, the line and the rule of each finding, and the commit in a range, never
// what was found. Exit 0: nothing found. Exit 1: a finding, or a scan that could not be made, such
// as a Gitleaks other than the pinned version. Exit 2: a wrong use. scripts/leak-check.ts keeps
// the private names; the two share how they read and run Gitleaks (scripts/leak-check/gitleaks.ts).

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { errorName, failureText, isMissing, OwnWords } from "./command-failure.ts";
import { commitChanges, findIn, git, stagedChanges, type Changes } from "./leak-check/gitleaks.ts";
import { ciRange, exceptionsOf, isExcepted, type Finding } from "./secret-scan/plan.ts";

const USAGE = `usage: node scripts/secret-scan.ts --staged
       node scripts/secret-scan.ts --commits <range>
       node scripts/secret-scan.ts --ci`;

const COMMAND = "secret-scan";
const EXCEPTIONS = ".gitleaksignore";

/** The fingerprints the repository's exceptions file holds, refused when one lacks its grounds. */
function exceptions(root: string): Set<string> {
	let text;
	try {
		text = readFileSync(join(root, EXCEPTIONS), "utf8");
	} catch (error) {
		if (isMissing(error)) return new Set();
		throw new OwnWords(`${EXCEPTIONS} cannot be read: ${errorName(error)}`);
	}
	const { fingerprints, problems } = exceptionsOf(text);
	if (problems.length > 0)
		throw new OwnWords(problems.map((problem) => `${EXCEPTIONS} ${problem}`).join("\n"));
	return fingerprints;
}

/** What a diff's added lines hold, by file, line and rule. */
function findingsIn(changes: Changes, commit?: string): Finding[] {
	const lines = changes.names.flatMap((name) => changes.lines(name));
	const found = findIn(COMMAND, lines);
	const unique = new Map(
		found.map(({ file, line, rule }) => [`${file}:${line}:${rule}`, { file, line, rule }]),
	);
	return [...unique.values()].map((finding) => ({ ...finding, commit }));
}

/** The commits a range names, oldest first. */
function commitsOf(root: string, range: string): string[] {
	return git(COMMAND, root, ["rev-list", "--reverse", range, "--"]).split("\n").filter(Boolean);
}

/** Prints the findings no exception names, and gives whether there were none. */
function report(findings: Finding[], fingerprints: Set<string>, read: string): boolean {
	const left = findings.filter((finding) => !isExcepted(fingerprints, finding));
	const excepted = findings.length - left.length;
	for (const { commit, file, line, rule } of left)
		console.error(
			`${commit === undefined ? "" : `${commit.slice(0, 12)} `}${file}:${line}: ${rule}`,
		);
	if (excepted > 0)
		console.error(
			`${COMMAND}: ${excepted} finding${excepted === 1 ? "" : "s"} excepted by ${EXCEPTIONS}`,
		);
	if (left.length > 0) {
		console.error(
			`${COMMAND}: ${read}: ${left.length} possible secret${left.length === 1 ? "" : "s"}: take it out and treat it as leaked, or ask the Product Owner for an exception (README "Secret scanning")`,
		);
		return false;
	}
	console.log(`${COMMAND}: ${read}, no finding`);
	return true;
}

/** The repository's root, from the current folder. */
const rootOf = () => git(COMMAND, ".", ["rev-parse", "--show-toplevel"]).trimEnd();

function scanStaged(): boolean {
	const root = rootOf();
	const fingerprints = exceptions(root);
	const changes = stagedChanges(COMMAND, root);
	const count = changes.names.length;
	const read = `the staged changes: ${count} file${count === 1 ? "" : "s"}`;
	return report(findingsIn(changes), fingerprints, read);
}

function scanCommits(range: string): boolean {
	const root = rootOf();
	const fingerprints = exceptions(root);
	const commits = commitsOf(root, range);
	const findings = commits.flatMap((commit) =>
		findingsIn(commitChanges(COMMAND, root, commit), commit),
	);
	const read = `${commits.length} commit${commits.length === 1 ? "" : "s"} of ${range}`;
	return report(findings, fingerprints, read);
}

/** The range of the workflow's event (GitHub Actions' GITHUB_EVENT_NAME and GITHUB_EVENT_PATH). */
function ciCommits(): string {
	const name = process.env["GITHUB_EVENT_NAME"];
	const path = process.env["GITHUB_EVENT_PATH"];
	if (!name || !path)
		throw new OwnWords(
			"--ci needs GITHUB_EVENT_NAME and GITHUB_EVENT_PATH, as GitHub Actions sets them",
		);
	let event;
	try {
		event = JSON.parse(readFileSync(path, "utf8")) as unknown;
	} catch (error) {
		throw new OwnWords(`the workflow's event cannot be read: ${errorName(error)}`);
	}
	const range = ciRange(name, event);
	if (typeof range !== "string") throw new OwnWords(range.error);
	return range;
}

function main(args: string[]): number {
	const [option, value, ...rest] = args;
	const used =
		rest.length === 0 &&
		(((option === "--staged" || option === "--ci") && value === undefined) ||
			(option === "--commits" && value !== undefined && !value.startsWith("-")));
	if (!used) {
		console.error(USAGE);
		return 2;
	}
	try {
		if (option === "--staged") return scanStaged() ? 0 : 1;
		return scanCommits(option === "--ci" ? ciCommits() : value!) ? 0 : 1;
	} catch (error) {
		console.error(`${COMMAND}: ${failureText(error)}`);
		return 1;
	}
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
