// The watch's rules (#462), which scripts/watch.ts follows at each check: what counts as a failure
// of each thing Songhealth watches, when a message goes out through the host's alert command and
// when it does not repeat, and what the weekly health report says. Nothing here runs a command or
// touches a file, so node:test covers it (tests/node/watch.test.ts).
//
// Each check is one of two kinds, and a new one names its kind before it is built (#516 retro):
// - a state (most checks): announced once when it starts failing, silent while it stays so, "ok
//   again" when it passes (`changes`); a refused message finds it failing again at the next check;
// - an event (`Finding.event`, "the Feedback form"): announced at every check that finds it, never
//   "ok again", since a quiet check does not show it is mended; a refused message's lines stay in
//   the state (`WatchState.feedback`) until a message carrying them is accepted, because no later
//   check finds them again (Product Owner, #516 comment 7586818832).
//
// Decisions: spec #450 "Monitoring and alerts"; the host contract's §3, §4 and §5
// (docs/operations/production-host-contract.md); the notes on #462 from #452, #456, #459 and #460;
// the Product Owner's answers before the build (#462 comment 7221708960), and those on the proxy's
// notice while the application runs (#631 comments 7936470939, 7937714525 and 7938509183) and on
// the e-GP importer's runs (#686 comment 8083243856).

import { EGP_IMPORTER_PLUGIN, PAUSE_SETTING, RUN_KEY } from "../../src/lib/egp-announcements.ts";
import { isSetName, STEPS } from "../nightly-recovery-set/plan.ts";

/** The units the watch reads, by systemd's names. */
export const APP_SERVICE = "songhealth-app.service";
export const DB_SERVICE = "songhealth-db.service";
export const NIGHT_SERVICE = "songhealth-recovery-set.service";

/** The Product Owner's figures (#462 comment 7221708960, item 3). */
const MINUTE = 60_000;
/** A restart loop: this many restarts by systemd within the window. */
const LOOP_RESTARTS = 3;
const LOOP_WINDOW_MS = 30 * MINUTE;
/** A start still running this long counts as not ready. */
const START_BOUND_MS = 10 * MINUTE;
/** The off-site status is stale when its last run is older than this. */
const OFFSITE_STALE_MS = 26 * 60 * MINUTE;
/**
 * A set reaches the folder of finished sets within this of its name's time: the night's timeout.
 */
const PUBLISHED_WITHIN_MS = 30 * MINUTE;
/** Application errors, or 5xx answers, at one check that send an alert. */
const COUNT_THRESHOLD = 5;
/**
 * Notices answered while the application ran, at one check, that send an alert: a fault such as
 * #609's comes one at a time (Product Owner, #631 comment 7936470939, decision 1).
 */
const NOTICE_THRESHOLD = 1;
/** The e-GP importer is failing once no run has finished for this long (#680 "Runs"). */
const EGP_SILENT_MS = 14 * 24 * 60 * MINUTE;

/** The watch's own request through the proxy names itself so, and its log lines are told by it. */
export const WATCH_AGENT = "songhealth-watch";

const USAGE = "usage: node scripts/watch.ts [--report]";

/** The command line: nothing from the timer's unit; `--report` sends the weekly report now. */
export function parseWatchArgs(argv: readonly string[]): { report?: true } | { error: string } {
	if (argv.length === 0) return {};
	if (argv.length === 1 && argv[0] === "--report") return { report: true };
	return { error: USAGE };
}

/** What one check reports of one thing it watches. */
export type CheckName =
	| "app-service"
	| "db-service"
	| "app-restarts"
	| "db-restarts"
	| "app-ready"
	| "db-health"
	| "night"
	| "offsite"
	| "site"
	| "access-log"
	| "http-5xx"
	| "notice-while-running"
	| "app-errors"
	| "feedback"
	| "egp-runs";

export interface Finding {
	check: CheckName;
	/** `skipped`: not judged at this check, and what was said before stands. */
	state: "ok" | "failing" | "skipped";
	/** A failure's kind: a new message goes out only when it changes (AC5). */
	code?: string;
	text: string;
	/** A failure someone else's message already reported: the night's own alert (#460). */
	reported?: boolean;
	/**
	 * What only the message that announces the failure adds after `text`: a logged line, which
	 * the watch's state and the weekly report, counts only, never carry (#516).
	 */
	detail?: string;
	/**
	 * An event rather than a state: each check that finds it failing announces it, and a check
	 * that finds it passing says nothing, no "ok again" (Product Owner, #516 comment 7586818832).
	 */
	event?: true;
}

/** A unit as `systemctl --user show` reports it. */
export interface UnitFacts {
	activeState: string;
	subState: string;
	result: string;
	/** When the unit last left `inactive` (`InactiveExitTimestamp`), if it has. */
	inactiveExitAt?: Date;
	/** When the unit last became `active` (`ActiveEnterTimestamp`), if it has. */
	activeEnterAt?: Date;
	/** When the unit last left `active` (`ActiveExitTimestamp`), if it has. */
	activeExitAt?: Date;
	/** Its current run (`InvocationID`), if it has one. */
	invocationId?: string;
}

/**
 * The properties the watch asks `systemctl --user show` for, which prints those alone. A time comes
 * as `@<seconds>` under `--timestamp=unix`, and empty when the unit has none: systemd 262.2 printed
 * `ActiveEnterTimestamp=@1797818176` and `ActiveExitTimestamp=@1797818120` for a unit running after
 * a restart, and `ActiveExitTimestamp=` for one that has not left `active` (#631 comment
 * 7937254958, probe 1; the fixture in tests/node/watch.test.ts).
 */
export const UNIT_PROPERTIES = [
	"Id",
	"ActiveState",
	"SubState",
	"Result",
	"InactiveExitTimestamp",
	"ActiveEnterTimestamp",
	"ActiveExitTimestamp",
	"InvocationID",
] as const;

/**
 * `systemctl --user show <units> --timestamp=unix -p <UNIT_PROPERTIES>`: one block a unit, blank
 * lines between them, by its `Id`; other properties are left out.
 */
export function parseUnits(text: string): Record<string, UnitFacts> {
	const units: Record<string, UnitFacts> = {};
	for (const block of text.split(/\n\s*\n/)) {
		const props = new Map<string, string>();
		for (const line of block.split("\n")) {
			const at = line.indexOf("=");
			if (at > 0) props.set(line.slice(0, at), line.slice(at + 1));
		}
		const id = props.get("Id");
		if (id === undefined) continue;
		const unit: UnitFacts = {
			activeState: props.get("ActiveState") ?? "",
			subState: props.get("SubState") ?? "",
			result: props.get("Result") ?? "",
		};
		const time = (property: (typeof UNIT_PROPERTIES)[number]): Date | undefined => {
			const seconds = /^@(\d+)$/.exec(props.get(property) ?? "");
			return seconds ? new Date(Number(seconds[1]) * 1000) : undefined;
		};
		const exit = time("InactiveExitTimestamp");
		if (exit) unit.inactiveExitAt = exit;
		const entered = time("ActiveEnterTimestamp");
		if (entered) unit.activeEnterAt = entered;
		const left = time("ActiveExitTimestamp");
		if (left) unit.activeExitAt = left;
		const invocation = props.get("InvocationID");
		if (invocation) unit.invocationId = invocation;
		units[id] = unit;
	}
	return units;
}

/** One journal entry as `journalctl -o json` writes it: its fields, by name. */
export type JournalEntry = Readonly<Record<string, unknown>>;

/** `journalctl -o json`: one JSON object a line. */
export function parseJournal(text: string): JournalEntry[] | { error: string } {
	const entries: JournalEntry[] = [];
	for (const [index, line] of text.split("\n").entries()) {
		if (line.trim() === "") continue;
		try {
			entries.push(JSON.parse(line) as JournalEntry);
		} catch {
			return { error: `line ${index + 1} of the journal's output is not JSON` };
		}
	}
	return entries;
}

/**
 * Whether the unit's last failure came while a stop job ran on it: the user manager wrote
 * "Stopping" (a stop job begun) and no start job since. On Ubuntu the database's own stop ends
 * `failed`, its `podman rm` refused by AppArmor (#459, Launchpad 2154379), and the Product Owner
 * recorded that result as known (#459 comment 7213181563). A failure after a start, or one with
 * no job before it, is not planned. `entries` are the manager's lines about the unit, oldest
 * first: `journalctl --user USER_UNIT=<unit> -o json`.
 */
export function plannedStop(entries: readonly JournalEntry[]): boolean {
	const failure = entries.findLastIndex((entry) => entry.UNIT_RESULT !== undefined);
	if (failure < 0) return false;
	const job = entries
		.slice(0, failure)
		.findLast((entry) => entry.JOB_TYPE !== undefined && entry.JOB_RESULT === undefined);
	return job?.JOB_TYPE === "stop";
}

/** A failed service (AC1): the unit `failed`, unless that came within a planned stop. */
export function serviceFinding(
	check: "app-service" | "db-service",
	unit: UnitFacts | undefined,
	manager: readonly JournalEntry[],
): Finding {
	if (unit === undefined) {
		return { check, state: "failing", code: "unknown", text: "systemd does not report the unit" };
	}
	if (unit.activeState !== "failed") {
		return { check, state: "ok", text: `${unit.activeState} (${unit.subState})` };
	}
	if (plannedStop(manager)) {
		return {
			check,
			state: "ok",
			text: `failed (${unit.result}) at a planned stop: the known result on Ubuntu (#459), not a failure`,
		};
	}
	return {
		check,
		state: "failing",
		code: `failed ${unit.result}`,
		text: `the unit failed (result ${unit.result}) while nothing stopped it`,
	};
}

/**
 * The user manager's line for each restart systemd makes, "Scheduled restart job, restart counter
 * is at <n>" (`MESSAGE_ID` below, with `N_RESTARTS`), as `journalctl --user USER_UNIT=<unit>`
 * printed it on the rehearsal machine's systemd 259 (#462 probe 8); systemd's catalog names it
 * "Automatic restarting of a unit has been scheduled" (`journalctl --list-catalog` on systemd 259,
 * #462 probe 10). Its time is journalctl's own `__REALTIME_TIMESTAMP`, in microseconds, which
 * `--output-fields=` always prints (journalctl(1); on systemd 259, #462 probe 4).
 */
const RESTART_SCHEDULED_ID = "5eb03494b6584870a536b337290809b3";
export const RESTART_MATCH = `MESSAGE_ID=${RESTART_SCHEDULED_ID}`;
export const RESTART_FIELDS = ["MESSAGE_ID"] as const;

/** Where the restarts' journal is read from: the window, or the last check when that is earlier. */
export function restartsReadFrom(lastCheck: Date | undefined, now: Date): Date {
	const window = now.getTime() - LOOP_WINDOW_MS;
	return new Date(Math.min(lastCheck?.getTime() ?? window, window));
}

/**
 * A restart loop (AC1): `LOOP_RESTARTS` or more restarts by systemd within the last
 * `LOOP_WINDOW_MS`, the oldest included at exactly that age, one a "Scheduled restart job" line, so
 * a start job that sets systemd's own count (`NRestarts`) back to zero changes nothing. Fewer are
 * not a failure; `counted`, those since the last check, goes into the weekly report, and the first
 * check counts none there. `entries` are the user manager's lines from `restartsReadFrom`, or why
 * they could not be read.
 */
export function restartFinding(
	check: "app-restarts" | "db-restarts",
	entries: readonly JournalEntry[] | { error: string },
	lastCheck: Date | undefined,
	now: Date,
): { finding: Finding; counted: number } {
	if ("error" in entries) {
		const text = "the journal of its restarts cannot be read";
		return { finding: { check, state: "failing", code: "unreadable", text }, counted: 0 };
	}
	const times = entries
		.filter((entry) => entry.MESSAGE_ID === RESTART_SCHEDULED_ID)
		.map((entry) => Number(entry.__REALTIME_TIMESTAMP) / 1000)
		.filter((at) => Number.isFinite(at) && at <= now.getTime());
	const total = times.filter((at) => at >= now.getTime() - LOOP_WINDOW_MS).length;
	const counted =
		lastCheck === undefined ? 0 : times.filter((at) => at > lastCheck.getTime()).length;
	const text = `${total} restart${total === 1 ? "" : "s"} by systemd in the last 30 minutes`;
	const finding: Finding =
		total >= LOOP_RESTARTS
			? { check, state: "failing", code: "loop", text: `a restart loop: ${text}` }
			: { check, state: "ok", text };
	return { finding, counted };
}

/** Whether the night's Recovery Set is running now: its oneshot service is starting. */
export function nightRunning(units: Readonly<Record<string, UnitFacts>>): boolean {
	return units[NIGHT_SERVICE]?.activeState === "activating";
}

/**
 * The application's readiness (AC2): its unit runs and its container's health check, the T012
 * readiness helper, passes. A start, the wait between two restarts included, is not a failure
 * until it has run `START_BOUND_MS` from when the unit left `inactive`. While the night's run has
 * the application stopped, it is not judged (#460).
 */
export function appReadyFinding(facts: {
	unit: UnitFacts | undefined;
	health: string | undefined;
	nightRunning: boolean;
	now: Date;
}): Finding {
	const check = "app-ready";
	const { unit, health } = facts;
	if (facts.nightRunning) {
		return {
			check,
			state: "skipped",
			text: "the night's Recovery Set has the application stopped",
		};
	}
	if (unit?.activeState === "active") {
		if (health === "healthy") return { check, state: "ok", text: "running, its container healthy" };
		return health === undefined
			? {
					check,
					state: "failing",
					code: "health unknown",
					text: "running, but its container's health cannot be read",
				}
			: { check, state: "failing", code: health, text: `running, but its container is ${health}` };
	}
	if (unit?.activeState === "activating") {
		const since = unit.inactiveExitAt ?? facts.now;
		const minutes = Math.floor((facts.now.getTime() - since.getTime()) / MINUTE);
		return facts.now.getTime() - since.getTime() >= START_BOUND_MS
			? {
					check,
					state: "failing",
					code: "not ready",
					text: `still not ready ${minutes} minutes after its start (${unit.subState})`,
				}
			: { check, state: "ok", text: `starting (${unit.subState}) for ${minutes} minutes` };
	}
	return {
		check,
		state: "failing",
		code: "not running",
		text: `not running (${unit === undefined ? "not reported" : `${unit.activeState}, ${unit.subState}`})`,
	};
}

/**
 * The database container's health (AC2), judged while its unit runs. A database that is not running
 * is left to its service's check, which knows a planned stop, and to the application's readiness,
 * whose health check reads PostgreSQL.
 */
export function dbHealthFinding(facts: {
	unit: UnitFacts | undefined;
	health: string | undefined;
}): Finding {
	const check = "db-health";
	if (facts.unit?.activeState !== "active") {
		return { check, state: "skipped", text: "the database is not running" };
	}
	if (facts.health === "healthy") return { check, state: "ok", text: "its container healthy" };
	const health = facts.health ?? "health unknown";
	return { check, state: "failing", code: health, text: `its container is ${health}` };
}

/**
 * The night whose result is due at `now`: the latest 03:00 Asia/Bangkok (20:00 UTC; Bangkok keeps
 * UTC+7 and no daylight saving) at least an hour ago. The night's run takes about a minute and is
 * stopped after 30 (#460), so from 04:00 its result is due.
 */
export function nightDue(now: Date): Date {
	const due = new Date(now.getTime() - 60 * MINUTE);
	if (due.getUTCHours() < 20) due.setUTCDate(due.getUTCDate() - 1);
	due.setUTCHours(20, 0, 0, 0);
	return due;
}

/**
 * What the watch found where a JSON file should be: the value it holds, or that it is not there,
 * cannot be read, or is not JSON. Each failing cause has a finding code of its own, so a change
 * from one to another is announced.
 */
export type FileRead = { value: unknown } | { error: "missing" | "unreadable" | "not JSON" };

/** The night's result as #460 writes it, with `alerted` (#462): or why it is not one. */
interface NightRead {
	time: string;
	set: string;
	result: "ok" | "failed" | "refused";
	failedStep?: string;
	alerted?: boolean;
}

function asNight(read: unknown): NightRead | undefined {
	if (typeof read !== "object" || read === null) return undefined;
	const night = read as Record<string, unknown>;
	const ok =
		typeof night.time === "string" &&
		!Number.isNaN(Date.parse(night.time)) &&
		typeof night.set === "string" &&
		isSetName(night.set) &&
		["ok", "failed", "refused"].includes(night.result as string) &&
		(night.failedStep === undefined || STEPS.includes(night.failedStep as (typeof STEPS)[number]));
	return ok ? (night as unknown as NightRead) : undefined;
}

/**
 * The night's Recovery Set (AC3). A night that kept its set passes. A failed or refused night is a
 * failure, which its own message already reported when the host's command accepted it (`alerted`):
 * the watch then sends nothing more for it, and alerts only when that message was refused or never
 * sent (Product Owner, #462 comment 7221708960, item 2). A night with no result once it is due is
 * missing, unless the watch was not yet running at its 03:00. A result that is there and cannot be
 * read, and one that is not a night's, each fail whether a night is due or not (Product Owner, #582
 * comment 7768893469, decision 1).
 */
export function nightFinding(facts: {
	result: FileRead;
	running: boolean;
	now: Date;
	watchSince: Date;
}): Finding {
	const check = "night";
	if (facts.running) return { check, state: "skipped", text: "the night's run is running" };
	const due = nightDue(facts.now);
	const { result } = facts;
	if ("error" in result && result.error === "unreadable") {
		return {
			check,
			state: "failing",
			code: "cannot be read",
			text: "the night's result file cannot be read",
		};
	}
	const missing = "error" in result && result.error === "missing";
	const night = "value" in result ? asNight(result.value) : undefined;
	if (night === undefined && !missing) {
		return {
			check,
			state: "failing",
			code: "wrong content",
			text: "the night's result file is not one the night's run writes",
		};
	}
	const ranAt = night === undefined ? undefined : new Date(night.time).toISOString();
	if (night === undefined || new Date(night.time) < due) {
		if (due < facts.watchSince) {
			return { check, state: "skipped", text: "no night is due since the watch started" };
		}
		return {
			check,
			state: "failing",
			code: `missing ${due.toISOString()}`,
			text: `no Recovery Set result from the 03:00 run of ${due.toISOString()} (UTC)${ranAt === undefined ? "" : `; the latest is from ${ranAt}`}`,
		};
	}
	if (night.result === "ok") {
		return { check, state: "ok", text: `the set ${night.set} is kept (${ranAt})` };
	}
	const finding: Finding = {
		check,
		state: "failing",
		code: `${night.result} ${night.set}`,
		text: `the night of ${ranAt} ${night.result === "refused" ? "took no set" : `failed at ${night.failedStep ?? "a step"}`}: its own message ${night.alerted === true ? "reported it" : "did not go out"}`,
	};
	if (night.alerted === true) finding.reported = true;
	return finding;
}

/** A set's time, from its name (`2026-11-27T200000Z`). */
function setTime(name: string): number {
	return Date.parse(`${name.slice(0, 13)}:${name.slice(13, 15)}:${name.slice(15, 17)}Z`);
}

/**
 * The names in the folder of finished sets, none when there is no such folder, or that the folder
 * cannot be read (Product Owner, #580 comment 7761686553, decision 3).
 */
export type FinishedSets = readonly string[] | { error: "unreadable" };

/**
 * The copy off the host (AC3; contract §3): the central backup's status file, `{ time, result,
 * newestSet }`. A file that is not there, one that cannot be read, one that is not those three keys
 * (Product Owner, #582 comment 7768893469, decision 1), a run that failed, a status older than
 * `OFFSITE_STALE_MS`, and a newest set off the host older than a set that was in the folder of
 * finished sets when the backup ran are failures. A set counts as there when its name's time is at
 * least `PUBLISHED_WITHIN_MS` before the run. A folder that cannot be read is a failure too, after
 * the status's own: nothing shows that the copy is not behind. When the host names no status file,
 * the copy is not watched: the central backup is not pointed at the Production host's sets before
 * the data-governance approval (contract §3).
 */
export function offsiteFinding(facts: {
	path: string | undefined;
	status: FileRead | undefined;
	sets: FinishedSets;
	now: Date;
}): Finding {
	const check = "offsite";
	const read = facts.status;
	if (facts.path === undefined || read === undefined) {
		return {
			check,
			state: "skipped",
			text: "not watched: the host names no SONGHEALTH_BACKUP_STATUS (contract §3)",
		};
	}
	if ("error" in read && read.error !== "not JSON") {
		return read.error === "missing"
			? { check, state: "failing", code: "missing", text: "the backup's status file is missing" }
			: {
					check,
					state: "failing",
					code: "cannot be read",
					text: "the backup's status file cannot be read",
				};
	}
	const status = ("value" in read ? read.value : undefined) as
		Record<string, unknown> | null | undefined;
	const time = typeof status?.time === "string" ? Date.parse(status.time) : Number.NaN;
	const readable =
		!Array.isArray(status) &&
		!Number.isNaN(time) &&
		["ok", "failed"].includes(status?.result as string) &&
		(status?.newestSet === null ||
			(typeof status?.newestSet === "string" && isSetName(status.newestSet)));
	if (!readable) {
		return {
			check,
			state: "failing",
			code: "wrong content",
			text: "the backup's status file cannot be read as the contract's three keys",
		};
	}
	const newest = status.newestSet as string | null;
	// The run's time as the watch writes times: no text of the host's file reaches a message.
	const ranAt = new Date(time).toISOString();
	if (status.result === "failed") {
		return {
			check,
			state: "failing",
			code: "failed",
			text: `the backup's run of ${ranAt} failed`,
		};
	}
	if (facts.now.getTime() - time > OFFSITE_STALE_MS) {
		return {
			check,
			state: "failing",
			code: "stale",
			text: `the backup's status has not changed since ${ranAt}`,
		};
	}
	if ("error" in facts.sets) {
		return {
			check,
			state: "failing",
			code: "sets unreadable",
			text: "the folder of finished sets cannot be read: the watch cannot tell whether the copy is behind",
		};
	}
	const expected = facts.sets
		.filter((name) => setTime(name) + PUBLISHED_WITHIN_MS <= time)
		.sort()
		.at(-1);
	if (expected !== undefined && (newest === null || newest < expected)) {
		return {
			check,
			state: "failing",
			code: "behind",
			text: `the newest set off the host is ${newest ?? "none"}, older than ${expected}`,
		};
	}
	return {
		check,
		state: "ok",
		text: `the newest set off the host is ${newest ?? "none"} (run of ${ranAt})`,
	};
}

/**
 * Where the access log is read from at this check: the end of the file at the first check (its
 * size taken before the watch's own request), then where the last check stopped. A different file
 * (the host rotated the log) or a shorter one (emptied) is read from its start.
 */
export function logReadFrom(
	previous: { ino: number; offset: number } | undefined,
	now: { ino: number; size: number },
): number {
	if (previous === undefined) return now.size;
	return previous.ino === now.ino && now.size >= previous.offset ? previous.offset : 0;
}

/** The whole lines in `bytes`, and how many bytes they take; a line still being written waits. */
export function readLines(bytes: Uint8Array): { lines: string[]; consumed: number } {
	const end = bytes.lastIndexOf(10);
	if (end < 0) return { lines: [], consumed: 0 };
	const text = new TextDecoder().decode(bytes.subarray(0, end));
	return { lines: text.split("\n").filter((line) => line !== ""), consumed: end + 1 };
}

/**
 * The proxy's own 503 notice (deploy/caddy/songhealth.caddy, #460): `Retry-After: 300` on an answer
 * that did not come from the application, which Caddy's reverse proxy marks with `Via`. EmDash's
 * own 503s (pending migrations: `Retry-After: 60`, emdash 1.1.0 src/astro/middleware.ts
 * `migrationRequiredResponse`) come through the proxy, so they count.
 */
export function isNotice(answer: {
	status: number;
	retryAfter: string | undefined;
	via: string | undefined;
}): boolean {
	return answer.status === 503 && answer.retryAfter === "300" && answer.via === undefined;
}

/** What a check counts in the access log: numbers only, never a line (contract §5). */
export interface AccessCounts {
	requests: number;
	watch: number;
	/** The watch's own requests whose line carries no time or duration the watch can read. */
	watchUntimed: number;
	/** Every notice of the proxy's, those answered while the application ran among them. */
	notices: number;
	noticesWhileRunning: number;
	server5xx: number;
	unreadable: number;
}

/** When a request came and when it was answered, in Unix seconds. */
interface RequestSpan {
	came: number;
	answered: number;
}

/**
 * A request's span, or nothing when its line's `ts` or `duration` is not a number of seconds the
 * watch can read. Caddy takes the time when a request comes in and sets `duration` from it when
 * the request's handling returns, before an error route such as the notice's writes its answer; it
 * writes the line once all of that is done, and `ts` is the time of that logging call. So `ts` less
 * `duration` is the arrival, later by what an error route took. Both are seconds unless the host's
 * log sets another format (Caddy 2.11.9 modules/caddyhttp/server.go `ServeHTTP` and `logRequest`,
 * modules/logging/encoders.go `ZapcoreEncoderConfig`, and zap 1.28.0's `(*Logger).check`, read in
 * #631 comments 7937254958, probe 2, and 7937557363). A `ts` later than `readAt`, when the watch
 * had read these lines, is not the time of a request already answered: a log in another unit, such
 * as milliseconds, gives such numbers, and they count as unreadable (Product Owner, #631 comment
 * 7937714525, decision 5).
 */
function requestSpan(
	entry: { ts?: unknown; duration?: unknown },
	readAt: Date,
): RequestSpan | undefined {
	const { ts, duration } = entry;
	const readable = (value: unknown): value is number =>
		typeof value === "number" && Number.isFinite(value);
	if (!readable(ts) || ts > readAt.getTime() / 1000) return undefined;
	if (!readable(duration) || duration < 0) return undefined;
	return { came: ts - duration, answered: ts };
}

/**
 * Whether a request lies whole inside the time systemd records the application's unit as active
 * (#631): from when it last became active to when it last left active, or with no end while it is
 * still active at this reading, which no line read before it is later than. The unit is not active
 * before its container's health check first passes (`Notify=healthy`,
 * deploy/quadlet/songhealth-app.container), and it leaves active the moment a stop begins. systemd
 * prints whole seconds, so the second in which the unit became active is left outside, and a
 * request answered within the second it left is inside only at that second's start. systemd keeps
 * the last run's times only: a request from before a stop that has since ended in a new start
 * cannot be placed, and is outside (Product Owner, #631 comment 7936470939, decision 2). So is
 * every request when systemd does not report the unit or gives it no such time. A run showed a
 * stopped or starting unit keep its times while `default.target` wants it, as on a host that starts
 * the application at boot, and a stopped unit that nothing refers to print none; any other
 * reference is untried (systemd 262.2, #631 comment 7937557363).
 */
function whileActive(span: RequestSpan, unit: UnitFacts | undefined): boolean {
	if (unit?.activeEnterAt === undefined) return false;
	const from = unit.activeEnterAt.getTime() / 1000 + 1;
	const to =
		unit.activeState === "active" ? Infinity : (unit.activeExitAt?.getTime() ?? -Infinity) / 1000;
	return span.came >= from && span.answered <= to;
}

/**
 * Counts Caddy's JSON access lines: the requests, the watch's own, the notices and the 5xx. A
 * notice is one answered while the application ran when `whileActive` says so of `appUnit`, the
 * application's unit as systemd reports it once these lines have been read: read before them, a
 * stop that began while the check ran would show the unit still active, and the notices of that
 * stop would count as answered while it ran (#631). `readAt` is when the watch had read them.
 */
export function countAccess(
	lines: readonly string[],
	agent: string,
	appUnit: UnitFacts | undefined,
	readAt: Date,
): AccessCounts {
	const counts: AccessCounts = {
		requests: 0,
		watch: 0,
		watchUntimed: 0,
		notices: 0,
		noticesWhileRunning: 0,
		server5xx: 0,
		unreadable: 0,
	};
	for (const line of lines) {
		let entry: {
			ts?: unknown;
			duration?: unknown;
			status?: unknown;
			request?: { headers?: Record<string, string[]> };
			resp_headers?: Record<string, string[]>;
		};
		try {
			entry = JSON.parse(line) as typeof entry;
		} catch {
			counts.unreadable++;
			continue;
		}
		if (typeof entry?.status !== "number") {
			counts.unreadable++;
			continue;
		}
		counts.requests++;
		const span = requestSpan(entry, readAt);
		if (entry.request?.headers?.["User-Agent"]?.[0] === agent) {
			counts.watch++;
			if (span === undefined) counts.watchUntimed++;
		}
		const notice = isNotice({
			status: entry.status,
			retryAfter: entry.resp_headers?.["Retry-After"]?.[0],
			via: entry.resp_headers?.Via?.[0],
		});
		if (notice) {
			counts.notices++;
			if (span !== undefined && whileActive(span, appUnit)) counts.noticesWhileRunning++;
		} else if (entry.status >= 500) counts.server5xx++;
	}
	return counts;
}

/**
 * The access log itself (contract §5): a log the host does not name, that is missing or
 * unreadable, or that holds no line of the watch's own request although the site answered it, is
 * a failure of the watch itself. So is a line of the watch's own request with no time or duration
 * it can read: the notices' lines are then as unreadable, and none would count as answered while
 * the application ran (#631).
 */
export function accessLogFinding(facts: {
	path: string | undefined;
	read: { watch: number; watchUntimed: number } | { error: "missing" | "unreadable" };
	siteAnswered: boolean;
}): Finding {
	const check = "access-log";
	if (facts.path === undefined) {
		return {
			check,
			state: "failing",
			code: "not named",
			text: "the host names no SONGHEALTH_ACCESS_LOG: the watch cannot count 5xx answers",
		};
	}
	if ("error" in facts.read) {
		return {
			check,
			state: "failing",
			code: facts.read.error,
			text: `the access log is ${facts.read.error}: the watch cannot count 5xx answers`,
		};
	}
	if (facts.siteAnswered && facts.read.watch === 0) {
		return {
			check,
			state: "failing",
			code: "not growing",
			text: "the access log holds no line of the watch's own request, which the site answered",
		};
	}
	if (facts.read.watchUntimed > 0) {
		return {
			check,
			state: "failing",
			code: "no time",
			text: "the access log's line of the watch's own request carries no time or duration the watch can read: it cannot tell a notice answered while the application ran",
		};
	}
	return { check, state: "ok", text: "the access log grows" };
}

/** HTTP 5xx answers (AC4): `COUNT_THRESHOLD` or more at one check, the proxy's notice left out. */
export function http5xxFinding(counts: AccessCounts | undefined): Finding {
	const check = "http-5xx";
	if (counts === undefined) return { check, state: "skipped", text: "the access log was not read" };
	const text = `${counts.server5xx} answers 5xx in ${counts.requests} requests since the last check (the proxy's notice not counted: ${counts.notices})`;
	return counts.server5xx >= COUNT_THRESHOLD
		? { check, state: "failing", code: "above", text }
		: { check, state: "ok", text };
}

/**
 * What `runningNoticeFinding` judges: the counts of the lines read, the application's unit as
 * `countAccess` took it for them, and the finding of "Songhealth's access log" at the same check.
 */
export interface NoticesRead {
	counts: AccessCounts;
	appUnit: UnitFacts | undefined;
	log: Finding;
}

/**
 * The proxy's notice answered while the application ran (#631): `NOTICE_THRESHOLD` or more at one
 * check. A state, as "HTTP 5xx answers" is: "ok again" at the next check that finds none says the
 * count is back to 0, not that a fault is mended, and an alert the command refused is not sent
 * again once a check finds none, its count staying in the weekly report (Product Owner, #631
 * comment 7936470939, decision 3). It fails at the notices it counted, whatever else the watch
 * could not see (#631 comment 7938509183, decision 7). It is not judged in place of a pass that
 * would say "ok again" of what nobody saw: the access log was not read, systemd did not report the
 * application's unit, or "Songhealth's access log" fails at the same check, the line of the
 * watch's own request missing or without a time or duration the watch can read (#631 comment
 * 7937714525, decision 4, and 7938509183, decision 8).
 */
export function runningNoticeFinding(read: NoticesRead | undefined): Finding {
	const check = "notice-while-running";
	const skipped = (text: string): Finding => ({ check, state: "skipped", text });
	if (read === undefined) return skipped("the access log was not read");
	const { counts, appUnit, log } = read;
	const running = counts.noticesWhileRunning;
	const text = `${running} notice${running === 1 ? "" : "s"} answered while the application ran, in ${counts.requests} requests since the last check (other notices: ${counts.notices - running})`;
	if (running >= NOTICE_THRESHOLD) return { check, state: "failing", code: "answered", text };
	if (appUnit === undefined) return skipped("systemd does not report the application's unit");
	if (log.state === "failing") {
		return skipped(
			"Songhealth's access log fails: the watch cannot tell that no notice was answered while the application ran",
		);
	}
	return { check, state: "ok", text };
}

/**
 * Whether the application is down for the site check: the night's run has it stopped, it is not
 * running, or its container is not healthy, when the proxy's notice is the answer to expect.
 */
export function applicationDown(facts: {
	unit: UnitFacts | undefined;
	health: string | undefined;
	nightRunning: boolean;
}): boolean {
	return facts.nightRunning || facts.unit?.activeState !== "active" || facts.health !== "healthy";
}

/**
 * The site through the proxy, from the machine itself (Product Owner, #462 comment 7221708960,
 * item 4): a 200, or the proxy's 503 notice while the application is down (#460: a 503, not a
 * 502). The notice while the application reports ready means the proxy cannot reach it. An answer
 * is named by its status, or its error code, never by an address.
 */
export function siteFinding(facts: {
	answer: { status: number; notice: boolean } | { error: string };
	appDown: boolean;
}): Finding {
	const check = "site";
	const { answer } = facts;
	if ("error" in answer) {
		return {
			check,
			state: "failing",
			code: "no answer",
			text: `no answer through the proxy (${answer.error})`,
		};
	}
	if (answer.status === 200) return { check, state: "ok", text: "200 through the proxy" };
	if (answer.notice) {
		return facts.appDown
			? { check, state: "ok", text: "the proxy shows its 503 notice while the application is down" }
			: {
					check,
					state: "failing",
					code: "notice",
					text: "the proxy shows its 503 notice while the application reports ready",
				};
	}
	return {
		check,
		state: "failing",
		code: `status ${answer.status}`,
		text: `${answer.status} through the proxy`,
	};
}

/**
 * The fields the watch asks `journalctl -o json --output-fields=` for, which prints those alone
 * (and its own `__CURSOR` and the like): the user manager's lines about a unit, which `plannedStop`
 * reads, and the application's journal, which `countAppErrors` and `feedbackFinding` read. A
 * container's line names its invocation in `_SYSTEMD_INVOCATION_ID`, the manager's in
 * `USER_INVOCATION_ID`.
 */
export const MANAGER_FIELDS = ["JOB_TYPE", "JOB_RESULT", "UNIT_RESULT"] as const;
export const APP_JOURNAL_FIELDS = [
	"PRIORITY",
	"MESSAGE",
	"CONTAINER_NAME",
	"MESSAGE_ID",
	"USER_INVOCATION_ID",
	"_SYSTEMD_INVOCATION_ID",
] as const;

/**
 * The user manager's "Started" line, as systemd 259 printed it (#462 probe 4); systemd's catalog
 * names it "A start job for unit @UNIT@ has finished successfully" (`journalctl --list-catalog` on
 * systemd 259, #462 probe 10).
 */
const STARTED_ID = "39f53479d3a045ac8e11786248231fbf";

/**
 * The application's errors in its own journal (AC4): its container's lines of priority `err` or
 * worse (standard error, which Podman 5.7.0's journald driver writes at priority 3 and standard
 * output at 6, #462 probe 10), once its invocation's start has ended. The start's own lines (npm's
 * notices, the startup gate's verdicts) are not errors, and a start that fails is the service's and
 * the readiness checks' to report. `startedInvocation` carries the invocation an earlier check saw
 * start; `cursor` is where the next check reads from.
 */
export function countAppErrors(
	entries: readonly JournalEntry[],
	startedInvocation: string | undefined,
): { errors: number; startedInvocation?: string; cursor?: string } {
	let started = startedInvocation;
	let errors = 0;
	for (const entry of entries) {
		if (entry.MESSAGE_ID === STARTED_ID && typeof entry.USER_INVOCATION_ID === "string") {
			started = entry.USER_INVOCATION_ID;
		} else if (
			entry.CONTAINER_NAME !== undefined &&
			Number(entry.PRIORITY) <= 3 &&
			entry._SYSTEMD_INVOCATION_ID === started
		) {
			errors++;
		}
	}
	const cursor = entries.at(-1)?.__CURSOR;
	return {
		errors,
		...(started === undefined ? {} : { startedInvocation: started }),
		...(typeof cursor === "string" ? { cursor } : {}),
	};
}

/**
 * The invocation whose lines count, when no check has seen one start: at the watch's first check,
 * which reads only the last minutes of the journal, a running application's current one.
 */
export function knownStart(
	previous: string | undefined,
	app: UnitFacts | undefined,
): string | undefined {
	if (previous !== undefined) return previous;
	return app?.activeState === "active" ? app.invocationId : undefined;
}

/** Application errors (AC4): `COUNT_THRESHOLD` or more at one check; a journal it cannot read. */
export function appErrorsFinding(read: { errors: number } | { error: string }): Finding {
	const check = "app-errors";
	if ("error" in read) {
		return {
			check,
			state: "failing",
			code: "unreadable",
			text: `the application's journal cannot be read (${read.error})`,
		};
	}
	const text = `${read.errors} error lines from the running application since the last check`;
	return read.errors >= COUNT_THRESHOLD
		? { check, state: "failing", code: "above", text }
		: { check, state: "ok", text };
}

/**
 * A Feedback that did not reach the office (#516): the application logs each such case as one
 * `feedback: ` line, which holds a Reference number, an error's class or the hourly cap, never what
 * the sender typed (#513 and #514's notes on #516). One line fails the check; the message gives
 * their count and the first as logged (Product Owner, #516 comment 7584670357, item 3); the first
 * line goes in `detail`, so the weekly report keeps to counts. Read from `APP_JOURNAL_FIELDS`,
 * which carry `MESSAGE` for it alone. An event: each check with lines sends a message with its
 * own count and first line, and a quiet check sends nothing, since a quiet check does not show that
 * mail works again (Product Owner, #516 comment 7586818832).
 */
export function feedbackFinding(
	read: readonly JournalEntry[] | { error: string },
	pending?: FeedbackPending,
): Finding {
	const check = "feedback";
	// A journal it cannot read is the application's errors' to report (`appErrorsFinding`); what
	// is pending goes out at the next check that reads it.
	if ("error" in read) return { check, state: "skipped", text: "the journal cannot be read" };
	const lines = feedbackLines(read);
	const count = (pending?.lines ?? 0) + lines.length;
	const first = pending?.first ?? lines[0];
	if (first === undefined) return { check, state: "ok", text: "no line from the Feedback form" };
	return {
		check,
		state: "failing",
		event: true,
		code: "logged",
		text: `${count} line${count === 1 ? "" : "s"} from the Feedback form since ${pending?.since ?? "the last check"}`,
		detail: `the first: ${first}`,
	};
}

/** The `feedback: ` lines of the application's container, as logged. */
function feedbackLines(read: readonly JournalEntry[]): string[] {
	return read
		.filter((entry) => entry.CONTAINER_NAME !== undefined)
		.map((entry) => entry.MESSAGE)
		.filter((message): message is string => typeof message === "string")
		.filter((message) => message.startsWith("feedback: "));
}

/**
 * Feedback lines whose message the alert command refused, which no later line repeats: kept in
 * the watch's state, with the first as logged, until a message that carries them is accepted
 * (§7.11 "tried again at the next check", #516 comment 7586818832). Nothing else is kept: the
 * journal's cursor moves on, so the application's errors count each line once.
 */
export interface FeedbackPending {
	lines: number;
	first: string;
	since: string;
}

/**
 * What stays pending after a check whose message the command accepted, refused or never had.
 * `from` is when the check's lines began: the check before it. No message due (`accepted`
 * undefined) clears it too: whatever is pending, or any line, makes `feedbackFinding` fail, so a
 * message was due whenever there was something to keep.
 */
export function feedbackPendingAfter(
	read: readonly JournalEntry[] | { error: string },
	pending: FeedbackPending | undefined,
	from: Date,
	accepted: boolean | undefined,
): FeedbackPending | undefined {
	if ("error" in read) return pending;
	if (accepted !== false) return undefined;
	const lines = feedbackLines(read);
	const first = pending?.first ?? lines[0];
	if (first === undefined) return undefined;
	return {
		lines: (pending?.lines ?? 0) + lines.length,
		first,
		since: pending?.since ?? from.toISOString(),
	};
}

const EGP_ROW = `plugin:${EGP_IMPORTER_PLUGIN.id}:`;

/**
 * What the watch asks the database of the e-GP importer: whether its pause switch is off, null when
 * its form was never saved, and the two times its run holds, null when there is no run. They are
 * rows of `options`, their values JSON text, by the names EmDash gives a plugin's settings and
 * store (emdash 1.1.0 src/plugins/settings.ts createSettingsAccess, src/plugins/context.ts
 * createKVAccess, src/database/repositories/options.ts `set` and `compareAndSet`). The switch is
 * off only as `false`, as the importer reads it (src/lib/egp-run.ts isPausedBy). No other word of
 * the run leaves the database: PostgreSQL quotes a value it cannot read in its error, so a row that
 * is no JSON object is told as such, and each escape in the run's strings is taken out first, since
 * one that is no whole character, which a notice's title may hold, passes `IS JSON` and fails
 * after it (#686 comment 8083639000).
 */
export const EGP_QUERY = `SELECT json_build_object(
	'off', (SELECT value = 'false' FROM options WHERE name = '${EGP_ROW}settings:${PAUSE_SETTING}'),
	'run', (SELECT CASE WHEN run IS JSON OBJECT
		THEN json_build_object(
			'finishedAt', run::json -> 'finishedAt',
			'lastFinishedAt', run::json -> 'lastFinishedAt')
		ELSE to_json('not an object'::text) END
		FROM (SELECT regexp_replace(value, '\\\\(u[[:xdigit:]]{4}|.)', '?', 'g') AS run
			FROM options WHERE name = '${EGP_ROW}${RUN_KEY}') AS held))`;

/** The database's answer to `EGP_QUERY`. `run` is judged by `egpRunsFinding`. */
export interface EgpAnswer {
	off: boolean | null;
	run: unknown;
}

/** What psql printed for `EGP_QUERY`, or that it is not the whole answer. */
export function parseEgp(text: string): EgpAnswer | { error: string } {
	const error = "the database's answer is not whole";
	let answer: unknown;
	try {
		answer = JSON.parse(text);
	} catch {
		return { error };
	}
	const { off, run } = (answer ?? {}) as Record<string, unknown>;
	const whole = (off === null || typeof off === "boolean") && run !== undefined;
	return whole ? { off, run } : { error };
}

/**
 * The first check that read the importer switched on, or paused with a run of its own, which only
 * one that was switched on starts. The watch's state keeps it from then on: nothing in the
 * application records that day (#685's note on #686).
 */
export function egpSwitchedOnAt(
	read: EgpAnswer | { error: string } | undefined,
	kept: string | undefined,
	now: Date,
): string | undefined {
	if (kept !== undefined || read === undefined || "error" in read) return kept;
	return read.off === true || read.run !== null ? now.toISOString() : undefined;
}

/** When the last finished run ended: the run held, or the one it keeps from before it. */
function egpLastFinished(run: unknown): Date | undefined | "wrong content" {
	if (run === null) return undefined;
	if (typeof run !== "object") return "wrong content";
	const { finishedAt, lastFinishedAt } = run as Record<string, unknown>;
	const time = finishedAt ?? lastFinishedAt ?? undefined;
	if (time === undefined) return undefined;
	const at = new Date(typeof time === "string" ? time : Number.NaN);
	// `new Date` reads a day in many a text: only the form the importer writes is a time here.
	return !Number.isNaN(at.getTime()) && at.toISOString() === time ? at : "wrong content";
}

/**
 * The e-GP importer's runs (#686): failing once `EGP_SILENT_MS` have passed since the last finished
 * run, paused or not, or, when none ever finished, since `switchedOnAt`, also once the rows are
 * gone (Product Owner, #686 comment 8083787576). One never switched on fails nothing, and neither
 * does one whose rows are not there with no such time kept, which the watch cannot tell from it.
 * Not judged while the database's unit does not run or systemd does not report it; rows it cannot
 * read from one that runs, and a time that is not one, each fail by a code of their own (Product
 * Owner, #686 comment 8083243856). A state, as most checks are.
 */
export function egpRunsFinding(facts: {
	/** The database's answer; undefined when its unit is not active, and it was not asked. */
	read: EgpAnswer | { error: string } | undefined;
	/** As `egpSwitchedOnAt` gives it for this check. */
	switchedOnAt: string | undefined;
	now: Date;
}): Finding {
	const check = "egp-runs";
	const { read, switchedOnAt, now } = facts;
	if (read === undefined) return { check, state: "skipped", text: "the database is not running" };
	if ("error" in read) {
		return {
			check,
			state: "failing",
			code: "unreadable",
			text: "the importer's rows cannot be read from the database",
		};
	}
	const finished = egpLastFinished(read.run);
	if (finished === "wrong content") {
		return {
			check,
			state: "failing",
			code: finished,
			text: "the importer's record of its last run is not one the importer writes",
		};
	}
	const from = finished ?? (switchedOnAt === undefined ? undefined : new Date(switchedOnAt));
	if (from === undefined) {
		return { check, state: "ok", text: "the importer was never switched on" };
	}
	const at = from.toISOString();
	if (now.getTime() - from.getTime() >= EGP_SILENT_MS) {
		return {
			check,
			state: "failing",
			code: "none finished",
			text:
				finished === undefined
					? `no run has finished since the watch first knew the importer had been switched on, at ${at}`
					: `no run has finished in the last 14 days: the last one finished at ${at}`,
		};
	}
	return {
		check,
		state: "ok",
		text:
			finished === undefined
				? `no run has finished yet; the watch has known since ${at} that the importer was switched on`
				: `the last run finished at ${at}`,
	};
}

/** Each check's name in a message, in the order the messages list them. */
export const CHECK_LABELS: Record<CheckName, string> = {
	"app-service": "the application's service",
	"app-restarts": "the application's restarts",
	"app-ready": "the application's readiness",
	"app-errors": "the application's errors",
	feedback: "the Feedback form",
	"egp-runs": "the e-GP importer's runs",
	"db-service": "the database's service",
	"db-restarts": "the database's restarts",
	"db-health": "the database container's health",
	site: "the site through the proxy",
	"access-log": "Songhealth's access log",
	"http-5xx": "HTTP 5xx answers",
	"notice-while-running": "the proxy's notice while the application runs",
	night: "the night's Recovery Set",
	offsite: "the copy off the host",
};

/** The findings in the order the messages and the weekly report list the checks. */
export function inCheckOrder(findings: readonly Finding[]): Finding[] {
	const order = Object.keys(CHECK_LABELS);
	return [...findings].sort((a, b) => order.indexOf(a.check) - order.indexOf(b.check));
}

/** A failure a message announced: its kind, since when, and what it said. */
interface Announced {
	code: string;
	since: string;
	text: string;
}

export type AnnouncedMap = Record<string, Announced>;

/** What changed since the last message that went out. */
export interface Changes {
	/** Failures to announce: new, or of a new kind. */
	opened: Finding[];
	/** Announced failures that now pass: "ok again". */
	closed: { check: CheckName; since: string }[];
	/** Announced failures that stay as they were. */
	still: (Finding & { since: string })[];
	/** What stands announced once this check's message goes out. */
	next: AnnouncedMap;
	/** What stands announced if it does not: only what needed no message. */
	ifRefused: AnnouncedMap;
}

/**
 * One failure, one message, until its state changes (AC5): a check that starts failing, or fails
 * in a new way, is announced once; while it stays so nothing is sent; when it passes again one "ok
 * again" goes out (Product Owner, #462 comment 7221708960, item 4). A check not judged at this
 * check keeps what was said of it. A failure whose own message already went out, the night's
 * (`reported`), stands announced without one (item 2). An `event` is announced at each check that
 * finds it, and never stands announced.
 */
export function changes(announced: AnnouncedMap, findings: readonly Finding[], now: Date): Changes {
	const result: Changes = { opened: [], closed: [], still: [], next: {}, ifRefused: {} };
	for (const finding of findings) {
		if (finding.event === true) {
			if (finding.state === "failing") result.opened.push(finding);
			continue;
		}
		const before = announced[finding.check];
		if (finding.state === "skipped") {
			if (before !== undefined) {
				result.next[finding.check] = before;
				result.ifRefused[finding.check] = before;
			}
			continue;
		}
		if (finding.state === "ok") {
			if (before !== undefined) {
				result.closed.push({ check: finding.check, since: before.since });
				result.ifRefused[finding.check] = before;
			}
			continue;
		}
		const code = finding.code ?? "failing";
		if (before?.code === code) {
			result.still.push({ ...finding, since: before.since });
			result.next[finding.check] = before;
			result.ifRefused[finding.check] = before;
			continue;
		}
		const fresh = { code, since: before?.since ?? now.toISOString(), text: finding.text };
		result.next[finding.check] = fresh;
		if (finding.reported === true) result.ifRefused[finding.check] = fresh;
		else {
			result.opened.push(finding);
			if (before !== undefined) result.ifRefused[finding.check] = before;
		}
	}
	return result;
}

/**
 * What stands announced after a check: its changes, unless the alert command refused the message,
 * when only what needed no message is kept, so the next check finds the rest again and tries
 * again (contract §4). `accepted` is undefined when no message was due.
 */
export function announcedAfter(result: Changes, accepted: boolean | undefined): AnnouncedMap {
	return accepted === false ? result.ifRefused : result.next;
}

const READ_MORE =
	"Read more on the host, as the Deployment account: journalctl --user -u songhealth-watch.service (production-foundation.md §7.11).";

/** The message a check's changes send through the host's alert command, or nothing. */
export function alertMessage(
	result: Changes,
	now: Date,
): { subject: string; body: string } | undefined {
	if (result.opened.length === 0 && result.closed.length === 0) return undefined;
	const label = (check: CheckName) => CHECK_LABELS[check];
	const first = result.opened[0];
	const subject =
		first !== undefined
			? `Songhealth: ${label(first.check)} failing${result.opened.length > 1 ? ` (and ${result.opened.length - 1} more)` : ""}`
			: `Songhealth: ok again: ${result.closed.map(({ check }) => label(check)).join(", ")}`;
	const lines = [`Songhealth's watch, the check of ${now.toISOString()} (UTC).`, ""];
	if (result.opened.length > 0) {
		lines.push(
			"Failing now:",
			...result.opened.map(
				(f) => `- ${label(f.check)}: ${f.text}${f.detail === undefined ? "" : `; ${f.detail}`}`,
			),
			"",
		);
	}
	if (result.closed.length > 0) {
		lines.push(
			"OK again:",
			...result.closed.map((c) => `- ${label(c.check)} (failing since ${c.since})`),
			"",
		);
	}
	if (result.still.length > 0) {
		lines.push(
			"Still failing, reported before:",
			...result.still.map((f) => `- ${label(f.check)}: ${f.text} (since ${f.since})`),
			"",
		);
	}
	lines.push(READ_MORE, "");
	return { subject, body: lines.join("\n") };
}

/** What the weekly report counts, since the last report went out. */
export interface Week {
	since: string;
	checks: number;
	sent: number;
	refused: number;
	opened: { check: CheckName; at: string; text: string }[];
	closed: { check: CheckName; at: string }[];
	restarts: { app: number; db: number };
	appErrors: number;
	requests: number;
	watchRequests: number;
	/** Every notice of the proxy's, those answered while the application ran among them. */
	notices: number;
	noticesWhileRunning: number;
	server5xx: number;
}

/** What the watch keeps between checks, in ~/.local/state/songhealth/watch.json. */
export interface WatchState {
	since: string;
	lastReportAt: string;
	announced: AnnouncedMap;
	/** The last check's time: the restarts since it go into the week. */
	lastCheckAt?: string;
	journal: { cursor?: string; startedInvocation?: string };
	/** Feedback lines a refused message carried (#516). */
	feedback?: FeedbackPending;
	/** When a check first read the e-GP importer switched on (#686). */
	egpSwitchedOnAt?: string;
	accessLog?: { ino: number; offset: number };
	week: Week;
}

export function newWeek(now: Date): Week {
	return {
		since: now.toISOString(),
		checks: 0,
		sent: 0,
		refused: 0,
		opened: [],
		closed: [],
		restarts: { app: 0, db: 0 },
		appErrors: 0,
		requests: 0,
		watchRequests: 0,
		notices: 0,
		noticesWhileRunning: 0,
		server5xx: 0,
	};
}

/** The most of each list of failures the week keeps, the latest. */
const WEEK_EVENTS = 50;

/**
 * The week after a check: the check itself, the restarts, errors and requests it counted, and the
 * message: sent with the failures it announced and the checks ok again, or refused by the alert
 * command (`accepted` false), whose failures are announced only when a later check's message goes
 * out. `accepted` is undefined when no message was due.
 */
export function weekAfter(
	week: Week,
	facts: {
		result: Changes;
		accepted: boolean | undefined;
		restarts: { app: number; db: number };
		appErrors: number;
		access: AccessCounts | undefined;
		now: Date;
	},
): Week {
	const at = facts.now.toISOString();
	const next: Week = {
		...week,
		checks: week.checks + 1,
		restarts: {
			app: week.restarts.app + facts.restarts.app,
			db: week.restarts.db + facts.restarts.db,
		},
		appErrors: week.appErrors + facts.appErrors,
		requests: week.requests + (facts.access?.requests ?? 0),
		watchRequests: week.watchRequests + (facts.access?.watch ?? 0),
		notices: week.notices + (facts.access?.notices ?? 0),
		noticesWhileRunning: week.noticesWhileRunning + (facts.access?.noticesWhileRunning ?? 0),
		server5xx: week.server5xx + (facts.access?.server5xx ?? 0),
	};
	if (facts.accepted === false) next.refused = week.refused + 1;
	if (facts.accepted === true) {
		next.sent = week.sent + 1;
		next.opened = [
			...week.opened,
			...facts.result.opened.map(({ check, text }) => ({ check, at, text })),
		].slice(-WEEK_EVENTS);
		next.closed = [
			...week.closed,
			...facts.result.closed.map(({ check }) => ({ check, at })),
		].slice(-WEEK_EVENTS);
	}
	return next;
}

/** The state of a watch that has not checked before: its first report a week on. */
export function newState(now: Date): WatchState {
	return {
		since: now.toISOString(),
		lastReportAt: now.toISOString(),
		announced: {},
		journal: {},
		week: newWeek(now),
	};
}

/**
 * The state file as the watch wrote it, or why it is not. A week written before the watch told the
 * notices apart (#631) has no `noticesWhileRunning`: it loads as 0, so that week's notices all stay
 * in `notices` and the report gives them with those it could not place.
 */
export function parseState(text: string): WatchState | { error: string } {
	let state: Partial<WatchState>;
	try {
		state = JSON.parse(text) as Partial<WatchState>;
	} catch {
		return { error: "the watch's state is not JSON" };
	}
	const iso = (value: unknown) => typeof value === "string" && !Number.isNaN(Date.parse(value));
	const ok =
		typeof state === "object" &&
		state !== null &&
		!Array.isArray(state) &&
		iso(state.since) &&
		iso(state.lastReportAt) &&
		typeof state.announced === "object" &&
		state.announced !== null &&
		(state.lastCheckAt === undefined || iso(state.lastCheckAt)) &&
		typeof state.journal === "object" &&
		state.journal !== null &&
		(state.feedback === undefined ||
			(typeof state.feedback === "object" &&
				state.feedback !== null &&
				typeof state.feedback.lines === "number" &&
				typeof state.feedback.first === "string" &&
				iso(state.feedback.since))) &&
		(state.egpSwitchedOnAt === undefined || iso(state.egpSwitchedOnAt)) &&
		iso(state.week?.since) &&
		["number", "undefined"].includes(typeof state.week?.noticesWhileRunning);
	if (!ok) return { error: "the watch's state is not one it writes" };
	const read = state as WatchState;
	const { noticesWhileRunning = 0 }: Partial<Pick<Week, "noticesWhileRunning">> = read.week;
	return { ...read, week: { ...read.week, noticesWhileRunning } };
}

/**
 * Whether the weekly report is due: the latest Monday 08:00 Asia/Bangkok (Monday 01:00 UTC) has
 * passed since the last report went out. A check after a Monday the machine was off sends it then.
 */
export function reportDue(lastReportAt: Date, now: Date): boolean {
	const monday = new Date(now);
	monday.setUTCHours(1, 0, 0, 0);
	const back = (monday.getUTCDay() + 6) % 7; // days since Monday
	monday.setUTCDate(monday.getUTCDate() - back);
	if (monday > now) monday.setUTCDate(monday.getUTCDate() - 7);
	return lastReportAt < monday;
}

const STATE_WORDS = { ok: "OK", failing: "FAILING", skipped: "not judged" } as const;

/**
 * The weekly health report (AC6): what the watch checks and each check's state now, then the week's
 * counts, so that silence is not read as health (spec #450). Counts only: no line of a log, no
 * address.
 */
export function weeklyReport(facts: {
	week: Week;
	findings: readonly Finding[];
	sets: FinishedSets;
	now: Date;
}): { subject: string; body: string } {
	const { week, sets } = facts;
	const otherNotices = week.notices - week.noticesWhileRunning;
	let kept = "not known, the folder of finished sets cannot be read";
	if (!("error" in sets)) {
		const names = sets.filter((name) => setTime(name) >= Date.parse(week.since)).sort();
		kept = `${names.length === 0 ? "none" : names.join(", ")} (${sets.length} on the host in all)`;
	}
	const lines = [
		`Songhealth's weekly health report, ${facts.now.toISOString()} (UTC), for the week since ${week.since}.`,
		"No other message this week means no check failed; this one shows that the watch and the alert command still work.",
		"",
		"What the watch checks every 5 minutes, and its state at this check:",
		...facts.findings.map((f) => `- ${CHECK_LABELS[f.check]}: ${STATE_WORDS[f.state]}, ${f.text}`),
		"",
		"This week:",
		`- ${week.checks} checks`,
		`- ${week.sent} messages sent, ${week.refused} refused by the alert command`,
		`- ${week.opened.length} failures announced, ${week.closed.length} ok again`,
		...week.opened.map((o) => `  - ${o.at} ${CHECK_LABELS[o.check]}: ${o.text}`),
		...week.closed.map((c) => `  - ${c.at} ${CHECK_LABELS[c.check]}: ok again`),
		`- restarts by systemd: the application ${week.restarts.app}, the database ${week.restarts.db}`,
		`- ${week.appErrors} error lines from the running application`,
		`- ${week.requests} requests through the proxy (the watch's own ${week.watchRequests}): ${week.server5xx} answers 5xx`,
		`- the proxy's 503 notices (not counted as 5xx): ${week.noticesWhileRunning} answered while the application ran, and ${otherNotices} other${otherNotices === 1 ? "" : "s"}, answered while it was stopped or starting or that the watch could not place`,
		`- Recovery Sets kept this week: ${kept}`,
		"",
		"Not watched by Songhealth: CPU, memory, disk, the certificate's expiry, Caddy and the email itself. The host's own watch has them (production-host-contract.md §4).",
		READ_MORE,
		"",
	];
	return {
		subject: `Songhealth: weekly health report, ${facts.now.toISOString().slice(0, 10)}`,
		body: lines.join("\n"),
	};
}
