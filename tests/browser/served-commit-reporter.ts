// A reporter that names the commit the development runtime serves (#552 retro).
//
// The suites run from the workspace against pages built from the promoted commit. In #552 the hook
// refused a commit, the script went on to promote the one before it, and two suites ran for
// minutes on code without the change. Before and after the run this prints the served commit and
// each of the workspace's source files that differs from it, uncommitted ones included: in a red
// run before the change is promoted that is as it should be, in any other the run says nothing of
// those files. It never changes the run's result, and it is silent on another origin.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import type { FullConfig, Reporter } from "@playwright/test/reporter";

/** The development runtime's origin, and the commit it serves (scripts/dev-runtime-common.sh). */
const RUNTIME = "http://127.0.0.1:4324";
const MARKER = join(homedir(), "dev/songhealth-quadlet/.songhealth-qdev-source-identity");

/** What the pages are made of. */
const SOURCE = ["src", "public", "astro.config.mjs", "package-lock.json"];

/** How many files the line names. */
const NAMED = 5;

/** The line for a run against `served`, where `differs` are the source files it has otherwise. */
export function servedCommitLine(
	served: string | undefined,
	differs: string[] | undefined,
): string {
	if (served === undefined) return "served commit: unknown";
	const commit = `served commit: ${served.slice(0, 7)}`;
	if (differs === undefined) return `${commit}, not compared with the workspace`;
	if (differs.length === 0) return `${commit}, with the workspace's source`;
	const more = differs.length - NAMED;
	return (
		`${commit}, WITHOUT the workspace's version of ` +
		`${differs.length} file${differs.length === 1 ? "" : "s"}: ` +
		`${differs.slice(0, NAMED).join(", ")}${more > 0 ? ` and ${more} more` : ""}`
	);
}

/** The paths a git command prints, one a line. */
const paths = (...args: string[]) =>
	execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
		.split("\n")
		.filter(Boolean);

function readLine(): string {
	let served: string | undefined;
	try {
		served = readFileSync(MARKER, "utf8").trim();
		return servedCommitLine(served, [
			...paths("diff", "--name-only", served, "--", ...SOURCE),
			...paths("ls-files", "--others", "--exclude-standard", "--", ...SOURCE),
		]);
	} catch {
		return servedCommitLine(served, undefined);
	}
}

export default class ServedCommitReporter implements Reporter {
	private onRuntime = false;

	onBegin(config: FullConfig): void {
		this.onRuntime = config.projects.some(
			({ use }) => use.baseURL && new URL(use.baseURL).origin === RUNTIME,
		);
		if (this.onRuntime) console.log(readLine());
	}

	onEnd(): void {
		if (this.onRuntime) console.log(`\n${readLine()}`);
	}
}
