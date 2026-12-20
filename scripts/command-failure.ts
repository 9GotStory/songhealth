// What the commands run on a host share about failing (CODING_STANDARDS "Exposure"; #448, #566):
// what they print of a failed tool and of an error they did not expect, the owner-only file that
// keeps the tool's own text, what a tool's answer to a question is and when it gave none (#586),
// and what becomes of them when their own output cannot be written. It imports no planning module,
// so a command copied to a host without a checkout takes this one file along
// (docs/operations/administrator-recovery.md "Steps").

import { spawnSync, type SpawnSyncOptions, type SpawnSyncReturns } from "node:child_process";
import { closeSync, fstatSync, mkdtempSync, openSync, readdirSync, writeFileSync } from "node:fs";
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
 * is the one the program runs, such as psql under podman. `no` is the exit by which the tool's
 * documentation says no to what it was asked, such as grep's 1 for no line: it is an answer, told
 * apart from a yes, and not a failure.
 */
export function runTool(
	command: string,
	program: string,
	args: readonly string[],
	options: SpawnSyncOptions & { tool: string; doing: string; no?: number },
): { output: string; no?: true } | { failure: string } {
	const { tool, doing, no, ...spawn } = options;
	const result = spawnSync(program, args, { maxBuffer: 1 << 28, ...spawn });
	const { status, signal } = result;
	const output = String(result.stdout ?? "");
	if (result.error === undefined && status === 0) return { output };
	if (result.error === undefined && no !== undefined && status === no) return { output, no: true };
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

/** What a tool's answer is read from. */
type ToolResult = Pick<
	SpawnSyncReturns<string | Buffer>,
	"status" | "signal" | "error" | "stdout"
> & {
	stderr?: string | Buffer | null;
};

/** A tool's yes or no, or the line that names a tool that could not answer, and how it ended. */
export type Answer = boolean | { error: string };

/** The options, git's and journalctl's, whose value is a word of its own. */
const VALUED = new Set(["-C", "-u", "-o"]);

/** What a tool was asked, in a few words: `git rev-parse`, `podman image exists`. */
function asked(file: string, args: readonly string[]): string {
	const words = args.filter((arg, i) => !arg.startsWith("-") && !VALUED.has(args[i - 1] ?? ""));
	// podman's `image` and `system` name what they are asked by their second word.
	const named = words[0] === "image" || words[0] === "system" ? 2 : 1;
	return [file, ...words.slice(0, named)].join(" ");
}

function started(result: ToolResult): boolean {
	return result.status !== null || result.signal !== null;
}

function ending(result: ToolResult): string {
	if (result.status !== null) return `exited ${result.status}`;
	if (result.signal !== null) return `was ended by ${result.signal}`;
	return `could not run (${spawnErrorCode(result.error) ?? "error"})`;
}

/**
 * The code of a command that could not start: a system error, which carries one (ENOENT, EACCES).
 */
export function spawnErrorCode(error: Error | undefined): string | undefined {
	const failure: NodeJS.ErrnoException | undefined = error;
	return failure?.code;
}

/**
 * The tool, what it was asked, and how it ended: its exit, its signal, or that it did not start.
 */
export function toolEnding(file: string, args: readonly string[], result: ToolResult): string {
	return `${asked(file, args)} ${ending(result)}`;
}

/**
 * The answer of a tool that gives it by its exit: yes by 0, no by the one exit its documentation
 * gives that meaning (CODING_STANDARDS "Exposure"). Any other end is a tool that could not answer.
 */
export function exitAnswer(
	file: string,
	args: readonly string[],
	result: ToolResult,
	no: number,
): Answer {
	if (result.status === 0) return true;
	return result.status === no ? false : { error: toolEnding(file, args, result) };
}

/**
 * A unit's state as `systemctl --user is-active` prints it, whatever its exit, which is not 0 for a
 * unit that is not active (systemctl(1)). When it printed none it could not tell.
 */
export function printedState(
	file: string,
	args: readonly string[],
	result: ToolResult,
): string | { error: string } {
	const state = String(result.stdout ?? "").trim();
	if (state !== "") return state;
	if (!started(result)) return { error: toolEnding(file, args, result) };
	return { error: `${asked(file, args)} printed no state and ${ending(result)}` };
}

const OBJECT_QUESTION = ["cat-file", "--batch-check"] as const;

/**
 * Whether a repository holds the object `name`; `git` runs git in it. With exit 0
 * `cat-file --batch-check` prints the object, or the name and `missing` (git-cat-file(1) "BATCH
 * OUTPUT"). `cat-file -e` exits 128 both for a peeled name, `<commit>^{commit}`, that is not there
 * and for a repository it cannot read, so it cannot tell the two apart.
 *
 * `missing` is a no only once git could read its packs: of an object in a pack it cannot read it
 * prints `missing` too, with exit 0. It names a damaged pack or a closed folder of packs on its
 * standard error, and a closed pack or index not at all (git 2.56.1, measured in #586's review).
 * Left unseen: a pack whose index is gone, or the reverse, and a closed pack of another repository
 * this one borrows objects from (`git clone --shared`).
 */
export function holdsObject(
	name: string,
	git: (args: readonly string[], input?: string) => ToolResult,
): Answer {
	const result = git(OBJECT_QUESTION, `${name}\n`);
	if (result.status !== 0) return { error: toolEnding("git", OBJECT_QUESTION, result) };
	const printed = String(result.stdout ?? "");
	if (/^[0-9a-f]{40,64} [a-z]+ \d+\n$/.test(printed)) return true;
	const question = asked("git", OBJECT_QUESTION);
	if (printed !== `${name} missing\n`) return { error: `${question} gave no answer` };
	if (String(result.stderr ?? "") !== "")
		return { error: `${question} reported an error and ${ending(result)}` };
	const where = ["rev-parse", "--path-format=absolute", "--git-path", "objects/pack"];
	const folder = git(where);
	if (folder.status !== 0) return { error: toolEnding("git", where, folder) };
	const unread = unreadPack(String(folder.stdout ?? "").trim());
	return unread === undefined ? false : { error: unread };
}

/** The line that names a pack, or the folder of packs, that cannot be read. */
function unreadPack(folder: string): string | undefined {
	let names: string[];
	try {
		names = readdirSync(folder);
	} catch (error) {
		// A repository that has not packed its objects can have no such folder.
		return isMissing(error) ? undefined : `${folder} cannot be read ${thrownWhere(error)}`;
	}
	for (const name of names.filter((n) => /\.(?:pack|idx)$/.test(n))) {
		const error = openError(join(folder, name));
		if (error !== undefined) return `${join(folder, name)} cannot be read ${thrownWhere(error)}`;
	}
	return undefined;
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
