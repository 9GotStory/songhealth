// The host commands run whole, with stand-ins for the tools they call (#590): each case starts a
// real command of `scripts/` as a child process, on a private PATH, HOME and TMPDIR inside a
// throwaway folder, and judges what it did. No runtime, network, container, systemd user manager or
// mount namespace is used, and every case removes its folder, a sandbox whose setup failed too.

import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
	accessSync,
	chmodSync,
	constants,
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	realpathSync,
	renameSync,
	rmSync,
	symlinkSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { DATABASE_FILE, MANIFEST_FILE, MEDIA_FILE } from "../../scripts/recovery-set/plan.ts";

/** The checkout whose `scripts/` the cases run. */
export const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const NODE = process.execPath;

/** The images the application unit pins before and after the update the cases run. */
export const OLD = `localhost/songhealth-app:1.0.0@sha256:${"a".repeat(64)}`;
const NEW = `localhost/songhealth-app:1.1.0@sha256:${"b".repeat(64)}`;

/** A file's text that no output may hold (#586). */
export const SECRET = "A-SECRET-TEXT";
/** What no output may hold: a file's text, a parser's message or a crash's (#586). */
const NEVER = [
	SECRET,
	"Unexpected token",
	"an unexpected error",
	"UnhandledPromise",
	"node:internal",
];

/** The place of every tool a stand-in or a setup step calls by path, read once from PATH. */
export function tool(name: string): string {
	for (const folder of (process.env.PATH ?? "").split(delimiter)) {
		const path = join(folder, name);
		try {
			accessSync(path, constants.X_OK);
			return path;
		} catch {
			// not in this folder
		}
	}
	throw new Error(`${name} is not on PATH: the host command cases need it`);
}
export const GIT = tool("git");
const CHMOD = tool("chmod");

/**
 * Closing a file or a folder by its mode binds every account but root, which reads it anyway: a
 * case that closes one fails when the tests run as root, with this message, rather than pass on a
 * file the command could read (#590).
 */
export function notRoot(): void {
	assert.notEqual(
		process.getuid?.(),
		0,
		"run as root: a case that closes a file by its mode cannot fail for root, who reads it anyway; run the host command cases as another account",
	);
}

/** A throwaway folder for one case, every path in it named from its top. */
export class Sandbox {
	readonly top: string;
	constructor(prefix: string) {
		this.top = mkdtempSync(join(tmpdir(), `songhealth-${prefix}-`));
	}
	path(rel: string): string {
		return join(this.top, rel);
	}
	folders(...rels: string[]): void {
		for (const rel of rels) mkdirSync(this.path(rel), { recursive: true, mode: 0o700 });
	}
	write(rel: string, text: string | Uint8Array, mode = 0o600): void {
		mkdirSync(dirname(this.path(rel)), { recursive: true });
		writeFileSync(this.path(rel), text);
		chmodSync(this.path(rel), mode);
	}
	read(rel: string): string | undefined {
		return existsSync(this.path(rel)) ? readFileSync(this.path(rel), "utf8") : undefined;
	}
	unlink(rel: string): void {
		unlinkSync(this.path(rel));
	}
	/** A shell script at `rel`, mode 0700. */
	script(rel: string, body: string): void {
		this.write(rel, `#!/bin/sh\n${body}\n`, 0o700);
	}
	/** Closes a file or a folder by its mode (0 by default). */
	close(rel: string, mode = 0): void {
		notRoot();
		chmodSync(this.path(rel), mode);
	}
	/** Makes every file readable again, so the case can read what a run left and remove it. */
	open(): void {
		execFileSync(CHMOD, ["-R", "u+rwX", this.top]);
	}
	/** Runs a subclass's setup; a setup that throws removes the folder before the error goes on. */
	protected setUp(steps: () => void): void {
		try {
			steps();
		} catch (error) {
			this.remove();
			throw error;
		}
	}
	remove(): void {
		this.open();
		rmSync(this.top, { recursive: true, force: true });
	}
}

/**
 * A tool that, on the calls whose arguments hold `match` and that `when` (a shell arithmetic test
 * of that call's number n, counted from 1) picks, does `then`; it is itself otherwise. Wraps
 * stack: the second wraps the first.
 */
export function wrap(
	box: Sandbox,
	name: string,
	match: string,
	then = "exit 128",
	when = "1",
): void {
	const path = box.path(`bin/${name}`);
	const keep = box.path(`real${readdirSync(box.top).length}`);
	mkdirSync(keep);
	let real: string;
	if (lstatSync(path).isSymbolicLink()) {
		real = realpathSync(path);
		unlinkSync(path);
	} else {
		real = join(keep, name);
		renameSync(path, real);
	}
	writeFileSync(
		path,
		`#!/bin/sh
case "$*" in *"${match}"*) echo x >> ${keep}/n; n=0; while read -r _; do n=$((n+1)); done < ${keep}/n; if [ $((${when})) = 1 ]; then ${then}; fi;; esac
exec ${real} "$@"
`,
		{ mode: 0o700 },
	);
}

/**
 * A shell step after a stand-in, once it has run with `when` among its arguments.
 * Gives back the step that takes the hook away.
 */
export function hook(box: Sandbox, name: string, when: string, after: string): () => void {
	const path = box.path(`bin/${name}`);
	const real = box.path(`stand/real/${name}`);
	mkdirSync(dirname(real), { recursive: true });
	renameSync(path, real);
	writeFileSync(
		path,
		`#!/bin/sh\n${real} "$@"; s=$?\ncase "$*" in *"${when}"*) ${after};; esac\nexit $s\n`,
		{
			mode: 0o700,
		},
	);
	return () => renameSync(real, path);
}

/** What a run did: its exit status (or the signal that ended it, or "hung"), and its words. */
export interface Ran {
	code: number | string;
	out: string;
	err: string;
}

const LIMIT_MS = 45_000;

/** Runs `node <file> <args>` as the Operator does, as `runProgram` runs a program. */
export function runCommand(
	box: Sandbox,
	file: string,
	args: readonly string[],
	env: NodeJS.ProcessEnv,
	answer?: string,
): Promise<Ran> {
	return runProgram(box, NODE, [file, ...args], { env, answer });
}

/**
 * Runs `<program> <args>` in its own process group. With `answer`, the answer is typed once the
 * command asks its question ("[type yes]"), every line of it at once, as a rollback with data
 * reads one and its restore the next two. `during` is called once with the process's id, which is
 * its group's too. A run past the time limit is ended with its tools, and its status reads "hung"
 * (#585 retro). Every path under the sandbox prints as `<sandbox>`.
 */
export async function runProgram(
	box: Sandbox,
	program: string,
	args: readonly string[],
	{
		env,
		cwd,
		answer,
		during,
	}: {
		env: NodeJS.ProcessEnv;
		cwd?: string;
		answer?: string | undefined;
		during?: ((pid: number) => Promise<void>) | undefined;
	},
): Promise<Ran> {
	const child = spawn(program, args, {
		env,
		...(cwd === undefined ? {} : { cwd }),
		detached: true,
		stdio: [answer === undefined ? "ignore" : "pipe", "pipe", "pipe"],
	});
	child.stdin?.on("error", () => undefined);
	let out = "";
	let err = "";
	let typed = false;
	child.stdout!.setEncoding("utf8").on("data", (chunk: string) => {
		out += chunk;
		if (answer !== undefined && !typed && out.includes("[type yes]")) {
			typed = true;
			child.stdin?.write(`${answer}\n`);
		}
	});
	child.stderr!.setEncoding("utf8").on("data", (chunk: string) => (err += chunk));
	let hung = false;
	const limit = setTimeout(() => {
		hung = true;
		process.kill(-child.pid!, "SIGKILL");
	}, LIMIT_MS);
	const ended = new Promise<[number | null, NodeJS.Signals | null]>((resolve) =>
		child.on("close", (c, s) => resolve([c, s])),
	);
	let code: number | null;
	let signal: NodeJS.Signals | null;
	try {
		await during?.(child.pid!);
		[code, signal] = await ended;
	} finally {
		clearTimeout(limit);
	}
	const sandbox = (text: string) => text.replaceAll(box.top, "<sandbox>");
	return { code: hung ? "hung" : (code ?? signal ?? "none"), out: sandbox(out), err: sandbox(err) };
}

/** What a case wants of a run: its exit status, and the words its output holds and lacks. */
export interface Wanted {
	want: number | string;
	has?: readonly string[];
	lacks?: readonly string[];
}

/**
 * Every way the run is not as wanted, beside the case's own (`extra`): an empty list passes. One
 * list, so a failing case names each of its misses at once.
 */
export function misses(ran: Ran, wanted: Wanted, extra: readonly string[] = []): string[] {
	const out = ran.out + ran.err;
	return [
		...(ran.code === wanted.want ? [] : [`exit ${ran.code}, not ${wanted.want}`]),
		...(wanted.has ?? []).filter((text) => !out.includes(text)).map((text) => `lacks: ${text}`),
		...[...(wanted.lacks ?? []), ...NEVER]
			.filter((text) => out.includes(text))
			.map((text) => `holds: ${text}`),
		...extra,
	];
}

/** Fails with every miss and the run's output, so a red run shows what the command said. */
export function expectAsWanted(ran: Ran, wrong: readonly string[]): void {
	assert.deepEqual(wrong, [], `${wrong.join("\n")}\n--- output\n${ran.out}${ran.err}`);
}

// ---- the deployment's sandbox (#568, with #585's two more units)

const QUADLET = "home/.config/containers/systemd";
const SYSTEMD = "home/.config/systemd/user";
export const STATE = "home/.local/state/songhealth";
const SETS = "home/recovery-sets";
export const CHECKOUT = "home/songhealth-checkout";
export const APP_UNIT = `${QUADLET}/songhealth-app.container`;
export const RECORD = `${STATE}/deployment.json`;
const RELEASE = "release";
const DB_UNIT = `${QUADLET}/songhealth-db.container`;
const WATCH_UNIT = `${SYSTEMD}/songhealth-watch.service`;

const IMAGES: Record<string, string> = {
	"0.9.0": `sha256:${"9".repeat(64)}`,
	"1.0.0": `sha256:${"a".repeat(64)}`,
	"1.1.0": `sha256:${"b".repeat(64)}`,
};

/**
 * The stand-in for podman, systemctl and journalctl, by the name it is called by; it never calls
 * the real tools. Its answers are #568's stand-in's, which the workstation keeps outside git: the
 * journal's two lines of a start that passed its gate, `podman images` of three Releases, and the
 * nightly unit's start writing a whole set and its result. That stand-in names no run of the real
 * tools, so these forms are untried against them; the cases read what the commands make of them.
 * `$STAND_FAIL` holds the steps that fail, comma-separated: `start` fails the application's start.
 */
function deploymentTools(): string {
	const images = JSON.stringify(
		Object.entries(IMAGES).map(([version, digest]) => ({
			Digest: digest,
			Names: [`localhost/songhealth-app:${version}`],
			Size: 5,
		})),
	);
	const sets = `"$HOME/recovery-sets/$set"`;
	return `PATH=${dirname(tool("date"))}:${dirname(tool("mkdir"))}:${dirname(tool("cat"))}
calls="$STAND/calls.log"
case "\${0##*/}" in
journalctl)
	printf '%s\\n' 't013: [S3] INFO migration state before apply: applied=40 pending=0 unknown=0' 't013: T013 startup acceptance gate: PASS'
	exit 0;;
systemctl)
	verb=$2 unit=$3
	if [ "$verb" = is-active ]; then
		case $unit in *app*) state=$(cat "$STAND/app");; *) state=inactive;; esac
		echo "$state"
		[ "$state" = active ] && exit 0
		exit 3
	fi
	echo "systemctl $verb $unit" >> "$calls"
	if [ "$unit" = songhealth-recovery-set.service ]; then
		set=$(date -u +%Y-%m-%dT%H%M%SZ)
		mkdir ${sets}
		printf x > ${sets}/${DATABASE_FILE}
		printf x > ${sets}/${MEDIA_FILE}
		printf '{"serves":"%s"}' '${OLD}' > ${sets}/${MANIFEST_FILE}
		printf '{"time":"%s","set":"%s","result":"ok","complete":true,"appRunning":true}' "$(date -u +%Y-%m-%dT%H:%M:%S.%6NZ)" "$set" > "$HOME/.local/state/songhealth/nightly-recovery-set.json"
	fi
	case $unit in *app*)
		if [ "$verb" != start ]; then printf inactive > "$STAND/app"
		else
			case ",$STAND_FAIL," in *,start,*) printf failed > "$STAND/app"; exit 1;; esac
			printf active > "$STAND/app"
		fi;;
	esac
	exit 0;;
esac
case "$1" in
images) printf '%s' '${images}'; exit 0;;
load) echo "podman load" >> "$calls"; echo "Loaded image"; exit 0;;
rmi) echo "podman rmi \${2#"\${2%????????}"}" >> "$calls"; echo Untagged; exit 0;;
exec) echo "podman exec readiness" >> "$calls"; echo "songhealth readiness: ready"; exit 0;;
esac
case "$1 $2" in
"system df") printf '%s' '[{"Type":"Images","RawSize":15}]'; exit 0;;
"image inspect") echo '${NEW.split("@")[1]}'; exit 0;;
"image exists") exit 0;;
esac
exit 99`;
}

/**
 * Preloaded into each command: the site's request through the proxy is answered 200 after 50 ms.
 */
const SITE = `import https from 'node:https';
import { EventEmitter } from 'node:events';
import { appendFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
https.request = (_options, answer) => {
	const req = new EventEmitter();
	req.end = () => {
		appendFileSync(\`\${process.env.STAND}/calls.log\`, 'site asked\\n');
		setTimeout(() => {
			const res = new EventEmitter();
			Object.assign(res, { statusCode: 200, headers: {}, resume: () => setTimeout(() => res.emit('end'), 5) });
			answer(res);
		}, 50);
	};
	req.destroy = () => undefined;
	return req;
};
syncBuiltinESMExports();
`;

/**
 * The previous Release's restore, a stub that asks as #566's real one does and keeps its exit
 * status; `$STAND_FAIL` makes it end otherwise (#592): `restore-1` and `restore-3` exit so,
 * `kill-parent` and `term-parent` end the deployment with SIGKILL or SIGTERM, and `block-after`
 * leaves a folder where the deployment writes its record next.
 */
function restoreStub(): string {
	return `import { outputLost, outputFailed } from '${join(ROOT, "scripts/command-failure.ts")}';
import { readSync, mkdirSync } from 'node:fs';
const F = process.env.STAND_FAIL ?? '';
if (F.includes('restore-1')) process.exit(1);
if (F.includes('restore-3')) process.exit(3);
if (F.includes('kill-parent')) { process.kill(process.ppid, 'SIGKILL'); process.exit(1); }
if (F.includes('term-parent')) { process.kill(process.ppid, 'SIGTERM'); process.exit(1); }
if (F.includes('block-after')) mkdirSync(process.env.HOME + '/.local/state/songhealth/deployment.json.partial');
const lost = outputLost([process.stdout, process.stderr]);
process.stdout.write('restore asks [type yes twice]: ');
readSync(0, Buffer.alloc(8));
process.exitCode = (await outputFailed(lost)) ? 1 : 0;
if (!process.exitCode) process.stdout.write('restored\\n');
`;
}

/** git on a sandbox's repository, with an identity and no hooks or signing of the account's. */
export function gitIn(repo: string, home: string, ...args: string[]): string {
	return execFileSync(
		GIT,
		[
			"-C",
			repo,
			"-c",
			"user.name=x",
			"-c",
			"user.email=x@x.invalid",
			"-c",
			"commit.gpgsign=false",
			"-c",
			"tag.gpgsign=false",
			"-c",
			"core.hooksPath=/dev/null",
			"-c",
			"init.defaultBranch=main",
			...args,
		],
		{
			env: { HOME: home, PATH: dirname(GIT) },
			encoding: "utf8",
			stdio: ["ignore", "pipe", "pipe"],
		},
	).trim();
}

/** The deployment's sandbox, as the Deployment account's host is before an update. */
export class DeploymentBox extends Sandbox {
	/**
	 * A checkout whose two commits pin `OLD` and `NEW`, at the first; the units installed from it; a
	 * Release of `NEW` whose record names the second commit; the application active. With `units`,
	 * the checkout and the host hold the database's Quadlet unit and a timer's service besides the
	 * application's (#585), as #586's cases have them; #592's have the application's alone.
	 */
	constructor({ units = true }: { units?: boolean } = {}) {
		super("hosts");
		this.setUp(() => {
			this.folders(
				"bin",
				"tmp",
				"stand",
				SETS,
				STATE,
				QUADLET,
				"home/.config/songhealth",
				RELEASE,
				...(units ? [SYSTEMD] : []),
			);
			for (const name of ["podman", "systemctl", "journalctl"])
				this.script(`bin/${name}`, deploymentTools());
			symlinkSync(GIT, this.path("bin/git"));
			const repo = this.path(CHECKOUT);
			const home = this.path("home");
			mkdirSync(repo, { recursive: true });
			gitIn(repo, home, "init", "-q");
			this.write(`${CHECKOUT}/scripts/recovery-set.ts`, restoreStub());
			const commits = [OLD, NEW].map((pin) => {
				this.write(`${CHECKOUT}/deploy/quadlet/songhealth-app.container`, `Image=${pin}\n`);
				if (units) {
					this.write(`${CHECKOUT}/deploy/quadlet/songhealth-db.container`, `# ${pin}\n`);
					this.write(`${CHECKOUT}/deploy/systemd/songhealth-watch.service`, `# ${pin}\n`);
				}
				gitIn(repo, home, "add", ".");
				gitIn(repo, home, "commit", "-qm", "x");
				return gitIn(repo, home, "rev-parse", "HEAD");
			});
			gitIn(repo, home, "checkout", "-q", "--detach", commits[0]);
			this.write(APP_UNIT, `Image=${OLD}\n`);
			if (units) for (const unit of [DB_UNIT, WATCH_UNIT]) this.write(unit, `# ${OLD}\n`);
			const archive = Buffer.from("archive");
			const name = "songhealth-app-1.1.0.oci.tar";
			const sha256 = createHash("sha256").update(archive).digest("hex");
			this.write(`${RELEASE}/${name}`, archive);
			this.write(`${RELEASE}/${name}.sha256`, `${sha256}  ${name}\n`);
			const [image, digest] = NEW.split("@");
			this.write(
				`${RELEASE}/record.json`,
				JSON.stringify({
					version: "1.1.0",
					buildCommit: "c".repeat(40),
					image,
					digest,
					archive: { file: name, sha256, bytes: archive.length },
					tag: "v1.1.0",
					cutAt: "2026-12-13T00:00:00Z",
					deploymentConfigCommit: commits[1],
				}),
			);
			this.write("stand/app", "active");
			this.write("stand/site.mjs", SITE);
		});
	}

	/** The account's environment: the stand-ins alone on PATH, the site's answer preloaded. */
	env(fail = ""): NodeJS.ProcessEnv {
		return {
			PATH: this.path("bin"),
			HOME: this.path("home"),
			TMPDIR: this.path("tmp"),
			STAND: this.path("stand"),
			STAND_FAIL: fail,
			NODE_OPTIONS: `--import=${this.path("stand/site.mjs")}`,
		};
	}

	/** `node scripts/<script>` of `root` with `args`; "update" alone names the sandbox's Release. */
	run(
		args: string,
		{ answer, fail = "", root = ROOT, script = "deployment.ts" }: RunOptions = {},
	): Promise<Ran> {
		const argv =
			args === "update" ? ["update", this.path(RELEASE)] : args.split(" ").filter(Boolean);
		const typed =
			answer === undefined ? (args.includes("--restore") ? "yes\nyes\nyes" : "yes") : answer;
		return runCommand(
			this,
			join(root, "scripts", script),
			argv,
			this.env(fail),
			typed ?? undefined,
		);
	}

	/** The update every rollback case starts from; it must pass. */
	async updated(): Promise<void> {
		const ran = await this.run("update");
		assert.equal(ran.code, 0, `the update a rollback starts from failed\n${ran.out}${ran.err}`);
	}

	/** The application's state as the stand-in holds it: active, inactive or failed. */
	app(): string {
		return this.read("stand/app")!;
	}

	/** The calls the stand-ins logged since the last `forget`. */
	calls(): string[] {
		return (this.read("stand/calls.log") ?? "").split("\n").filter(Boolean);
	}
	forget(): void {
		rmSync(this.path("stand/calls.log"), { force: true });
	}

	/** A JSON file the commands write under the state folder. */
	state<T>(file: string): T | undefined {
		const text = this.read(`${STATE}/${file}`);
		return text === undefined ? undefined : (JSON.parse(text) as T);
	}

	/** Edits a JSON file of the sandbox in place. */
	edit(rel: string, change: (value: Record<string, unknown>) => void): void {
		const value = JSON.parse(this.read(rel)!) as Record<string, unknown>;
		change(value);
		writeFileSync(this.path(rel), JSON.stringify(value));
	}
}

interface RunOptions {
	/**
	 * The answer typed at the question; null types none. By default yes, three times with --restore.
	 */
	answer?: string | null;
	fail?: string;
	root?: string;
	script?: string;
}

/** The deployment's record, as far as the cases read it. */
export interface DeploymentRecord {
	action: string;
	status: string;
	migrationsApplied: number | null;
	restoreUnfinished?: boolean;
	previous: { checkout: string } | null;
}

// ---- the Recovery Set command's and the recovery link's sandbox (#586)

export const APP_ENV = `${QUADLET}/songhealth-app.env`;

/** podman's answers, each replaceable by its key: a shell step that answers the call. */
export interface PodmanAnswers {
	exists: string;
	inspect: string;
	volume: string;
	test: string;
	other: string;
}

/**
 * A host where the database container exists and runs, its media volume is a folder of the sandbox
 * and holds its marker, and the application's environment file names a role, a password that no
 * output may hold and the site's address. psql answers each query `true|false`; every other podman
 * call exits 9, so a command that goes past its refusals stops at its first real tool step. psql
 * reads what the command writes to it before it answers, as the real one does: one that answered
 * first would end the command's write with EPIPE. These
 * answers are #586's stand-in's, which names no run of the real tools: their forms are untried
 * against them.
 */
export class HostBox extends Sandbox {
	constructor({
		podman = {},
		systemctl = "echo inactive; exit 3",
		grep = `exec ${tool("grep")} "$@"`,
	}: {
		podman?: Partial<PodmanAnswers>;
		systemctl?: string;
		/** null: a grep that cannot start. */
		grep?: string | null;
	} = {}) {
		super("hostcmd");
		this.setUp(() => {
			this.folders("bin", QUADLET, "tmp", "volume", "set", "out");
			const t: PodmanAnswers = {
				exists: "exit 0",
				inspect: "echo true",
				volume: `echo ${this.path("volume")}`,
				test: "exit 0",
				other: "exit 9",
				...podman,
			};
			this.script(
				"bin/podman",
				`case "$*" in
"container exists "*) ${t.exists};;
"container inspect "*) ${t.inspect};;
"volume inspect "*) ${t.volume};;
"unshare test "*) ${t.test};;
*printenv*) printf 'songhealth\\nsonghealth_admin\\n';;
*psql*) ${tool("cat")} > /dev/null; echo 'true|false';;
*) ${t.other};;
esac`,
			);
			this.script("bin/systemctl", systemctl);
			if (grep === null) this.write("bin/grep", "#!/bin/sh\n", 0o600);
			else this.script("bin/grep", grep);
			this.write(
				APP_ENV,
				`PGUSER=songhealth_app\nPGPASSWORD=${SECRET}\nEMDASH_SITE_URL=https://example.org\n`,
			);
			this.write(APP_UNIT, `Image=${OLD}\n`);
		});
	}

	/** `node scripts/<script> <args>`, each `@/` in them the sandbox's top, stdin closed. */
	run(script: string, args: readonly string[]): Promise<Ran> {
		const argv = args.map((arg) => arg.replace("@/", `${this.top}/`));
		return runCommand(this, join(ROOT, "scripts", script), argv, {
			PATH: this.path("bin"),
			HOME: this.path("home"),
			TMPDIR: this.path("tmp"),
		});
	}
}

/** Words a stand-in writes to its standard error, which the command keeps in a file. */
export const SAY = "echo THE-TOOLS-TEXT >&2; ";
export const KEPT = "its standard error is in <sandbox>/tmp/songhealth-";

/** A host command's case on a `HostBox`. */
export interface HostCase extends Wanted {
	name: string;
	args: readonly string[];
	box?: ConstructorParameters<typeof HostBox>[0];
	prepare?: (box: HostBox) => void;
	/** Text a file under the sandbox's TMPDIR keeps, which the output must not hold. */
	kept?: string;
}

export async function hostCase(script: string, c: HostCase): Promise<void> {
	const box = new HostBox(c.box);
	try {
		c.prepare?.(box);
		const ran = await box.run(script, c.args);
		const extra: string[] = [];
		if (c.kept !== undefined) {
			const files = readdirSync(box.path("tmp"), { recursive: true, withFileTypes: true })
				.filter((entry) => entry.isFile())
				.map((entry) => readFileSync(join(entry.parentPath, entry.name), "utf8"));
			if (!files.some((text) => text.includes(c.kept!)))
				extra.push(`no kept file holds: ${c.kept}`);
			if ((ran.out + ran.err).includes(c.kept)) extra.push("the tool's own text is in the output");
		}
		expectAsWanted(ran, misses(ran, c, extra));
	} finally {
		box.remove();
	}
}
