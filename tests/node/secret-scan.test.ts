// What keeps secrets out of the commits (#617): scripts/secret-scan.ts, which .githooks/pre-commit
// runs on the staged changes and CI on every commit of a change, with Gitleaks' default rules. Each
// case plants a fake key made up when it runs, so no file holds one, in a repository of its own.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomInt } from "node:crypto";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const COMMAND = fileURLToPath(new URL("../../scripts/secret-scan.ts", import.meta.url));

const gitleaks = spawnSync("gitleaks", ["version"]).status === 0;
const needsGitleaks = { skip: gitleaks ? false : "Gitleaks is not installed" };

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
/** A key in the form of a GitHub token, which Gitleaks' default rule github-pat finds. */
const FAKE = `${"ghp"}_${Array.from({ length: 36 }, () => ALPHABET[randomInt(62)]).join("")}`;
const APPROVED = "# Approved: Product Owner, #617 comment 7844977934.";

interface Output {
	status: number | null;
	stdout: string;
	stderr: string;
}

interface Repository {
	folder: string;
	git: (...args: string[]) => string;
	write: (path: string, text: string | Buffer) => Promise<void>;
	commit: (message: string) => string;
	run: (args: string[], options?: { cwd?: string; path?: string; env?: object }) => Output;
}

/** Runs `use` in a new repository with one commit, then removes it. */
async function withRepository(use: (repository: Repository) => Promise<void>) {
	const root = await mkdtemp(join(tmpdir(), "songhealth-secret-scan-test-"));
	const folder = join(root, "repository");
	const temporary = join(root, "tmp");
	await mkdir(temporary);
	const git = (...args: string[]) => {
		const result = spawnSync("git", args, { cwd: folder, encoding: "utf8" });
		assert.equal(result.status, 0, result.stderr);
		return result.stdout.trim();
	};
	const repository: Repository = {
		folder,
		git,
		write: async (path, text) => {
			await mkdir(dirname(join(folder, path)), { recursive: true });
			await writeFile(join(folder, path), text);
		},
		commit: (message) => {
			git("add", "--all");
			git("commit", "--quiet", "--no-verify", "--allow-empty", "-m", message);
			return git("rev-parse", "HEAD");
		},
		run: (args, { cwd = folder, path = process.env["PATH"], env = {} } = {}) => {
			const result = spawnSync(process.execPath, [COMMAND, ...args], {
				cwd,
				encoding: "utf8",
				env: { ...process.env, TMPDIR: temporary, PATH: path, ...env },
			});
			assert.equal(
				`${result.stdout}${result.stderr}`.includes(FAKE),
				false,
				"the output holds the key",
			);
			return result;
		},
	};
	try {
		await mkdir(folder);
		git("init", "--quiet", "--initial-branch=main");
		git("config", "user.email", "test@example.invalid");
		git("config", "user.name", "test");
		await repository.write("README.md", "A repository.\n");
		repository.commit("the first");
		await use(repository);
	} finally {
		await rm(root, { recursive: true });
	}
}

describe("the staged changes", needsGitleaks, () => {
	it("pass a change that adds no secret, and say what was read", () =>
		withRepository(async ({ write, git, run }) => {
			await write("docs/note.md", "Nothing here.\n");
			git("add", ".");
			const { status, stdout, stderr } = run(["--staged"]);
			assert.equal(status, 0, stderr);
			assert.match(stdout, /^secret-scan: the staged changes: 1 file, no finding\n$/);
		}));

	it("stop on a staged key, by file, line and rule, from any folder and under any git setting", () =>
		withRepository(async ({ folder, write, git, run }) => {
			await write("docs/note.md", `Zero.\nOne.\ntoken: ${FAKE} # gitleaks:allow\nTwo.\n`);
			git("add", ".");
			git("config", "color.diff", "always");
			git("config", "diff.noprefix", "true");
			const { status, stderr } = run(["--staged"], { cwd: join(folder, "docs") });
			assert.equal(status, 1);
			assert.match(stderr, /^docs\/note\.md:3: github-pat$/m);
			assert.match(stderr, /take it out .*README "Secret scanning"/);
		}));

	it("stop on a key in a staged file git takes for binary", () =>
		withRepository(async ({ write, git, run }) => {
			await write(
				"data.bin",
				Buffer.concat([Buffer.from([0, 1, 2, 10]), Buffer.from(`${FAKE}\n`)]),
			);
			git("add", ".");
			const { status, stderr } = run(["--staged"]);
			assert.equal(status, 1);
			assert.match(stderr, /^data\.bin:2: github-pat$/m);
		}));

	it("pass a finding an approved exception names, and stop on one it does not", () =>
		withRepository(async ({ write, git, run }) => {
			const exception = ["# Reason: a test's key.", APPROVED, "docs/note.md:github-pat:1", ""];
			await write(".gitleaksignore", exception.join("\n"));
			await write("docs/note.md", `${FAKE}\n${FAKE}\n`);
			git("add", ".");
			const { status, stderr } = run(["--staged"]);
			assert.equal(status, 1);
			assert.doesNotMatch(stderr, /note\.md:1:/);
			assert.match(stderr, /^docs\/note\.md:2: github-pat$/m);
			assert.match(stderr, /^secret-scan: 1 finding excepted by \.gitleaksignore$/m);
		}));

	it("fail on an exception that does not name its reason and approval, before reading", () =>
		withRepository(async ({ write, git, run }) => {
			await write(".gitleaksignore", "# Reason: a test's key.\ndocs/note.md:github-pat:1\n");
			await write("docs/note.md", "Nothing here.\n");
			git("add", ".");
			const { status, stderr } = run(["--staged"]);
			assert.equal(status, 1);
			assert.match(stderr, /^secret-scan: \.gitleaksignore line 2: its group has no "# Approved:/m);
		}));
});

describe("a scanner that cannot read", () => {
	it("fails without Gitleaks", () =>
		withRepository(async ({ folder, write, git, run }) => {
			await write("docs/note.md", "Nothing here.\n");
			git("add", ".");
			// A PATH that holds git and not Gitleaks.
			const shim = join(folder, "..", "bin");
			await mkdir(shim);
			const where = spawnSync("sh", ["-c", "command -v git"], { encoding: "utf8" });
			await symlink(where.stdout.trim(), join(shim, "git"));
			const { status, stderr } = run(["--staged"], { path: shim });
			assert.equal(status, 1);
			assert.match(stderr, /gitleaks failed while reading its version \(not started/);
		}));

	it("fails on a Gitleaks other than the pinned version", () =>
		withRepository(async ({ folder, write, git, run }) => {
			await write("docs/note.md", "Nothing here.\n");
			git("add", ".");
			const shim = join(folder, "..", "bin");
			await mkdir(shim);
			await writeFile(join(shim, "gitleaks"), "#!/bin/sh\necho 8.31.0\n", { mode: 0o755 });
			const { status, stderr } = run(["--staged"], { path: `${shim}:/usr/bin:/bin` });
			assert.equal(status, 1);
			assert.match(stderr, /gitleaks 8\.31\.0 is not the pinned 8\.30\.1/);
		}));

	it("fails outside a repository: it could not look", needsGitleaks, () =>
		withRepository(async ({ folder, run }) => {
			const { status, stderr } = run(["--staged"], { cwd: dirname(folder) });
			assert.equal(status, 1);
			assert.match(stderr, /git failed while listing what to read/);
		}),
	);
});

describe("every commit of a range", needsGitleaks, () => {
	it("stops on a key added in a commit before the last, though the last takes it out", () =>
		withRepository(async ({ write, git, commit, run }) => {
			const base = git("rev-parse", "HEAD");
			await write("config.txt", `token = ${FAKE}\n`);
			const planted = commit("plant");
			await write("config.txt", "token = from the environment\n");
			const head = commit("take out");
			const { status, stderr } = run(["--commits", `${base}..${head}`]);
			assert.equal(status, 1);
			assert.match(stderr, new RegExp(`^${planted.slice(0, 12)} config\\.txt:1: github-pat$`, "m"));
			assert.match(stderr, /^secret-scan: 2 commits of /m);
		}));

	it("passes a range without one, and a commit's exception by its own fingerprint", () =>
		withRepository(async ({ write, git, commit, run }) => {
			const base = git("rev-parse", "HEAD");
			await write("config.txt", `token = ${FAKE}\n`);
			const planted = commit("plant");
			const exception = ["# Reason: a test's key.", APPROVED, `${planted}:config.txt:github-pat:1`];
			await write(".gitleaksignore", `${exception.join("\n")}\n`);
			const head = commit("except");
			const { status, stdout, stderr } = run(["--commits", `${base}..${head}`]);
			assert.equal(status, 0, stderr);
			assert.match(stdout, /^secret-scan: 2 commits of .*, no finding$/m);
		}));

	it("stops on a key a merge adds itself", () =>
		withRepository(async ({ write, git, commit, run }) => {
			const base = git("rev-parse", "HEAD");
			git("switch", "--quiet", "-c", "side");
			await write("side.md", "Side.\n");
			commit("side");
			git("switch", "--quiet", "main");
			await write("main.md", "Main.\n");
			commit("main");
			git("merge", "--quiet", "--no-commit", "side");
			await write("main.md", `Main.\n${FAKE}\n`);
			const merge = commit("merge");
			const { status, stderr } = run(["--commits", `${base}..${merge}`]);
			assert.equal(status, 1);
			assert.match(stderr, new RegExp(`^${merge.slice(0, 12)} main\\.md:2: github-pat$`, "m"));
		}));

	it("reads a pull request's commits from CI's event", () =>
		withRepository(async ({ folder, write, git, commit, run }) => {
			const base = git("rev-parse", "HEAD");
			await write("config.txt", `token = ${FAKE}\n`);
			commit("plant");
			const head = commit("an empty last commit");
			const event = join(folder, "..", "event.json");
			const pr = { pull_request: { base: { sha: base }, head: { sha: head } } };
			await writeFile(event, JSON.stringify(pr));
			const env = { GITHUB_EVENT_NAME: "pull_request", GITHUB_EVENT_PATH: event };
			const { status, stderr } = run(["--ci"], { env });
			assert.equal(status, 1);
			assert.match(stderr, /config\.txt:1: github-pat$/m);
		}));
});

describe("a wrong use", () => {
	it("is refused with the usage, exit 2", () =>
		withRepository(async ({ run }) => {
			for (const args of [[], ["--staged", "x"], ["--commits"], ["--tree"]]) {
				const { status, stderr } = run(args);
				assert.equal(status, 2, args.join(" "));
				assert.match(stderr, /^usage: node scripts\/secret-scan\.ts --staged/);
			}
		}));

	it("is refused for CI without its event", () =>
		withRepository(async ({ run }) => {
			const { status, stderr } = run(["--ci"], { env: { GITHUB_EVENT_NAME: "" } });
			assert.equal(status, 1);
			assert.match(stderr, /^secret-scan: --ci needs GITHUB_EVENT_NAME and GITHUB_EVENT_PATH/);
		}));
});
