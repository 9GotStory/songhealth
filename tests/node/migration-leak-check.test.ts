// The migration script's leak check (#179 retro; spec #174 "What makes a good test": no Legacy site
// content in the repository; seam A). Every export here is synthetic.

import assert from "node:assert/strict";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { addedLinesOf, leaksIn } from "../../scripts/migration/leak-check.ts";
import type { LegacyItem, LegacySite } from "../../scripts/migration/legacy-site.ts";
import {
	SITE,
	attachment,
	directive,
	runMigration,
	runMigrationIn,
	wxrDocument,
} from "./migration.helpers.ts";

const NAME = "qZ3xW-1700000000.pdf";

/** A title, a label or an alt text just long enough to name something: 16 characters. */
const LONG = "ประกาศเรื่องสมมุติยาว".slice(0, 16);

/** The same text a character shorter, as common words are. */
const SHORT = LONG.slice(0, 15);

function item(slug: string, fields: Partial<LegacyItem> = {}): LegacyItem {
	return {
		type: "directive",
		id: 1,
		slug,
		title: "",
		status: "publish",
		published: undefined,
		modified: undefined,
		tags: [],
		categories: [],
		featured: undefined,
		pictures: [],
		files: [],
		content: "",
		editor: "",
		...fields,
	};
}

const siteOf = (site: Partial<LegacySite>): LegacySite => ({
	items: [],
	attachments: [],
	pages: [],
	...site,
});

const inTests = (...lines: string[]) => [{ file: "tests/node/x.test.ts", lines }];

describe("the leak check", () => {
	const named = siteOf({
		attachments: [
			{ id: 4, url: `${SITE}/wp-content/uploads/2025/03/${NAME}`, alt: "", caption: "" },
		],
	});

	it("finds an attachment's file name in a line a commit adds, and names the attachment", () => {
		assert.deepEqual(leaksIn(named, inTests(`path: "wp-content/${NAME}",`)), [
			{ file: "tests/node/x.test.ts", what: "the file name of attachment 4" },
		]);
	});

	it("says nothing of a line that holds none of the export's strings", () => {
		assert.deepEqual(leaksIn(named, inTests('path: "wp-content/notice.pdf",')), []);
	});

	it("finds a title, a long label, an alt text and a caption", () => {
		const site = siteOf({
			items: [
				item("directive-1", {
					title: `${LONG} ชื่อ`,
					files: [{ id: 9, label: `${LONG} ป้าย` }],
				}),
			],
			attachments: [{ id: 5, url: `${SITE}/a.webp`, alt: `${LONG} ภาพ`, caption: `${LONG} คำ` }],
		});
		assert.deepEqual(
			leaksIn(
				site,
				inTests(
					`title: "${LONG} ชื่อ"`,
					`label: "${LONG} ป้าย"`,
					`alt: "${LONG} ภาพ"`,
					`caption: "${LONG} คำ"`,
				),
			).map(({ what }) => what),
			[
				"the title of directive-1",
				"a label of directive-1",
				"the alt text of attachment 5",
				"the caption of attachment 5",
			],
		);
	});

	it("takes a text of 16 characters as naming something, and one of 15 as common words", () => {
		const longer = siteOf({ items: [item("directive-1", { files: [{ id: 9, label: LONG }] })] });
		const shorter = siteOf({ items: [item("directive-1", { files: [{ id: 9, label: SHORT }] })] });
		assert.equal(leaksIn(longer, inTests(LONG)).length, 1);
		assert.deepEqual(leaksIn(shorter, inTests(SHORT)), []);
	});

	it("says nothing of a public institution's name an export text equals, and still finds a longer text that holds it", () => {
		const ministry = "กระทรวงสาธารณสุข";
		const site = siteOf({
			attachments: [{ id: 6, url: `${SITE}/a.webp`, alt: ministry, caption: `${ministry} สมมุติ` }],
		});
		assert.deepEqual(leaksIn(site, inTests(`affiliation: "จังหวัดสมมุติ · ${ministry}"`)), []);
		assert.deepEqual(leaksIn(site, inTests(`caption: "${ministry} สมมุติ"`)), [
			{ file: "tests/node/x.test.ts", what: "the caption of attachment 6" },
		]);
	});

	it("reads a file name percent-encoded in the export as the uploads copy names it", () => {
		const encoded = siteOf({
			attachments: [
				{
					id: 6,
					url: `${SITE}/wp-content/uploads/${encodeURIComponent("เอกสารสมมุติ.pdf")}`,
					alt: "",
					caption: "",
				},
			],
		});
		assert.equal(leaksIn(encoded, inTests("เอกสารสมมุติ.pdf")).length, 1);
	});

	it("reports a string once for each file that holds it", () => {
		const added = [
			{ file: "tests/node/a.test.ts", lines: [NAME, NAME] },
			{ file: "scripts/b.ts", lines: [NAME] },
		];
		assert.deepEqual(leaksIn(named, added), [
			{ file: "tests/node/a.test.ts", what: "the file name of attachment 4" },
			{ file: "scripts/b.ts", what: "the file name of attachment 4" },
		]);
	});

	it("reports a string once for a file it is given twice, by its staged lines and whole", () => {
		const added = [
			{ file: "tests/node/a.test.ts", lines: [NAME] },
			{ file: "scripts/b.ts", lines: ["nothing"] },
			{ file: "tests/node/a.test.ts", lines: ["// the whole file", NAME] },
		];
		assert.deepEqual(leaksIn(named, added), [
			{ file: "tests/node/a.test.ts", what: "the file name of attachment 4" },
		]);
	});

	it("finds a file name as the export's address writes it, percent-encoded", () => {
		const encoded = encodeURIComponent("เอกสารสมมุติ.pdf");
		const site = siteOf({
			attachments: [{ id: 6, url: `${SITE}/wp-content/${encoded}`, alt: "", caption: "" }],
		});
		assert.equal(leaksIn(site, inTests(`url: "${SITE}/wp-content/${encoded}"`)).length, 1);
	});

	it("takes a file name of 10 characters as naming something, and one of 9 as common", () => {
		const siteNamed = (name: string) =>
			siteOf({ attachments: [{ id: 7, url: `${SITE}/wp-content/${name}`, alt: "", caption: "" }] });
		assert.equal(leaksIn(siteNamed("abcdef.pdf"), inTests("my-abcdef.pdf")).length, 1);
		assert.deepEqual(leaksIn(siteNamed("abcde.pdf"), inTests("my-abcde.pdf")), []);
	});

	it("reads no research note, which may name a real item on purpose, and every other path", () => {
		const research = [{ file: "docs/research/legacy-ita.md", lines: [NAME] }];
		assert.deepEqual(leaksIn(named, research), []);
		for (const file of ["docs/prototypes/x.html", "specs/005/x.md", "tests/docs/research/x.ts"]) {
			assert.equal(leaksIn(named, [{ file, lines: [NAME] }]).length, 1, file);
		}
	});
});

describe("the lines a commit adds", () => {
	it("are a diff's added lines, by file", () => {
		const diff = [
			"diff --git a/tests/x.ts b/tests/x.ts",
			"index 1..2 100644",
			"--- a/tests/x.ts",
			"+++ b/tests/x.ts",
			"@@ -1 +1 @@",
			"-removed",
			"+added one",
			"@@ -9 +9,2 @@",
			"+added two",
			"+++ a line that starts with two plus signs",
			"diff --git a/scripts/y.ts b/scripts/y.ts",
			"--- a/scripts/y.ts",
			"+++ b/scripts/y.ts",
			"@@ -0,0 +1 @@",
			"+added three",
			"",
		].join("\n");
		assert.deepEqual(addedLinesOf(diff), [
			{
				file: "tests/x.ts",
				lines: ["added one", "added two", "++ a line that starts with two plus signs"],
			},
			{ file: "scripts/y.ts", lines: ["added three"] },
		]);
	});

	it("read a path git quotes, whatever characters it holds", () => {
		const diff = [
			'diff --git "a/tests/we\\"ird.ts" "b/tests/we\\"ird.ts"',
			'--- "a/tests/we\\"ird.ts"',
			'+++ "b/tests/we\\"ird.ts"',
			"@@ -0,0 +1 @@",
			"+added",
			"",
		].join("\n");
		assert.deepEqual(
			addedLinesOf(diff).map(({ lines }) => lines),
			[["added"]],
		);
	});

	it("read a path that holds a space, after which git writes a tab", () => {
		const diff = [
			"diff --git a/tests/a b.ts b/tests/a b.ts",
			"--- /dev/null",
			"+++ b/tests/a b.ts\t",
			"@@ -0,0 +1 @@",
			"+added",
			"",
		].join("\n");
		assert.deepEqual(addedLinesOf(diff), [{ file: "tests/a b.ts", lines: ["added"] }]);
	});

	it("are none for a deleted file, and none for an empty diff", () => {
		const deleted = [
			"diff --git a/tests/x.ts b/tests/x.ts",
			"deleted file mode 100644",
			"--- a/tests/x.ts",
			"+++ /dev/null",
			"@@ -1 +0,0 @@",
			"-gone",
			"",
		].join("\n");
		assert.deepEqual(addedLinesOf(deleted), []);
		assert.deepEqual(addedLinesOf(""), []);
	});
});

describe("the leak-check command", () => {
	const git = (cwd: string, ...args: string[]) => spawnSync("git", args, { cwd, encoding: "utf8" });
	const synthetic = () =>
		wxrDocument([
			attachment(11, `wp-content/uploads/2025/03/${NAME}`),
			directive(1, { title: `${LONG} ชื่อเรื่อง`, meta: {} }),
		]);

	/** Runs `use` with a new folder that holds the synthetic export, then removes the folder. */
	async function withExport<Result>(
		use: (folder: string, exportFile: string) => Result | Promise<Result>,
	): Promise<Result> {
		const folder = await mkdtemp(join(tmpdir(), "songhealth-leak-check-test-"));
		try {
			const exportFile = join(folder, "export.xml");
			await writeFile(exportFile, synthetic());
			return await use(folder, exportFile);
		} finally {
			await rm(folder, { recursive: true });
		}
	}

	/** Runs the command in a new repository holding `text` staged at `path`, under git settings. */
	const staged = (text: string, path = "tests/x.ts", settings: string[][] = []) =>
		withExport(async (folder, exportFile) => {
			const repository = join(folder, "repository");
			await mkdir(join(repository, "tests"), { recursive: true });
			git(repository, "init", "--quiet");
			for (const setting of settings) git(repository, "config", ...setting);
			await writeFile(join(repository, path), text);
			git(repository, "add", path);
			return runMigrationIn(repository, "leak-check", exportFile);
		});

	it("stops on a staged line that holds the export's file name, without printing it", async () => {
		const { status, stderr, stdout } = await staged(`export const path = "${NAME}";\n`);
		assert.equal(status, 1);
		assert.match(stderr, /tests\/x\.ts: the file name of attachment 11/);
		assert.equal(`${stdout}${stderr}`.includes(NAME), false);
	});

	it("stops whatever prefixes the clone's git settings give a diff", async () => {
		for (const setting of [
			["diff.noprefix", "true"],
			["diff.mnemonicPrefix", "true"],
		]) {
			const { status } = await staged(`export const path = "${NAME}";\n`, "tests/x.ts", [setting]);
			assert.equal(status, 1, setting[0]);
		}
	});

	it("stops on a staged file named after the export's file, even a binary one", async () => {
		const { status, stderr } = await staged("\0binary", `tests/${NAME}`);
		assert.equal(status, 1);
		assert.match(stderr, /a staged file's name: the file name of attachment 11/);
		assert.equal(stderr.includes(NAME), false);
	});

	it("passes staged lines that hold none of its strings", async () => {
		const { status, stderr } = await staged('export const path = "notice.pdf";\n');
		assert.equal(status, 0, stderr);
	});

	/** Runs the command on files holding `texts`, in a folder no repository holds. */
	const named = (...texts: string[]) =>
		withExport(async (folder, exportFile) => {
			const files = texts.map((_, index) => join(folder, `note-${index}.md`));
			await Promise.all(files.map((file, index) => writeFile(file, texts[index]!)));
			return runMigrationIn(folder, "leak-check", exportFile, ...files);
		});

	it("stops on a named file that holds the export's strings, without printing them", async () => {
		const { status, stderr, stdout } = await named("Nothing here.\n", `It quotes ${NAME}.\n`);
		assert.equal(status, 1);
		assert.match(stderr, /note-1\.md: the file name of attachment 11/);
		assert.equal(stderr.includes("note-0.md"), false);
		assert.equal(`${stdout}${stderr}`.includes(NAME), false);
	});

	it("passes named files that hold none of its strings, with no staged lines to read", async () => {
		const { status, stderr } = await named("Nothing here.\n", "Nor here.\n");
		assert.equal(status, 0, stderr);
	});

	it("needs the export", () => {
		const { status, stderr } = runMigration("leak-check");
		assert.equal(status, 2);
		assert.match(stderr, /usage/);
	});

	/**
	 * Runs the command with --tree in a new repository whose one commit holds `files`, by path, after
	 * `change` has changed the working tree, from the repository's folder `from`.
	 */
	const tree = (
		files: Record<string, string>,
		change: (repository: string) => Promise<void> = async () => {},
		from = ".",
	) =>
		withExport(async (folder, exportFile) => {
			const repository = join(folder, "repository");
			for (const [path, text] of Object.entries(files)) {
				await mkdir(dirname(join(repository, path)), { recursive: true });
				await writeFile(join(repository, path), text);
			}
			git(repository, "init", "--quiet");
			git(repository, "add", ".");
			const author = ["-c", "user.name=test", "-c", "user.email=test@songhealth.invalid"];
			const commit = git(
				repository,
				...author,
				"commit",
				"--quiet",
				"--no-verify",
				"-m",
				"the tree",
			);
			assert.equal(commit.status, 0, commit.stderr);
			await change(repository);
			return runMigrationIn(join(repository, from), "leak-check", exportFile, "--tree");
		});

	it("with --tree, stops on a file the tree already holds, from any folder of the repository", async () => {
		const { status, stderr, stdout } = await tree(
			{ "scripts/old.ts": `export const path = "${NAME}";\n`, "tests/x.ts": "// nothing\n" },
			undefined,
			"tests",
		);
		assert.equal(status, 1);
		assert.match(stderr, /^scripts\/old\.ts: the file name of attachment 11$/m);
		assert.equal(stderr.includes("tests/x.ts"), false);
		assert.equal(`${stdout}${stderr}`.includes(NAME), false);
	});

	it("with --tree, still reads the staged changes, and names a file once for a string", async () => {
		const { status, stderr } = await tree({ "tests/x.ts": "// nothing\n" }, async (repository) => {
			for (const name of ["new.ts", "gone.ts"]) {
				await writeFile(join(repository, "tests", name), `export const path = "${NAME}";\n`);
			}
			await writeFile(join(repository, `tests/${NAME}`), "\0binary");
			git(repository, "add", ".");
			// Only the staged changes still hold this one.
			await rm(join(repository, "tests/gone.ts"));
		});
		assert.equal(status, 1);
		for (const place of ["tests/new.ts", "tests/gone.ts", "file's name"]) {
			assert.equal(stderr.split(`${place}: the file name of attachment 11`).length - 1, 1, place);
		}
	});

	it("with --tree, stops on a tracked file named after the export's file, even a binary one", async () => {
		const { status, stderr } = await tree({ [`public/${NAME}`]: "\0binary" });
		assert.equal(status, 1);
		assert.match(stderr, /^a tracked file's name: the file name of attachment 11$/m);
		assert.equal(stderr.includes(NAME), false);
	});

	it("with --tree, passes a tree that holds none of its strings", async () => {
		const { status, stderr } = await tree({
			"scripts/old.ts": 'export const path = "notice.pdf";\n',
			"docs/note.md": "Nothing here.\n",
		});
		assert.equal(status, 0, stderr);
	});

	it("with --tree, passes over a file the working tree no longer holds", async () => {
		const { status, stderr } = await tree(
			{ "scripts/old.ts": `export const path = "${NAME}";\n`, "tests/x.ts": "// nothing\n" },
			(repository) => rm(join(repository, "scripts/old.ts")),
		);
		assert.equal(status, 0, stderr);
	});

	it("with --tree, lets a research note name a real item, as a staged one may", async () => {
		const { status, stderr } = await tree({ "docs/research/legacy.md": `It names ${NAME}.\n` });
		assert.equal(status, 0, stderr);
	});

	it("takes --tree alone: with a file, or on another command, it is a wrong use", () =>
		withExport((folder, exportFile) => {
			for (const args of [
				["leak-check", exportFile, "--tree", exportFile],
				["plan", exportFile, join(folder, "wp-content.zip"), "--tree"],
			]) {
				const { status, stderr } = runMigrationIn(folder, ...args);
				assert.equal(status, 2, args.join(" "));
				assert.match(stderr, /usage/);
			}
		}));
});

describe("the check before a comment, scripts/leak-check.ts", () => {
	const COMMAND = fileURLToPath(new URL("../../scripts/leak-check.ts", import.meta.url));
	const OLDER = "aB7cD-1600000000.pdf";
	const gitleaks = spawnSync("gitleaks", ["version"]).status === 0;

	/** Runs `use` in a new home folder that holds no private rules, then removes it. */
	async function inHome(
		use: (home: string, run: (...args: string[]) => SpawnSyncReturns<string>) => Promise<void>,
	) {
		const home = await mkdtemp(join(tmpdir(), "songhealth-leak-check-test-"));
		const env = { ...process.env, HOME: home };
		try {
			await use(home, (...args) =>
				spawnSync(process.execPath, [COMMAND, ...args], { cwd: home, encoding: "utf8", env }),
			);
		} finally {
			await rm(home, { recursive: true });
		}
	}

	/** Writes two exports into the home folder, the newer one naming NAME and the older OLDER. */
	async function writeExports(home: string) {
		const folder = join(home, ".local/state/songhealth-migration");
		await mkdir(folder, { recursive: true });
		for (const [date, name] of [
			["2026-01-02", NAME],
			["2026-01-01", OLDER],
		]) {
			const document = wxrDocument([attachment(11, `wp-content/uploads/2025/03/${name}`)]);
			await writeFile(join(folder, `WordPress.${date}.xml`), document);
		}
	}

	it("passes without an export, and says that it read none", () =>
		inHome(async (home, run) => {
			await writeFile(join(home, "note.md"), `It quotes ${NAME}.\n`);
			const { status, stderr } = run("note.md");
			assert.equal(status, 0, stderr);
			assert.match(stderr, /no Legacy site export read/);
		}));

	it("reads a file against the newest export, without printing its string", () =>
		inHome(async (home, run) => {
			await writeExports(home);
			await writeFile(join(home, "note.md"), `It quotes ${OLDER}.\n`);
			assert.equal(run("note.md").status, 0);
			await writeFile(join(home, "note.md"), `It quotes ${NAME}.\n`);
			const { status, stdout, stderr } = run("note.md");
			assert.equal(status, 1);
			assert.match(stderr, /note\.md: the file name of attachment 11/);
			assert.match(stderr, /no private rules read/);
			assert.equal(`${stdout}${stderr}`.includes(NAME), false);
		}));

	it("prints no file name that the private rules hold", { skip: !gitleaks }, () =>
		inHome(async (home, run) => {
			await writeExports(home);
			await mkdir(join(home, ".config/songhealth"), { recursive: true });
			const rules = `[[rules]]\nid = "a"\nregex = '''(?i)zebrafjord'''\n`;
			await writeFile(join(home, ".config/songhealth/private-rules.toml"), rules, { mode: 0o600 });
			await writeFile(join(home, "ZebraFJORD.md"), `It quotes ${NAME}.\n`);
			const { status, stdout, stderr } = run("ZebraFJORD.md");
			assert.equal(status, 1);
			assert.match(stderr, /^file 1 of those given: the file name of attachment 11$/m);
			assert.equal(`${stdout}${stderr}`.toLowerCase().includes("zebrafjord"), false);
			// git quotes such a name in the diff the export's check reads.
			await writeFile(join(home, 'ZebraFJORD "x".md'), `It quotes ${NAME}.\n`);
			for (const args of [
				["init", "--quiet"],
				["add", 'ZebraFJORD "x".md'],
			])
				assert.equal(spawnSync("git", args, { cwd: home }).status, 0);
			const tree = run("--tree");
			assert.equal(tree.status, 1);
			assert.equal(`${tree.stdout}${tree.stderr}`.toLowerCase().includes("zebrafjord"), false);
		}),
	);

	it("reads the tracked files against it with --tree, and no export with --staged", () =>
		inHome(async (home, run) => {
			await writeExports(home);
			await writeFile(join(home, "note.md"), `It quotes ${NAME}.\n`);
			for (const args of [
				["init", "--quiet"],
				["add", "note.md"],
			])
				assert.equal(spawnSync("git", args, { cwd: home }).status, 0);
			const { status, stderr } = run("--tree");
			assert.equal(status, 1);
			assert.match(stderr, /note\.md: the file name of attachment 11/);
			assert.equal(run("--staged").status, 0);
		}));
});
