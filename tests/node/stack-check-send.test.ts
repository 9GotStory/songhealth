// The deployed-stack check's sender (#633): scripts/stack-check/send.ts turns a connection into the
// answer that scripts/stack-check/plan.ts judges. Each case starts a TLS server of its own on the
// loopback, at a free port, and reads the answer `send` gives when that server behaves so. The
// server's key and certificate are made for the run, in a folder that the run removes.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import type { AddressInfo, Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it, type TestContext } from "node:test";
import { createServer, type TLSSocket } from "node:tls";

import { type Check, SITE_NAME, type Target } from "../../scripts/stack-check/plan.ts";
import { send } from "../../scripts/stack-check/send.ts";

/** Longer than any case that must not meet the limit takes. */
const AMPLE_MS = 3_000;
/** The limit of the cases that must meet it, and how much later their answer may still come. */
const LIMIT_MS = 300;
const LATE_MS = 1_500;

const GET: Check = {
	id: "T1",
	what: "a request",
	from: "inside",
	method: "GET",
	path: "/a-path?q=1",
	sni: SITE_NAME,
	host: SITE_NAME,
	verifyCertificate: true,
	expect: { kind: "answered" },
};
const POST: Check = { ...GET, method: "POST" };
const BODY_BYTES = 5 * 1024 * 1024;
/** More than the connection's buffers take while nobody reads it, and little enough to encrypt well
 * within LIMIT_MS: the client and the server share one event loop. */
const UNREAD_BYTES = 16 * 1024 * 1024;

/** An answer of `body`, whose declared length is `length`. */
function http(status: number, body: string, length = body.length): string {
	return `HTTP/1.1 ${status} x\r\ncontent-length: ${length}\r\n\r\n${body}`;
}

/** One connection to the test's server, once its request's headers are in. */
interface Connection {
	socket: TLSSocket;
	head: string;
	/** How many bytes after the headers have come, read as they come until the connection closes. */
	bodyBytes: Promise<number>;
	/** Ends the connection by a TCP reset, where `socket.destroy()` closes it. */
	reset: () => void;
}

let folder: string;
let key: string;
let ca: string;

before(() => {
	folder = mkdtempSync(join(tmpdir(), "songhealth-stack-check-send-"));
	const files = { key: join(folder, "key.pem"), cert: join(folder, "cert.pem") };
	execFileSync(
		"openssl",
		[
			...["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256", "-nodes"],
			...["-keyout", files.key, "-out", files.cert, "-days", "1", "-subj", "/CN=stack-check-test"],
			...["-addext", `subjectAltName=DNS:${SITE_NAME}`],
		],
		{ stdio: "pipe" },
	);
	key = readFileSync(files.key, "utf8");
	ca = readFileSync(files.cert, "utf8");
});

after(() => rmSync(folder, { recursive: true, force: true }));

/** Starts a server that hands `behave` each connection once its request's headers are in. */
async function serve(t: TestContext, behave: (connection: Connection) => void): Promise<Target> {
	const sockets = new Set<Socket>();
	let tcp: Socket;
	const server = createServer({ key, cert: ca }, (socket) => {
		// The client leaves some of these connections open or half written when it has its answer.
		socket.on("error", () => {});
		let head = "";
		let bytes = 0;
		const bodyBytes = new Promise<number>((closed) => socket.on("close", () => closed(bytes)));
		const readHead = (chunk: Buffer) => {
			head += chunk.toString("latin1");
			const end = head.indexOf("\r\n\r\n");
			if (end === -1) return;
			socket.off("data", readHead);
			bytes = head.length - end - 4;
			socket.on("data", (more: Buffer) => (bytes += more.length));
			behave({ socket, head: head.slice(0, end), bodyBytes, reset: () => tcp.resetAndDestroy() });
		};
		socket.on("data", readHead);
	});
	// The TCP connection under the TLS one: `resetAndDestroy` throws on any other socket
	// (Node 26.13.0 doc/api/net.md).
	server.on("connection", (socket: Socket) => {
		tcp = socket;
		sockets.add(socket);
	});
	t.after(() => {
		for (const socket of sockets) socket.destroy();
		server.close();
	});
	await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
	return { address: "127.0.0.1", port: (server.address() as AddressInfo).port };
}

function assertAtLimit(elapsed: number): void {
	assert.ok(elapsed >= LIMIT_MS && elapsed < LIMIT_MS + LATE_MS, `answered after ${elapsed} ms`);
}

describe("the stack check's sender", { timeout: 10_000 }, () => {
	it("gives a whole answer: its status, body and location", async (t) => {
		let asked = "";
		const at = await serve(t, ({ socket, head }) => {
			asked = head;
			socket.end("HTTP/1.1 302 x\r\nlocation: /elsewhere\r\ncontent-length: 5\r\n\r\nhello");
		});
		assert.deepEqual(await send(GET, at, { ca, waitMs: AMPLE_MS }), {
			status: 302,
			location: "/elsewhere",
			body: "hello",
			secured: true,
		});
		assert.match(asked, /^GET \/a-path\?q=1 HTTP\/1\.1\r\n/);
		assert.match(asked, new RegExp(`\r\nhost: ${SITE_NAME}(\r\n|$)`, "i"));
	});

	it("sends a body whole, though the answer comes before the body is out", async (t) => {
		let received: Promise<number> | undefined;
		const at = await serve(t, ({ socket, bodyBytes }) => {
			received = bodyBytes;
			socket.write(http(403, "refused"));
		});
		const body = Buffer.alloc(BODY_BYTES);
		assert.deepEqual(await send(POST, at, { ca, waitMs: AMPLE_MS, body }), {
			status: 403,
			body: "refused",
			secured: true,
		});
		assert.equal(await received, BODY_BYTES);
	});

	it("declares a body it never sends, and gives the answer to the headers", async (t) => {
		let asked = "";
		let received: Promise<number> | undefined;
		const at = await serve(t, ({ socket, head, bodyBytes }) => {
			asked = head;
			received = bodyBytes;
			socket.write(http(413, "too large"));
		});
		const check = { ...POST, contentLength: BODY_BYTES };
		assert.deepEqual(await send(check, at, { ca, waitMs: AMPLE_MS }), {
			status: 413,
			body: "too large",
			secured: true,
		});
		assert.match(asked, new RegExp(`\r\ncontent-length: ${BODY_BYTES}(\r\n|$)`, "i"));
		assert.equal(await received, 0);
	});

	// Node's client gives a close as the answer's error and a reset as the request's
	// (Node 26.13.0's `_http_client` module, `socketCloseListener` and `socketErrorListener`).
	for (const ending of ["closed", "reset"] as const)
		it(`keeps the status and the part that came of an answer cut short, with the error: ${ending}`, async (t) => {
			const at = await serve(t, ({ socket, reset }) => {
				socket.write(http(503, "the first part", 5_000));
				// Time for the part to be read first.
				setTimeout(() => (ending === "reset" ? reset() : socket.destroy()), 50);
			});
			assert.deepEqual(await send(GET, at, { ca, waitMs: AMPLE_MS }), {
				status: 503,
				body: "the first part",
				error: "ECONNRESET",
				secured: true,
			});
		});

	it("gives the error alone when the connection closes with no answer", async (t) => {
		const at = await serve(t, ({ socket }) => socket.destroy());
		assert.deepEqual(await send(GET, at, { ca, waitMs: AMPLE_MS }), {
			error: "ECONNRESET",
			secured: true,
		});
	});

	it("gives the certificate's error, with no handshake, when no trusted authority issued it", async (t) => {
		let reached = false;
		const at = await serve(t, () => (reached = true));
		assert.deepEqual(await send(GET, at, { ca: undefined, waitMs: AMPLE_MS }), {
			error: "DEPTH_ZERO_SELF_SIGNED_CERT",
			secured: false,
		});
		assert.equal(reached, false);
	});

	it("gives TIMEOUT within the limit when the server never answers", async (t) => {
		const at = await serve(t, () => {});
		const start = performance.now();
		assert.deepEqual(await send(GET, at, { ca, waitMs: LIMIT_MS }), {
			error: "TIMEOUT",
			secured: true,
		});
		assertAtLimit(performance.now() - start);
	});

	it("gives the answer without waiting for the limit when the server then closes on an unread body", async (t) => {
		const at = await serve(t, ({ socket }) => {
			socket.pause();
			socket.write(http(403, "refused"));
			// Time for the answer to be read first.
			setTimeout(() => socket.destroy(), 50);
		});
		const body = Buffer.alloc(UNREAD_BYTES);
		const start = performance.now();
		assert.deepEqual(await send(POST, at, { ca, waitMs: AMPLE_MS, body }), {
			status: 403,
			body: "refused",
			secured: true,
		});
		assert.ok(performance.now() - start < AMPLE_MS);
	});

	it("gives the answer within the limit when the server then neither reads the body nor closes", async (t) => {
		const at = await serve(t, ({ socket }) => {
			socket.pause();
			socket.write(http(403, "refused"));
		});
		const body = Buffer.alloc(UNREAD_BYTES);
		const start = performance.now();
		assert.deepEqual(await send(POST, at, { ca, waitMs: LIMIT_MS, body }), {
			status: 403,
			body: "refused",
			secured: true,
		});
		// An earlier answer would mean that `send` did not wait for the body, or that the
		// connection's buffers had taken it whole.
		assertAtLimit(performance.now() - start);
	});
});
