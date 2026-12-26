// Songhealth's watch (#462; docs/operations/production-foundation.md §7.11): run every 5 minutes by
// the Deployment account's songhealth-watch.timer, under its lingering user manager, on the host
// that runs Songhealth's production units, with no session open and the workstation off.
//
//   node scripts/watch.ts            one check (the timer's unit)
//   node scripts/watch.ts --report   one check, and the weekly health report now (a drill by hand)
//
// It watches only what is Songhealth's own: its two services' failures and restart loops, the
// application's readiness and both containers' health, the site through the host's proxy, the
// night's Recovery Set and the copy off the host, application errors in its own journal, in its own
// access log HTTP 5xx answers and the proxy's notice answered while the application ran (#631), and
// how long ago a run of the e-GP importer last finished (#686).
// The host watches CPU, memory, disk and the certificate, and sends the email
// (production-host-contract.md §4). Each message goes out through the host's
// alert command, named in ~/.config/songhealth/host.env: one when a check starts failing or fails
// in a new way, one when it passes again, nothing while it stays as it was; a message the command
// refuses is tried again at the next check, unless the failure it announced has passed by then. The
// weekly report goes out on Monday at 08:00 Asia/Bangkok, or at the first check after. Without a
// host.env it can read or an alert command it can report to no one: this journal is the only
// report.
//
// It reads, as the account and without sudo: `systemctl --user show`, its own user journal
// (`journalctl --user`), `podman container inspect`, the importer's two rows through psql in the
// database's container, the night's result, the backup's status file, the folder of finished sets
// and the access log; and it sends one request to the site's name at
// the machine's own loopback. It keeps its state in ~/.local/state/songhealth/watch.json. The
// rules are scripts/watch/plan.ts's. A failed tool's own words go to this journal only, never into
// a message, which leaves the host (CODING_STANDARDS.md "Exposure"); a message carries counts and
// states, never a line of a log or an address. Exits 0 after a check whose messages went out or
// were not due, 1 when a message due was refused or could not be sent (the command not starting,
// failing, or breaking its input pipe), 2 on a wrong command line, and 3 when the check could not
// keep its state or could not finish: the next check then announces again what this one sent. That
// holds when the watch's own output cannot be written (a full disk, a closed pipe): the check
// always goes on. An alert command that prints after it sent can then fail on that output, which
// counts as a refusal (Product Owner, #575 comment 7760871834, decisions 3 and 4). A module the
// watch cannot load ends it in Node's own exit 1, before its check.

import { spawnSync } from "node:child_process";
import {
	closeSync,
	fstatSync,
	mkdirSync,
	openSync,
	readdirSync,
	readFileSync,
	readSync,
	renameSync,
	writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { outputLost, spawnErrorCode, thrownWhere } from "./command-failure.ts";
import {
	isSetName,
	parseHostConfig,
	paths as nightPaths,
	type HostConfig,
} from "./nightly-recovery-set/plan.ts";
import {
	type AccessCounts,
	accessLogFinding,
	alertMessage,
	announcedAfter,
	APP_JOURNAL_FIELDS,
	APP_SERVICE,
	appErrorsFinding,
	feedbackFinding,
	feedbackPendingAfter,
	type FileRead,
	EGP_QUERY,
	type EgpAnswer,
	egpRunsFinding,
	egpSwitchedOnAt,
	appReadyFinding,
	applicationDown,
	changes,
	countAccess,
	countAppErrors,
	DB_SERVICE,
	dbHealthFinding,
	type Finding,
	type FinishedSets,
	http5xxFinding,
	inCheckOrder,
	type JournalEntry,
	knownStart,
	logReadFrom,
	MANAGER_FIELDS,
	NIGHT_SERVICE,
	newState,
	newWeek,
	nightFinding,
	nightRunning,
	offsiteFinding,
	parseEgp,
	parseJournal,
	parseState,
	parseUnits,
	parseWatchArgs,
	readLines,
	reportDue,
	RESTART_FIELDS,
	RESTART_MATCH,
	restartFinding,
	restartsReadFrom,
	runningNoticeFinding,
	serviceFinding,
	siteFinding,
	type NoticesRead,
	type UnitFacts,
	UNIT_PROPERTIES,
	WATCH_AGENT,
	type WatchState,
	weekAfter,
	weeklyReport,
} from "./watch/plan.ts";
import { siteAnswer } from "./watch/site-answer.ts";

const HOME = homedir();
const NIGHT = nightPaths(HOME);
const STATE_FILE = join(HOME, ".local/state/songhealth/watch.json");
/** The containers Quadlet names for the two units (production-foundation.md §4.2). */
const APP_CONTAINER = "systemd-songhealth-app";
const DB_CONTAINER = "systemd-songhealth-db";
const ENV = { ...process.env, LC_ALL: "C" };

function say(line: string): void {
	process.stdout.write(`watch: ${line}\n`);
}

/**
 * Runs a tool; the watch writes its errors to this journal, and only how it ended comes back. A
 * tool that held the watch's own output would be ended by SIGPIPE once nobody reads it, and its
 * check would fail for it (CODING_STANDARDS.md "Exposure").
 */
function run(file: string, args: readonly string[]): { stdout: string } | { error: string } {
	const result = spawnSync(file, args, {
		encoding: "utf8",
		env: ENV,
		stdio: ["ignore", "pipe", "pipe"],
		maxBuffer: 64 * 1024 * 1024,
		timeout: 60_000,
	});
	if (result.stderr) process.stderr.write(result.stderr);
	if (result.status === 0) return { stdout: result.stdout };
	const ended =
		result.error !== undefined
			? `could not run (${(result.error as NodeJS.ErrnoException).code ?? "error"})`
			: result.signal !== null
				? `was ended by ${result.signal}`
				: `exited ${result.status}`;
	return { error: `${file} ${ended}` };
}

/** How a file could not be read: it is not there, or it is and cannot be read. */
function fileError(error: unknown): "missing" | "unreadable" {
	return (error as NodeJS.ErrnoException).code === "ENOENT" ? "missing" : "unreadable";
}

/** The same, for a file or a folder a check reads: this journal names one that cannot be read. */
function readError(path: string, error: unknown): "missing" | "unreadable" {
	const why = fileError(error);
	if (why === "unreadable") say(`${path} could not be read ${thrownWhere(error)}`);
	return why;
}

/** Reads a JSON file: its value, or why there is none. */
function readJson(path: string): FileRead {
	let text: string;
	try {
		text = readFileSync(path, "utf8");
	} catch (error) {
		return { error: readError(path, error) };
	}
	try {
		return { value: JSON.parse(text) as unknown };
	} catch {
		return { error: "not JSON" };
	}
}

function hostConfig(): HostConfig {
	let text: string;
	try {
		text = readFileSync(NIGHT.hostConfig, "utf8");
	} catch (error) {
		say(
			fileError(error) === "missing"
				? `no ${NIGHT.hostConfig}: the host names nothing, and no message can go out`
				: `${NIGHT.hostConfig} could not be read, so no message can go out ${thrownWhere(error)}`,
		);
		return {};
	}
	const config = parseHostConfig(text);
	if ("error" in config) {
		say(`${NIGHT.hostConfig}: ${config.error}; no message can go out`);
		return {};
	}
	return config;
}

function loadState(now: Date): WatchState {
	let text: string;
	try {
		text = readFileSync(STATE_FILE, "utf8");
	} catch (error) {
		say(
			fileError(error) === "missing"
				? "no state yet: this is the watch's first check"
				: `${STATE_FILE} could not be read: the watch starts again from this check ${thrownWhere(error)}`,
		);
		return newState(now);
	}
	const state = parseState(text);
	if ("error" in state) {
		say(`${state.error}: it starts again from this check`);
		return newState(now);
	}
	return state;
}

/** Writes the state by a rename, so a check never reads half of it. */
function saveState(state: WatchState): void {
	mkdirSync(dirname(STATE_FILE), { recursive: true, mode: 0o700 });
	const partial = `${STATE_FILE}.partial`;
	writeFileSync(partial, `${JSON.stringify(state, null, "\t")}\n`, { mode: 0o600 });
	renameSync(partial, STATE_FILE);
}

function units(): Record<string, UnitFacts> {
	const shown = run("systemctl", [
		"--user",
		"show",
		APP_SERVICE,
		DB_SERVICE,
		NIGHT_SERVICE,
		"--timestamp=unix",
		"-p",
		UNIT_PROPERTIES.join(","),
	]);
	if ("error" in shown) {
		say(`the units' state: ${shown.error}`);
		return {};
	}
	return parseUnits(shown.stdout);
}

/** The user manager's last lines about a unit, oldest first. */
function managerLines(unit: string): JournalEntry[] {
	const read = run("journalctl", [
		"--user",
		`USER_UNIT=${unit}`,
		"-o",
		"json",
		"-n",
		"30",
		"--no-pager",
		"-q",
		`--output-fields=${MANAGER_FIELDS.join(",")}`,
	]);
	const entries = "error" in read ? read : parseJournal(read.stdout);
	if ("error" in entries) {
		say(`the manager's lines about ${unit}: ${entries.error}`);
		return [];
	}
	return entries;
}

/** The user manager's "Scheduled restart job" lines about a unit since `from`, oldest first. */
function restartLines(unit: string, from: Date): JournalEntry[] | { error: string } {
	const read = run("journalctl", [
		"--user",
		`USER_UNIT=${unit}`,
		RESTART_MATCH,
		"-o",
		"json",
		"--no-pager",
		"-q",
		`--since=@${Math.floor(from.getTime() / 1000)}`,
		`--output-fields=${RESTART_FIELDS.join(",")}`,
	]);
	return "error" in read ? read : parseJournal(read.stdout);
}

function health(container: string): string | undefined {
	const read = run("podman", [
		"container",
		"inspect",
		"--format",
		"{{.State.Health.Status}}",
		container,
	]);
	if ("error" in read) return undefined;
	return read.stdout.trim() || undefined;
}

/**
 * What the database holds of the e-GP importer's runs, asked as its administrator over the
 * container's local socket, by the names the container's own environment gives, as
 * scripts/recovery-set.ts reads them.
 */
function egpRows(): EgpAnswer | { error: string } {
	const read = run("podman", [
		"exec",
		DB_CONTAINER,
		"sh",
		"-c",
		'exec psql -X -q -At -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "$1"',
		"sh",
		EGP_QUERY,
	]);
	const answer = "error" in read ? read : parseEgp(read.stdout);
	if ("error" in answer) say(`the e-GP importer's rows: ${answer.error}`);
	return answer;
}

/** The access log's file before the request: its identity and size, or why it cannot be read. */
function logBefore(
	path: string,
): { ino: number; size: number } | { error: "missing" | "unreadable" } {
	try {
		const fd = openSync(path, "r");
		try {
			const { ino, size } = fstatSync(fd);
			return { ino, size };
		} finally {
			closeSync(fd);
		}
	} catch (error) {
		return { error: readError(path, error) };
	}
}

/** The access log's whole new lines since the last check, and where the next check starts. */
function logLines(
	path: string,
	before: { ino: number; size: number },
	previous: WatchState["accessLog"],
):
	| { lines: string[]; position: { ino: number; offset: number } }
	| { error: "missing" | "unreadable" } {
	try {
		const fd = openSync(path, "r");
		try {
			const { ino, size } = fstatSync(fd);
			const from = ino === before.ino ? logReadFrom(previous, before) : 0;
			const bytes = Buffer.alloc(Math.max(0, size - from));
			let read = 0;
			while (read < bytes.length) {
				const n = readSync(fd, bytes, read, bytes.length - read, from + read);
				if (n === 0) break;
				read += n;
			}
			const { lines, consumed } = readLines(bytes.subarray(0, read));
			return { lines, position: { ino, offset: from + consumed } };
		} finally {
			closeSync(fd);
		}
	} catch (error) {
		return { error: readError(path, error) };
	}
}

/** The application's journal since the last check, as JSON entries. */
function appJournal(cursor: string | undefined): JournalEntry[] | { error: string } {
	const read = run("journalctl", [
		"--user",
		"-u",
		APP_SERVICE,
		"-o",
		"json",
		"--no-pager",
		"-q",
		cursor === undefined ? "--since=-5min" : `--after-cursor=${cursor}`,
		`--output-fields=${APP_JOURNAL_FIELDS.join(",")}`,
	]);
	return "error" in read ? read : parseJournal(read.stdout);
}

/** The finished sets' names: none when there is no such folder, or that it cannot be read. */
function finishedSets(): FinishedSets {
	try {
		return readdirSync(NIGHT.finished).filter(isSetName);
	} catch (error) {
		const why = readError(NIGHT.finished, error);
		return why === "missing" ? [] : { error: why };
	}
}

/** Sends a message through the host's alert command: whether it was accepted. */
function send(command: string | undefined, subject: string, body: string): boolean {
	if (command === undefined) {
		say(`no alert command is named: not sent, this journal is the only report: ${subject}`);
		return false;
	}
	// Its own output goes to this journal. Exit 0 with a broken input pipe (EPIPE) is a refusal too
	// (CODING_STANDARDS.md "Exposure"). A command that exits 0 without reading its input breaks the
	// contract's Interface, and the watch cannot tell: a message fits the pipe's capacity (pipe(7)),
	// and on Node 26.13.0 a 4 MiB input gave EPIPE, a message's 2,600 bytes none in 200 runs (#462
	// probe 9). It holds the watch's output, the exception that section names: once that is lost, a
	// command that prints after it sent can fail and count as refused, and the next check sends the
	// message again. Piped, a process it leaves behind could hold the pipe and keep the watch waiting
	// until the timeout (Product Owner, #575 comment 7760871834, decision 4).
	const sent = spawnSync(command, [subject], {
		input: body,
		env: ENV,
		stdio: ["pipe", "inherit", "inherit"],
		timeout: 120_000,
	});
	if (sent.status === 0 && sent.error === undefined) {
		say(`sent through ${command}: ${subject}`);
		return true;
	}
	const ended = spawnErrorCode(sent.error) ?? sent.signal ?? sent.status;
	say(`the alert command refused (${ended}): tried again at the next check: ${subject}`);
	return false;
}

async function main(argv: readonly string[]): Promise<number> {
	// Heard, so the check goes on and exits by its result; its signal is not asked (the header).
	outputLost([process.stdout, process.stderr]);
	const args = parseWatchArgs(argv);
	if ("error" in args) {
		process.stderr.write(`${args.error}\n`);
		return 2;
	}
	const now = new Date();
	const config = hostConfig();
	const state = loadState(now);

	const unit = units();
	const app = unit[APP_SERVICE];
	const db = unit[DB_SERVICE];
	const night = nightRunning(unit);
	const findings: Finding[] = [];

	for (const [check, facts, name] of [
		["app-service", app, APP_SERVICE],
		["db-service", db, DB_SERVICE],
	] as const) {
		findings.push(
			serviceFinding(check, facts, facts?.activeState === "failed" ? managerLines(name) : []),
		);
	}
	const lastCheck = state.lastCheckAt === undefined ? undefined : new Date(state.lastCheckAt);
	const from = restartsReadFrom(lastCheck, now);
	const appLoop = restartFinding("app-restarts", restartLines(APP_SERVICE, from), lastCheck, now);
	const dbLoop = restartFinding("db-restarts", restartLines(DB_SERVICE, from), lastCheck, now);
	findings.push(appLoop.finding, dbLoop.finding);

	const appHealth = app?.activeState === "active" ? health(APP_CONTAINER) : undefined;
	const dbHealth = db?.activeState === "active" ? health(DB_CONTAINER) : undefined;
	findings.push(
		appReadyFinding({ unit: app, health: appHealth, nightRunning: night, now }),
		dbHealthFinding({ unit: db, health: dbHealth }),
	);

	// The access log's size before the watch's own request, whose line it then holds.
	const logPath = config.accessLog;
	const before = logPath === undefined ? undefined : logBefore(logPath);
	const answer = await siteAnswer(WATCH_AGENT);
	const appDown = applicationDown({ unit: app, health: appHealth, nightRunning: night });
	findings.push(siteFinding({ answer, appDown }));
	let access: AccessCounts | undefined;
	let noticesRead: NoticesRead | undefined;
	let position = state.accessLog;
	if (logPath === undefined || before === undefined) {
		findings.push(
			accessLogFinding({
				path: undefined,
				read: { watch: 0, watchUntimed: 0 },
				siteAnswered: false,
			}),
		);
	} else {
		// Caddy 2.11.9 wrote the watch's line after its answer (#462 probe 5); give it a moment.
		await new Promise((resolve) => setTimeout(resolve, 1000));
		const read = "error" in before ? before : logLines(logPath, before, state.accessLog);
		if ("error" in read) {
			findings.push(accessLogFinding({ path: logPath, read, siteAnswered: !("error" in answer) }));
		} else {
			// The units are read again now that the lines are: a stop begun since the check's first
			// reading has left active by this one (`deactivating`, systemd 262.2, #631 comment
			// 7937557363), and its notices are not taken for a fault.
			const appUnit = units()[APP_SERVICE];
			access = countAccess(read.lines, WATCH_AGENT, appUnit, new Date());
			position = read.position;
			if (access.unreadable > 0)
				say(`${access.unreadable} lines of the access log are not Caddy's JSON`);
			const log = accessLogFinding({
				path: logPath,
				read: access,
				siteAnswered: !("error" in answer),
			});
			findings.push(log);
			noticesRead = { counts: access, appUnit, log };
		}
	}
	findings.push(http5xxFinding(access), runningNoticeFinding(noticesRead));

	const journal = appJournal(state.journal.cursor);
	let appErrors = 0;
	let journalState = state.journal;
	if ("error" in journal) {
		say(`the application's journal: ${journal.error}`);
		findings.push(appErrorsFinding({ error: journal.error }));
		// A cursor journalctl refused is dropped: the next check reads the last minutes.
		journalState = { ...state.journal, cursor: undefined };
	} else {
		const counted = countAppErrors(journal, knownStart(state.journal.startedInvocation, app));
		appErrors = counted.errors;
		journalState = {
			cursor: counted.cursor ?? state.journal.cursor,
			startedInvocation: counted.startedInvocation,
		};
		findings.push(appErrorsFinding({ errors: counted.errors }));
	}
	findings.push(feedbackFinding(journal, state.feedback));

	const egp = db?.activeState === "active" ? egpRows() : undefined;
	const switchedOnAt = egpSwitchedOnAt(egp, state.egpSwitchedOnAt, now);
	findings.push(egpRunsFinding({ read: egp, switchedOnAt, now }));

	const sets = finishedSets();
	findings.push(
		nightFinding({
			result: readJson(NIGHT.result),
			running: night,
			now,
			watchSince: new Date(state.since),
		}),
		offsiteFinding({
			path: config.backupStatus,
			status: config.backupStatus === undefined ? undefined : readJson(config.backupStatus),
			sets,
			now,
		}),
	);

	const ordered = inCheckOrder(findings);
	const result = changes(state.announced, ordered, now);
	const message = alertMessage(result, now);
	const accepted =
		message === undefined ? undefined : send(config.alertCommand, message.subject, message.body);

	const next: WatchState = {
		...state,
		announced: announcedAfter(result, accepted),
		lastCheckAt: now.toISOString(),
		journal: journalState,
		feedback: feedbackPendingAfter(
			journal,
			state.feedback,
			state.lastCheckAt === undefined ? now : new Date(state.lastCheckAt),
			accepted,
		),
		...(switchedOnAt === undefined ? {} : { egpSwitchedOnAt: switchedOnAt }),
		...(position === undefined ? {} : { accessLog: position }),
		week: weekAfter(state.week, {
			result,
			accepted,
			restarts: { app: appLoop.counted, db: dbLoop.counted },
			appErrors,
			access,
			now,
		}),
	};

	let reportRefused = false;
	if (args.report === true || reportDue(new Date(state.lastReportAt), now)) {
		const report = weeklyReport({ week: next.week, findings: ordered, sets, now });
		if (send(config.alertCommand, report.subject, report.body)) {
			next.lastReportAt = now.toISOString();
			next.week = newWeek(now);
		} else reportRefused = true;
	}
	try {
		saveState(next);
	} catch (error) {
		const code = (error as NodeJS.ErrnoException).code ?? "error";
		say(`the watch's state could not be written (${code}): the next check announces again`);
		return 3;
	}

	const failing = ordered.filter(({ state: s }) => s === "failing").map(({ check }) => check);
	const skipped = ordered.filter(({ state: s }) => s === "skipped").map(({ check }) => check);
	say(
		`checked: ${findings.length - failing.length - skipped.length} ok, ${failing.length} failing${failing.length > 0 ? ` (${failing.join(", ")})` : ""}, ${skipped.length} not judged${skipped.length > 0 ? ` (${skipped.join(", ")})` : ""}; message ${message === undefined ? "not due" : accepted === true ? "sent" : "refused"}`,
	);
	return accepted === false || reportRefused ? 1 : 0;
}

try {
	process.exitCode = await main(process.argv.slice(2));
} catch (error) {
	say(`the check could not finish ${thrownWhere(error)}`);
	process.exitCode = 3;
}
