// The switch-on of the e-GP importer (Feature 020 #687; spec #680 "The history, and the
// switch-on"): the steps of docs/operations/egp-switch-on.md that write to a site through its API.
// Temporary tooling: it leaves the repository with its tests once the switch-on on Production is
// accepted.
//
//   node scripts/egp-switch-on.ts import <folder> --dry-run
//   node scripts/egp-switch-on.ts import <folder> <target>
//   node scripts/egp-switch-on.ts take-out <target>
//   node scripts/egp-switch-on.ts put-back <target>
//   node scripts/egp-switch-on.ts redirect <target>
//   node scripts/egp-switch-on.ts undo-redirects <target>
//   node scripts/egp-switch-on.ts verify <target>
//   node scripts/egp-switch-on.ts delete-files <target>
//
// where <target> is `--origin <url> --token-file <file>`. It acts as the Administrator whose API
// token, with the `admin` scope, is in that 0600 file, and never prints the token.
//
// - import reads the notices already pulled to files with the importer's own readers and gives
//   them to its import path, which publishes them. <folder> lies outside the repository and holds
//   raw/<type>-<YYYYMMDD>.xml, each feed that lists a notice; details.jsonl, one line a page with
//   its link, status, content_type and file; and pages/<file>. It prints counts and no notice. A
//   second run creates nothing. With --dry-run it stops after the counts, and reaches no site.
// - take-out moves the 20 old procurement Announcements and their Documents to the trash;
//   put-back brings them back, published with the date each had, and reads their addresses as a
//   visitor. It refuses while a redirect of the table stands at one of the 40.
// - redirect gives the site the redirect table (scripts/egp-switch-on/plan.ts REDIRECT_TABLE), as
//   EmDash's own redirects; undo-redirects gives it back the migration's.
// - verify reads the site as a visitor and as the Administrator and changes nothing.
// - delete-files deletes the 20 Documents' files from the Media Library, and reads that no address
//   of theirs answers. Only a Recovery Set brings them back, so it refuses while an old entry is
//   not in the trash or another entry uses a file, in an unpublished change or the trash too.
//
// One that stopped is run again: import sends the whole history again, and each other command that
// writes reads the site first and does what is left. It exits 0 when it did all of it or found
// nothing left; 1 on a refusal, a failure or an address or an entry that is not as it should be; 2
// on a wrong command line. An error it did not expect is told by where it was thrown: a parser's
// message can quote a notice.

import { readFileSync, readdirSync, realpathSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { parseArgs } from "node:util";

import { CmsHelperError, type CmsActor } from "../tests/browser/cms.helpers.ts";
import { OwnWords, failureText, outputLost } from "./command-failure.ts";
import {
	REDIRECT_TABLE,
	deleteFilesRefusals,
	hiddenByRedirects,
	historyCounts,
	importLists,
	missingSuccessors,
	oldFiles,
	putBackSteps,
	readHistory,
	redirectSteps,
	takeOutSteps,
	undoRedirectSteps,
	type EntrySteps,
	type PulledPage,
	type RedirectSteps,
} from "./egp-switch-on/plan.ts";
import * as site from "./egp-switch-on/site.ts";

const USAGE = `usage: node scripts/egp-switch-on.ts import <folder> --dry-run
       node scripts/egp-switch-on.ts import <folder> --origin <url> --token-file <file>
       node scripts/egp-switch-on.ts take-out|put-back|redirect|undo-redirects|verify|delete-files --origin <url> --token-file <file>`;

const REPOSITORY = new URL("..", import.meta.url);

/** How many e-GP Announcements one request writes. */
const AT_ONCE = 10;

/** A file's bytes in a buffer of their own, as the readers take an answer's. */
const bytesOf = (path: string): ArrayBuffer => new Uint8Array(readFileSync(path)).buffer;

/** The pulled files of `folder`, read whole. */
function historyIn(folder: string) {
	const top = realpathSync(folder);
	const route = relative(realpathSync(REPOSITORY), top);
	if (route.split(sep)[0] !== ".." && !isAbsolute(route)) {
		throw new OwnWords("the folder is inside the repository, which the pulled files stay out of");
	}
	const feeds = readdirSync(join(top, "raw"))
		.toSorted()
		.map((name) => ({ type: name.split("-")[0] ?? "", body: bytesOf(join(top, "raw", name)) }));
	const pages = new Map<string, PulledPage>();
	for (const line of readFileSync(join(top, "details.jsonl"), "utf8").trim().split("\n")) {
		const page = JSON.parse(line) as {
			link: string;
			status: number;
			content_type: string | null;
			file: string;
		};
		// The feed writes a page's address with http, and the reader gives it as https.
		pages.set(page.link.replace(/^http:/, "https:"), {
			type: page.content_type ?? "",
			status: page.status,
			body: bytesOf(join(top, "pages", page.file)),
		});
	}
	return readHistory(feeds, (link) => pages.get(link));
}

async function importHistory(folder: string, admin: CmsActor | undefined): Promise<number> {
	const notices = historyIn(folder);
	const counts = historyCounts(notices);
	console.log(`the pulled files: ${counts.notices} notices, listed ${counts.listings} times`);
	console.log(
		`e-GP Announcements: ${counts.announcements} (${counts.winner} end on a winner notice, ` +
			`${counts.cancellation} on a cancellation, ${counts.plan} plans, ${counts.other} on another ` +
			`notice), ${counts.withoutText} without text`,
	);
	if (admin === undefined) return 0;
	let created = 0;
	let rewritten = 0;
	try {
		for (const list of importLists(notices, AT_ONCE)) {
			const answer = await site.importList(admin, list);
			created += answer.created;
			rewritten += answer.rewritten;
		}
	} finally {
		console.log(`imported: ${created} created, ${rewritten} rewritten`);
	}
	return 0;
}

/** Throws the reasons a step cannot begin, each on a line of its own. */
function stopOn(refusals: readonly string[]): void {
	if (refusals.length > 0) {
		throw new OwnWords(`stopped before changing anything:\n${refusals.join("\n")}`);
	}
}

async function moveEntries(
	admin: CmsActor,
	{ steps, done, refusals }: EntrySteps,
	move: typeof site.takeOut,
	words: string,
): Promise<number> {
	stopOn(refusals);
	await move(admin, steps);
	console.log(`${words}: ${steps.length} now, ${done} already`);
	return 0;
}

async function setRedirects(admin: CmsActor, steps: RedirectSteps): Promise<number> {
	await site.changeRedirects(admin, steps);
	const { create, update, remove, asWanted, left, replaced } = steps;
	console.log(
		`redirects: ${create.length} made, ${update.length} changed, ${remove.length} removed, ` +
			`${asWanted} already as wanted`,
	);
	for (const source of left) console.log(`left as it is, sent elsewhere since: ${source}`);
	for (const { source, destination } of replaced) {
		console.log(`was sent elsewhere before: ${source} to ${destination}`);
	}
	return 0;
}

async function redirect(admin: CmsActor): Promise<number> {
	stopOn(missingSuccessors(await site.readSite(admin)));
	return setRedirects(admin, redirectSteps(await site.readRedirects(admin)));
}

async function verify(admin: CmsActor): Promise<number> {
	const found = await site.findings(admin);
	const rows = REDIRECT_TABLE.length;
	console.log(
		`redirects: ${rows - found.redirects.length} of ${rows} answer a 301 to their target`,
	);
	console.log(
		`targets: ${found.targetsRead - found.targets.length} of ${found.targetsRead} answer 200`,
	);
	console.log(`old entries still on the site: ${found.standing.length}`);
	console.log(
		`e-GP Announcements: ${found.published} published, ${found.unpublished} not published`,
	);
	console.log(`other published procurement Announcements: ${found.others.length}`);
	const wrong = [...found.redirects, ...found.targets, ...found.standing];
	for (const line of [...wrong, ...found.others]) console.log(`  ${line}`);
	return wrong.length === 0 ? 0 : 1;
}

async function deleteFiles(admin: CmsActor): Promise<number> {
	const { collections } = JSON.parse(
		readFileSync(new URL("seed/seed.json", REPOSITORY), "utf8"),
	) as {
		collections: { slug: string }[];
	};
	const held = await site.readSite(admin);
	const { files, refusals } = oldFiles(held);
	const entries = await site.readEntries(
		admin,
		collections.map(({ slug }) => slug),
	);
	stopOn([...refusals, ...deleteFilesRefusals(held, files, entries)]);
	const deleted = await site.deleteFiles(admin, files);
	console.log(`files: ${deleted} deleted, ${files.length - deleted} already gone`);
	const served = await site.filesStillServed(admin, files);
	for (const line of served) console.log(`  ${line}`);
	return served.length === 0 ? 0 : 1;
}

async function putBack(admin: CmsActor): Promise<number> {
	const held = await site.readSite(admin);
	const steps = putBackSteps(held);
	const { files, refusals } = oldFiles(held);
	const there = await site.heldFiles(admin, files);
	if (there.length < files.length) {
		refusals.push(
			`${files.length - there.length} files are deleted: only a Recovery Set brings them back`,
		);
	}
	refusals.push(...hiddenByRedirects(await site.readRedirects(admin)));
	const all = { ...steps, refusals: [...steps.refusals, ...refusals] };
	await moveEntries(admin, all, site.putBack, "back on the site");
	const wrong = await site.notAsBefore(admin);
	const rows = REDIRECT_TABLE.length;
	console.log(`old addresses: ${rows - wrong.length} of ${rows} answer as before the switch-on`);
	for (const line of wrong) console.log(`  ${line}`);
	return wrong.length === 0 ? 0 : 1;
}

/** The commands that take a target and nothing else. */
const ON_A_SITE: Record<string, (admin: CmsActor) => Promise<number>> = {
	"take-out": async (admin) =>
		moveEntries(admin, takeOutSteps(await site.readSite(admin)), site.takeOut, "in the trash"),
	"put-back": putBack,
	redirect,
	"undo-redirects": async (admin) =>
		setRedirects(admin, undoRedirectSteps(await site.readRedirects(admin))),
	verify,
	"delete-files": deleteFiles,
};

/** The command the arguments name, or none when they are wrong. */
function commandOf(args: string[]): (() => Promise<number>) | undefined {
	let parsed;
	try {
		parsed = parseArgs({
			args,
			allowPositionals: true,
			options: {
				origin: { type: "string" },
				"token-file": { type: "string" },
				"dry-run": { type: "boolean", default: false },
			},
		});
	} catch {
		return undefined;
	}
	const { origin, "token-file": tokenFile, "dry-run": dryRun } = parsed.values;
	const [command = "", folder, ...others] = parsed.positionals;
	if (others.length > 0) return undefined;
	if (command === "import" && folder !== undefined && dryRun) {
		return origin === undefined && tokenFile === undefined
			? () => importHistory(folder, undefined)
			: undefined;
	}
	if (dryRun || origin === undefined || tokenFile === undefined || !URL.canParse(origin)) {
		return undefined;
	}
	const run =
		command === "import" && folder !== undefined
			? (admin: CmsActor) => importHistory(folder, admin)
			: folder === undefined && Object.hasOwn(ON_A_SITE, command)
				? ON_A_SITE[command]
				: undefined;
	return run && (async () => run(await site.administrator(origin, tokenFile)));
}

async function main(args: string[]): Promise<number> {
	// Once a step has begun it runs to its end, and the exit status alone reports it.
	outputLost([process.stdout, process.stderr]);
	const command = commandOf(args);
	if (command === undefined) {
		console.error(USAGE);
		return 2;
	}
	try {
		return await command();
	} catch (error) {
		// The helpers' own errors are scrubbed of credentials where they are made.
		const text = error instanceof CmsHelperError ? error.message : failureText(error);
		console.error(`${args[0]}: ${text}`);
		return 1;
	}
}

process.exitCode = await main(process.argv.slice(2));
