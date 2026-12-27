// The evidence round run whole (#693 retro): scripts/evidence-round.sh in a throwaway repository
// whose HEAD the stand-in runtime checkout serves, with stand-ins for the suites, verify and
// residue that print how they were called. The cases read what it runs and what it refuses.

import { execFileSync } from "node:child_process";
import { copyFileSync } from "node:fs";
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
	constructor() {
		super("evidence-round");
		this.setUp(() => {
			this.folders("repo/scripts", "home/dev", "693/runs", "693/reviews");
			copyFileSync(
				join(ROOT, "scripts/evidence-round.sh"),
				this.path("repo/scripts/evidence-round.sh"),
			);
			this.script(
				"repo/scripts/dev-runtime-env.sh",
				'echo "called: $*"; echo "failed pages: $PLAYWRIGHT_OUTPUT_DIR"',
			);
			this.script("repo/scripts/dev-runtime-verify.sh", 'echo "VERIFY: PASS"');
			this.script("repo/scripts/dev-runtime-residue.sh", 'echo "RESIDUE: NONE"');
			for (const suite of SUITES) this.write(`repo/tests/browser/${suite}.spec.ts`, "");
			const git = (...args: string[]) =>
				execFileSync(GIT, ["-C", this.path("repo"), ...args], { stdio: "ignore" });
			git("init", "-q");
			git("add", "-A");
			git("-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "x");
			execFileSync(GIT, [
				"clone",
				"-q",
				this.path("repo"),
				this.path("home/dev/songhealth-quadlet"),
			]);
		});
	}
}

/** Runs the round with `args`; `calls` are the lines its browser step's file must hold. */
async function round(
	args: string[],
	wanted: Wanted,
	{ reviewed = true, calls = [] as string[] } = {},
): Promise<void> {
	const box = new RoundBox();
	try {
		if (reviewed) box.write("693/reviews/eb07616..21af47a-spec.md", "a report\n");
		// Neither is the review's report.
		box.write("693/reviews/gate-A.md", "the frontend gate's\n");
		box.write("693/reviews/eb07616-21af47a-brief.md", "the reviewers' brief\n");
		const env = {
			PATH: process.env.PATH!,
			HOME: box.path("home"),
			EVIDENCE_ROUND_MIN_MIB: "1",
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

	it("runs the suites named, with the three that read the shared parts, each once", () =>
		round(
			["--wait", "--suites", "public-news", "tests/browser/public-cards.spec.ts"],
			{ want: 0, has: ["RESIDUE: NONE"] },
			{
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

	it("starts without one when told", () =>
		round(
			["--before-review"],
			{ want: 0 },
			{ reviewed: false, calls: ["called: npm run test:browser"] },
		));

	it("refuses an argument it does not know", () => round(["--wiat"], { want: 2, has: ["usage:"] }));
});
