// The watch's planning module (#462): scripts/watch/plan.ts, which scripts/watch.ts follows at each
// check of the Deployment account's songhealth-watch.timer. It reads what counts as a failure, when
// an alert goes out and when it repeats, and what the weekly health report says.
//
// The forms the parsers read are copied from the rehearsal machine (Ubuntu 26.04, systemd 259.9,
// Podman 5.7.0, Caddy 2.11.9), as the account, on 2026-11-27: #462's probes 1, 2 and 4.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { parseHostConfig } from "../../scripts/nightly-recovery-set/plan.ts";
import {
	accessLogFinding,
	alertMessage,
	APP_JOURNAL_FIELDS,
	applicationDown,
	announcedAfter,
	CHECK_LABELS,
	changes,
	type FileRead,
	type Finding,
	newState,
	parseState,
	parseWatchArgs,
	reportDue,
	weekAfter,
	weeklyReport,
	appErrorsFinding,
	feedbackFinding,
	feedbackPendingAfter,
	appReadyFinding,
	countAccess,
	countAppErrors,
	dbHealthFinding,
	http5xxFinding,
	inCheckOrder,
	isNotice,
	knownStart,
	logReadFrom,
	MANAGER_FIELDS,
	type JournalEntry,
	nightDue,
	nightFinding,
	nightRunning,
	offsiteFinding,
	parseJournal,
	parseUnits,
	plannedStop,
	RESTART_FIELDS,
	restartFinding,
	restartsReadFrom,
	readLines,
	serviceFinding,
	siteFinding,
	type UnitFacts,
	WATCH_AGENT,
} from "../../scripts/watch/plan.ts";

const MINUTE = 60_000;
const NOW = new Date("2026-11-30T05:00:00Z");
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * MINUTE);
const unitIn = (activeState: string, subState: string, inactiveExitAt?: Date): UnitFacts => ({
	activeState,
	subState,
	result: "success",
	...(inactiveExitAt === undefined ? {} : { inactiveExitAt }),
});

/**
 * `systemctl --user show <units> --timestamp=unix -p
 * Id,ActiveState,SubState,Result,NRestarts,InactiveExitTimestamp,InvocationID`, as probe 6 printed
 * it; `parseUnits` leaves out the properties it does not read, `NRestarts` among them.
 */
const SHOW_RUNNING = `Id=songhealth-app.service
ActiveState=active
SubState=running
InactiveExitTimestamp=@1795792604
InvocationID=29064862ce344a74b4fe895c13aee4eb
Result=success
NRestarts=0

Id=songhealth-db.service
ActiveState=active
SubState=running
InactiveExitTimestamp=@1795789397
InvocationID=728f3b902dbb48fbab52fb937e30dfde
Result=success
NRestarts=0

Id=songhealth-recovery-set.service
ActiveState=inactive
SubState=dead
InactiveExitTimestamp=
InvocationID=
Result=success
NRestarts=0
`;

/**
 * The user manager's lines about the database, as `journalctl --user
 * USER_UNIT=songhealth-db.service -o json` gives them (probes 1 and 4), cut to the fields the watch
 * reads. A planned stop on Ubuntu (#459): Stopping, the control process's 125, Failed with result
 * 'exit-code', Stopped.
 */
const STARTING: JournalEntry = {
	MESSAGE_ID: "7d4958e842da4a758f6c1cdc7b36dcc5",
	JOB_TYPE: "start",
};
const STARTED: JournalEntry = {
	MESSAGE_ID: "39f53479d3a045ac8e11786248231fbf",
	JOB_TYPE: "start",
	JOB_RESULT: "done",
};
const STOPPING: JournalEntry = { MESSAGE_ID: "de5b426a63be47a7b6ac3eaac82e2f6f", JOB_TYPE: "stop" };
const CONTROL_125: JournalEntry = { MESSAGE_ID: "98e322203f7a4ed290d09fe03c09fe15" };
const FAILED: JournalEntry = {
	MESSAGE_ID: "d9b373ed55a64feb8242e02dbe79a49c",
	UNIT_RESULT: "exit-code",
};
const STOPPED: JournalEntry = {
	MESSAGE_ID: "9d1aaa27d60140bd96365438aad20286",
	JOB_TYPE: "stop",
	JOB_RESULT: "done",
};
const CONSUMED: JournalEntry = { MESSAGE_ID: "ae8f7b866b0347b9af31fe1c80b127c0" };
const PLANNED_STOP = [STARTING, STARTED, STOPPING, CONTROL_125, FAILED, STOPPED, CONSUMED];

/**
 * An entry as `journalctl -o json --output-fields=<fields>` prints it: those fields and
 * journalctl's own (`__CURSOR` and the like, always printed); the others are left out (probe 6,
 * #462).
 */
const asPrinted = (entries: readonly JournalEntry[], fields: readonly string[]): JournalEntry[] =>
	entries.map(
		(entry) =>
			Object.fromEntries(
				Object.entries(entry).filter(([key]) => fields.includes(key) || key.startsWith("__")),
			) as JournalEntry,
	);

const failedUnit = (result = "exit-code") => ({
	activeState: "failed",
	subState: "failed",
	result,
});

describe("the host's names in the account's configuration", () => {
	it("reads the access log's path beside the alert command and the backup's status (PO, #462 comment 7221708960, item 4)", () => {
		assert.deepEqual(
			parseHostConfig(
				"SONGHEALTH_ALERT_COMMAND=/usr/local/bin/songhealth-alert\nSONGHEALTH_ACCESS_LOG=/var/log/caddy/songhealth/access.log\n",
			),
			{
				alertCommand: "/usr/local/bin/songhealth-alert",
				accessLog: "/var/log/caddy/songhealth/access.log",
			},
		);
	});
});

describe("the units' state", () => {
	it("reads each unit's state, its restarts and when it last left inactive, from systemctl show", () => {
		assert.deepEqual(parseUnits(SHOW_RUNNING), {
			"songhealth-app.service": {
				activeState: "active",
				subState: "running",
				result: "success",
				inactiveExitAt: new Date(1795792604 * 1000),
				invocationId: "29064862ce344a74b4fe895c13aee4eb",
			},
			"songhealth-db.service": {
				activeState: "active",
				subState: "running",
				result: "success",
				inactiveExitAt: new Date(1795789397 * 1000),
				invocationId: "728f3b902dbb48fbab52fb937e30dfde",
			},
			"songhealth-recovery-set.service": {
				activeState: "inactive",
				subState: "dead",
				result: "success",
			},
		});
	});

	it("reads journalctl's JSON lines, and refuses a line that is not JSON", () => {
		const text = `${JSON.stringify(STOPPING)}\n${JSON.stringify(STOPPED)}\n`;
		assert.deepEqual(parseJournal(text), [STOPPING, STOPPED]);
		assert.deepEqual(parseJournal(""), []);
		assert.ok("error" in parseJournal(`${JSON.stringify(STOPPING)}\n-- No entries --\n`));
	});
});

describe("a failed service (AC1)", () => {
	it("passes a unit that runs, and one that is stopped", () => {
		for (const unit of [
			{ activeState: "active", subState: "running", result: "success" },
			{ activeState: "inactive", subState: "dead", result: "success" },
		]) {
			const finding = serviceFinding("app-service", unit, []);
			assert.equal(finding.state, "ok", unit.activeState);
		}
	});

	it("fails a failed unit that nothing stopped: its process ended on its own", () => {
		const finding = serviceFinding("app-service", failedUnit("signal"), [
			STARTING,
			STARTED,
			FAILED,
		]);
		assert.equal(finding.state, "failing");
		assert.equal(finding.code, "failed signal");
	});

	it("fails a unit that failed after a start (#459: a stop it did not see coming)", () => {
		const finding = serviceFinding("db-service", failedUnit(), [...PLANNED_STOP, STARTING, FAILED]);
		assert.equal(finding.state, "failing");
	});

	it("fails a failed unit whose lines the watch cannot see, since nothing shows a planned stop", () => {
		assert.equal(serviceFinding("db-service", failedUnit(), []).state, "failing");
	});

	it("fails a unit systemd does not report at all", () => {
		const finding = serviceFinding("db-service", undefined, []);
		assert.equal(finding.state, "failing");
		assert.equal(finding.code, "unknown");
	});

	it("passes the database's 'failed' after a planned stop: the known AppArmor result (#459 comment 7213181563)", () => {
		assert.equal(plannedStop(PLANNED_STOP), true);
		const finding = serviceFinding("db-service", failedUnit(), PLANNED_STOP);
		assert.equal(finding.state, "ok");
		assert.match(finding.text, /planned stop/);
	});

	it("reads a planned stop from the fields it asks journalctl for", () => {
		assert.equal(plannedStop(asPrinted(PLANNED_STOP, MANAGER_FIELDS)), true);
		assert.equal(
			plannedStop(asPrinted([...PLANNED_STOP, STARTING, FAILED], MANAGER_FIELDS)),
			false,
		);
	});
});

describe("a restart loop (AC1; PO, #462 comment 7221708960, item 3)", () => {
	/**
	 * The user manager's line for each restart systemd makes, as `journalctl --user USER_UNIT=… -o
	 * json` printed the three of drill D3 (probe 8, #462); `at` moves it in time.
	 */
	const scheduled = (n: number, at: Date): JournalEntry => ({
		MESSAGE_ID: "5eb03494b6584870a536b337290809b3",
		N_RESTARTS: String(n),
		MESSAGE: `songhealth-app.service: Scheduled restart job, restart counter is at ${n}.`,
		USER_UNIT: "songhealth-app.service",
		__REALTIME_TIMESTAMP: String(at.getTime() * 1000),
	});
	const PROBE_8 = [1795794672940807, 1795794703188573, 1795794733438591].map((us, i) =>
		scheduled(i + 1, new Date(us / 1000)),
	);
	const lines = (...minutesAgo: number[]) => minutesAgo.map((m, i) => scheduled(i + 1, ago(m)));
	const LAST_CHECK = ago(5);

	it("passes two restarts by systemd within 30 minutes, and counts those since the last check for the weekly report", () => {
		const { finding, counted } = restartFinding("app-restarts", lines(12, 2), LAST_CHECK, NOW);
		assert.equal(finding.state, "ok");
		assert.equal(counted, 1);
	});

	it("fails three restarts within 30 minutes, the oldest exactly 30 minutes ago", () => {
		const { finding } = restartFinding("app-restarts", lines(30, 10, 1), LAST_CHECK, NOW);
		assert.equal(finding.state, "failing");
		assert.equal(finding.code, "loop");
	});

	it("passes three restarts when the oldest is more than 30 minutes ago", () => {
		const older = scheduled(1, new Date(ago(30).getTime() - 1));
		const { finding } = restartFinding("db-restarts", [older, ...lines(10, 1)], LAST_CHECK, NOW);
		assert.equal(finding.state, "ok");
	});

	it("fails the drill's three restarts in one check, whatever systemd's own count was before", () => {
		const at = new Date(1795794733438591 / 1000 + 60_000);
		const { finding, counted } = restartFinding(
			"app-restarts",
			PROBE_8,
			new Date(at.getTime() - 5 * 60_000),
			at,
		);
		assert.equal(finding.state, "failing");
		assert.equal(counted, 3);
	});

	it("counts none for the week at its first check, and judges the last 30 minutes all the same", () => {
		const { finding, counted } = restartFinding("app-restarts", lines(20, 10, 1), undefined, NOW);
		assert.equal(finding.state, "failing");
		assert.equal(counted, 0);
	});

	it("fails a journal of restarts it cannot read", () => {
		const { finding } = restartFinding(
			"db-restarts",
			{ error: "journalctl exited 1" },
			LAST_CHECK,
			NOW,
		);
		assert.equal(finding.state, "failing");
		assert.equal(finding.code, "unreadable");
	});

	it("reads the restarts from the fields it asks journalctl for", () => {
		const { finding } = restartFinding(
			"app-restarts",
			asPrinted(lines(3, 2, 1), RESTART_FIELDS),
			LAST_CHECK,
			NOW,
		);
		assert.equal(finding.code, "loop");
	});

	it("leaves out a line after the check's own time, which journalctl can print as the check runs", () => {
		const at = (ms: number) => scheduled(3, new Date(ms));
		const atNow = restartFinding(
			"app-restarts",
			[...lines(10, 1), at(NOW.getTime())],
			LAST_CHECK,
			NOW,
		);
		assert.equal(atNow.finding.code, "loop");
		assert.equal(atNow.counted, 2);
		const after = restartFinding(
			"app-restarts",
			[...lines(10, 1), at(NOW.getTime() + 1)],
			LAST_CHECK,
			NOW,
		);
		assert.equal(after.finding.state, "ok");
		assert.equal(after.counted, 1);
	});

	it("counts for the week the restarts after the last check, not one at its very time", () => {
		const at = (ms: number) => [scheduled(1, new Date(ms))];
		assert.equal(
			restartFinding("db-restarts", at(LAST_CHECK.getTime()), LAST_CHECK, NOW).counted,
			0,
		);
		assert.equal(
			restartFinding("db-restarts", at(LAST_CHECK.getTime() + 1), LAST_CHECK, NOW).counted,
			1,
		);
	});

	it("reads the journal from 30 minutes ago, or from the last check when that is earlier", () => {
		assert.deepEqual(restartsReadFrom(LAST_CHECK, NOW), ago(30));
		assert.deepEqual(restartsReadFrom(ago(45), NOW), ago(45));
		assert.deepEqual(restartsReadFrom(undefined, NOW), ago(30));
	});
});

describe("the application's readiness (AC2)", () => {
	const night = (activeState: string) => ({
		[NIGHT_UNIT]: unitIn(activeState, activeState === "activating" ? "start" : "dead"),
	});
	const NIGHT_UNIT = "songhealth-recovery-set.service";

	it("passes an application that runs with its container healthy", () => {
		const finding = appReadyFinding({
			unit: unitIn("active", "running"),
			health: "healthy",
			nightRunning: false,
			now: NOW,
		});
		assert.equal(finding.state, "ok");
	});

	it("fails an application whose container is unhealthy, or whose health cannot be read", () => {
		for (const [health, code] of [
			["unhealthy", "unhealthy"],
			[undefined, "health unknown"],
		] as const) {
			const finding = appReadyFinding({
				unit: unitIn("active", "running"),
				health,
				nightRunning: false,
				now: NOW,
			});
			assert.equal(finding.state, "failing", String(health));
			assert.equal(finding.code, code, String(health));
		}
	});

	it("fails an application that is not running, stopped or failed, outside the night's run", () => {
		for (const unit of [unitIn("inactive", "dead"), unitIn("failed", "failed"), undefined]) {
			const finding = appReadyFinding({ unit, health: undefined, nightRunning: false, now: NOW });
			assert.equal(finding.state, "failing", String(unit?.activeState));
			assert.equal(finding.code, "not running", String(unit?.activeState));
		}
	});

	it("leaves the application unjudged while the night's run has it stopped (#460: only the application stops)", () => {
		assert.equal(nightRunning(night("activating")), true);
		assert.equal(nightRunning(night("inactive")), false);
		assert.equal(nightRunning({}), false);
		const finding = appReadyFinding({
			unit: unitIn("inactive", "dead"),
			health: undefined,
			nightRunning: true,
			now: NOW,
		});
		assert.equal(finding.state, "skipped");
	});

	it("passes a start until it has run 10 minutes, then fails it as not ready", () => {
		const starting = (minutes: number) =>
			appReadyFinding({
				unit: unitIn("activating", "start", new Date(NOW.getTime() - minutes * MINUTE + 1000)),
				health: "starting",
				nightRunning: false,
				now: NOW,
			});
		assert.equal(starting(10).state, "ok");
		const slow = appReadyFinding({
			unit: unitIn("activating", "start", ago(10)),
			health: "starting",
			nightRunning: false,
			now: NOW,
		});
		assert.equal(slow.state, "failing");
		assert.equal(slow.code, "not ready");
	});

	it("counts the wait between two restarts as part of the start, from when the unit left inactive", () => {
		const looping = (minutes: number) =>
			appReadyFinding({
				unit: unitIn("activating", "auto-restart", ago(minutes)),
				health: undefined,
				nightRunning: false,
				now: NOW,
			});
		assert.equal(looping(3).state, "ok");
		assert.equal(looping(25).state, "failing");
	});
});

describe("the database container's health (AC2)", () => {
	it("passes a running database whose container is healthy, and fails an unhealthy one", () => {
		assert.equal(
			dbHealthFinding({ unit: unitIn("active", "running"), health: "healthy" }).state,
			"ok",
		);
		const sick = dbHealthFinding({ unit: unitIn("active", "running"), health: "unhealthy" });
		assert.equal(sick.state, "failing");
		assert.equal(sick.code, "unhealthy");
	});

	it("leaves a database that is not running to its service's check and the application's readiness", () => {
		for (const unit of [unitIn("inactive", "dead"), unitIn("failed", "failed"), undefined]) {
			assert.equal(
				dbHealthFinding({ unit, health: undefined }).state,
				"skipped",
				String(unit?.activeState),
			);
		}
	});
});

describe("the night's Recovery Set (AC3; PO, #462 comment 7221708960, item 2)", () => {
	// 03:00 Asia/Bangkok is 20:00 UTC the day before; its result is due by 04:00, 21:00 UTC.
	const at = (iso: string) => new Date(iso);
	const SINCE = at("2026-11-20T00:00:00Z");
	const night = (result: string, extra: Record<string, unknown> = {}) => ({
		time: "2026-11-29T20:00:00.120Z",
		set: "2026-11-29T200000Z",
		result,
		complete: result === "ok",
		appRunning: true,
		...extra,
	});
	const judgeRead = (result: FileRead, now: Date, watchSince = SINCE) =>
		nightFinding({ result, running: false, now, watchSince });
	const judge = (value: unknown, now: Date, watchSince = SINCE) =>
		judgeRead({ value }, now, watchSince);

	it("expects the 03:00 run's result from 04:00 Asia/Bangkok, and the night before until then", () => {
		assert.deepEqual(nightDue(at("2026-11-29T20:59:59Z")), at("2026-11-28T20:00:00Z"));
		assert.deepEqual(nightDue(at("2026-11-29T21:00:00Z")), at("2026-11-29T20:00:00Z"));
		assert.deepEqual(nightDue(at("2026-11-30T05:00:00Z")), at("2026-11-29T20:00:00Z"));
	});

	it("passes a night that kept its set", () => {
		const finding = judge(night("ok"), at("2026-11-30T05:00:00Z"));
		assert.equal(finding.state, "ok");
		assert.match(finding.text, /2026-11-29T200000Z/);
	});

	it("sends nothing more for a failed or refused night whose own message the host accepted", () => {
		for (const result of ["failed", "refused"]) {
			const finding = judge(
				night(result, { failedStep: "take", alerted: true }),
				at("2026-11-30T05:00:00Z"),
			);
			assert.equal(finding.state, "failing", result);
			assert.equal(finding.reported, true, result);
			assert.equal(finding.code, `${result} 2026-11-29T200000Z`, result);
		}
	});

	it("alerts for a failed night whose own message was refused or never sent", () => {
		for (const extra of [{ alerted: false }, {}]) {
			const finding = judge(night("failed", extra), at("2026-11-30T05:00:00Z"));
			assert.equal(finding.state, "failing", JSON.stringify(extra));
			assert.equal(finding.reported, undefined, JSON.stringify(extra));
		}
	});

	it("fails a missing night from 04:00 Asia/Bangkok, and not a minute before", () => {
		const yesterday = night("ok", { time: "2026-11-28T20:00:00.100Z", set: "2026-11-28T200000Z" });
		assert.equal(judge(yesterday, at("2026-11-29T20:59:59Z")).state, "ok");
		const missing = judge(yesterday, at("2026-11-29T21:00:00Z"));
		assert.equal(missing.state, "failing");
		assert.equal(missing.code, "missing 2026-11-29T20:00:00.000Z");
	});

	it("tells a result file that is not there, one it cannot read and one with the wrong content apart (PO, #582 comment 7768893469, decision 1)", () => {
		const noon = at("2026-11-30T05:00:00Z");
		assert.equal(judgeRead({ error: "missing" }, noon).code, "missing 2026-11-29T20:00:00.000Z");
		const closed = judgeRead({ error: "unreadable" }, noon);
		assert.equal(closed.state, "failing");
		assert.equal(closed.code, "cannot be read");
		assert.equal(closed.text, "the night's result file cannot be read");
		const wrong: FileRead[] = [
			{ error: "not JSON" },
			...[
				{ time: "x" },
				night("done"),
				null,
				{ ...night("failed"), set: "the night's set" },
				{ ...night("failed"), failedStep: "a step that is not one" },
				{ error: "missing" },
			].map((value) => ({ value })),
		];
		for (const read of wrong) {
			const finding = judgeRead(read, noon);
			assert.equal(finding.state, "failing", JSON.stringify(read));
			assert.equal(finding.code, "wrong content", JSON.stringify(read));
			assert.equal(
				finding.text,
				"the night's result file is not one the night's run writes",
				JSON.stringify(read),
			);
		}
	});

	it("fails a result file it cannot read before the watch's first night is due too", () => {
		const finding = judgeRead({ error: "unreadable" }, at("2026-11-30T05:00:00Z"), NOW);
		assert.equal(finding.code, "cannot be read");
	});

	it("expects no night the watch was not running for", () => {
		const installed = at("2026-11-29T22:00:00Z");
		assert.equal(
			judgeRead({ error: "missing" }, at("2026-11-30T05:00:00Z"), installed).state,
			"skipped",
		);
		const older = night("ok", { time: "2026-11-27T20:00:00.100Z", set: "2026-11-27T200000Z" });
		assert.equal(judge(older, at("2026-11-30T05:00:00Z"), installed).state, "skipped");
		assert.equal(
			judge(older, at("2026-11-30T05:00:00Z"), at("2026-11-29T19:59:59Z")).state,
			"failing",
		);
	});

	it("leaves the night unjudged while its run is running", () => {
		const finding = nightFinding({
			result: { error: "missing" },
			running: true,
			now: at("2026-11-30T05:00:00Z"),
			watchSince: SINCE,
		});
		assert.equal(finding.state, "skipped");
	});
});

describe("the copy off the host (AC3; contract §3)", () => {
	const at = (iso: string) => new Date(iso);
	const STATUS_PATH = "/var/lib/songhealth-backup-stand-in/status.json";
	const status = (
		time: string,
		result = "ok",
		newestSet: string | null = "2026-11-29T200000Z",
	) => ({ time, result, newestSet });
	const SETS = ["2026-11-28T200000Z", "2026-11-29T200000Z"];
	const judgeRead = (read: FileRead, now: Date) =>
		offsiteFinding({ path: STATUS_PATH, status: read, sets: SETS, now });
	const judge = (value: unknown, now: Date) => judgeRead({ value }, now);

	it("passes a run that took the night's set", () => {
		const finding = judge(status("2026-11-29T21:00:05Z"), at("2026-11-30T05:00:00Z"));
		assert.equal(finding.state, "ok");
	});

	it("fails a run that failed, naming its time as the watch writes times", () => {
		const finding = judge(status("2026-11-29T21:00:05Z", "failed"), at("2026-11-30T05:00:00Z"));
		assert.equal(finding.code, "failed");
		assert.equal(finding.text, "the backup's run of 2026-11-29T21:00:05.000Z failed");
	});

	it("fails a status older than 26 hours, and passes one exactly 26 hours old", () => {
		assert.equal(judge(status("2026-11-29T03:00:00Z"), at("2026-11-30T05:00:00Z")).state, "ok");
		assert.equal(judge(status("2026-11-29T02:59:59Z"), at("2026-11-30T05:00:00Z")).code, "stale");
	});

	it("fails a newest set off the host older than a set published before the backup ran", () => {
		// A set is published within 30 minutes of its name's time (the night's 30-minute timeout).
		const behind = status("2026-11-29T20:30:00Z", "ok", "2026-11-28T200000Z");
		assert.equal(judge(behind, at("2026-11-30T05:00:00Z")).code, "behind");
		const early = status("2026-11-29T20:29:59Z", "ok", "2026-11-28T200000Z");
		assert.equal(judge(early, at("2026-11-30T05:00:00Z")).state, "ok");
		const empty = status("2026-11-29T21:00:05Z", "ok", null);
		assert.equal(judge(empty, at("2026-11-30T05:00:00Z")).code, "behind");
	});

	it("tells a status that is not there, one it cannot read and one with the wrong content apart (PO, #582 comment 7768893469, decision 1)", () => {
		const noon = at("2026-11-30T05:00:00Z");
		const contract = "the backup's status file cannot be read as the contract's three keys";
		const cases: [FileRead, string, string][] = [
			[{ error: "missing" }, "missing", "the backup's status file is missing"],
			[{ error: "unreadable" }, "cannot be read", "the backup's status file cannot be read"],
			[{ error: "not JSON" }, "wrong content", contract],
			...[
				{ time: "2026-11-29T21:00:05Z", result: "ok" },
				status("yesterday"),
				status("2026-11-29T21:00:05Z", "partial"),
				status("2026-11-29T21:00:05Z", "ok", "the newest set"),
				[],
				null,
				{ error: "missing" },
			].map((value): [FileRead, string, string] => [{ value }, "wrong content", contract]),
		];
		for (const [read, code, text] of cases) {
			const finding = judgeRead(read, noon);
			assert.equal(finding.state, "failing", JSON.stringify(read));
			assert.equal(finding.code, code, JSON.stringify(read));
			assert.equal(finding.text, text, JSON.stringify(read));
		}
	});

	it("does not watch the copy while the host names no status file (contract §3: not before the data-governance approval)", () => {
		const finding = offsiteFinding({
			path: undefined,
			status: { error: "missing" },
			sets: SETS,
			now: at("2026-11-30T05:00:00Z"),
		});
		assert.equal(finding.state, "skipped");
		assert.match(finding.text, /SONGHEALTH_BACKUP_STATUS/);
	});

	describe("when the folder of finished sets cannot be read (PO, #580 comment 7761686553, decision 3)", () => {
		const CLOSED = { error: "unreadable" } as const;
		const NOON = at("2026-11-30T05:00:00Z");
		const judgeClosedRead = (read: FileRead) =>
			offsiteFinding({ path: STATUS_PATH, status: read, sets: CLOSED, now: NOON });
		const judgeClosed = (value: unknown) => judgeClosedRead({ value });

		it("fails a fresh run that went well, by a code of its own, saying so without a path", () => {
			const finding = judgeClosed(status("2026-11-29T21:00:05Z"));
			assert.equal(finding.state, "failing");
			assert.equal(finding.code, "sets unreadable");
			assert.match(finding.text, /the folder of finished sets cannot be read/);
			assert.doesNotMatch(finding.text, /\/|~/);
		});

		it("keeps the status's own finding first: not there, unreadable, wrong, failed or stale", () => {
			assert.equal(judgeClosedRead({ error: "missing" }).code, "missing");
			assert.equal(judgeClosedRead({ error: "unreadable" }).code, "cannot be read");
			assert.equal(judgeClosed({}).code, "wrong content");
			assert.equal(judgeClosed(status("2026-11-29T21:00:05Z", "failed")).code, "failed");
			assert.equal(judgeClosed(status("2026-11-29T02:59:59Z")).code, "stale");
		});

		it("does not watch the copy while the host names no status file", () => {
			const finding = offsiteFinding({
				path: undefined,
				status: undefined,
				sets: CLOSED,
				now: NOON,
			});
			assert.equal(finding.state, "skipped");
		});

		it("passes a folder with no sets, which is not one it cannot read", () => {
			const finding = offsiteFinding({
				path: STATUS_PATH,
				status: { value: status("2026-11-29T21:00:05Z", "ok", null) },
				sets: [],
				now: NOON,
			});
			assert.equal(finding.state, "ok");
		});
	});
});

// Three lines of Songhealth's access log as Caddy 2.11.9 wrote them on the rehearsal machine
// (#462 probe 5, 2026-11-27): the Homepage through the proxy (200, with the application's `Via`),
// the proxy's own /_image refusal (403), and the night's notice while the application was stopped
// (503, the proxy's own, `Retry-After: 300`). The request's address is the machine's loopback.
const OK_200 =
	'{"level":"info","ts":1795792604.1348276,"logger":"http.log.access.log1","msg":"handled request","request":{"remote_ip":"127.0.0.1","remote_port":"44780","client_ip":"127.0.0.1","proto":"HTTP/1.1","method":"GET","host":"songhealth.moph.go.th","uri":"/","headers":{"User-Agent":["songhealth-watch/462-probe"],"Connection":["keep-alive"]},"tls":{"resumed":false,"version":772,"cipher_suite":4865,"proto":"","server_name":"songhealth.moph.go.th","ech":false}},"bytes_read":0,"user_id":"","duration":0.06083393,"size":117843,"status":200,"resp_headers":{"Via":["1.1 Caddy"],"Alt-Svc":["h3=\\":443\\"; ma=2592000"],"Content-Type":["text/html"],"Permissions-Policy":["camera=(), microphone=(), geolocation=(), payment=()"],"Referrer-Policy":["strict-origin-when-cross-origin"],"Server-Timing":["rt;dur=0;desc=\\"Runtime init\\", render;dur=38;desc=\\"Page render\\", mw;dur=38;desc=\\"Total middleware\\", db.total;dur=213;desc=\\"DB total\\", db.count;dur=34;desc=\\"Query count\\", db.first;dur=1;desc=\\"First query at\\", db.last;dur=37;desc=\\"Last query at\\", cache.hit;dur=3;desc=\\"Cache hits\\", cache.miss;dur=22;desc=\\"Cache misses\\""],"Date":["Fri, 27 Nov 2026 15:16:44 GMT"],"X-Content-Type-Options":["nosniff"],"X-Frame-Options":["SAMEORIGIN"]}}';
const PROXY_403 =
	'{"level":"info","ts":1795792604.1978827,"logger":"http.log.access.log1","msg":"handled request","request":{"remote_ip":"127.0.0.1","remote_port":"44788","client_ip":"127.0.0.1","proto":"HTTP/1.1","method":"GET","host":"songhealth.moph.go.th","uri":"/_image?href=https://example.invalid/x.png&w=10","headers":{"User-Agent":["songhealth-watch/462-probe"],"Connection":["keep-alive"]},"tls":{"resumed":false,"version":772,"cipher_suite":4865,"proto":"","server_name":"songhealth.moph.go.th","ech":false}},"bytes_read":0,"user_id":"","duration":0.000072475,"size":51,"status":403,"resp_headers":{"Server":["Caddy"],"Alt-Svc":["h3=\\":443\\"; ma=2592000"],"Content-Type":["text/plain; charset=utf-8"]}}';
const NOTICE_503 =
	'{"level":"error","ts":1795792604.716408,"logger":"http.log.access.log1","msg":"handled request","request":{"remote_ip":"127.0.0.1","remote_port":"44800","client_ip":"127.0.0.1","proto":"HTTP/1.1","method":"GET","host":"songhealth.moph.go.th","uri":"/","headers":{"User-Agent":["songhealth-watch/462-probe"],"Connection":["keep-alive"]},"tls":{"resumed":false,"version":772,"cipher_suite":4865,"proto":"","server_name":"songhealth.moph.go.th","ech":false}},"bytes_read":0,"user_id":"","duration":0.000529563,"size":1125,"status":503,"resp_headers":{"Server":["Caddy"],"Alt-Svc":["h3=\\":443\\"; ma=2592000"],"Content-Type":["text/html; charset=utf-8"],"Retry-After":["300"],"Cache-Control":["no-store"]}}';
/** An application's 5xx: the 200 line with its status changed; no run has shown one (untried). */
const WATCH_AGENT_IN_PROBE = "songhealth-watch/462-probe";
const APP_500 = OK_200.replace('"status":200', '"status":500').replace(
	'"level":"info"',
	'"level":"error"',
);
const APP_503 = OK_200.replace('"status":200', '"status":503').replace(
	'"level":"info"',
	'"level":"error"',
);
const VISITOR_200 = OK_200.replace(WATCH_AGENT_IN_PROBE, "Mozilla/5.0");

describe("Songhealth's access log (AC4; contract §5)", () => {
	it("starts at the log's end at its first check, then where the last check stopped", () => {
		assert.equal(logReadFrom(undefined, { ino: 7, size: 2634 }), 2634);
		assert.equal(logReadFrom({ ino: 7, offset: 1000 }, { ino: 7, size: 2634 }), 1000);
		assert.equal(logReadFrom({ ino: 7, offset: 2634 }, { ino: 7, size: 2634 }), 2634);
	});

	it("reads a new file from its start: the host rotated the log, or emptied it", () => {
		assert.equal(logReadFrom({ ino: 7, offset: 1000 }, { ino: 8, size: 300 }), 0);
		assert.equal(logReadFrom({ ino: 7, offset: 1000 }, { ino: 7, size: 999 }), 0);
	});

	it("takes whole lines only, and leaves a line Caddy is still writing for the next check", () => {
		const bytes = new TextEncoder().encode(`${OK_200}\n${PROXY_403}\n{"level":"inf`);
		const { lines, consumed } = readLines(bytes);
		assert.deepEqual(lines, [OK_200, PROXY_403]);
		assert.equal(consumed, new TextEncoder().encode(`${OK_200}\n${PROXY_403}\n`).length);
		assert.deepEqual(readLines(new TextEncoder().encode('{"level":"inf')), {
			lines: [],
			consumed: 0,
		});
	});

	it("counts requests, the watch's own, the proxy's notices and the 5xx answers, never keeping a line", () => {
		const counts = countAccess(
			[OK_200, PROXY_403, NOTICE_503, APP_500, APP_503, VISITOR_200],
			WATCH_AGENT_IN_PROBE,
		);
		assert.deepEqual(counts, { requests: 6, watch: 5, notices: 1, server5xx: 2, unreadable: 0 });
	});

	it("tells the proxy's notice from the application's own 503 (EmDash's pending migrations, Retry-After 60)", () => {
		assert.equal(isNotice({ status: 503, retryAfter: "300", via: undefined }), true);
		assert.equal(isNotice({ status: 503, retryAfter: "300", via: "1.1 Caddy" }), false);
		assert.equal(isNotice({ status: 503, retryAfter: "60", via: "1.1 Caddy" }), false);
		assert.equal(isNotice({ status: 502, retryAfter: "300", via: undefined }), false);
	});

	it("counts a line that is not one of Caddy's JSON lines as unreadable", () => {
		assert.equal(countAccess(["not json", "{}"], WATCH_AGENT).unreadable, 2);
	});

	it("passes a log that holds the watch's own request", () => {
		const finding = accessLogFinding({
			path: "/var/log/caddy/songhealth/access.log",
			read: { watch: 1 },
			siteAnswered: true,
		});
		assert.equal(finding.state, "ok");
	});

	it("fails a log that is not named, missing or unreadable, or no longer growing while the site answers: the watch's own failure", () => {
		const path = "/var/log/caddy/songhealth/access.log";
		for (const [facts, code] of [
			[{ path: undefined, read: { watch: 0 }, siteAnswered: true }, "not named"],
			[{ path, read: { error: "missing" }, siteAnswered: true }, "missing"],
			[{ path, read: { error: "unreadable" }, siteAnswered: true }, "unreadable"],
			[{ path, read: { watch: 0 }, siteAnswered: true }, "not growing"],
		] as const) {
			const finding = accessLogFinding(facts);
			assert.equal(finding.state, "failing", code);
			assert.equal(finding.code, code);
		}
		assert.equal(accessLogFinding({ path, read: { watch: 0 }, siteAnswered: false }).state, "ok");
	});

	it("fails 5 or more 5xx answers in one check, and passes 4 (PO, #462 comment 7221708960, item 3)", () => {
		const counts = (server5xx: number) => ({
			requests: 10,
			watch: 1,
			notices: 3,
			server5xx,
			unreadable: 0,
		});
		assert.equal(http5xxFinding(counts(4)).state, "ok");
		const many = http5xxFinding(counts(5));
		assert.equal(many.state, "failing");
		assert.equal(many.code, "above");
		assert.equal(http5xxFinding(undefined).state, "skipped");
	});
});

describe("the site through the proxy (PO, #462 comment 7221708960, item 4; the note from #460)", () => {
	const notice = { status: 503, notice: true };

	it("takes the application as down while the night runs, while it is not running, and while its container is not healthy", () => {
		const running = unitIn("active", "running");
		assert.equal(applicationDown({ unit: running, health: "healthy", nightRunning: false }), false);
		assert.equal(applicationDown({ unit: running, health: "healthy", nightRunning: true }), true);
		assert.equal(applicationDown({ unit: running, health: "starting", nightRunning: false }), true);
		assert.equal(applicationDown({ unit: running, health: undefined, nightRunning: false }), true);
		assert.equal(
			applicationDown({
				unit: unitIn("activating", "start"),
				health: undefined,
				nightRunning: false,
			}),
			true,
		);
		assert.equal(
			applicationDown({ unit: undefined, health: undefined, nightRunning: false }),
			true,
		);
	});

	it("passes a 200 from the application", () => {
		assert.equal(
			siteFinding({ answer: { status: 200, notice: false }, appDown: false }).state,
			"ok",
		);
	});

	it("passes the proxy's 503 notice while the application is down, not a 502", () => {
		assert.equal(siteFinding({ answer: notice, appDown: true }).state, "ok");
		const bad = siteFinding({ answer: { status: 502, notice: false }, appDown: true });
		assert.equal(bad.state, "failing");
		assert.equal(bad.code, "status 502");
	});

	it("fails the notice while the application reports ready: the proxy cannot reach it", () => {
		const finding = siteFinding({ answer: notice, appDown: false });
		assert.equal(finding.state, "failing");
		assert.equal(finding.code, "notice");
	});

	it("fails any other answer, and no answer, naming only its status or error code", () => {
		const failed = siteFinding({ answer: { status: 500, notice: false }, appDown: false });
		assert.equal(failed.code, "status 500");
		const none = siteFinding({ answer: { error: "ECONNREFUSED" }, appDown: false });
		assert.equal(none.code, "no answer");
		assert.match(none.text, /ECONNREFUSED/);
	});
});

describe("the application's errors in its own journal (AC4)", () => {
	const INV_OLD = "aa000000000000000000000000000001";
	const INV_NEW = "e0f996664d23453c9f0c6cf8befd8788";
	const started = (invocation: string): JournalEntry => ({
		...STARTED,
		USER_INVOCATION_ID: invocation,
		__CURSOR: `c-started-${invocation}`,
	});
	const line = (invocation: string, priority: string, cursor: string): JournalEntry => ({
		PRIORITY: priority,
		CONTAINER_NAME: "systemd-songhealth-app",
		_SYSTEMD_INVOCATION_ID: invocation,
		__CURSOR: cursor,
	});
	const podmanLine: JournalEntry = {
		PRIORITY: "3",
		SYSLOG_IDENTIFIER: "podman",
		_SYSTEMD_INVOCATION_ID: INV_NEW,
		__CURSOR: "c-podman",
	};

	it("counts the container's error lines once its start has ended, not the start's own lines", () => {
		const entries = [
			line(INV_NEW, "3", "c1"),
			line(INV_NEW, "3", "c2"),
			started(INV_NEW),
			line(INV_NEW, "3", "c3"),
			line(INV_NEW, "6", "c4"),
			podmanLine,
		];
		assert.deepEqual(countAppErrors(entries, INV_OLD), {
			errors: 1,
			startedInvocation: INV_NEW,
			cursor: "c-podman",
		});
	});

	it("keeps counting an invocation whose start an earlier check saw", () => {
		const entries = [line(INV_NEW, "3", "c5"), line(INV_NEW, "2", "c6"), line(INV_OLD, "3", "c7")];
		assert.deepEqual(countAppErrors(entries, INV_NEW), {
			errors: 2,
			startedInvocation: INV_NEW,
			cursor: "c7",
		});
	});

	it("takes a running application's invocation as started at the watch's first check, which reads only the last minutes", () => {
		const running = { ...unitIn("active", "running"), invocationId: INV_NEW };
		assert.equal(knownStart(undefined, running), INV_NEW);
		assert.equal(knownStart(INV_OLD, running), INV_OLD);
		assert.equal(
			knownStart(undefined, { ...unitIn("activating", "start"), invocationId: INV_NEW }),
			undefined,
		);
		assert.equal(knownStart(undefined, undefined), undefined);
	});

	it("counts the lines from the fields it asks journalctl for", () => {
		const entries = asPrinted([started(INV_NEW), line(INV_NEW, "3", "c1")], APP_JOURNAL_FIELDS);
		assert.deepEqual(countAppErrors(entries, INV_OLD), {
			errors: 1,
			startedInvocation: INV_NEW,
			cursor: "c1",
		});
	});

	it("keeps the cursor and the invocation when the journal has nothing new", () => {
		assert.deepEqual(countAppErrors([], INV_NEW), { errors: 0, startedInvocation: INV_NEW });
	});

	it("fails 5 or more errors in one check, passes 4, and fails a journal it cannot read", () => {
		assert.equal(appErrorsFinding({ errors: 4 }).state, "ok");
		assert.equal(appErrorsFinding({ errors: 5 }).code, "above");
		assert.equal(appErrorsFinding({ error: "journalctl exited 1" }).code, "unreadable");
	});
});

describe("a Feedback that did not reach the office (#516)", () => {
	const appLine = (message: string, cursor: string): JournalEntry => ({
		PRIORITY: "3",
		CONTAINER_NAME: "systemd-songhealth-app",
		MESSAGE: message,
		_SYSTEMD_INVOCATION_ID: "e0f996664d23453c9f0c6cf8befd8788",
		__CURSOR: cursor,
	});

	it("fails one failed send at once, with the count and the first line as logged, from the fields it asks journalctl for", () => {
		const entries = asPrinted(
			[
				appLine("feedback: sending failed for SH-ABCD-EFGH (ETIMEDOUT)", "c1"),
				appLine("some other error", "c2"),
			],
			APP_JOURNAL_FIELDS,
		);
		assert.deepEqual(feedbackFinding(entries), {
			check: "feedback",
			state: "failing",
			event: true,
			code: "logged",
			text: "1 line from the Feedback form since the last check",
			detail: "the first: feedback: sending failed for SH-ABCD-EFGH (ETIMEDOUT)",
		});
	});

	it("fails each of the four lines the form logs, and counts them all", () => {
		const logged = [
			"feedback: sending failed for SH-ABCD-EFGH (ETIMEDOUT)",
			"feedback: no mail transport is set",
			"feedback: the Action answered INTERNAL_SERVER_ERROR",
			"feedback: the hourly cap of 20 is reached",
		];
		for (const message of logged) {
			assert.equal(feedbackFinding([appLine(message, "c1")]).code, "logged", message);
		}
		const all = feedbackFinding(logged.map((message, i) => appLine(message, `c${i}`)));
		assert.equal(all.text, "4 lines from the Feedback form since the last check");
		assert.equal(all.detail, "the first: feedback: sending failed for SH-ABCD-EFGH (ETIMEDOUT)");
	});

	it("passes a check whose lines are not the form's: another error, the prefix later in a line, a line outside the container", () => {
		const { CONTAINER_NAME: _, ...outside } = appLine("feedback: no mail transport is set", "c3");
		const finding = feedbackFinding([
			appLine("some other error", "c1"),
			appLine("an error that quotes feedback: in the middle", "c2"),
			outside,
		]);
		assert.equal(finding.state, "ok");
		assert.equal(feedbackFinding([]).state, "ok");
	});

	it("leaves the check unjudged when the journal cannot be read, which the application's errors already report", () => {
		assert.equal(feedbackFinding({ error: "journalctl exited 1" }).state, "skipped");
	});

	it("raises the Operator's alert with the first line, while the watch's state and the weekly report keep to the count", () => {
		const finding = feedbackFinding([
			appLine("feedback: sending failed for SH-ABCD-EFGH (ETIMEDOUT)", "c1"),
		]);
		const result = changes({}, [finding], NOW);
		const message = alertMessage(result, NOW);
		assert.ok(message !== undefined);
		assert.equal(message.subject, "Songhealth: the Feedback form failing");
		assert.ok(
			message.body.includes(
				"- the Feedback form: 1 line from the Feedback form since the last check; the first: feedback: sending failed for SH-ABCD-EFGH (ETIMEDOUT)",
			),
			message.body,
		);
		assert.doesNotMatch(JSON.stringify(result.next), /SH-ABCD-EFGH/);
		const week = weekAfter(newState(NOW).week, {
			result,
			accepted: true,
			restarts: { app: 0, db: 0 },
			appErrors: 1,
			access: undefined,
			now: NOW,
		});
		assert.equal(week.opened.length, 1);
		const { body } = weeklyReport({ week, findings: [finding], sets: [], now: NOW });
		assert.doesNotMatch(body, /SH-ABCD-EFGH|feedback: /);
		assert.ok(body.includes("1 line from the Feedback form since the last check"), body);
	});

	it("sends a message at each check that finds lines, and nothing, not even ok again, at a quiet check (Product Owner, #516)", () => {
		const first = changes(
			{},
			[feedbackFinding([appLine("feedback: sending failed for SH-ABCD-EFGH (ETIMEDOUT)", "c1")])],
			NOW,
		);
		assert.equal(first.opened.length, 1);
		const next = changes(
			announcedAfter(first, true),
			[feedbackFinding([appLine("feedback: sending failed for SH-JKLM-NPQR (ETIMEDOUT)", "c2")])],
			NOW,
		);
		assert.match(alertMessage(next, NOW)?.body ?? "", /SH-JKLM-NPQR/);
		const quiet = changes(announcedAfter(next, true), [feedbackFinding([])], NOW);
		assert.deepEqual(quiet.closed, []);
		assert.equal(alertMessage(quiet, NOW), undefined);
	});

	it("keeps a refused Feedback message's lines until a message carrying them is accepted, and counts them since then", () => {
		const SINCE = "2026-11-30T05:00:00.000Z";
		const failed = [appLine("feedback: sending failed for SH-ABCD-EFGH (ETIMEDOUT)", "c1")];
		const kept = feedbackPendingAfter(failed, undefined, new Date(SINCE), false);
		assert.deepEqual(kept, {
			lines: 1,
			first: "feedback: sending failed for SH-ABCD-EFGH (ETIMEDOUT)",
			since: SINCE,
		});
		const later = [appLine("feedback: no mail transport is set", "c2")];
		assert.deepEqual(feedbackFinding(later, kept), {
			check: "feedback",
			state: "failing",
			event: true,
			code: "logged",
			text: `2 lines from the Feedback form since ${SINCE}`,
			detail: "the first: feedback: sending failed for SH-ABCD-EFGH (ETIMEDOUT)",
		});
		assert.equal(feedbackFinding([], kept).state, "failing", "a quiet check sends it again");
		assert.deepEqual(feedbackPendingAfter(later, kept, NOW, false), {
			lines: 2,
			first: "feedback: sending failed for SH-ABCD-EFGH (ETIMEDOUT)",
			since: SINCE,
		});
		assert.equal(feedbackPendingAfter(later, kept, NOW, true), undefined, "accepted");
		assert.equal(
			feedbackPendingAfter([], undefined, NOW, false),
			undefined,
			"another check's message",
		);
		assert.deepEqual(
			feedbackPendingAfter({ error: "journalctl exited 1" }, kept, NOW, false),
			kept,
			"a journal it cannot read keeps what is pending",
		);
	});
});

describe("when it runs", () => {
	const keys = (file: string) =>
		readFileSync(file, "utf8")
			.split("\n")
			.filter((line) => /^[A-Za-z]+=/.test(line));
	const timer = keys("deploy/systemd/songhealth-watch.timer");

	it("checks every 5 minutes, at minute 3, 8 and so on, never at the nightly Recovery Set's 03:00", () => {
		assert.ok(timer.includes("OnCalendar=*-*-* *:03/5:00"), timer.join("\n"));
		assert.ok(timer.includes("AccuracySec=1s"), timer.join("\n"));
		assert.ok(timer.includes("Persistent=false"), timer.join("\n"));
	});

	it("is a timer of the account's user manager that starts the watch's oneshot service, with no argument", () => {
		assert.ok(timer.includes("WantedBy=timers.target"), timer.join("\n"));
		assert.ok(timer.includes("Unit=songhealth-watch.service"), timer.join("\n"));
		const service = keys("deploy/systemd/songhealth-watch.service");
		assert.ok(service.includes("Type=oneshot"), service.join("\n"));
		assert.deepEqual(
			service.filter((line) => line.startsWith("ExecStart=")),
			["ExecStart=%h/.local/bin/node scripts/watch.ts"],
		);
	});
});

describe("the command line", () => {
	it("takes nothing from the timer, and --report to send the weekly report now", () => {
		assert.deepEqual(parseWatchArgs([]), {});
		assert.deepEqual(parseWatchArgs(["--report"]), { report: true });
		for (const argv of [["--report", "now"], ["report"], ["--pause", "10"]]) {
			assert.ok("error" in parseWatchArgs(argv), argv.join(" "));
		}
	});
});

describe("when a message goes out (AC5; PO, #462 comment 7221708960, items 2 and 4)", () => {
	const ok = (check: Finding["check"]): Finding => ({ check, state: "ok", text: "fine" });
	const failing = (check: Finding["check"], code: string): Finding => ({
		check,
		state: "failing",
		code,
		text: `${check} ${code}`,
	});
	const EARLIER = "2026-11-30T04:55:00.000Z";

	it("sends one message when a check starts failing", () => {
		const result = changes({}, [failing("app-ready", "unhealthy"), ok("db-service")], NOW);
		assert.deepEqual(
			result.opened.map(({ check }) => check),
			["app-ready"],
		);
		assert.deepEqual(result.next, {
			"app-ready": { code: "unhealthy", since: NOW.toISOString(), text: "app-ready unhealthy" },
		});
		const message = alertMessage(result, NOW);
		assert.ok(message !== undefined);
		assert.match(message.subject, /^Songhealth: /);
		assert.match(message.body, new RegExp(CHECK_LABELS["app-ready"]));
	});

	it("sends nothing while the failure stays as it was announced", () => {
		const announced = {
			"app-ready": { code: "unhealthy", since: EARLIER, text: "app-ready unhealthy" },
		};
		const result = changes(announced, [failing("app-ready", "unhealthy")], NOW);
		assert.deepEqual(result.opened, []);
		assert.deepEqual(result.closed, []);
		assert.equal(alertMessage(result, NOW), undefined);
		assert.deepEqual(result.next, announced);
	});

	it("sends a message when the failure changes its kind", () => {
		const announced = { "app-ready": { code: "unhealthy", since: EARLIER, text: "x" } };
		const result = changes(announced, [failing("app-ready", "not running")], NOW);
		assert.deepEqual(
			result.opened.map(({ code }) => code),
			["not running"],
		);
		// "Failing since" stays the time the check first failed.
		assert.equal(result.next["app-ready"]?.since, EARLIER);
	});

	it("sends one 'ok again' when an announced failure passes, and nothing for a check that never failed", () => {
		const announced = {
			night: { code: "missing 2026-11-29T20:00:00.000Z", since: EARLIER, text: "x" },
		};
		const result = changes(announced, [ok("night"), ok("site")], NOW);
		assert.deepEqual(result.closed, [{ check: "night", since: EARLIER }]);
		assert.deepEqual(result.next, {});
		const message = alertMessage(result, NOW);
		assert.ok(message !== undefined);
		assert.match(message.subject, /ok again/);
	});

	it("keeps what was announced of a check not judged at this check", () => {
		const announced = { "app-ready": { code: "unhealthy", since: EARLIER, text: "x" } };
		const result = changes(
			announced,
			[{ check: "app-ready", state: "skipped", text: "the night" }],
			NOW,
		);
		assert.deepEqual(result.next, announced);
		assert.equal(alertMessage(result, NOW), undefined);
	});

	it("sends nothing for a failed night its own message reported, and counts it as announced", () => {
		const night: Finding = { ...failing("night", "failed 2026-11-29T200000Z"), reported: true };
		const result = changes({}, [night], NOW);
		assert.deepEqual(result.opened, []);
		assert.equal(alertMessage(result, NOW), undefined);
		assert.equal(result.next.night?.code, "failed 2026-11-29T200000Z");
		assert.equal(result.ifRefused.night?.code, "failed 2026-11-29T200000Z");
	});

	it("tries again at the next check when the alert command refused the message (contract §4)", () => {
		const announced = { night: { code: "missing x", since: EARLIER, text: "x" } };
		const result = changes(announced, [failing("app-ready", "unhealthy"), ok("night")], NOW);
		const sent = {
			"app-ready": { code: "unhealthy", since: NOW.toISOString(), text: "app-ready unhealthy" },
		};
		assert.deepEqual(announcedAfter(result, false), announced);
		assert.deepEqual(announcedAfter(result, true), sent);
		assert.deepEqual(announcedAfter(result, undefined), sent);
		const again = changes(
			announcedAfter(result, false),
			[failing("app-ready", "unhealthy"), ok("night")],
			NOW,
		);
		assert.deepEqual(
			again.opened.map(({ check }) => check),
			["app-ready"],
		);
		assert.deepEqual(
			again.closed.map(({ check }) => check),
			["night"],
		);
	});
});

describe("the weekly health report (AC6; PO, #462 comment 7221708960, item 3)", () => {
	// Monday 08:00 Asia/Bangkok is Monday 01:00 UTC; 2026-11-30 is a Monday.
	const at = (iso: string) => new Date(iso);

	it("is due from Monday 08:00 Asia/Bangkok when the last went out before it, and not a minute before", () => {
		const last = at("2026-11-23T01:00:10Z");
		assert.equal(reportDue(last, at("2026-11-30T00:59:59Z")), false);
		assert.equal(reportDue(last, at("2026-11-30T01:00:00Z")), true);
		assert.equal(reportDue(at("2026-11-30T01:05:00Z"), at("2026-11-30T01:10:00Z")), false);
		assert.equal(reportDue(last, at("2026-12-02T09:00:00Z")), true);
	});

	it("says what it checked, each check's state now, and the week's counts", () => {
		const state = newState(at("2026-11-23T01:00:00Z"));
		Object.assign(state.week, {
			checks: 2016,
			sent: 2,
			refused: 1,
			opened: [
				{
					check: "app-ready",
					at: "2026-11-25T10:00:00.000Z",
					text: "running, but its container is unhealthy",
				},
			],
			closed: [{ check: "app-ready", at: "2026-11-25T10:05:00.000Z" }],
			restarts: { app: 2, db: 0 },
			appErrors: 3,
			requests: 4100,
			watchRequests: 2016,
			notices: 6,
			server5xx: 4,
		});
		const findings: Finding[] = (Object.keys(CHECK_LABELS) as Finding["check"][]).map((check) => ({
			check,
			state: "ok",
			text: `${check} is fine`,
		}));
		findings[findings.length - 1] = {
			check: "offsite",
			state: "skipped",
			text: "not watched: the host names no SONGHEALTH_BACKUP_STATUS (contract §3)",
		};
		const { subject, body } = weeklyReport({
			week: state.week,
			findings,
			sets: ["2026-11-22T200000Z", "2026-11-23T200000Z", "2026-11-24T200000Z"],
			now: at("2026-11-30T01:00:00Z"),
		});
		assert.match(subject, /^Songhealth: weekly health report/);
		for (const label of Object.values(CHECK_LABELS)) assert.ok(body.includes(label), label);
		for (const words of [
			"2016 checks",
			"2 messages sent",
			"1 refused",
			"the application 2, the database 0",
			"3 error lines",
			"4100 requests",
			"the watch's own 2016",
			"4 answers 5xx",
			"6 notices",
			"2026-11-23T200000Z, 2026-11-24T200000Z",
			"not judged",
			"CPU, memory, disk",
		]) {
			assert.ok(body.includes(words), words);
		}
		assert.ok(!body.includes("2026-11-22T200000Z"), "a set from before the week");
	});

	it("says that the folder of finished sets cannot be read, in place of a count (PO, #580 comment 7761686553, decision 3)", () => {
		const setsLine = (sets: Parameters<typeof weeklyReport>[0]["sets"]) =>
			weeklyReport({
				week: newState(at("2026-11-23T01:00:00Z")).week,
				findings: [],
				sets,
				now: at("2026-11-30T01:00:00Z"),
			})
				.body.split("\n")
				.filter((line) => line.includes("Recovery Sets"));
		assert.deepEqual(setsLine({ error: "unreadable" }), [
			"- Recovery Sets kept this week: not known, the folder of finished sets cannot be read",
		]);
		assert.deepEqual(setsLine([]), ["- Recovery Sets kept this week: none (0 on the host in all)"]);
	});

	it("carries counts, never an address or a line of the access log", () => {
		const counts = countAccess([OK_200, PROXY_403, NOTICE_503], WATCH_AGENT_IN_PROBE);
		const state = newState(at("2026-11-23T01:00:00Z"));
		Object.assign(state.week, { requests: counts.requests, notices: counts.notices });
		const { body } = weeklyReport({
			week: state.week,
			findings: [http5xxFinding(counts)],
			sets: [],
			now: at("2026-11-30T01:00:00Z"),
		});
		assert.doesNotMatch(body, /\b\d{1,3}(\.\d{1,3}){3}\b|remote_|User-Agent|handled request/);
	});
});

describe("the order of the checks", () => {
	it("lists the findings in the order the messages name the checks, whatever order they came in", () => {
		const checks = Object.keys(CHECK_LABELS) as Finding["check"][];
		const shuffled = [...checks]
			.reverse()
			.map((check): Finding => ({ check, state: "ok", text: "x" }));
		assert.deepEqual(
			inCheckOrder(shuffled).map(({ check }) => check),
			[
				"app-service",
				"app-restarts",
				"app-ready",
				"app-errors",
				"feedback",
				"db-service",
				"db-restarts",
				"db-health",
				"site",
				"access-log",
				"http-5xx",
				"night",
				"offsite",
			],
		);
	});
});

describe("the week's counts", () => {
	const failing: Finding = {
		check: "app-ready",
		state: "failing",
		code: "unhealthy",
		text: "running, but its container is unhealthy",
	};
	const counts = { requests: 7, watch: 1, notices: 2, server5xx: 1, unreadable: 0 };
	const after = (accepted: boolean | undefined) =>
		weekAfter(newState(NOW).week, {
			result: changes(
				{ night: { code: "x", since: NOW.toISOString(), text: "x" } },
				[failing, { check: "night", state: "ok", text: "kept" }],
				NOW,
			),
			accepted,
			restarts: { app: 2, db: 1 },
			appErrors: 3,
			access: counts,
			now: NOW,
		});

	it("adds the check, its restarts, errors and requests, and the failures a message announced", () => {
		const week = after(true);
		assert.equal(week.checks, 1);
		assert.equal(week.sent, 1);
		assert.equal(week.refused, 0);
		assert.deepEqual(week.opened, [
			{ check: "app-ready", at: NOW.toISOString(), text: failing.text },
		]);
		assert.deepEqual(week.closed, [{ check: "night", at: NOW.toISOString() }]);
		assert.deepEqual(week.restarts, { app: 2, db: 1 });
		assert.equal(week.appErrors, 3);
		assert.deepEqual(
			[week.requests, week.watchRequests, week.notices, week.server5xx],
			[7, 1, 2, 1],
		);
	});

	it("keeps the latest 50 failures and the latest 50 'ok again' of a week", () => {
		// One check that announces a failure and an "ok again", after `opened` and `closed` ones.
		const oneMore = (opened: number, closed: number) => {
			const week = newState(NOW).week;
			week.opened = Array.from({ length: opened }, (_, i) => ({
				check: "site" as const,
				at: `o${i}`,
				text: "x",
			}));
			week.closed = Array.from({ length: closed }, (_, i) => ({
				check: "site" as const,
				at: `c${i}`,
			}));
			return weekAfter(week, {
				result: changes(
					{ night: { code: "x", since: NOW.toISOString(), text: "x" } },
					[failing, { check: "night", state: "ok", text: "kept" }],
					NOW,
				),
				accepted: true,
				restarts: { app: 0, db: 0 },
				appErrors: 0,
				access: undefined,
				now: NOW,
			});
		};
		const fiftyFirstFailure = oneMore(50, 49);
		assert.equal(fiftyFirstFailure.opened.length, 50);
		assert.equal(fiftyFirstFailure.opened[0]?.at, "o1");
		assert.equal(fiftyFirstFailure.opened.at(-1)?.check, "app-ready");
		assert.equal(fiftyFirstFailure.closed.length, 50);
		assert.equal(fiftyFirstFailure.closed[0]?.at, "c0");
		const fiftyFirstPass = oneMore(49, 50);
		assert.equal(fiftyFirstPass.opened.length, 50);
		assert.equal(fiftyFirstPass.opened[0]?.at, "o0");
		assert.equal(fiftyFirstPass.closed.length, 50);
		assert.equal(fiftyFirstPass.closed[0]?.at, "c1");
		assert.equal(fiftyFirstPass.closed.at(-1)?.check, "night");
	});

	it("counts a refused message as refused, and its failures as not yet announced", () => {
		const week = after(false);
		assert.equal(week.sent, 0);
		assert.equal(week.refused, 1);
		assert.deepEqual(week.opened, []);
		assert.deepEqual(week.closed, []);
		assert.equal(after(undefined).sent + after(undefined).refused, 0);
	});
});

describe("the watch's own state", () => {
	it("starts with nothing announced, the week and the report counted from its first check", () => {
		const state = newState(NOW);
		assert.equal(state.since, NOW.toISOString());
		assert.equal(state.lastReportAt, NOW.toISOString());
		assert.deepEqual(state.announced, {});
		assert.equal(state.week.since, NOW.toISOString());
	});

	it("reads back what it wrote, and refuses a file that is not its state", () => {
		const state = newState(NOW);
		assert.deepEqual(parseState(JSON.stringify(state)), state);
		const pending = {
			...state,
			feedback: { lines: 1, first: "feedback: no mail transport is set", since: NOW.toISOString() },
		};
		assert.deepEqual(parseState(JSON.stringify(pending)), pending);
		for (const text of [
			"",
			"{}",
			"[]",
			'{"since":"x"}',
			JSON.stringify({ ...newState(NOW), announced: null }),
			JSON.stringify({ ...newState(NOW), lastCheckAt: "x" }),
			JSON.stringify({ ...newState(NOW), feedback: { lines: "1", first: "x", since: "x" } }),
			JSON.stringify({ ...newState(NOW), feedback: null }),
		]) {
			assert.ok("error" in parseState(text), text);
		}
	});
});
