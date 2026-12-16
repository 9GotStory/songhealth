// What a command run on the host prints of a failure, where a failed tool's own text goes, and what
// becomes of the command when its own output cannot be written (CODING_STANDARDS "Exposure"; #448,
// #566). The module is scripts/command-failure.ts.

import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { Writable } from "node:stream";
import { after, describe, it } from "node:test";

import {
	errorName,
	failureText,
	isMissing,
	keepErrors,
	openError,
	outputFailed,
	outputLost,
	runTool,
	thrownWhere,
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
