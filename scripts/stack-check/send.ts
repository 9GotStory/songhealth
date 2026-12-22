// The deployed-stack check's sender (#633): turns one connection to the host under test into the
// answer that scripts/stack-check/plan.ts judges. It is apart from the command,
// scripts/stack-check.ts, so that node:test runs it against a server on the loopback
// (tests/node/stack-check-send.test.ts).

import { request } from "node:https";

import type { Answer, Check, Target } from "./plan.ts";

/** Keep the first 64 KiB of an answer: enough for a page's head and an error's JSON. */
const BODY_KEPT = 64 * 1024;

function codeOf(error: NodeJS.ErrnoException): string {
	return error.code ?? error.name;
}

interface SendOptions {
	/** The certificate of the authority that issued the site's, when it is not publicly trusted. */
	ca: string | undefined;
	/** How long a silent connection is waited for, and a body still going out after its answer. */
	waitMs: number;
	/** Sent whole. Without it, a length the check declares is never followed by its bytes. */
	body?: Buffer;
}

/** Sends one request, with `body` whole when it is given. Its answer is then held until the body is
 * out or the connection has closed: a client that leaves at the answer sends the proxy less. */
export function send(check: Check, at: Target, { ca, waitMs, body }: SendOptions): Promise<Answer> {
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
			if (!settled) bodyWait ??= setTimeout(endBody, waitMs);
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
			timeout: waitMs,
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
