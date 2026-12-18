// Reports what this clone lacks for its commit checks (#617; README "Commit checks"):
//
//   node scripts/check-setup.ts
//
// The hooks enabled (`git config core.hooksPath .githooks`), without which no commit runs
// .githooks/pre-commit, and Gitleaks at the pinned version, which the hooks run through
// scripts/secret-scan.ts and scripts/leak-check.ts. scripts/local-checks.sh runs it. Exit 0: both
// are set; exit 1: each that is not, with its fix, or a check that could not be made.

import { resolve } from "node:path";

import { failureText, OwnWords, runTool } from "./command-failure.ts";
import { versionRefusal } from "./secret-scan/plan.ts";

const COMMAND = "check-setup";

/** What git prints for `args`, or nothing when it answers that the setting is not there. */
function git(args: string[]): string | undefined {
	const doing = "reading the clone's setup";
	const result = runTool(COMMAND, "git", args, { tool: "git", doing, no: 1, encoding: "utf8" });
	if ("failure" in result) throw new OwnWords(result.failure);
	return result.no === true ? undefined : result.output.trimEnd();
}

/** What the clone lacks, each with its fix. */
function lacks(): string[] {
	const missing: string[] = [];
	const root = git(["rev-parse", "--show-toplevel"])!;
	const hooks = git(["config", "--get", "core.hooksPath"]);
	if (hooks === undefined || resolve(root, hooks) !== resolve(root, ".githooks"))
		missing.push(
			`the commit hooks are not enabled (core.hooksPath is ${hooks === undefined ? "not set" : `"${hooks}"`}): run git config core.hooksPath .githooks`,
		);
	const doing = "reading its version";
	const version = runTool(COMMAND, "gitleaks", ["version"], { tool: "gitleaks", doing });
	const refusal = "failure" in version ? version.failure : versionRefusal(version.output);
	if (refusal !== undefined) missing.push(`${refusal}: install Gitleaks at the pinned version`);
	return missing;
}

function main(args: string[]): number {
	if (args.length > 0) {
		console.error("usage: node scripts/check-setup.ts");
		return 2;
	}
	try {
		const missing = lacks();
		for (const line of missing) console.error(`${COMMAND}: ${line}`);
		if (missing.length === 0) console.log(`${COMMAND}: the commit hooks and Gitleaks are set up`);
		return missing.length === 0 ? 0 : 1;
	} catch (error) {
		console.error(`${COMMAND}: ${failureText(error)}`);
		return 1;
	}
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
