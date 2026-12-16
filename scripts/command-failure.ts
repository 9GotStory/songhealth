// What the commands run on a host share about failing (CODING_STANDARDS "Exposure"; #448, #566):
// what they print of a failed tool and of an error they did not expect, the owner-only file that
// keeps the tool's own text, and what becomes of them when their own output cannot be written. It
// imports no planning module, so a command copied to a host without a checkout takes this one file
// along (docs/operations/administrator-recovery.md "Steps").

import { spawnSync, type SpawnSyncOptions } from "node:child_process";
import { closeSync, fstatSync, mkdtempSync, openSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Writable } from "node:stream";

/** A failure the command words itself: its message is printed as it stands. */
export class OwnWords extends Error {}

/**
 * How a tool ended: its exit status or its signal, and the name of an error Node met running it.
 */
interface ToolEnd {
	status: number | null;
	signal: string | null;
	error: string | undefined;
}

/** Where a failed tool's standard error is, or why it could not be kept. */
type Kept = { file: string } | { error: string };

/** An error by its name, and its code when it has one: its message can quote what was read. */
export function errorName(error: unknown): string {
	if (!(error instanceof Error)) return "unknown error";
	const { code } = error as NodeJS.ErrnoException;
	return code === undefined ? error.name : `${error.name} [${code}]`;
}

/**
 * What a command writes of an error it did not expect: the error's code, or its name, and the
 * first three frames of where it was thrown, never its message, which can quote a file's text and
 * run over lines (Node 26.13.0's JSON.parse quotes what it could not read: the tests). The frames
 * are what follows the stack's first lines: `<name>: <message>`, or `<name> [<code>]: <message>`
 * for Node's own coded errors (Node 26.13.0's `Buffer.alloc(-1)`: the tests). A stack that starts
 * with neither gives none.
 */
export function thrownWhere(error: unknown): string {
	if (!(error instanceof Error)) return "(error)";
	const code = (error as NodeJS.ErrnoException).code;
	const name = code === undefined ? [error.name] : [error.name, `${error.name} [${code}]`];
	const stack = error.stack ?? "";
	const header = name
		.map((n) => (error.message === "" ? n : `${n}: ${error.message}`))
		.find((h) => stack.startsWith(`${h}\n`));
	const frames =
		header === undefined
			? []
			: stack
					.slice(header.length + 1)
					.split("\n")
					.map((frame) => frame.trim())
					.filter((frame) => frame !== "")
					.slice(0, 3);
	return `(${code ?? error.name})${frames.length === 0 ? "" : `: ${frames.join("; ")}`}`;
}

/**
 * Whether a read failed because its file or folder is not there. ENOENT alone says so: after any
 * other error the command could not look (CODING_STANDARDS "Exposure").
 */
export function isMissing(error: unknown): boolean {
	return (error as NodeJS.ErrnoException | undefined)?.code === "ENOENT";
}

/**
 * What ends a refusal that has named what could not be read: the error's code and frames, or
 * nothing when it is not there.
 */
export function readErrorSuffix(error: unknown): string {
	return isMissing(error) ? "" : ` ${thrownWhere(error)}`;
}

/**
 * The error that keeps a file from being read, found without reading its content, or nothing. A
 * folder opens as a file does and fails at the read (Linux, read(2) EISDIR), so it is told here.
 */
export function openError(path: string): unknown {
	try {
		const fd = openSync(path, "r");
		try {
			if (fstatSync(fd).isDirectory())
				throw Object.assign(new Error("a folder in a file's place"), { code: "EISDIR" });
		} finally {
			closeSync(fd);
		}
		return undefined;
	} catch (error) {
		return error;
	}
}

/**
 * What a command prints of a failure: its own in the words it gave it, and an error it did not
 * expect by where it was thrown.
 */
export function failureText(error: unknown): string {
	return error instanceof OwnWords ? error.message : `an unexpected error ${thrownWhere(error)}`;
}

/**
 * What a command prints of a failed tool: the tool, what it was doing, how it ended and the
 * owner-only file that holds its standard error, or why no file does. A tool that was never
 * started wrote none. The tool's own text can quote a row, so it is never printed.
 */
export function toolFailure(
	tool: string,
	doing: string,
	end: ToolEnd,
	kept: Kept | undefined,
): string {
	const how =
		end.status !== null
			? `exit ${end.status}`
			: end.signal !== null
				? `signal ${end.signal}`
				: "not started";
	const failed = `${tool} failed while ${doing} (${how}${end.error === undefined ? "" : `, ${end.error}`})`;
	if (kept === undefined) return failed;
	return "file" in kept
		? `${failed}; its standard error is in ${kept.file}, owner-only`
		: `${failed}; its standard error could not be kept (${kept.error})`;
}

/**
 * Keeps a failed tool's standard error whole, in a new owner-only file under the temporary
 * directory. Not beside a Recovery Set: the nightly run's prune and the host's backup read the
 * sets' folder.
 */
export function keepErrors(command: string, tool: string, stderr: Uint8Array): Kept {
	try {
		const file = join(mkdtempSync(join(tmpdir(), `songhealth-${command}-`)), `${tool}.txt`);
		writeFileSync(file, stderr, { mode: 0o600, flag: "wx" });
		return { file };
	} catch (error) {
		return { error: errorName(error) };
	}
}

/**
 * Runs a tool for the named command and gives its output, or what to print of its failure. `tool`
 * is the one the program runs, such as psql under podman.
 */
export function runTool(
	command: string,
	program: string,
	args: readonly string[],
	options: SpawnSyncOptions & { tool: string; doing: string },
): { output: string } | { failure: string } {
	const { tool, doing, ...spawn } = options;
	const result = spawnSync(program, args, { maxBuffer: 1 << 28, ...spawn });
	const { status, signal } = result;
	if (result.error === undefined && status === 0) return { output: String(result.stdout ?? "") };
	// Both are null when the program never started (spawnSync of a missing file, Node 26.13.0).
	const started = status !== null || signal !== null;
	const error = result.error === undefined ? undefined : errorName(result.error);
	return {
		failure: toolFailure(
			started ? tool : program,
			doing,
			{ status, signal, error },
			started ? keepErrors(command, tool, Buffer.from(result.stderr ?? "")) : undefined,
		),
	};
}

/**
 * Keeps the command running when its own output cannot be written (a full disk, a closed pipe),
 * and tells it by the signal. The failed write is an `error` event on the stream, which no `catch`
 * sees, and unheard it ends Node with exit 1 whatever the command did (Node 26.13.0). Once the
 * command has begun to change something it runs to its end, and its exit status alone reports the
 * result (Product Owner, #566 comment 7758190147).
 */
export function outputLost(streams: readonly Writable[]): AbortSignal {
	const lost = new AbortController();
	for (const stream of streams) stream.on("error", () => lost.abort());
	return lost.signal;
}

/**
 * Whether a write made so far has failed: asked just before the first change, which an output that
 * is already lost stops. A failed write is told after the call that made it, and when two answers
 * arrive together the second is read before that, so this waits a turn of the event loop.
 */
export async function outputFailed(lost: AbortSignal): Promise<boolean> {
	await new Promise((done) => setImmediate(done));
	return lost.aborted;
}

/** What a command says when `outputFailed` stops it, on the stream that may still be written. */
export const OUTPUT_LOST = "the command's own output cannot be written";
