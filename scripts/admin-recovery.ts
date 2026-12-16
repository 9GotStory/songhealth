// The emergency recovery link (#457; Product Owner, #457 comment 7184244548): for the day no
// Administrator can sign in, one link that signs the locked-out Administrator in to their own
// account once, so that they add a new passkey and remove the lost one.
//
//   node scripts/admin-recovery.ts <the locked-out Administrator's email> <a new file for the link>
//
// The native gap: with no email provider EmDash 1.1.0 has no supported recovery
// (docs/agents/emdash-1.1.0.md, "Authentication and setup"). Its own magic-link route consumes a
// `recovery` row of its `auth_tokens` table and signs that row's account in, email or not; this
// command writes that row as EmDash's own `sendMagicLink(…, "recovery")` writes it, and nothing
// else. It is a direct write to the database, so it waits for the Operator's typed `yes`, and it is
// never run on production without the Operator's approval
// (docs/operations/administrator-recovery.md).
//
// Run it on the host as the Deployment account, from a checkout at the deployed commit or with
// scripts/admin-recovery.ts, scripts/admin-recovery/plan.ts, scripts/recovery-set/plan.ts and
// scripts/command-failure.ts copied in their layout, on the Node `package.json` pins. It reads the
// database's and its administrator's names from the db container and the site URL by a `grep` of
// the app's environment file, so no credential is read, asked for or printed. The link goes into a
// new owner-only file and is never printed. Exits: 0 done; 1 refused or failed, with nothing
// written to the database (or, if even the clean-up fails, a row whose link was never kept, which
// the message names and which expires unused). They hold too when the command's own output cannot
// be written (a full disk, a closed pipe): before the `yes` is taken that stops it with 1, and
// after it the exit status alone says whether the row and the link file are written (#566).
//
// When a tool it runs fails, the command prints the tool, how it ended and the path of a file that
// holds the tool's whole standard error, which can quote the row: mode 0600, in a new private
// folder songhealth-admin-recovery-* under the temporary directory, until the system clears that
// (#566).

import { randomBytes } from "node:crypto";
import {
	accessSync,
	closeSync,
	constants,
	fsyncSync,
	lstatSync,
	openSync,
	statSync,
	unlinkSync,
	writeSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";

import {
	accountRefusal,
	approved,
	columnsRefusal,
	parseAccount,
	parseCommand,
	parseSiteUrl,
	recoveryLink,
	recoveryRow,
	tokenAndHash,
} from "./admin-recovery/plan.ts";
import {
	failureText,
	OUTPUT_LOST,
	outputFailed,
	outputLost,
	OwnWords,
	runTool,
} from "./command-failure.ts";
import { parseDatabaseNames, RUNTIMES } from "./recovery-set/plan.ts";

const RUNTIME = RUNTIMES.production;
const APP_ENV = join(homedir(), ".config/containers/systemd/songhealth-app.env");
/** Stable tool output whatever the host's locale. */
const ENV = { ...process.env, LC_ALL: "C" };

class Refusal extends OwnWords {}

function say(line: string): void {
	process.stdout.write(`admin-recovery: ${line}\n`);
}

/** Runs a tool, and refuses when it fails; `no` is an exit that is its answer (runTool). */
function run(
	program: string,
	args: readonly string[],
	options: { tool: string; doing: string; input?: string; no?: number },
): string {
	const ran = runTool("admin-recovery", program, args, { env: ENV, ...options });
	if ("failure" in ran) throw new Refusal(ran.failure);
	return ran.output;
}

/** Runs podman for the tool inside the db container, and refuses when that fails. */
function podman(args: readonly string[], tool: string, doing: string, input?: string): string {
	return run("podman", args, { tool, doing, input });
}

/** Whether the path is a folder this account can make a file in. */
function takesFiles(path: string): boolean {
	try {
		accessSync(path, constants.W_OK | constants.X_OK);
		return statSync(path).isDirectory();
	} catch {
		return false;
	}
}

/** One psql script as the database's administrator, over the db container's local socket. */
function psql(
	db: { database: string; admin: string },
	script: string,
	doing: string,
	vars: Record<string, string> = {},
): string {
	const sets = Object.entries(vars).flatMap(([name, value]) => ["-v", `${name}=${value}`]);
	return podman(
		[
			"exec",
			"-i",
			RUNTIME.dbContainer,
			"psql",
			"-X",
			"-q",
			"-At",
			"-v",
			"ON_ERROR_STOP=1",
			...sets,
			"-U",
			db.admin,
			"-d",
			db.database,
			"-f",
			"-",
		],
		"psql",
		doing,
		script,
	);
}

const COLUMNS_SQL = `SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'auth_tokens';`;

const ACCOUNT_SQL = `SELECT u.id, u.role, u.disabled,
  (SELECT count(*) FROM credentials c WHERE c.user_id = u.id)
FROM users u WHERE u.email = :'email';`;

const INSERT_SQL = `INSERT INTO auth_tokens (hash, user_id, email, type, expires_at, created_at)
VALUES (:'hash', :'user_id', :'email', :'type', :'expires_at', :'created_at');`;

const DELETE_SQL = `DELETE FROM auth_tokens WHERE hash = :'hash' AND type = 'recovery';`;

/** The Operator's answer. An output lost while it is awaited ends the wait, as no answer. */
async function ask(question: string, lost: AbortSignal): Promise<string> {
	const rl = createInterface({ input: process.stdin, output: process.stdout, signal: lost });
	const answer = await new Promise<string>((done) => {
		rl.question(question, done);
		rl.once("close", () => done(""));
	});
	rl.close();
	return answer;
}

async function main(): Promise<void> {
	const lost = outputLost([process.stdout, process.stderr]);
	const command = parseCommand(process.argv.slice(2));
	if ("error" in command) throw new Refusal(command.error);
	const { email, file } = command;
	if (!takesFiles(dirname(file))) {
		throw new Refusal(
			`${dirname(file)} is not a folder this account can write in: give a file in one that is`,
		);
	}
	if (lstatSync(file, { throwIfNoEntry: false })) {
		throw new Refusal(
			`${file} exists: give a new file, so that no link is left behind in an old one`,
		);
	}

	const db = parseDatabaseNames(
		podman(
			["exec", RUNTIME.dbContainer, "printenv", "POSTGRES_DB", "POSTGRES_USER"],
			"printenv",
			"reading the db container's names",
		),
	);
	if ("error" in db) throw new Refusal(db.error);
	// grep prints the site URL's line alone: the file's password never reaches this process.
	const siteUrl = parseSiteUrl(
		run("grep", ["-E", "^EMDASH_SITE_URL=", APP_ENV], {
			tool: "grep",
			doing: "reading the site URL's line",
			no: 1,
		}),
	);
	if (typeof siteUrl !== "string") throw new Refusal(siteUrl.error);

	const columns = columnsRefusal(psql(db, COLUMNS_SQL, "reading auth_tokens' columns"));
	if (columns) throw new Refusal(columns);
	const account = parseAccount(psql(db, ACCOUNT_SQL, "reading the account", { email }));
	const refusal = accountRefusal(account, email);
	if (refusal || !account) throw new Refusal(refusal ?? "no account");

	say(`${email} is an Administrator with ${account.passkeys} passkey(s) at ${siteUrl}.`);
	say("This writes one recovery link for that account into the database: it signs the account in");
	say(
		"once, within 15 minutes, with no passkey. It needs the Operator's approval each time it runs,",
	);
	say("and on production it is never run without that approval.");
	const answer = await ask("admin-recovery: type yes to write the link: ", lost);
	if (await outputFailed(lost)) throw new Refusal(`${OUTPUT_LOST}: nothing was written`);
	if (!approved(answer)) {
		throw new Refusal("not approved: nothing was written");
	}

	// From here on a lost output stops nothing: the exit status says what was written.
	const { token, hash } = tokenAndHash(randomBytes(32));
	const row = recoveryRow(account, email, hash, new Date());
	const fd = openSync(file, "wx", 0o600);
	try {
		psql(db, INSERT_SQL, "writing the recovery row", row);
		writeSync(fd, `${recoveryLink(siteUrl, token)}\n`);
		fsyncSync(fd);
	} catch (error) {
		// A row whose link was never kept is deleted again, also after an insert psql reported as
		// failed, so that nothing is left written; the first error is the one reported.
		let left = "";
		try {
			psql(db, DELETE_SQL, "deleting the unkept recovery row", { hash });
		} catch (cleanUp) {
			left = `; ${failureText(cleanUp)}; a recovery row for ${email} may be left in auth_tokens, unusable (its link was not kept), until it expires at ${row.expires_at}`;
		}
		try {
			closeSync(fd);
			unlinkSync(file);
		} catch {
			left += `; delete ${file} by hand: it may hold the link`;
		}
		throw new Refusal(`${failureText(error)}${left}`);
	}
	closeSync(fd);
	say(`the link is in ${file} (owner-only); it signs ${email} in once, until ${row.expires_at}.`);
	say(`Open it on the Administrator's computer under ${siteUrl}, then delete the file.`);
}

main().catch((error: unknown) => {
	process.stderr.write(`admin-recovery: ${failureText(error)}\n`);
	process.exit(1);
});
