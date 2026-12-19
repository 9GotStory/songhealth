// The deployment command run whole (#590): `scripts/deployment.ts` with stand-ins for git's
// answers, podman, systemctl and journalctl, as `tests/node/host-commands.helpers.ts` sets them.
// The first part holds #586's cases: what an update, a rollback and a rollback with data say and do
// when a tool answers yes, answers no, or cannot answer. The second holds #592's: a rollback with
// data that does not end well, and the command run on what it left.

import { execFileSync } from "node:child_process";
import { readdirSync, rmdirSync, unlinkSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";

import {
	APP_UNIT,
	CHECKOUT,
	type DeploymentRecord,
	DeploymentBox,
	GIT,
	OLD,
	RECORD,
	STATE,
	type Wanted,
	expectAsWanted,
	hook,
	misses,
	notRoot,
	tool,
	wrap,
} from "./host-commands.helpers.ts";

const ASKED = "[type yes]";

interface Case extends Wanted {
	name: string;
	/** `update`, `rollback` or `rollback --restore`; a rollback starts from an update that passed. */
	args: string;
	prepare?: (box: DeploymentBox) => void;
	/** The application's state after the run; active by default. */
	app?: string;
	/** Whether the command asks its question; a case that must not ask keeps the record as it was. */
	asks?: boolean;
	/** The record's status and migration count after the run. */
	recorded?: [string, number | null];
}

async function deploymentCase(c: Case): Promise<void> {
	const box = new DeploymentBox();
	try {
		if (c.args !== "update") await box.updated();
		c.prepare?.(box);
		const before = box.read(RECORD);
		const ran = await box.run(c.args);
		box.open();
		const out = ran.out + ran.err;
		const extra: string[] = [];
		const app = box.app();
		if (app !== (c.app ?? "active")) extra.push(`application ${app}, not ${c.app ?? "active"}`);
		if (c.asks !== undefined && out.includes(ASKED) !== c.asks)
			extra.push(c.asks ? "did not ask" : "asked");
		const after = box.read(RECORD);
		if (c.asks === false && after !== before) extra.push("the record changed");
		const record = after === undefined ? undefined : (JSON.parse(after) as DeploymentRecord);
		if (record?.previous?.checkout === "" && before !== after)
			extra.push("recorded an empty commit");
		if (c.recorded !== undefined) {
			const got = record && [record.status, record.migrationsApplied];
			if (JSON.stringify(got) !== JSON.stringify(c.recorded))
				extra.push(`record ${JSON.stringify(got)}, not ${JSON.stringify(c.recorded)}`);
		}
		expectAsWanted(ran, misses(ran, c, extra));
	} finally {
		box.remove();
	}
}

const W =
	(name: string, match: string, then?: string, when?: string) =>
	(box: DeploymentBox): void =>
		wrap(box, name, match, then, when);
const both =
	(...steps: ((box: DeploymentBox) => void)[]) =>
	(box: DeploymentBox): void => {
		for (const step of steps) step(box);
	};
const edit =
	(rel: string, change: (value: Record<string, unknown>) => void) =>
	(box: DeploymentBox): void =>
		box.edit(rel, change);
const previous = (checkout: string) => (value: Record<string, unknown>) =>
	Object.assign(value.previous as object, { checkout });

const CO = "the checkout ~/songhealth-checkout";
const FETCH = "fetch the bundle";
const LOAD = "load its Release's archive first";
const START = "systemctl --user start songhealth-app.service";
const NO = { want: 1, asks: false } as const;
const MISSING = "9".repeat(40);

/**
 * The commit the checkout is at in one pack and every other object in another, and the second
 * pack's `.pack`, its `.idx` or the folder of packs closed: git cannot then tell whether the
 * checkout holds the target commit (#586).
 */
function packed(what: "pack" | "idx" | "folder") {
	return (box: DeploymentBox): void => {
		const co = box.path(CHECKOUT);
		const git = (args: string[], input?: string) =>
			execFileSync(GIT, ["-C", co, ...args], {
				env: { PATH: dirname(GIT), HOME: box.top },
				input,
				encoding: "utf8",
			}).trim();
		const pack = `${CHECKOUT}/.git/objects/pack`;
		const head = git(["rev-parse", "HEAD"]);
		const mine = new Set(
			git(["rev-list", "--objects", "--no-walk", head])
				.split("\n")
				.map((line) => line.split(" ")[0]),
		);
		const every = git(["cat-file", "--batch-all-objects", "--batch-check"])
			.split("\n")
			.map((line) => line.split(" ")[0]!);
		const names = [[...mine], every.filter((object) => !mine.has(object))].map((objects) =>
			git(
				["pack-objects", "-q", `${box.path(pack)}/pack`],
				objects.map((object) => `${object}\n`).join(""),
			),
		);
		git(["prune-packed"]);
		for (const file of readdirSync(box.path(pack)))
			if (!names.some((name) => file.includes(name))) unlinkSync(join(box.path(pack), file));
		box.close(what === "folder" ? pack : `${pack}/pack-${names[1]}.${what}`);
	};
}

/**
 * The night's run failed at its take, its record naming the application's state as `appRunning`.
 */
function failedNight(appRunning: boolean | null) {
	return (box: DeploymentBox): void => {
		const result = JSON.stringify({
			time: "2099-01-01T00:00:00.000Z",
			set: "2099-01-01T000000Z",
			result: "failed",
			complete: false,
			failedStep: "take",
			reason: "the backup exited 1",
			appRunning,
		});
		hook(
			box,
			"systemctl",
			"start songhealth-recovery-set.service",
			`echo '${result}' > ${box.path(`${STATE}/nightly-recovery-set.json`)}`,
		);
	};
}

const HEAD = `REFUSED: ${CO}'s own commit could not be read (git rev-parse `;
const PREV = `the previous image ${OLD}`;
const NIGHTQ =
	"REFUSED: whether the nightly Recovery Set runs could not be read (systemctl is-active printed no state and exited 1)";
const APPQ =
	"REFUSED: whether the application runs could not be read (systemctl is-active printed no state and exited 1)";
const IMG = "localhost/songhealth-app:1.1.0";
const STILL_MISSING = `REFUSED: ${CO} does not hold 9999999: fetch the bundle into it first (production-foundation.md §7.9 "Installing it", step 1)`;

const CASES: Case[] = [
	{
		name: "A1 update, every tool answers",
		args: "update",
		want: 0,
		asks: true,
		has: ["done: 1.1.0 runs; the application is active"],
		recorded: ["done", 0],
	},
	{
		name: "A2 rollback, every tool answers",
		args: "rollback",
		want: 0,
		asks: true,
		has: ["done: 1.0.0 runs again"],
		recorded: ["done", 0],
	},
	{
		name: "A3 rollback --restore, every tool answers",
		args: "rollback --restore",
		want: 0,
		asks: true,
		has: ["done: 1.0.0 runs again"],
	},
	...(
		[
			["a", "update"],
			["b", "rollback"],
			["c", "rollback --restore"],
		] as const
	).flatMap(([n, args]): Case[] => [
		{
			name: `B1${n} ${args}, git rev-parse HEAD fails each time`,
			args,
			prepare: W("git", "rev-parse HEAD"),
			has: [`${HEAD}exited 128)`],
			...NO,
		},
		{
			name: `B2${n} ${args}, git rev-parse HEAD fails the first time alone`,
			args,
			prepare: W("git", "rev-parse HEAD", undefined, "n==1"),
			has: [`${HEAD}exited 128)`],
			...NO,
		},
		{
			name: `B3${n} ${args}, git rev-parse HEAD prints nothing`,
			args,
			prepare: W("git", "rev-parse HEAD", "exit 0"),
			has: [`${HEAD}printed no commit)`],
			...NO,
		},
		{
			name: `C1${n} ${args}, git diff fails`,
			args,
			prepare: W("git", "diff --name-only"),
			has: [`REFUSED: what changes in ${CO} between `, "could not be read (git diff exited 128)"],
			...NO,
		},
		{
			name: `D1${n} ${args}, git cat-file fails`,
			args,
			prepare: W("git", "cat-file"),
			has: [`REFUSED: whether ${CO} holds `, "could not be told (git cat-file exited 128)"],
			lacks: [FETCH, "does not hold"],
			...NO,
		},
		{
			name: `J1${n} ${args}, git status fails`,
			args,
			prepare: W("git", "status"),
			has: [`REFUSED: the changes in ${CO} could not be read (git status exited 128)`],
			lacks: ["has uncommitted changes"],
			...NO,
		},
		{
			name: `J2${n} ${args}, a file changed`,
			args,
			prepare: (box) => box.write(`${CHECKOUT}/x`, "x"),
			has: [`REFUSED: ${CO} has uncommitted changes: x`],
			...NO,
		},
	]),
	{
		name: "B4 update, git rev-parse HEAD fails after the checkout",
		args: "update",
		prepare: W("git", "rev-parse HEAD", undefined, "n>1"),
		want: 3,
		app: "inactive",
		asks: true,
		has: ["checkout FAILED: the checkout's commit could not be read (git rev-parse exited 128)"],
		lacks: ["is not at"],
		recorded: ["failed", 0],
	},
	{
		name: "D2a update, the commit really missing",
		args: "update",
		prepare: edit("release/record.json", (v) => (v.deploymentConfigCommit = MISSING)),
		has: [STILL_MISSING],
		lacks: ["could not be"],
		...NO,
	},
	{
		name: "D2b rollback, the commit really missing",
		args: "rollback",
		prepare: edit(RECORD, previous(MISSING)),
		has: [STILL_MISSING],
		lacks: ["could not be"],
		...NO,
	},
	...(
		[
			["a", "update"],
			["b", "rollback"],
		] as const
	).flatMap(([n, args]): Case[] => [
		...(["pack", "idx"] as const).map((what, k): Case => ({
			name: `D${k + 3}${n} ${args}, the commit's .${what} closed`,
			args,
			prepare: packed(what),
			has: [`REFUSED: whether ${CO} holds `, `.${what} cannot be read (EACCES)`],
			lacks: [FETCH, "does not hold"],
			...NO,
		})),
		{
			name: `D5${n} ${args}, the folder of packs closed`,
			args,
			prepare: packed("folder"),
			has: ["could not be "],
			lacks: [FETCH, "does not hold"],
			...NO,
		},
	]),
	...(
		[
			["a", "rollback"],
			["b", "rollback --restore"],
		] as const
	).flatMap(([n, args]): Case[] => [
		{
			name: `E1${n} ${args}, the record's previous commit empty`,
			args,
			prepare: edit(RECORD, previous("")),
			has: [
				"REFUSED: the deployment's record ~/.local/state/songhealth/deployment.json names no commit to go back to",
			],
			lacks: [FETCH, "does not hold"],
			...NO,
		},
		{
			name: `F1${n} ${args}, podman image exists exits 125`,
			args,
			prepare: W("podman", "image exists", "exit 125"),
			has: [
				`REFUSED: whether ${PREV} is in the host's storage could not be told (podman image exists exited 125)`,
			],
			lacks: [LOAD, "is not in the host's storage"],
			...NO,
		},
		{
			name: `F2${n} ${args}, podman image exists exits 1`,
			args,
			prepare: W("podman", "image exists", "exit 1"),
			has: [
				`REFUSED: ${PREV} is not in the host's storage: load its Release's archive first (production-foundation.md §4.7 step 3)`,
			],
			lacks: ["could not be told"],
			...NO,
		},
	]),
	{
		name: "F3 rollback, podman image exists is killed",
		args: "rollback",
		prepare: W("podman", "image exists", "kill -KILL $$"),
		has: ["could not be told (podman image exists was ended by SIGKILL)"],
		lacks: [LOAD],
		...NO,
	},
	{
		name: "F4 rollback, podman cannot start",
		args: "rollback",
		prepare: (box) => box.close("bin/podman", 0o600),
		has: ["could not be told (podman image exists could not run (EACCES))"],
		lacks: [LOAD],
		...NO,
	},
	{
		name: "G1 update, systemctl prints nothing for the application",
		args: "update",
		prepare: W("systemctl", "is-active songhealth-app", "exit 1"),
		has: [APPQ],
		lacks: [START, "is not running", NIGHTQ],
		...NO,
	},
	{
		name: "G2a update, systemctl prints nothing for the night",
		args: "update",
		prepare: W("systemctl", "is-active songhealth-recovery-set", "exit 1"),
		has: [NIGHTQ],
		lacks: [START, APPQ],
		...NO,
	},
	{
		name: "G2b rollback, systemctl prints nothing for the night",
		args: "rollback",
		prepare: W("systemctl", "is-active songhealth-recovery-set", "exit 1"),
		has: [NIGHTQ],
		...NO,
	},
	{
		name: "G3 update, the night's state unread once the yes is typed",
		args: "update",
		prepare: W("systemctl", "is-active songhealth-recovery-set", "exit 1", "n>1"),
		want: 1,
		asks: true,
		has: [`approve FAILED: ${NIGHTQ.slice(9)}`, "nothing that runs changed"],
	},
	{
		name: "G4 update, the application's state unread at the end",
		args: "update",
		prepare: W("systemctl", "is-active songhealth-app", "exit 1", "n>1"),
		want: 0,
		asks: true,
		has: [
			"done: 1.1.0 runs; the application's state could not be read (systemctl is-active printed no state and exited 1)",
		],
		lacks: ["is unknown"],
	},
	{
		name: "G5 update, the application really stopped",
		args: "update",
		prepare: (box) => box.write("stand/app", "inactive"),
		app: "inactive",
		has: [
			"REFUSED: the application is not running (inactive): an update first takes a Recovery Set",
			START,
		],
		lacks: ["could not be read"],
		...NO,
	},
	{
		name: "G6 update, the night's service runs",
		args: "update",
		prepare: W("systemctl", "is-active songhealth-recovery-set", "echo active; exit 0"),
		has: ["REFUSED: the nightly Recovery Set is running: an update never overlaps it"],
		lacks: ["could not be read"],
		...NO,
	},
	{
		name: "G7 update, the night's state unread and its lock held",
		args: "update",
		prepare: both(W("systemctl", "is-active songhealth-recovery-set", "exit 1"), (box) =>
			box.write(`${STATE}/nightly-recovery-set.lock`, String(process.pid)),
		),
		has: ["REFUSED: the nightly Recovery Set is running: an update never overlaps it"],
		...NO,
	},
	{
		name: "H1 update, podman image inspect fails after the load",
		args: "update",
		prepare: W("podman", "image inspect", "exit 125"),
		want: 1,
		asks: true,
		has: [
			`load FAILED: the loaded image ${IMG} could not be read (podman image inspect exited 125)`,
			"nothing that runs changed",
		],
		lacks: ["the archive loaded no"],
	},
	{
		name: "H2 update, the archive loaded no such image",
		args: "update",
		prepare: both(W("podman", "image exists", "exit 1"), W("podman", "image inspect", "exit 125")),
		want: 1,
		asks: true,
		has: [`load FAILED: the archive loaded no ${IMG}`],
		lacks: ["could not be"],
	},
	{
		name: "H3 update, podman image exists fails after the load",
		args: "update",
		prepare: W("podman", "image exists", "exit 125"),
		want: 1,
		asks: true,
		has: [
			`load FAILED: the loaded image ${IMG} could not be read (podman image exists exited 125)`,
		],
		lacks: ["the archive loaded no"],
	},
	{
		name: "H4 update, another digest loaded",
		args: "update",
		prepare: W("podman", "image inspect", `echo sha256:${"e".repeat(64)}; exit 0`),
		want: 1,
		asks: true,
		has: [`load FAILED: loaded, ${IMG} reads sha256:eeee`],
	},
	{
		name: "I1 update, journalctl fails after the start",
		args: "update",
		prepare: W("journalctl", "", "exit 1"),
		want: 3,
		asks: true,
		has: [
			"start FAILED: the startup gate's lines could not be read (journalctl exited 1)",
			"migrations applied by the start: not read",
		],
		lacks: ["shows no PASS", "did not pass"],
		recorded: ["failed", null],
	},
	{
		name: "I2 update, the journal without the gate's PASS",
		args: "update",
		prepare: W("journalctl", "", "echo Started; exit 0"),
		want: 3,
		asks: true,
		has: [
			"start FAILED: the journal shows no PASS of the startup gate since the start",
			"the startup gate did not pass; migrations applied by the start: 0",
		],
		lacks: ["could not be read"],
		recorded: ["failed", 0],
	},
	{
		name: "I3 update, the start and journalctl fail",
		args: "update",
		prepare: both(W("journalctl", "", "exit 1"), W("systemctl", "start songhealth-app", "exit 1")),
		want: 3,
		asks: true,
		app: "inactive",
		has: ["start FAILED: systemctl start exited 1", "the startup gate's lines could not be read"],
		lacks: ["did not pass"],
		recorded: ["failed", null],
	},
	{
		name: "I4 update, the journal empty",
		args: "update",
		prepare: W("journalctl", "", "exit 0"),
		want: 3,
		asks: true,
		has: [
			"start FAILED: the startup gate's lines could not be read (the journal holds no line since the start)",
			"migrations applied by the start: not read",
		],
		lacks: ["shows no PASS", "did not pass"],
		recorded: ["failed", null],
	},
	{
		name: "I5 rollback, the journal empty",
		args: "rollback",
		prepare: W("journalctl", "", "exit 0"),
		want: 3,
		asks: true,
		has: [
			"start FAILED: the startup gate's lines could not be read (the journal holds no line since the start)",
			"migrations applied by the start: not read",
		],
		lacks: ["shows no PASS", "did not pass"],
	},
	{
		name: "K1 update, podman images fails",
		args: "update",
		prepare: W("podman", "images --format", "exit 125"),
		has: [
			"REFUSED: the images to remove after the update could not be listed (podman images exited 125)",
		],
		...NO,
	},
	{
		name: "K2 update, podman images fails at the images step",
		args: "update",
		prepare: W("podman", "images --format", "exit 125", "n>1"),
		want: 4,
		asks: true,
		has: ["images FAILED: podman images exited 125"],
	},
	...(
		[
			["a", null, "the application's state could not be read"],
			["b", true, "the application runs"],
			["c", false, "the application is not running"],
		] as const
	).map(([n, appRunning, words]): Case => ({
		name: `M1${n} update, the night failed with appRunning ${appRunning}`,
		args: "update",
		prepare: failedNight(appRunning),
		want: 1,
		asks: true,
		has: [`failed at take (the backup exited 1); ${words}\n`],
	})),
];

// The account the cases run as, in the run's log: CI's runner must not be root (#590).
it("runs as an account other than root, which the mode cases need", (t) => {
	t.diagnostic(`the account's uid: ${process.getuid?.()}`);
	notRoot();
});

describe("deployment.ts when a tool answers yes, answers no, or cannot answer (#586)", () => {
	for (const c of CASES) it(c.name, () => deploymentCase(c));
});

// ---- #592: a rollback with data that does not end well, and the command run on what it left

/** One run of a #592 case and what it must leave. */
interface Step extends Wanted {
	args: string;
	fail?: string;
	asked: boolean;
	app: string;
	/**
	 * The record's action, status, `restoreUnfinished` (undefined when absent) and migration count.
	 */
	record: [string, string, boolean | undefined, number | null];
	/** Whether the previous Release's restore asked its question. */
	restoreAsked: boolean;
	/** The run called no tool. */
	noCalls?: boolean;
}

async function runStep(box: DeploymentBox, step: Step): Promise<void> {
	box.forget();
	const ran = await box.run(step.args, { answer: "yes\nyes\nyes", fail: step.fail });
	const s = box.state<DeploymentRecord>("deployment.json")!;
	const got = [s.action, s.status, s.restoreUnfinished, s.migrationsApplied];
	const extra: string[] = [];
	if (JSON.stringify(got) !== JSON.stringify(step.record))
		extra.push(`record ${JSON.stringify(got)}, not ${JSON.stringify(step.record)}`);
	if (ran.out.includes(ASKED) !== step.asked) extra.push(step.asked ? "did not ask" : "asked");
	if (box.app() !== step.app) extra.push(`application ${box.app()}, not ${step.app}`);
	if (ran.out.includes("restore asks") !== step.restoreAsked)
		extra.push(step.restoreAsked ? "the restore did not ask" : "the restore asked");
	if (step.noCalls && box.calls().length > 0) extra.push(`calls: ${box.calls().join("; ")}`);
	expectAsWanted(
		ran,
		misses(
			ran,
			step,
			extra.map((miss) => `${step.args}: ${miss}`),
		),
	);
}

const PARTIAL = `${STATE}/deployment.json.partial`;
const WAY_DATA = "The way back is node scripts/deployment.ts rollback --restore (";
const WAY_PLAIN = "The way back is node scripts/deployment.ts rollback (";
const UNFINISHED =
	"REFUSED: the last rollback's restore began and is not recorded as passed, so the database may be empty or partial: roll back with data (node scripts/deployment.ts rollback --restore)";
const DONE = "done: 1.0.0 runs again; the application is active";
const NOTHING_BACK =
	"REFUSED: the deployment records no Release before 1.0.0: a rollback goes back once";
const DATA = "rollback --restore";
/** A rollback refused after one that ended well: the record names no Release to go back to. */
const nothingBack = (args: string): Step => ({
	args,
	want: 1,
	asked: false,
	app: "active",
	record: ["rollback", "done", false, 0],
	restoreAsked: false,
	noCalls: true,
	has: [NOTHING_BACK],
});

/**
 * The plain rollback refused on what a restore that did not pass left, and the one with data after.
 */
const refusedThenData = (status: string, app: string): Step[] => [
	{
		args: "rollback",
		want: 1,
		asked: false,
		app,
		record: ["rollback", status, true, 0],
		restoreAsked: false,
		noCalls: true,
		has: [UNFINISHED],
	},
	{
		args: DATA,
		want: 0,
		asked: true,
		app: "active",
		record: ["rollback", "done", false, 0],
		restoreAsked: true,
		has: [DONE],
	},
];
const plainPasses: Step = {
	args: "rollback",
	want: 0,
	asked: true,
	app: "active",
	record: ["rollback", "done", false, 0],
	restoreAsked: false,
	has: [DONE],
};
const restoreFails = (code: number): Step => ({
	args: DATA,
	fail: `restore-${code}`,
	want: 3,
	asked: true,
	app: "inactive",
	record: ["rollback", "failed", true, 0],
	restoreAsked: false,
	has: ["restore FAILED: ", `/scripts/recovery-set.ts exited ${code}`, WAY_DATA],
	lacks: [WAY_PLAIN],
});
const killed = (signal: string): Step => ({
	args: DATA,
	fail: signal === "SIGKILL" ? "kill-parent" : "term-parent",
	want: signal,
	asked: true,
	app: "inactive",
	record: ["rollback", "started", true, 0],
	restoreAsked: false,
});
const mkdirPartial = (box: DeploymentBox) => `${tool("mkdir")} ${box.path(PARTIAL)}`;
const rmdirPartial = (box: DeploymentBox) => `${tool("rmdir")} ${box.path(PARTIAL)}`;
const notAfter = "could not be written after the restore, which passed (EISDIR)";
const atTheEnd = "could not be written at the end (EISDIR)";

/** Between two steps: a step that changes the sandbox, such as a hook, or that takes one away. */
type Between = (box: DeploymentBox, undo: (() => void)[]) => void;

const AFTER_592: { name: string; steps: (Step | Between)[] }[] = [
	{
		name: "K1 the restore fails, exit 1",
		steps: [restoreFails(1), ...refusedThenData("failed", "inactive")],
	},
	{
		name: "K2 the restore fails, exit 3",
		steps: [restoreFails(3), ...refusedThenData("failed", "inactive")],
	},
	{
		name: "K3 the run is killed during the restore (SIGKILL)",
		steps: [killed("SIGKILL"), ...refusedThenData("started", "inactive")],
	},
	{
		name: "K4 the run is stopped during the restore (SIGTERM, as its unit's stop)",
		steps: [killed("SIGTERM"), ...refusedThenData("started", "inactive")],
	},
	{
		name: "K5 the restore passes, the start fails",
		steps: [
			{
				args: DATA,
				fail: "start",
				want: 3,
				asked: true,
				app: "failed",
				record: ["rollback", "failed", false, 0],
				restoreAsked: true,
				has: ["start FAILED: systemctl start exited 1", WAY_PLAIN],
				lacks: [WAY_DATA],
			},
			plainPasses,
		],
	},
	{
		name: "K6 the record cannot be written before the restore, nor at the end",
		steps: [
			(box, undo) => undo.push(hook(box, "systemctl", "stop songhealth-app", mkdirPartial(box))),
			{
				args: DATA,
				want: 3,
				asked: true,
				app: "inactive",
				record: ["rollback", "started", false, 0],
				restoreAsked: false,
				has: [
					"could not be written before the restore (EISDIR)",
					"the restore did not start",
					WAY_PLAIN,
					atTheEnd,
					'it still says "started"',
				],
				lacks: [WAY_DATA],
			},
			plainPasses,
		],
	},
	{
		name: "K7 the restore passes, the record cannot be lowered, the start fails, the record can be closed",
		steps: [
			(box, undo) => undo.push(hook(box, "systemctl", "start songhealth-app", rmdirPartial(box))),
			{
				args: DATA,
				fail: "start,block-after",
				want: 3,
				asked: true,
				app: "failed",
				record: ["rollback", "failed", true, 0],
				restoreAsked: true,
				has: [notAfter, "start FAILED: systemctl start exited 1", WAY_DATA],
				lacks: [WAY_PLAIN],
			},
			...refusedThenData("failed", "failed"),
		],
	},
	{
		name: "K8 the restore passes, the record cannot be lowered, every later step passes",
		steps: [
			(box, undo) => undo.push(hook(box, "systemctl", "start songhealth-app", rmdirPartial(box))),
			{
				args: DATA,
				fail: "block-after",
				want: 0,
				asked: true,
				app: "active",
				record: ["rollback", "done", false, 0],
				restoreAsked: true,
				has: [notAfter, DONE],
			},
			nothingBack("rollback"),
			nothingBack(DATA),
		],
	},
	{
		name: "K9 as K8, and the record cannot be closed either",
		steps: [
			{
				args: DATA,
				fail: "block-after",
				want: 3,
				asked: true,
				app: "active",
				record: ["rollback", "started", true, 0],
				restoreAsked: true,
				has: [notAfter, DONE, atTheEnd],
			},
			...refusedThenData("started", "active"),
		],
	},
	{
		name: "K10 a plain rollback whose start fails",
		steps: [
			{
				args: "rollback",
				fail: "start",
				want: 3,
				asked: true,
				app: "failed",
				record: ["rollback", "failed", false, 0],
				restoreAsked: false,
				has: ["start FAILED: systemctl start exited 1", WAY_PLAIN],
				lacks: [WAY_DATA],
			},
			plainPasses,
		],
	},
	{
		name: "K11 a failed rollback's record written before #592",
		steps: [
			(box) =>
				box.edit(RECORD, (s) => {
					Object.assign(s, { action: "rollback", status: "failed" });
					delete s.restoreUnfinished;
				}),
			{
				args: "rollback",
				want: 1,
				asked: false,
				app: "active",
				record: ["rollback", "failed", undefined, 0],
				restoreAsked: false,
				noCalls: true,
				has: [
					"REFUSED: the record does not say whether the last rollback's restore passed, so the database may be empty or partial: roll back with data (node scripts/deployment.ts rollback --restore)",
				],
			},
			{
				args: DATA,
				want: 0,
				asked: true,
				app: "active",
				record: ["rollback", "done", false, 0],
				restoreAsked: true,
				has: [DONE],
			},
		],
	},
	{
		name: "K12 an update's record written before #592",
		steps: [(box) => box.edit(RECORD, (s) => delete s.restoreUnfinished), plainPasses],
	},
	{
		name: "K13 the restore fails, then a second rollback with data whose install fails before its restore",
		steps: [
			restoreFails(1),
			(box, undo) => {
				notRoot();
				undo.push(
					hook(box, "systemctl", "stop songhealth-app", `${tool("chmod")} 0 ${box.path(APP_UNIT)}`),
				);
			},
			{
				args: DATA,
				want: 3,
				asked: true,
				app: "inactive",
				record: ["rollback", "failed", true, 0],
				restoreAsked: false,
				has: [
					"install FAILED: <sandbox>/home/.config/containers/systemd/songhealth-app.container cannot be read (EACCES)",
					WAY_DATA,
				],
				lacks: [WAY_PLAIN],
			},
			(box) => box.open(),
			...refusedThenData("failed", "inactive"),
		],
	},
	{
		name: "K14 the update applied 2 migrations; the restore passes, then the start fails",
		steps: [
			(box) => box.edit(RECORD, (s) => (s.migrationsApplied = 2)),
			{
				args: DATA,
				fail: "start",
				want: 3,
				asked: true,
				app: "failed",
				record: ["rollback", "failed", false, 0],
				restoreAsked: true,
				has: ["start FAILED: systemctl start exited 1", WAY_PLAIN],
				lacks: [WAY_DATA],
			},
			plainPasses,
		],
	},
	{
		name: "K15 the restore fails, then an update",
		steps: [
			restoreFails(1),
			{
				args: "update",
				want: 1,
				asked: false,
				app: "inactive",
				record: ["rollback", "failed", true, 0],
				restoreAsked: false,
				noCalls: true,
				has: [
					"REFUSED: the last rollback, to 1.0.0 at ",
					"ended failed: finish it with a rollback first (node scripts/deployment.ts rollback --restore)",
				],
				lacks: ["start it (systemctl --user start songhealth-app.service)"],
			},
		],
	},
];

/**
 * A #592 case: the update, then each step in turn. After each run, the hooks set before it are
 * taken away and a folder left where the record is written is removed, so that the next run reads
 * the record the last one left.
 */
async function caseAfter592(steps: (Step | Between)[]): Promise<void> {
	const box = new DeploymentBox({ units: false });
	const undo: (() => void)[] = [];
	try {
		await box.updated();
		for (const step of steps) {
			if (typeof step === "function") {
				step(box, undo);
				continue;
			}
			await runStep(box, step);
			for (const back of undo.splice(0)) back();
			if (existsSync(box.path(PARTIAL))) rmdirSync(box.path(PARTIAL));
		}
	} finally {
		box.remove();
	}
}

describe("deployment.ts after a rollback with data that did not end well (#592)", () => {
	for (const c of AFTER_592) it(c.name, () => caseAfter592(c.steps));
});
