// The nightly Recovery Set run whole (#590; #586's cases): `scripts/nightly-recovery-set.ts` of a
// copy of `scripts/`, its take a stub that writes a set's three files and keeps the exit status it
// is given, with stand-ins for systemctl and podman (`tests/node/host-commands.helpers.ts`). Each
// case reads the run's exit status and result, the alert it sent, and whether it stopped the
// application.

import { cpSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { DATABASE_FILE, MANIFEST_FILE, MEDIA_FILE } from "../../scripts/recovery-set/plan.ts";
import {
	DeploymentBox,
	ROOT,
	expectAsWanted,
	misses,
	tool,
	wrap,
} from "./host-commands.helpers.ts";

interface Night {
	name: string;
	/** The take exits 1 after writing the set's files. */
	takeFails?: boolean;
	prepare?: (box: DeploymentBox) => void;
	want: number;
	/** The result's `result` and `appRunning`. */
	result: string;
	running: boolean | null;
	/** Words the alert holds; undefined: no alert is sent. */
	alert?: string[];
	/** Words the alert lacks. */
	notAlert?: string[];
	has?: string[];
	/** Whether the run stopped the application; it does unless it refused first. */
	stopped?: boolean;
}

async function nightCase(c: Night): Promise<void> {
	const box = new DeploymentBox();
	try {
		const root = box.path("root");
		cpSync(join(ROOT, "scripts"), join(root, "scripts"), { recursive: true });
		box.write("root/package.json", '{"type":"module"}');
		const files = JSON.stringify([DATABASE_FILE, MEDIA_FILE, MANIFEST_FILE]);
		box.write(
			"root/scripts/recovery-set.ts",
			`import { writeFileSync } from 'node:fs';
const [c, , d] = process.argv.slice(2);
if (c === 'backup') for (const f of ${files}) writeFileSync(\`\${d}/\${f}\`, 'x');
${c.takeFails ? "if (c === 'backup') process.exitCode = 1;" : ""}`,
		);
		box.script("bin/alert", `${tool("cat")} > "$STAND/alert-body"`);
		box.write(
			"home/.config/songhealth/host.env",
			`SONGHEALTH_ALERT_COMMAND=${box.path("bin/alert")}\n`,
		);
		c.prepare?.(box);
		const ran = await box.run("", { root, script: "nightly-recovery-set.ts", answer: null });
		const got = box.state<{ result: string; appRunning: boolean | null }>(
			"nightly-recovery-set.json",
		);
		const extra: string[] = [];
		if (got?.result !== c.result || got.appRunning !== c.running)
			extra.push(
				`result ${JSON.stringify([got?.result, got?.appRunning])}, not ${JSON.stringify([c.result, c.running])}`,
			);
		const sent = box.read("stand/alert-body");
		if ((sent === undefined) !== (c.alert === undefined))
			extra.push(sent === undefined ? "no alert" : "an alert");
		for (const text of c.alert ?? [])
			if (!(sent ?? "").includes(text)) extra.push(`the alert lacks: ${text}`);
		for (const text of c.notAlert ?? [])
			if ((sent ?? "").includes(text)) extra.push(`the alert holds: ${text}`);
		const stopped = box.calls().some((call) => call.startsWith("systemctl stop"));
		if (stopped !== (c.stopped ?? true)) extra.push(`stopped: ${stopped}`);
		expectAsWanted(ran, misses(ran, { want: c.want, has: c.has }, extra));
	} finally {
		box.remove();
	}
}

const Q = "is-active songhealth-app";
const UNREAD = "The application's state could not be read";
const RUNS = "The application is running again";
const NOT = "The application is NOT running";
const atTheEnd = (then: string) => (box: DeploymentBox) => wrap(box, "systemctl", Q, then, "n>1");
const atTheStart = (then: string) => (box: DeploymentBox) => wrap(box, "systemctl", Q, then);

const NIGHTS: Night[] = [
	{ name: "N1 every step passes", want: 0, result: "ok", running: true },
	{
		name: "N2 every step passes, the state unread at the end",
		prepare: atTheEnd("exit 1"),
		want: 0,
		result: "ok",
		running: null,
		has: [
			"the application's state could not be read (systemctl is-active printed no state and exited 1)",
			"ok: the set ",
		],
	},
	{
		name: "N3 the take fails, the state unread at the end",
		takeFails: true,
		prepare: atTheEnd("exit 1"),
		want: 1,
		result: "failed",
		running: null,
		alert: [UNREAD, "the backup exited 1"],
		notAlert: [RUNS, NOT],
	},
	{
		name: "N4 the take fails, the application runs again",
		takeFails: true,
		want: 1,
		result: "failed",
		running: true,
		alert: [RUNS],
		notAlert: [UNREAD],
	},
	{
		name: "N5 the take fails, the application does not run at the end",
		takeFails: true,
		prepare: atTheEnd("echo inactive; exit 3"),
		want: 1,
		result: "failed",
		running: false,
		alert: [NOT],
		notAlert: [UNREAD],
	},
	{
		name: "N6 the state unread before the stop",
		prepare: atTheStart("exit 1"),
		want: 1,
		result: "refused",
		running: null,
		stopped: false,
		alert: [
			"the application's state could not be read (systemctl is-active printed no state and exited 1): no Recovery Set tonight",
			UNREAD,
		],
		notAlert: [RUNS, NOT, "is not running"],
	},
	{
		name: "N7 the application not running before the stop",
		prepare: atTheStart("echo inactive; exit 3"),
		want: 1,
		result: "refused",
		running: false,
		stopped: false,
		alert: [
			"the application is not running (inactive): no Recovery Set tonight, and the run leaves it as it is",
			NOT,
		],
		notAlert: [UNREAD],
	},
	{
		name: "N8 systemctl is killed at the end, the take failed",
		takeFails: true,
		prepare: atTheEnd("kill -KILL $$"),
		want: 1,
		result: "failed",
		running: null,
		alert: [UNREAD],
		notAlert: [RUNS, NOT],
		has: ["systemctl is-active printed no state and was ended by SIGKILL"],
	},
];

describe("nightly-recovery-set.ts when systemctl answers yes, answers no, or cannot answer (#586)", () => {
	for (const c of NIGHTS) it(c.name, () => nightCase(c));
});
