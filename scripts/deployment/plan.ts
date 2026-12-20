// The rules of scripts/deployment.ts (#463; spec #450 "Releases"; production-foundation.md §7.12):
// what an update and a rollback refuse, the order of their steps, what each step's reads must show,
// which images stay, and what the deployment records. No runtime import, so
// tests/node/deployment.test.ts loads it with plain node.

import type { Answer } from "../command-failure.ts";
import { paths as nightPaths } from "../nightly-recovery-set/plan.ts";
import { DATABASE_FILE, MANIFEST_FILE, MEDIA_FILE } from "../recovery-set/plan.ts";
import { archiveName, pinnedImage, recordFailures, type ReleaseRecord } from "../release/plan.ts";

/**
 * A file as the command read it: its text, nothing when it is not there, or the line that names one
 * that is there and cannot be read (CODING_STANDARDS "Exposure").
 */
export type TextRead = string | undefined | { error: string };

/** The application's unit in the checkout. */
export const APP_UNIT = "deploy/quadlet/songhealth-app.container";

/** The checkout the host's units run from (production-foundation.md §7.9 "Installing it"). */
const CHECKOUT = "~/songhealth-checkout";

/**
 * The Internal Test CA's certificate, where the rehearsal machine's stand-in installs it
 * (scripts/rehearsal/stand-in.sh). The Production host has none.
 */
export const TEST_CA_FILE = "/usr/local/share/songhealth-test-ca.crt";

const USAGE = [
	"usage: node scripts/deployment.ts update <the Release's folder>",
	"       node scripts/deployment.ts rollback [--restore]",
].join("\n");

export type Args =
	{ command: "update"; folder: string } | { command: "rollback"; restore: boolean };

/** The command line: `update <folder>`, `rollback`, or `rollback --restore`. */
export function parseArgs(argv: readonly string[]): Args | { error: string } {
	const [command, ...rest] = argv;
	if (command === "update" && rest.length === 1 && rest[0] !== "")
		return { command, folder: rest[0] };
	if (command === "rollback" && rest.length === 0) return { command, restore: false };
	if (command === "rollback" && rest.length === 1 && rest[0] === "--restore")
		return { command, restore: true };
	return { error: USAGE };
}

/**
 * An update's steps, in the order of a Release (spec #450 "Releases", steps 5 and 7 to 9): the
 * Operator's approval before anything changes, the archive's checksum, the image's identity, the
 * Recovery Set before the update, then the unit, the start, readiness, the site through the proxy,
 * and the images kept (#463 AC5). The archive is moved to the host before the command runs.
 */
export const UPDATE_STEPS = [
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
] as const;

const ROLLBACK_STEPS = [
	"approve",
	"stop",
	"checkout",
	"install",
	"start",
	"ready",
	"site",
] as const;

export type Step = (typeof UPDATE_STEPS)[number] | "restore";

/** A rollback's steps: with data, the update's Recovery Set is restored before the start. */
export function rollbackSteps(restore: boolean): readonly Step[] {
	if (!restore) return ROLLBACK_STEPS;
	const start = ROLLBACK_STEPS.indexOf("start");
	return [...ROLLBACK_STEPS.slice(0, start), "restore", ...ROLLBACK_STEPS.slice(start)];
}

/** A step that has run, and whether it passed. */
export interface Done {
	step: Step;
	ok: boolean;
}

/** The step after those done, or nothing when the run ends: a failed step ends it. */
export function nextStep(steps: readonly Step[], done: readonly Done[]): Step | undefined {
	if (!done.every(({ ok }) => ok)) return undefined;
	return steps[done.length];
}

/** Whether the Operator's answer approves: a typed `yes`, as the restore asks (§7.6). */
export function approved(answer: string | undefined): boolean {
	return answer?.trim() === "yes";
}

/**
 * The exit status: 0 when every step passed; 1 when the run ended before the application was
 * stopped, which changed nothing that runs; 3 when it ended after, when the runtime may be partial;
 * 4 when only the last step, the images' removal, failed: the new Release runs and answers, and an
 * older image stays to be removed by its digest by hand.
 */
export function exitStatus(done: readonly Done[]): 0 | 1 | 3 | 4 {
	const failed = done.find(({ ok }) => !ok);
	if (failed === undefined) return 0;
	if (failed.step === "images") return 4;
	return done.some(({ step }) => step === "stop") ? 3 : 1;
}

/** The path a porcelain status line names: the new one of a rename. */
function changedPath(line: string): string {
	const path = line.slice(3);
	const arrow = path.indexOf(" -> ");
	return arrow >= 0 ? path.slice(arrow + 4) : path;
}

/** What the checkout the units run from reads, by git, or how git failed at each (#586). */
export interface CheckoutFacts {
	/** `git status --porcelain`, one line each. */
	changes: string[] | { error: string };
	/** The commit it is at, which a rollback of this update goes back to. */
	commit: string | { error: string };
	/**
	 * Whether it holds the commit the deployment moves it to; undefined when there is no such commit
	 * to ask for, which its own refusal names.
	 */
	hasCommit: Answer | undefined;
	/**
	 * The paths under `deploy/` that differ between the two commits (`git diff --name-only`), for the
	 * plan; undefined while one of the two is not known, which its own refusal names.
	 */
	diff: string[] | { error: string } | undefined;
}

/**
 * The refusals for the checkout: each read that failed is named by the git command, before the
 * application is stopped (Product Owner, #586 "Decisions", 2), never as that command's no.
 */
function checkoutRefusals(checkout: CheckoutFacts, target: string): string[] {
	const { changes, commit, hasCommit, diff } = checkout;
	const refusals: string[] = [];
	if ("error" in changes)
		refusals.push(`the changes in the checkout ${CHECKOUT} could not be read (${changes.error})`);
	else if (changes.length > 0)
		refusals.push(
			`the checkout ${CHECKOUT} has uncommitted changes: ${changes.map(changedPath).join(", ")}`,
		);
	if (typeof commit !== "string")
		refusals.push(`the checkout ${CHECKOUT}'s own commit could not be read (${commit.error})`);
	if (hasCommit === false)
		refusals.push(
			`the checkout ${CHECKOUT} does not hold ${target.slice(0, 7)}: fetch the bundle into it first (production-foundation.md §7.9 "Installing it", step 1)`,
		);
	else if (typeof hasCommit === "object")
		refusals.push(
			`whether the checkout ${CHECKOUT} holds ${target.slice(0, 7)} could not be told (${hasCommit.error})`,
		);
	if (diff !== undefined && "error" in diff)
		refusals.push(
			`what changes in the checkout ${CHECKOUT} between ${typeof commit === "string" ? commit.slice(0, 7) : "its unread commit"} and ${target.slice(0, 7)} could not be read (${diff.error})`,
		);
	return refusals;
}

/** 03:00 Asia/Bangkok (UTC+7, no daylight saving) is 20:00 UTC; the half hour before it. */
const NIGHT_UTC_MINUTE = 20 * 60;
const NIGHT_MARGIN_MINUTES = 30;

/**
 * Why an update or a rollback may not begin because of the nightly Recovery Set, or nothing:
 * neither overlaps the night's run (#460's note on #463), so each refuses while the run runs, while
 * that could not be read (#586), and in the half hour before 03:00 Asia/Bangkok, before the
 * approval and again after it; from 03:00 the run's own state decides.
 */
export function nightRefusal(
	now: Date,
	nightRunning: Answer,
	action: "update" | "rollback",
): string | undefined {
	const never = `${action === "update" ? "an update" : "a rollback"} never overlaps it`;
	if (nightRunning === true) return `the nightly Recovery Set is running: ${never}`;
	if (typeof nightRunning === "object")
		return `whether the nightly Recovery Set runs could not be read (${nightRunning.error}): ${never}`;
	const minute = now.getUTCHours() * 60 + now.getUTCMinutes();
	if (minute >= NIGHT_UTC_MINUTE - NIGHT_MARGIN_MINUTES && minute < NIGHT_UTC_MINUTE)
		return `the nightly Recovery Set starts at 03:00 Asia/Bangkok, less than 30 minutes away: ${never}`;
	return undefined;
}

/** What an update and a rollback both read of what their steps after the stop need. */
interface NeededReads {
	/** The image the installed application unit pins, or why it cannot be read. */
	installedPin: string | { error: string };
	/**
	 * What the install will do at the commit the deployment moves to, or how git failed to read the
	 * units there; undefined when the checkout does not hold that commit, which its own refusal
	 * names.
	 */
	install: InstallPlan | { error: string } | undefined;
	/** The line that names the application's environment file when it is there and does not open. */
	environment: { error: string } | undefined;
	/** What the site step's request needs on the rehearsal machine to trust the proxy (#534). */
	testCa: {
		/** Whether the Internal Test CA's file is there. */
		there: Answer;
		/**
		 * `NODE_EXTRA_CA_CERTS`: the file whose certificates Node trusts besides its own, read only as
		 * the process starts (Node 26.13.0 doc/api/cli.md); an empty value is as none
		 * (src/crypto/crypto_context.cc `extra_root_certs_file`).
		 */
		named: string | undefined;
	};
}

/** What an update reads before it asks for the Operator's approval. */
export interface UpdateFacts extends NeededReads {
	/** The Release's `record.json`, as read from its folder. */
	record: ReleaseRecord;
	/** The Release's folder, as the command reads it. */
	folder: string;
	/** The names in the Release's folder. */
	folderFiles: string[];
	/**
	 * The image the application unit pins at the record's deployment-configuration commit; undefined
	 * when the checkout does not hold that commit, or git could not read its units, which their own
	 * refusals name.
	 */
	targetPin: string | { error: string } | undefined;
	checkout: CheckoutFacts;
	/** Whether the nightly Recovery Set's service runs, or another run holds its lock. */
	nightRunning: Answer;
	/** The application unit's state, as `systemctl --user is-active` prints it. */
	appState: string | { error: string };
	/** The application images on the host, of which the plan names those the update removes. */
	images: readonly ListedImage[] | { error: string };
	now: Date;
	/** The deployment's record: "none" before its first update on this host. */
	state: StateRead;
}

/**
 * The refusals for what the steps after the stop need and cannot read, one line each: the installed
 * units (Product Owner, #585 comment 7772870703, decision 2), the commit's own, without which no
 * installed unit was compared, and the application's environment file, which its start and a
 * restore read (comment 7774285980, decisions 3 and 4). The installed application unit is left out
 * when the read of its pin already refuses it.
 */
function unreadRefusals(reads: NeededReads, commit: string): string[] {
	const { installedPin, install, environment } = reads;
	const refusals: string[] = [];
	if (install !== undefined && "error" in install)
		refusals.push(
			`the units the checkout ${CHECKOUT} holds at ${commit.slice(0, 7)} could not be read (${install.error})`,
		);
	else {
		const pinRefused = typeof installedPin !== "string";
		for (const { path, error } of install?.unreadable ?? [])
			if (!(pinRefused && path === APP_UNIT)) refusals.push(error);
	}
	if (environment !== undefined) refusals.push(environment.error);
	return refusals;
}

/**
 * Why the site step could not trust the proxy's certificate, or nothing: on a machine that has the
 * Internal Test CA's file, `NODE_EXTRA_CA_CERTS` must name it (#534). The line ends in the command
 * to run, in the form production-foundation.md §7.13 owns.
 */
function testCaRefusals({ there, named }: NeededReads["testCa"], command: string): string[] {
	if (typeof there === "object") return [there.error];
	if (!there || named === TEST_CA_FILE) return [];
	return [
		`this machine has the Internal Test CA's file ${TEST_CA_FILE}, and NODE_EXTRA_CA_CERTS ${named ? "names another file" : "is not set"}: the site step would not trust the proxy's certificate. Run it in this form (production-foundation.md §7.12): systemd-run --user --pipe --wait --collect --same-dir --unit=songhealth-operator-run --setenv=NODE_EXTRA_CA_CERTS=${TEST_CA_FILE} ~/.local/bin/${command}`,
	];
}

/**
 * Why an update refuses before it asks for the approval, one line each: none for one it may ask.
 */
export function updateRefusals(facts: UpdateFacts): string[] {
	const { record, state } = facts;
	const failures = recordFailures(record);
	if (failures.length > 0) return failures;
	const unfinished = state !== "none" && !("error" in state) && state.status !== "done";
	const refusals: string[] = [];
	if (record.deploymentConfigCommit === null)
		refusals.push(
			`${record.version}'s record names no deployment-configuration commit: pin it first (node scripts/release.ts pin, then pinned; production-foundation.md §7.7)`,
		);
	for (const file of [archiveName(record.version), `${archiveName(record.version)}.sha256`])
		if (!facts.folderFiles.includes(file)) refusals.push(`the Release's folder holds no ${file}`);
	if (typeof facts.installedPin !== "string") refusals.push(facts.installedPin.error);
	else if (facts.installedPin === pinnedImage(record))
		refusals.push(`the unit already pins ${facts.installedPin}: ${record.version} is deployed`);
	refusals.push(...unreadRefusals(facts, record.deploymentConfigCommit ?? ""));
	refusals.push(
		...testCaRefusals(facts.testCa, `node scripts/deployment.ts update ${facts.folder}`),
	);
	if (record.deploymentConfigCommit !== null) {
		if (facts.targetPin === undefined) {
			// The commit that is missing, or whose units git could not read, has its own refusal.
		} else if (typeof facts.targetPin !== "string") refusals.push(facts.targetPin.error);
		else if (facts.targetPin !== pinnedImage(record))
			refusals.push(
				`the unit at ${record.deploymentConfigCommit.slice(0, 7)} pins ${facts.targetPin}, not the record's ${pinnedImage(record)}`,
			);
		refusals.push(...checkoutRefusals(facts.checkout, record.deploymentConfigCommit));
	}
	const night = nightRefusal(facts.now, facts.nightRunning, "update");
	if (night !== undefined) refusals.push(night);
	// Refused before asking, as the set step would fail after the checksum and the load (Product
	// Owner, #463 comment 7254662611).
	if (typeof facts.appState !== "string")
		refusals.push(
			`whether the application runs could not be read (${facts.appState.error}): an update first takes a Recovery Set, which the night's run takes of a running application only (production-foundation.md §7.9)`,
		);
	else if (facts.appState !== "active") {
		// After a run that did not end well, or with a record that cannot be read, the record's own
		// refusal says what comes first, which no start is: the database may be partial (#592).
		const start =
			unfinished || (typeof state === "object" && "error" in state)
				? ""
				: `; start it (systemctl --user start songhealth-app.service), or roll back when its start fails (§7.12 "When a start fails")`;
		refusals.push(
			`the application is not running (${facts.appState}): an update first takes a Recovery Set, and the night's run takes none of an application that is not running (production-foundation.md §7.9)${start}`,
		);
	}
	if ("error" in facts.images)
		refusals.push(
			`the images to remove after the update could not be listed (${facts.images.error})`,
		);
	if (typeof state === "object" && "error" in state) refusals.push(stateError(state));
	else if (unfinished) {
		const target = state.action === "rollback" ? state.previous : state.current;
		const ended = state.status === "started" ? "did not end" : `ended ${state.status}`;
		refusals.push(
			`the last ${state.action}, to ${target?.version ?? "an unrecorded Release"} at ${state.time}, ${ended}: finish it with a rollback first (${wayBack(state)})`,
		);
	}
	return refusals;
}

/** The archive as the host reads it: its SHA-256 and its size, or the line that says it cannot. */
export type ArchiveRead = { sha256: string; bytes: number } | { error: string };

/**
 * Why the archive moved to the host is not the record's, one line each: none for one the update
 * loads. It holds the record's SHA-256 and size, and its `.sha256` file, one `sha256sum -c` line
 * naming it (#455's note on #463), names the record's SHA-256 too: each is checked on its own.
 */
export function checksumFailures(input: {
	record: ReleaseRecord;
	sumsFile: TextRead;
	actual: ArchiveRead;
}): string[] {
	const { record, actual } = input;
	const file = record.archive.file;
	const failures: string[] = [];
	if (typeof input.sumsFile === "object") failures.push(input.sumsFile.error);
	else {
		const lines = (input.sumsFile ?? "").split("\n").filter((line) => line !== "");
		const named = lines.length === 1 ? /^([0-9a-f]{64}) {2}(.+)$/.exec(lines[0]) : null;
		if (named === null || named[2] !== file)
			failures.push(`${file}.sha256 is not one line of sha256sum -c naming ${file}`);
		else if (named[1] !== record.archive.sha256)
			failures.push(`${file}.sha256 names ${named[1]}, not the record's ${record.archive.sha256}`);
	}
	if ("error" in actual) return [...failures, actual.error];
	if (actual.sha256 !== record.archive.sha256)
		failures.push(
			`the archive's SHA-256 is ${actual.sha256}, not the record's ${record.archive.sha256}: the copy differs`,
		);
	if (actual.bytes !== record.archive.bytes)
		failures.push(
			`the archive holds ${actual.bytes} bytes, not the record's ${record.archive.bytes}: the copy differs`,
		);
	return failures;
}

/**
 * Why the image the archive loaded is not the record's: its digest, read after `podman load`,
 * undefined when there is no such image, or how podman failed to read it.
 */
export function digestFailures(
	record: ReleaseRecord,
	loaded: string | undefined | { error: string },
): string[] {
	if (loaded === undefined) return [`the archive loaded no ${record.image}`];
	if (typeof loaded === "object")
		return [`the loaded image ${record.image} could not be read (${loaded.error})`];
	return loaded === record.digest
		? []
		: [`loaded, ${record.image} reads ${loaded}, not the record's ${record.digest}`];
}

/** Where the night's run keeps its result and its sets, as the Operator types them. */
const NIGHT = nightPaths("~");

/** A set's three files, in name order. */
const SET_FILES = [DATABASE_FILE, MANIFEST_FILE, MEDIA_FILE].sort();

/** A set in ~/recovery-sets as read, or the line that names what of it cannot be read. */
export type SetRead =
	| {
			/** The names in its folder, or undefined when there is no such folder. */
			files: readonly string[] | undefined;
			/** Its manifest's `serves`, or undefined when there is none to read in it. */
			serves: string | undefined;
	  }
	| { error: string };

/** Whether a folder's names are a set's three files, no more and no fewer. */
function isWholeSet(files: readonly string[] | undefined): boolean {
	return files !== undefined && [...files].sort().join("/") === SET_FILES.join("/");
}

/** What a night's result says of the application at its end: null when that could not be read. */
function applicationRuns(appRunning: unknown): string {
	if (appRunning === true) return "the application runs";
	if (appRunning === false) return "the application is not running";
	return "the application's state could not be read";
}

/**
 * The Recovery Set the update takes before it changes anything: the night's run by hand (T028's
 * precedent, production-foundation.md §7.10 step 2), whose lock keeps the 03:00 run out and whose
 * set the host's backup takes off the host. It is the set the run kept after the update began,
 * whole in the folder of finished sets, taken while the unit pinned the image that runs, so that a
 * rollback with data can restore it under that image (§7.6). Anything else is the refusal "a
 * missing pre-update Recovery Set" (#463 AC2), and the update changes nothing.
 */
export function preUpdateSet(input: {
	/** When the update began, before the run. */
	began: Date;
	/**
	 * The run's result file: its JSON, apart from what the command says of one it could not read;
	 * undefined when it is missing or not JSON.
	 */
	result: { value: unknown } | { error: string } | undefined;
	/** The set the result names. */
	set: SetRead;
	/** The image the installed unit pins. */
	running: string;
}): { set: string } | { refusal: string } {
	const missing = (why: string) => ({ refusal: `no pre-update Recovery Set: ${why}` });
	const { result, set } = input;
	if (result !== undefined && "error" in result) return missing(result.error);
	const night = (result?.value ?? null) as Record<string, unknown> | null;
	const time = typeof night?.time === "string" ? new Date(night.time) : undefined;
	if (
		night === null ||
		typeof night !== "object" ||
		time === undefined ||
		Number.isNaN(time.getTime()) ||
		typeof night.set !== "string" ||
		typeof night.result !== "string"
	)
		return missing(`the night's run by hand left no result to read in ${NIGHT.result}`);
	if (night.result !== "ok" || night.complete !== true) {
		const how =
			night.result === "refused"
				? "was refused"
				: `failed at ${typeof night.failedStep === "string" ? night.failedStep : "an unnamed step"}`;
		return missing(
			`the night's run by hand ${how} (${typeof night.reason === "string" ? night.reason : "no reason given"}); ${applicationRuns(night.appRunning)}`,
		);
	}
	if (time.getTime() < input.began.getTime())
		return missing(
			`the newest result, ${night.time as string}, is from before this update began at ${input.began.toISOString()}`,
		);
	if ("error" in set) return missing(set.error);
	if (!isWholeSet(set.files))
		return missing(`${NIGHT.finished}/${night.set} does not hold a set's three files`);
	if (set.serves !== input.running)
		return missing(
			`${night.set} was taken while the unit pinned ${set.serves ?? "an unreadable image"}, not the running ${input.running}`,
		);
	return { set: night.set };
}

const IMAGE_LINE = /^Image=(.*)$/;
const PINNED = /^localhost\/songhealth-app:[^@\s]+@sha256:[0-9a-f]{64}$/;

/** The image an application unit's one `Image=` line pins by its version and digest. */
export function pinnedOf(unit: string): string | { error: string } {
	const images = unit.split("\n").flatMap((line) => IMAGE_LINE.exec(line)?.[1] ?? []);
	if (images.length === 0) return { error: "the application unit holds no Image= line" };
	if (images.length > 1)
		return { error: `the application unit holds ${images.length} Image= lines` };
	const image = images[0];
	if (!PINNED.test(image))
		return {
			error: `the application unit pins ${image}, not an image of localhost/songhealth-app by its version and digest`,
		};
	return image;
}

/** A unit file the checkout holds, beside the installed copy of it. */
export interface UnitFile {
	/** Its path in the checkout: `deploy/quadlet/<name>` or `deploy/systemd/<name>`. */
	path: string;
	/**
	 * The five Quadlet units, always installed (§4.7 step 4), or a unit of deploy/systemd, a timer
	 * or the service it starts (§7.9, §7.11).
	 */
	kind: "quadlet" | "systemd";
	source: string;
	/** The installed copy, undefined when none is installed. */
	installed: TextRead;
}

/** A unit whose installed copy is there and cannot be read, and the line that says so. */
interface UnreadableUnit {
	/** Its path in the checkout. */
	path: string;
	error: string;
}

/** What the deployment does with each unit of the checkout, by its path there. */
export interface InstallPlan {
	copy: string[];
	notInstalled: string[];
	unreadable: UnreadableUnit[];
}

/**
 * Which units the deployment copies from the checkout: each Quadlet unit that differs or is
 * missing, and each timer's unit that is installed and differs (#460's and #462's notes on #463).
 * A timer's unit that is not installed stays so and is named: installing and enabling it is its own
 * section's step. One whose installed copy cannot be read is neither: the deployment does not go on
 * with it.
 */
export function installPlan(files: readonly UnitFile[]): InstallPlan {
	const plan: InstallPlan = { copy: [], notInstalled: [], unreadable: [] };
	for (const { path, kind, source, installed } of files) {
		if (installed === source) continue;
		if (typeof installed === "object") plan.unreadable.push({ path, error: installed.error });
		else if (kind === "systemd" && installed === undefined) plan.notInstalled.push(path);
		else plan.copy.push(path);
	}
	return plan;
}

/**
 * What the deployment changes, for the plan shown before the approval: each unit the install will
 * copy, the units of the target commit against their installed copies (`installPlan`), which a
 * diff between the two commits can miss (#463 update 1: a unit installed from an earlier commit);
 * each timer's unit that stays uninstalled; and the site file, when it changes between the two
 * commits (`git diff --name-only` under `deploy/`), which is root's (production-host-contract.md
 * item 1).
 */
export function deployChanges(input: {
	diff: readonly string[];
	/** With no unit that cannot be read, which is refused before the plan is shown. */
	install: Pick<InstallPlan, "copy" | "notInstalled">;
}): string[] {
	const site = input.diff
		.filter((path) => path.startsWith("deploy/caddy/"))
		.map(
			(path) =>
				`${path} changes: the site file is the Operator's, installed as root (production-foundation.md §4.7 step 1), not by this deployment`,
		);
	const lines = [
		...site,
		...input.install.copy.map(
			(path) => `${path} differs from its installed copy: this deployment installs it`,
		),
		...input.install.notInstalled.map(
			(path) =>
				`${path} is not installed here, and stays so: installing it is its own section's step`,
		),
	];
	return lines.length > 0
		? lines
		: ["no unit differs from its installed copy, and the site file does not change"];
}

/** The startup gate's last verdict (tests/operations/verify-startup.sh). */
const GATE_PASS = "t013: T013 startup acceptance gate: PASS";
/** S3's count before the apply, which S4 then applies (tests/operations/verify-startup.sh). */
const S3_STATE =
	/^t013: \[S3\] INFO migration state before apply: applied=\d+ pending=(\d+) unknown=\d+$/;

/**
 * What the starts during a step show, read from the application unit's journal since the step
 * began (`journalctl -o cat`): whether the gate passed, and how many migrations were applied, S3's
 * `pending` count at the step's first start, the database as it was before the step, whose
 * migrations a start that then failed leaves applied. A start that never reached S3
 * applied none, since the apply is S4. An unreadable journal, or one that shows the gate past S3
 * (an S4 line or its PASS) without S3's line, leaves the count unknown, which refuses the
 * image-only rollback too (Product Owner, #463 comment 7253262881). Whether the gate passed is not
 * known either when the journal could not be read (#586), and one without a line was not: a start
 * leaves the user manager's own at least (systemd 262; Product Owner, #586 comment 7790951100).
 */
export function gateOutcome(lines: readonly string[] | { error: string }): {
	passed: Answer;
	migrationsApplied: number | null;
} {
	if ("error" in lines)
		return {
			passed: { error: `the startup gate's lines could not be read (${lines.error})` },
			migrationsApplied: null,
		};
	if (lines.length === 0)
		return gateOutcome({ error: "the journal holds no line since the start" });
	const counts = lines.flatMap((line) => S3_STATE.exec(line)?.[1] ?? []).map(Number);
	const passed = lines.includes(GATE_PASS);
	const pastS3 = passed || lines.some((line) => line.startsWith("t013: [S4]"));
	return {
		passed,
		migrationsApplied: counts.length === 0 ? (pastS3 ? null : 0) : (counts[0] ?? null),
	};
}

/** An image as `podman images --format json localhost/songhealth-app` lists it (Podman 5.7.0). */
export interface ListedImage {
	Digest: string;
	Names?: string[] | null;
	Size: number;
}

/**
 * Which application images stay on the host, and which go: the ones the given pins name stay, the
 * current and the previous Release's (spec #450 "Releases": at least the two latest), with the
 * space each takes; every other is removed by `podman rmi localhost/songhealth-app@<digest>`, by
 * its digest, never by a prune (#463 AC5). Its archive stays off the host with its record.
 */
export function imagePlan(
	images: readonly ListedImage[],
	keep: readonly string[],
): { kept: { name: string; bytes: number }[]; remove: string[] } {
	const keptDigests = new Set(keep.map(digestOf));
	const byName = (image: ListedImage) =>
		image.Names?.[0] ?? `localhost/songhealth-app@${image.Digest}`;
	const kept = images
		.filter((image) => keptDigests.has(image.Digest))
		.map((image) => ({ name: byName(image), bytes: image.Size }))
		.sort((a, b) => (a.name < b.name ? -1 : 1));
	const remove = images
		.filter((image) => !keptDigests.has(image.Digest))
		.map((image) => `localhost/songhealth-app@${image.Digest}`)
		.sort();
	return { kept, remove };
}

/** Where the deployment records what it deployed, as the Operator types it. */
const STATE_FILE = "~/.local/state/songhealth/deployment.json";

/** A Release as it runs on the host: its image pinned by digest, and the checkout's commit. */
interface Deployed {
	version: string;
	image: string;
	checkout: string;
}

/**
 * The deployment's record of its last update or rollback, written when it begins changing things
 * and again when it ends, so that a failed update can still be rolled back.
 */
export interface DeploymentState {
	/** When the update or the rollback began, in UTC. */
	time: string;
	action: "update" | "rollback";
	status: "started" | "done" | "failed";
	/** What the update deploys; after a rollback, what it went back to. */
	current: Deployed;
	/** What a rollback goes back to: the Release the update replaced; none after a rollback. */
	previous: Deployed | null;
	/** The set in ~/recovery-sets taken before the update, which a rollback with data restores. */
	preUpdateSet: string | null;
	/**
	 * The migrations the action's start applied (gateOutcome); null until read, and 0 once a rollback
	 * has restored the update's set, which holds none of them.
	 */
	migrationsApplied: number | null;
	/**
	 * Whether a rollback's restore began and is not recorded as passed, while the database may be
	 * empty or partial. A record of 1.1.0's or an earlier Release's has no such fact (#592).
	 */
	restoreUnfinished?: boolean;
}

export type StateRead = DeploymentState | "none" | { error: string };

function stateError(state: { error: string }): string {
	return `the deployment's record ${STATE_FILE} ${state.error}`;
}

/** The version a pin names: `localhost/songhealth-app:<version>@sha256:<hex>`. */
export function versionOf(pin: string): string {
	return pin.slice(pin.indexOf(":") + 1, pin.indexOf("@"));
}

/** The digest a pin names, `sha256:<hex>`. */
export function digestOf(pin: string): string {
	return pin.slice(pin.indexOf("@") + 1);
}

/** What an update records once it has taken its set, before it stops the application. */
export function startedUpdate(input: {
	began: Date;
	record: ReleaseRecord;
	/** The image the installed unit pinned, and the checkout's commit, before the update. */
	running: string;
	checkout: string;
	set: string;
}): DeploymentState {
	return {
		time: input.began.toISOString(),
		action: "update",
		status: "started",
		current: {
			version: input.record.version,
			image: pinnedImage(input.record),
			checkout: input.record.deploymentConfigCommit ?? "",
		},
		previous: { version: versionOf(input.running), image: input.running, checkout: input.checkout },
		preUpdateSet: input.set,
		migrationsApplied: null,
		restoreUnfinished: false,
	};
}

/**
 * Whether the last rollback's restore began and has not passed, or nothing where that is not known:
 * the record of a rollback that did not end well and says nothing of it (Product Owner, #592
 * comment 7794371515, decision 2). An update restores nothing.
 */
function restoreUnfinished(state: DeploymentState): boolean | undefined {
	if (state.restoreUnfinished !== undefined) return state.restoreUnfinished;
	return state.action === "rollback" && state.status !== "done" ? undefined : false;
}

/**
 * What a rollback records when it begins changing things: the update's Releases, its set and its
 * count stay, so that one that fails, recorded `failed`, can be tried again, and an update is
 * refused until one ends well. What an earlier rollback's restore left stays too, unknown included,
 * until this one's own restore.
 */
export function rollingBack(state: DeploymentState, began: Date): DeploymentState {
	const unfinished = restoreUnfinished(state);
	return {
		...state,
		time: began.toISOString(),
		action: "rollback",
		status: "started",
		...(unfinished === undefined ? {} : { restoreUnfinished: unfinished }),
	};
}

/**
 * What a rollback records once its restore has passed. The set was taken before the update, and the
 * restore has compared the migrations with the set's, so the update's count refuses nothing any
 * more (Product Owner, #592 comment 7794924851).
 */
export function setRestored(state: DeploymentState): DeploymentState {
	return { ...state, restoreUnfinished: false, migrationsApplied: 0 };
}

/**
 * What a rollback that ended well records: the previous Release is current and none is left to
 * go back to.
 */
export function rolledBack(
	state: DeploymentState,
	input: { began: Date; migrationsApplied: number | null },
): DeploymentState {
	return {
		time: input.began.toISOString(),
		action: "rollback",
		status: "done",
		current: state.previous ?? state.current,
		previous: null,
		preUpdateSet: null,
		migrationsApplied: input.migrationsApplied,
		restoreUnfinished: false,
	};
}

function isDeployed(value: unknown): value is Deployed {
	const d = value as Deployed | null;
	return (
		typeof d === "object" &&
		d !== null &&
		typeof d.version === "string" &&
		typeof d.image === "string" &&
		typeof d.checkout === "string"
	);
}

/** The deployment's record read back: one it wrote, or why not. */
export function parseState(text: string): DeploymentState | { error: string } {
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch {
		return { error: "is not JSON" };
	}
	const s = value as DeploymentState | null;
	const valid =
		typeof s === "object" &&
		s !== null &&
		typeof s.time === "string" &&
		(s.action === "update" || s.action === "rollback") &&
		(s.status === "started" || s.status === "done" || s.status === "failed") &&
		isDeployed(s.current) &&
		(s.previous === null || isDeployed(s.previous)) &&
		(s.preUpdateSet === null || typeof s.preUpdateSet === "string") &&
		(s.migrationsApplied === null || Number.isSafeInteger(s.migrationsApplied)) &&
		(s.restoreUnfinished === undefined || typeof s.restoreUnfinished === "boolean");
	return valid ? s : { error: "is not a record the deployment wrote" };
}

const ROLLBACK = "node scripts/deployment.ts rollback";
const ROLLBACK_WITH_DATA = `${ROLLBACK} --restore`;

/**
 * Why a rollback to the previous image alone is refused for what the record says of the database,
 * one line each: a restore that may have left it partial (Product Owner, #592 comment 7794371515,
 * decisions 1 and 2), and an update that applied a migration (#463 comment 7252236864, decision 2)
 * or whose count was not read (comment 7253262881), since the previous image's startup gate refuses
 * a database with a migration its build does not know (verify-startup.sh S3).
 */
function imageAloneRefusals(state: DeploymentState): string[] {
	const withData = `roll back with data (${ROLLBACK_WITH_DATA})`;
	const refusals: string[] = [];
	const unfinished = restoreUnfinished(state);
	if (unfinished !== false) {
		const why =
			unfinished === true
				? "the last rollback's restore began and is not recorded as passed"
				: "the record does not say whether the last rollback's restore passed";
		refusals.push(`${why}, so the database may be empty or partial: ${withData}`);
	}
	const count = state.migrationsApplied;
	if (count === null)
		refusals.push(`no count of the migrations the update's start applied was read: ${withData}`);
	else if (count > 0)
		refusals.push(
			`the update's start applied ${count} migration${count === 1 ? "" : "s"}, which ${state.previous?.version ?? "the previous Release"}'s startup gate refuses: ${withData}`,
		);
	return refusals;
}

/**
 * The command that is the way back from what the record says: with data where the image alone is
 * refused (Product Owner, #592 comment 7794371515, decision 3). With no record to read, the plain
 * one, which names that and changes nothing.
 */
export function wayBack(state: StateRead): string {
	if (state === "none" || "error" in state) return ROLLBACK;
	return imageAloneRefusals(state).length > 0 ? ROLLBACK_WITH_DATA : ROLLBACK;
}

/** What a rollback reads before it asks for the Operator's approval. */
export interface RollbackFacts extends NeededReads {
	state: StateRead;
	/** Whether the update's set is restored as well (`--restore`). */
	restore: boolean;
	/** Whether the previous Release's image is in the host's storage, by its digest. */
	previousImagePresent: Answer;
	/** The checkout, and whether it holds the previous Release's commit. */
	checkout: CheckoutFacts;
	nightRunning: Answer;
	now: Date;
	/** The update's set. */
	set: SetRead;
}

/**
 * Why a rollback refuses before it asks for the approval, one line each: none for one it may ask.
 */
export function rollbackRefusals(facts: RollbackFacts): string[] {
	const { state } = facts;
	if (state === "none")
		return [`no deployment is recorded in ${STATE_FILE}: there is nothing to roll back`];
	if ("error" in state) return [stateError(state)];
	const { current, previous } = state;
	if (previous === null)
		return [
			`the deployment records no Release before ${current.version}: a rollback goes back once, to the Release an update replaced`,
		];
	const refusals: string[] = [];
	const pin = facts.installedPin;
	if (typeof pin !== "string") refusals.push(pin.error);
	else if (pin !== current.image && pin !== previous.image)
		refusals.push(
			`the unit pins ${pin}, neither ${current.version}'s nor ${previous.version}'s image the deployment records: it was changed by hand`,
		);
	refusals.push(...unreadRefusals(facts, previous.checkout));
	refusals.push(...testCaRefusals(facts.testCa, facts.restore ? ROLLBACK_WITH_DATA : ROLLBACK));
	if (typeof facts.previousImagePresent === "object")
		refusals.push(
			`whether the previous image ${previous.image} is in the host's storage could not be told (${facts.previousImagePresent.error})`,
		);
	else if (!facts.previousImagePresent)
		refusals.push(
			`the previous image ${previous.image} is not in the host's storage: load its Release's archive first (production-foundation.md §4.7 step 3)`,
		);
	// An update before #586 could record none, when git could not read the checkout's commit.
	if (previous.checkout === "")
		refusals.push(
			`the deployment's record ${STATE_FILE} names no commit to go back to for ${previous.version}`,
		);
	refusals.push(...checkoutRefusals(facts.checkout, previous.checkout));
	const night = nightRefusal(facts.now, facts.nightRunning, "rollback");
	if (night !== undefined) refusals.push(night);
	if (!facts.restore) return [...refusals, ...imageAloneRefusals(state)];
	const set = state.preUpdateSet;
	if (set === null) refusals.push("the deployment records no Recovery Set taken before the update");
	else if ("error" in facts.set) refusals.push(facts.set.error);
	else if (!isWholeSet(facts.set.files))
		refusals.push(
			`${NIGHT.finished}/${set} does not hold a set's three files: the nightly run keeps seven sets, and an older one has gone`,
		);
	else if (facts.set.serves !== previous.image)
		refusals.push(
			`${set} was taken while the unit pinned ${facts.set.serves ?? "an unreadable image"}, not ${previous.version}'s ${previous.image}`,
		);
	return refusals;
}
