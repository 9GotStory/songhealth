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
	EGP_QUERY,
	type EgpAnswer,
	egpRunsFinding,
	egpSwitchedOnAt,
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
	parseEgp,
	parseJournal,
	parseUnits,
	plannedStop,
	RESTART_FIELDS,
	restartFinding,
	restartsReadFrom,
	readLines,
	runningNoticeFinding,
	serviceFinding,
	siteFinding,
	type UnitFacts,
	UNIT_PROPERTIES,
	WATCH_AGENT,
} from "../../scripts/watch/plan.ts";
import { EGP_IMPORTER_PLUGIN, PAUSE_SETTING, RUN_KEY } from "../../src/lib/egp-announcements.ts";
import {
	egpTimes,
	NOTICE_503,
	noticeAt,
	OK_200,
	PROXY_403,
	retimed,
	VISITOR_200,
	WATCH_AGENT_IN_PROBE,
} from "./watch.helpers.ts";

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
 * `systemctl --user show <four units> --timestamp=unix -p <UNIT_PROPERTIES>`, as systemd 262.2
 * printed it on the development workstation on 2026-12-22 (#631 comment 7937254958, probe 1): a
 * unit running after a restart,
 * one running since its first start, one never active and one that failed. The rehearsal machine's
 * systemd 259 is untried for `ActiveEnterTimestamp` and `ActiveExitTimestamp`.
 */
const SHOW_ACTIVE_TIMES = `Id=songhealth-dev-app.service
ActiveState=active
SubState=running
InactiveExitTimestamp=@1797818156
ActiveEnterTimestamp=@1797818176
ActiveExitTimestamp=@1797818120
InvocationID=155260663416447ca8c9caac55b4b941
Result=success

Id=songhealth-dev-db.service
ActiveState=active
SubState=running
InactiveExitTimestamp=@1797596221
ActiveEnterTimestamp=@1797596228
ActiveExitTimestamp=
InvocationID=7ef16a78b9b645218beede33d7c9e69d
Result=success

Id=songhealth-dev-media-volume.service
ActiveState=inactive
SubState=dead
InactiveExitTimestamp=@1797818155
ActiveEnterTimestamp=
ActiveExitTimestamp=
InvocationID=38a1210f42b144afbff5554eec3225c6
Result=success

Id=songhealth-rehearsal-vm.service
ActiveState=failed
SubState=failed
InactiveExitTimestamp=@1797907960
ActiveEnterTimestamp=@1797907960
ActiveExitTimestamp=@1797908200
InvocationID=439d8c79da6b483c91c4d5874dc3071e
Result=oom-kill
`;

/**
 * What `systemctl show -p <properties>` prints of a fixture: those properties alone, as `asPrinted`
 * below does for the journal's fields, so a property the watch does not ask for is not read here.
 */
const asShown = (text: string, properties: readonly string[]): string =>
	text
		.split("\n")
		.filter((line) => line === "" || properties.includes(line.slice(0, line.indexOf("="))))
		.join("\n");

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
		assert.deepEqual(parseUnits(asShown(SHOW_RUNNING, UNIT_PROPERTIES)), {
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

	it("reads when a unit last became active and last left active, from the properties it asks systemctl for (#631)", () => {
		const units = parseUnits(asShown(SHOW_ACTIVE_TIMES, UNIT_PROPERTIES));
		const times = (read: (unit: UnitFacts) => Date | undefined) =>
			Object.fromEntries(Object.entries(units).map(([id, unit]) => [id, read(unit)?.getTime()]));
		assert.deepEqual(
			times((unit) => unit.inactiveExitAt),
			{
				"songhealth-dev-app.service": 1797818156_000,
				"songhealth-dev-db.service": 1797596221_000,
				"songhealth-dev-media-volume.service": 1797818155_000,
				"songhealth-rehearsal-vm.service": 1797907960_000,
			},
		);
		assert.deepEqual(
			times((unit) => unit.activeEnterAt),
			{
				"songhealth-dev-app.service": 1797818176_000,
				"songhealth-dev-db.service": 1797596228_000,
				"songhealth-dev-media-volume.service": undefined,
				"songhealth-rehearsal-vm.service": 1797907960_000,
			},
		);
		assert.deepEqual(
			times((unit) => unit.activeExitAt),
			{
				"songhealth-dev-app.service": 1797818120_000,
				"songhealth-dev-db.service": undefined,
				"songhealth-dev-media-volume.service": undefined,
				"songhealth-rehearsal-vm.service": 1797908200_000,
			},
		);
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
			assert.equal(
				finding.text,
				"the night's result file is not one the night's run writes",
				JSON.stringify(read),
			);
			assert.equal(finding.code, "wrong content", JSON.stringify(read));
		}
		const closed = judgeRead({ error: "unreadable" }, noon);
		assert.equal(closed.state, "failing");
		assert.equal(closed.code, "cannot be read");
		assert.equal(closed.text, "the night's result file cannot be read");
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
			[{ error: "missing" }, "missing", "the backup's status file is missing"],
			[{ error: "unreadable" }, "cannot be read", "the backup's status file cannot be read"],
		];
		for (const [read, code, text] of cases) {
			const finding = judgeRead(read, noon);
			assert.equal(finding.state, "failing", JSON.stringify(read));
			assert.equal(finding.text, text, JSON.stringify(read));
			assert.equal(finding.code, code, JSON.stringify(read));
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

		it("keeps the status's own finding first: failed, stale, not there, unreadable or wrong", () => {
			assert.equal(judgeClosed(status("2026-11-29T21:00:05Z", "failed")).code, "failed");
			assert.equal(judgeClosed(status("2026-11-29T02:59:59Z")).code, "stale");
			assert.equal(judgeClosedRead({ error: "missing" }).code, "missing");
			assert.equal(judgeClosedRead({ error: "unreadable" }).code, "cannot be read");
			assert.equal(judgeClosed({}).code, "wrong content");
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

/** An application's 5xx: the 200 line with its status changed; no run has shown one (untried). */
const APP_500 = OK_200.replace('"status":200', '"status":500').replace(
	'"level":"info"',
	'"level":"error"',
);
const APP_503 = OK_200.replace('"status":200', '"status":503').replace(
	'"level":"info"',
	'"level":"error"',
);

/** The sub-state a scratch unit showed in each state (systemd 262.2, #631 comment 7937557363). */
const SUB_STATES: Record<string, string> = {
	active: "running",
	deactivating: "stop",
	inactive: "dead",
	activating: "start-pre",
	failed: "failed",
};
/**
 * The application's unit with the times systemd keeps of when it last became active and last left
 * active, in Unix seconds. The same run showed a stopping unit with the time it left active set,
 * and a stopped or starting one with its last run's times.
 */
const appUnit = (activeState: string, enteredAt?: number, exitedAt?: number): UnitFacts => ({
	activeState,
	subState: SUB_STATES[activeState] ?? assert.fail(activeState),
	result: activeState === "failed" ? "signal" : "success",
	...(enteredAt === undefined ? {} : { activeEnterAt: new Date(enteredAt * 1000) }),
	...(exitedAt === undefined ? {} : { activeExitAt: new Date(exitedAt * 1000) }),
});
/** When the application became active, and its unit while it still runs, after an earlier run. */
const UP = 1797818176;
const RUNNING = appUnit("active", UP, UP - 56);
/** When the watch had read the lines: later than every time a line carries here, but where said. */
const READ = new Date((UP + 2 * 86400) * 1000);
const LOG_PATH = "/var/log/caddy/songhealth/access.log";
/**
 * `runningNoticeFinding` of counts taken against `unit`, beside the finding of "Songhealth's
 * access log" at the same check. Unless one is given, it is that check's finding of the same
 * counts, the site having answered the watch when a line of its request is among them.
 */
const noticeFinding = (
	counts: ReturnType<typeof countAccess>,
	unit: UnitFacts | undefined,
	log: Finding = accessLogFinding({
		path: LOG_PATH,
		read: counts,
		siteAnswered: counts.watch > 0,
	}),
): Finding => runningNoticeFinding({ counts, appUnit: unit, log });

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
			undefined,
			READ,
		);
		assert.deepEqual(counts, {
			requests: 6,
			watch: 5,
			watchUntimed: 0,
			notices: 1,
			noticesWhileRunning: 0,
			server5xx: 2,
			unreadable: 0,
		});
	});

	it("counts and judges the 5xx answers as before, whichever kind the notices are (#631)", () => {
		const lines = [OK_200, PROXY_403, NOTICE_503, APP_500, APP_503, VISITOR_200];
		// The finding as the watch at 3c65506 gave it for these lines.
		const before: Finding = {
			check: "http-5xx",
			state: "ok",
			text: "2 answers 5xx in 6 requests since the last check (the proxy's notice not counted: 1)",
		};
		assert.deepEqual(
			http5xxFinding(countAccess(lines, WATCH_AGENT_IN_PROBE, undefined, READ)),
			before,
		);
		const running = countAccess(lines, WATCH_AGENT_IN_PROBE, appUnit("active", 1795790000), READ);
		assert.deepEqual(http5xxFinding(running), before);
		assert.equal(running.noticesWhileRunning, 1);
	});

	it("tells the proxy's notice from the application's own 503 (EmDash's pending migrations, Retry-After 60)", () => {
		assert.equal(isNotice({ status: 503, retryAfter: "300", via: undefined }), true);
		assert.equal(isNotice({ status: 503, retryAfter: "300", via: "1.1 Caddy" }), false);
		assert.equal(isNotice({ status: 503, retryAfter: "60", via: "1.1 Caddy" }), false);
		assert.equal(isNotice({ status: 502, retryAfter: "300", via: undefined }), false);
	});

	it("counts a line that is not one of Caddy's JSON lines as unreadable", () => {
		assert.equal(countAccess(["not json", "{}"], WATCH_AGENT, undefined, READ).unreadable, 2);
	});

	it("passes a log that holds the watch's own request", () => {
		const finding = accessLogFinding({
			path: "/var/log/caddy/songhealth/access.log",
			read: { watch: 1, watchUntimed: 0 },
			siteAnswered: true,
		});
		assert.equal(finding.state, "ok");
	});

	it("fails a log that is not named, missing or unreadable, or no longer growing while the site answers: the watch's own failure", () => {
		const path = "/var/log/caddy/songhealth/access.log";
		for (const [facts, code] of [
			[{ path: undefined, read: { watch: 0, watchUntimed: 0 }, siteAnswered: true }, "not named"],
			[{ path, read: { error: "missing" }, siteAnswered: true }, "missing"],
			[{ path, read: { error: "unreadable" }, siteAnswered: true }, "unreadable"],
			[{ path, read: { watch: 0, watchUntimed: 0 }, siteAnswered: true }, "not growing"],
		] as const) {
			const finding = accessLogFinding(facts);
			assert.equal(finding.state, "failing", code);
			assert.equal(finding.code, code);
		}
		assert.equal(
			accessLogFinding({ path, read: { watch: 0, watchUntimed: 0 }, siteAnswered: false }).state,
			"ok",
		);
	});

	it("fails 5 or more 5xx answers in one check, and passes 4 (PO, #462 comment 7221708960, item 3)", () => {
		const counts = (server5xx: number) => ({
			requests: 10,
			watch: 1,
			watchUntimed: 0,
			notices: 3,
			noticesWhileRunning: 0,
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

describe("the proxy's notice while the application runs (#631; PO, #631 comments 7936470939, 7937714525 and 7938509183)", () => {
	/** How many of the lines' notices were answered while the application ran, and how many not. */
	const kinds = (lines: readonly string[], unit: UnitFacts | undefined): [number, number] => {
		const counts = countAccess(lines, WATCH_AGENT, unit, READ);
		return [counts.noticesWhileRunning, counts.notices - counts.noticesWhileRunning];
	};
	// The night's run: 03:00 Asia/Bangkok is 20:00 UTC; the application ready again 75 seconds on.
	const STOP = Date.UTC(2026, 11, 21, 20, 0, 4) / 1000;
	const READY = STOP + 75;
	const AFTER_THE_NIGHT = appUnit("active", READY, STOP);

	it("fails at one notice whose whole request lies inside the unit's active time, the unit still active at the check, and passes none (decision 1)", () => {
		const one = countAccess([VISITOR_200, noticeAt(UP + 100.5)], WATCH_AGENT, RUNNING, READ);
		assert.equal(one.notices, 1);
		assert.equal(one.noticesWhileRunning, 1);
		assert.deepEqual(noticeFinding(one, RUNNING), {
			check: "notice-while-running",
			state: "failing",
			code: "answered",
			text: "1 notice answered while the application ran, in 2 requests since the last check (other notices: 0)",
		});
		assert.deepEqual(
			noticeFinding(countAccess([VISITOR_200], WATCH_AGENT, RUNNING, READ), RUNNING),
			{
				check: "notice-while-running",
				state: "ok",
				text: "0 notices answered while the application ran, in 1 requests since the last check (other notices: 0)",
			},
		);
	});

	it("fails the round #609 measured, 7 notices in 20 requests with the application up, which HTTP 5xx answers passes", () => {
		const lines = [
			...Array.from({ length: 13 }, () => VISITOR_200),
			...Array.from({ length: 7 }, (_, index) => noticeAt(UP + 200 + index)),
		];
		const counts = countAccess(lines, WATCH_AGENT, RUNNING, READ);
		assert.equal(http5xxFinding(counts).state, "ok");
		const finding = noticeFinding(counts, RUNNING);
		assert.equal(finding.state, "failing");
		assert.equal(
			finding.text,
			"7 notices answered while the application ran, in 20 requests since the last check (other notices: 0)",
		);
	});

	it("sends nothing for the night's run: the unit left active at 03:00 and is active again before the 03:03 check", () => {
		const lines = [noticeAt(STOP + 1), noticeAt(STOP + 40), noticeAt(READY + 0.5)];
		assert.deepEqual(kinds(lines, AFTER_THE_NIGHT), [0, 3]);
		const finding = noticeFinding(
			countAccess(lines, WATCH_AGENT, AFTER_THE_NIGHT, READ),
			AFTER_THE_NIGHT,
		);
		assert.equal(finding.state, "ok");
		assert.equal(
			finding.text,
			"0 notices answered while the application ran, in 3 requests since the last check (other notices: 3)",
		);
		assert.equal(alertMessage(changes({}, [finding], NOW), NOW), undefined);
	});

	it("does not alert for a notice from before a stop the watch cannot place: stopped and active again between two checks (decision 2)", () => {
		const beforeTheStop = [noticeAt(STOP - 30)];
		// Against a unit that ran through that time, the same notice is one to alert for.
		assert.deepEqual(kinds(beforeTheStop, appUnit("active", STOP - 3600, STOP - 7200)), [1, 0]);
		assert.deepEqual(kinds(beforeTheStop, AFTER_THE_NIGHT), [0, 1]);
		assert.equal(
			noticeFinding(countAccess(beforeTheStop, WATCH_AGENT, AFTER_THE_NIGHT, READ), AFTER_THE_NIGHT)
				.state,
			"ok",
		);
	});

	it("takes a notice after the application left active as the second kind, and alerts for one answered before, the application down at the check", () => {
		for (const state of ["inactive", "failed", "deactivating", "activating"]) {
			const down = appUnit(state, UP, UP + 600);
			assert.deepEqual(kinds([noticeAt(UP + 605)], down), [0, 1], state);
			assert.deepEqual(kinds([noticeAt(UP + 300)], down), [1, 0], state);
			assert.equal(
				noticeFinding(countAccess([noticeAt(UP + 300)], WATCH_AGENT, down, READ), down).state,
				"failing",
				state,
			);
		}
	});

	it("takes a request answered after the unit left active as the second kind, though it arrived before, and one answered in the second it left as the first", () => {
		const down = appUnit("inactive", UP, UP + 600);
		assert.deepEqual(kinds([noticeAt(UP + 600, 2)], down), [1, 0]);
		assert.deepEqual(kinds([noticeAt(UP + 600.5, 2)], down), [0, 1]);
	});

	it("leaves out the second in which the unit became active, whose fraction systemd does not print", () => {
		// Arrived a second after: inside.
		assert.deepEqual(kinds([noticeAt(UP + 1.5, 0.5)], RUNNING), [1, 0]);
		// Arrived three quarters of a second after, and answered in the next second: outside.
		assert.deepEqual(kinds([noticeAt(UP + 1.25, 0.5)], RUNNING), [0, 1]);
		// Arrived before the unit became active, and answered after.
		assert.deepEqual(kinds([noticeAt(UP + 5, 6)], RUNNING), [0, 1]);
	});

	it("counts against the unit as read once the lines are, so a stop that begins while the check runs alerts for none of its notices", () => {
		const stop = UP + 900;
		const lines = [noticeAt(stop + 0.25), noticeAt(stop + 1.5)];
		// The reading at the check's start, before the stop, would take both for the first kind.
		assert.deepEqual(kinds(lines, RUNNING), [2, 0]);
		assert.deepEqual(kinds(lines, appUnit("deactivating", UP, stop)), [0, 2]);
	});

	it("takes a notice whose time or duration cannot be read as the second kind", () => {
		const visitors = NOTICE_503.replace(WATCH_AGENT_IN_PROBE, "Mozilla/5.0");
		const at = `${UP + 100.5}`;
		assert.deepEqual(kinds([retimed(visitors, at, "0.0005")], RUNNING), [1, 0]);
		for (const [ts, duration, what] of [
			['"2026/12/22 04:00:00.000"', "0.0005", "a time in words"],
			[undefined, "0.0005", "no time"],
			["1e999", "0.0005", "a time beyond a number"],
			[at, '"529.563µs"', "a duration in words"],
			[at, undefined, "no duration"],
			[at, "-1", "a duration below zero"],
			[`${(UP + 100.5) * 1000}`, "0.5", "a time in milliseconds"],
		] as const) {
			assert.deepEqual(kinds([retimed(visitors, ts, duration)], RUNNING), [0, 1], what);
		}
	});

	it("cannot read a time later than its own reading of the lines, which a request already answered does not have (decision 5)", () => {
		const read = UP + 500;
		const counted = (line: string) =>
			countAccess([line], WATCH_AGENT, RUNNING, new Date(read * 1000));
		// Answered at the reading itself: read, and inside the active time.
		assert.equal(counted(noticeAt(read)).noticesWhileRunning, 1);
		// A millisecond later: a notice still, of the second kind.
		const later = counted(noticeAt(read + 0.001));
		assert.equal(later.notices, 1);
		assert.equal(later.noticesWhileRunning, 0);
	});

	it("takes every notice as the second kind when systemd does not report the unit, or gives no time it became active or left", () => {
		const lines = [noticeAt(UP + 100.5)];
		assert.deepEqual(kinds(lines, RUNNING), [1, 0]);
		for (const [unit, what] of [
			[undefined, "not reported"],
			[appUnit("inactive"), "never active"],
			[appUnit("activating"), "its first start"],
			[appUnit("inactive", UP), "no time it left active"],
		] as const) {
			assert.deepEqual(kinds(lines, unit), [0, 1], what);
		}
	});

	it("fails a log whose line of the watch's own request carries no time or duration the watch can read, by a code of its own", () => {
		const path = "/var/log/caddy/songhealth/access.log";
		const timed = countAccess([OK_200], WATCH_AGENT_IN_PROBE, RUNNING, READ);
		assert.equal(timed.watch, 1);
		assert.equal(timed.watchUntimed, 0);
		assert.equal(accessLogFinding({ path, read: timed, siteAnswered: true }).state, "ok");
		// A visitor's line without a time is not the watch's own.
		const visitors = countAccess(
			[OK_200, retimed(VISITOR_200, undefined, "0.06")],
			WATCH_AGENT_IN_PROBE,
			RUNNING,
			READ,
		);
		assert.equal(visitors.watchUntimed, 0);
		assert.equal(accessLogFinding({ path, read: visitors, siteAnswered: true }).state, "ok");
		for (const [ts, duration, what] of [
			['"2026/12/22 04:00:00.000"', "0.06", "a time in words"],
			["1795792604.1", undefined, "no duration"],
			["-1e999", "0.06", "a time below a number"],
			["1795792604.1", "1e999", "a duration beyond a number"],
			["1795792604100", "60", "a time later than the reading, as milliseconds give"],
		] as const) {
			const counts = countAccess(
				[retimed(OK_200, ts, duration)],
				WATCH_AGENT_IN_PROBE,
				RUNNING,
				READ,
			);
			assert.equal(counts.watch, 1, what);
			assert.equal(counts.watchUntimed, 1, what);
			const finding = accessLogFinding({ path, read: counts, siteAnswered: true });
			assert.equal(finding.state, "failing", what);
			assert.equal(finding.code, "no time", what);
		}
	});

	it("is not judged while the watch cannot see and counted none, and what it said stands: systemd does not report the unit once the lines are read, or Songhealth's access log fails (decisions 4 and 8)", () => {
		const check = "notice-while-running";
		const lines = [noticeAt(UP + 300), noticeAt(UP + 301)];
		// Judged before these decisions and still: a unit systemd reports stopped, with no time, whose
		// notices cannot be placed (decision 2), and a reading with no line while the site gave the
		// watch no answer, when the log has no line of its request to hold.
		const stopped = appUnit("inactive");
		assert.equal(
			noticeFinding(countAccess(lines, WATCH_AGENT, stopped, READ), stopped).state,
			"ok",
		);
		const none = countAccess([], WATCH_AGENT, RUNNING, READ);
		const unanswered = accessLogFinding({ path: LOG_PATH, read: none, siteAnswered: false });
		assert.equal(unanswered.state, "ok");
		assert.equal(noticeFinding(none, RUNNING, unanswered).state, "ok");

		const unreported = countAccess(lines, WATCH_AGENT, undefined, READ);
		assert.equal(unreported.notices, 2);
		const noUnit = noticeFinding(unreported, undefined);
		assert.deepEqual(noUnit, {
			check,
			state: "skipped",
			text: "systemd does not report the application's unit",
		});
		const logFails: Finding = {
			check,
			state: "skipped",
			text: "Songhealth's access log fails: the watch cannot tell that no notice was answered while the application ran",
		};
		const untimed = countAccess(
			[retimed(noticeAt(UP + 300), undefined, "0.0005"), retimed(OK_200, undefined, "0.06")],
			WATCH_AGENT_IN_PROBE,
			RUNNING,
			READ,
		);
		assert.equal(untimed.notices, 1);
		const noTimeLog = accessLogFinding({ path: LOG_PATH, read: untimed, siteAnswered: true });
		assert.equal(noTimeLog.code, "no time");
		const noTime = noticeFinding(untimed, RUNNING, noTimeLog);
		assert.deepEqual(noTime, logFails);
		const notGrowingLog = accessLogFinding({ path: LOG_PATH, read: none, siteAnswered: true });
		assert.equal(notGrowingLog.code, "not growing");
		const notGrowing = noticeFinding(none, RUNNING, notGrowingLog);
		assert.deepEqual(notGrowing, logFails);

		const seen = noticeFinding(countAccess(lines, WATCH_AGENT, RUNNING, READ), RUNNING);
		assert.equal(seen.state, "failing");
		const announced = changes({}, [seen], NOW).next;
		for (const blind of [noUnit, noTime, notGrowing]) {
			const after = changes(announced, [blind], NOW);
			assert.equal(alertMessage(after, NOW), undefined, blind.text);
			assert.deepEqual(after.next, announced, blind.text);
		}
	});

	it("fails at the notices it counted, whichever way Songhealth's access log fails (decision 7)", () => {
		const lines = [noticeAt(UP + 300), noticeAt(UP + 301)];
		// A log that holds no line of the watch's own request failed this check before decision 7 too.
		for (const [read, code, requests] of [
			[lines, "not growing", 2],
			[[...lines, retimed(OK_200, undefined, "0.06")], "no time", 3],
		] as const) {
			const counts = countAccess(read, WATCH_AGENT_IN_PROBE, RUNNING, READ);
			const log = accessLogFinding({ path: LOG_PATH, read: counts, siteAnswered: true });
			assert.equal(log.code, code);
			assert.deepEqual(
				noticeFinding(counts, RUNNING, log),
				{
					check: "notice-while-running",
					state: "failing",
					code: "answered",
					text: `2 notices answered while the application ran, in ${requests} requests since the last check (other notices: 0)`,
				},
				code,
			);
		}
	});

	it("is announced once, silent while it fails, ok again at a check with no such notice, and keeps what was said when the log was not read (decision 3)", () => {
		const found = (notices: number) =>
			noticeFinding(
				countAccess(
					Array.from({ length: notices }, (_, index) => noticeAt(UP + 100 + index)),
					WATCH_AGENT,
					RUNNING,
					READ,
				),
				RUNNING,
			);
		const first = changes({}, [found(1)], NOW);
		assert.equal(
			alertMessage(first, NOW)?.subject,
			"Songhealth: the proxy's notice while the application runs failing",
		);
		assert.deepEqual(Object.keys(first.next), ["notice-while-running"]);
		const second = changes(first.next, [found(3)], NOW);
		assert.equal(alertMessage(second, NOW), undefined);
		assert.deepEqual(second.next, first.next);
		const unread = runningNoticeFinding(undefined);
		assert.deepEqual(unread, {
			check: "notice-while-running",
			state: "skipped",
			text: "the access log was not read",
		});
		const third = changes(second.next, [unread], NOW);
		assert.equal(alertMessage(third, NOW), undefined);
		assert.deepEqual(third.next, first.next);
		const fourth = changes(third.next, [found(0)], NOW);
		assert.equal(
			alertMessage(fourth, NOW)?.subject,
			"Songhealth: ok again: the proxy's notice while the application runs",
		);
		assert.deepEqual(fourth.next, {});
		// The cost stated with decision 3: a refused alert is not sent again once a check finds none.
		const afterRefusal = changes(announcedAfter(first, false), [found(0)], NOW);
		assert.equal(alertMessage(afterRefusal, NOW), undefined);
	});
});

describe("the e-GP importer's runs (#686; PO, #686 comment 8083243856)", () => {
	const DAY = 24 * 60;
	/** The query's answer, in the form PostgreSQL 18.7 printed it (#686 comment 8083277782). */
	const printed = (off: boolean | null, run: string): string =>
		`{"off" : ${off}, "run" : ${run}}\n`;
	const read = (off: boolean | null, run = "null"): EgpAnswer => {
		const answer = parseEgp(printed(off, run));
		assert.ok(!("error" in answer));
		return answer;
	};
	const judged = (answer: Parameters<typeof egpRunsFinding>[0]["read"], switchedOnAt?: Date) =>
		egpRunsFinding({
			read: answer,
			switchedOnAt: switchedOnAt?.toISOString(),
			now: NOW,
		});

	// No test here runs PostgreSQL: the answers were read on 18.7 with this text and no other.
	it("asks what the probe asked of PostgreSQL (#686 comment 8083639000), of the rows the importer keeps", () => {
		const row = `plugin:${EGP_IMPORTER_PLUGIN.id}:`;
		assert.equal(
			EGP_QUERY.replace(/\s+/g, " "),
			[
				"SELECT json_build_object(",
				`'off', (SELECT value = 'false' FROM options WHERE name = '${row}settings:${PAUSE_SETTING}'),`,
				"'run', (SELECT CASE WHEN run IS JSON OBJECT THEN json_build_object(",
				"'finishedAt', run::json -> 'finishedAt', 'lastFinishedAt', run::json -> 'lastFinishedAt')",
				"ELSE to_json('not an object'::text) END",
				"FROM (SELECT regexp_replace(value, '\\\\(u[[:xdigit:]]{4}|.)', '?', 'g') AS run",
				`FROM options WHERE name = '${row}${RUN_KEY}') AS held))`,
			].join(" "),
		);
	});

	it("passes a run that finished less than 14 days ago and fails one that finished 14 days ago, naming its time, whether the importer is paused or not", () => {
		for (const off of [true, false]) {
			const fresh = ago(14 * DAY - 1).toISOString();
			assert.deepEqual(judged(read(off, egpTimes(fresh, null))), {
				check: "egp-runs",
				state: "ok",
				text: `the last run finished at ${fresh}`,
			});
			const old = ago(14 * DAY).toISOString();
			assert.deepEqual(judged(read(off, egpTimes(old, null))), {
				check: "egp-runs",
				state: "failing",
				code: "none finished",
				text: `no run has finished in the last 14 days: the last one finished at ${old}`,
			});
		}
	});

	it("reads the run before one that has not finished, and the run itself once it has", () => {
		const before = ago(20 * DAY).toISOString();
		const last = ago(DAY).toISOString();
		assert.equal(judged(read(true, egpTimes(null, before))).state, "failing");
		assert.equal(judged(read(true, egpTimes(null, last))).state, "ok");
		assert.equal(judged(read(true, egpTimes(last, before))).state, "ok");
	});

	it("counts from the last finished run, not from the day the importer was switched on, once there is one", () => {
		const last = ago(DAY).toISOString();
		assert.equal(judged(read(true, egpTimes(last, null)), ago(30 * DAY)).state, "ok");
		const old = ago(20 * DAY).toISOString();
		assert.equal(judged(read(true, egpTimes(old, null)), ago(DAY)).state, "failing");
	});

	it("raises nothing of an importer that was never switched on: no row, or the switch saved as on", () => {
		for (const off of [null, false]) {
			const answer = read(off);
			assert.equal(egpSwitchedOnAt(answer, undefined, NOW), undefined);
			assert.deepEqual(judged(answer), {
				check: "egp-runs",
				state: "ok",
				text: "the importer was never switched on",
			});
		}
	});

	it("takes an importer that holds a run as switched on before, paused or not, whatever the run holds", () => {
		for (const off of [false, null]) {
			for (const run of [egpTimes(null, null), '"not an object"'])
				assert.equal(egpSwitchedOnAt(read(off, run), undefined, NOW), NOW.toISOString());
		}
	});

	it("counts an importer that never finished a run from the first check that read the switch off, paused again or not", () => {
		assert.equal(egpSwitchedOnAt(read(true), undefined, NOW), NOW.toISOString());
		const since = ago(5 * DAY).toISOString();
		for (const answer of [read(true), read(false), read(null), { error: "x" }, undefined])
			assert.equal(egpSwitchedOnAt(answer, since, NOW), since);
		for (const answer of [{ error: "x" }, undefined])
			assert.equal(egpSwitchedOnAt(answer, undefined, NOW), undefined);
		for (const run of ["null", egpTimes(null, null)]) {
			for (const off of [true, false]) {
				const fresh = ago(14 * DAY - 1);
				assert.deepEqual(judged(read(off, run), fresh), {
					check: "egp-runs",
					state: "ok",
					text: `no run has finished yet; the watch has known since ${fresh.toISOString()} that the importer was switched on`,
				});
				const old = ago(14 * DAY);
				assert.deepEqual(judged(read(off, run), old), {
					check: "egp-runs",
					state: "failing",
					code: "none finished",
					text: `no run has finished since the watch first knew the importer had been switched on, at ${old.toISOString()}`,
				});
			}
		}
	});

	it("fails a time that is not one, and a run's row that is no object, without a word of them in the text", () => {
		const good = ago(DAY).toISOString();
		for (const run of [
			`{"finishedAt" : "A-TEXT", "lastFinishedAt" : ${JSON.stringify(good)}}`,
			'{"finishedAt" : 5, "lastFinishedAt" : null}',
			'{"finishedAt" : null, "lastFinishedAt" : "A-TEXT"}',
			// What `new Date` reads a day in, and the importer never writes.
			`{"finishedAt" : "A-TEXT ${good.slice(0, 10)}", "lastFinishedAt" : null}`,
			`{"finishedAt" : "${good.slice(0, 10)}", "lastFinishedAt" : null}`,
			'"not an object"',
		]) {
			assert.deepEqual(judged(read(true, run), ago(DAY)), {
				check: "egp-runs",
				state: "failing",
				code: "wrong content",
				text: "the importer's record of its last run is not one the importer writes",
			});
		}
	});

	it("fails an answer it could not read, and one that is not whole, by a code of its own", () => {
		for (const text of [
			"",
			"\n",
			'{"off" : true',
			"null",
			"[]",
			"{}",
			'{"off" : true}',
			'{"run" : null}',
			'{"off" : "x", "run" : null}',
		]) {
			const answer = parseEgp(text);
			assert.ok("error" in answer, text);
			assert.deepEqual(judged(answer, ago(20 * DAY)), {
				check: "egp-runs",
				state: "failing",
				code: "unreadable",
				text: "the importer's rows cannot be read from the database",
			});
		}
	});

	it("is not judged when the database was not asked, and what it said stands", () => {
		const since = ago(DAY).toISOString();
		const announced = { "egp-runs": { code: "none finished", since, text: "x" } };
		const finding = egpRunsFinding({ read: undefined, switchedOnAt: since, now: NOW });
		assert.deepEqual(finding, {
			check: "egp-runs",
			state: "skipped",
			text: "the database is not running",
		});
		const result = changes(announced, [finding], NOW);
		assert.equal(alertMessage(result, NOW), undefined);
		assert.deepEqual(result.next, announced);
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
			noticesWhileRunning: 2,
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
			"- the proxy's 503 notices (not counted as 5xx): 2 answered while the application ran, and 4 others, answered while it was stopped or starting or that the watch could not place",
			"2026-11-23T200000Z, 2026-11-24T200000Z",
			"not judged",
			"CPU, memory, disk",
		]) {
			assert.ok(body.includes(words), words);
		}
		assert.ok(!body.includes("2026-11-22T200000Z"), "a set from before the week");
		const oneOther = weeklyReport({
			week: { ...state.week, notices: 3, noticesWhileRunning: 2 },
			findings,
			sets: [],
			now: at("2026-11-30T01:00:00Z"),
		});
		assert.ok(
			oneOther.body.includes("2 answered while the application ran, and 1 other, answered"),
		);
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
		const counts = countAccess(
			[OK_200, PROXY_403, NOTICE_503],
			WATCH_AGENT_IN_PROBE,
			appUnit("active", 1795790000),
			READ,
		);
		assert.equal(counts.noticesWhileRunning, 1);
		const state = newState(at("2026-11-23T01:00:00Z"));
		Object.assign(state.week, {
			requests: counts.requests,
			notices: counts.notices,
			noticesWhileRunning: counts.noticesWhileRunning,
		});
		const { body } = weeklyReport({
			week: state.week,
			findings: [
				http5xxFinding(counts),
				noticeFinding(counts, appUnit("active", 1795790000)),
				accessLogFinding({
					path: "/var/log/caddy/songhealth/access.log",
					read: { watch: 1, watchUntimed: 1 },
					siteAnswered: true,
				}),
			],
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
				"egp-runs",
				"db-service",
				"db-restarts",
				"db-health",
				"site",
				"access-log",
				"http-5xx",
				"notice-while-running",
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
	const counts = {
		requests: 7,
		watch: 1,
		watchUntimed: 0,
		notices: 2,
		noticesWhileRunning: 1,
		server5xx: 1,
		unreadable: 0,
	};
	const after = (accepted: boolean | undefined, week = newState(NOW).week) =>
		weekAfter(week, {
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
		assert.equal(week.noticesWhileRunning, 1);
	});

	it("sums both counts of notices over the week's checks (#631)", () => {
		const week = after(undefined, after(undefined));
		assert.equal(week.checks, 2);
		assert.deepEqual([week.requests, week.notices, week.noticesWhileRunning], [14, 4, 2]);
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
		const switchedOn = { ...state, egpSwitchedOnAt: NOW.toISOString() };
		assert.deepEqual(parseState(JSON.stringify(switchedOn)), switchedOn);
		for (const text of [
			"",
			"{}",
			"[]",
			'{"since":"x"}',
			JSON.stringify({ ...newState(NOW), announced: null }),
			JSON.stringify({ ...newState(NOW), lastCheckAt: "x" }),
			JSON.stringify({ ...newState(NOW), feedback: { lines: "1", first: "x", since: "x" } }),
			JSON.stringify({ ...newState(NOW), feedback: null }),
			JSON.stringify({ ...newState(NOW), egpSwitchedOnAt: "x" }),
			JSON.stringify({
				...newState(NOW),
				week: { ...newState(NOW).week, noticesWhileRunning: "1" },
			}),
		]) {
			assert.ok("error" in parseState(text), text);
		}
	});

	it("loads a state the watch wrote before it told the notices apart, and its first report loses none of that week's counts (#631)", () => {
		// The state's keys as the watch at 3c65506 wrote them, a week's counts in them.
		const before = {
			since: "2026-12-09T03:23:00.000Z",
			lastReportAt: "2026-12-21T01:03:00.000Z",
			announced: {},
			lastCheckAt: "2026-12-22T04:58:00.000Z",
			journal: { cursor: "s=0;i=1", startedInvocation: "29064862ce344a74b4fe895c13aee4eb" },
			accessLog: { ino: 7, offset: 2634 },
			week: {
				since: "2026-12-21T01:03:00.000Z",
				checks: 335,
				sent: 2,
				refused: 1,
				opened: [],
				closed: [],
				restarts: { app: 2, db: 0 },
				appErrors: 3,
				requests: 4100,
				watchRequests: 335,
				notices: 6,
				server5xx: 4,
			},
		};
		const state = parseState(`${JSON.stringify(before, null, "\t")}\n`);
		assert.ok(!("error" in state));
		assert.deepEqual(state, { ...before, week: { ...before.week, noticesWhileRunning: 0 } });
		const week = weekAfter(state.week, {
			result: changes({}, [], NOW),
			accepted: undefined,
			restarts: { app: 0, db: 0 },
			appErrors: 0,
			access: {
				requests: 20,
				watch: 1,
				watchUntimed: 0,
				notices: 7,
				noticesWhileRunning: 7,
				server5xx: 0,
				unreadable: 0,
			},
			now: NOW,
		});
		const { body } = weeklyReport({ week, findings: [], sets: [], now: NOW });
		for (const words of [
			"- 336 checks",
			"- 2 messages sent, 1 refused by the alert command",
			"- restarts by systemd: the application 2, the database 0",
			"- 3 error lines from the running application",
			"- 4120 requests through the proxy (the watch's own 336): 4 answers 5xx",
			"- the proxy's 503 notices (not counted as 5xx): 7 answered while the application ran, and 6 others, answered while it was stopped or starting or that the watch could not place",
		]) {
			assert.ok(body.split("\n").includes(words), words);
		}
	});
});
