// The check before a text is posted to GitHub (#527 retro): scripts/post-check.ts, which Claude
// Code runs before each Bash call, as its PreToolUse hook. CI has no Gitleaks, so the cases that
// need it are skipped there.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import { objectAt, parseObject, stringAt } from "./json.helpers.ts";
import { fileURLToPath } from "node:url";

import { postedBy } from "../../scripts/post-check/plan.ts";

const HOOK = fileURLToPath(new URL("../../scripts/post-check.ts", import.meta.url));
const RULES = `[[rules]]\nid = "a"\nregex = '''(?i)zebrafjord'''\n`;
const gitleaks = spawnSync("gitleaks", ["version"]).status === 0;
const needsGitleaks = { skip: gitleaks ? false : "Gitleaks is not installed" };

describe("the texts a command posts", () => {
	it("are the files its options name", () => {
		for (const [command, files] of [
			["gh issue comment 1 --body-file a.md", ["a.md"]],
			["rtk gh pr create --title 'x' --body-file='b c.md'", ["b c.md"]],
			['cd /x && gh -R o/r pr edit 1 -F "a.md"', ["a.md"]],
			["gh release create v1 --notes-file n.md", ["n.md"]],
			['gh issue close 1 --comment "$(cat c.md)"', ["c.md"]],
			["gh api -X PATCH repos/o/r/issues/comments/1 -F body=@d.md", ["d.md"]],
			["gh api repos/o/r/issues --input e.json", ["e.json"]],
			["gh pr comment 1 --body 'a word'", []],
			["cat a.md | gh issue comment 1 --body-file -", ["-"]],
		] as const)
			assert.deepEqual(postedBy(command), files, command);
	});

	it("are none in a command that posts nothing", () => {
		for (const command of [
			"gh issue view 1 --comments",
			"gh api repos/o/r/issues/1 --jq .body",
			"gh pr checks 1 --watch",
			"git log --grep 'gh pr create'",
			"cat > run.sh <<'EOF'\ngh issue comment 1 --body-file <file>\nEOF",
		])
			assert.equal(postedBy(command), undefined, command);
	});

	it("keep the options that stand after a heredoc's mark", () => {
		const command = "gh issue comment 1 <<'X' --body-file a.md\n--body-file b.md\nX";
		assert.deepEqual(postedBy(command), ["a.md"]);
	});
});

describe("the hook before a Bash call", () => {
	/** Runs the hook on `command` in a folder holding `files`, with the private rules. */
	async function before(command: string, files: Record<string, string> = {}) {
		const home = await mkdtemp(join(tmpdir(), "songhealth-post-check-test-"));
		const temporary = join(home, "tmp");
		try {
			await mkdir(join(home, ".config/songhealth"), { recursive: true });
			await mkdir(temporary);
			await writeFile(join(home, ".config/songhealth/private-rules.toml"), RULES, { mode: 0o600 });
			for (const [name, text] of Object.entries(files)) await writeFile(join(home, name), text);
			const { status, stdout, stderr } = spawnSync(process.execPath, [HOOK], {
				cwd: "/",
				encoding: "utf8",
				env: { ...process.env, HOME: home, TMPDIR: temporary },
				input: JSON.stringify({ tool_name: "Bash", tool_input: { command }, cwd: home }),
			});
			assert.equal(status, 0, stderr);
			assert.deepEqual(await readdir(temporary), [], "a copy of the command was left");
			assert.equal(`${stdout}${stderr}`.toLowerCase().includes("zebrafjord"), false);
			if (stdout === "") return undefined;
			const answer = objectAt(parseObject(stdout), "hookSpecificOutput");
			assert.equal(answer.hookEventName, "PreToolUse");
			assert.equal(answer.permissionDecision, "deny");
			return stringAt(answer, "permissionDecisionReason");
		} finally {
			await rm(home, { recursive: true });
		}
	}

	it(
		"lets a post without a private name through, and any other command",
		needsGitleaks,
		async () => {
			const note = { "note.md": "Nothing here.\n" };
			assert.equal(await before("gh issue comment 1 --body-file note.md", note), undefined);
			assert.equal(await before("echo ZebraFJORD"), undefined);
		},
	);

	it("stops a file that holds a private name, by its line", needsGitleaks, async () => {
		const reason = await before("rtk gh issue comment 1 --body-file ~/note.md", {
			"note.md": "One.\nThe ZebraFJORD host.\n",
		});
		assert.match(reason ?? "", /note\.md:2: a private name/);
	});

	it("stops a private name in the command itself", needsGitleaks, async () => {
		const reason = await before("gh pr create --title 'ZebraFJORD' --body 'x'");
		assert.match(reason ?? "", /the command:1: a private name/);
	});

	it("stops a post whose text it cannot read", needsGitleaks, async () => {
		for (const file of ["missing.md", '"$B/note.md"', "-"]) {
			const reason = await before(`gh issue comment 1 --body-file ${file}`);
			assert.match(reason ?? "", /cannot be read/, file);
		}
	});
});
