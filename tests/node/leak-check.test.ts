// What keeps private names out of the repository (#527): scripts/leak-check.ts, which the hooks run
// on a commit and which runs before a comment or a pull request's body. The rule files here hold a
// made-up term, in a home folder of their own. CI installs the pinned Gitleaks (#617); where none
// is installed, the cases that need it are skipped.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	chmod,
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	rm,
	stat,
	symlink,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const COMMAND = fileURLToPath(new URL("../../scripts/leak-check.ts", import.meta.url));

/** The made-up term as the rule writes it, and in other case, as each text here holds it. */
const TERM = "zebrafjord";
const WRITTEN = "ZebraFJORD";

const rule = (regex: string, id = "a") => `[[rules]]\nid = "${id}"\nregex = '''${regex}'''\n`;
const RULES = rule(`(?i)${TERM}`);

const gitleaks = spawnSync("gitleaks", ["version"]).status === 0;
const needsGitleaks = { skip: gitleaks ? false : "Gitleaks is not installed" };

interface Place {
	/** A folder for the case's files, outside any repository. */
	folder: string;
	/** Runs the command there, or in `cwd`. */
	run: (args: string[], options?: { cwd?: string; path?: string; env?: object }) => Output;
	/** Where the command puts a failed tool's text. */
	temporary: string;
	home: string;
}

interface Output {
	status: number | null;
	stdout: string;
	stderr: string;
}

/** Runs `use` with a home folder that holds `rules`, or no rule file, then removes everything. */
async function withRules(rules: string | undefined, use: (place: Place) => void | Promise<void>) {
	const root = await mkdtemp(join(tmpdir(), "songhealth-private-rules-test-"));
	try {
		const [home, folder, temporary] = ["home", "work", "tmp"].map((name) => join(root, name)) as [
			string,
			string,
			string,
		];
		for (const path of [join(home, ".config/songhealth"), folder, temporary])
			await mkdir(path, { recursive: true });
		if (rules !== undefined)
			await writeFile(join(home, ".config/songhealth/private-rules.toml"), rules, { mode: 0o600 });
		await use({
			folder,
			temporary,
			home,
			run: (args, { cwd = folder, path = process.env["PATH"], env = {} } = {}) => {
				const result = spawnSync(process.execPath, [COMMAND, ...args], {
					cwd,
					encoding: "utf8",
					env: { ...process.env, HOME: home, TMPDIR: temporary, PATH: path, ...env },
				});
				const printed = `${result.stdout}${result.stderr}`.toLowerCase();
				assert.equal(printed.includes(TERM), false, "the output holds the term");
				return result;
			},
		});
	} finally {
		await rm(root, { recursive: true });
	}
}

describe("a file checked against the private rules", () => {
	it("passes without a rule file, and says that it read none", () =>
		withRules(undefined, async ({ folder, run }) => {
			await writeFile(join(folder, "note.md"), `The ${WRITTEN} host.\n`);
			const { status, stderr } = run(["note.md"]);
			assert.equal(status, 0, stderr);
			assert.match(stderr, /no private rules read: .*private-rules\.toml is not there/);
		}));

	it("passes a file that holds no term, and says how many rules it read", needsGitleaks, () =>
		withRules(`${RULES}${rule("(?i)quokkaport", "b")}`, async ({ folder, run }) => {
			await writeFile(join(folder, "note.md"), "Nothing here.\n");
			const { status, stdout, stderr } = run(["note.md"]);
			assert.equal(status, 0, stderr);
			assert.match(stdout, /private rules read: 2/);
		}),
	);

	it("stops on a term in other case, by file and line", needsGitleaks, () =>
		withRules(RULES, async ({ folder, run }) => {
			await writeFile(join(folder, "clean.md"), "Nothing here.\n");
			await writeFile(join(folder, "note.md"), `One.\nTwo.\nThe ${WRITTEN} host.`);
			await writeFile(join(folder, "last.md"), `${WRITTEN} and ${WRITTEN}\n`);
			const { status, stderr } = run(["clean.md", "note.md", "last.md"]);
			assert.equal(status, 1);
			assert.match(stderr, /^note\.md:3: a private name$/m);
			assert.equal(stderr.split("last.md:1: a private name").length - 1, 1);
			assert.equal(stderr.includes("clean.md"), false);
		}),
	);

	it("stops where Gitleaks alone passes: an allow comment, a symlink, a PDF", needsGitleaks, () =>
		withRules(RULES, async ({ folder, run }) => {
			await writeFile(join(folder, "allowed.md"), `${WRITTEN} # gitleaks:allow\n`);
			await symlink("allowed.md", join(folder, "link.md"));
			await writeFile(join(folder, "print.pdf"), `%PDF-1.7\n${WRITTEN}\n`);
			for (const [file, line] of [
				["allowed.md", 1],
				["link.md", 1],
				["print.pdf", 2],
			] as const) {
				const { status, stderr } = run([file]);
				assert.equal(status, 1, file);
				assert.ok(stderr.includes(`${file}:${line}: a private name`), stderr);
			}
		}),
	);

	it("stops in a text that looks like another kind of file", needsGitleaks, () =>
		withRules(RULES, async ({ folder, run }) => {
			// Gitleaks 8.30.1 reads nothing of a tar archive, a DICM picture or a disk image.
			for (const [before, sign] of [
				[255, "ustar"],
				[126, "DICM"],
				[32_767, "CD001"],
			] as const) {
				await writeFile(join(folder, "note.md"), `${"p".repeat(before)}${sign} ${WRITTEN}\n`);
				assert.match(run(["note.md"]).stderr, /^note\.md:1: a private name$/m, sign);
			}
		}),
	);

	it("stops whatever an ignore file of Gitleaks says", needsGitleaks, () =>
		withRules(RULES, async ({ folder, run }) => {
			await writeFile(join(folder, ".gitleaksignore"), ":a:1\n:a:2\n:a:3\nnote.md:a:1\n");
			await writeFile(join(folder, "note.md"), `${WRITTEN}\n`);
			assert.equal(run(["note.md"]).status, 1);
		}),
	);

	it(
		"stops on a term where Gitleaks cuts a long text, on short lines or on one",
		needsGitleaks,
		() =>
			withRules(RULES, async ({ folder, run }) => {
				// Gitleaks 8.30.1 cuts a text without a blank line after 125,000 bytes.
				const short = `${"p".repeat(62)}\n`.repeat(1984);
				const before = short + "p".repeat(124_994 - short.length);
				const after = `\n${"q".repeat(62)}`.repeat(1000);
				await writeFile(join(folder, "lines.md"), `${before}${WRITTEN}${after}`);
				const long = "p".repeat(124_994);
				await writeFile(join(folder, "line.md"), `${long}${WRITTEN}${"q".repeat(50_000)}`);
				assert.match(run(["lines.md"]).stderr, /^lines\.md:1985: a private name$/m);
				assert.match(run(["line.md"]).stderr, /^line\.md:1: a private name$/m);
			}),
	);

	it("never prints a given file's own name when that holds a term", needsGitleaks, () =>
		withRules(RULES, async ({ folder, run }) => {
			await writeFile(join(folder, "note.md"), "Nothing here.\n");
			await writeFile(join(folder, `${WRITTEN}.md`), `One.\n${WRITTEN}\n`);
			const held = run(["note.md", `${WRITTEN}.md`]);
			assert.equal(held.status, 1);
			assert.match(held.stderr, /^file 2 of those given:2: a private name$/m);
			// The name stays on this machine, so it is no finding itself.
			await writeFile(join(folder, `${WRITTEN}.md`), "Nothing here.\n");
			assert.equal(run([`${WRITTEN}.md`]).status, 0);
			const missing = run([`${WRITTEN}-missing.md`]);
			assert.equal(missing.status, 1);
			assert.match(missing.stderr, /file 1 of those given cannot be read/);
		}),
	);

	it("fails on a rule file others can read", () =>
		withRules(RULES, async ({ folder, home, run }) => {
			await chmod(join(home, ".config/songhealth/private-rules.toml"), 0o640);
			await writeFile(join(folder, "note.md"), "Nothing here.\n");
			const { status, stderr } = run(["note.md"]);
			assert.equal(status, 1);
			assert.match(stderr, /private-rules\.toml is open to others: chmod 600/);
		}));

	it("fails on a file it cannot read", needsGitleaks, () =>
		withRules(RULES, ({ run }) => {
			const { status, stderr } = run(["missing.md"]);
			assert.equal(status, 1);
			assert.match(stderr, /missing\.md cannot be read/);
		}),
	);

	it("fails on a rule file that holds no rule, which Gitleaks passes", () =>
		withRules(`# [[rules]]\n[[rule]]\nid = "a"\n`, async ({ folder, run }) => {
			await writeFile(join(folder, "note.md"), "Nothing here.\n");
			const { status, stderr } = run(["note.md"]);
			assert.equal(status, 1);
			assert.match(stderr, /private-rules\.toml holds no \[\[rules\]\]/);
		}));

	it("fails on two rules of one id, of which Gitleaks reads the last alone", () =>
		withRules(`${RULES}${rule("(?i)quokkaport")}`, async ({ folder, run }) => {
			await writeFile(join(folder, "note.md"), `The ${WRITTEN} host.\n`);
			const { status, stderr } = run(["note.md"]);
			assert.equal(status, 1);
			assert.match(stderr, /private-rules\.toml gives two rules one id/);
		}));

	it("fails on a rule file it cannot read", () =>
		withRules(undefined, async ({ folder, home, run }) => {
			await mkdir(join(home, ".config/songhealth/private-rules.toml"));
			await writeFile(join(folder, "note.md"), "Nothing here.\n");
			const { status, stderr } = run(["note.md"]);
			assert.equal(status, 1);
			assert.match(stderr, /private-rules\.toml cannot be read/);
		}));

	it("fails without Gitleaks, when there is a rule file", () =>
		withRules(RULES, async ({ folder, run }) => {
			await writeFile(join(folder, "note.md"), "Nothing here.\n");
			const { status, stderr } = run(["note.md"], { path: folder });
			assert.equal(status, 1);
			assert.match(stderr, /gitleaks failed .*not started/);
		}));

	it("fails on a Gitleaks other than the pinned version, before it reads (#617)", () =>
		withRules(RULES, async ({ folder, run }) => {
			await writeFile(join(folder, "note.md"), `The ${WRITTEN} host.\n`);
			const shim = join(folder, "bin");
			await mkdir(shim);
			await writeFile(join(shim, "gitleaks"), "#!/bin/sh\necho 8.31.0\n", { mode: 0o755 });
			const { status, stderr } = run(["note.md"], { path: `${shim}:/usr/bin:/bin` });
			assert.equal(status, 1);
			assert.match(stderr, /gitleaks 8\.31\.0 is not the pinned 8\.30\.1/);
		}));

	it("fails on a rule Gitleaks cannot read, whose text it keeps to the owner", needsGitleaks, () =>
		withRules(rule(`(?i)(${TERM}`), async ({ folder, temporary, run }) => {
			await writeFile(join(folder, "note.md"), "Nothing here.\n");
			const { status, stderr } = run(["note.md"]);
			assert.equal(status, 1);
			const [kept] = await readdir(temporary);
			const file = join(temporary, kept, "gitleaks.txt");
			assert.ok(stderr.includes(file), stderr);
			assert.equal((await stat(file)).mode & 0o777, 0o600);
			assert.ok((await readFile(file, "utf8")).includes(TERM));
		}),
	);

	it("is a wrong use without a file, or with an unknown option", () =>
		withRules(undefined, ({ run }) => {
			for (const args of [[], ["--all"], ["--tree", "note.md"], ["--staged", "--tree"]]) {
				const { status, stderr } = run(args);
				assert.equal(status, 2, args.join(" "));
				assert.match(stderr, /usage/);
			}
		}));
});

/**
 * Runs `use` in a new repository whose one commit holds `files`, by path, with the private rules.
 */
const inRepository = (
	files: Record<string, string>,
	use: (place: Place & { git: (...args: string[]) => void; write: Write }) => void | Promise<void>,
) =>
	withRules(RULES, async (place) => {
		const git = (...args: string[]) => {
			const author = ["-c", "user.name=test", "-c", "user.email=test@songhealth.invalid"];
			const options = { cwd: place.folder, encoding: "utf8" } as const;
			const result = spawnSync("git", [...author, ...args], options);
			assert.equal(result.status, 0, result.stderr);
		};
		const write: Write = async (path, text) => {
			await mkdir(dirname(join(place.folder, path)), { recursive: true });
			await writeFile(join(place.folder, path), text);
		};
		for (const [path, text] of Object.entries(files)) await write(path, text);
		git("init", "--quiet");
		git("add", ".");
		git("commit", "--quiet", "--no-verify", "-m", "the tree");
		await use({ ...place, git, write });
	});

type Write = (path: string, text: string) => Promise<void>;

describe("the commits a file names (#708 retro)", needsGitleaks, () => {
	it("stop it by file and line when the repository holds none of that name", () =>
		inRepository({ "a.md": "One.\n" }, async ({ folder, write, run }) => {
			const head = spawnSync("git", ["rev-parse", "HEAD"], { cwd: folder, encoding: "utf8" });
			const commit = head.stdout.trim();
			await write("held.md", `Built by ${commit.slice(0, 8)}, whole ${commit}.\n`);
			const held = run(["held.md"]);
			assert.equal(held.status, 0, held.stderr);

			await write("note.md", "One.\nBuilt by `1d607ce1`.\n");
			const { status, stderr } = run(["held.md", "note.md"]);
			assert.equal(status, 1);
			assert.match(stderr, /^note\.md:2: 1d607ce1 names no commit here$/m);
			assert.equal(stderr.includes("held.md"), false);
		}));

	it("stay out of the output while the file holds a private name", () =>
		inRepository({ "a.md": "One.\n" }, async ({ write, run }) => {
			await write("note.md", `${WRITTEN}, built by 1d607ce1.\n`);
			const { status, stderr } = run(["note.md"]);
			assert.equal(status, 1);
			assert.match(stderr, /^note\.md:1: a private name$/m);
			assert.equal(stderr.includes("1d607ce1"), false);
		}));

	it("are not looked up outside a repository, which it says", () =>
		withRules(RULES, async ({ folder, run }) => {
			await writeFile(join(folder, "note.md"), "Built by 1d607ce1.\n");
			const { status, stderr } = run(["note.md"]);
			assert.equal(status, 0, stderr);
			assert.match(stderr, /no commit looked up: .* not in a git repository/);
		}));

	it("are left alone in the tree and in the staged changes", () =>
		inRepository({ "a.md": "Built by 1d607ce1.\n" }, async ({ git, write, run }) => {
			await write("b.md", "Built by 1d607ce1.\n");
			git("add", ".");
			for (const option of ["--tree", "--staged"]) {
				const { status, stderr } = run([option]);
				assert.equal(status, 0, stderr);
			}
		}));
});

describe("the staged changes checked against the private rules", needsGitleaks, () => {
	const HELD = {
		"docs/held.md": `The ${WRITTEN} host.\n`,
		"docs/note.md": "One.\nTwo.\n",
		"src/other.ts": "// Nothing.\n",
	};

	it("passes a change that adds no term, though the tree holds one", () =>
		inRepository(HELD, async ({ git, write, run }) => {
			await write("docs/note.md", "One.\nTwo.\nThree.\n");
			git("add", ".");
			await write("docs/note.md", `Not staged: ${WRITTEN}.\n`);
			const { status, stdout, stderr } = run(["--staged"]);
			assert.equal(status, 0, stderr);
			assert.match(stdout, /private rules read: 1/);
		}));

	it("stops on a staged line, by file and line, from any folder and under any git setting", () =>
		inRepository(HELD, async ({ folder, git, write, run }) => {
			await write("docs/note.md", `Zero.\nOne.\nThe ${WRITTEN} host. # gitleaks:allow\nTwo.\n`);
			await write(".gitleaksignore", "docs/note.md:a:3\n");
			git("add", ".");
			await write("docs/note.md", "Not staged.\n");
			git("config", "color.diff", "always");
			git("config", "diff.noprefix", "true");
			git("config", "diff.interHunkContext", "9");
			for (const cwd of [folder, join(folder, "src")]) {
				const { status, stderr } = run(["--staged"], { cwd });
				assert.equal(status, 1, cwd);
				assert.match(stderr, /^docs\/note\.md:3: a private name$/m);
				assert.equal(stderr.includes("held.md"), false);
			}
		}));

	it("stops on a staged file's name, also a renamed one's, and never prints it", () =>
		inRepository(HELD, async ({ git, write, run }) => {
			await write(`docs/${WRITTEN}.bin`, "\0binary");
			git("add", ".");
			git("mv", "docs/note.md", `notes-${WRITTEN}.md`);
			const { status, stderr } = run(["--staged"]);
			assert.equal(status, 1);
			assert.match(stderr, /the file on line 1 of `git diff --cached .*`, its name/);
			assert.match(stderr, /the file on line 2 of `git diff --cached .*`, its name/);
		}));

	it("stops on a staged line, by its number, whatever git's environment says", () =>
		inRepository(HELD, async ({ git, write, run }) => {
			await write("docs/note.md", `One.\nTwo.\n${WRITTEN}\n`);
			git("add", ".");
			for (const env of [{ GIT_LITERAL_PATHSPECS: "1" }, { GIT_DIFF_OPTS: "--unified=5" }]) {
				const { stderr } = run(["--staged"], { env });
				assert.match(stderr, /^docs\/note\.md:3: a private name$/m, Object.keys(env)[0]);
			}
		}));

	it("never prints a held name beside one that holds a line break", () =>
		inRepository(HELD, async ({ git, write, run }) => {
			// Listed before the held name, whose number a line break in it must not move.
			await write("A\nb.md", "Nothing here.\n");
			await write(`${WRITTEN}.md`, `${WRITTEN}\n`);
			await write("zz.md", "Nothing here.\n");
			git("add", ".");
			const { status, stderr } = run(["--staged"]);
			assert.equal(status, 1);
			assert.match(stderr, /^the file on line 2 of `git diff .*`:1: a private name$/m);
		}));

	it("stops on a staged binary file's text and a link's target", () =>
		inRepository(HELD, async ({ folder, git, write, run }) => {
			await write("src/data.bin", `\0\n${WRITTEN}\0\n`);
			await rm(join(folder, "src/other.ts"));
			await symlink(`/srv/${WRITTEN}/x`, join(folder, "src/other.ts"));
			git("add", ".");
			const { status, stderr } = run(["--staged"]);
			assert.equal(status, 1);
			assert.match(stderr, /^src\/data\.bin:2: a private name$/m);
			assert.match(stderr, /^src\/other\.ts:1: a private name$/m);
		}));

	it("passes a commit that takes a file of such a name away", () =>
		inRepository({ [`docs/${WRITTEN}.md`]: `${WRITTEN}\n` }, ({ git, run }) => {
			git("rm", "--quiet", "-r", "docs");
			const { status, stderr } = run(["--staged"]);
			assert.equal(status, 0, stderr);
		}));
});

describe("the tracked tree checked against the private rules", needsGitleaks, () => {
	it("passes a tree that holds no term in a tracked file", () =>
		inRepository({ "docs/note.md": "Nothing.\n", "gone.md": WRITTEN }, async (place) => {
			await rm(join(place.folder, "gone.md"));
			await place.write("untracked.md", `${WRITTEN}\n`);
			const { status, stderr } = place.run(["--tree"]);
			assert.equal(status, 0, stderr);
		}));

	it("stops on a tracked file, as the working tree holds it, from any folder", () =>
		inRepository(
			{ "a.md": "One.\n", "docs/held.md": `One.\n${WRITTEN}\n`, "docs/note.md": "One.\n" },
			async ({ folder, write, run }) => {
				await write("docs/note.md", `One.\nTwo.\n${WRITTEN}\n`);
				for (const cwd of [folder, join(folder, "docs")]) {
					const { status, stderr } = run(["--tree"], { cwd });
					assert.equal(status, 1, cwd);
					assert.match(stderr, /^docs\/held\.md:2: a private name$/m);
					assert.match(stderr, /^docs\/note\.md:3: a private name$/m);
					assert.equal(stderr.includes("a.md:"), false);
				}
			},
		));

	it("stops on a tracked link's target", () =>
		withRules(RULES, async ({ folder, run }) => {
			await symlink(`/srv/${WRITTEN}/x`, join(folder, "link"));
			for (const args of [
				["init", "--quiet"],
				["add", "link"],
			])
				assert.equal(spawnSync("git", args, { cwd: folder }).status, 0);
			assert.match(run(["--tree"]).stderr, /^link:1: a private name$/m);
		}));

	it("stops on a tracked file's name, and never prints it", () =>
		inRepository({ "a.md": "One.\n", [`docs/${WRITTEN}.md`]: `One.\n${WRITTEN}\n` }, (place) => {
			const { status, stderr } = place.run(["--tree"]);
			assert.equal(status, 1);
			assert.match(stderr, /^the file on line 2 of `git ls-files`, its name: a private name$/m);
			assert.match(stderr, /^the file on line 2 of `git ls-files`:2: a private name$/m);
			return Promise.resolve();
		}));
});

describe("the staged changes or the tree, outside a repository", () => {
	it("fails: it could not look", needsGitleaks, () =>
		withRules(RULES, ({ run }) => {
			for (const option of ["--staged", "--tree"]) {
				const { status, stderr } = run([option]);
				assert.equal(status, 1, option);
				assert.match(stderr, /git failed/);
			}
		}),
	);
});

describe("the commit's message, .githooks/commit-msg", () => {
	const root = fileURLToPath(new URL("../..", import.meta.url));

	/** Runs the hook on a message as git does, from the repository's root. */
	async function commitWith({ folder, home, temporary }: Place, message: string) {
		const file = join(folder, "COMMIT_EDITMSG");
		await writeFile(file, message);
		const env = { ...process.env, HOME: home, TMPDIR: temporary };
		return spawnSync("bash", [".githooks/commit-msg", file], { cwd: root, encoding: "utf8", env });
	}

	it("passes one that holds no term, and one without a rule file", needsGitleaks, async () => {
		for (const [rules, message] of [
			[RULES, "docs(#1): nothing here\n"],
			[undefined, `docs(#1): the ${WRITTEN} host\n`],
		] as const) {
			await withRules(rules, async (place) => {
				const { status, stderr } = await commitWith(place, message);
				assert.equal(status, 0, stderr);
			});
		}
	});

	it("never prints a subject that holds a term and is badly shaped", needsGitleaks, () =>
		withRules(RULES, async (place) => {
			const { status, stdout, stderr } = await commitWith(place, `${WRITTEN} host notes\n`);
			assert.equal(status, 1);
			assert.match(stderr, /^the message:1: a private name$/m);
			assert.equal(`${stdout}${stderr}`.toLowerCase().includes(TERM), false);
		}),
	);

	it("stops one that holds a term in other case, by its line", needsGitleaks, () =>
		withRules(RULES, async (place) => {
			const { status, stdout, stderr } = await commitWith(
				place,
				`docs(#1): a subject\n\nOn ${WRITTEN}.\n`,
			);
			assert.equal(status, 1);
			assert.match(stderr, /^the message:3: a private name$/m);
			assert.equal(`${stdout}${stderr}`.toLowerCase().includes(TERM), false);
		}),
	);
});
