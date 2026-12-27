// Holds a fixtures module's content on the development runtime while someone looks at it, such as
// the frontend gate's agents in a browser, then removes everything it made (#695 retro):
//
//   scripts/dev-runtime-env.sh node scripts/hold-fixtures.ts \
//     scripts/screenshot-fixtures/<name>.ts [<minutes>]
//
// It prints each page the module returns, with a selector or a width where the module gives one,
// then waits for the minutes given, 60 unless said, or until it is told to stop: Ctrl-C, or the
// `kill` line it prints. A stop while it still makes the content removes what was made once that is
// done. Killed outright it leaves the content: scripts/remove-synthetic.ts removes that. Suites and
// their residue check wait until it has ended.

import { setTimeout } from "node:timers/promises";

import { loadFixtures, ORIGIN, withFixtureKit } from "./fixture-kit.ts";

const [path, given = "60", ...rest] = process.argv.slice(2);
const minutes = Number(given);
if (path === undefined || rest.length > 0 || !(minutes > 0 && minutes <= 24 * 60)) {
	console.error("usage: node scripts/hold-fixtures.ts <fixtures-module> [<minutes>]");
	process.exit(2);
}

const stop = new AbortController();
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => stop.abort());

await withFixtureKit(async (kit) => {
	const fixtures = await loadFixtures(path);
	for (const page of await fixtures(kit)) {
		console.log(typeof page === "string" ? page : `${page.name}: ${page.path}`);
	}
	console.log(`held on ${ORIGIN} for ${minutes} minutes; to end it: kill ${process.pid}`);
	await setTimeout(minutes * 60_000, undefined, { signal: stop.signal }).catch(() => undefined);
});
