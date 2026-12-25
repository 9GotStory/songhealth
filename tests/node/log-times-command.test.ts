// The time check of an evidence log run whole (scripts/log-times.ts; #721 retro): where it looks
// for a file the log names, and what it exits with when it held no time against anything. How it
// reads a line is in log-times.test.ts.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";

const COMMAND = fileURLToPath(new URL("../../scripts/log-times.ts", import.meta.url));
const TIME = "2026-12-25T06:16:09Z";

/** Run the command on `log`, a ticket's in a clone that holds `files`, each of `TIME`. */
function check(log: string, files: string[]) {
	const clone = mkdtempSync(join(tmpdir(), "log-times-"));
	try {
		for (const file of files) {
			mkdirSync(dirname(join(clone, file)), { recursive: true });
			writeFileSync(join(clone, file), "");
			utimesSync(join(clone, file), new Date(TIME), new Date(TIME));
		}
		const path = join(clone, ".tmp/7/evidence-7.md");
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, log);
		const { status, stdout, stderr } = spawnSync(process.execPath, [COMMAND, path], {
			encoding: "utf8",
		});
		return { status, stdout, stderr };
	} finally {
		rmSync(clone, { recursive: true, force: true });
	}
}

it("finds a file beside the log, in its runs folder and at its path in the clone", () => {
	const log = `- ${TIME} a.txt\n- ${TIME} b.txt\n- ${TIME} \`.tmp/7/runs/c.txt\`: 3 passed\n`;

	assert.deepEqual(check(log, [".tmp/7/a.txt", ".tmp/7/runs/b.txt", ".tmp/7/runs/c.txt"]), {
		status: 0,
		stdout: "3 times match their files; 0 are not judged\n",
		stderr: "",
	});
});

it("exits 1 for a log that states times and none that is a file's", () => {
	assert.deepEqual(check(`- started ${TIME}, then a.txt\n`, [".tmp/7/a.txt"]), {
		status: 1,
		stdout: `line 1: no file follows ${TIME}\n0 times match their files; 1 are not judged\n`,
		stderr: "no time in the log states a file's: write each as `<time> <file>`\n",
	});
});

it("exits 0 for a log that states no time", () => {
	assert.deepEqual(check("# Evidence log\n", []), {
		status: 0,
		stdout: "0 times match their files; 0 are not judged\n",
		stderr: "",
	});
});

it("exits 1 and names a file that is in none of the three places", () => {
	assert.deepEqual(check(`- ${TIME} gone.txt\n`, []), {
		status: 1,
		stdout: "",
		stderr: "line 1: gone.txt is not beside the log, in its runs folder or in the clone\n",
	});
});
