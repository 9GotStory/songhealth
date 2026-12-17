// The deployment (#463; spec #450 "Releases"): what an update and a rollback refuse, the order of
// their steps, what each step's reads must show, and which images stay. The planning module is
// scripts/deployment/plan.ts; scripts/deployment.ts runs it on the host as the Deployment account.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { readFileSync } from "node:fs";

import {
	approved,
	checksumFailures,
	deployChanges,
	digestFailures,
	exitStatus,
	gateOutcome,
	imagePlan,
	installPlan,
	nextStep,
	nightRefusal,
	parseArgs,
	parseState,
	pinnedOf,
	preUpdateSet,
	rolledBack,
	rollbackRefusals,
	rollingBack,
	rollbackSteps,
	setRestored,
	startedUpdate,
	UPDATE_STEPS,
	updateRefusals,
	wayBack,
	type DeploymentState,
	type InstallPlan,
	type RollbackFacts,
	type UpdateFacts,
} from "../../scripts/deployment/plan.ts";
import type { ReleaseRecord } from "../../scripts/release/plan.ts";

const RC1_PIN =
	"localhost/songhealth-app:1.0.0-rc.1@sha256:316d4f748127ad1314d48190b7e2baaac3063a3eaecdad6678b9076138eca1c7";

/** A pinned record of a later candidate, in the form `release.ts pinned` writes it. */
const RECORD: ReleaseRecord = {
	version: "1.0.0-rc.2",
	buildCommit: "a".repeat(40),
	image: "localhost/songhealth-app:1.0.0-rc.2",
	digest: `sha256:${"b".repeat(64)}`,
	archive: {
		file: "songhealth-app-1.0.0-rc.2.oci.tar",
		sha256: "c".repeat(64),
		bytes: 861_600_000,
	},
	tag: null,
	cutAt: "2026-11-29T08:00:00Z",
	deploymentConfigCommit: "d".repeat(40),
};

const RC2_PIN = `${RECORD.image}@${RECORD.digest}`;

/** An install that finds every unit as the checkout holds it. */
const NOTHING: InstallPlan = { copy: [], notInstalled: [], unreadable: [] };

/**
 * A clean checkout that holds the commit asked for, and no change under deploy/ between the two.
 */
const CHECKOUT: UpdateFacts["checkout"] = {
	changes: [],
	commit: "9408599c6".padEnd(40, "0"),
	hasCommit: true,
	diff: [],
};

/** The Internal Test CA's certificate on the rehearsal machine (scripts/rehearsal/stand-in.sh). */
const TEST_CA = "/usr/local/share/songhealth-test-ca.crt";

/**
 * The variable's values, unset included, beside a host without the file, as Production is, and the
 * one value that names it: no refusal.
 */
const TRUSTED: UpdateFacts["testCa"][] = [
	{ there: false, named: undefined },
	{ there: false, named: "/etc/ssl/other.crt" },
	{ there: false, named: TEST_CA },
	{ there: true, named: TEST_CA },
];

/** The file is there and the variable does not name it, with the words the refusal has for each. */
const UNTRUSTED: [named: string | undefined, says: string][] = [
	[undefined, "is not set"],
	["", "is not set"],
	["/etc/ssl/other.crt", "names another file"],
	[`${TEST_CA}.old`, "names another file"],
];

/** The refusal's line, which ends in the command to run (production-foundation.md §7.12). */
const untrusted = (says: string, command: string) =>
	`this machine has the Internal Test CA's file ${TEST_CA}, and NODE_EXTRA_CA_CERTS ${says}: the site step would not trust the proxy's certificate. Run it in this form (production-foundation.md §7.12): systemd-run --user --pipe --wait --collect --same-dir --unit=songhealth-operator-run --setenv=NODE_EXTRA_CA_CERTS=${TEST_CA} ~/.local/bin/node scripts/deployment.ts ${command}`;

/** An update every check before the approval admits, at 10:00 Asia/Bangkok. */
const READY: UpdateFacts = {
	record: RECORD,
	folder: "/home/songhealth/releases/1.0.0-rc.2",
	folderFiles: ["record.json", RECORD.archive.file, `${RECORD.archive.file}.sha256`],
	installedPin: RC1_PIN,
	install: NOTHING,
	environment: undefined,
	testCa: { there: false, named: undefined },
	targetPin: RC2_PIN,
	checkout: CHECKOUT,
	nightRunning: false,
	appState: "active",
	images: [],
	now: new Date("2026-11-29T03:00:00Z"),
	state: "none",
};

/** The checkout's commit before the update: the rehearsal machine's (#463 probe 1). */
const BEFORE = "9408599c6".padEnd(40, "0");

/**
 * Two installed units the Deployment account cannot read, in the words deployment.ts gives them.
 */
const UNREADABLE = [
	{
		path: "deploy/quadlet/songhealth-db.container",
		error:
			"/home/songhealth/.config/containers/systemd/songhealth-db.container cannot be read (EACCES): at readText",
	},
	{
		path: "deploy/systemd/songhealth-watch.service",
		error:
			"/home/songhealth/.config/systemd/user/songhealth-watch.service cannot be read (EISDIR): at readText",
	},
];
/** The installed application unit, when it is one of them. */
const APP_UNREADABLE = {
	path: "deploy/quadlet/songhealth-app.container",
	error:
		"/home/songhealth/.config/containers/systemd/songhealth-app.container cannot be read (EACCES): at readText",
};

/** What the update from rc.1 to rc.2 records once it has taken its set. */
const UPDATING: DeploymentState = {
	time: "2026-11-29T08:10:00.000Z",
	action: "update",
	status: "started",
	current: { version: "1.0.0-rc.2", image: RC2_PIN, checkout: "d".repeat(40) },
	previous: { version: "1.0.0-rc.1", image: RC1_PIN, checkout: BEFORE },
	preUpdateSet: "2026-11-29T081001Z",
	migrationsApplied: null,
	restoreUnfinished: false,
};

/** The same update once it ended well, its start having applied no migration. */
const UPDATED: DeploymentState = { ...UPDATING, status: "done", migrationsApplied: 0 };

/** When a rollback of that update began. */
const BACK = new Date("2026-11-29T08:30:00.000Z");

/** The same record as a Release before #592 wrote it, with no word of a restore. */
function before592(state: DeploymentState): DeploymentState {
	const { restoreUnfinished: _, ...rest } = state;
	return rest;
}

/** A rollback's record once its restore began (true) or passed (false). */
function restored(status: "started" | "failed", restoreUnfinished: boolean): DeploymentState {
	return { ...rollingBack(UPDATED, BACK), status, restoreUnfinished };
}

describe("the command line", () => {
	it("takes update with a Release's folder, rollback, and rollback --restore", () => {
		assert.deepEqual(parseArgs(["update", "/home/songhealth/releases/1.0.0-rc.2"]), {
			command: "update",
			folder: "/home/songhealth/releases/1.0.0-rc.2",
		});
		assert.deepEqual(parseArgs(["rollback"]), { command: "rollback", restore: false });
		assert.deepEqual(parseArgs(["rollback", "--restore"]), { command: "rollback", restore: true });
	});

	it("refuses anything else", () => {
		for (const argv of [
			[],
			["update"],
			["update", "a", "b"],
			["rollback", "--restore", "x"],
			["rollback", "--data"],
			["install", "x"],
		])
			assert.ok("error" in parseArgs(argv), argv.join(" "));
	});
});

describe("what an update refuses before it asks for the Operator's approval", () => {
	it("admits a pinned record whose folder is whole, over another image, from a clean checkout that holds its commit", () => {
		assert.deepEqual(updateRefusals(READY), []);
	});

	it("refuses a record that recordFailures refuses, naming what is wrong", () => {
		assert.deepEqual(updateRefusals({ ...READY, record: { ...RECORD, digest: "sha256:short" } }), [
			"the record's digest sha256:short is not a sha256 digest",
		]);
	});

	it("refuses a record not pinned yet", () => {
		assert.deepEqual(
			updateRefusals({ ...READY, record: { ...RECORD, deploymentConfigCommit: null } }),
			[
				"1.0.0-rc.2's record names no deployment-configuration commit: pin it first (node scripts/release.ts pin, then pinned; production-foundation.md §7.7)",
			],
		);
	});

	it("refuses a folder without the archive, or without its .sha256", () => {
		assert.deepEqual(
			updateRefusals({ ...READY, folderFiles: ["record.json", `${RECORD.archive.file}.sha256`] }),
			["the Release's folder holds no songhealth-app-1.0.0-rc.2.oci.tar"],
		);
		assert.deepEqual(
			updateRefusals({ ...READY, folderFiles: ["record.json", RECORD.archive.file] }),
			["the Release's folder holds no songhealth-app-1.0.0-rc.2.oci.tar.sha256"],
		);
	});

	it("refuses when the installed unit pins no image, and when it already pins the record's", () => {
		assert.deepEqual(updateRefusals({ ...READY, installedPin: { error: "no unit" } }), ["no unit"]);
		assert.deepEqual(updateRefusals({ ...READY, installedPin: RC2_PIN }), [
			`the unit already pins ${RC2_PIN}: 1.0.0-rc.2 is deployed`,
		]);
	});

	it("refuses each installed unit that cannot be read by a line of its own, the application's once", () => {
		assert.deepEqual(
			updateRefusals({ ...READY, install: { ...NOTHING, unreadable: UNREADABLE } }),
			UNREADABLE.map(({ error }) => error),
		);
		assert.deepEqual(
			updateRefusals({
				...READY,
				installedPin: { error: APP_UNREADABLE.error },
				install: { ...NOTHING, unreadable: [APP_UNREADABLE, ...UNREADABLE] },
			}),
			[APP_UNREADABLE, ...UNREADABLE].map(({ error }) => error),
		);
		// Its pin was read, and its copy could not be a moment later.
		assert.deepEqual(
			updateRefusals({ ...READY, install: { ...NOTHING, unreadable: [APP_UNREADABLE] } }),
			[APP_UNREADABLE.error],
		);
	});

	it("refuses when git could not read the units at the commit: no installed unit was compared", () => {
		assert.deepEqual(
			updateRefusals({
				...READY,
				targetPin: undefined,
				install: { error: "git ls-tree exited 128" },
			}),
			[
				`the units the checkout ~/songhealth-checkout holds at ${"d".repeat(7)} could not be read (git ls-tree exited 128)`,
			],
		);
	});

	it("refuses an environment file of the application's that does not open, which its start reads", () => {
		const error =
			"/home/songhealth/.config/containers/systemd/songhealth-app.env cannot be read (EACCES): at openSync";
		assert.deepEqual(updateRefusals({ ...READY, environment: { error } }), [error]);
	});

	it("refuses while the Internal Test CA's file is there and NODE_EXTRA_CA_CERTS does not name it, with the line to run, and admits it otherwise", () => {
		for (const testCa of TRUSTED) assert.deepEqual(updateRefusals({ ...READY, testCa }), []);
		for (const [named, says] of UNTRUSTED)
			assert.deepEqual(updateRefusals({ ...READY, testCa: { there: true, named } }), [
				untrusted(says, "update /home/songhealth/releases/1.0.0-rc.2"),
			]);
	});

	it("refuses when the Internal Test CA's file could not be read, whatever the variable", () => {
		const error = `${TEST_CA} cannot be read (EACCES): at openSync`;
		for (const named of [undefined, TEST_CA])
			assert.deepEqual(updateRefusals({ ...READY, testCa: { there: { error }, named } }), [error]);
	});

	it("reads no unit at a commit the checkout does not hold: the checkout's refusal names it", () => {
		assert.deepEqual(
			updateRefusals({
				...READY,
				targetPin: undefined,
				install: undefined,
				checkout: { ...CHECKOUT, hasCommit: false, diff: undefined },
			}),
			[
				`the checkout ~/songhealth-checkout does not hold ${"d".repeat(7)}: fetch the bundle into it first (production-foundation.md §7.9 "Installing it", step 1)`,
			],
		);
	});

	it("refuses a record whose deployment-configuration commit's unit does not pin its image", () => {
		assert.deepEqual(updateRefusals({ ...READY, targetPin: RC1_PIN }), [
			`the unit at ${"d".repeat(7)} pins ${RC1_PIN}, not the record's ${RC2_PIN}`,
		]);
		assert.deepEqual(updateRefusals({ ...READY, targetPin: { error: "no unit there" } }), [
			"no unit there",
		]);
	});

	it("admits after an update or a rollback that ended well, and refuses while the last one did not, or its record cannot be read", () => {
		assert.deepEqual(updateRefusals({ ...READY, state: UPDATED }), []);
		assert.deepEqual(updateRefusals({ ...READY, state: { ...UPDATED, status: "failed" } }), [
			"the last update, to 1.0.0-rc.2 at 2026-11-29T08:10:00.000Z, ended failed: finish it with a rollback first (node scripts/deployment.ts rollback)",
		]);
		assert.deepEqual(updateRefusals({ ...READY, state: UPDATING }), [
			"the last update, to 1.0.0-rc.2 at 2026-11-29T08:10:00.000Z, did not end: finish it with a rollback first (node scripts/deployment.ts rollback --restore)",
		]);
		assert.deepEqual(
			updateRefusals({
				...READY,
				state: { ...rollingBack(UPDATED, new Date("2026-11-29T08:30:00.000Z")), status: "failed" },
			}),
			[
				"the last rollback, to 1.0.0-rc.1 at 2026-11-29T08:30:00.000Z, ended failed: finish it with a rollback first (node scripts/deployment.ts rollback)",
			],
		);
		assert.deepEqual(updateRefusals({ ...READY, state: restored("failed", true) }), [
			"the last rollback, to 1.0.0-rc.1 at 2026-11-29T08:30:00.000Z, ended failed: finish it with a rollback first (node scripts/deployment.ts rollback --restore)",
		]);
		assert.deepEqual(updateRefusals({ ...READY, state: { error: "is not JSON" } }), [
			"the deployment's record ~/.local/state/songhealth/deployment.json is not JSON",
		]);
	});

	it("refuses a checkout with uncommitted changes, and one that does not hold the commit", () => {
		assert.deepEqual(
			updateRefusals({ ...READY, checkout: { ...CHECKOUT, changes: [" M scripts/watch.ts"] } }),
			["the checkout ~/songhealth-checkout has uncommitted changes: scripts/watch.ts"],
		);
		assert.deepEqual(updateRefusals({ ...READY, checkout: { ...CHECKOUT, hasCommit: false } }), [
			`the checkout ~/songhealth-checkout does not hold ${"d".repeat(7)}: fetch the bundle into it first (production-foundation.md §7.9 "Installing it", step 1)`,
		]);
	});

	it("refuses each read of the checkout that git could not make by a line of its own, and never as its answer no", () => {
		assert.deepEqual(
			updateRefusals({
				...READY,
				targetPin: undefined,
				install: undefined,
				checkout: {
					changes: { error: "git status exited 128" },
					commit: { error: "git rev-parse exited 128" },
					hasCommit: { error: "git cat-file exited 128" },
					diff: undefined,
				},
			}),
			[
				"the changes in the checkout ~/songhealth-checkout could not be read (git status exited 128)",
				"the checkout ~/songhealth-checkout's own commit could not be read (git rev-parse exited 128)",
				`whether the checkout ~/songhealth-checkout holds ${"d".repeat(7)} could not be told (git cat-file exited 128)`,
			],
		);
	});

	it("refuses when git could not read what changes between the two commits: the plan is shown only whole", () => {
		assert.deepEqual(
			updateRefusals({
				...READY,
				checkout: { ...CHECKOUT, diff: { error: "git diff exited 128" } },
			}),
			[
				`what changes in the checkout ~/songhealth-checkout between 9408599 and ${"d".repeat(7)} could not be read (git diff exited 128)`,
			],
		);
	});

	it("refuses when the images to remove could not be listed: the plan names each", () => {
		assert.deepEqual(updateRefusals({ ...READY, images: { error: "podman images exited 125" } }), [
			"the images to remove after the update could not be listed (podman images exited 125)",
		]);
	});

	it("refuses an application whose state could not be read as one, without the advice to start it", () => {
		assert.deepEqual(
			updateRefusals({
				...READY,
				appState: { error: "systemctl is-active could not run (EACCES)" },
			}),
			[
				"whether the application runs could not be read (systemctl is-active could not run (EACCES)): an update first takes a Recovery Set, which the night's run takes of a running application only (production-foundation.md §7.9)",
			],
		);
	});

	it("refuses while the application is not running, which the night's run takes no set of (PO, #463 comment 7254662611)", () => {
		// The set step would fail after the checksum and the load: the night's run refuses it.
		for (const appState of ["inactive", "failed", "unknown"])
			assert.deepEqual(updateRefusals({ ...READY, appState }), [
				`the application is not running (${appState}): an update first takes a Recovery Set, and the night's run takes none of an application that is not running (production-foundation.md §7.9); start it (systemctl --user start songhealth-app.service), or roll back when its start fails (§7.12 "When a start fails")`,
			]);
	});

	it("gives no advice to start the application after a run that did not end well, or with a record that cannot be read: the database may be partial", () => {
		const stopped =
			"the application is not running (inactive): an update first takes a Recovery Set, and the night's run takes none of an application that is not running (production-foundation.md §7.9)";
		assert.deepEqual(
			updateRefusals({ ...READY, appState: "inactive", state: { error: "is not JSON" } }),
			[stopped, "the deployment's record ~/.local/state/songhealth/deployment.json is not JSON"],
		);
		const refusals = updateRefusals({
			...READY,
			appState: "inactive",
			state: restored("failed", true),
		});
		assert.deepEqual(refusals, [
			stopped,
			"the last rollback, to 1.0.0-rc.1 at 2026-11-29T08:30:00.000Z, ended failed: finish it with a rollback first (node scripts/deployment.ts rollback --restore)",
		]);
	});

	it("refuses while the night's run runs", () => {
		assert.deepEqual(updateRefusals({ ...READY, nightRunning: true }), [
			"the nightly Recovery Set is running: an update never overlaps it",
		]);
	});

	it("names the night's refusal of an update and of a rollback, the one the deployment asks again after the yes and before the set", () => {
		// Whether deployment.ts asks it again is runtime evidence: the #463 exercise's drill with
		// the night's lock held after the plan shows.
		assert.equal(nightRefusal(new Date("2026-11-29T08:00:00Z"), false, "update"), undefined);
		assert.equal(
			nightRefusal(new Date("2026-11-29T08:00:00Z"), true, "rollback"),
			"the nightly Recovery Set is running: a rollback never overlaps it",
		);
	});

	it("refuses when whether the night's run runs could not be read, an update and a rollback, at any hour", () => {
		const unread = { error: "systemctl is-active printed no state and exited 1" };
		for (const hour of ["08:00", "19:45"])
			assert.equal(
				nightRefusal(new Date(`2026-11-29T${hour}:00Z`), unread, "rollback"),
				"whether the nightly Recovery Set runs could not be read (systemctl is-active printed no state and exited 1): a rollback never overlaps it",
			);
		assert.deepEqual(updateRefusals({ ...READY, nightRunning: unread }), [
			"whether the nightly Recovery Set runs could not be read (systemctl is-active printed no state and exited 1): an update never overlaps it",
		]);
	});

	it("refuses from 02:30 to 03:00 Asia/Bangkok, and admits the second before and 03:00 itself, when the run's own state decides", () => {
		const at = (utc: string) => updateRefusals({ ...READY, now: new Date(utc) });
		const near = [
			"the nightly Recovery Set starts at 03:00 Asia/Bangkok, less than 30 minutes away: an update never overlaps it",
		];
		assert.deepEqual(at("2026-11-29T19:29:59Z"), []);
		assert.deepEqual(at("2026-11-29T19:30:00Z"), near);
		assert.deepEqual(at("2026-11-29T19:59:59Z"), near);
		assert.deepEqual(at("2026-11-29T20:00:00Z"), []);
	});
});

describe("the order of the steps", () => {
	it("an update's steps, in the order of a Release: the approval, the archive's checksum, the image's identity, the Recovery Set, then the unit, the start, readiness, the site, and the images kept", () => {
		// spec #450 "Releases", steps 5 and 7 to 9; #463 AC1 and AC5.
		assert.deepEqual(UPDATE_STEPS, [
			"approve",
			"checksum",
			"load",
			"set",
			"stop",
			"checkout",
			"install",
			"start",
			"ready",
			"site",
			"images",
		]);
	});

	it("a rollback's steps: the image alone, and with the update's set restored before the start", () => {
		assert.deepEqual(rollbackSteps(false), [
			"approve",
			"stop",
			"checkout",
			"install",
			"start",
			"ready",
			"site",
		]);
		assert.deepEqual(rollbackSteps(true), [
			"approve",
			"stop",
			"checkout",
			"install",
			"restore",
			"start",
			"ready",
			"site",
		]);
	});

	it("each step that passes leads to the next, and the last ends the run", () => {
		assert.equal(nextStep(UPDATE_STEPS, []), "approve");
		assert.equal(nextStep(UPDATE_STEPS, [{ step: "approve", ok: true }]), "checksum");
		assert.equal(
			nextStep(
				UPDATE_STEPS,
				UPDATE_STEPS.map((step) => ({ step, ok: true })),
			),
			undefined,
		);
	});

	it("nothing runs without the typed yes: only `yes` approves, and a refused approval ends the run before any step", () => {
		assert.equal(approved("yes\n"), true);
		assert.equal(approved("  yes "), true);
		for (const answer of [undefined, "", "no", "YES", "y", "yes please"])
			assert.equal(approved(answer), false, String(answer));
		assert.equal(nextStep(UPDATE_STEPS, [{ step: "approve", ok: false }]), undefined);
		assert.equal(nextStep(rollbackSteps(true), [{ step: "approve", ok: false }]), undefined);
	});

	it("a failed step ends the run, wherever it is", () => {
		for (const at of [1, 4, 7]) {
			const done = UPDATE_STEPS.slice(0, at + 1).map((step, index) => ({ step, ok: index < at }));
			assert.equal(nextStep(UPDATE_STEPS, done), undefined, UPDATE_STEPS[at]);
		}
	});

	it("exits 0 when every step passed, 1 when it stopped before the application was stopped, 3 after, and 4 when only the images' removal failed, after the new Release answered", () => {
		const until = (at: number) =>
			UPDATE_STEPS.slice(0, at + 1).map((step, index) => ({ step, ok: index < at }));
		assert.equal(exitStatus(UPDATE_STEPS.map((step) => ({ step, ok: true }))), 0);
		for (const at of [0, 1, 2, 3]) assert.equal(exitStatus(until(at)), 1, UPDATE_STEPS[at]);
		for (const at of [4, 5, 6, 7, 8, 9]) assert.equal(exitStatus(until(at)), 3, UPDATE_STEPS[at]);
		assert.equal(exitStatus(until(10)), 4, UPDATE_STEPS[10]);
		assert.equal(exitStatus([{ step: "approve", ok: false }]), 1);
		assert.equal(
			exitStatus([
				{ step: "approve", ok: true },
				{ step: "stop", ok: false },
			]),
			3,
		);
	});
});

describe("the archive's checksum and the image's identity", () => {
	/** The .sha256 file the cut writes beside the archive, in `sha256sum -c` form. */
	const SUMS = `${"c".repeat(64)}  songhealth-app-1.0.0-rc.2.oci.tar\n`;
	const SAME = { sha256: "c".repeat(64), bytes: 861_600_000 };

	it("admits an archive whose SHA-256 and size are the record's, beside a .sha256 file that names it with that SHA-256", () => {
		assert.deepEqual(checksumFailures({ record: RECORD, sumsFile: SUMS, actual: SAME }), []);
	});

	it("refuses an archive whose checksum differs from the record's, though its .sha256 file agrees with the record", () => {
		assert.deepEqual(
			checksumFailures({
				record: RECORD,
				sumsFile: SUMS,
				actual: { ...SAME, sha256: "e".repeat(64) },
			}),
			[
				`the archive's SHA-256 is ${"e".repeat(64)}, not the record's ${"c".repeat(64)}: the copy differs`,
			],
		);
	});

	it("refuses a .sha256 file whose checksum differs from the record's, though the archive matches the record", () => {
		assert.deepEqual(
			checksumFailures({
				record: RECORD,
				sumsFile: `${"f".repeat(64)}  songhealth-app-1.0.0-rc.2.oci.tar\n`,
				actual: SAME,
			}),
			[
				`songhealth-app-1.0.0-rc.2.oci.tar.sha256 names ${"f".repeat(64)}, not the record's ${"c".repeat(64)}`,
			],
		);
	});

	it("refuses a .sha256 file that is not one sha256sum -c line naming the archive", () => {
		const form = [
			"songhealth-app-1.0.0-rc.2.oci.tar.sha256 is not one line of sha256sum -c naming songhealth-app-1.0.0-rc.2.oci.tar",
		];
		for (const sumsFile of [
			undefined,
			"",
			`${"c".repeat(64)}  songhealth-app-1.0.0-rc.1.oci.tar\n`,
			`${"c".repeat(64)} songhealth-app-1.0.0-rc.2.oci.tar\n`,
			`${SUMS}${SUMS}`,
		])
			assert.deepEqual(
				checksumFailures({ record: RECORD, sumsFile, actual: SAME }),
				form,
				String(JSON.stringify(sumsFile)),
			);
	});

	it("refuses a .sha256 file that cannot be read as one, not as one that names no archive, and still checks the archive", () => {
		const error =
			"/home/songhealth/releases/1.0.0-rc.2/songhealth-app-1.0.0-rc.2.oci.tar.sha256 cannot be read (EACCES): at readText";
		assert.deepEqual(checksumFailures({ record: RECORD, sumsFile: { error }, actual: SAME }), [
			error,
		]);
		assert.deepEqual(
			checksumFailures({ record: RECORD, sumsFile: { error }, actual: { ...SAME, bytes: 1 } }),
			[error, "the archive holds 1 bytes, not the record's 861600000: the copy differs"],
		);
		const archive =
			"/home/songhealth/releases/1.0.0-rc.2/songhealth-app-1.0.0-rc.2.oci.tar cannot be read (EACCES)";
		assert.deepEqual(
			checksumFailures({ record: RECORD, sumsFile: { error }, actual: { error: archive } }),
			[error, archive],
		);
	});

	it("refuses an archive whose size is not the record's", () => {
		assert.deepEqual(
			checksumFailures({ record: RECORD, sumsFile: SUMS, actual: { ...SAME, bytes: 861_599_999 } }),
			["the archive holds 861599999 bytes, not the record's 861600000: the copy differs"],
		);
	});

	it("admits a loaded image whose digest is the record's, and refuses another digest and no image", () => {
		assert.deepEqual(digestFailures(RECORD, RECORD.digest), []);
		assert.deepEqual(digestFailures(RECORD, `sha256:${"9".repeat(64)}`), [
			`loaded, localhost/songhealth-app:1.0.0-rc.2 reads sha256:${"9".repeat(64)}, not the record's ${RECORD.digest}`,
		]);
		assert.deepEqual(digestFailures(RECORD, undefined), [
			"the archive loaded no localhost/songhealth-app:1.0.0-rc.2",
		]);
	});

	it("refuses a loaded image that podman could not read as one, not as one the archive lacks", () => {
		assert.deepEqual(digestFailures(RECORD, { error: "podman image inspect exited 125" }), [
			"the loaded image localhost/songhealth-app:1.0.0-rc.2 could not be read (podman image inspect exited 125)",
		]);
	});
});

describe("the Recovery Set before the update", () => {
	/** When the update began, a second before its night's run by hand. */
	const BEGAN = new Date("2026-11-29T08:10:00.000Z");
	/**
	 * The run's result file in the shape the rehearsal machine held it (2026-11-29, #463 probe 1:
	 * `time` 04:39:57.945Z, `set` 2026-11-29T043957Z), its time and set moved to after BEGAN.
	 */
	const KEPT = {
		time: "2026-11-29T08:10:01.512Z",
		set: "2026-11-29T081001Z",
		result: "ok",
		complete: true,
		appRunning: true,
		downtimeSeconds: 65.4,
		setBytes: 1005663146,
	};
	const FILES = ["database.dump", "manifest.json", "media.tar"];
	const TAKEN = {
		began: BEGAN,
		result: { value: KEPT },
		set: { files: FILES, serves: RC1_PIN },
		running: RC1_PIN,
	};

	it("is the set the night's run by hand kept after the update began, whole, taken while the unit pinned the running image", () => {
		assert.deepEqual(preUpdateSet(TAKEN), { set: "2026-11-29T081001Z" });
		assert.deepEqual(
			preUpdateSet({ ...TAKEN, result: { value: { ...KEPT, time: BEGAN.toISOString() } } }),
			{ set: "2026-11-29T081001Z" },
		);
	});

	it("refuses when the run left no result, or one the night's run does not write, whose text it never gives", () => {
		for (const result of [
			undefined,
			{ value: { time: "x" } },
			{ value: null },
			{ value: { error: "a file's text" } },
		])
			assert.deepEqual(
				preUpdateSet({ ...TAKEN, result }),
				{
					refusal:
						"no pre-update Recovery Set: the night's run by hand left no result to read in ~/.local/state/songhealth/nightly-recovery-set.json",
				},
				String(JSON.stringify(result)),
			);
	});

	it("refuses a result that cannot be read as one, not as one the run did not leave", () => {
		const error =
			"/home/songhealth/.local/state/songhealth/nightly-recovery-set.json cannot be read (EACCES): at readText";
		assert.deepEqual(preUpdateSet({ ...TAKEN, result: { error } }), {
			refusal: `no pre-update Recovery Set: ${error}`,
		});
	});

	it("refuses when the run was refused or failed, with its reason and whether the application runs", () => {
		assert.deepEqual(
			preUpdateSet({
				...TAKEN,
				result: {
					value: {
						time: "2026-11-29T08:10:01.000Z",
						set: "2026-11-29T081001Z",
						result: "refused",
						complete: false,
						reason:
							"the application is not running (inactive): no Recovery Set tonight, and the run leaves it as it is",
						appRunning: false,
						alerted: true,
					},
				},
			}),
			{
				refusal:
					"no pre-update Recovery Set: the night's run by hand was refused (the application is not running (inactive): no Recovery Set tonight, and the run leaves it as it is); the application is not running",
			},
		);
		assert.deepEqual(
			preUpdateSet({
				...TAKEN,
				result: {
					value: {
						time: "2026-11-29T08:10:01.000Z",
						set: "2026-11-29T081001Z",
						result: "failed",
						complete: false,
						failedStep: "check",
						reason: "the check exited 1; its errors are in the journal",
						appRunning: true,
						alerted: true,
					},
				},
			}),
			{
				refusal:
					"no pre-update Recovery Set: the night's run by hand failed at check (the check exited 1; its errors are in the journal); the application runs",
			},
		);
	});

	it("says of a failed run whose result holds no state of the application that it could not be read", () => {
		const { appRunning: _, ...without } = KEPT;
		for (const value of [{ ...KEPT, appRunning: null }, without])
			assert.deepEqual(
				preUpdateSet({
					...TAKEN,
					result: {
						value: {
							...value,
							result: "failed",
							complete: false,
							failedStep: "take",
							reason: "why",
						},
					},
				}),
				{
					refusal:
						"no pre-update Recovery Set: the night's run by hand failed at take (why); the application's state could not be read",
				},
			);
	});

	it("refuses a result from before the update began: an earlier night's set", () => {
		assert.deepEqual(
			preUpdateSet({ ...TAKEN, result: { value: { ...KEPT, time: "2026-11-29T08:09:59.999Z" } } }),
			{
				refusal:
					"no pre-update Recovery Set: the newest result, 2026-11-29T08:09:59.999Z, is from before this update began at 2026-11-29T08:10:00.000Z",
			},
		);
	});

	it("refuses a set that is not in ~/recovery-sets with its three files", () => {
		const missing = {
			refusal:
				"no pre-update Recovery Set: ~/recovery-sets/2026-11-29T081001Z does not hold a set's three files",
		};
		for (const files of [undefined, ["database.dump", "media.tar"]])
			assert.deepEqual(preUpdateSet({ ...TAKEN, set: { files, serves: undefined } }), missing);
	});

	it("refuses a set whose folder or manifest cannot be read as one, not as one that lacks its files", () => {
		const error =
			"/home/songhealth/recovery-sets/2026-11-29T081001Z/manifest.json cannot be read (EACCES): at readText";
		assert.deepEqual(preUpdateSet({ ...TAKEN, set: { error } }), {
			refusal: `no pre-update Recovery Set: ${error}`,
		});
	});

	it("refuses a set taken while the unit pinned another image than the running one, or whose manifest names none", () => {
		for (const [serves, named] of [
			[RC2_PIN, RC2_PIN],
			[undefined, "an unreadable image"],
		] as const)
			assert.deepEqual(preUpdateSet({ ...TAKEN, set: { files: FILES, serves } }), {
				refusal: `no pre-update Recovery Set: 2026-11-29T081001Z was taken while the unit pinned ${named}, not the running ${RC1_PIN}`,
			});
	});
});

describe("the units", () => {
	/** The committed application unit, its Image= line set here (CODING_STANDARDS "Tests"). */
	const UNIT = readFileSync(
		new URL("../../deploy/quadlet/songhealth-app.container", import.meta.url),
		"utf8",
	).replace(/^Image=.*$/m, `Image=${RC1_PIN}`);

	it("reads the image a unit pins from its one Image= line", () => {
		assert.equal(pinnedOf(UNIT), RC1_PIN);
	});

	it("refuses a unit with no Image= line, with two, and with an image not pinned by its digest", () => {
		assert.deepEqual(pinnedOf(UNIT.replace(/^Image=.*$/m, "")), {
			error: "the application unit holds no Image= line",
		});
		assert.deepEqual(pinnedOf(`${UNIT}\nImage=${RC2_PIN}\n`), {
			error: "the application unit holds 2 Image= lines",
		});
		assert.deepEqual(
			pinnedOf(UNIT.replace(/^Image=.*$/m, "Image=localhost/songhealth-app:1.0.0-rc.1")),
			{
				error:
					"the application unit pins localhost/songhealth-app:1.0.0-rc.1, not an image of localhost/songhealth-app by its version and digest",
			},
		);
	});

	it("copies each Quadlet unit that differs or is missing, and each timer's unit that is installed and differs", () => {
		assert.deepEqual(
			installPlan([
				{
					path: "deploy/quadlet/songhealth-app.container",
					kind: "quadlet",
					source: "new",
					installed: "old",
				},
				{
					path: "deploy/quadlet/songhealth.network",
					kind: "quadlet",
					source: "same",
					installed: "same",
				},
				{
					path: "deploy/quadlet/songhealth-media.volume",
					kind: "quadlet",
					source: "new",
					installed: undefined,
				},
				{
					path: "deploy/systemd/songhealth-watch.timer",
					kind: "systemd",
					source: "new",
					installed: "old",
				},
				{
					path: "deploy/systemd/songhealth-watch.service",
					kind: "systemd",
					source: "same",
					installed: "same",
				},
			]),
			{
				copy: [
					"deploy/quadlet/songhealth-app.container",
					"deploy/quadlet/songhealth-media.volume",
					"deploy/systemd/songhealth-watch.timer",
				],
				notInstalled: [],
				unreadable: [],
			},
		);
	});

	it("installs no timer's unit that is not installed, and names it: installing one is its own section's step", () => {
		assert.deepEqual(
			installPlan([
				{
					path: "deploy/systemd/songhealth-report.timer",
					kind: "systemd",
					source: "new",
					installed: undefined,
				},
			]),
			{ copy: [], notInstalled: ["deploy/systemd/songhealth-report.timer"], unreadable: [] },
		);
	});

	it("neither copies nor calls uninstalled a unit whose installed copy cannot be read, of either kind", () => {
		const [db, watch] = UNREADABLE;
		assert.deepEqual(
			installPlan([
				{ path: db!.path, kind: "quadlet", source: "new", installed: { error: db!.error } },
				{ path: watch!.path, kind: "systemd", source: "new", installed: { error: watch!.error } },
			]),
			{ copy: [], notInstalled: [], unreadable: UNREADABLE },
		);
	});

	it("names each unit the install will copy, whose installed copy differs from the target commit's, though the two commits hold it alike", () => {
		// #463 update 1: the diff from 9408599 to cc52b64 held the application unit alone, and the
		// install also copied songhealth-db.container, installed from 879d0a0 before db7b5c7.
		assert.deepEqual(
			deployChanges({
				diff: ["deploy/quadlet/songhealth-app.container"],
				install: {
					copy: [
						"deploy/quadlet/songhealth-app.container",
						"deploy/quadlet/songhealth-db.container",
					],
					notInstalled: [],
				},
			}),
			[
				"deploy/quadlet/songhealth-app.container differs from its installed copy: this deployment installs it",
				"deploy/quadlet/songhealth-db.container differs from its installed copy: this deployment installs it",
			],
		);
	});

	it("names a changed site file as the Operator's root step, and a timer's unit that stays uninstalled", () => {
		assert.deepEqual(
			deployChanges({
				diff: [
					"deploy/Containerfile",
					"deploy/caddy/songhealth.caddy",
					"deploy/dev-quadlet/songhealth-dev-app.container",
					"deploy/systemd/songhealth-report.timer",
				],
				install: { copy: [], notInstalled: ["deploy/systemd/songhealth-report.timer"] },
			}),
			[
				"deploy/caddy/songhealth.caddy changes: the site file is the Operator's, installed as root (production-foundation.md §4.7 step 1), not by this deployment",
				"deploy/systemd/songhealth-report.timer is not installed here, and stays so: installing it is its own section's step",
			],
		);
		assert.deepEqual(deployChanges({ diff: [], install: { copy: [], notInstalled: [] } }), [
			"no unit differs from its installed copy, and the site file does not change",
		]);
	});
});

describe("the startup gate's lines in the application unit's journal", () => {
	/**
	 * The lines of one start, `journalctl --user -u songhealth-app.service -o cat`, from the
	 * rehearsal machine (2026-11-29, #463 probe 1: 1.0.0-rc.1 on Podman 5.7.0), the long ones cut.
	 */
	const START = [
		"t013: [main] INFO node v26.13.0, npm 12.2.1",
		"t013: [S1] PASS inputs valid and PG*/migration-URL identity agreement proven (non-secret components only)",
		"t013: [S2] INFO manifest: emdash 1.1.0, 90 migrations, migration-set fingerprint 319ab15f96c2b36351ff1c748631e0c9c586914737650062d7cf69152046b69b",
		"t013: [S3] INFO migration state before apply: applied=90 pending=0 unknown=0",
		"t013: [S3] PASS target inspected with emdash migrate --status (no mutation); fingerprint derived from the inspected target; no unknown state",
		"t013: [S4] INFO migration state after apply: applied=90 pending=0 unknown=0",
		"t013: [S5] PASS migration state verified with emdash migrate --check",
		"t013: ================================================================",
		"t013: T013 startup acceptance gate: PASS",
		"t013: ================================================================",
	];
	const withPending = (pending: number) =>
		START.map((line) =>
			line.startsWith("t013: [S3] INFO migration state before apply:")
				? `t013: [S3] INFO migration state before apply: applied=${90 - pending} pending=${pending} unknown=0`
				: line,
		);

	it("reads a start whose gate passed and that applied no migration", () => {
		assert.deepEqual(gateOutcome(START), { passed: true, migrationsApplied: 0 });
	});

	it("counts the migrations the start applied from S3's pending count before the apply", () => {
		assert.deepEqual(gateOutcome(withPending(3)), { passed: true, migrationsApplied: 3 });
	});

	it("takes the first start's count when the unit started more than once: the database before the step, whose migrations a start that then failed left applied", () => {
		assert.deepEqual(gateOutcome([...withPending(2), ...withPending(0)]), {
			passed: true,
			migrationsApplied: 2,
		});
		// No real start counts more than the one before it; this order tells the first from the
		// largest (CODING_STANDARDS "Tests", a precedence rule).
		assert.deepEqual(gateOutcome([...withPending(1), ...withPending(3)]), {
			passed: true,
			migrationsApplied: 1,
		});
	});

	it("reads no pass without the gate's PASS line, and no migration where the gate never reached S3", () => {
		assert.deepEqual(gateOutcome(START.slice(0, 3)), { passed: false, migrationsApplied: 0 });
	});

	it("knows no count when the journal could not be read, or shows the gate past S3 without S3's line", () => {
		assert.deepEqual(gateOutcome({ error: "journalctl exited 1" }), {
			passed: { error: "the startup gate's lines could not be read (journalctl exited 1)" },
			migrationsApplied: null,
		});
		// A start leaves the user manager's own line at least, so an empty journal was not read.
		assert.deepEqual(gateOutcome([]), {
			passed: {
				error:
					"the startup gate's lines could not be read (the journal holds no line since the start)",
			},
			migrationsApplied: null,
		});
		const noS3 = START.filter((line) => !line.startsWith("t013: [S3]"));
		assert.deepEqual(gateOutcome(noS3), { passed: true, migrationsApplied: null });
		assert.deepEqual(gateOutcome(noS3.slice(0, 4)), { passed: false, migrationsApplied: null });
	});
});

describe("the images kept on the host", () => {
	/**
	 * `podman images --format json localhost/songhealth-app` on the rehearsal machine (2026-11-29,
	 * #463 probe 1, Podman 5.7.0), its fields as printed; the second and third images take its form.
	 * The list holds tagged images alone: an image that lost its tag to another is not in it (#463
	 * probe 4, a scratch store), so it is never removed.
	 */
	const listed = (version: string, digest: string, size: number) => ({
		Id: `${digest.slice(7, 19)}${"0".repeat(52)}`,
		ParentId: "",
		RepoTags: null,
		RepoDigests: [`localhost/songhealth-app@${digest}`],
		Size: size,
		SharedSize: 0,
		VirtualSize: size,
		Labels: { "org.opencontainers.image.version": version },
		Containers: 0,
		Digest: digest,
		History: [`localhost/songhealth-app:${version}`],
		Names: [`localhost/songhealth-app:${version}`],
		Created: 1795613985,
		CreatedAt: "2026-11-25T13:39:45Z",
	});
	const RC1 = listed(
		"1.0.0-rc.1",
		"sha256:316d4f748127ad1314d48190b7e2baaac3063a3eaecdad6678b9076138eca1c7",
		861599524,
	);
	const RC2 = listed("1.0.0-rc.2", RECORD.digest, 861600000);
	const RC3_DIGEST = `sha256:${"3".repeat(64)}`;
	const RC3 = listed("1.0.0-rc.3", RC3_DIGEST, 861700000);
	const RC3_PIN = `localhost/songhealth-app:1.0.0-rc.3@${RC3_DIGEST}`;

	it("keeps the current and the previous image, with the space each takes", () => {
		assert.deepEqual(imagePlan([RC1, RC2], [RC2_PIN, RC1_PIN]), {
			kept: [
				{ name: "localhost/songhealth-app:1.0.0-rc.1", bytes: 861599524 },
				{ name: "localhost/songhealth-app:1.0.0-rc.2", bytes: 861600000 },
			],
			remove: [],
		});
	});

	it("removes an older image by its digest, wherever Podman lists it", () => {
		for (const images of [
			[RC1, RC2, RC3],
			[RC3, RC2, RC1],
		])
			assert.deepEqual(imagePlan(images, [RC3_PIN, RC2_PIN]), {
				kept: [
					{ name: "localhost/songhealth-app:1.0.0-rc.2", bytes: 861600000 },
					{ name: "localhost/songhealth-app:1.0.0-rc.3", bytes: 861700000 },
				],
				remove: [
					"localhost/songhealth-app@sha256:316d4f748127ad1314d48190b7e2baaac3063a3eaecdad6678b9076138eca1c7",
				],
			});
	});
});

describe("what the deployment records", () => {
	it("an update records the Release it deploys, the one it replaces at the checkout's commit, and its set", () => {
		assert.deepEqual(
			startedUpdate({
				began: new Date("2026-11-29T08:10:00.000Z"),
				record: RECORD,
				running: RC1_PIN,
				checkout: BEFORE,
				set: "2026-11-29T081001Z",
			}),
			UPDATING,
		);
	});

	it("a rollback that ends well makes the previous Release current and leaves none to go back to", () => {
		assert.deepEqual(
			rolledBack(UPDATED, { began: new Date("2026-11-29T08:30:00.000Z"), migrationsApplied: 0 }),
			{
				time: "2026-11-29T08:30:00.000Z",
				action: "rollback",
				status: "done",
				current: UPDATING.previous,
				previous: null,
				preUpdateSet: null,
				migrationsApplied: 0,
				restoreUnfinished: false,
			},
		);
	});

	it("a rollback that ends well clears a restore that did not pass, and one the record says nothing of", () => {
		const left = restored("failed", true);
		for (const state of [left, before592(left)])
			assert.equal(
				rolledBack(state, { began: BACK, migrationsApplied: 0 }).restoreUnfinished,
				false,
			);
	});

	it("a later rollback under way keeps what the record says of the last one's restore: raised, passed, or nothing", () => {
		const later = new Date("2026-11-29T09:00:00.000Z");
		assert.equal(rollingBack(restored("failed", true), later).restoreUnfinished, true);
		assert.equal(rollingBack(restored("started", true), later).restoreUnfinished, true);
		assert.equal(rollingBack(restored("failed", false), later).restoreUnfinished, false);
		for (const status of ["failed", "started"] as const) {
			const silent = before592(restored(status, true));
			assert.equal("restoreUnfinished" in rollingBack(silent, later), false, status);
		}
	});

	it("the first rollback of an update recorded without the fact says that no restore began", () => {
		for (const status of ["started", "failed", "done"] as const)
			assert.equal(
				rollingBack(before592({ ...UPDATED, status }), BACK).restoreUnfinished,
				false,
				status,
			);
	});

	it("a rollback under way keeps the update's Releases, its set and its count, so that a failed one can be tried again, alone or with data", () => {
		const began = new Date("2026-11-29T08:30:00.000Z");
		assert.deepEqual(rollingBack(UPDATED, began), {
			...UPDATED,
			time: "2026-11-29T08:30:00.000Z",
			action: "rollback",
			status: "started",
		});
		const failed = {
			...rollingBack({ ...UPDATED, migrationsApplied: 2 }, began),
			status: "failed",
		} as const;
		assert.deepEqual(
			rollbackRefusals({
				state: failed,
				restore: true,
				installedPin: RC1_PIN,
				install: NOTHING,
				environment: undefined,
				testCa: { there: false, named: undefined },
				previousImagePresent: true,
				checkout: CHECKOUT,
				nightRunning: false,
				now: began,
				set: { files: ["database.dump", "manifest.json", "media.tar"], serves: RC1_PIN },
			}),
			[],
		);
	});

	it("reads its own record back, and refuses one it did not write", () => {
		assert.deepEqual(parseState(JSON.stringify(UPDATED)), UPDATED);
		for (const state of [before592(UPDATED), before592(restored("failed", true))])
			assert.deepEqual(parseState(JSON.stringify(state)), state);
		for (const unfinished of [true, false]) {
			const state = restored("started", unfinished);
			assert.deepEqual(parseState(JSON.stringify(state)), state);
		}
		assert.deepEqual(parseState("{"), { error: "is not JSON" });
		for (const broken of [
			{ ...UPDATED, action: "install" },
			{ ...UPDATED, status: "ok" },
			{ ...UPDATED, current: { version: "1.0.0-rc.2" } },
			{ ...UPDATED, previous: undefined },
			{ ...UPDATED, migrationsApplied: "0" },
			{ ...UPDATED, restoreUnfinished: "false" },
			{ ...UPDATED, restoreUnfinished: null },
		])
			assert.deepEqual(
				parseState(JSON.stringify(broken)),
				{ error: "is not a record the deployment wrote" },
				JSON.stringify(broken),
			);
	});
});

describe("what a rollback refuses before it asks for the Operator's approval", () => {
	const FILES = ["database.dump", "manifest.json", "media.tar"];
	const CAN: RollbackFacts = {
		state: UPDATED,
		restore: false,
		installedPin: RC2_PIN,
		install: NOTHING,
		environment: undefined,
		testCa: { there: false, named: undefined },
		previousImagePresent: true,
		checkout: { ...CHECKOUT, commit: "d".repeat(40) },
		nightRunning: false,
		now: new Date("2026-11-29T08:30:00Z"),
		set: { files: FILES, serves: RC1_PIN },
	};

	it("admits going back to the previous image, alone and with the update's set", () => {
		assert.deepEqual(rollbackRefusals(CAN), []);
		assert.deepEqual(rollbackRefusals({ ...CAN, restore: true }), []);
	});

	it("admits after a failed update or a failed rollback, whose unit pins either image", () => {
		const failed = { ...UPDATED, status: "failed" } as const;
		assert.deepEqual(rollbackRefusals({ ...CAN, state: failed }), []);
		assert.deepEqual(rollbackRefusals({ ...CAN, state: failed, installedPin: RC1_PIN }), []);
	});

	it("refuses with no record of a deployment, and with one it cannot read", () => {
		assert.deepEqual(rollbackRefusals({ ...CAN, state: "none" }), [
			"no deployment is recorded in ~/.local/state/songhealth/deployment.json: there is nothing to roll back",
		]);
		assert.deepEqual(rollbackRefusals({ ...CAN, state: { error: "is not JSON" } }), [
			"the deployment's record ~/.local/state/songhealth/deployment.json is not JSON",
		]);
	});

	it("refuses when the record names no previous Release: a rollback goes back one Release, once", () => {
		const back = rolledBack(UPDATED, {
			began: new Date("2026-11-29T08:30:00.000Z"),
			migrationsApplied: 0,
		});
		assert.deepEqual(rollbackRefusals({ ...CAN, state: back, installedPin: RC1_PIN }), [
			"the deployment records no Release before 1.0.0-rc.1: a rollback goes back once, to the Release an update replaced",
		]);
	});

	it("refuses when the unit pins neither the record's current image nor its previous one", () => {
		const other = `localhost/songhealth-app:1.0.0-rc.9@sha256:${"9".repeat(64)}`;
		assert.deepEqual(rollbackRefusals({ ...CAN, installedPin: other }), [
			`the unit pins ${other}, neither 1.0.0-rc.2's nor 1.0.0-rc.1's image the deployment records: it was changed by hand`,
		]);
		assert.deepEqual(rollbackRefusals({ ...CAN, installedPin: { error: "no unit" } }), ["no unit"]);
	});

	it("refuses each installed unit that cannot be read by a line of its own, the application's once, alone and with data", () => {
		for (const restore of [false, true])
			assert.deepEqual(
				rollbackRefusals({
					...CAN,
					restore,
					installedPin: { error: APP_UNREADABLE.error },
					install: { ...NOTHING, unreadable: [APP_UNREADABLE, ...UNREADABLE] },
				}),
				[APP_UNREADABLE, ...UNREADABLE].map(({ error }) => error),
			);
	});

	it("refuses when git could not read the previous commit's units, and when the application's environment file does not open, alone and with data", () => {
		const error =
			"/home/songhealth/.config/containers/systemd/songhealth-app.env cannot be read (EACCES): at openSync";
		for (const restore of [false, true])
			assert.deepEqual(
				rollbackRefusals({
					...CAN,
					restore,
					install: { error: "git show exited 128" },
					environment: { error },
				}),
				[
					"the units the checkout ~/songhealth-checkout holds at 9408599 could not be read (git show exited 128)",
					error,
				],
			);
	});

	it("refuses while the Internal Test CA's file is there and NODE_EXTRA_CA_CERTS does not name it, with the line to run, and admits it otherwise, alone and with data", () => {
		for (const restore of [false, true])
			for (const testCa of TRUSTED)
				assert.deepEqual(rollbackRefusals({ ...CAN, restore, testCa }), []);
		for (const [restore, command] of [
			[false, "rollback"],
			[true, "rollback --restore"],
		] as const)
			for (const [named, says] of UNTRUSTED)
				assert.deepEqual(rollbackRefusals({ ...CAN, restore, testCa: { there: true, named } }), [
					untrusted(says, command),
				]);
	});

	it("refuses when the Internal Test CA's file could not be read, whatever the variable, alone and with data", () => {
		const error = `${TEST_CA} cannot be read (EACCES): at openSync`;
		for (const restore of [false, true])
			for (const named of [undefined, TEST_CA])
				assert.deepEqual(
					rollbackRefusals({ ...CAN, restore, testCa: { there: { error }, named } }),
					[error],
				);
	});

	it("refuses when the previous image has left the host's storage", () => {
		assert.deepEqual(rollbackRefusals({ ...CAN, previousImagePresent: false }), [
			`the previous image ${RC1_PIN} is not in the host's storage: load its Release's archive first (production-foundation.md §4.7 step 3)`,
		]);
	});

	it("refuses when podman could not say whether the previous image is there, without the advice to load it", () => {
		assert.deepEqual(
			rollbackRefusals({
				...CAN,
				previousImagePresent: { error: "podman image exists exited 125" },
			}),
			[
				`whether the previous image ${RC1_PIN} is in the host's storage could not be told (podman image exists exited 125)`,
			],
		);
	});

	it("refuses a record whose previous commit is empty, which names no commit to go back to, alone and with data", () => {
		const state = { ...UPDATED, previous: { ...UPDATED.previous!, checkout: "" } };
		for (const restore of [false, true])
			assert.deepEqual(
				rollbackRefusals({
					...CAN,
					state,
					restore,
					install: undefined,
					checkout: { ...CAN.checkout, hasCommit: undefined, diff: undefined },
				}),
				[
					"the deployment's record ~/.local/state/songhealth/deployment.json names no commit to go back to for 1.0.0-rc.1",
				],
			);
	});

	it("refuses each read of the checkout that git could not make, and what changes between the two commits, alone and with data", () => {
		for (const restore of [false, true]) {
			assert.deepEqual(
				rollbackRefusals({
					...CAN,
					restore,
					install: undefined,
					checkout: {
						changes: [],
						commit: { error: "git rev-parse exited 128" },
						hasCommit: { error: "git cat-file exited 128" },
						diff: undefined,
					},
				}),
				[
					"the checkout ~/songhealth-checkout's own commit could not be read (git rev-parse exited 128)",
					"whether the checkout ~/songhealth-checkout holds 9408599 could not be told (git cat-file exited 128)",
				],
			);
			assert.deepEqual(
				rollbackRefusals({
					...CAN,
					restore,
					checkout: { ...CAN.checkout, diff: { error: "git diff exited 128" } },
				}),
				[
					`what changes in the checkout ~/songhealth-checkout between ${"d".repeat(7)} and 9408599 could not be read (git diff exited 128)`,
				],
			);
		}
	});

	it("refuses a checkout with uncommitted changes, or without the previous commit, and while the night's run runs", () => {
		assert.deepEqual(
			rollbackRefusals({ ...CAN, checkout: { ...CHECKOUT, changes: ["?? x"], hasCommit: false } }),
			[
				"the checkout ~/songhealth-checkout has uncommitted changes: x",
				'the checkout ~/songhealth-checkout does not hold 9408599: fetch the bundle into it first (production-foundation.md §7.9 "Installing it", step 1)',
			],
		);
		assert.deepEqual(rollbackRefusals({ ...CAN, nightRunning: true }), [
			"the nightly Recovery Set is running: a rollback never overlaps it",
		]);
		assert.deepEqual(rollbackRefusals({ ...CAN, now: new Date("2026-11-29T19:45:00Z") }), [
			"the nightly Recovery Set starts at 03:00 Asia/Bangkok, less than 30 minutes away: a rollback never overlaps it",
		]);
	});

	it("refuses the image alone after an update whose start applied a migration, or whose count was not read, and admits the rollback with data (PO, #463 comments 7252236864 and 7253262881)", () => {
		assert.deepEqual(rollbackRefusals({ ...CAN, state: { ...UPDATED, migrationsApplied: 1 } }), [
			"the update's start applied 1 migration, which 1.0.0-rc.1's startup gate refuses: roll back with data (node scripts/deployment.ts rollback --restore)",
		]);
		assert.deepEqual(rollbackRefusals({ ...CAN, state: { ...UPDATED, migrationsApplied: null } }), [
			"no count of the migrations the update's start applied was read: roll back with data (node scripts/deployment.ts rollback --restore)",
		]);
		assert.deepEqual(
			rollbackRefusals({ ...CAN, restore: true, state: { ...UPDATED, migrationsApplied: 3 } }),
			[],
		);
	});

	const PARTIAL =
		"the last rollback's restore began and is not recorded as passed, so the database may be empty or partial: roll back with data (node scripts/deployment.ts rollback --restore)";
	const SILENT =
		"the record does not say whether the last rollback's restore passed, so the database may be empty or partial: roll back with data (node scripts/deployment.ts rollback --restore)";

	it("refuses the image alone while the last rollback's restore has not passed, with no migration applied, and admits the rollback with data (PO, #592 comment 7794371515)", () => {
		const states = [restored("failed", true), restored("started", true)];
		for (const state of states)
			assert.deepEqual(rollbackRefusals({ ...CAN, state, restore: true }), [], state.status);
		for (const state of states)
			assert.deepEqual(rollbackRefusals({ ...CAN, state }), [PARTIAL], state.status);
	});

	it("admits the image alone after a rollback that did not end well once its restore had passed", () => {
		for (const status of ["failed", "started"] as const)
			assert.deepEqual(rollbackRefusals({ ...CAN, state: restored(status, false) }), [], status);
	});

	it("admits the image alone once the restore has passed, whatever the update's start had applied: the set holds none of it", () => {
		for (const migrationsApplied of [0, 2, null]) {
			const before = { ...restored("started", true), migrationsApplied };
			const after = setRestored(before);
			assert.deepEqual(after, { ...before, restoreUnfinished: false, migrationsApplied: 0 });
			assert.deepEqual(rollbackRefusals({ ...CAN, state: { ...after, status: "failed" } }), []);
			assert.equal(wayBack(after), "node scripts/deployment.ts rollback");
		}
	});

	it("refuses the image alone after a rollback that did not end well whose record says nothing of a restore, and reads an update's as before", () => {
		for (const status of ["done", "failed", "started"] as const)
			assert.deepEqual(
				rollbackRefusals({ ...CAN, state: before592({ ...UPDATED, status }) }),
				[],
				status,
			);
		const states = [restored("failed", false), restored("started", false)].map(before592);
		for (const state of states)
			assert.deepEqual(rollbackRefusals({ ...CAN, state, restore: true }), [], state.status);
		for (const state of states)
			assert.deepEqual(rollbackRefusals({ ...CAN, state }), [SILENT], state.status);
	});

	it("names each reason against the image alone by a line of its own", () => {
		const state = { ...restored("failed", true), migrationsApplied: 1 };
		assert.deepEqual(rollbackRefusals({ ...CAN, state }), [
			PARTIAL,
			"the update's start applied 1 migration, which 1.0.0-rc.1's startup gate refuses: roll back with data (node scripts/deployment.ts rollback --restore)",
		]);
	});

	it("names the way back with data where the record has the image alone refused, and the plain command otherwise", () => {
		const plain = "node scripts/deployment.ts rollback";
		const withData = "node scripts/deployment.ts rollback --restore";
		// A record that cannot be read has both refused; the plain command names that, and loses
		// nothing.
		assert.equal(wayBack("none"), plain);
		assert.equal(wayBack({ error: "is not JSON" }), plain);
		const ended = before592(rolledBack(UPDATED, { began: BACK, migrationsApplied: 0 }));
		assert.equal(wayBack(ended), plain, "a rollback before #592 that ended well");
		const ways: [string, DeploymentState, string][] = [
			["an update that applied none", { ...UPDATED, status: "failed" }, plain],
			["an update before #592", before592({ ...UPDATED, status: "failed" }), plain],
			["a restore that passed", restored("failed", false), plain],
			[
				"an update that applied one",
				{ ...UPDATED, status: "failed", migrationsApplied: 1 },
				withData,
			],
			["an update whose count was not read", UPDATING, withData],
			["a restore that did not pass", restored("failed", true), withData],
			["a rollback before #592", before592(restored("failed", false)), withData],
		];
		for (const [name, state, way] of ways) {
			assert.equal(rollbackRefusals({ ...CAN, state }).length > 0, way === withData, name);
			assert.equal(wayBack(state), way, name);
		}
	});

	it("refuses the rollback with data without the update's set whole in ~/recovery-sets, or with a set taken under another image", () => {
		assert.deepEqual(
			rollbackRefusals({ ...CAN, restore: true, state: { ...UPDATED, preUpdateSet: null } }),
			["the deployment records no Recovery Set taken before the update"],
		);
		assert.deepEqual(
			rollbackRefusals({ ...CAN, restore: true, set: { files: undefined, serves: undefined } }),
			[
				"~/recovery-sets/2026-11-29T081001Z does not hold a set's three files: the nightly run keeps seven sets, and an older one has gone",
			],
		);
		assert.deepEqual(
			rollbackRefusals({ ...CAN, restore: true, set: { files: FILES, serves: RC2_PIN } }),
			[
				`2026-11-29T081001Z was taken while the unit pinned ${RC2_PIN}, not 1.0.0-rc.1's ${RC1_PIN}`,
			],
		);
	});

	it("refuses the rollback with data when the set is there and cannot be read, and never says that it has gone; the image alone needs no set", () => {
		const error =
			"/home/songhealth/recovery-sets/2026-11-29T081001Z cannot be read (EACCES): at setFacts";
		assert.deepEqual(rollbackRefusals({ ...CAN, set: { error } }), []);
		assert.deepEqual(rollbackRefusals({ ...CAN, restore: true, set: { error } }), [error]);
	});
});
