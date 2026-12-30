// The Node check run whole (#661 retro): scripts/check-node.sh against the pin of this checkout's
// `package.json`, with a stand-in `node` on a private PATH that answers another version. And the
// commands that ask it before their first step: scripts/local-checks.sh (#684 retro: a run outside
// `fnm exec` failed six node tests on the other Node, minutes in), scripts/whole-suites.sh and
// scripts/evidence-round.sh (#705 retro: four suites read "failed" that had not started).

import { readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import {
	ROOT,
	Sandbox,
	expectAsWanted,
	misses,
	runProgram,
	tool,
	type Wanted,
} from "./host-commands.helpers.ts";

const { engines } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as {
	engines: { node: string };
};
const PINNED = engines.node;
const [major, minor, patch] = PINNED.split(".").map(Number) as [number, number, number];

/** A PATH whose `node` says it is `$RUNNING`, and is the real one for anything else. */
class NodeBox extends Sandbox {
	constructor() {
		super("check-node");
		this.setUp(() => {
			this.folders("bin");
			for (const name of ["bash", "dirname", "realpath"])
				symlinkSync(tool(name), this.path(`bin/${name}`));
			this.script(
				"bin/node",
				`case "$*" in *process.versions.node*) echo "$RUNNING";; *) exec "${process.execPath}" "$@";; esac`,
			);
		});
	}
}

async function check(running: string, wanted: Wanted): Promise<void> {
	const box = new NodeBox();
	try {
		const env = { PATH: box.path("bin"), RUNNING: running };
		const ran = await runProgram(box, tool("bash"), [join(ROOT, "scripts/check-node.sh")], { env });
		expectAsWanted(ran, misses(ran, wanted));
	} finally {
		box.remove();
	}
}

describe("the Node check", () => {
	it("passes on the pinned version", () => check(PINNED, { want: 0, lacks: ["check-node:"] }));

	for (const [name, running] of [
		["another patch", `${major}.${minor}.${patch + 1}`],
		["another minor", `${major}.${minor + 1}.${patch}`],
		["another major", `${major + 1}.${minor}.${patch}`],
	] as const)
		it(`stops on ${name}, and says how to run on the pinned one`, () =>
			check(running, {
				want: 1,
				has: [`running Node ${running}`, `pins ${PINNED}`, "fnm exec <command>"],
			}));

	for (const [command, args, first] of [
		["local-checks", [], "typecheck:"],
		["whole-suites", ["HEAD"], "public-demo-dataset:"],
		["evidence-round", [], "evidence-round:"],
	] as const)
		it(`stops scripts/${command}.sh before its first step`, async () => {
			const box = new NodeBox();
			try {
				for (const name of ["mkdir", "git", "wc", "date", "grep"])
					symlinkSync(tool(name), box.path(`bin/${name}`));
				box.script("bin/npm", "echo THE-CHECKS-RAN >&2; exit 1");
				const env = { PATH: box.path("bin"), RUNNING: `${major}.${minor}.${patch + 1}` };
				const ran = await runProgram(
					box,
					tool("bash"),
					[join(ROOT, `scripts/${command}.sh`), box.path("out"), ...args],
					{ env },
				);
				const wanted = { want: 2, has: ["fnm exec <command>"], lacks: [first] };
				expectAsWanted(ran, misses(ran, wanted));
			} finally {
				box.remove();
			}
		});
});
