// Updating the host to a Release and rolling it back (#463; spec #450 "Releases";
// production-foundation.md §7.12), run on the host as the Deployment account:
//
//   node scripts/deployment.ts update <folder>    the Release's record.json, archive and .sha256
//   node scripts/deployment.ts rollback           back to the image the update replaced
//   node scripts/deployment.ts rollback --restore and the update's Recovery Set restored
//
// It runs from a checkout of its own, ~/songhealth-deployment at the Release's commit, and moves
// ~/songhealth-checkout, which the host's units run from (§7.9), to the Release's
// deploymentConfigCommit, and back on a rollback. Before it changes anything it shows what it will
// do and waits for the Operator's typed "yes" (spec #450, step 5). Then an update checks the
// archive against the record and its .sha256 file, loads it and compares the image's digest with
// the record's, takes the Recovery Set before the update by the nightly run by hand (§7.9; T028's
// precedent, §7.10 step 2), stops the application, moves the checkout, installs the units that
// changed, starts the application and reads the startup gate's verdict and the migrations it
// applied, then readiness and the site through the host's proxy, and removes every application
// image but the current and the previous one by its digest. A rollback goes back once: the
// checkout, the units and the image the update replaced, and with --restore the update's set,
// through recovery-set.ts restore, which asks for its own two "yes". An image-only rollback after
// an update that applied a migration is refused (Product Owner, #463 comment 7252236864, decision
// 2), and while the last rollback's restore may have left the database partial (#592). Its record
// is ~/.local/state/songhealth/deployment.json. The rules are scripts/deployment/plan.ts's. Exit
// status 0: done; 1: refused, not approved or stopped before the application was stopped, which
// changed nothing that runs; 2: a wrong command line; 3: failed after the application was stopped,
// when the runtime may be partial and the rollback is the way back, or when the record could not be
// written at the end, when it still says "started"; 4: the update's new Release runs and answers,
// but its images step failed, so an older image may stay. They hold too when the command's own
// output cannot be written (a full disk, a closed pipe, #568). It asks whether a write has failed
// after the typed "yes", and again just before an update takes its Recovery Set, and stops there
// with 1; after that a lost output stops nothing, and the exit status alone reports. A restore it
// runs is the previous Release's: from #566 on it asks for itself and refuses before its reset,
// which ends the rollback with 3. An error thrown along the way fails its step, named by its code
// and frames, never its message. It reads no secret and prints none.

import { spawnSync, type SpawnSyncOptions, type SpawnSyncReturns } from "node:child_process";
import { createHash } from "node:crypto";
import {
	copyFileSync,
	createReadStream,
	mkdirSync,
	readdirSync,
	readFileSync,
	readSync,
	renameSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";

import {
	type Answer,
	exitAnswer,
	holdsObject,
	isMissing,
	openError,
	OUTPUT_LOST,
	outputFailed,
	outputLost,
	printedState,
	thrownWhere,
	toolEnding,
} from "./command-failure.ts";
import {
	APP_UNIT,
	approved,
	type ArchiveRead,
	type CheckoutFacts,
	checksumFailures,
	deployChanges,
	type DeploymentState,
	digestFailures,
	digestOf,
	type Done,
	exitStatus,
	gateOutcome,
	imagePlan,
	type InstallPlan,
	installPlan,
	type ListedImage,
	nextStep,
	nightRefusal,
	parseArgs,
	parseState,
	pinnedOf,
	preUpdateSet,
	rolledBack,
	rollbackRefusals,
	rollbackSteps,
	rollingBack,
	setRestored,
	type SetRead,
	type StateRead,
	type Step,
	startedUpdate,
	TEST_CA_FILE,
	type TextRead,
	type UnitFile,
	UPDATE_STEPS,
	type UpdateFacts,
	updateRefusals,
	versionOf,
	wayBack,
} from "./deployment/plan.ts";
import { paths as nightPaths } from "./nightly-recovery-set/plan.ts";
import { DATABASE_FILE, MANIFEST_FILE, MEDIA_FILE } from "./recovery-set/plan.ts";
import { pinnedImage, type ReleaseRecord } from "./release/plan.ts";
import { siteAnswer } from "./watch/site-answer.ts";

const HOME = homedir();
const CHECKOUT = join(HOME, "songhealth-checkout");
const QUADLET_DIR = join(HOME, ".config/containers/systemd");
const SYSTEMD_DIR = join(HOME, ".config/systemd/user");
const STATE_PATH = join(HOME, ".local/state/songhealth/deployment.json");
const NIGHT = nightPaths(HOME);
const APP_SERVICE = "songhealth-app.service";
const NIGHT_SERVICE = "songhealth-recovery-set.service";
const APP_CONTAINER = "systemd-songhealth-app";
const AGENT = "songhealth-deployment";
const ENV = { ...process.env, LC_ALL: "C" };

/** Aborted once a write to this command's own output has failed. */
const LOST = outputLost([process.stdout, process.stderr]);

function say(line: string): void {
	process.stdout.write(`deployment: ${line}\n`);
}

/** How a tool that did not pass ended, or undefined when it passed. */
function failure(
	file: string,
	args: readonly string[],
	result: SpawnSyncReturns<string | Buffer>,
): string | undefined {
	return result.status === 0 ? undefined : toolEnding(file, args, result);
}

/**
 * Runs a tool with its output and its errors piped to this command, which writes the errors to the
 * terminal. A tool that held this command's own output would be ended by SIGPIPE once nobody reads
 * it (podman 6.2.1 and systemctl 262: #568 comment 7759888735), and its step would fail for it.
 */
function piped(
	file: string,
	args: readonly string[],
	options: SpawnSyncOptions = {},
): SpawnSyncReturns<string | Buffer> {
	const result = spawnSync(file, args, {
		encoding: "utf8",
		env: ENV,
		stdio: ["ignore", "pipe", "pipe"],
		maxBuffer: 64 * 1024 * 1024,
		...options,
	});
	if (result.stderr) process.stderr.write(result.stderr);
	return result;
}

/** Runs a tool: its output, or how it ended; its own errors go to the terminal. */
function run(
	file: string,
	args: readonly string[],
	options: SpawnSyncOptions = {},
): { stdout: string } | { error: string } {
	const result = piped(file, args, options);
	const error = failure(file, args, result);
	return error === undefined ? { stdout: String(result.stdout ?? "") } : { error };
}

/** A tool whose own output goes to the terminal: undefined when it passed, or how it ended. */
function step(file: string, args: readonly string[]): string | undefined {
	const result = piped(file, args);
	if (result.stdout) process.stdout.write(result.stdout);
	return failure(file, args, result);
}

function git(...args: string[]): { stdout: string } | { error: string } {
	return run("git", ["-C", CHECKOUT, ...args]);
}

/** What a tool printed, one line each but the empty ones, or how it failed. */
function linesOf(read: { stdout: string } | { error: string }): string[] | { error: string } {
	return "error" in read ? read : read.stdout.split("\n").filter((line) => line !== "");
}

/** The line that names a file or a folder that is there and cannot be read. */
function unreadable(path: string, error: unknown): { error: string } {
	return { error: `${path} cannot be read ${thrownWhere(error)}` };
}

function readText(path: string): TextRead {
	try {
		return readFileSync(path, "utf8");
	} catch (error) {
		return isMissing(error) ? undefined : unreadable(path, error);
	}
}

/**
 * The Operator's answer, read from standard input a byte at a time, so that what follows the line
 * stays for the restore, which reads its own two answers (recovery-set.ts).
 */
function answer(question: string): string | undefined {
	process.stdout.write(`deployment: ${question} [type yes]: `);
	const byte = Buffer.alloc(1);
	let line = "";
	for (;;) {
		let read: number;
		try {
			read = readSync(0, byte, 0, 1, null);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "EAGAIN") return undefined;
			Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
			continue;
		}
		if (read === 0) return line === "" ? undefined : line;
		const char = byte.toString("utf8");
		if (char === "\n") return line;
		line += char;
	}
}

/** A folder's names, as `readText` gives a file's text. */
function readNames(path: string): string[] | undefined | { error: string } {
	try {
		return readdirSync(path);
	} catch (error) {
		return isMissing(error) ? undefined : unreadable(path, error);
	}
}

/**
 * The line that names the application's environment file when it is there and does not open. Its
 * content, which holds a secret, is not read.
 */
function environmentFile(): { error: string } | undefined {
	const path = join(QUADLET_DIR, "songhealth-app.env");
	const error = openError(path);
	return error === undefined || isMissing(error) ? undefined : unreadable(path, error);
}

/** Whether the Internal Test CA's file is there, and the file this command's Node was given. */
function testCa(): UpdateFacts["testCa"] {
	const error = openError(TEST_CA_FILE);
	return {
		there: error === undefined ? true : isMissing(error) ? false : unreadable(TEST_CA_FILE, error),
		named: process.env.NODE_EXTRA_CA_CERTS,
	};
}

function installedPin(): string | { error: string } {
	const unit = readText(installedPath(APP_UNIT));
	if (unit === undefined) return { error: `no application unit is installed in ${QUADLET_DIR}` };
	return typeof unit === "string" ? pinnedOf(unit) : unit;
}

/** Whether the checkout holds a commit. */
function holdsCommit(commit: string): Answer {
	return holdsObject(`${commit}^{commit}`, (args, input) =>
		piped("git", ["-C", CHECKOUT, ...args], { input, stdio: "pipe" }),
	);
}

/** The checkout as it is, and what moving it to the target commit changes ("" for no target). */
function checkoutFacts(target: string): CheckoutFacts {
	const commit = head();
	const hasCommit = target === "" ? undefined : holdsCommit(target);
	return {
		changes: linesOf(git("status", "--porcelain")),
		commit,
		hasCommit,
		diff:
			typeof commit === "string" && hasCommit === true
				? linesOf(git("diff", "--name-only", commit, target, "--", "deploy"))
				: undefined,
	};
}

/** The commit the checkout is at, which the update records: never an empty one. */
function head(): string | { error: string } {
	const read = git("rev-parse", "HEAD");
	if ("error" in read) return read;
	const commit = read.stdout.trim();
	return /^[0-9a-f]{40,64}$/.test(commit) ? commit : { error: "git rev-parse printed no commit" };
}

/** A user unit's state, or how systemctl failed to say it. */
function activeState(unit: string): string | { error: string } {
	const args = ["--user", "is-active", unit];
	const result = spawnSync("systemctl", args, {
		encoding: "utf8",
		env: ENV,
		stdio: ["ignore", "pipe", "ignore"],
	});
	return printedState("systemctl", args, result);
}

/**
 * Whether the nightly Recovery Set runs: its service, or a live process holding its lock, which is
 * read also when the service's state is not known. A lock that cannot be read counts as none
 * (Product Owner, #582 comment 7768893469, decision 3).
 */
function nightRunning(): Answer {
	const active = activeState(NIGHT_SERVICE);
	if (typeof active !== "string") return lockHeld() || active;
	return ["active", "activating", "deactivating", "reloading"].includes(active) || lockHeld();
}

/** Whether a live process holds the night's lock. */
function lockHeld(): boolean {
	const pid = Number(readText(NIGHT.lock));
	if (!Number.isSafeInteger(pid) || pid <= 0) return false;
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return (error as NodeJS.ErrnoException).code === "EPERM";
	}
}

/** Whether the host's storage holds an image: 1 says no (podman-image-exists(1), Podman 6.2.1). */
function imageExists(image: string): Answer {
	const args = ["image", "exists", image];
	return exitAnswer("podman", args, piped("podman", args), 1);
}

/** A loaded image's digest, undefined when the storage holds no such image, or why it is unread. */
function digestOfLoaded(image: string): string | undefined | { error: string } {
	// `podman image inspect` exits 125 also for an image that is not there (Podman 6.2.1, #586).
	const there = imageExists(image);
	if (there !== true) return there === false ? undefined : there;
	const digest = run("podman", ["image", "inspect", image, "--format", "{{.Digest}}"]);
	return "error" in digest ? digest : digest.stdout.trim();
}

function readState(): StateRead {
	let text: string;
	try {
		text = readFileSync(STATE_PATH, "utf8");
	} catch (error) {
		// The planning module names the record itself.
		return isMissing(error) ? "none" : { error: `cannot be read ${thrownWhere(error)}` };
	}
	return parseState(text);
}

/** Writes the deployment's record by a rename, so a reader never sees half of it. */
function writeState(state: DeploymentState): void {
	mkdirSync(dirname(STATE_PATH), { recursive: true, mode: 0o700 });
	writeFileSync(`${STATE_PATH}.partial`, `${JSON.stringify(state, null, "\t")}\n`, { mode: 0o600 });
	renameSync(`${STATE_PATH}.partial`, STATE_PATH);
}

/** The night's result: its JSON, undefined when it is missing or not JSON, or why it is unread. */
function nightResult(): { value: unknown } | { error: string } | undefined {
	const text = readText(NIGHT.result);
	if (typeof text !== "string") return text;
	try {
		return { value: JSON.parse(text) as unknown };
	} catch {
		return undefined;
	}
}

/** A set in ~/recovery-sets: its file names, and its manifest's `serves`. */
function setFacts(set: string): SetRead {
	const folder = join(NIGHT.finished, set);
	const files = readNames(folder);
	if (files !== undefined && "error" in files) return files;
	const manifest = readText(join(folder, MANIFEST_FILE));
	if (typeof manifest === "object") return manifest;
	let serves: string | undefined;
	try {
		const value = (JSON.parse(manifest ?? "") as { serves?: unknown }).serves;
		serves = typeof value === "string" ? value : undefined;
	} catch {
		serves = undefined;
	}
	return { files, serves };
}

/**
 * The set a rollback restores, whose three files must open as well, though nothing here checks the
 * archives: the restore would refuse one it cannot read once the application is stopped (Product
 * Owner, #585 comment 7773816468, decision 1). One the folder does not list is the set's to lack.
 */
function setToRestore(set: string): SetRead {
	const facts = setFacts(set);
	if ("error" in facts) return facts;
	for (const file of [MANIFEST_FILE, DATABASE_FILE, MEDIA_FILE]) {
		if (!facts.files?.includes(file)) continue;
		const path = join(NIGHT.finished, set, file);
		const error = openError(path);
		if (error !== undefined) return unreadable(path, error);
	}
	return facts;
}

function listedImages(): ListedImage[] | { error: string } {
	const listed = run("podman", ["images", "--format", "json", "localhost/songhealth-app"]);
	if ("error" in listed) return listed;
	try {
		return JSON.parse(listed.stdout) as ListedImage[];
	} catch {
		return { error: "podman images printed no JSON" };
	}
}

/** All images' bytes as `podman system df` counts them, or undefined when it cannot be read. */
function imagesBytes(): number | undefined {
	const df = run("podman", ["system", "df", "--format", "json"]);
	if ("error" in df) return undefined;
	try {
		const rows = JSON.parse(df.stdout) as { Type?: unknown; RawSize?: unknown }[];
		const bytes = rows.find((row) => row.Type === "Images")?.RawSize;
		return typeof bytes === "number" ? bytes : undefined;
	} catch {
		return undefined;
	}
}

/**
 * What the install will do at the commit the checkout moves to, and the image the application unit
 * pins there, or why the checkout's units there could not be read; neither for a commit it does not
 * hold. Read once, so that the refusals and the plan say the same.
 */
function unitsAt(
	commit: string,
	{ hasCommit }: CheckoutFacts,
): {
	install: InstallPlan | { error: string } | undefined;
	pin: string | { error: string } | undefined;
} {
	if (hasCommit !== true) return { install: undefined, pin: undefined };
	const files = unitFiles(commit);
	if ("error" in files) return { install: files, pin: undefined };
	const unit = files.find(({ path }) => path === APP_UNIT);
	return {
		install: installPlan(files),
		pin:
			unit === undefined
				? { error: `the checkout holds no application unit at ${commit.slice(0, 7)}` }
				: pinnedOf(unit.source),
	};
}

/** Where a unit of the checkout is installed: Quadlet's folder (§4.1) or the user manager's. */
function installedPath(path: string): string {
	return join(path.startsWith("deploy/quadlet/") ? QUADLET_DIR : SYSTEMD_DIR, basename(path));
}

/**
 * The units the checkout holds, beside their installed copies: in its working tree, or at a commit
 * it holds, which the plan reads before the checkout moves.
 */
function unitFiles(commit?: string): UnitFile[] | { error: string } {
	const listed =
		commit === undefined
			? git("ls-files", "deploy/quadlet", "deploy/systemd")
			: git("ls-tree", "-r", "--name-only", commit, "--", "deploy/quadlet", "deploy/systemd");
	if ("error" in listed) return listed;
	const files: UnitFile[] = [];
	for (const path of listed.stdout.split("\n").filter((name) => name !== "")) {
		const shown = commit === undefined ? undefined : git("show", `${commit}:${path}`);
		if (shown !== undefined && "error" in shown) return shown;
		files.push({
			path,
			kind: path.startsWith("deploy/quadlet/") ? "quadlet" : "systemd",
			source: shown?.stdout ?? readFileSync(join(CHECKOUT, path), "utf8"),
			installed: readText(installedPath(path)),
		});
	}
	return files;
}

async function fileSha256(path: string): Promise<string> {
	const hash = createHash("sha256");
	for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer);
	return hash.digest("hex");
}

/**
 * The archive's SHA-256 and size, or the line that says it cannot be read. One that is not there
 * any more throws, and fails the step.
 */
async function readArchive(path: string): Promise<ArchiveRead> {
	try {
		return { sha256: await fileSha256(path), bytes: statSync(path).size };
	} catch (error) {
		if (isMissing(error)) throw error;
		return unreadable(path, error);
	}
}

/** A step's work: undefined when it passed, else why it failed. Some steps wait, others do not. */
type StepWork = () => string | undefined | Promise<string | undefined>;

/** The steps both an update and a rollback end with: the checkout, the units, the start. */
function commonSteps(input: {
	commit: string;
	pin: string;
	onStart: (migrations: number | null) => void;
}): Pick<Record<Step, StepWork>, "stop" | "checkout" | "install" | "start" | "ready" | "site"> {
	return {
		stop: () => step("systemctl", ["--user", "stop", APP_SERVICE]),
		checkout: () => {
			const moved = step("git", ["-C", CHECKOUT, "checkout", "--quiet", "--detach", input.commit]);
			if (moved !== undefined) return moved;
			const at = head();
			if (typeof at !== "string") return `the checkout's commit could not be read (${at.error})`;
			say(`the checkout is at ${at.slice(0, 7)}`);
			return at === input.commit ? undefined : `the checkout is not at ${input.commit.slice(0, 7)}`;
		},
		install: () => {
			const files = unitFiles();
			if ("error" in files) return files.error;
			const { copy, notInstalled, unreadable: unread } = installPlan(files);
			// Read before the approval too: this copy became unreadable since.
			if (unread.length > 0) return unread.map(({ error }) => error).join("; ");
			for (const path of copy) {
				const target = installedPath(path);
				copyFileSync(join(CHECKOUT, path), target);
				say(`installed ${path} as ${target}`);
			}
			for (const path of notInstalled)
				say(`${path} is not installed here, and stays so: installing it is its own section's step`);
			if (copy.length === 0) say("every unit is installed as the checkout holds it");
			else {
				const reloaded = step("systemctl", ["--user", "daemon-reload"]);
				if (reloaded !== undefined) return reloaded;
			}
			const pin = installedPin();
			if (typeof pin !== "string") return pin.error;
			return pin === input.pin ? undefined : `the installed unit pins ${pin}, not ${input.pin}`;
		},
		start: () => {
			const since = Math.floor(Date.now() / 1000);
			const started = step("systemctl", ["--user", "start", APP_SERVICE]);
			const journal = run("journalctl", [
				"--user",
				"-u",
				APP_SERVICE,
				"-o",
				"cat",
				"--no-pager",
				`--since=@${since}`,
			]);
			const { passed, migrationsApplied } = gateOutcome(linesOf(journal));
			input.onStart(migrationsApplied);
			const outcome =
				typeof passed === "object"
					? passed.error
					: `the startup gate ${passed ? "passed" : "did not pass"}`;
			say(`${outcome}; migrations applied by the start: ${migrationsApplied ?? "not read"}`);
			if (started !== undefined) return started;
			if (typeof passed === "object") return passed.error;
			return passed ? undefined : "the journal shows no PASS of the startup gate since the start";
		},
		ready: () => {
			const ready = run("podman", ["exec", APP_CONTAINER, "node", "scripts/verify-readiness.mjs"]);
			if ("error" in ready) return ready.error;
			say(ready.stdout.trim().split("\n")[0] ?? "");
			return ready.stdout.includes("songhealth readiness: ready")
				? undefined
				: "readiness is not ready";
		},
		site: async () => {
			const site = await siteAnswer(AGENT);
			if ("error" in site) return `the site through the proxy gave no answer (${site.error})`;
			say(
				`the site through the proxy answers ${site.status}${site.notice ? ", the proxy's notice" : ""}`,
			);
			return site.status === 200 && !site.notice
				? undefined
				: "the site through the proxy does not answer 200";
		},
	};
}

/** Whether a run reached its stop step: an error thrown outside the steps then exits 3, else 1. */
let stopBegan = false;

/**
 * Runs the steps in their order; each says its time, and a failed one ends the run. An error a
 * step throws fails that step, named by its code and frames (thrownWhere), so the run still
 * records how it ended.
 */
async function runSteps(
	steps: readonly Step[],
	work: Partial<Record<Step, StepWork>>,
): Promise<Done[]> {
	const done: Done[] = [];
	for (let next = nextStep(steps, done); next !== undefined; next = nextStep(steps, done)) {
		say(`${next}: ${new Date().toISOString()}`);
		if (next === "stop") stopBegan = true;
		let failed: string | undefined;
		try {
			failed = await work[next]!();
		} catch (error) {
			failed = `an unexpected error ${thrownWhere(error)}`;
		}
		if (failed !== undefined) say(`${next} FAILED: ${failed}`);
		done.push({ step: next, ok: failed === undefined });
	}
	return done;
}

/**
 * Why a run whose own output is lost stops here, or undefined. It says so on standard error too,
 * which may still be read where standard output is not.
 */
async function outputRefusal(): Promise<string | undefined> {
	if (!(await outputFailed(LOST))) return undefined;
	process.stderr.write(`deployment: REFUSED: ${OUTPUT_LOST}\n`);
	return OUTPUT_LOST;
}

/** The Operator's yes, with the output whole, then the night asked again: a late yes is refused. */
async function approval(
	question: string,
	action: "update" | "rollback",
): Promise<string | undefined> {
	const yes = approved(answer(question));
	const unread = await outputRefusal();
	if (unread !== undefined) return unread;
	if (!yes) return "not approved: nothing was changed";
	return nightRefusal(new Date(), nightRunning(), action);
}

/**
 * Ends a run: closes its record, says how it ended and gives its exit status. The way back it names
 * is the record's as it then stands, written or not.
 */
function ending(done: readonly Done[], what: string, close: () => void): number {
	const status = exitStatus(done);
	const unwritten = recordWrite("at the end", close);
	const state = activeState(APP_SERVICE);
	const app =
		typeof state === "string"
			? `the application is ${state}`
			: `the application's state could not be read (${state.error})`;
	if (status === 0) say(`done: ${what}; ${app}`);
	else if (status === 1)
		say(`stopped before the application was stopped: nothing that runs changed; ${app}`);
	else if (status === 4)
		say(
			`${what}, but the images step failed, as its line above says: an older image that stays is removed by its digest, podman rmi localhost/songhealth-app@sha256:… (production-foundation.md §7.12); ${app}`,
		);
	else
		say(
			`FAILED after the application was stopped; ${app}. The way back is ${wayBack(readState())} (production-foundation.md §7.12)`,
		);
	if (unwritten === undefined) return status;
	// The record stays as the run left it, "started", and the run exits 3 whatever it did.
	say(
		`${unwritten}: it still says "started"; the line above says how the run ended (production-foundation.md §7.12)`,
	);
	return 3;
}

/** Writes the record: undefined, or the words that say when and why it could not be written. */
function recordWrite(when: string, write: () => void): string | undefined {
	try {
		write();
		return undefined;
	} catch (error) {
		return `the record ${STATE_PATH} could not be written ${when} ${thrownWhere(error)}`;
	}
}

async function update(folder: string): Promise<number> {
	const began = new Date();
	const recordText = readText(join(folder, "record.json"));
	if (typeof recordText !== "string") {
		say(`REFUSED: ${recordText?.error ?? `${join(folder, "record.json")} cannot be read`}`);
		return 1;
	}
	let record: ReleaseRecord;
	try {
		record = JSON.parse(recordText) as ReleaseRecord;
	} catch {
		say(`REFUSED: ${join(folder, "record.json")} is not JSON`);
		return 1;
	}
	const folderFiles = readNames(folder);
	if (folderFiles !== undefined && "error" in folderFiles) {
		say(`REFUSED: ${folderFiles.error}`);
		return 1;
	}
	const commit = record.deploymentConfigCommit ?? "";
	const checkout = checkoutFacts(commit);
	const running = installedPin();
	const { install, pin } = unitsAt(commit, checkout);
	const images = listedImages();
	const refusals = updateRefusals({
		record,
		folder,
		folderFiles: folderFiles ?? [],
		installedPin: running,
		install,
		environment: environmentFile(),
		testCa: testCa(),
		targetPin: pin,
		checkout,
		nightRunning: nightRunning(),
		appState: activeState(APP_SERVICE),
		images,
		now: began,
		state: readState(),
	});
	const { commit: before, diff } = checkout;
	if (
		refusals.length > 0 ||
		typeof running !== "string" ||
		typeof before !== "string" ||
		diff === undefined ||
		"error" in diff ||
		install === undefined ||
		"error" in install ||
		"error" in images
	) {
		for (const refusal of refusals) say(`REFUSED: ${refusal}`);
		return 1;
	}
	const target = pinnedImage(record);
	say(`update from ${running}, the checkout at ${before.slice(0, 7)},`);
	say(`        to ${target}, the checkout at ${commit.slice(0, 7)}`);
	for (const line of deployChanges({ diff, install })) say(line);
	for (const ref of imagePlan(images, [target, running]).remove)
		say(`after the update the image ${ref} is removed by its digest`);
	say(
		"the application stops twice, for the night's run by hand and from the update's stop until its start ends; the site shows the proxy's notice meanwhile",
	);

	// The record as last written: undefined until a write succeeds, so the end writes only over a
	// record this run wrote. The start's count is kept apart, whether or not its write succeeded.
	let state: DeploymentState | undefined;
	let count: number | null = null;
	const save = (next: DeploymentState) => {
		writeState(next);
		state = next;
	};
	const archive = join(folder, record.archive.file);
	const done = await runSteps(UPDATE_STEPS, {
		approve: async () => approval(`deploy ${record.version} over ${versionOf(running)}?`, "update"),
		checksum: async () => {
			const failures = checksumFailures({
				record,
				sumsFile: readText(`${archive}.sha256`),
				actual: await readArchive(archive),
			});
			if (failures.length === 0) say(`${record.archive.file}: OK, the record's SHA-256 and size`);
			return failures.length > 0 ? failures.join("; ") : undefined;
		},
		load: () => {
			const loaded = run("podman", ["load", "--quiet", "--input", archive]);
			if ("error" in loaded) return loaded.error;
			const failures = digestFailures(record, digestOfLoaded(record.image));
			if (failures.length === 0) say(`${record.image} reads ${record.digest}, the record's digest`);
			else
				say(
					`the loaded image stays for the Operator to look at: remove it with podman rmi ${record.image}`,
				);
			return failures.length > 0 ? failures.join("; ") : undefined;
		},
		set: async () => {
			// The run by hand stops the site for the first time: a lost output stops the update here, and
			// nowhere after it (Product Owner, #568's Agent Brief, decision 2).
			const unread = await outputRefusal();
			if (unread !== undefined) return unread;
			// The checksum and the load take minutes: the night is asked again before its run by hand.
			const late = nightRefusal(new Date(), nightRunning(), "update");
			if (late !== undefined) return late;
			say(
				`the night's run by hand (systemctl --user start ${NIGHT_SERVICE}); its lines are in its journal`,
			);
			const night = step("systemctl", ["--user", "start", NIGHT_SERVICE]);
			if (night !== undefined) say(`the night's run: ${night}`);
			const result = nightResult();
			const named =
				result !== undefined && "value" in result
					? (result.value as { set?: unknown } | null)?.set
					: undefined;
			const taken = preUpdateSet({
				began,
				result,
				set: setFacts(typeof named === "string" ? named : ""),
				running,
			});
			if ("refusal" in taken) return taken.refusal;
			say(`the Recovery Set before the update: ${join(NIGHT.finished, taken.set)}`);
			save(startedUpdate({ began, record, running, checkout: before, set: taken.set }));
			return undefined;
		},
		...commonSteps({
			commit,
			pin: target,
			onStart: (migrations) => {
				count = migrations;
				if (state !== undefined) save({ ...state, migrationsApplied: migrations });
			},
		}),
		images: () => {
			const listed = listedImages();
			if ("error" in listed) {
				say(
					`the host's images take ${imagesBytes() ?? "an unread number of"} bytes (podman system df)`,
				);
				return listed.error;
			}
			const { kept, remove } = imagePlan(listed, [target, running]);
			const failed: string[] = [];
			for (const ref of remove) {
				const removed = step("podman", ["rmi", ref]);
				if (removed === undefined) say(`removed ${ref}`);
				else failed.push(`${ref} stays (${removed})`);
			}
			for (const image of kept) say(`kept ${image.name}: ${image.bytes} bytes`);
			say(
				`the host's images take ${imagesBytes() ?? "an unread number of"} bytes (podman system df)`,
			);
			return failed.length > 0 ? failed.join("; ") : undefined;
		},
	});
	const status = exitStatus(done);
	const last = state;
	return ending(done, `${record.version} runs`, () => {
		if (last === undefined) return;
		// A start that never ran applied no migration; a failed images step leaves the new Release
		// running, so the update ended well (exit 4).
		save({
			...last,
			status: status === 0 || status === 4 ? "done" : "failed",
			migrationsApplied: done.some(({ step: s }) => s === "start") ? count : 0,
		});
	});
}

async function rollback(restore: boolean): Promise<number> {
	const began = new Date();
	const state = readState();
	const recorded = typeof state === "object" && !("error" in state) ? state : undefined;
	const previous = recorded?.previous ?? undefined;
	const set = recorded?.preUpdateSet ?? undefined;
	const checkout = checkoutFacts(previous?.checkout ?? "");
	const { install } = unitsAt(previous?.checkout ?? "", checkout);
	const refusals = rollbackRefusals({
		state,
		restore,
		installedPin: installedPin(),
		install,
		environment: environmentFile(),
		testCa: testCa(),
		previousImagePresent:
			previous !== undefined && imageExists(`localhost/songhealth-app@${digestOf(previous.image)}`),
		checkout,
		nightRunning: nightRunning(),
		now: began,
		set: set === undefined ? { files: undefined, serves: undefined } : setToRestore(set),
	});
	const { diff } = checkout;
	if (
		refusals.length > 0 ||
		recorded === undefined ||
		previous === undefined ||
		diff === undefined ||
		"error" in diff ||
		install === undefined ||
		"error" in install
	) {
		for (const refusal of refusals) say(`REFUSED: ${refusal}`);
		return 1;
	}
	say(`rollback from ${recorded.current.image}`);
	say(`          to ${previous.image}, the checkout at ${previous.checkout.slice(0, 7)}`);
	if (restore && set !== undefined)
		say(
			`with the Recovery Set ${join(NIGHT.finished, set)} restored: what was written after it was taken is lost`,
		);
	for (const line of deployChanges({ diff, install })) say(line);
	say(
		"the application stops from the rollback's stop until its start ends; the site shows the proxy's notice meanwhile",
	);
	let migrations: number | null = null;
	// The record as last written, once the yes is typed.
	let last = rollingBack(recorded, began);
	const record = (when: string, next: DeploymentState) =>
		recordWrite(when, () => {
			writeState(next);
			last = next;
		});
	const done = await runSteps(rollbackSteps(restore), {
		approve: async () => {
			const refused = await approval(
				`roll back to ${previous.version}${restore ? ", restoring the set" : ""}?`,
				"rollback",
			);
			// Recorded before anything changes, so a failed write leaves the runtime as it was.
			if (refused === undefined) writeState(last);
			return refused;
		},
		...commonSteps({
			commit: previous.checkout,
			pin: previous.image,
			onStart: (count) => {
				migrations = count;
			},
		}),
		restore: () => {
			// Recorded before it begins, so that a run ended inside it leaves the fact (#592).
			const unmarked = record("before the restore", { ...last, restoreUnfinished: true });
			if (unmarked !== undefined) return `${unmarked}: the restore did not start`;
			// It asks the Operator itself, so it holds the terminal. It is the previous Release's, and
			// handles a lost output from #566 on.
			const args = [
				join(CHECKOUT, "scripts/recovery-set.ts"),
				"restore",
				"production",
				join(NIGHT.finished, set ?? ""),
			];
			const restored = spawnSync(process.execPath, args, { env: ENV, stdio: "inherit" });
			// Any other end leaves the fact: the exit status 1 of 1.1.0's and earlier Releases' restore
			// can follow one that finished as well as one that did not (#568).
			const failed = failure(process.execPath, args, restored);
			if (failed !== undefined) return failed;
			const unlowered = record("after the restore, which passed", setRestored(last));
			if (unlowered !== undefined)
				say(
					`${unlowered}: it still says that the restore has not passed, and a rollback of the image alone is refused until a rollback ends well`,
				);
			return undefined;
		},
	});
	const status = exitStatus(done);
	return ending(done, `${previous.version} runs again`, () => {
		if (status === 0) writeState(rolledBack(recorded, { began, migrationsApplied: migrations }));
		else if (status === 3) writeState({ ...last, status: "failed" });
	});
}

async function main(argv: readonly string[]): Promise<number> {
	const args = parseArgs(argv);
	if ("error" in args) {
		process.stderr.write(`${args.error}\n`);
		return 2;
	}
	try {
		return args.command === "update"
			? await update(resolve(args.folder))
			: await rollback(args.restore);
	} catch (error) {
		// Thrown outside a step: before the stop nothing that runs changed (exit 1); after it, the
		// record may still say "started" and the runtime may be partial (exit 3).
		say(`FAILED: an unexpected error ${thrownWhere(error)}`);
		if (!stopBegan) return 1;
		say(`the way back is ${wayBack(readState())} (production-foundation.md §7.12)`);
		return 3;
	}
}

process.exitCode = await main(process.argv.slice(2));
