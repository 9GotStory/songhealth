// What sets up the secret scan (#617): scripts/check-setup.ts, which reports a clone whose commit
// hooks are not enabled or whose Gitleaks is not the pinned version, and
// scripts/install-gitleaks.ts, which refuses a release archive whose SHA-256 is not the pinned one.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const script = (name: string) => fileURLToPath(new URL(`../../scripts/${name}`, import.meta.url));

const gitleaks = spawnSync("gitleaks", ["version"]).status === 0;
const needsGitleaks = { skip: gitleaks ? false : "Gitleaks is not installed" };

/** Runs `use` in a new folder, then removes it. */
async function inFolder(use: (folder: string) => Promise<void>) {
	const folder = await mkdtemp(join(tmpdir(), "songhealth-secret-scan-setup-test-"));
	try {
		await use(folder);
	} finally {
		await rm(folder, { recursive: true });
	}
}

/** A new repository in `folder`, and a command run there. */
function clone(folder: string) {
	const repository = join(folder, "clone");
	spawnSync("git", ["init", "--quiet", repository]);
	const git = (...args: string[]) => spawnSync("git", args, { cwd: repository });
	const run = (path = process.env["PATH"]) =>
		spawnSync(process.execPath, [script("check-setup.ts")], {
			cwd: repository,
			encoding: "utf8",
			env: { ...process.env, PATH: path, TMPDIR: folder },
		});
	return { git, run };
}

describe("the clone's setup", () => {
	it("is reported when the commit hooks are not enabled, with the fix", () =>
		inFolder(async (folder) => {
			const { status, stderr } = clone(folder).run();
			assert.equal(status, 1);
			assert.match(
				stderr,
				/^check-setup: the commit hooks are not enabled \(core\.hooksPath is not set\): run git config core\.hooksPath \.githooks$/m,
			);
		}));

	it("is reported when the hooks point elsewhere", () =>
		inFolder(async (folder) => {
			const { git, run } = clone(folder);
			git("config", "core.hooksPath", ".git/hooks");
			assert.match(run().stderr, /core\.hooksPath is "\.git\/hooks"/);
		}));

	it("passes with the hooks enabled and the pinned Gitleaks", needsGitleaks, () =>
		inFolder(async (folder) => {
			const { git, run } = clone(folder);
			git("config", "core.hooksPath", ".githooks");
			const { status, stdout, stderr } = run();
			assert.equal(status, 0, stderr);
			assert.equal(stdout, "check-setup: the commit hooks and Gitleaks are set up\n");
		}),
	);

	it("is reported with a Gitleaks other than the pinned version", () =>
		inFolder(async (folder) => {
			const { git, run } = clone(folder);
			git("config", "core.hooksPath", ".githooks");
			const shim = join(folder, "bin");
			await mkdir(shim);
			await writeFile(join(shim, "gitleaks"), "#!/bin/sh\necho 8.31.0\n", { mode: 0o755 });
			const { status, stderr } = run(`${shim}:/usr/bin:/bin`);
			assert.equal(status, 1);
			assert.match(
				stderr,
				/^check-setup: gitleaks 8\.31\.0 is not the pinned 8\.30\.1 .*: install/m,
			);
		}));
});

describe("the pinned Gitleaks' installation", () => {
	it("refuses an archive whose SHA-256 is not the pinned one, and unpacks nothing", () =>
		inFolder(async (folder) => {
			const archive = join(folder, "gitleaks.tar.gz");
			await writeFile(archive, "not the release\n");
			const target = join(folder, "bin");
			const { status, stderr } = spawnSync(
				process.execPath,
				[script("install-gitleaks.ts"), target, archive],
				{ encoding: "utf8" },
			);
			assert.equal(status, 1);
			assert.match(
				stderr,
				/^install-gitleaks: gitleaks_8\.30\.1_linux_x64\.tar\.gz has SHA-256 [0-9a-f]{64}, not the pinned .*: refused$/m,
			);
			assert.equal((await readdir(folder)).includes("bin"), false);
		}));
});
