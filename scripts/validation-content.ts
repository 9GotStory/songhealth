// The check that no validation content remains (#461; spec #450 "T022, T028 and the validation
// fixture"), run after T022 and T028 once the validation tagline and picture have been removed:
//
//   node scripts/validation-content.ts <a Recovery Set's directory> /_emdash/api/media/file/<key>
//
// It reads a Recovery Set taken after the removal (Product Owner, #461 comment 7217954182 item 4):
// on the Production host the night's set, on the rehearsal machine a run of the nightly set by
// hand. The set's database.dump, admitted by its size and SHA-256 against the manifest, is turned
// back into SQL by pg_restore inside the database container, from standard input; every row is
// searched for the validation tagline and the picture's storage key. The manifest's media list,
// which the nightly run's check compared with the stopped runtime, is searched for the picture by
// its SHA-256 and by its key. Each finding names its table or file path, never a row's content; the
// rules are in scripts/validation-content/plan.ts.
//
// Exits: 0 PASS; 1 FAIL, validation content remains; 2 refused: the arguments are wrong, the set
// cannot be read or does not match its manifest, pg_restore failed, or the command met an error it
// did not expect once its modules were loaded (#571). 0 and 1 are given only once the dump matched
// the manifest and was read without an error, and pg_restore ended with 0, which counts as the dump
// read to its end (Product Owner, #571's triage comment). All three hold when the command's own
// output cannot be written: it exits right after its last write, before the failed one's `error`
// event (Node 26.13.0; scripts/command-failure.ts `outputFailed`).
//
// Run it on the host as the Deployment account, from the deployed checkout, while the database
// runs; it changes nothing in the set or the runtime and needs no credential
// (production-foundation.md §7.10). When pg_restore fails, the command prints how it ended and the
// path of a new owner-only file under the temporary folder that holds its own text, never the text.

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, readFileSync, type ReadStream, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { createInterface } from "node:readline";

import {
	errorName,
	failureText,
	keepErrors,
	thrownWhere,
	toolFailure,
	readErrorSuffix,
} from "./command-failure.ts";
import { DATABASE_FILE, MANIFEST_FILE, parseManifest, RUNTIMES } from "./recovery-set/plan.ts";
import { dumpScan, mediaFindings, parseCheckArgs, report } from "./validation-content/plan.ts";

function refuse(message: string): never {
	process.stderr.write(`validation-content: ${message}\n`);
	process.exit(2);
}

// Node's own exit for an error nobody catches is 1 (Node 26.13.0's doc/api/process.md, "Exit
// codes"), this command's "validation content remains". This hears a throw anywhere below and an
// `error` event no stream's listener takes.
process.on("uncaughtException", (error) => refuse(failureText(error)));

/**
 * The dump's bytes. A read that fails ends the command at once: `pipe` leaves its destination open
 * then (Node 26.13.0's doc/api/stream.md, `readable.pipe`), and pg_restore would wait for the rest
 * of its input.
 */
function readDump(path: string): ReadStream {
	return createReadStream(path).on("error", (error) =>
		refuse(`${DATABASE_FILE} could not be read ${thrownWhere(error)}`),
	);
}

async function sha256Of(path: string): Promise<string> {
	const hash = createHash("sha256");
	for await (const chunk of readDump(path)) hash.update(chunk as Buffer);
	return hash.digest("hex");
}

const args = parseCheckArgs(process.argv.slice(2));
if ("error" in args) refuse(args.error);
const dir = resolve(args.set);

let manifestText: string;
try {
	manifestText = readFileSync(join(dir, MANIFEST_FILE), "utf8");
} catch (error) {
	refuse(`${dir} has no readable ${MANIFEST_FILE}: not a Recovery Set${readErrorSuffix(error)}`);
}
const parsed = parseManifest(manifestText);
if ("error" in parsed) refuse(parsed.error);
const { manifest } = parsed;

const dumpPath = join(dir, DATABASE_FILE);
const recorded = manifest.archives.database;
let size: number;
try {
	size = statSync(dumpPath).size;
} catch (error) {
	refuse(`${dir} has no readable ${DATABASE_FILE}${readErrorSuffix(error)}`);
}
if (size !== recorded.size || (await sha256Of(dumpPath)) !== recorded.sha256) {
	refuse(`${DATABASE_FILE} is not the one the manifest records (size or SHA-256 differs)`);
}

// Given no database, pg_restore connects to none and writes the SQL to the file -f names, here
// its standard output (PostgreSQL 18, app-pgrestore.html).
const container = RUNTIMES[manifest.runtime].dbContainer;
const restore = spawn("podman", ["exec", "-i", container, "pg_restore", "--data-only", "-f", "-"], {
	stdio: ["pipe", "pipe", "pipe"],
	env: { ...process.env, LC_ALL: "C" },
});
restore.on("error", (error) => refuse(`podman could not run pg_restore: ${errorName(error)}`));
// When podman ends first, as with a database container that is not running, the rest of the dump
// has nowhere to go: the exit status below reports that, not the write it breaks.
restore.stdin.on("error", () => {});
readDump(dumpPath).pipe(restore.stdin);
const errors: Buffer[] = [];
restore.stderr.on("data", (chunk: Buffer) => errors.push(chunk));
const exited = new Promise<{ status: number | null; signal: string | null }>((done) =>
	restore.on("close", (status, signal) => done({ status, signal })),
);

const scan = dumpScan(args.key);
for await (const line of createInterface({ input: restore.stdout, crlfDelay: Infinity })) {
	scan.line(line);
}
const end = await exited;
if (end.status !== 0) {
	// Not beside the set: this check writes nothing there.
	refuse(
		toolFailure(
			"pg_restore",
			`reading the dump in ${container}`,
			{ ...end, error: undefined },
			keepErrors("validation-content", "pg_restore", Buffer.concat(errors)),
		),
	);
}

const result = report(
	{ name: basename(dir), createdUtc: manifest.createdUtc, mediaFiles: manifest.media.length },
	scan.findings(),
	mediaFindings(manifest.media, args.key),
);
for (const line of result.lines) process.stdout.write(`${line}\n`);
process.exit(result.pass ? 0 : 1);
