// Stops a `gh` command that would post a text scripts/leak-check.ts does not pass, such as a
// comment or a pull request's body, which no git hook sees (Product Owner, #527 comment 7799633818,
// item 1). Claude Code runs it before each Bash call, as a PreToolUse hook of the clone's
// .claude/settings.local.json (README "Private names"). It reads the call as JSON on its standard
// input and answers with a refusal, or with nothing, and then the call goes on.
//
// It reads the command's own text, so a title and a `--body` too, and each file an option names. A
// file it cannot read stops the post: one behind a shell variable, or standard input. A post inside
// a script the command runs is not seen, and a hook that fails to start stops nothing.

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { text } from "node:stream/consumers";
import { fileURLToPath } from "node:url";

import { failureText } from "./command-failure.ts";
import { postedBy } from "./post-check/plan.ts";

const LEAK_CHECK = fileURLToPath(new URL("leak-check.ts", import.meta.url));

/** Why the command is not to post, or nothing when it may. */
function refusal(command: string, files: string[], cwd: string): string | undefined {
	const folder = mkdtempSync(join(tmpdir(), "songhealth-post-check-"));
	try {
		const own = join(folder, "command");
		writeFileSync(own, command, { mode: 0o600 });
		const paths = files.map((file) => resolve(cwd, file.replace(/^~(?=\/)/, homedir())));
		const args = [LEAK_CHECK, own, ...paths];
		const { status, stderr } = spawnSync(process.execPath, args, { cwd, encoding: "utf8" });
		return status === 0 ? undefined : (stderr ?? "").replaceAll(own, "the command").trim();
	} finally {
		rmSync(folder, { recursive: true });
	}
}

function refuse(reason: string): void {
	const permissionDecisionReason = `Not posted: scripts/leak-check.ts stopped it. Give each text as a file by its whole path, and take each name out.\n${reason}`;
	const answer = { hookEventName: "PreToolUse", permissionDecision: "deny" };
	console.log(JSON.stringify({ hookSpecificOutput: { ...answer, permissionDecisionReason } }));
}

const call = JSON.parse(await text(process.stdin)) as {
	tool_input?: { command?: string };
	cwd?: string;
};
const command = call.tool_input?.command ?? "";
const files = postedBy(command);
if (files !== undefined) {
	try {
		const reason = refusal(command, files, call.cwd ?? process.cwd());
		if (reason !== undefined) refuse(reason);
	} catch (error) {
		refuse(failureText(error));
	}
}
