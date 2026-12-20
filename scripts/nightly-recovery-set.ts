// The nightly Recovery Set (#460; docs/operations/production-foundation.md §7.9): run by the
// Deployment account's songhealth-recovery-set.timer at 03:00 Asia/Bangkok, or by hand, on the
// host that runs Songhealth's production units.
//
//   node scripts/nightly-recovery-set.ts                      the night's run (the timer's unit)
//   node scripts/nightly-recovery-set.ts --fail-at <step>     a drill by hand: <step> does its work
//                                                             and is then counted as failed; the
//                                                             publication fails before its rename
//
// It stops the application, takes a Recovery Set into a staging folder the host's backup cannot
// see (scripts/recovery-set.ts backup), checks it against the stopped runtime (recovery-set.ts
// check), and starts the application again as soon as the check passes. Then it removes the
// oldest sets beyond the newest six from ~/recovery-sets and moves the night's set there by a
// rename, so the folder holds seven complete sets and nothing else of its own
// (production-host-contract.md §3). It copies nothing off the host: the host's backup does.
//
// A failure at stop, take or check still starts the application; a failure at any step leaves the
// night's set out of the folder and removes it. It refuses before it stops anything when another
// run holds its lock, when the host names no alert command, or when the application is not
// running or its state could not be read, and then leaves it as it is. Every night past the lock
// writes its result to ~/.local/state/songhealth/nightly-recovery-set.json; one that did not end
// with its set is reported through the host's alert command (contract §4), named in
// ~/.config/songhealth/host.env, and its result, written once that message has been tried, says
// whether the command accepted it (`alerted`), so Songhealth's watch (#462) sends only what the
// night's own message did not. A night refused at the lock writes nothing: the run that holds it
// reports, or the watch when the lock itself could not be taken. A result that cannot be written is
// named in the journal, and the watch reports the 03:00 night that left none. A failed command's
// own errors go to the journal only; the result and the alert, which leaves the host, name the
// step. An error Node gives is named there by its name and code, never its message, which can name
// a path; the journal also gets where it was thrown. The rules are
// scripts/nightly-recovery-set/plan.ts's.
//
// Exits 0 when the night's set is kept, also when its result cannot be recorded, its size read or
// the lock released, which the journal then says; 1 otherwise, its message sent also when the
// staged set cannot be removed or the result written; 2 on a wrong command line (Product Owner,
// #575 comment 7760871834, decisions 1 and 2). A module the run cannot load ends it in Node's own
// exit 1, before it stops anything. The statuses hold when the run's own output cannot be written
// (a full disk, a closed pipe): the run goes on, also when it is lost before the stop, since
// stopping would cost the night's set, and its result file still reports, with the alert, or with
// the watch when the alert command did not accept it (Product Owner, #568's Agent Brief, decision
// 3). It reads no secret and prints none.

import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import {
	closeSync,
	existsSync,
	lstatSync,
	mkdirSync,
	openSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	statSync,
	unlinkSync,
	writeFileSync,
	writeSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { errorName, outputLost, printedState, thrownWhere } from "./command-failure.ts";
import {
	alertMessage,
	APP_SERVICE,
	type Done,
	type FolderEntry,
	type HostConfig,
	isSetName,
	nextStep,
	nightResult,
	parseHostConfig,
	parseNightArgs,
	paths,
	pruneRemovals,
	recordedResult,
	setName,
	startRefusal,
	type Step,
} from "./nightly-recovery-set/plan.ts";

const AT = paths(homedir());
const RECOVERY_SET = fileURLToPath(new URL("./recovery-set.ts", import.meta.url));
const ENV = { ...process.env, LC_ALL: "C" };

// The unit's timeout or a `systemctl --user stop` sends SIGTERM to every process of the run; a
// Ctrl-C by hand sends SIGINT. With a listener Node does not exit on either: the step's own child
// ends on the signal and counts as failed, so the run starts the application again and reports
// before it exits (plan.ts nextStep). Seen on the rehearsal machine (#460): a `systemctl --user
// stop` during the take ended the backup by SIGTERM, and the run started the application and
// sent its alert.
process.on("SIGTERM", () => undefined);
process.on("SIGINT", () => undefined);

function say(line: string): void {
	process.stdout.write(`nightly-recovery-set: ${line}\n`);
}

/**
 * How a command that did not pass ended, or undefined when it passed. The reason never quotes the
 * command's errors: it reaches the alert, which leaves the host, and recovery-set.ts's errors name
 * paths on it.
 */
function failure(what: string, result: SpawnSyncReturns<Buffer>): string | undefined {
	if (result.status === 0) return undefined;
	const ended =
		result.signal !== null
			? `was ended by ${result.signal}`
			: result.error !== undefined
				? `could not run (${errorName(result.error)})`
				: `exited ${result.status}`;
	return `${what} ${ended}; its errors are in the journal`;
}

/** Runs recovery-set.ts, which writes to the journal itself and handles a lost output (#566). */
function recoverySet(action: "backup" | "check", staged: string, what: string): string | undefined {
	return failure(
		what,
		spawnSync(process.execPath, [RECOVERY_SET, action, "production", staged], {
			stdio: ["ignore", "inherit", "inherit"],
			env: ENV,
		}),
	);
}

/**
 * Stops or starts the application; this run writes what systemctl printed to the journal. A
 * systemctl that held the run's own output would be ended by SIGPIPE once nobody reads it
 * (systemctl 262: #568 comment 7759888735), and the night would fail for it.
 */
function application(verb: "stop" | "start", what: string): string | undefined {
	const result = spawnSync("systemctl", ["--user", verb, APP_SERVICE], {
		stdio: ["ignore", "pipe", "pipe"],
		env: ENV,
	});
	if (result.stdout) process.stdout.write(result.stdout);
	if (result.stderr) process.stderr.write(result.stderr);
	return failure(what, result);
}

/** The application's state, or how systemctl failed to say it, which the journal gets too. */
function appState(): string | { error: string } {
	const args = ["--user", "is-active", APP_SERVICE];
	const state = printedState("systemctl", args, spawnSync("systemctl", args, { env: ENV }));
	if (typeof state !== "string") say(`the application's state could not be read (${state.error})`);
	return state;
}

/** Whether the application runs, as the night's result records it: null when that is not known. */
function runs(state: ReturnType<typeof appState>): boolean | null {
	return typeof state === "string" ? state === "active" : null;
}

/** Takes the run's lock, or says why it could not. A lock whose process has gone is taken over. */
function lock(): string | undefined {
	try {
		mkdirSync(dirname(AT.lock), { recursive: true, mode: 0o700 });
		for (let attempt = 0; attempt < 2; attempt++) {
			let fd: number;
			try {
				fd = openSync(AT.lock, "wx", 0o600);
			} catch (error) {
				if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
				const pid = Number(readFileSync(AT.lock, "utf8"));
				if (isAlive(pid)) return `another run (process ${pid}) holds ${AT.lock}`;
				unlinkSync(AT.lock);
				continue;
			}
			try {
				writeSync(fd, String(process.pid));
			} catch (error) {
				// Left empty it would read as process 0, which kill(2) takes for this process's own group:
				// a live run to every later one.
				unlinkSync(AT.lock);
				throw error;
			} finally {
				closeSync(fd);
			}
			return undefined;
		}
		return `cannot take ${AT.lock}`;
	} catch (error) {
		return `${AT.lock} could not be taken ${thrownWhere(error)}`;
	}
}

function isAlive(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return (error as NodeJS.ErrnoException).code === "EPERM";
	}
}

/** Gives the lock back. The night's work is done by then, so an error here changes no result. */
function release(): void {
	try {
		unlinkSync(AT.lock);
	} catch (error) {
		say(`the lock ${AT.lock} was not released ${thrownWhere(error)}`);
	}
}

function hostConfig(): HostConfig | { error: string } {
	try {
		return parseHostConfig(readFileSync(AT.hostConfig, "utf8"));
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
		say(`${AT.hostConfig} could not be read ${thrownWhere(error)}`);
		return { error: `the host's configuration could not be read: ${errorName(error)}` };
	}
}

/** The folder of finished sets as the prune reads it. */
function folderEntries(): FolderEntry[] {
	return readdirSync(AT.finished, { withFileTypes: true }).map((entry) => ({
		name: entry.name,
		kind: entry.isSymbolicLink()
			? "symlink"
			: entry.isDirectory()
				? "directory"
				: entry.isFile()
					? "file"
					: "other",
		files: entry.isDirectory() ? readdirSync(join(AT.finished, entry.name)) : [],
	}));
}

function prune(): string | undefined {
	try {
		const { remove, ignored } = pruneRemovals(folderEntries());
		if (ignored.length > 0) say(`left as they are in ${AT.finished}: ${ignored.join(", ")}`);
		for (const name of remove) {
			const path = join(AT.finished, name);
			// Read again just before: only a plain directory of the folder itself is removed.
			if (!lstatSync(path).isDirectory()) return `${path} changed while it was pruned`;
			rmSync(path, { recursive: true });
			say(`removed the set ${name}, beyond the seven kept`);
		}
		return undefined;
	} catch (error) {
		say(`the prune met an error ${thrownWhere(error)}`);
		return `the prune failed: ${errorName(error)}`;
	}
}

function publish(staged: string, set: string): string | undefined {
	const target = join(AT.finished, set);
	if (existsSync(target)) return `${target} exists already`;
	try {
		renameSync(staged, target);
		return undefined;
	} catch (error) {
		say(`the publication met an error ${thrownWhere(error)}`);
		return `the publication failed: ${errorName(error)}`;
	}
}

/** The kept set's size, or nothing when it cannot be read: the set is kept all the same. */
function bytesOf(dir: string): number | undefined {
	try {
		return readdirSync(dir).reduce((sum, file) => sum + statSync(join(dir, file)).size, 0);
	} catch (error) {
		say(`the set's size could not be read ${thrownWhere(error)}`);
		return undefined;
	}
}

/**
 * Writes the night's result by a rename, so a reader never sees half of it. One that cannot be
 * written changes neither the night's exit status nor its message (#575 comment 7760871834,
 * decision 1).
 */
function writeResult(result: ReturnType<typeof nightResult>): void {
	try {
		mkdirSync(dirname(AT.result), { recursive: true, mode: 0o700 });
		const partial = `${AT.result}.partial`;
		writeFileSync(partial, `${JSON.stringify(result, null, "\t")}\n`, { mode: 0o600 });
		renameSync(partial, AT.result);
	} catch (error) {
		say(`this night's result is not recorded in ${AT.result} ${thrownWhere(error)}`);
	}
}

function finish(
	alertCommand: string | undefined,
	input: Parameters<typeof nightResult>[0],
): number {
	const result = nightResult(input);
	const alert = alertMessage(result);
	if (alert === undefined) {
		writeResult(recordedResult(result, undefined));
		const size = result.setBytes === undefined ? "size unknown" : `${result.setBytes} bytes`;
		say(
			`ok: the set ${result.set} is kept in ${AT.finished} (${size}); the application was stopped for ${result.downtimeSeconds} s`,
		);
		return 0;
	}
	say(`${result.result}: ${result.reason ?? ""}`);
	if (alertCommand === undefined) {
		writeResult(recordedResult(result, undefined));
		say("no alert command is named: this journal is the only report");
		return 1;
	}
	// Its own output goes to this journal. Exit 0 with a broken input pipe (EPIPE) is a refusal, so
	// the watch sends the message (CODING_STANDARDS.md "Exposure", scripts/watch.ts `send`). It holds
	// the run's output, the exception that section names: once that is lost, a command that prints
	// after it sent can fail and count as refused, and the watch sends the message again. Piped, a
	// process it leaves behind could hold the pipe and keep this run waiting (Product Owner, #575
	// comment 7760871834, decision 4).
	const sent = spawnSync(alertCommand, [alert.subject], {
		input: alert.body,
		env: ENV,
		stdio: ["pipe", "inherit", "inherit"],
	});
	const accepted = sent.status === 0 && sent.error === undefined;
	writeResult(recordedResult(result, accepted));
	if (accepted) say(`reported through ${alertCommand}: ${alert.subject}`);
	else {
		const error: NodeJS.ErrnoException | undefined = sent.error;
		const ended = error?.code ?? sent.signal ?? sent.status;
		say(`the alert command failed (${ended}): the watch tries it again at its next check`);
	}
	return 1;
}

function main(argv: readonly string[]): number {
	// Heard, so the run goes on and exits by its result; its signal is not asked (the header).
	outputLost([process.stdout, process.stderr]);
	const args = parseNightArgs(argv);
	if ("error" in args) {
		process.stderr.write(`${args.error}\n`);
		return 2;
	}
	const startedAt = new Date();
	const set = setName(startedAt);
	const notTaken = lock();
	if (notTaken !== undefined) {
		say(`REFUSED: ${notTaken}`);
		return 1;
	}
	try {
		const config = hostConfig();
		const alertCommand = "error" in config ? undefined : config.alertCommand;
		const state = appState();
		const refusal =
			"error" in config ? config.error : startRefusal({ appState: state, alertCommand });
		if (refusal !== undefined) {
			return finish(alertCommand, {
				startedAt,
				set,
				done: [],
				appRunning: runs(state),
				reason: refusal,
			});
		}
		if (args.failAt !== undefined) say(`a drill: the ${args.failAt} step will count as failed`);

		const staged = join(AT.staging, set);
		try {
			// What an earlier run that was killed left in staging is never a set: remove it.
			mkdirSync(AT.staging, { recursive: true, mode: 0o700 });
			mkdirSync(AT.finished, { recursive: true, mode: 0o700 });
			for (const name of readdirSync(AT.staging).filter(isSetName)) {
				rmSync(join(AT.staging, name), { recursive: true, force: true });
				say(`removed ${name}, left in staging by an earlier run`);
			}
			mkdirSync(staged, { mode: 0o700 });
		} catch (error) {
			say(`preparing the folders met an error ${thrownWhere(error)}`);
			return finish(alertCommand, {
				startedAt,
				set,
				done: [],
				appRunning: true,
				reason: `the run could not prepare its folders, so nothing was stopped: ${errorName(error)}`,
			});
		}

		const done: Done[] = [];
		let reason: string | undefined;
		let stoppedAt: Date | undefined;
		let startedAgainAt: Date | undefined;
		const steps: Record<Step, () => string | undefined> = {
			stop: () => {
				stoppedAt = new Date();
				return application("stop", "stopping the application");
			},
			take: () => recoverySet("backup", staged, "the backup"),
			check: () => recoverySet("check", staged, "the check"),
			start: () => {
				const failed = application("start", "starting the application");
				if (failed === undefined) startedAgainAt = new Date();
				return failed;
			},
			prune,
			publish: () => publish(staged, set),
		};
		for (let step = nextStep(done); step !== undefined; step = nextStep(done)) {
			say(`${step}: ${new Date().toISOString()}`);
			const drill = `the ${step} step was made to fail by --fail-at (a drill)`;
			// A drill's publication fails before its rename: a set the run then took back out of the
			// folder could already be in the host's backup (contract §3). An exception to the Product
			// Owner's answer that a drilled step does its work first (#460 comment 7214747287),
			// accepted by them (#460 comment 7216031111).
			let failed = args.failAt === "publish" && step === "publish" ? drill : steps[step]();
			if (failed === undefined && args.failAt === step) failed = drill;
			if (failed !== undefined) {
				say(`${step} FAILED: ${failed}`);
				reason = reason === undefined ? failed : `${reason}; then ${failed}`;
			}
			done.push({ step, ok: failed === undefined });
		}

		// The publication runs only when every step before it passed, and it is the last.
		const kept = done.at(-1)?.step === "publish" && done.every(({ ok }) => ok);
		if (!kept) {
			try {
				rmSync(staged, { recursive: true, force: true });
			} catch (error) {
				say(`removing the night's staged set met an error ${thrownWhere(error)}`);
				reason = `${reason}; then its staged set could not be removed: ${errorName(error)}`;
			}
		}
		const setBytes = kept ? bytesOf(join(AT.finished, set)) : undefined;
		return finish(alertCommand, {
			startedAt,
			set,
			done,
			appRunning: runs(appState()),
			...(reason === undefined ? {} : { reason }),
			...(stoppedAt === undefined ? {} : { stoppedAt }),
			...(startedAgainAt === undefined ? {} : { startedAgainAt }),
			...(setBytes === undefined ? {} : { setBytes }),
		});
	} finally {
		release();
	}
}

try {
	process.exitCode = main(process.argv.slice(2));
} catch (error) {
	say(`the run could not finish ${thrownWhere(error)}`);
	process.exitCode = 1;
}
