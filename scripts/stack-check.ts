// The deployed-stack check through the proxy (#458; spec #450 "Testing Decisions"): plain requests
// at the site's real name, sent from the workstation, or on the host itself, to the host under
// test, the rehearsal machine and the Production host, without change. It reads #218's two
// findings, the request body's limit, that the site and the Admin's sign-in answer, and the
// private-network restriction from both sides. The requests and their verdicts are planned in
// scripts/stack-check/plan.ts, and scripts/stack-check/send.ts sends each one.
//
//   node scripts/stack-check.ts --inside <address[:port]> --outside <address[:port]> \
//     [--ca <file>] [--other-site <name>] [--stopped]
//   node scripts/stack-check.ts --public <address[:port]> [--other-site <name>] [--stopped]
//
// --inside is the host as a device on the private network reaches it; --outside the host as a
// source outside it reaches it (on the rehearsal machine, the workstation's loopback forward,
// scripts/rehearsal/vm.sh). --ca names the certificate of the authority that issued the site's when
// it is not publicly trusted (the rehearsal's Internal Test CA). --stopped reads the proxy's notice
// while the application is stopped for the night's Recovery Set (#460). --public, once the site
// answers every source (the go-live; #470), sends every check to that one address and none of the
// outside's, which have nothing left to close. No address is printed:
// each check prints one PASS or FAIL line, and the command exits 1 when any fails. It writes
// nothing on the host. Request bodies are sent, B5 to B7, only when it runs on the host itself,
// with the host's own loopback as the address (--public 127.0.0.1); a run from elsewhere says that
// it left them out (Product Owner, #630 comment 7905539232).

import { readFileSync } from "node:fs";

import {
	type Answer,
	type Check,
	judge,
	judgeTries,
	notSent,
	parseOptions,
	plan,
	type Target,
} from "./stack-check/plan.ts";
import { send } from "./stack-check/send.ts";

const options = parseOptions(process.argv.slice(2));
if ("error" in options) {
	console.error(options.error);
	process.exit(2);
}
const ca = options.ca === undefined ? undefined : readFileSync(options.ca, "utf8");

/** How long a silent connection is waited for, and a body still going out after its answer. */
const WAIT_MS = 15_000;

async function sendTries(
	check: Check,
	at: Target,
	whole: NonNullable<Check["whole"]>,
): Promise<Answer[][]> {
	const bodies = whole.bodies.map((length) => Buffer.alloc(length));
	const tries: Answer[][] = [];
	for (let count = 0; count < whole.tries; count++) {
		const answers: Answer[] = [];
		for (const body of bodies) answers.push(await send(check, at, { ca, waitMs: WAIT_MS, body }));
		tries.push(answers);
	}
	return tries;
}

let failed = 0;
for (const check of plan(options)) {
	const at = check.from === "inside" ? options.inside : options.outside;
	if (at === undefined)
		throw new Error(`${check.id} is sent from outside, and --public names no outside`);
	const verdict = check.whole
		? judgeTries(check, await sendTries(check, at, check.whole))
		: judge(check, await send(check, at, { ca, waitMs: WAIT_MS }));
	if (!verdict.pass) failed++;
	console.log(`${verdict.pass ? "PASS" : "FAIL"} ${check.id} ${check.what}: ${verdict.evidence}`);
}
const left = notSent(options);
if (left !== undefined) console.log(left);
console.log(failed === 0 ? "stack-check: all passed" : `stack-check: ${failed} failed`);
process.exitCode = failed === 0 ? 0 : 1;
