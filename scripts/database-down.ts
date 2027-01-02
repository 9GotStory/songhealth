// Whether every page answers with the 500 page while the database is down (#716 retro;
// scripts/database-down/plan.ts), read on the built production image, since the development server
// shows the page with and without the setting that keeps it whole:
//
//   scripts/production-image-check.sh --sha <commit> -- node scripts/database-down.ts
//
// Run it at an upgrade of @astrojs/node, and after a change to the adapter's settings in
// astro.config.mjs, to src/pages/500.astro or to what the shell reads; no browser suite can. It
// takes the development database away from both servers for about ten seconds, so run nothing else
// on the runtime meanwhile.
//
// It closes every connection, as a server that stops does, and takes the database's container off
// its network. It reads each page of the example content and a missing one at $CHECK_ORIGIN, then
// puts the container back at the same address, on any exit: at another one the development
// application goes on waiting on the old (#716). Both servers can then give no answer for about a
// minute, since a wait for a connection has no limit (#785): the seconds until each Homepage
// answers are printed, and then each page must answer 200 again. A paused container is another
// case: no error comes, and the pages wait as long as it is paused (#785). Exits 1 when an answer
// is wrong or a server does not come back in three minutes, and 2 when it cannot start.

import { execFileSync } from "node:child_process";
import { globSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { SYNTHETIC_REFERRER } from "../playwright.config.ts";

import { backFault, downFault, type Reading } from "./database-down/plan.ts";
import { demoDataset } from "./demo-dataset/content.ts";
import { sitePages } from "./site-look/plan.ts";

const DATABASE = "songhealth-qdev-db";
const RUNTIME = "http://127.0.0.1:4324";

/** How long an address may take, a try while a server comes back, and that whole wait, in ms. */
const ANSWER_MS = 10_000;
const TRY_MS = 4_000;
const RECOVERY_MS = 180_000;

const { CHECK_ORIGIN: image, CHECK_NETWORK: network } = process.env;
if (!image || !network) {
	console.error(
		"database-down: no image to read: run it as scripts/production-image-check.sh --sha <commit> -- node scripts/database-down.ts",
	);
	process.exit(2);
}

const podman = (...args: string[]) => execFileSync("podman", args, { encoding: "utf8" }).trim();
/** The database's address on the runtime's network, or nothing while it is off it. */
const databaseAddress = () =>
	podman(
		"inspect",
		DATABASE,
		"--format",
		`{{with index .NetworkSettings.Networks "${network}"}}{{.IPAddress}}{{end}}`,
	);

async function read(address: string, limit = ANSWER_MS): Promise<Reading> {
	try {
		const response = await fetch(address, {
			headers: { accept: "text/html", referer: SYNTHETIC_REFERRER },
			signal: AbortSignal.timeout(limit),
		});
		return { status: response.status, body: await response.text() };
	} catch (error) {
		return { error: (error as Error).message };
	}
}

/** Reads each of `pages` on the image, prints each wrong answer, and says whether none was. */
async function readAll(
	label: string,
	pages: readonly string[],
	faultOf: (reading: Reading) => string | undefined,
): Promise<boolean> {
	let right = 0;
	for (const page of pages) {
		const fault = faultOf(await read(image + page));
		if (fault === undefined) right += 1;
		else console.log(`  ${page}: ${fault}`);
	}
	console.log(`${label}: ${right} of ${pages.length} addresses as they must be`);
	return right === pages.length;
}

/** Waits until the Homepage at `origin` answers, prints for how long, and says whether it did. */
async function comesBack(server: string, origin: string): Promise<boolean> {
	const from = Date.now();
	const seconds = () => Math.round((Date.now() - from) / 1000);
	for (;;) {
		const fault = backFault(await read(`${origin}/`, TRY_MS));
		if (fault === undefined) {
			console.log(`${server}: answers again after ${seconds()} s`);
			return true;
		}
		if (Date.now() - from >= RECOVERY_MS) {
			console.log(`${server}: not back after ${seconds()} s: ${fault}`);
			return false;
		}
		await new Promise((resolve) => setTimeout(resolve, 1_000));
	}
}

const home = databaseAddress();
if (!home) {
	console.error(`database-down: ${DATABASE} is not on ${network}`);
	process.exit(2);
}
const putBack = () => {
	if (!databaseAddress()) podman("network", "connect", "--ip", home, network, DATABASE);
};
process.on("exit", putBack);
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => process.exit(1));

const pages = sitePages(
	globSync("src/pages/**/*.astro", { cwd: fileURLToPath(new URL("..", import.meta.url)) }),
	demoDataset(new Date()).entries,
);

podman(
	"exec",
	DATABASE,
	"sh",
	"-c",
	`psql -q -t -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select count(pg_terminate_backend(pid)) from pg_stat_activity where pid <> pg_backend_pid() and backend_type = 'client backend'"`,
);
podman("network", "disconnect", network, DATABASE);
const down = await readAll(
	"database down, the 500 page",
	[...pages, "/no-such-page", "/news/no-such-entry"],
	downFault,
);
putBack();
const recovered = await Promise.all([
	comesBack("the image", image),
	comesBack("the development runtime", RUNTIME),
]);
const back = await readAll("database back, the page itself", pages, backFault);
process.exit(down && back && recovered.every(Boolean) ? 0 : 1);
