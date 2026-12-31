// The commit checks run whole (#636): each case starts `.githooks/pre-commit` as git does, in a
// throwaway repository, with stand-ins on a private PATH for the tools the hook calls. The
// stand-ins check nothing: a case says which of them fail, and reads what the hook ran and printed.

import { readdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";

import {
	GIT,
	ROOT,
	Sandbox,
	expectAsWanted,
	gitIn,
	misses,
	runProgram,
	tool,
	type Ran,
} from "./host-commands.helpers.ts";

const REPO = "repository";
const EXPORT = "home/.local/state/songhealth-migration/WordPress.2026-01-01.xml";

const COMMENT_WIDTH = "node --test tests/node/comment-width.test.ts";
const NODE_TESTS = "node --test tests/node/invisible-characters.test.ts";
const LEAK_CHECK = "node scripts/leak-check.ts --staged";
const SECRET_SCAN = "node scripts/secret-scan.ts --staged";
const ESLINT = "eslint --no-warn-ignored -- page.ts";
const SHELLCHECK = "npm run --silent lint:shell";
const EXPORT_CHECK = "node scripts/migration.ts leak-check";
/** The checks of every commit but the two scans, which the hook runs one after the other. */
const ALWAYS = [
	"npm run --silent format:check",
	COMMENT_WIDTH,
	"npm run --silent knip",
	"npm run --silent typecheck",
	"npm run --silent jscpd",
	NODE_TESTS,
];
const SCANS = [LEAK_CHECK, SECRET_SCAN];
/** The checks of a commit that stages code and a shell script where an export exists. */
const LONG = [...ALWAYS, ESLINT, SHELLCHECK, EXPORT_CHECK];

/** What the two scans print on a commit they pass. */
const PASSED = "leak-check: a word on standard error\nsecret-scan: a word on standard error\n";

/**
 * The stand-in for every tool, by the name it is called by. It writes its command line to
 * `$STAND/calls`, and where `$STAND_FAIL` holds a part of that line, one part a line, it prints
 * two lines, those of `$STAND_MARKS` between them, and exits 3. With `$STAND_TOGETHER`, a check
 * other than a scan goes on only once that many have started, and fails after ten seconds without
 * them. `$STAND_HANG` makes such a check start a process of its own and wait for it, both named in
 * `$STAND/pids`.
 */
const STAND_IN = `line="\${0##*/} $*"
printf '%s\\n' "$line" >> "$STAND/calls"
fails=
while IFS= read -r part; do
	[ -n "$part" ] || continue
	case "$line" in *"$part"*) fails=1;; esac
done <<END
$STAND_FAIL
END
[ -z "$fails" ] || echo "first line of $line"
case "$line" in
*check-node*) ;;
*scripts/leak-check.ts*) echo "leak-check: a word on standard output"; echo "leak-check: a word on standard error" >&2;;
*scripts/secret-scan.ts*) echo "secret-scan: a word on standard output"; echo "secret-scan: a word on standard error" >&2;;
*)
	echo x >> "$STAND/started"
	if [ -n "$STAND_HANG" ]; then
		sleep 30 &
		echo "$$ $!" >> "$STAND/pids"
		wait
	fi
	tries=0
	while [ "$(grep -c x "$STAND/started")" -lt "\${STAND_TOGETHER:-0}" ]; do
		tries=$((tries+1))
		[ "$tries" -le 100 ] || { echo "$line: the others had not started" >&2; exit 4; }
		sleep 0.1
	done;;
esac
[ -z "$fails" ] || { [ -z "$STAND_MARKS" ] || printf '%s\\n' "$STAND_MARKS"; echo "last line of $line" >&2; exit 3; }`;

/** What a commit stages, and whether the workstation holds a Legacy site export. */
interface Commit {
	staged: readonly string[];
	exported?: boolean;
}
const WHOLE: Commit = { staged: ["page.ts", "tool.sh", "note.md"], exported: true };

class CommitBox extends Sandbox {
	constructor({ staged, exported = false }: Commit) {
		super("pre-commit");
		this.setUp(() => {
			this.folders("bin", "home", "stand", "tmp", REPO);
			for (const name of ["bash", "grep", "mktemp", "rm", "setsid", "sleep"])
				symlinkSync(tool(name), this.path(`bin/${name}`));
			symlinkSync(GIT, this.path("bin/git"));
			for (const name of ["bin/node", "bin/npm"]) this.script(name, STAND_IN);
			this.script(`${REPO}/scripts/check-node.sh`, STAND_IN);
			this.script(`${REPO}/node_modules/.bin/eslint`, STAND_IN);
			this.write(`${REPO}/scripts/migration.ts`, "");
			this.write(`${REPO}/.astro/types.d.ts`, "");
			for (const file of staged) this.write(`${REPO}/${file}`, "x\n");
			if (exported) this.write(EXPORT, "");
			this.git("init", "-q");
			this.git("add", "--", ...staged);
		});
	}
	git(...args: string[]): string {
		return gitIn(this.path(REPO), this.path("home"), ...args);
	}
	run(env: NodeJS.ProcessEnv = {}, during?: (pid: number) => Promise<void>): Promise<Ran> {
		return runProgram(this, tool("bash"), [join(ROOT, ".githooks/pre-commit")], {
			cwd: this.path(REPO),
			env: {
				PATH: this.path("bin"),
				HOME: this.path("home"),
				TMPDIR: this.path("tmp"),
				STAND: this.path("stand"),
				...env,
			},
			during,
		});
	}
	lines(rel: string): string[] {
		return (this.read(rel) ?? "").split("\n").filter(Boolean);
	}
	/** The ways the checks that ran differ from `wanted`, and what the run left behind. */
	wrongCalls(wanted: readonly string[]): string[] {
		const calls = this.lines("stand/calls");
		return [
			...wanted
				.map((name) => ({ name, runs: calls.filter((call) => call.startsWith(name)).length }))
				.filter(({ runs }) => runs !== 1)
				.map(({ name, runs }) => `ran ${runs} times: ${name}`),
			...calls
				.filter((call) => !wanted.some((name) => call.startsWith(name)))
				.map((call) => `ran too: ${call}`),
			...readdirSync(this.path("tmp")).map((name) => `left in TMPDIR: ${name}`),
		];
	}
}

async function withCommit(commit: Commit, use: (box: CommitBox) => Promise<void>): Promise<void> {
	const box = new CommitBox(commit);
	try {
		await use(box);
	} finally {
		box.remove();
	}
}

/** The ways a failed check's report is missing or broken up: its command, then all it printed. */
function unreported(ran: Ran, command: string): string[] {
	const [head, first, last] = ["pre-commit: ", "first line of ", "last line of "];
	const lines = ran.err.split("\n");
	const at = lines.findIndex((line) => line.startsWith(`${head}${command}`));
	const line = (lines[at] ?? "").slice(head.length).replace("node_modules/.bin/", "");
	const whole =
		at >= 0 &&
		lines[at + 1] === `${first}${line.replace(/ failed$/, "")}` &&
		lines[at + 2] === `${last}${line.replace(/ failed$/, "")}`;
	return whole ? [] : [`no whole report of ${command}`];
}

/** Whether a process still runs. */
function runs(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
}

/** Waits up to ten seconds for `met`, and says whether it was. */
async function until(met: () => boolean): Promise<boolean> {
	for (let tries = 0; tries < 200; tries += 1) {
		if (met()) return true;
		await sleep(50);
	}
	return met();
}

describe("the commit checks", () => {
	it("all run on a commit that stages code and a shell script, and print what the scans say", () =>
		withCommit(WHOLE, async (box) => {
			const ran = await box.run();
			expectAsWanted(ran, [
				...misses(ran, { want: 0 }, box.wrongCalls(["check-node.sh", ...LONG, ...SCANS])),
				...(ran.out + ran.err === PASSED ? [] : ["prints other than the scans' words"]),
			]);
		}));

	for (const { name, commit, more } of [
		{ name: "a document alone", commit: { staged: ["note.md"] }, more: [] },
		{ name: "code", commit: { staged: ["page.ts"] }, more: [ESLINT] },
		{ name: "a shell script", commit: { staged: ["tool.sh"] }, more: [SHELLCHECK] },
		{
			name: "a commit hook",
			commit: { staged: [".githooks/commit-msg"] },
			more: [SHELLCHECK],
		},
		{
			name: "a document, where an export exists",
			commit: { staged: ["note.md"], exported: true },
			more: [EXPORT_CHECK],
		},
	])
		it(`run under their own conditions: ${name}`, () =>
			withCommit(commit, async (box) => {
				const ran = await box.run();
				const wanted = ["check-node.sh", ...ALWAYS, ...SCANS, ...more];
				expectAsWanted(ran, misses(ran, { want: 0 }, box.wrongCalls(wanted)));
			}));

	it("start only once the Node check has passed", () =>
		withCommit(WHOLE, async (box) => {
			const ran = await box.run({ STAND_FAIL: "check-node.sh" });
			const has = ["pre-commit: scripts/check-node.sh failed\nfirst line of check-node.sh"];
			expectAsWanted(ran, misses(ran, { want: 1, has }, box.wrongCalls(["check-node.sh"])));
		}));

	it("start only where Astro has generated its types", () =>
		withCommit(WHOLE, async (box) => {
			box.unlink(`${REPO}/.astro/types.d.ts`);
			const ran = await box.run();
			const has = ["typecheck needs .astro/types.d.ts"];
			expectAsWanted(ran, misses(ran, { want: 1, has }, box.wrongCalls(["check-node.sh"])));
		}));

	for (const command of [...ALWAYS, `node_modules/.bin/${ESLINT}`, SHELLCHECK, EXPORT_CHECK])
		it(`stop the commit when one fails: ${command}`, () =>
			withCommit(WHOLE, async (box) => {
				const ran = await box.run({ STAND_FAIL: command.replace("node_modules/.bin/", "") });
				expectAsWanted(ran, misses(ran, { want: 1 }, unreported(ran, command)));
			}));

	for (const command of SCANS)
		it(`stop the commit when a scan fails: ${command}`, () =>
			withCommit(WHOLE, async (box) => {
				const ran = await box.run({ STAND_FAIL: command });
				const failed = `pre-commit: ${command.replace("node ", "")} failed\n`;
				const has = [`last line of ${command}\n${failed}`];
				expectAsWanted(ran, misses(ran, { want: 1, has }));
			}));

	it("run side by side", () =>
		withCommit(WHOLE, async (box) => {
			const ran = await box.run({ STAND_TOGETHER: String(LONG.length) });
			const calls = box.wrongCalls(["check-node.sh", ...LONG, ...SCANS]);
			expectAsWanted(ran, misses(ran, { want: 0 }, calls));
		}));

	it("each report a failure of their own, whole, when two print at the same time", () =>
		withCommit(WHOLE, async (box) => {
			const ran = await box.run({
				STAND_FAIL: "knip\ntypecheck",
				STAND_TOGETHER: String(LONG.length),
			});
			const wrong = ["knip", "typecheck"].flatMap((name) =>
				unreported(ran, `npm run --silent ${name}`),
			);
			const calls = box.wrongCalls(["check-node.sh", ...LONG, ...SCANS]);
			expectAsWanted(ran, misses(ran, { want: 1 }, [...wrong, ...calls]));
		}));

	it("report a failed scan and a failed check beside it", () =>
		withCommit(WHOLE, async (box) => {
			const ran = await box.run({ STAND_FAIL: `${LEAK_CHECK}\nknip` });
			const has = ["pre-commit: scripts/leak-check.ts --staged failed\n"];
			expectAsWanted(ran, misses(ran, { want: 1, has }, unreported(ran, "npm run --silent knip")));
		}));

	it("end on the name of each check that failed, and of each test it names, once", () =>
		withCommit(WHOLE, async (box) => {
			const ran = await box.run({
				STAND_FAIL: `${SECRET_SCAN}\n${COMMENT_WIDTH}\nknip`,
				STAND_MARKS: [
					"▶ a suite",
					"  ✔ passes (1.5ms)",
					"  ✖ has a word (22.015264ms)",
					"✖ a suite (81ms)",
					"✖ failing tests:",
					"✖ has a word (22.015264ms)",
				].join("\n"),
			});
			const named = "    ✖ has a word\n    ✖ a suite\n";
			const end = `pre-commit: failed, each reported above:\n  scripts/secret-scan.ts --staged\n  ${COMMENT_WIDTH}\n${named}  npm run --silent knip\n${named}`;
			const wrong = ran.err.endsWith(end) ? [] : ["does not end on what failed"];
			expectAsWanted(ran, misses(ran, { want: 1 }, wrong));
		}));

	for (const { name, signal, group, want } of [
		{ name: "Ctrl-C in a terminal", signal: "SIGINT", group: true, want: 130 },
		{ name: "Ctrl-\\ in a terminal", signal: "SIGQUIT", group: true, want: 131 },
		{ name: "a signal to the hook alone", signal: "SIGTERM", group: false, want: 143 },
		{ name: "a closed terminal", signal: "SIGHUP", group: true, want: 129 },
	] as const)
		it(`leave no process running after ${name}`, () =>
			withCommit(WHOLE, async (box) => {
				const pids = () => box.lines("stand/pids").flatMap((line) => line.split(" ").map(Number));
				try {
					let started = false;
					const ran = await box.run({ STAND_HANG: "1" }, async (pid) => {
						started = await until(() => box.lines("stand/pids").length === LONG.length);
						process.kill(group ? -pid : pid, signal);
					});
					const ended = await until(() => !pids().some(runs));
					expectAsWanted(
						ran,
						misses(ran, { want }, [
							...(started ? [] : ["the checks did not all start"]),
							...(ended ? [] : [`still running: ${pids().filter(runs).length}`]),
							...readdirSync(box.path("tmp")).map((left) => `left in TMPDIR: ${left}`),
						]),
					);
				} finally {
					for (const pid of pids().filter(runs)) process.kill(pid, "SIGKILL");
				}
			}));
});
