// The deployed-stack check through the proxy (#458; spec #450 "Testing Decisions"): plain requests
// at the site's real name, sent from the workstation, or on the host itself, to the host under
// test, the rehearsal machine and the Production host, without change. It reads #218's two
// findings, the request body's limit, that the site and the Admin's sign-in answer, and the
// private-network restriction from both sides. The requests and their verdicts are planned in
// scripts/stack-check/plan.ts.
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
import { request } from "node:https";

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

const options = parseOptions(process.argv.slice(2));
if ("error" in options) {
	console.error(options.error);
	process.exit(2);
}
const ca = options.ca === undefined ? undefined : readFileSync(options.ca, "utf8");

/** Keep the first 64 KiB of an answer: enough for a page's head and an error's JSON. */
const BODY_KEPT = 64 * 1024;

/** How long a silent connection is waited for, and a body still going out after its answer. */
const WAIT_MS = 15_000;

function codeOf(error: NodeJS.ErrnoException): string {
	return error.code ?? error.name;
}

/** Sends one request, with `body` whole when it is given. Its answer is then held until the body is
 * out or the connection has closed: a client that leaves at the answer sends the proxy less. */
function send(check: Check, at: Target, body?: Buffer): Promise<Answer> {
	return new Promise((resolve) => {
		let secured = false;
		let settled = false;
		let answer: Answer | undefined;
		let bodyWait: NodeJS.Timeout | undefined;
		let bodyOver = body === undefined;
		const settle = () => {
			if (settled || answer === undefined || !bodyOver) return;
			settled = true;
			clearTimeout(bodyWait);
			resolve({ ...answer, secured });
			req.destroy();
		};
		const done = (first: Answer) => {
			answer ??= first;
			settle();
			// A proxy that answered and then neither reads on nor closes would hold the request open.
			if (!settled) bodyWait ??= setTimeout(endBody, WAIT_MS);
		};
		const endBody = () => {
			bodyOver = true;
			settle();
		};
		let received = (): Answer => ({});
		const contentLength = body?.length ?? check.contentLength;
		const req = request({
			host: at.address,
			port: at.port,
			servername: check.sni,
			method: check.method,
			path: check.path,
			agent: false,
			timeout: WAIT_MS,
			rejectUnauthorized: check.verifyCertificate,
			...(ca === undefined ? {} : { ca }),
			headers: {
				host: check.host,
				...(contentLength === undefined
					? {}
					: {
							"content-length": String(contentLength),
							"content-type": "application/octet-stream",
						}),
			},
		});
		req.on("socket", (socket) => socket.once("secureConnect", () => (secured = true)));
		req.on("response", (res) => {
			let text = "";
			res.setEncoding("utf8");
			res.on("data", (chunk: string) => {
				if (text.length < BODY_KEPT) text += chunk;
			});
			const read = (): Answer => ({
				status: res.statusCode,
				body: text,
				...(res.headers.location === undefined ? {} : { location: res.headers.location }),
			});
			received = read;
			res.on("end", () => done(read()));
			// An answer that comes while its declared body is still owed ends when the connection does.
			res.on("error", (error: NodeJS.ErrnoException) => done({ ...read(), error: codeOf(error) }));
			res.on("close", () => done(read()));
		});
		req.on("timeout", () => req.destroy(Object.assign(new Error("timeout"), { code: "TIMEOUT" })));
		// What had come of an answer is kept, so that a notice cut short is still read as one.
		req.on("error", (error) => done({ ...received(), error: codeOf(error) }));
		req.on("finish", endBody);
		req.on("close", endBody);
		// A body that is only declared is never sent: the headers go out, and the answer is read
		// without it.
		if (body !== undefined || check.contentLength === undefined) req.end(body);
		else req.flushHeaders();
	});
}

async function sendTries(
	check: Check,
	at: Target,
	whole: NonNullable<Check["whole"]>,
): Promise<Answer[][]> {
	const bodies = whole.bodies.map((length) => Buffer.alloc(length));
	const tries: Answer[][] = [];
	for (let count = 0; count < whole.tries; count++) {
		const answers: Answer[] = [];
		for (const body of bodies) answers.push(await send(check, at, body));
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
		: judge(check, await send(check, at));
	if (!verdict.pass) failed++;
	console.log(`${verdict.pass ? "PASS" : "FAIL"} ${check.id} ${check.what}: ${verdict.evidence}`);
}
const left = notSent(options);
if (left !== undefined) console.log(left);
console.log(failed === 0 ? "stack-check: all passed" : `stack-check: ${failed} failed`);
process.exitCode = failed === 0 ? 0 : 1;
