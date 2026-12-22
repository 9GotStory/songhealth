// The watch run whole (#644, on #590's seam): `scripts/watch.ts` as a child process on a private
// PATH, HOME and TMPDIR, with stand-ins for systemctl, journalctl, podman and the host's alert
// command, and a host.env and an access log of the case's own
// (`tests/node/host-commands.helpers.ts`). The state file is the watch's: each case starts with
// its first check, which leaves one. Each case reads what the command did: its exit status, its
// journal lines, the state file it leaves and the message the alert command received.
//
// The cases are for the lines #631 gave the command's `main`, which the planning module's test
// (`tests/node/watch.test.ts`) does not reach: the units read a second time once the access log's
// new lines are read, the time of that reading, and what "the proxy's notice while the application
// runs" is handed. The site is not answered in any case: the request ends as one to a port nobody
// listens on, so every check finds "the site through the proxy" failing, and "Songhealth's access
// log" expects no line of the watch's own request. A case with the site answered is not here.
//
// The command reads its own clock, so the cases give times around the moment they run. One window
// fails them: a case whose first check ends before Monday 01:00 UTC and whose next begins after it
// meets the weekly report, which goes out then and starts the week's counts again.

import assert from "node:assert/strict";
import { appendFileSync, rmSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import type { WatchState } from "../../scripts/watch/plan.ts";
import {
	type Ran,
	STATE,
	Sandbox,
	type Wanted,
	expectAsWanted,
	misses,
	runCommand,
	tool,
	wrap,
} from "./host-commands.helpers.ts";
import { OK_200, VISITOR_200, WATCH_AGENT_IN_PROBE, noticeAt, retimed } from "./watch.helpers.ts";

const WATCH = fileURLToPath(new URL("../../scripts/watch.ts", import.meta.url));
const LOG = "log/access.log";

/** The test's own clock, in Unix seconds, as an access line's `ts` gives a time. */
const seconds = (): number => Date.now() / 1000;
/**
 * Seconds ahead of the test's clock that no check's own clock reaches: a check that has not ended
 * 45 s after it began is ended as hung (`runProgram`).
 */
const AHEAD = 60;

/**
 * The stand-in for systemctl, journalctl and podman, by the name it is called by; it never calls
 * the real tools. Each answer is in the form a run of the real tool showed on the workstation
 * (systemd 262.2, Podman 6.2.1; #644 comment 7946600943, probes 1 and 2); the rehearsal machine's
 * systemd 259 and Podman 5.7.0 are untried here.
 *
 * - `systemctl --user show <units> --timestamp=unix -p <properties>`: the nth call of a check
 *   prints the case's nth reading (`$STAND/units-<n>`), those properties alone, as the real one
 *   does. Without a reading it ends as the real one did with the user manager out of reach: its
 *   words on standard error and exit 1.
 * - `journalctl`: no line and exit 0, as the real one answered two of the watch's questions where
 *   the journal held nothing for them: a unit's restarts, and the application's lines since the
 *   last check. Its third, the manager's last lines about a failed unit (`-n 30`), no case asks: no
 *   run has shown its answer (untried), and the stand-in refuses it.
 * - `podman container inspect --format {{.State.Health.Status}} <container>`: `healthy`.
 */
const TOOLS = `case "\${0##*/}" in
systemctl)
	case " $* " in *" --timestamp=unix "*) ;; *) exit 99;; esac
	echo x >> "$STAND/readings"; n=0; while read -r _; do n=$((n+1)); done < "$STAND/readings"
	if [ ! -f "$STAND/units-$n" ]; then
		echo 'Failed to connect to user scope bus via local transport: No such file or directory' >&2
		exit 1
	fi
	while [ $# -gt 0 ] && [ "$1" != -p ]; do shift; done
	while IFS= read -r line; do
		case ",$2," in *",\${line%%=*},"*) printf '%s\\n' "$line";; esac
		[ -n "$line" ] || echo
	done < "$STAND/units-$n"
	exit 0;;
journalctl)
	case " $* " in *" -n "*) exit 99;; esac
	exit 0;;
podman)
	case "$*" in "container inspect --format {{.State.Health.Status}} systemd-songhealth-"*)
		echo healthy; exit 0;;
	esac;;
esac
exit 99`;

/**
 * Preloaded into the command: its request to the site ends with `ECONNREFUSED`, the code Node
 * 26.13.0 gave a request to the loopback's port 443 with nobody listening (#644 comment
 * 7946600943, probe 2), and no connection is opened. It leaves a mark of each request, which every
 * check reads: without the preload the request would go to the machine's own port 443.
 *
 * When the case left a line in `$STAND/line-in-the-wait`, it also writes that line to the access
 * log 900 ms after the request, its `ts` the moment it is written: while the watch waits its second
 * for the proxy's lines, as the proxy writes the watch's own line on a host. Both timers are the
 * command's own event loop's, and this one, set first and shorter, runs first: in Node 26.13.0's
 * `internal/timers` module, `insert` gives a timer's list the expiry of its start plus its delay,
 * and `processTimers` runs the lists that are due in the order of their expiry.
 */
const NO_SITE = `import https from 'node:https';
import { EventEmitter } from 'node:events';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
const { STAND, STAND_LOG } = process.env;
https.request = () => {
	const req = new EventEmitter();
	const refused = Object.assign(new Error('refused'), { code: 'ECONNREFUSED' });
	req.end = () => {
		appendFileSync(\`\${STAND}/site-asked\`, 'asked\\n');
		setImmediate(() => req.emit('error', refused));
		if (existsSync(\`\${STAND}/line-in-the-wait\`)) {
			setTimeout(() => {
				const line = readFileSync(\`\${STAND}/line-in-the-wait\`, 'utf8');
				appendFileSync(STAND_LOG, line.replace('"ts":1,', \`"ts":\${Date.now() / 1000},\`));
			}, 900);
		}
	};
	req.destroy = () => undefined;
	return req;
};
syncBuiltinESMExports();
`;

/** One unit's block, its properties in the order systemd printed them; a time it lacks is empty. */
function block(
	id: string,
	unit: {
		state: string;
		sub: string;
		leftInactive?: number;
		entered?: number;
		exited?: number;
		invocation?: string;
	},
): string {
	const at = (time: number | undefined) => (time === undefined ? "" : `@${time}`);
	return [
		`Id=${id}`,
		`ActiveState=${unit.state}`,
		`SubState=${unit.sub}`,
		`InactiveExitTimestamp=${at(unit.leftInactive)}`,
		`ActiveEnterTimestamp=${at(unit.entered)}`,
		`ActiveExitTimestamp=${at(unit.exited)}`,
		`InvocationID=${unit.invocation ?? ""}`,
		"Result=success",
	].join("\n");
}

/** What a check did. */
interface Checked {
	ran: Ran;
	/** The message the alert command received, its subject on the first line; none: undefined. */
	alert: string | undefined;
	state: WatchState;
}

/** What a case wants of a check, beside its exit status and its journal's words. */
interface WantedCheck extends Wanted {
	/** Words the message holds; undefined: no message goes out. */
	alert?: readonly string[];
	/** Words the message lacks. */
	notAlert?: readonly string[];
	/** What the week in the state file counts of the access log. */
	week: { requests: number; notices: number; noticesWhileRunning: number };
}

/**
 * A host where the application and the database run, their containers are healthy, the night's
 * unit is not loaded, the journal holds no line, and host.env names the alert command and an empty
 * access log. The watch has not checked yet.
 */
class WatchBox extends Sandbox {
	/** When the application's unit became active, in Unix seconds: an hour before the case. */
	readonly up = Math.floor(seconds()) - 3600;

	constructor() {
		super("watch");
		this.setUp(() => {
			this.folders("bin", "tmp", "stand", "log", "home/.config/songhealth");
			for (const name of ["systemctl", "journalctl", "podman"]) this.script(`bin/${name}`, TOOLS);
			// It reads the message before it answers, as a command that sends one does.
			this.script(
				"bin/alert",
				`{ printf 'Subject: %s\\n' "$1"; ${tool("cat")}; } > "$STAND/alert"`,
			);
			this.write(
				"home/.config/songhealth/host.env",
				`SONGHEALTH_ALERT_COMMAND=${this.path("bin/alert")}\nSONGHEALTH_ACCESS_LOG=${this.path(LOG)}\n`,
			);
			this.write("stand/site.mjs", NO_SITE);
			this.write(LOG, "");
		});
	}

	/**
	 * `systemctl --user show` of the watch's three units, in the forms systemd 262.2 printed: a unit
	 * that is active, one whose stop has begun (`deactivating`, the time it left active set: #631
	 * comment 7937557363, probe 3), and one it has not loaded, without a time (#644 comment
	 * 7946600943, probe 1). The names and the times are the case's; the application's own unit is
	 * untried while it stops. `stopped`: when the application's stop began, in Unix seconds.
	 */
	units(stopped?: number): string {
		const app = block("songhealth-app.service", {
			state: stopped === undefined ? "active" : "deactivating",
			sub: stopped === undefined ? "running" : "stop",
			leftInactive: this.up - 20,
			entered: this.up,
			...(stopped === undefined ? {} : { exited: stopped }),
			invocation: "155260663416447ca8c9caac55b4b941",
		});
		const db = block("songhealth-db.service", {
			state: "active",
			sub: "running",
			leftInactive: this.up - 67,
			entered: this.up - 60,
			invocation: "7ef16a78b9b645218beede33d7c9e69d",
		});
		const night = block("songhealth-recovery-set.service", { state: "inactive", sub: "dead" });
		return `${[app, db, night].join("\n\n")}\n`;
	}

	/** Adds whole lines to the access log, as the proxy does after the last check. */
	append(...lines: string[]): void {
		this.appendText(lines.map((line) => `${line}\n`).join(""));
	}

	/** Adds text to the access log as it is: a line the proxy is still writing has no end yet. */
	appendText(text: string): void {
		appendFileSync(this.path(LOG), text);
	}

	/**
	 * Has the proxy write a visitor's notice while the next check waits for the proxy's lines, before
	 * it reads the access log (`NO_SITE`). The line's `ts` is the moment it is written.
	 */
	noticeInTheWait(): void {
		this.write("stand/line-in-the-wait", `${noticeAt(1)}\n`);
	}

	/**
	 * Has the proxy write a visitor's notice at the moment systemctl is asked for the second time
	 * from now on: the next check's second reading of the units. The line's `ts` is that moment.
	 */
	noticeAtTheSecondReading(): void {
		const [head, tail] = noticeAt(1).split('"ts":1,');
		assert.ok(head !== undefined && tail !== undefined && !`${head}${tail}`.includes("'"));
		wrap(
			this,
			"systemctl",
			" show ",
			`printf '%s%s%s\\n' '${head}"ts":' "$(${tool("date")} +%s.%N)" ',${tail}' >> ${this.path(LOG)}`,
			"n==2",
		);
	}

	/**
	 * One check, `node scripts/watch.ts`: systemctl answers its first call with the first reading
	 * and its second with the second; `null` is the user manager out of reach. By default the
	 * application is active at both.
	 */
	async check(first: string | null = this.units(), second = first): Promise<Checked> {
		for (const file of ["readings", "alert", "site-asked", "units-1", "units-2"])
			rmSync(this.path(`stand/${file}`), { force: true });
		if (first !== null) this.write("stand/units-1", first);
		if (second !== null) this.write("stand/units-2", second);
		const ran = await runCommand(this, WATCH, [], {
			PATH: this.path("bin"),
			HOME: this.path("home"),
			TMPDIR: this.path("tmp"),
			STAND: this.path("stand"),
			STAND_LOG: this.path(LOG),
			NODE_OPTIONS: `--import=${this.path("stand/site.mjs")}`,
		});
		const state = this.read(`${STATE}/watch.json`);
		assert.ok(state !== undefined, `the check left no state file\n${ran.out}${ran.err}`);
		assert.equal(this.read("stand/site-asked"), "asked\n", "one request, to the stand-in");
		return { ran, alert: this.read("stand/alert"), state: JSON.parse(state) as WatchState };
	}

	/**
	 * The watch's first check, which every case starts from: it finds no state file, reads the
	 * access log from its end, so that no line already there is counted, and announces the site,
	 * which does not answer.
	 */
	async firstCheck(): Promise<void> {
		expectCheck(await this.check(), {
			want: 0,
			has: [
				"watch: no state yet: this is the watch's first check",
				`watch: sent through <sandbox>/bin/alert: Songhealth: ${SITE} failing`,
				`checked: 11 ok, 1 failing (site), ${UNJUDGED}; message sent`,
			],
			alert: [
				`Subject: Songhealth: ${SITE} failing\n`,
				`Failing now:\n- ${SITE}: no answer through the proxy (ECONNREFUSED)\n`,
			],
			notAlert: [NOTICE, "Still failing"],
			week: { requests: 0, notices: 0, noticesWhileRunning: 0 },
		});
	}
}

const SITE = "the site through the proxy";
const NOTICE = "the proxy's notice while the application runs";
const ACCESS_LOG = "Songhealth's access log";
/** The checks no case here has judged: no night is due yet, and the host names no backup status. */
const UNJUDGED = "2 not judged (night, offsite)";
/** The journal's last line of a check that found nothing new: the site still does not answer. */
const NOTHING_NEW = `checked: 11 ok, 1 failing (site), ${UNJUDGED}; message not due`;
/**
 * The message and the journal of a check that found one notice answered while the unit ran, among
 * `requests` new lines of which `others` are notices it could not place there.
 */
const announced = (requests = 1, others = 0) => ({
	has: [
		`watch: sent through <sandbox>/bin/alert: Songhealth: ${NOTICE} failing`,
		`checked: 10 ok, 2 failing (site, notice-while-running), ${UNJUDGED}; message sent`,
	],
	alert: [
		`Subject: Songhealth: ${NOTICE} failing\n`,
		`Failing now:\n- ${NOTICE}: 1 notice answered while the application ran, in ${requests} requests since the last check (other notices: ${others})\n`,
		`Still failing, reported before:\n- ${SITE}: no answer through the proxy (ECONNREFUSED) (since `,
	],
});

/** Fails with every way the check is not as wanted, and the run's output. */
function expectCheck(got: Checked, wanted: WantedCheck): void {
	const wrong: string[] = [];
	if ((got.alert === undefined) !== (wanted.alert === undefined))
		wrong.push(got.alert === undefined ? "no message went out" : `a message: ${got.alert}`);
	for (const text of wanted.alert ?? [])
		if (!(got.alert ?? "").includes(text)) wrong.push(`the message lacks: ${text}`);
	for (const text of wanted.notAlert ?? [])
		if ((got.alert ?? "").includes(text)) wrong.push(`the message holds: ${text}`);
	const { requests, notices, noticesWhileRunning } = got.state.week;
	const week = JSON.stringify({ requests, notices, noticesWhileRunning });
	if (week !== JSON.stringify(wanted.week))
		wrong.push(`the week counts ${week}, not ${JSON.stringify(wanted.week)}`);
	expectAsWanted(got.ran, misses(got.ran, wanted, wrong));
}

/** A case on a host of its own, removed whatever the case did. */
async function onHost(steps: (box: WatchBox) => Promise<void>): Promise<void> {
	const box = new WatchBox();
	try {
		await steps(box);
	} finally {
		box.remove();
	}
}

describe(
	"watch.ts: the access log's notices, judged by the units read after them (#631)",
	{
		concurrency: true,
	},
	() => {
		it("starts at the log's end at its first check, then reads only the lines added since, and a line still being written once it is whole", () =>
			onHost(async (box) => {
				box.append(noticeAt(seconds() - 60));
				await box.firstCheck();
				const notice = noticeAt(seconds() - 60);
				box.append(retimed(VISITOR_200, `${seconds()}`, "0.06"));
				box.appendText(notice.slice(0, 200));
				expectCheck(await box.check(), {
					want: 0,
					has: [NOTHING_NEW],
					lacks: ["no state yet", "not Caddy's JSON"],
					week: { requests: 1, notices: 0, noticesWhileRunning: 0 },
				});
				box.appendText(`${notice.slice(200)}\n`);
				expectCheck(await box.check(), {
					want: 0,
					...announced(),
					lacks: ["not Caddy's JSON"],
					week: { requests: 2, notices: 1, noticesWhileRunning: 1 },
				});
			}));

		it("announces a notice inside the unit's active time, the unit active at both readings, and keeps its count", () =>
			onHost(async (box) => {
				await box.firstCheck();
				box.append(noticeAt(seconds() - 60));
				const got = await box.check();
				expectCheck(got, {
					want: 0,
					...announced(),
					week: { requests: 1, notices: 1, noticesWhileRunning: 1 },
				});
				assert.equal(got.state.announced["notice-while-running"]?.code, "answered");
			}));

		it("sends nothing for the same line when the unit, active at the first reading, is stopping at the second since before the notice", () =>
			onHost(async (box) => {
				await box.firstCheck();
				box.append(noticeAt(seconds() - 60));
				const got = await box.check(box.units(), box.units(Math.floor(seconds()) - 120));
				expectCheck(got, {
					want: 0,
					has: [NOTHING_NEW],
					week: { requests: 1, notices: 1, noticesWhileRunning: 0 },
				});
				assert.equal(got.state.announced["notice-while-running"], undefined);
			}));

		it("announces the notice answered before the stop began and counts the one after it with the others, the unit stopping at the second reading", () =>
			onHost(async (box) => {
				await box.firstCheck();
				box.append(noticeAt(seconds() - 60), noticeAt(seconds() - 10));
				const got = await box.check(box.units(), box.units(Math.floor(seconds()) - 30));
				expectCheck(got, {
					want: 0,
					...announced(2, 1),
					week: { requests: 2, notices: 2, noticesWhileRunning: 1 },
				});
			}));

		it("reads the units again only once the lines are read: a notice written at that reading waits for the next check", () =>
			onHost(async (box) => {
				await box.firstCheck();
				box.noticeAtTheSecondReading();
				expectCheck(await box.check(), {
					want: 0,
					has: [NOTHING_NEW],
					week: { requests: 0, notices: 0, noticesWhileRunning: 0 },
				});
				expectCheck(await box.check(), {
					want: 0,
					...announced(),
					week: { requests: 1, notices: 1, noticesWhileRunning: 1 },
				});
			}));

		it("does not judge the check when systemctl fails at the second reading only: what the state held of it stands, and the journal names the reading", () =>
			onHost(async (box) => {
				await box.firstCheck();
				box.append(noticeAt(seconds() - 60));
				const before = await box.check();
				expectCheck(before, {
					want: 0,
					...announced(),
					week: { requests: 1, notices: 1, noticesWhileRunning: 1 },
				});
				box.append(noticeAt(seconds() - 30));
				const got = await box.check(box.units(), null);
				expectCheck(got, {
					want: 0,
					has: [
						"Failed to connect to user scope bus",
						"watch: the units' state: systemctl exited 1",
						`checked: 10 ok, 1 failing (site), 3 not judged (notice-while-running, night, offsite); message not due`,
					],
					week: { requests: 2, notices: 2, noticesWhileRunning: 1 },
				});
				assert.deepEqual(
					got.state.announced["notice-while-running"],
					before.state.announced["notice-while-running"],
				);
				assert.equal(got.state.announced["notice-while-running"]?.code, "answered");
			}));

		it("counts a notice whose time is later than the command's own clock with the others", () =>
			onHost(async (box) => {
				await box.firstCheck();
				box.append(noticeAt(seconds() + AHEAD));
				expectCheck(await box.check(), {
					want: 0,
					has: [NOTHING_NEW],
					week: { requests: 1, notices: 1, noticesWhileRunning: 0 },
				});
			}));

		it("announces a notice written while the check waits for the proxy's lines, just before the second reading", () =>
			onHost(async (box) => {
				await box.firstCheck();
				box.noticeInTheWait();
				expectCheck(await box.check(), {
					want: 0,
					...announced(),
					week: { requests: 1, notices: 1, noticesWhileRunning: 1 },
				});
			}));

		it(`does not judge the check when "${ACCESS_LOG}" fails at the same check`, () =>
			onHost(async (box) => {
				await box.firstCheck();
				const own = OK_200.replace(WATCH_AGENT_IN_PROBE, "songhealth-watch");
				box.append(retimed(own, `${seconds() + AHEAD}`, "0.06"));
				expectCheck(await box.check(), {
					want: 0,
					has: [
						`checked: 9 ok, 2 failing (site, access-log), 3 not judged (notice-while-running, night, offsite); message sent`,
					],
					alert: [
						`Subject: Songhealth: ${ACCESS_LOG} failing\n`,
						`Failing now:\n- ${ACCESS_LOG}: the access log's line of the watch's own request carries no time or duration the watch can read`,
					],
					notAlert: [NOTICE],
					week: { requests: 1, notices: 0, noticesWhileRunning: 0 },
				});
			}));
	},
);
