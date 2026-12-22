// The deployed-stack check through the proxy (#458; spec #450 "Testing Decisions": one script of
// plain requests at the site's real name, its request list planned under node:test). The
// planning module is scripts/stack-check/plan.ts; tests/node/stack-check-send.test.ts covers the
// module that sends the requests.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
	ADMIN_UPLOAD_BYTES,
	BODY_LIMIT_BYTES,
	OPEN_BODY_LIMIT_BYTES,
	type Answer,
	type Check,
	IMAGE_REFUSAL_MARK,
	judge,
	judgeTries,
	MISREAD_REFUSAL_MARK,
	NOTICE_MARK,
	notSent,
	parseOptions,
	plan,
	SITE_NAME,
} from "../../scripts/stack-check/plan.ts";

const OPTIONS = {
	inside: { address: "192.0.2.9", port: 443 },
	outside: { address: "127.0.0.1", port: 8443 },
};
const MEDIA = `https://${SITE_NAME}/_emdash/api/media/file/`;

function byId(checks: readonly Check[], id: string): Check {
	const check = checks.find((each) => each.id === id);
	assert.ok(check, `no check ${id}`);
	return check;
}

/** The /_image query the Admin builds for a thumbnail (`getMediaThumbnailUrl`), around an href. */
function imageQuery(href: string): string {
	return `?${new URLSearchParams({ href, w: "80", f: "webp" }).toString()}`;
}

describe("the command's options", () => {
	it("takes the inside and outside addresses, a port after the last colon, and IPv6 in brackets", () => {
		assert.deepEqual(
			parseOptions(["--inside", "192.0.2.9", "--outside", "127.0.0.1:8443", "--ca", "ca.crt"]),
			{ ...OPTIONS, ca: "ca.crt" },
		);
		assert.deepEqual(parseOptions(["--inside", "[2001:db8::9]:4443", "--outside", "2001:db8::1"]), {
			inside: { address: "2001:db8::9", port: 4443 },
			outside: { address: "2001:db8::1", port: 443 },
		});
	});

	it("takes another system's site name for the host-level check", () => {
		const options = parseOptions([
			...["--inside", "a.example", "--outside", "b.example"],
			"--other-site",
			"other.example",
		]);
		assert.equal("error" in options ? options.error : options.otherSite, "other.example");
	});

	it("refuses a missing address, an unknown option, a bad port and the site's own name as the other site", () => {
		for (const argv of [
			["--inside", "192.0.2.9"],
			["--outside", "127.0.0.1"],
			["--inside", "a", "--outside", "b", "--verbose"],
			["--inside", "a:0", "--outside", "b"],
			["--inside", "a:65536", "--outside", "b"],
			["--inside", "a:44x", "--outside", "b"],
			["--inside", "a", "--outside", "b", "--other-site", SITE_NAME],
			["--inside", "a", "--outside", "b", "--ca"],
		]) {
			const options = parseOptions(argv);
			assert.ok("error" in options, `accepted ${argv.join(" ")}`);
			assert.match(options.error, /usage: node scripts\/stack-check\.ts/);
		}
	});
});

describe("the requests the check sends", () => {
	const checks = plan(OPTIONS);

	it("sends every request at the site's real name unless it tests another name", () => {
		for (const check of checks.filter((each) => !["H1", "H2", "H3"].includes(each.id))) {
			assert.equal(check.sni, SITE_NAME, check.id);
			assert.equal(check.host, SITE_NAME, check.id);
		}
	});

	it("reads that the homepage and the Admin's sign-in page answer from inside", () => {
		assert.deepEqual(
			[byId(checks, "S1"), byId(checks, "S2")].map(({ from, method, path, expect }) => ({
				from,
				method,
				path,
				expect,
			})),
			[
				{
					from: "inside",
					method: "GET",
					path: "/",
					expect: {
						kind: "status",
						status: 200,
						mark: '<meta name="songhealth-foundation" content="public-runtime"',
					},
				},
				{
					from: "inside",
					method: "GET",
					path: "/_emdash/admin/login",
					expect: { kind: "status", status: 200 },
				},
			],
		);
	});

	it("sends the homepage's request from outside the allowed network, which the site closes or never answers", () => {
		const outside = byId(checks, "P1");
		const inside = byId(checks, "S1");
		assert.deepEqual(
			{ ...outside, id: inside.id, what: inside.what, from: "inside", expect: inside.expect },
			inside,
		);
		assert.equal(outside.from, "outside");
		assert.deepEqual(outside.expect, { kind: "outsideClosed" });
	});

	it("closes before anything else from outside: a picture's redirect and an oversized body are closed too", () => {
		const redirect = byId(checks, "P2");
		assert.equal(redirect.from, "outside");
		assert.equal(redirect.path, byId(checks, "R1").path);
		assert.deepEqual(redirect.expect, { kind: "outsideClosed" });
		const body = byId(checks, "P3");
		assert.equal(body.path, byId(checks, "B1").path);
		assert.equal(body.from, "outside");
		assert.equal(body.contentLength, BODY_LIMIT_BYTES + 1);
		assert.deepEqual(body.expect, { kind: "outsideClosed" });
	});

	// windows-client-runbook.md §6 step 4a: until the first Administrator exists, the setup's routes
	// give a source outside the private network no answer (#457's note on #466: the rehearsal's
	// evidence script reads them there, and refuses the Production host's certificate).
	it("closes the first Administrator's setup from outside: its status, its page and its form", () => {
		assert.deepEqual(
			["P4", "P5", "P6"].map((id) => {
				const { from, method, path, contentLength, expect } = byId(checks, id);
				return { id, from, method, path, contentLength, expect };
			}),
			[
				["P4", "GET", "/_emdash/api/setup/status"],
				["P5", "GET", "/_emdash/admin/setup"],
				["P6", "POST", "/_emdash/api/setup/admin"],
			].map(([id, method, path]) => ({
				id,
				from: "outside",
				method,
				path,
				contentLength: undefined,
				expect: { kind: "outsideClosed" },
			})),
		);
	});

	it("closes another host name, under the site's certificate or under its own name", () => {
		const forged = byId(checks, "H1");
		assert.deepEqual(
			[forged.sni, forged.host, forged.expect],
			[SITE_NAME, "stack-check.invalid", { kind: "closedAfterTls" }],
		);
		const unknown = byId(checks, "H2");
		assert.deepEqual(
			[unknown.sni, unknown.host, unknown.expect],
			["stack-check.invalid", "stack-check.invalid", { kind: "closed" }],
		);
		assert.equal(unknown.verifyCertificate, false);
	});

	it("answers the site's name in capitals as the site", () => {
		const upper = byId(checks, "H3");
		assert.deepEqual(
			[upper.sni, upper.host, upper.expect],
			[SITE_NAME, SITE_NAME.toUpperCase(), byId(checks, "S1").expect],
		);
	});

	it("asks another system's site under its own name only when one is named", () => {
		assert.equal(
			checks.find((each) => each.id === "O1"),
			undefined,
		);
		const other = byId(plan({ ...OPTIONS, otherSite: "other.example" }), "O1");
		assert.deepEqual(
			[other.sni, other.host, other.verifyCertificate, other.expect],
			["other.example", "other.example", false, { kind: "answered" }],
		);
	});

	it("refuses /_image in every spelling that reaches Astro's endpoint, and for every href that is not a site media file", () => {
		const refused = checks
			.filter((each) => each.expect.kind === "imageRefused")
			.map((each) => each.path);
		assert.deepEqual(refused, [
			"/_image",
			"/_image/",
			"/_%69mage",
			"/%5Fimage",
			"/_IMAGE",
			"//_image",
			"/x/../_image",
			`/_image${imageQuery("/_emdash/api/media/file/stack-check.png")}`,
			`/_image${imageQuery(`http://${SITE_NAME}/_emdash/api/media/file/stack-check.png`)}`,
			`/_image${imageQuery("https://stack-check.invalid/_emdash/api/media/file/stack-check.png")}`,
			`/_image${imageQuery(`https://${SITE_NAME}.stack-check.invalid/_emdash/api/media/file/stack-check.png`)}`,
			`/_image${imageQuery(`${MEDIA}a/b.png`)}`,
			`/_image${imageQuery(`${MEDIA}..`)}`,
			`/_image${imageQuery(`${MEDIA}stack-check.png#x`)}`,
			`/_image${imageQuery(`${MEDIA}stack-check.png?other=1`)}`,
			`/_image${imageQuery(`https://${SITE_NAME}/_emdash/api/settings`)}`,
		]);
		for (const each of checks.filter((check) => check.expect.kind === "imageRefused")) {
			assert.equal(each.from, "inside", each.id);
		}
	});

	it("redirects the Admin's thumbnail of a site media file to that file, the content hash and an encoded path included", () => {
		const hashed = `${MEDIA}stack-check.png?_emdash_media=sha1%3A0123abcd`;
		assert.deepEqual(
			["R1", "R2", "R3"].map((id) => [byId(checks, id).path, byId(checks, id).expect]),
			[
				[
					`/_image${imageQuery(`${MEDIA}stack-check.png`)}`,
					{ kind: "redirect", location: `${MEDIA}stack-check.png` },
				],
				[`/_image${imageQuery(hashed)}`, { kind: "redirect", location: hashed }],
				[
					`/_%69mage${imageQuery(`${MEDIA}stack-check.png`)}`,
					{ kind: "redirect", location: `${MEDIA}stack-check.png` },
				],
			],
		);
	});

	it("refuses an upload over the limit from its declared length, and passes the same upload at the Admin's own size", () => {
		const over = byId(checks, "B1");
		assert.deepEqual(
			[over.method, over.path, over.contentLength, over.expect],
			["POST", "/_emdash/api/media", BODY_LIMIT_BYTES + 1, { kind: "bodyRefused" }],
		);
		const within = byId(checks, "B2");
		assert.equal(within.contentLength, ADMIN_UPLOAD_BYTES + 1024);
		assert.deepEqual(
			{
				...within,
				id: over.id,
				what: over.what,
				contentLength: over.contentLength,
				expect: over.expect,
			},
			over,
		);
		assert.deepEqual(within.expect, { kind: "passedToApp" });
	});

	it("refuses a smaller body at an address open without sign-in, in an encoded spelling too (#607)", () => {
		assert.deepEqual(
			["B3", "B4"].map((id) => {
				const { method, path, contentLength, expect } = byId(checks, id);
				return [method, path, contentLength, expect];
			}),
			["/_emdash/api/auth/invite/complete", "/_emdash/api/%61uth/invite/complete"].map((path) => [
				"POST",
				path,
				OPEN_BODY_LIMIT_BYTES + 1,
				{ kind: "bodyRefused" },
			]),
		);
	});

	it("keeps the limit just above the Admin's 50 MiB upload, EmDash 1.1.0's default", () => {
		assert.equal(ADMIN_UPLOAD_BYTES, 50 * 1024 * 1024);
		assert.equal(BODY_LIMIT_BYTES, 51 * 1024 * 1024);
	});

	it("still finds both development bypasses refused through the proxy", () => {
		for (const [id, path] of [
			["D1", "/_emdash/api/auth/dev-bypass"],
			["D2", "/_emdash/api/setup/dev-bypass"],
		]) {
			assert.deepEqual(
				[byId(checks, id).path, byId(checks, id).expect],
				[path, { kind: "status", status: 403 }],
			);
		}
	});

	it("gives every check its own id", () => {
		assert.equal(new Set(checks.map((each) => each.id)).size, checks.length);
	});
});

// Over a network the two faults of #609 show in fewer tries, or in none (Product Owner, #630
// comment 7905539232, with the counts).
describe("the bodies sent whole, on the machine itself (#630)", () => {
	const HOST = { inside: { address: "127.0.0.1", port: 443 } };
	const wholeBodies = (checks: readonly Check[]) =>
		checks.filter((each) => each.whole !== undefined);

	it("leaves them out while the application is stopped, when every address answers the notice", () => {
		assert.deepEqual(wholeBodies(plan({ ...HOST, stopped: true })), []);
	});

	it("leaves them out of a run from anywhere else, and changes no other check on the machine", () => {
		for (const address of ["192.0.2.9", SITE_NAME, "2001:db8::1", "127.example"])
			assert.deepEqual(wholeBodies(plan({ inside: { address, port: 443 } })), [], address);
		// An outside address on the loopback is the workstation's forward (scripts/rehearsal/vm.sh).
		assert.deepEqual(wholeBodies(plan(OPTIONS)), []);
		// So is a loopback address at another port, wherever the forward leads.
		const forward = { inside: { address: "127.0.0.1", port: 8443 } };
		assert.deepEqual(wholeBodies(plan(forward)), []);
		assert.match(notSent(forward) ?? "", /^not sent: B5 to B7/);
		assert.deepEqual(
			plan(HOST).filter((each) => each.whole === undefined),
			plan({ inside: { address: "192.0.2.9", port: 443 } }),
		);
		for (const address of ["127.0.0.1", "127.9.9.9", "::1", "localhost"])
			assert.equal(wholeBodies(plan({ inside: { address, port: 443 } })).length, 3, address);
	});

	it("sends large uploads with no token, up to just under the limit, and a small one after a large one", () => {
		assert.deepEqual(
			wholeBodies(plan(HOST)).map(({ id, from, method, path, whole, expect }) => {
				return { id, from, method, path, whole, expect };
			}),
			[
				{ id: "B5", whole: { tries: 20, bodies: [5 * 1024 * 1024] } },
				{ id: "B6", whole: { tries: 20, bodies: [51 * 1024 * 1024 - 1024] } },
				{ id: "B7", whole: { tries: 5, bodies: [1024 * 1024, 1024] } },
			].map((each) => ({
				...each,
				from: "inside",
				method: "POST",
				path: "/_emdash/api/media",
				expect: { kind: "status", status: 403, mark: '"success":false,"error":{"code":"' },
			})),
		);
	});

	it("names the cases a run from anywhere else left out, and where to run them", () => {
		assert.equal(notSent(HOST), undefined);
		assert.equal(notSent({ ...OPTIONS, stopped: true }), undefined);
		for (const options of [OPTIONS, { inside: { address: "203.0.113.7", port: 443 } }])
			assert.equal(
				notSent(options),
				"not sent: B5 to B7, the bodies sent whole, which show #609's faults reliably only on the host itself: run it there with --public 127.0.0.1 (production-foundation.md §10)",
			);
	});

	describe("their verdict, over all the tries", () => {
		const refused: Answer = {
			status: 403,
			body: '{"success":false,"error":{"code":"CSRF_REJECTED","message":"x"}}',
			secured: true,
		};
		const notice: Answer = { status: 503, body: `<html>${NOTICE_MARK}</html>`, secured: true };
		const cut: Answer = { error: "ECONNRESET", secured: true };
		const verdict = (id: string, tries: Answer[][]) => judgeTries(byId(plan(HOST), id), tries);

		it("passes when the application refuses every one", () => {
			assert.deepEqual(verdict("B5", [[refused], [refused], [refused]]), {
				pass: true,
				evidence: "0 of 3 tries answered the notice; HTTP 403 CSRF_REJECTED: 3",
			});
		});

		it("fails on one notice, and counts the tries that answered it, not their answers", () => {
			assert.deepEqual(verdict("B5", [[refused], [notice], [refused]]), {
				pass: false,
				evidence:
					"1 of 3 tries answered the notice; HTTP 403 CSRF_REJECTED: 2, HTTP 503 (the notice): 1",
			});
			assert.deepEqual(
				verdict("B7", [
					[refused, notice],
					[notice, notice],
					[refused, refused],
				]),
				{
					pass: false,
					evidence:
						"2 of 3 tries answered the notice; HTTP 403 CSRF_REJECTED: 3, HTTP 503 (the notice): 3",
				},
			);
		});

		it("fails on any other answer that is not the application's own 403", () => {
			for (const answer of [
				{ status: 200, body: refused.body, secured: true },
				{ status: 503, body: "Service Unavailable", secured: true },
				{ status: 403, body: IMAGE_REFUSAL_MARK, secured: true },
				{ ...refused, secured: false },
			])
				assert.equal(
					verdict("B5", [[refused], [refused], [answer]]).pass,
					false,
					`${answer.status} ${answer.body}`,
				);
		});

		it("counts a try with no answer, and fails only when fewer than half the tries were answered", () => {
			assert.deepEqual(verdict("B6", [[refused], [cut]]), {
				pass: true,
				evidence:
					"0 of 2 tries answered the notice; HTTP 403 CSRF_REJECTED: 1, no answer (ECONNRESET, after the TLS handshake): 1",
			});
			assert.equal(verdict("B6", [[refused], [cut], [cut]]).pass, false);
			// A try of two requests is answered when both are.
			assert.equal(
				verdict("B7", [
					[cut, refused],
					[refused, cut],
				]).pass,
				false,
			);
			assert.equal(verdict("B6", [[notice], [cut], [refused]]).pass, false);
			const broken: Answer = { error: "EPIPE", secured: true };
			assert.equal(verdict("B6", [[refused], [broken]]).pass, true);
		});

		it("reads what came of an answer cut short: a notice, or another status, still fails", () => {
			const status403: Answer = { status: 403, body: "", error: "ECONNRESET", secured: true };
			assert.deepEqual(verdict("B6", [[refused], [status403]]), {
				pass: true,
				evidence:
					"0 of 2 tries answered the notice; HTTP 403 CSRF_REJECTED: 1, HTTP 403 cut short (ECONNRESET): 1",
			});
			const status503: Answer = { status: 503, body: "", error: "ECONNRESET", secured: true };
			assert.equal(verdict("B6", [[refused], [refused], [status503]]).pass, false);
			assert.deepEqual(verdict("B6", [[refused], [{ ...notice, error: "ECONNRESET" }]]), {
				pass: false,
				evidence:
					"1 of 2 tries answered the notice; HTTP 403 CSRF_REJECTED: 1, HTTP 503 (the notice): 1",
			});
		});

		it("forgives nothing but a cut connection, and no other refusal cut short", () => {
			for (const answer of [
				{ error: "TIMEOUT", secured: true },
				{ error: "ECONNREFUSED", secured: false },
				{ error: "ECONNRESET", secured: false },
				{ error: "CERT_HAS_EXPIRED", secured: false },
				{ status: 403, body: "", error: "TIMEOUT", secured: true },
				{ status: 403, body: "Songhealth: /_im", error: "ECONNRESET", secured: true },
			])
				assert.equal(verdict("B5", [[refused], [refused], [answer]]).pass, false, answer.error);
		});
	});
});

describe("the site file the check reads", () => {
	const site = readFileSync(
		new URL("../../deploy/caddy/songhealth.caddy", import.meta.url),
		"utf8",
	);

	it("refuses /_image with the words the check looks for, and the body with its code at the planned limit", () => {
		assert.match(site, new RegExp(`respond @image "${IMAGE_REFUSAL_MARK}[^"]*" 403`));
		assert.match(site, /max_size 51MiB\n/);
		assert.equal(BODY_LIMIT_BYTES, 51 * 1024 * 1024);
		assert.match(site, /handle_errors 413 \{[^}]*"code":"REQUEST_BODY_TOO_LARGE"/);
	});

	it("refuses an address Caddy and Astro read differently, and no other (#607)", () => {
		const misread = { kind: "status", status: 400, mark: MISREAD_REFUSAL_MARK };
		assert.deepEqual(
			["E1", "E2", "E3"].map((id) => [
				byId(plan(OPTIONS), id).path,
				byId(plan(OPTIONS), id).expect,
			]),
			[
				["/_%2569mage", misread],
				["/_emdash/api/%2561uth/invite/complete", misread],
				["/_emdash/api/comments/news/..%2F..%2Fstack-check", misread],
			],
		);
		assert.match(site, new RegExp(`respond @misread "${MISREAD_REFUSAL_MARK}[^"]*" 400`));
		const source = /@misread expression `\{path\}\.matches\("\(\?i\)(.+)"\)`\n/.exec(site)?.[1];
		assert.ok(source, "no @misread rule");
		// Caddy's {path} is the path decoded once, its dot segments kept.
		const refused = (path: string) => new RegExp(source, "i").test(decodeURIComponent(path));
		for (let code = 0x21; code < 0x7f; code++) {
			const hex = code.toString(16).padStart(2, "0");
			// decodeURI, which Astro repeats, leaves the encoded reserved characters as they are.
			const decoded = decodeURI(`%${hex}`) !== `%${hex}`;
			const plain = /[A-Za-z0-9._~%-]/.test(String.fromCharCode(code));
			if (plain) assert.equal(decoded, true, hex);
			for (const each of [hex, hex.toUpperCase()])
				assert.equal(refused(`/a%25${each}b`), plain, `%25${each}`);
		}
		for (const path of [
			"/_%252569mage",
			"/a/../b",
			"/a/%2e%2E/b",
			"/a/..%2Fb",
			"/a/.",
			"/./a",
			"/..",
		])
			assert.equal(refused(path), true, path);
		for (const path of [
			"/",
			"/_%69mage",
			"/news/ข่าว",
			encodeURI("/news/ข่าว"),
			encodeURI(encodeURI("/ข่าว")),
			"/.well-known/oauth-protected-resource",
			"/_astro/a..b.js",
			"/_emdash/api/media/file/01J.webp",
		])
			assert.equal(refused(path), false, path);
		assert.ok(site.indexOf("respond @image ") < site.indexOf("respond @misread"));
		assert.ok(site.indexOf("respond @misread") < site.indexOf("reverse_proxy 127"));
	});

	it("holds every open EmDash address that takes a body to the smaller limit, the sign-in's and the upload's apart (#607)", () => {
		const paths = /@open path (.+)\n/.exec(site)?.[1].split(" ") ?? [];
		const open = (path: string) =>
			paths.some((each) =>
				each.endsWith("*") ? path.startsWith(each.slice(0, -1)) : path === each,
			);
		for (const path of [
			"/_emdash/api/auth/invite/complete",
			"/_emdash/api/auth/signup/complete",
			"/_emdash/api/auth/passkey/verify",
			"/_emdash/api/setup",
			"/_emdash/api/setup/admin/verify",
			"/_emdash/api/oauth/register",
			"/_emdash/api/oauth/token",
			"/_emdash/oauth/authorize",
			"/_emdash/api/comments/news/01J",
		])
			assert.equal(open(path), true, path);
		for (const path of ["/_emdash/api/media", "/_emdash/api/content/news", "/contact/feedback"])
			assert.equal(open(path), false, path);
		assert.match(site, /request_body @open \{\n\t+max_size 64KiB\n/);
		assert.equal(OPEN_BODY_LIMIT_BYTES, 64 * 1024);
		assert.ok(site.indexOf("import songhealth_private") < site.indexOf("request_body @open"));
	});

	it("redirects only a site media file's href, the way the plan's R and I cases expect", () => {
		const pattern = /\.matches\("(.+)"\)`/.exec(site)?.[1];
		assert.ok(pattern, "no href pattern in the site file");
		const href = new RegExp(pattern);
		for (const check of plan(OPTIONS).filter(
			(each) => each.from === "inside" && each.path.includes("?href="),
		)) {
			const asked = new URLSearchParams(check.path.split("?")[1]).get("href")!;
			assert.equal(href.test(asked), check.expect.kind === "redirect", `${check.id} ${asked}`);
		}
	});

	it("sends each request to the application once, on a connection of its own (#609)", () => {
		// The options that turn on or shape Caddy's further attempts at a request (Caddy 2.11.9
		// modules/caddyhttp/reverseproxy/reverseproxy.go `tryAgain`).
		for (const retry of ["lb_retries", "lb_try_duration", "lb_try_interval", "lb_retry_match"])
			assert.doesNotMatch(site, new RegExp(`^\\s*${retry}\\b`, "m"), retry);
		const proxies = site.match(/^\s*reverse_proxy\b.*$/gm) ?? [];
		assert.deepEqual(proxies, ["\t\treverse_proxy 127.0.0.1:4321 {"]);
		// Not `keepalive off`, which ends the reuse too, but under which a large upload the
		// application refuses could answer the notice (#609 comment 7904285566).
		assert.match(
			site,
			/reverse_proxy 127\.0\.0\.1:4321 \{\n[^{}]*transport http \{\n\s*keepalive_idle_conns_per_host -1\n\s*\}\n\s*\}/,
		);
	});
});

describe("each answer's verdict", () => {
	const at = (expect: Check["expect"]): Check => ({ ...plan(OPTIONS)[0], expect });
	const pass = (expect: Check["expect"], answer: Answer) => judge(at(expect), answer).pass;

	it("a status: the status, its mark, and the site's certificate", () => {
		const expect = { kind: "status", status: 200, mark: "<meta x" } as const;
		assert.equal(pass(expect, { status: 200, body: "a <meta x b", secured: true }), true);
		assert.equal(pass(expect, { status: 500, body: "a <meta x b", secured: true }), false);
		assert.equal(pass(expect, { status: 200, body: "no mark", secured: true }), false);
		assert.equal(pass(expect, { status: 200, body: "a <meta x b", secured: false }), false);
		assert.equal(
			pass({ kind: "status", status: 403 }, { status: 403, body: "", secured: true }),
			true,
		);
	});

	it("closed: the proxy's own abort, before or after a handshake, never a probe that did not get there", () => {
		assert.equal(pass({ kind: "closed" }, { error: "ECONNRESET", secured: true }), true);
		assert.equal(pass({ kind: "closed" }, { error: "EPROTO", secured: false }), true);
		assert.equal(pass({ kind: "closed" }, { status: 200, body: "", secured: true }), false);
		// A reset with no handshake is what a forward that is down gives.
		assert.equal(pass({ kind: "closed" }, { error: "ECONNRESET", secured: false }), false);
		for (const error of ["ECONNREFUSED", "TIMEOUT", "EHOSTUNREACH"]) {
			assert.equal(pass({ kind: "closed" }, { error, secured: false }), false, error);
		}
	});

	it("closed after the TLS handshake: the site's own refusal, never a forward that is down or a TLS failure", () => {
		assert.equal(pass({ kind: "closedAfterTls" }, { error: "ECONNRESET", secured: true }), true);
		assert.equal(pass({ kind: "closedAfterTls" }, { error: "ECONNRESET", secured: false }), false);
		assert.equal(
			pass({ kind: "closedAfterTls" }, { error: "ECONNREFUSED", secured: false }),
			false,
		);
		assert.equal(pass({ kind: "closedAfterTls" }, { error: "TIMEOUT", secured: true }), false);
		assert.equal(pass({ kind: "closedAfterTls" }, { status: 403, body: "", secured: true }), false);
	});

	// The Product Owner's option A, amended (#466 comment 7382609343): on the Production host a
	// source outside the private network never reaches the proxy, so the outside checks also pass on
	// no answer before any handshake; that verdict names the host's listener read, which is the
	// refusal's own sign there.
	it("closed from outside: the site's refusal after the handshake, or no answer before any handshake with the host's listener read named", () => {
		const verdict = (answer: Answer) => judge(at({ kind: "outsideClosed" }), answer);
		assert.deepEqual(verdict({ error: "ECONNRESET", secured: true }), {
			pass: true,
			evidence: "no answer (ECONNRESET, after the TLS handshake)",
		});
		for (const error of [
			"TIMEOUT",
			"ECONNREFUSED",
			"ECONNRESET",
			"EHOSTUNREACH",
			"ENETUNREACH",
			"ETIMEDOUT",
		]) {
			assert.deepEqual(
				verdict({ error, secured: false }),
				{
					pass: true,
					evidence: `no answer (${error}, no TLS handshake); the host's listener read must show none on its public address (production-foundation.md §10)`,
				},
				error,
			);
		}
		// Something answered at the outside address: an HTTP answer, a TLS alert, a certificate.
		assert.equal(verdict({ status: 200, body: "", secured: true }).pass, false);
		assert.equal(verdict({ status: 403, body: "", secured: true }).pass, false);
		assert.equal(verdict({ error: "EPROTO", secured: false }).pass, false);
		assert.equal(verdict({ error: "DEPTH_ZERO_SELF_SIGNED_CERT", secured: false }).pass, false);
		assert.equal(verdict({ error: "CERT_HAS_EXPIRED", secured: false }).pass, false);
		assert.equal(verdict({ error: "TIMEOUT", secured: true }).pass, false);
	});

	it("the picture refusal: 403 with the proxy's own words, never the application's 403", () => {
		assert.equal(
			pass({ kind: "imageRefused" }, { status: 403, body: IMAGE_REFUSAL_MARK, secured: true }),
			true,
		);
		assert.equal(
			pass(
				{ kind: "imageRefused" },
				{ status: 403, body: '{"error":{"code":"FORBIDDEN"}}', secured: true },
			),
			false,
		);
		assert.equal(
			pass({ kind: "imageRefused" }, { status: 404, body: IMAGE_REFUSAL_MARK, secured: true }),
			false,
		);
	});

	it("the redirect: 302 to exactly the file asked for", () => {
		const expect = { kind: "redirect", location: `${MEDIA}a.png` } as const;
		assert.equal(pass(expect, { status: 302, location: `${MEDIA}a.png`, secured: true }), true);
		assert.equal(pass(expect, { status: 301, location: `${MEDIA}a.png`, secured: true }), false);
		assert.equal(pass(expect, { status: 302, location: `${MEDIA}b.png`, secured: true }), false);
		assert.equal(pass(expect, { status: 302, secured: true }), false);
	});

	it("the body refusal: 413 with EmDash's error shape and the limit's code", () => {
		const body = '{"success":false,"error":{"code":"REQUEST_BODY_TOO_LARGE","message":"x"}}';
		assert.equal(pass({ kind: "bodyRefused" }, { status: 413, body, secured: true }), true);
		const application = '{"success":false,"error":{"code":"PAYLOAD_TOO_LARGE","message":"x"}}';
		assert.equal(
			pass({ kind: "bodyRefused" }, { status: 413, body: application, secured: true }),
			false,
		);
		assert.equal(pass({ kind: "bodyRefused" }, { status: 413, body: "", secured: true }), false);
		assert.equal(pass({ kind: "bodyRefused" }, { status: 400, body, secured: true }), false);
	});

	it("passed to the application: EmDash's own JSON answer, never the proxy's refusal", () => {
		const app = '{"success":false,"error":{"code":"NOT_AUTHENTICATED","message":"x"}}';
		assert.equal(pass({ kind: "passedToApp" }, { status: 401, body: app, secured: true }), true);
		assert.equal(
			pass(
				{ kind: "passedToApp" },
				{
					status: 413,
					body: '{"success":false,"error":{"code":"REQUEST_BODY_TOO_LARGE"}}',
					secured: true,
				},
			),
			false,
		);
		assert.equal(pass({ kind: "passedToApp" }, { status: 502, body: "", secured: true }), false);
		assert.equal(pass({ kind: "passedToApp" }, { error: "ECONNRESET", secured: true }), false);
	});

	it("answered: any HTTP answer", () => {
		assert.equal(pass({ kind: "answered" }, { status: 404, body: "", secured: true }), true);
		assert.equal(pass({ kind: "answered" }, { error: "ECONNRESET", secured: true }), false);
	});

	it("gives its evidence without an address", () => {
		const verdict = judge(at({ kind: "closedAfterTls" }), { error: "ECONNRESET", secured: true });
		assert.equal(verdict.evidence, "no answer (ECONNRESET, after the TLS handshake)");
		assert.doesNotMatch(
			judge(at({ kind: "answered" }), { status: 200, body: "", secured: true }).evidence,
			/100\.64|127\.0/,
		);
	});
});

describe("while the application is stopped for the night's Recovery Set (#460)", () => {
	const stopped = plan({ ...OPTIONS, stopped: true });
	const site = readFileSync(
		new URL("../../deploy/caddy/songhealth.caddy", import.meta.url),
		"utf8",
	);

	it("takes --stopped, a flag with no value, beside the addresses", () => {
		const options = parseOptions([
			"--inside",
			"192.0.2.9",
			"--stopped",
			"--outside",
			"127.0.0.1:8443",
		]);
		assert.deepEqual(options, { ...OPTIONS, stopped: true });
		assert.equal("error" in parseOptions(["--inside", "a", "--outside", "b"]) ? 1 : 0, 0);
		assert.equal(
			(parseOptions(["--inside", "a", "--outside", "b"]) as { stopped?: boolean }).stopped,
			undefined,
		);
	});

	it("asks each kind of address that reaches the application, and expects the notice from each", () => {
		const notice = stopped.filter((each) => each.expect.kind === "notice");
		assert.deepEqual(
			notice.map(({ method, path }) => `${method} ${path}`),
			[
				"GET /",
				"GET /news",
				"GET /_emdash/admin/login",
				"GET /_emdash/api/settings",
				`GET /_emdash/api/media/file/stack-check.png`,
				"POST /_emdash/api/media",
			],
		);
		for (const check of notice) {
			assert.equal(check.from, "inside", check.id);
			assert.equal(check.host, SITE_NAME, check.id);
			assert.equal(check.verifyCertificate, true, check.id);
		}
		assert.equal(byId(stopped, "N6").contentLength, 1024);
	});

	it("keeps the proxy's own answers to /_image and the outside's refusal (PO, #460 answer 4)", () => {
		assert.deepEqual(byId(stopped, "I1").expect, { kind: "imageRefused" });
		assert.equal(byId(stopped, "I1").path, "/_image");
		assert.deepEqual(byId(stopped, "R1").expect, {
			kind: "redirect",
			location: `${MEDIA}stack-check.png`,
		});
		assert.deepEqual(byId(stopped, "P1").expect, { kind: "outsideClosed" });
		assert.equal(byId(stopped, "P1").from, "outside");
	});

	it("sends none of the running site's checks, and its ids are its own", () => {
		assert.deepEqual(
			stopped.map(({ id }) => id),
			["N1", "N2", "N3", "N4", "N5", "N6", "I1", "R1", "P1"],
		);
		assert.ok(plan(OPTIONS).every((each) => each.expect.kind !== "notice"));
	});

	it("the notice's verdict: 503, the notice's mark, and the site's certificate", () => {
		const check = byId(stopped, "N1");
		const verdict = (answer: Answer) => judge(check, answer).pass;
		const body = `<html>${NOTICE_MARK}</html>`;
		assert.equal(verdict({ status: 503, body, secured: true }), true);
		assert.equal(verdict({ status: 502, body, secured: true }), false);
		assert.equal(verdict({ status: 200, body, secured: true }), false);
		assert.equal(
			verdict({ status: 503, body: "<html>Service Unavailable</html>", secured: true }),
			false,
		);
		assert.equal(verdict({ status: 503, body, secured: false }), false);
		assert.equal(verdict({ error: "ECONNRESET", secured: true }), false);
	});

	it("the site file answers Caddy's 502, when it cannot reach the application, with the Thai notice and 503", () => {
		const block = /handle_errors 502 \{([\s\S]*?)\n\t\}/.exec(site)?.[1];
		assert.ok(block, "no handle_errors 502 block");
		assert.ok(block.includes(NOTICE_MARK), "the notice lacks its mark");
		assert.match(block, /<html lang="th">/);
		assert.match(block, /ขณะนี้เว็บไซต์กำลังสำรองข้อมูลประจำวัน/);
		assert.match(block, /\n\t\tHTML 503$/);
		assert.match(block, /header Content-Type "text\/html; charset=utf-8"/);
		assert.match(block, /header Retry-After 300/);
		assert.match(block, /header Cache-Control no-store/);
		assert.doesNotMatch(block, /<(script|link|img)\b|https?:\/\//, "the notice needs nothing else");
	});

	it("keeps the private-network rule first, and the 413 block as #458 left it", () => {
		const route = /route \{([\s\S]*?)\n\t\}/.exec(site)?.[1] ?? "";
		assert.match(route, /^\s*(#[^\n]*\n\s*)*import songhealth_private\n/);
		assert.match(
			site,
			/handle_errors 413 \{\n\t\theader Content-Type "application\/json; charset=utf-8"\n\t\trespond `\{"success":false,"error":\{"code":"REQUEST_BODY_TOO_LARGE"/,
		);
	});
});

describe("on a public site, after the go-live (#470; #450 comment 7430064962)", () => {
	const PUBLIC = { inside: { address: "203.0.113.7", port: 443 } };
	const publicChecks = plan(PUBLIC);
	const privateChecks = plan(OPTIONS);

	it("takes --public in place of --inside and --outside, beside the other options", () => {
		assert.deepEqual(parseOptions(["--public", "203.0.113.7"]), PUBLIC);
		assert.deepEqual(
			parseOptions(["--public", "203.0.113.7:8443", "--stopped", "--other-site", "other.example"]),
			{ inside: { address: "203.0.113.7", port: 8443 }, otherSite: "other.example", stopped: true },
		);
	});

	it("refuses --public beside an inside or outside address, or with no address", () => {
		for (const argv of [
			["--public", "a", "--inside", "b"],
			["--public", "a", "--outside", "b"],
			["--public", "a", "--inside", "b", "--outside", "c"],
			["--public"],
			["--public", "a:0"],
		]) {
			const options = parseOptions(argv);
			assert.ok("error" in options, `accepted ${argv.join(" ")}`);
			assert.match(options.error, /--public/);
		}
	});

	it("sends no check from outside: none of P1 to P6, and every other check as before", () => {
		assert.ok(publicChecks.every((each) => each.from === "inside"));
		assert.deepEqual(
			publicChecks,
			privateChecks.filter((each) => !/^P[1-6]$/.test(each.id)),
		);
		assert.deepEqual(
			privateChecks.filter((each) => each.from === "outside").map(({ id }) => id),
			["P1", "P2", "P3", "P4", "P5", "P6"],
		);
	});

	it("while the application is stopped, reads the notice without the outside's P1", () => {
		const stopped = plan({ ...PUBLIC, stopped: true });
		assert.deepEqual(
			stopped.map(({ id }) => id),
			["N1", "N2", "N3", "N4", "N5", "N6", "I1", "R1"],
		);
	});
});
