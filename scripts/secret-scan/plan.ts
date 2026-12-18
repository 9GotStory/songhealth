// What scripts/secret-scan.ts decides without running anything (#617): the pinned Gitleaks, the
// repository's exceptions and the commits CI reads. It imports nothing, so node:test checks it
// directly (tests/node/secret-scan-plan.test.ts).

/**
 * The one Gitleaks version the commit checks, CI and scripts/leak-check.ts run, and CI's download
 * of it: the release's own asset and the SHA-256 its checksums file gives
 * (https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1). The workstation's is Fedora's
 * package of the same version (#617).
 */
export const GITLEAKS = {
	version: "8.30.1",
	asset: "gitleaks_8.30.1_linux_x64.tar.gz",
	url: "https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz",
	sha256: "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb",
};

/** Why `gitleaks version`'s output is refused, or nothing when it is the pinned version. */
export function versionRefusal(printed: string): string | undefined {
	const version = printed.trim().replace(/^v/, "");
	if (version === GITLEAKS.version) return undefined;
	if (version === "") return `gitleaks printed no version (pinned: ${GITLEAKS.version})`;
	return `gitleaks ${version} is not the pinned ${GITLEAKS.version} (scripts/secret-scan/plan.ts)`;
}

/** Why a download whose SHA-256 is `actual` is refused, or nothing when it is the pinned one. */
export function checksumRefusal(actual: string): string | undefined {
	if (actual.toLowerCase() === GITLEAKS.sha256.toLowerCase()) return undefined;
	return `${GITLEAKS.asset} has SHA-256 ${actual}, not the pinned ${GITLEAKS.sha256}: refused`;
}

/** The exceptions `.gitleaksignore` holds, and what in it is wrong, by line. */
interface Exceptions {
	fingerprints: Set<string>;
	problems: string[];
}

const REASON = /^#\s*Reason:\s*\S/;
const APPROVED = /^#\s*Approved:\s*Product Owner, #\d+ comment \d+/;
// Gitleaks' own form: `<commit>:<file>:<rule>:<line>` for a commit's finding,
// `<file>:<rule>:<line>` for one in any commit; it splits a line at each colon, so a file's name
// holds none (gitleaks 8.30.1, detect/detect.go `AddGitleaksIgnore` and `AddFinding`).
const FINGERPRINT = /^(?:[0-9a-f]{40}:)?[^:]+:[A-Za-z0-9_-]+:\d+$/;

/**
 * Reads the exceptions file: groups of lines between blank lines, each group's exceptions under a
 * `# Reason:` line and a `# Approved:` line that cites the Product Owner's comment (#617; #506
 * D17).
 */
export function exceptionsOf(text: string): Exceptions {
	const fingerprints = new Set<string>();
	const problems: string[] = [];
	const groups: { number: number; text: string }[][] = [[]];
	for (const [index, line] of text.split("\n").entries()) {
		if (line.trim() === "") groups.push([]);
		else groups.at(-1)!.push({ number: index + 1, text: line.trim() });
	}
	for (const group of groups) {
		const reason = group.some(({ text }) => REASON.test(text));
		const approved = group.some(({ text }) => APPROVED.test(text));
		for (const { number, text } of group) {
			if (text.startsWith("#")) continue;
			if (!FINGERPRINT.test(text)) {
				problems.push(
					`line ${number}: not a fingerprint (<commit>:<file>:<rule>:<line> or <file>:<rule>:<line>)`,
				);
				continue;
			}
			if (!reason) problems.push(`line ${number}: its group has no "# Reason: <why>" line`);
			if (!approved)
				problems.push(
					`line ${number}: its group has no "# Approved: Product Owner, #<issue> comment <id>" line`,
				);
			fingerprints.add(text);
		}
	}
	return { fingerprints, problems };
}

/** A finding: in the staged changes, or in a commit. */
export interface Finding {
	commit?: string;
	file: string;
	rule: string;
	line: number;
}

/** Whether an exception names the finding: in any commit, or in its own commit. */
export function isExcepted(fingerprints: Set<string>, finding: Finding): boolean {
	const anywhere = `${finding.file}:${finding.rule}:${finding.line}`;
	if (fingerprints.has(anywhere)) return true;
	return finding.commit !== undefined && fingerprints.has(`${finding.commit}:${anywhere}`);
}

const COMMIT = /^[0-9a-f]{40}$/;

/**
 * The commits CI reads, as `git rev-list` takes them, from the workflow's event: a pull request's
 * own commits, or those a push adds; a push that creates a branch adds what `main` lacks.
 */
export function ciRange(eventName: string, event: unknown): string | { error: string } {
	const payload = event as {
		pull_request?: { base?: { sha?: unknown }; head?: { sha?: unknown } };
		before?: unknown;
		after?: unknown;
	};
	const commit = (value: unknown) =>
		typeof value === "string" && COMMIT.test(value) ? value : undefined;
	const none = { error: `the ${eventName} event names no commit to read` };
	if (eventName === "pull_request") {
		const base = commit(payload.pull_request?.base?.sha);
		const head = commit(payload.pull_request?.head?.sha);
		return base !== undefined && head !== undefined ? `${base}..${head}` : none;
	}
	if (eventName === "push") {
		const [before, after] = [commit(payload.before), commit(payload.after)];
		if (before === undefined || after === undefined) return none;
		return /^0+$/.test(before) ? `origin/main..${after}` : `${before}..${after}`;
	}
	return { error: `no commits to read for a ${eventName} event` };
}
