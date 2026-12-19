// The commands the host runs, and their own output when it cannot be written (CODING_STANDARDS.md
// "Exposure"; #575 retro): each hears the loss, and no tool it runs holds that output unless it is
// listed here with its reason. It reads the sources of the commands that use
// scripts/command-failure.ts. What a command does once its output is lost is its ticket's to show.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

const SCRIPTS = new URL("../../scripts/", import.meta.url);

/** Commands that need no `outputLost`, each with why its exit status holds without it. */
const NOT_HEARD: Record<string, string> = {
	"leak-check.ts":
		"runs on the workstation, where Node's exit 1 on a lost output is its own refusal, so no commit passes by it (#527)",
	"secret-scan.ts":
		"runs in the commit hook and in CI, where Node's exit 1 on a lost output stops the commit or fails the job (#617)",
	"check-setup.ts":
		"runs on the workstation, where Node's exit 1 on a lost output reads as a setup to look at (#617)",
	"install-gitleaks.ts":
		"runs in CI, where Node's exit 1 on a lost output fails the job before the scan (#617)",
	"post-check.ts":
		"a Claude Code hook: once its output is lost no refusal reaches it, whatever the exit (#527 retro)",
	"release.ts":
		"runs on the workstation, where Node's exit 1 on a lost output is its own refused or failed (#586)",
	"validation-content.ts": "exits right after its last write, before the failed one is told (#571)",
};

const RESTORE = "recovery-set.ts hears a lost output itself (#566)";
const ALERT = "the alert command keeps the caller's output (#575 comment 7760871834, decision 4)";

/** Why each tool that holds its command's output may, in the order the file runs them. */
const HOLDS_OUTPUT: Record<string, string[]> = {
	"deployment.ts": [RESTORE],
	"nightly-recovery-set.ts": [RESTORE, ALERT],
	"release.ts": ["the image check writes its progress to the person's own terminal (#455)"],
	"watch.ts": [ALERT],
};

const commands = readdirSync(SCRIPTS)
	.filter((name) => name.endsWith(".ts") && name !== "command-failure.ts")
	.map((name) => ({ name, source: readFileSync(new URL(name, SCRIPTS), "utf8") }))
	.filter(({ source }) => source.includes('from "./command-failure.ts"'));

describe("a host command whose own output is lost", () => {
	it("reads the commands that use command-failure.ts", () => {
		const names = commands.map(({ name }) => name);
		for (const listed of [...Object.keys(NOT_HEARD), ...Object.keys(HOLDS_OUTPUT)])
			assert.ok(names.includes(listed), `${listed} is listed here and is no such command`);
	});

	for (const { name, source } of commands) {
		it(`${name} hears it on both streams, or is listed`, () => {
			const hears = source.includes("outputLost([process.stdout, process.stderr])");
			assert.notEqual(hears, name in NOT_HEARD, `${name}: outputLost, or a reason here`);
		});

		it(`${name} pipes each tool, but for those listed`, () => {
			const held = source.match(/stdio:\s*(?:"inherit"|\[[^\]]*"inherit"[^\]]*\])/g) ?? [];
			assert.equal(held.length, HOLDS_OUTPUT[name]?.length ?? 0, held.join("\n"));
		});
	}
});
