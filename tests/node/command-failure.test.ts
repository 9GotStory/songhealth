// What a command run on the host prints of a failure, where a failed tool's own text goes, and what
// becomes of the command when its own output cannot be written (CODING_STANDARDS "Exposure"; #448,
// #566). The module is scripts/command-failure.ts.

import assert from "node:assert/strict";
import {
	chmodSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	statSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { Writable } from "node:stream";
import { after, describe, it } from "node:test";

import {
	errorName,
	exitAnswer,
	failureText,
	holdsObject,
	isMissing,
	keepErrors,
	openError,
	outputFailed,
	outputLost,
	printedState,
	runTool,
	thrownWhere,
	toolEnding,
	toolFailure,
	readErrorSuffix,
} from "../../scripts/command-failure.ts";
import { Differs, Partial, Refusal } from "../../scripts/recovery-set/plan.ts";

describe("keepErrors", () => {
	it("keeps the whole text in a file of the owner's alone, in a new folder only they can open", () => {
		const before = process.env.TMPDIR;
		const scratch = mkdtempSync(join(tmpdir(), "songhealth-test-"));
		process.env.TMPDIR = scratch;
		try {
			const text = "ERROR:  a-value\nDETAIL:  Failing row contains (a-value).\n";
			const [one, two] = [1, 2].map(() => keepErrors("admin-recovery", "psql", Buffer.from(text)));
			assert.ok(one && "file" in one && two && "file" in two);
			assert.equal(readFileSync(one.file, "utf8"), text);
			assert.equal(basename(one.file), "psql.txt");
			assert.equal(dirname(dirname(one.file)), scratch);
			assert.match(basename(dirname(one.file)), /^songhealth-admin-recovery-/);
			assert.notEqual(dirname(one.file), dirname(two.file));
			assert.deepEqual(
				[one.file, dirname(one.file)].map((path) => statSync(path).mode & 0o777),
				[0o600, 0o700],
			);
			process.env.TMPDIR = join(scratch, "missing");
			assert.deepEqual(keepErrors("admin-recovery", "psql", Buffer.from(text)), {
				error: "Error [ENOENT]",
			});
		} finally {
			if (before === undefined) delete process.env.TMPDIR;
			else process.env.TMPDIR = before;
			rmSync(scratch, { recursive: true });
		}
	});
});

describe("runTool", () => {
	const node = (script: string) =>
		runTool("recovery-set", process.execPath, ["-e", script], {
			tool: "psql",
			doing: "reading the migrations",
		});

	it("gives a tool's output when it exits 0, whatever it wrote to its standard error", () => {
		assert.deepEqual(node('console.error("a notice"); console.log("001_initial")'), {
			output: "001_initial\n",
		});
	});

	it("gives a failed tool by its name and the file that keeps its text, never the text", () => {
		const ran = node('console.error("a-value"); process.exit(3)');
		assert.ok("failure" in ran);
		const file =
			/^psql failed while reading the migrations \(exit 3\); its standard error is in (\S+), owner-only$/.exec(
				ran.failure,
			)?.[1];
		assert.ok(file, ran.failure);
		assert.equal(readFileSync(file, "utf8"), "a-value\n");
		rmSync(dirname(file), { recursive: true });
	});

	it("tells the exit that means no from any other, when the question has one", () => {
		const ask = (script: string) =>
			runTool("recovery-set", process.execPath, ["-e", script], {
				tool: "grep",
				doing: "reading a line",
				no: 1,
			});
		assert.deepEqual(ask('console.log("PGUSER=a")'), { output: "PGUSER=a\n" });
		assert.deepEqual(ask("process.exit(1)"), { output: "", no: true });
		const failed = ask("process.exit(2)");
		assert.ok("failure" in failed);
		assert.match(failed.failure, /^grep failed while reading a line \(exit 2\); /);
		rmSync(dirname(/ is in (\S+), owner-only$/.exec(failed.failure)![1]!), { recursive: true });
		// Without the question's exit, 1 is a failure as any other.
		const ran = node("process.exit(1)");
		assert.ok("failure" in ran);
		rmSync(dirname(/ is in (\S+), owner-only$/.exec(ran.failure)![1]!), { recursive: true });
	});

	it("names the program, and no file, when the program never started", () => {
		assert.deepEqual(
			runTool("recovery-set", "/nowhere/podman", [], { tool: "psql", doing: "reading a name" }),
			{ failure: "/nowhere/podman failed while reading a name (not started, Error [ENOENT])" },
		);
	});
});

describe("toolFailure", () => {
	const file = "/tmp/songhealth-recovery-set-a1B2c3/pg_restore.txt";

	it("names the tool, its exit status and the owner-only file that holds its standard error", () => {
		assert.equal(
			toolFailure(
				"pg_restore",
				"reading the dump back",
				{ status: 1, signal: null, error: undefined },
				{ file },
			),
			"pg_restore failed while reading the dump back (exit 1); " +
				"its standard error is in /tmp/songhealth-recovery-set-a1B2c3/pg_restore.txt, owner-only",
		);
	});

	it("names the signal that ended the tool, and the code of an error met while it ran", () => {
		const failed = (signal: string, error?: string) =>
			toolFailure(
				"tar",
				"archiving the media store",
				{ status: null, signal, error },
				{ file: "/tmp/x/tar.txt" },
			);
		assert.deepEqual(
			[failed("SIGKILL"), failed("SIGTERM", "Error [ENOBUFS]")],
			[
				"tar failed while archiving the media store (signal SIGKILL); its standard error is in /tmp/x/tar.txt, owner-only",
				"tar failed while archiving the media store (signal SIGTERM, Error [ENOBUFS]); its standard error is in /tmp/x/tar.txt, owner-only",
			],
		);
	});

	it("says the tool was not started, and names no file, when there was no process to write one", () => {
		assert.equal(
			toolFailure(
				"podman",
				"inspecting the volume songhealth-qdev-media",
				{ status: null, signal: null, error: "Error [ENOENT]" },
				undefined,
			),
			"podman failed while inspecting the volume songhealth-qdev-media (not started, Error [ENOENT])",
		);
	});

	it("says why the standard error could not be kept, and still how the tool ended", () => {
		assert.equal(
			toolFailure(
				"psql",
				"resetting the schema",
				{ status: 3, signal: null, error: undefined },
				{ error: "Error [ENOSPC]" },
			),
			"psql failed while resetting the schema (exit 3); its standard error could not be kept (Error [ENOSPC])",
		);
	});
});

/** How a tool ended, as spawnSync gives it (Node 26.13.0), measured for #586. */
const ended = (
	status: number | null,
	stdout = "",
	signal: string | null = null,
	code?: string,
) => ({
	status,
	stdout,
	signal: signal as NodeJS.Signals | null,
	...(code === undefined ? {} : { error: Object.assign(new Error("a-value"), { code }) }),
});
const NOT_STARTED = ended(null, "", null, "ENOENT");

describe("toolEnding", () => {
	it("names the tool, what it was asked, and its exit, its signal or that it could not run", () => {
		const exists = ["image", "exists", "localhost/songhealth-app:1.0.0"];
		assert.deepEqual(
			[
				toolEnding("podman", exists, ended(125)),
				toolEnding("podman", exists, ended(null, "", "SIGKILL")),
				toolEnding("podman", exists, NOT_STARTED),
				toolEnding("git", ["-C", "/a/checkout", "rev-parse", "HEAD"], ended(128)),
				toolEnding("systemctl", ["--user", "is-active", "a.service"], ended(1)),
				toolEnding("podman", ["images", "--format", "json"], ended(125)),
				toolEnding("journalctl", ["--user", "-u", "a.service", "-o", "cat"], ended(1)),
			],
			[
				"podman image exists exited 125",
				"podman image exists was ended by SIGKILL",
				"podman image exists could not run (ENOENT)",
				"git rev-parse exited 128",
				"systemctl is-active exited 1",
				"podman images exited 125",
				"journalctl exited 1",
			],
		);
	});

	it("gives a tool's own exit when Node also met an error writing its input", () => {
		assert.equal(
			toolEnding("git", ["cat-file", "--batch-check"], ended(128, "", null, "EPIPE")),
			"git cat-file exited 128",
		);
	});
});

describe("a question a tool answers by its exit", () => {
	const asked = (result: ReturnType<typeof ended>, no = 1) =>
		exitAnswer("podman", ["image", "exists", "an-image"], result, no);

	it("is yes on 0, and no on the one exit its documentation gives that meaning", () => {
		assert.equal(asked(ended(0)), true);
		assert.equal(asked(ended(1)), false);
		assert.equal(asked(ended(2), 2), false);
	});

	it("could not be told on any other exit, on a signal, and when the tool did not start", () => {
		assert.deepEqual(asked(ended(125)), { error: "podman image exists exited 125" });
		assert.deepEqual(asked(ended(1), 2), { error: "podman image exists exited 1" });
		assert.deepEqual(asked(ended(null, "", "SIGTERM")), {
			error: "podman image exists was ended by SIGTERM",
		});
		assert.deepEqual(asked(NOT_STARTED), { error: "podman image exists could not run (ENOENT)" });
	});
});

describe("a unit's state", () => {
	const state = (result: ReturnType<typeof ended>) =>
		printedState("systemctl", ["--user", "is-active", "a.service"], result);

	it("is what systemctl printed, whatever its exit", () => {
		assert.equal(state(ended(0, "active\n")), "active");
		assert.equal(state(ended(3, "inactive\n")), "inactive");
	});

	it("could not be read when it printed none, whatever its exit", () => {
		assert.deepEqual(
			[ended(1), ended(0, "\n"), ended(null, "", "SIGKILL"), NOT_STARTED].map(state),
			[
				{ error: "systemctl is-active printed no state and exited 1" },
				{ error: "systemctl is-active printed no state and exited 0" },
				{ error: "systemctl is-active printed no state and was ended by SIGKILL" },
				{ error: "systemctl is-active could not run (ENOENT)" },
			],
		);
	});
});

describe("whether a repository holds an object", () => {
	// git 2.56.1's answers to one line on its standard input (`git cat-file --batch-check`): #586.
	const NAME = `${"9".repeat(40)}^{commit}`;
	const MISSING = `${NAME} missing\n`;
	const packs = mkdtempSync(join(tmpdir(), "songhealth-test-"));
	after(() => rmSync(packs, { recursive: true }));
	/** Asks a git whose answer is given, and whose packs are in `folder`. */
	const held = (
		result: ReturnType<typeof ended> & { stderr?: string },
		{ name = NAME, folder = packs, path = ended(0, `${folder}\n`) } = {},
	) =>
		holdsObject(name, (args, input) => {
			if (args[0] === "rev-parse") return path;
			assert.equal(input, `${name}\n`);
			return result;
		});

	it("is yes when git prints the object, and no when it prints the name asked as missing", () => {
		assert.equal(held(ended(0, "80643f744ea67f9491ea75684bb79a8d83b897a9 commit 134\n")), true);
		assert.equal(held(ended(0, MISSING)), false);
		assert.equal(held(ended(0, "a:b missing\n"), { name: "a:b" }), false);
		// A repository that never packed its objects has no folder for them.
		assert.equal(held(ended(0, MISSING), { folder: join(packs, "none") }), false);
	});

	it("could not be told when git failed, or printed neither", () => {
		assert.deepEqual(held(ended(128)), { error: "git cat-file exited 128" });
		// A repository it cannot read can end it after a first line.
		assert.deepEqual(held(ended(128, MISSING)), { error: "git cat-file exited 128" });
		assert.deepEqual(held(NOT_STARTED), { error: "git cat-file could not run (ENOENT)" });
		for (const printed of ["", "another missing\n", "a\nb\n"])
			assert.deepEqual(held(ended(0, printed)), { error: "git cat-file gave no answer" }, printed);
	});

	it("could not be told when git says missing and cannot read a pack, which can hold the object", () => {
		// A damaged pack or a closed folder of packs: git says so on its standard error alone.
		assert.deepEqual(held({ ...ended(0, MISSING), stderr: "error: a-value\n" }), {
			error: "git cat-file reported an error and exited 0",
		});
		// A closed pack or index: git says nothing of it.
		for (const name of ["pack-1.pack", "pack-1.idx"]) {
			const file = join(packs, name);
			writeFileSync(file, "x", { mode: 0o000 });
			const answer = held(ended(0, MISSING));
			chmodSync(file, 0o600);
			rmSync(file);
			assert.ok(typeof answer === "object", name);
			assert.ok(answer.error.startsWith(`${file} cannot be read (EACCES)`), answer.error);
		}
		assert.deepEqual(held(ended(0, MISSING), { path: ended(128) }), {
			error: "git rev-parse exited 128",
		});
	});
});

describe("errorName", () => {
	it("gives an error's name, and its code when it has one, never its message", () => {
		const coded = Object.assign(new Error("EACCES: permission denied, mkdtemp '/a-path'"), {
			code: "EACCES",
		});
		assert.deepEqual(
			[errorName(coded), errorName(new TypeError("a-value")), errorName("a-value")],
			["Error [EACCES]", "TypeError", "unknown error"],
		);
	});
});

describe("thrownWhere", () => {
	const thrown = (make: () => unknown): unknown => {
		try {
			make();
		} catch (error) {
			return error;
		}
		return undefined;
	};

	it("writes a bug's name and the first three frames of where it was thrown", () => {
		const where = thrownWhere(thrown(() => (undefined as unknown as () => void)()));
		assert.match(where, /^\(TypeError\): at /);
		assert.match(where, /command-failure\.test\.ts:\d+:\d+/);
		assert.equal(where.split("; ").length, 3);
	});

	it("never writes a message, though the message runs over lines and quotes a file's text", () => {
		const error = thrown(() => JSON.parse("x\nsecret-line")) as Error;
		assert.match(error.stack ?? "", /secret-line/);
		const where = thrownWhere(error);
		assert.match(where, /^\(SyntaxError\): at JSON\.parse/);
		assert.doesNotMatch(where, /secret-line/);
		const many = thrownWhere(new Error("first\nsecond\nthird"));
		assert.doesNotMatch(many, /second|third/);
	});

	it("writes an error's code in place of its name, and not the path its message names", () => {
		const error = Object.assign(new Error("EACCES: permission denied, open '/home/x/watch.json'"), {
			code: "EACCES",
		});
		const where = thrownWhere(error);
		assert.match(where, /^\(EACCES\): at /);
		assert.doesNotMatch(where, /watch\.json|permission/);
	});

	it("writes the frames of Node's own coded errors, whose stack names the code beside the name", () => {
		const error = thrown(() => Buffer.alloc(-1)) as NodeJS.ErrnoException;
		assert.match(error.stack ?? "", /^RangeError \[ERR_OUT_OF_RANGE\]: /);
		const where = thrownWhere(error);
		assert.match(where, /^\(ERR_OUT_OF_RANGE\): at /);
		assert.doesNotMatch(where, /out of range/);
	});

	it("writes no frame from a stack that does not start with the error's name and message", () => {
		const error = new Error("as thrown");
		error.stack = "a stack someone wrote\n    at a frame (file.ts:1:1)";
		assert.equal(thrownWhere(error), "(Error)");
		assert.equal(thrownWhere("a string"), "(error)");
	});
});

describe("a file that is missing, and one that cannot be read", () => {
	const dir = mkdtempSync(join(tmpdir(), "songhealth-command-failure-"));
	after(() => rmSync(dir, { recursive: true }));
	const thrown = (read: () => unknown): unknown => {
		try {
			read();
		} catch (error) {
			return error;
		}
		return assert.fail("the read passed");
	};
	const missing = join(dir, "none");
	const closed = join(dir, "closed");
	writeFileSync(closed, "a file's text", { mode: 0o000 });
	const inFile = join(closed, "in");

	it("takes ENOENT alone for one that is not there", () => {
		assert.equal(isMissing(thrown(() => readFileSync(missing))), true);
		assert.equal(isMissing(thrown(() => readFileSync(closed))), false);
		assert.equal(isMissing(thrown(() => readFileSync(inFile))), false);
		assert.equal(isMissing(thrown(() => readFileSync(dir))), false);
		assert.equal(isMissing(undefined), false);
	});

	it("adds nothing to a refusal of one that is not there, and the code and the frames of one that is", () => {
		assert.equal(readErrorSuffix(thrown(() => readFileSync(missing))), "");
		assert.match(readErrorSuffix(thrown(() => readFileSync(closed))), /^ \(EACCES\): at /);
	});

	it("gives the error that keeps a file from being read, a folder in its place and a link to nothing included, and nothing for one that opens", () => {
		const open = join(dir, "open");
		writeFileSync(open, "x");
		assert.equal(openError(open), undefined);
		const link = join(dir, "link");
		symlinkSync(missing, link);
		for (const [path, code] of [
			[closed, "EACCES"],
			[inFile, "ENOTDIR"],
			[missing, "ENOENT"],
			[link, "ENOENT"],
			[dir, "EISDIR"],
		] as const) {
			const where = thrownWhere(openError(path));
			assert.ok(where.startsWith(`(${code}): at `), where);
		}
	});
});

describe("failureText", () => {
	it("gives the command's own refusals and failures as they are worded", () => {
		const own = [new Refusal("not confirmed"), new Partial("the target"), new Differs("3 places")];
		assert.deepEqual(
			own.map((error) => failureText(error)),
			["not confirmed", "the target", "3 places"],
		);
	});

	it("gives an error it did not expect by its name and frames, never the text its message quotes", () => {
		let error: unknown;
		try {
			JSON.parse("x\na-value");
		} catch (thrown) {
			error = thrown;
		}
		assert.match((error as Error).message, /a-value/);
		const text = failureText(error);
		assert.match(text, /^an unexpected error \(SyntaxError\): at JSON\.parse/);
		assert.doesNotMatch(text, /a-value/);
	});
});

describe("a command's own output", () => {
	const good = () => new Writable({ write: (_chunk, _encoding, done) => done() });
	const full = () =>
		new Writable({
			write: (_chunk, _encoding, done) =>
				done(Object.assign(new Error("ENOSPC: no space left on device"), { code: "ENOSPC" })),
		});

	it("is not lost while both streams take what is written", async () => {
		const streams = [good(), good()];
		const lost = outputLost(streams);
		for (const stream of streams) stream.write("a line\n");
		assert.equal(await outputFailed(lost), false);
	});

	it("is lost once either stream fails, and not before", async () => {
		for (const at of [0, 1]) {
			const streams = [good(), good()];
			streams[at] = full();
			const lost = outputLost(streams);
			assert.equal(await outputFailed(lost), false, "nothing was written yet");
			streams[at]!.write("a line\n");
			assert.equal(lost.aborted, false, "a failed write is told after the call, not by it");
			assert.equal(await outputFailed(lost), true);
			streams[at]!.write("another line\n");
			assert.equal(await outputFailed(lost), true);
		}
	});
});
