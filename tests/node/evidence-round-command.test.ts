// The evidence round run whole (#693 retro): scripts/evidence-round.sh in a throwaway repository
// whose HEAD the stand-in runtime checkout serves, with stand-ins for the suites, verify and
// residue that print how they were called. The cases read what it runs and what it refuses, and
// what scripts/whole-suites.sh, which it asks for, runs and leaves (#696 retro).

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import {
	GIT,
	ROOT,
	Sandbox,
	expectAsWanted,
	misses,
	runProgram,
	tool,
	type Wanted,
} from "./host-commands.helpers.ts";

const SUITES = ["public-cards", "public-demo-dataset", "public-news", "public-shell"];

class RoundBox extends Sandbox {
	/** The commit the ticket started from; HEAD changes `public-news` alone. */
	base = "";

	constructor() {
		super("evidence-round");
		this.setUp(() => {
			this.folders("repo/scripts", "home/dev", "693/runs", "693/reviews", "bin");
			for (const script of ["evidence-round.sh", "memory-room.sh", "whole-suites.sh"]) {
				copyFileSync(join(ROOT, "scripts", script), this.path(`repo/scripts/${script}`));
			}
			this.script(
				"repo/scripts/dev-runtime-env.sh",
				'echo "called: $*"; echo "failed pages: $PLAYWRIGHT_OUTPUT_DIR"; echo "beside it:" $(ls "$(dirname "$PLAYWRIGHT_OUTPUT_DIR")"); exit "${SUITES_EXIT:-0}"',
			);
			// The pin's check has cases of its own (check-node-command.test.ts).
			this.script("repo/scripts/check-node.sh", "exit 0");
			this.script("repo/scripts/dev-runtime-verify.sh", 'echo "VERIFY: PASS"');
			this.script(
				"repo/scripts/dev-runtime-residue.sh",
				'if [ -n "${LEFT:-}" ]; then echo "$LEFT"; echo "RESIDUE: FOUND"; exit 1; fi; echo "RESIDUE: NONE"',
			);
			for (const suite of SUITES) this.write(`repo/tests/browser/${suite}.spec.ts`, "");
			const git = (...args: string[]) =>
				execFileSync(GIT, ["-C", this.path("repo"), ...args], {
					encoding: "utf8",
					stdio: ["ignore", "pipe", "ignore"],
				}).trim();
			const commit = () => {
				git("add", "-A");
				git("-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "x");
				return git("rev-parse", "--short=8", "HEAD");
			};
			git("init", "-q");
			this.base = commit();
			this.write("repo/tests/browser/public-news.spec.ts", "// a changed case\n");
			commit();
			execFileSync(GIT, [
				"clone",
				"-q",
				this.path("repo"),
				this.path("home/dev/songhealth-quadlet"),
			]);
		});
	}
}

/**
 * Runs scripts/whole-suites.sh on what the ticket changed; the suites exit with `suites`. The box's
 * `bin` comes first on the PATH.
 */
const wholeSuites = (box: RoundBox, suites = 0) =>
	runProgram(
		box,
		tool("bash"),
		[box.path("repo/scripts/whole-suites.sh"), box.path("693/runs"), box.base],
		{
			env: {
				PATH: `${box.path("bin")}:${process.env.PATH!}`,
				HOME: box.path("home"),
				SUITES_EXIT: String(suites),
				EVIDENCE_ROUND_MIN_MIB: "1",
			},
		},
	);

/**
 * Runs the round with `args`; `calls` are the lines its browser step's file must hold. The changed
 * suite has passed whole, unless `whole` is false, in a worktree with changes when `dirty`. `left`
 * is what the runtime holds of an earlier run's.
 */
async function round(
	args: string[],
	wanted: Wanted,
	{ reviewed = true, whole = true, dirty = false, left = "", calls = [] as string[] } = {},
): Promise<void> {
	const box = new RoundBox();
	try {
		if (reviewed) box.write(`693/reviews/${box.base}..21af47a-spec.md`, "a report\n");
		const draft = box.path("repo/draft.txt");
		if (dirty) writeFileSync(draft, "");
		if (whole) await wholeSuites(box);
		rmSync(draft, { force: true });
		// Neither is the review's report.
		box.write("693/reviews/gate-A.md", "the frontend gate's\n");
		box.write("693/reviews/eb07616-21af47a-brief.md", "the reviewers' brief\n");
		const env = {
			PATH: process.env.PATH!,
			HOME: box.path("home"),
			EVIDENCE_ROUND_MIN_MIB: "1",
			LEFT: left,
		};
		const command = [box.path("repo/scripts/evidence-round.sh"), box.path("693/runs/round-1")];
		const ran = await runProgram(box, tool("bash"), [...command, ...args], { env });
		const browser = box.read("693/runs/round-1/browser.txt") ?? "";
		const reads = box.read("693/runs/round-1/public-reads.txt") ?? "";
		const wrong = calls
			.filter((call) => !browser.split("\n").includes(call))
			.map((call) => `the browser step lacks "${call}": ${browser}`);
		// Each step's failed pages stay in the round, apart from the other step's (#695 retro).
		for (const [step, output] of Object.entries({ browser, "public-reads": reads })) {
			const folder = box.path(`693/runs/round-1/${step}-failed`);
			if (wanted.want === 0 && !output.includes(`failed pages: ${folder}\n`)) {
				wrong.push(`the ${step} step keeps no failed page in ${folder}: ${output}`);
			}
		}
		if (wanted.want !== 0 && browser) wrong.push(`a refused round ran the suites: ${browser}`);
		expectAsWanted(ran, misses(ran, wanted, wrong));
	} finally {
		box.remove();
	}
}

describe("the evidence round", () => {
	it("runs the full suite when no suite is named", () =>
		round([], { want: 0, has: ["VERIFY: PASS"] }, { calls: ["called: npm run test:browser"] }));

	it("runs the suites named, with the three that read the shared parts, each once, but for those that have passed whole at this commit", () =>
		round(
			["--wait", "--suites", "public-news", "tests/browser/public-cards.spec.ts"],
			{
				want: 0,
				has: ["RESIDUE: NONE", "whole/public-demo-dataset-", "whole/public-news-"],
			},
			{
				calls: [
					"called: npm run test:browser -- tests/browser/public-cards.spec.ts tests/browser/public-shell.spec.ts",
				],
			},
		));

	it("takes the suites with commas between them too", () =>
		round(
			["--suites", "public-news,public-cards"],
			{ want: 0, has: ["whole/public-news-"] },
			{
				calls: [
					"called: npm run test:browser -- tests/browser/public-cards.spec.ts tests/browser/public-shell.spec.ts",
				],
			},
		));

	it("runs no browser suite when each one named has passed whole at this commit, never the full suite", async () => {
		const box = new RoundBox();
		try {
			box.write(`693/reviews/${box.base}..21af47a-spec.md`, "a report\n");
			const git = (...args: string[]) =>
				execFileSync(GIT, ["-C", box.path("repo"), ...args], { encoding: "utf8" }).trim();
			const head = git("rev-parse", "HEAD");
			for (const suite of SUITES) {
				const blob = git("rev-parse", `HEAD:tests/browser/${suite}.spec.ts`);
				box.write(
					`693/runs/whole/${suite}-${blob}.txt`,
					`  12 passed (3.0m)\n\nwhole-suites: passed at ${head}\n`,
				);
			}
			const ran = await runProgram(
				box,
				tool("bash"),
				[
					box.path("repo/scripts/evidence-round.sh"),
					box.path("693/runs/round-1"),
					"--suites",
					"public-news",
				],
				{
					env: {
						PATH: process.env.PATH!,
						HOME: box.path("home"),
						EVIDENCE_ROUND_MIN_MIB: "1",
					},
				},
			);
			assert.equal(ran.code, 0, ran.out + ran.err);
			assert.equal(ran.out.match(/^whole at this commit: 12 passed /gm)?.length, 4, ran.out);
			assert.equal(box.read("693/runs/round-1/browser.txt") ?? "", "");
			assert.match(ran.out, /RESIDUE: NONE/);
		} finally {
			box.remove();
		}
	});

	it("runs a named suite again whose whole run was of a worktree with changes", () =>
		round(
			["--suites", "public-news"],
			{ want: 0, lacks: ["whole at this commit"] },
			{
				dirty: true,
				calls: [
					"called: npm run test:browser -- tests/browser/public-cards.spec.ts tests/browser/public-demo-dataset.spec.ts tests/browser/public-news.spec.ts tests/browser/public-shell.spec.ts",
				],
			},
		));

	it("refuses a suite that is not there, and --suites with none", async () => {
		await round(["--suites", "public-nwes"], { want: 2, has: ["no suite public-nwes"] });
		await round(["--suites"], { want: 2, has: ["usage:"] });
	});

	it("refuses to start before the code review's report is in the ticket's folder", () =>
		round([], { want: 2, has: ["no /code-review report"] }, { reviewed: false }));

	it("refuses to start before a suite the ticket changed, and that it does not name, has passed whole, and names the command", async () => {
		const wanted = {
			want: 2,
			has: ["public-news", "scripts/whole-suites.sh"],
			lacks: ["public-cards"],
		};
		await round([], wanted, { whole: false });
		await round(["--suites", "public-shell"], wanted, { whole: false });
	});

	// #701 retro: it refused a suite it was about to run whole.
	it("runs a suite the ticket changed that it names and that has not passed whole", () =>
		round(
			["--suites", "public-news"],
			{ want: 0, has: ["RESIDUE: NONE"], lacks: ["whole at this commit"] },
			{
				whole: false,
				calls: [
					"called: npm run test:browser -- tests/browser/public-cards.spec.ts tests/browser/public-demo-dataset.spec.ts tests/browser/public-news.spec.ts tests/browser/public-shell.spec.ts",
				],
			},
		));

	it("starts without one when told", () =>
		round(
			["--before-review"],
			{ want: 0 },
			{ reviewed: false, whole: false, calls: ["called: npm run test:browser"] },
		));

	// #702 retro: a run that timed out had left 15 Documents, which the round found at its end.
	it("refuses to start while an earlier run's fixtures are on the runtime, and names them and the command that removes them", () =>
		round(
			[],
			{
				want: 2,
				has: ["LEFT: 15 synthetic documents entries", "scripts/remove-synthetic.ts --apply"],
			},
			{ left: "LEFT: 15 synthetic documents entries" },
		));

	it("refuses an argument it does not know", () => round(["--wiat"], { want: 2, has: ["usage:"] }));
});

describe("the changed suites run whole", () => {
	it("runs each once as it stands, again once it changes, and counts a failed run as none", async () => {
		const box = new RoundBox();
		try {
			const passed = () =>
				readdirSync(box.path("693/runs/whole")).filter((name) =>
					/^public-news-[0-9a-f]{40}\.txt$/.test(name),
				).length;
			const failed = await wholeSuites(box, 1);
			assert.deepEqual([failed.code, passed()], [1, 0], failed.out + failed.err);
			const first = await wholeSuites(box);
			assert.deepEqual([first.code, passed()], [0, 1], first.out + first.err);
			assert.match(first.out, /^public-news: passed, /m);
			assert.doesNotMatch(first.out, /public-cards/);
			const again = await wholeSuites(box, 1);
			assert.deepEqual([again.code, passed()], [0, 1], again.out + again.err);
			box.write("repo/tests/browser/public-news.spec.ts", "// changed by a review's fix\n");
			const changed = await wholeSuites(box);
			assert.deepEqual([changed.code, passed()], [0, 2], changed.out + changed.err);
		} finally {
			box.remove();
		}
	});

	// #707 retro: a suite that was still running was read, and told, as one that had failed.
	it("calls a run's file failed only once it has failed", async () => {
		const box = new RoundBox();
		try {
			const files = () =>
				readdirSync(box.path("693/runs/whole")).filter((name) => /^public-news-/.test(name));
			await wholeSuites(box, 1);
			assert.deepEqual(files(), ["public-news-failed.txt"]);
			await wholeSuites(box);
			const [passed, ...others] = files();
			assert.deepEqual(others, [], "the failed run's file goes once the suite runs again");
			const during = /^beside it:.*$/m.exec(box.read(`693/runs/whole/${passed}`) ?? "")?.[0] ?? "";
			assert.match(during, / public-news-running\.txt\b/);
			assert.doesNotMatch(during, /public-news-failed\.txt/);
		} finally {
			box.remove();
		}
	});

	// #698 retro: the page changed and the suite did not, and it first failed in the round.
	it("runs the suite that opens every list with them, unless it has passed at this very commit", async () => {
		const box = new RoundBox();
		try {
			const dataset = async () => {
				const { out } = await wholeSuites(box);
				return out.split("\n").find((line) => line.startsWith("public-demo-dataset: "));
			};
			assert.match((await dataset()) ?? "", /: passed, /, "a suite the ticket did not change");
			assert.match((await dataset()) ?? "", /: passed at this commit, /, "the same commit");
			box.write("repo/src.txt", "a page's change\n");
			assert.match((await dataset()) ?? "", /: passed, /, "a page changed after its run");
		} finally {
			box.remove();
		}
	});

	// #698 retro: Claude Code stopped the suites for low memory part-way.
	it("reads the memory before each suite and waits until there is room", async () => {
		const box = new RoundBox();
		try {
			// Too little at the first reading and at the third, before the second suite.
			box.script(
				"bin/awk",
				'n=$(($(cat "$0.n" 2>/dev/null || echo 0) + 1)); echo $n >"$0.n"; [ $((n % 2)) = 1 ] && echo 0 || echo 9000',
			);
			box.script("bin/sleep", 'echo "$*" >>"$0.calls"');
			const ran = await wholeSuites(box);
			assert.equal(ran.code, 0, ran.out + ran.err);
			assert.equal(box.read("bin/sleep.calls"), "30\n30\n");
			assert.deepEqual(
				(box.read("693/runs/whole/room.txt") ?? "").match(/\d+ MiB available/g),
				["0", "9000", "0", "9000"].map((read) => `${read} MiB available`),
			);
		} finally {
			box.remove();
		}
	});
});
