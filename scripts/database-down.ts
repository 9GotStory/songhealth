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
// application goes on waiting on the old (#716). Then each page must answer 200 again, and the
// development runtime, which can take about a minute, its Homepage. A paused container is another
// case: no error comes, and the pages wait (#785). Exits 1 when an answer is wrong, and 2 when it
// cannot start.

import { execFileSync } from "node:child_process";
import { globSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { SYNTHETIC_REFERRER } from "../playwright.config.ts";

import { backFault, downFault, type Reading } from "./database-down/plan.ts";
import { demoDataset } from "./demo-dataset/content.ts";
import { sitePages } from "./site-look/plan.ts";

const DATABASE = "songhealth-qdev-db";
const RUNTIME = "http://127.0.0.1:4324";

/** How long an address may take, and the development runtime to come back, in ms. */
const ANSWER_MS = 10_000;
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

async function read(address: string): Promise<Reading> {
	try {
		const response = await fetch(address, {
			headers: { accept: "text/html", referer: SYNTHETIC_REFERRER },
			signal: AbortSignal.timeout(ANSWER_MS),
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
const back = await readAll("database back, the page itself", pages, backFault);

const from = Date.now();
let runtime = await read(`${RUNTIME}/`);
while (backFault(runtime) !== undefined && Date.now() - from < RECOVERY_MS) {
	await new Promise((resolve) => setTimeout(resolve, 1_000));
	runtime = await read(`${RUNTIME}/`);
}
const fault = backFault(runtime);
console.log(
	fault === undefined
		? `development runtime: answers again after ${Math.round((Date.now() - from) / 1000)} s`
		: `development runtime: ${fault}; restart its application (docs/operations/development-quadlet.md)`,
);
process.exit(down && back && fault === undefined ? 0 : 1);
