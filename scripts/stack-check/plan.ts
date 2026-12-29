// The deployed-stack check's requests and verdicts (#458; spec #450 "Testing Decisions"), which
// scripts/stack-check.ts sends through the proxy at the site's real name. Nothing here opens a
// connection, so node:test covers it (tests/node/stack-check.test.ts).
//
// What it reads, each against deploy/caddy/songhealth.caddy and the host's side
// (docs/operations/production-host-contract.md §1):
// - #218's first finding: another host name never reaches the application (H1, H2), the site's
//   name in another case still does (H3), and another system's site keeps answering (O1);
// - #218's second finding: `/_image` is refused in every spelling Astro routes to its endpoint
//   (I*), except a request for one of the site's own media files, which is redirected to that
//   file so no rendition is made (R*; Product Owner, #458 comment 7209607314);
// - the request body's limit (B1, B2), and the smaller one at an address open without sign-in
//   (B3, B4; #607);
// - on the host itself, that a large upload the application refuses, sent whole, answers the
//   application's own refusal and never the proxy's notice, and so does the request right after one
//   (B5 to B7; #630);
// - that an address the proxy and Astro read differently is refused, which would pass both rules
//   (E1 to E3; #607);
// - that the homepage and the Admin's sign-in page answer (S1, S2), and the private-network
//   restriction from both sides (S1 from inside, P1 the same request from outside), with the
//   redirect and the body limit closed from outside too (P2, P3), and the first Administrator's
//   setup routes (P4–P6; docs/operations/windows-client-runbook.md §6 step 4a, #466);
// - that both development bypasses still answer 403 (D1, D2; #456);
// - with --stopped, while the application is stopped for the night's Recovery Set (#460): that
//   each kind of address that reaches the application answers the proxy's Thai notice with 503
//   (N*), while /_image keeps the proxy's own answers and a source outside still gets none (I1,
//   R1, P1; Product Owner, #460 comment 7214747287);
// - with --public, once the site answers every source (the go-live, #450 comment 7430064962): the
//   same checks at its public address, without the outside's P* (Product Owner, #470 comment
//   7671351632).

/**
 * The name the site answers, and the only one the proxy passes to the application. Every passkey is
 * bound to it.
 */
export const SITE_NAME = "songhealth.moph.go.th";

/** The largest upload EmDash takes with no `maxUploadSize` set, which `astro.config.mjs` does not
 * set (emdash 1.1.0 src/api/schemas/media.ts `DEFAULT_MAX_UPLOAD_SIZE`). */
export const ADMIN_UPLOAD_BYTES = 50 * 1024 * 1024;

/** The proxy's request-body limit (`request_body` in deploy/caddy/songhealth.caddy): the Admin's
 * own upload with 1 MiB to spare for a multipart form's framing, so the application's own refusal
 * stays the answer staff see for any file it will not take. */
export const BODY_LIMIT_BYTES = 51 * 1024 * 1024;

/** The smaller limit for EmDash's API addresses that answer without sign-in (the `@open` matcher
 * in deploy/caddy/songhealth.caddy): they parse a body before they check who sent it (#607). */
export const OPEN_BODY_LIMIT_BYTES = 64 * 1024;

/** The words of the proxy's `/_image` refusal (deploy/caddy/songhealth.caddy). */
export const IMAGE_REFUSAL_MARK = "Songhealth: /_image is refused at the proxy";

/** The words of the proxy's refusal of an address that it and the application would read
 * differently (deploy/caddy/songhealth.caddy, #607). */
export const MISREAD_REFUSAL_MARK = "Songhealth: the proxy and the site would read this address";

/** The code of the proxy's body-limit refusal, in EmDash's own error shape so that the Admin shows
 * its message. EmDash's own body limits answer `PAYLOAD_TOO_LARGE`
 * (emdash 1.1.0 src/api/parse.ts). */
const BODY_REFUSAL_CODE = "REQUEST_BODY_TOO_LARGE";

/** The mark the proxy's notice carries while the application is stopped (the `handle_errors 502`
 * block of deploy/caddy/songhealth.caddy). */
export const NOTICE_MARK = '<meta name="songhealth-notice" content="nightly-recovery-set">';

/** How each of the application's own refusals begins: EmDash's error shape
 * (emdash 1.1.0 src/api/error.ts `apiError`). */
const APP_ERROR_MARK = '"success":false,"error":{"code":"';

const HOME_MARK = '<meta name="songhealth-foundation" content="public-runtime"';
const OTHER_NAME = "stack-check.invalid";
const MEDIA = `https://${SITE_NAME}/_emdash/api/media/file/`;
/** A media file the checks name; no such file need exist, since every answer they read is the
 * proxy's. */
const STACK_CHECK_FILE = `${MEDIA}stack-check.png`;

export interface Target {
	address: string;
	port: number;
}

export interface Options {
	inside: Target;
	/** Absent on a public site (--public), where no check is sent from outside. */
	outside?: Target;
	/** The certificate of the authority that issued the site's, when it is not publicly trusted
	 * (the rehearsal's Internal Test CA). */
	ca?: string;
	/** Another system's site on the same proxy, which must keep answering. */
	otherSite?: string;
	/** The application is stopped: ask for the notice instead of the running site's checks. */
	stopped?: true;
}

type Expect =
	| { kind: "status"; status: number; mark?: string }
	/** The proxy's abort, with no HTTP answer: the TLS handshake refused with an alert (EPROTO), or
	 * the connection reset after a handshake. A reset with no handshake (a forward that is down), a
	 * refused or timed-out connection never got there, and proves nothing. */
	| { kind: "closed" }
	/** The site's own refusal of a source: the connection closed after a handshake with the site's
	 * certificate. A forward that is down or a TLS failure is no such proof. */
	| { kind: "closedAfterTls" }
	/** Closed to a source outside the private network: the site's own refusal after a handshake, as
	 * where the outside source reaches the proxy (the rehearsal machine), or no answer before any
	 * handshake, as on a host whose proxy listens on no public address and whose firewall drops the
	 * port. No answer proves nothing alone, so that verdict names the host's listener read
	 * (production-foundation.md §10), the refusal's own sign there (CODING_STANDARDS "Tests"; the
	 * Product Owner's option A, amended, #466 comment 7382609343). */
	| { kind: "outsideClosed" }
	| { kind: "imageRefused" }
	| { kind: "redirect"; location: string }
	| { kind: "bodyRefused" }
	/** Answered by the application, in EmDash's error shape, not refused by the proxy. */
	| { kind: "passedToApp" }
	/** The proxy's notice while the application is stopped: 503 with its mark. */
	| { kind: "notice" }
	| { kind: "answered" };

export interface Check {
	id: string;
	what: string;
	from: "inside" | "outside";
	method: "GET" | "POST";
	path: string;
	/** The TLS server name, and the `Host` header. */
	sni: string;
	host: string;
	/** Whether the certificate must chain to a trusted authority (the site's checks); another
	 * system's site and an unknown name are asked whatever certificate they show. */
	verifyCertificate: boolean;
	/** A POST's declared length. Its bytes are never sent: the proxy refuses a length over its limit
	 * at once, and the application refuses an anonymous upload before it reads the body. */
	contentLength?: number;
	/** Bodies sent whole, as zeros, or until the proxy closes the connection: on each try one request
	 * of each length, in this order, each on a connection of its own. They are tried over and over,
	 * since a site file with a fault of #609's shows it in only part of the tries; `judgeTries` reads
	 * the answers. */
	whole?: { tries: number; bodies: readonly number[] };
	expect: Expect;
}

/** What came back: an HTTP answer, or the error that ended the request, or both when the error cut
 * the answer short. */
export interface Answer {
	status?: number;
	location?: string;
	body?: string;
	error?: string;
	/** Whether a TLS handshake completed before the answer or the error. */
	secured?: boolean;
}

/** What a refusal verdict reads of an answer, so another script's answer serves too. */
type Ending = Pick<Answer, "status" | "error" | "secured">;

/**
 * The site's own refusal of a source: no HTTP answer, and the connection reset after a handshake
 * with the site's certificate. A forward that is down, a refused or timed-out connection, or a TLS
 * failure never got there, and proves nothing (CODING_STANDARDS "Tests", #457 retro).
 * scripts/rehearsal-admins.ts reads its P3 with it too.
 */
export function closedAfterHandshake(answer: Ending): boolean {
	return answer.status === undefined && answer.secured === true && answer.error === "ECONNRESET";
}

/** The endings before any TLS handshake that the Product Owner's option A, amended, counts as no
 * answer (#466 comment 7382609343): timed out (this script's own timeout, or the system's),
 * refused, reset, or unreachable. A peer that accepts the connection and then stays silent or
 * resets it ends the same way, so only the host's listener read tells it apart. A TLS alert
 * (EPROTO) or a certificate error means something answered, and is not among them. */
const NO_ANSWER_BEFORE_TLS = new Set([
	"TIMEOUT",
	"ETIMEDOUT",
	"ECONNREFUSED",
	"ECONNRESET",
	"EHOSTUNREACH",
	"ENETUNREACH",
]);

function noAnswerBeforeTls(answer: Ending): boolean {
	return (
		answer.status === undefined &&
		answer.secured !== true &&
		NO_ANSWER_BEFORE_TLS.has(answer.error ?? "")
	);
}

/** What an outside check that passed on no answer still needs: the host's own sign. */
const LISTENER_READ =
	"the host's listener read must show none on its public address (production-foundation.md §10)";

/**
 * The proxy's abort of a name it does not serve: no HTTP answer, and the handshake refused with an
 * alert (EPROTO) or the connection reset after one.
 */
function closedName(answer: Ending): boolean {
	return answer.status === undefined && (answer.error === "EPROTO" || closedAfterHandshake(answer));
}

const USAGE = `usage: node scripts/stack-check.ts (--inside <address[:port]> --outside <address[:port]> | --public <address[:port]>) [--ca <file>] [--other-site <name>] [--stopped]
  --inside      the host as a device on the private network reaches it
  --outside     the host as a source outside the private network reaches it
  --public      the host's public address, once the site answers every source
  --ca          the certificate of the authority that issued the site's, when not public
  --other-site  another system's site on the same proxy, which must keep answering
  --stopped     the application is stopped: read the proxy's notice instead
An IPv6 address with a port is written in brackets: [2001:db8::9]:443.`;

function parseTarget(text: string): Target | null {
	const bracketed = /^\[([^\]]+)\](?::(.*))?$/.exec(text);
	let address = text;
	let port: string | undefined;
	if (bracketed) {
		address = bracketed[1]!;
		port = bracketed[2];
	} else if (text.split(":").length === 2) {
		[address, port] = text.split(":") as [string, string];
	}
	if (address === "") return null;
	if (port === undefined) return { address, port: 443 };
	const number = /^\d+$/.test(port) ? Number(port) : NaN;
	return number >= 1 && number <= 65535 ? { address, port: number } : null;
}

export function parseOptions(argv: readonly string[]): Options | { error: string } {
	const values = new Map<string, string>();
	const stopped = argv.includes("--stopped");
	const pairs = argv.filter((word) => word !== "--stopped");
	for (let i = 0; i < pairs.length; i += 2) {
		const [name, value] = [pairs[i], pairs[i + 1]];
		if (
			!["--inside", "--outside", "--public", "--ca", "--other-site"].includes(name) ||
			value === undefined
		) {
			return { error: USAGE };
		}
		values.set(name, value);
	}
	const publicAddress = values.get("--public");
	if (publicAddress !== undefined && (values.has("--inside") || values.has("--outside"))) {
		return { error: USAGE };
	}
	const inside = parseTarget(publicAddress ?? values.get("--inside") ?? "");
	const outside = publicAddress === undefined ? parseTarget(values.get("--outside") ?? "") : null;
	const otherSite = values.get("--other-site");
	if (
		!inside ||
		(publicAddress === undefined && !outside) ||
		otherSite?.toLowerCase() === SITE_NAME
	) {
		return { error: USAGE };
	}
	const ca = values.get("--ca");
	return {
		inside,
		...(outside ? { outside } : {}),
		...(ca === undefined ? {} : { ca }),
		...(otherSite === undefined ? {} : { otherSite }),
		...(stopped ? { stopped: true as const } : {}),
	};
}

/** The `/_image` query the Admin builds for a thumbnail of `href`: the list rows' and the tray's
 * 80 px (EmDash 1.1.0 `@emdash-cms/admin/dist/index.js` `getMediaThumbnailUrl`). */
function imageQuery(href: string): string {
	return `?${new URLSearchParams({ href, w: "80", f: "webp" }).toString()}`;
}

/** Whether the check runs on the host itself: its target is the machine's own loopback, at the port
 * the proxy listens on there. At another port it is a forward to some other machine. */
function onHost(options: Options): boolean {
	const { address, port } = options.inside;
	const loopback =
		address === "localhost" || address === "::1" || /^127(\.\d{1,3}){3}$/.test(address);
	return loopback && port === 443;
}

/**
 * The bodies sent whole (#630), which fail on the two faults #609 found in a site file. With
 * `keepalive off`, a large upload the application refuses before it has read it could answer the
 * notice; on a connection kept for reuse, so could the request after such an upload. Every request
 * here is an upload with no token, which the application refuses, so nothing is written.
 *
 * They are sent on the host alone (Product Owner, #630 comment 7905539232, with the counts): over a
 * network the faults show in fewer tries, or in none, and a pass there would show little.
 */
const WHOLE_BODIES: readonly Pick<Check, "id" | "what" | "whole">[] = [
	{
		id: "B5",
		what: "an upload of 5 MiB, refused",
		whole: { tries: 20, bodies: [5 * 1024 * 1024] },
	},
	{
		id: "B6",
		what: "an upload just under the limit, refused",
		whole: { tries: 20, bodies: [BODY_LIMIT_BYTES - 1024] },
	},
	{
		id: "B7",
		what: "a small upload right after one of 1 MiB, both refused",
		whole: { tries: 5, bodies: [1024 * 1024, 1024] },
	},
];

/** The line that says a run left `WHOLE_BODIES` out because it is not on the host. */
export function notSent(options: Options): string | undefined {
	if (options.stopped || onHost(options)) return undefined;
	return "not sent: B5 to B7, the bodies sent whole, which show #609's faults reliably only on the host itself: run it there with --public 127.0.0.1 (production-foundation.md §10)";
}

export function plan(options: Options): Check[] {
	const site = { sni: SITE_NAME, host: SITE_NAME, verifyCertificate: true } as const;
	const get = (
		id: string,
		what: string,
		path: string,
		expect: Expect,
		from: Check["from"] = "inside",
	): Check => ({ id, what, from, method: "GET", path, ...site, expect });
	const home: Expect = { kind: "status", status: 200, mark: HOME_MARK };
	const thumbnail = `/_image${imageQuery(STACK_CHECK_FILE)}`;
	const overLimit = {
		method: "POST",
		path: "/_emdash/api/media",
		contentLength: BODY_LIMIT_BYTES + 1,
	} as const;

	const openBodies: [string, string][] = [
		["/_emdash/api/auth/invite/complete", ""],
		["/_emdash/api/%61uth/invite/complete", ", at an encoded path"],
	];

	const misread: [string, string][] = [
		["/_%2569mage", "/_image encoded twice"],
		["/_emdash/api/%2561uth/invite/complete", "an open address encoded twice"],
		[
			"/_emdash/api/comments/news/..%2F..%2Fstack-check",
			"an open address with encoded dot segments",
		],
	];

	const refusedImages: [string, string][] = [
		["/_image", "with no query"],
		["/_image/", "with a trailing slash"],
		["/_%69mage", "with a letter percent-encoded"],
		["/%5Fimage", "with the underscore percent-encoded"],
		["/_IMAGE", "in capitals"],
		["//_image", "after a doubled slash"],
		["/x/../_image", "after a dot segment"],
		[`/_image${imageQuery("/_emdash/api/media/file/stack-check.png")}`, "for a relative href"],
		[
			`/_image${imageQuery(`http://${SITE_NAME}/_emdash/api/media/file/stack-check.png`)}`,
			"for the site's file over plain HTTP",
		],
		[
			`/_image${imageQuery(`https://${OTHER_NAME}/_emdash/api/media/file/stack-check.png`)}`,
			"for another host's media path",
		],
		[
			`/_image${imageQuery(`https://${SITE_NAME}.${OTHER_NAME}/_emdash/api/media/file/stack-check.png`)}`,
			"for a host that begins with the site's name",
		],
		[`/_image${imageQuery(`${MEDIA}a/b.png`)}`, "for a key with a slash"],
		[`/_image${imageQuery(`${MEDIA}..`)}`, "for a dot-segment key"],
		[`/_image${imageQuery(`${STACK_CHECK_FILE}#x`)}`, "for a file with a fragment"],
		[`/_image${imageQuery(`${STACK_CHECK_FILE}?other=1`)}`, "for a file with another query"],
		[
			`/_image${imageQuery(`https://${SITE_NAME}/_emdash/api/settings`)}`,
			"for another of the site's addresses",
		],
	];
	const hashed = `${STACK_CHECK_FILE}?_emdash_media=sha1%3A0123abcd`;
	const thumbnailRedirect = get("R1", "a thumbnail of a site media file", thumbnail, {
		kind: "redirect",
		location: STACK_CHECK_FILE,
	});
	const homeFromOutside = get(
		"P1",
		"the homepage from outside the private network",
		"/",
		{ kind: "outsideClosed" },
		"outside",
	);

	if (options.stopped) {
		const notice: Expect = { kind: "notice" };
		return withoutOutside(options, [
			get("N1", "the homepage while the application is stopped", "/", notice),
			get("N2", "a public list while it is stopped", "/news", notice),
			get("N3", "the Admin's sign-in page while it is stopped", "/_emdash/admin/login", notice),
			get("N4", "an API address while it is stopped", "/_emdash/api/settings", notice),
			get(
				"N5",
				"a media file while it is stopped",
				"/_emdash/api/media/file/stack-check.png",
				notice,
			),
			{
				id: "N6",
				what: "an upload while it is stopped",
				from: "inside",
				method: "POST",
				path: "/_emdash/api/media",
				contentLength: 1024,
				...site,
				expect: notice,
			},
			get("I1", "/_image with no query while it is stopped", "/_image", { kind: "imageRefused" }),
			thumbnailRedirect,
			homeFromOutside,
		]);
	}

	return withoutOutside(options, [
		get("S1", "the homepage from inside the private network", "/", home),
		get("S2", "the Admin's sign-in page", "/_emdash/admin/login", { kind: "status", status: 200 }),
		homeFromOutside,
		get("P2", "a picture's redirect from outside", thumbnail, { kind: "outsideClosed" }, "outside"),
		{
			id: "P3",
			what: "a body over the limit from outside",
			from: "outside",
			...overLimit,
			...site,
			expect: { kind: "outsideClosed" },
		},
		// The first Administrator's setup, before it exists (windows-client-runbook.md §6 step 4a).
		get(
			"P4",
			"the setup's status from outside",
			"/_emdash/api/setup/status",
			{ kind: "outsideClosed" },
			"outside",
		),
		get(
			"P5",
			"the setup's page from outside",
			"/_emdash/admin/setup",
			{ kind: "outsideClosed" },
			"outside",
		),
		{
			...get(
				"P6",
				"the setup's Administrator form from outside, with no body",
				"/_emdash/api/setup/admin",
				{ kind: "outsideClosed" },
				"outside",
			),
			method: "POST",
		},
		{
			...get("H1", "another host name under the site's certificate", "/", {
				kind: "closedAfterTls",
			}),
			host: OTHER_NAME,
		},
		{
			...get("H2", "another host name under its own name", "/", { kind: "closed" }),
			sni: OTHER_NAME,
			host: OTHER_NAME,
			verifyCertificate: false,
		},
		{
			...get("H3", "the site's name in capitals", "/", home),
			host: SITE_NAME.toUpperCase(),
		},
		...(options.otherSite === undefined
			? []
			: [
					{
						...get("O1", "another system's site under its own name", "/", { kind: "answered" }),
						sni: options.otherSite,
						host: options.otherSite,
						verifyCertificate: false,
					},
				]),
		...refusedImages.map(([path, what], index) =>
			get(`I${index + 1}`, `/_image ${what}`, path, { kind: "imageRefused" }),
		),
		thumbnailRedirect,
		get("R2", "a thumbnail with its content hash", `/_image${imageQuery(hashed)}`, {
			kind: "redirect",
			location: hashed,
		}),
		get("R3", "a thumbnail asked at an encoded path", `/_%69mage${imageQuery(STACK_CHECK_FILE)}`, {
			kind: "redirect",
			location: STACK_CHECK_FILE,
		}),
		{
			id: "B1",
			what: "a body over the limit",
			from: "inside",
			...overLimit,
			...site,
			expect: { kind: "bodyRefused" },
		},
		{
			id: "B2",
			what: "a body of the Admin's largest upload",
			from: "inside",
			...overLimit,
			contentLength: ADMIN_UPLOAD_BYTES + 1024,
			...site,
			expect: { kind: "passedToApp" },
		},
		...openBodies.map(([path, what], index): Check => ({
			id: `B${index + 3}`,
			what: `a body over the limit of an address open without sign-in${what}`,
			from: "inside",
			method: "POST",
			path,
			contentLength: OPEN_BODY_LIMIT_BYTES + 1,
			...site,
			expect: { kind: "bodyRefused" },
		})),
		...(onHost(options) ? WHOLE_BODIES : []).map((each): Check => ({
			from: "inside",
			method: "POST",
			path: overLimit.path,
			...site,
			...each,
			expect: { kind: "status", status: 403, mark: APP_ERROR_MARK },
		})),
		...misread.map(([path, what], index) =>
			get(`E${index + 1}`, what, path, {
				kind: "status",
				status: 400,
				mark: MISREAD_REFUSAL_MARK,
			}),
		),
		get("D1", "the development sign-in bypass", "/_emdash/api/auth/dev-bypass", {
			kind: "status",
			status: 403,
		}),
		get("D2", "the development setup bypass", "/_emdash/api/setup/dev-bypass", {
			kind: "status",
			status: 403,
		}),
	]);
}

/** On a public site (no outside address) the outside's checks have nothing left to close. */
function withoutOutside(options: Options, checks: Check[]): Check[] {
	return options.outside === undefined ? checks.filter((each) => each.from === "inside") : checks;
}

/** The proxy's notice while the application is stopped. */
function isNotice(answer: Answer): boolean {
	return answer.status === 503 && (answer.body ?? "").includes(NOTICE_MARK);
}

function errorCode(body: string | undefined): string | undefined {
	return /"success":false,"error":\{"code":"([A-Z_]+)"/.exec(body ?? "")?.[1];
}

function shown(answer: Answer): string {
	if (answer.status === undefined) {
		return `no answer (${answer.error ?? "unknown"}, ${answer.secured ? "after the TLS handshake" : "no TLS handshake"})`;
	}
	const code = errorCode(answer.body);
	const location = answer.location === undefined ? "" : ` to ${answer.location}`;
	const cut = answer.error === undefined ? "" : ` cut short (${answer.error})`;
	return `HTTP ${answer.status}${code ? ` ${code}` : ""}${location}${cut}`;
}

export function judge(check: Check, answer: Answer): { pass: boolean; evidence: string } {
	const expect = check.expect;
	const answered = answer.status !== undefined;
	let pass: boolean;
	switch (expect.kind) {
		case "status":
			pass =
				answer.status === expect.status &&
				answer.secured === true &&
				(expect.mark === undefined || (answer.body ?? "").includes(expect.mark));
			break;
		case "closed":
			pass = closedName(answer);
			break;
		case "closedAfterTls":
			pass = closedAfterHandshake(answer);
			break;
		case "outsideClosed":
			if (noAnswerBeforeTls(answer)) {
				return { pass: true, evidence: `${shown(answer)}; ${LISTENER_READ}` };
			}
			pass = closedAfterHandshake(answer);
			break;
		case "imageRefused":
			pass = answer.status === 403 && (answer.body ?? "").includes(IMAGE_REFUSAL_MARK);
			break;
		case "redirect":
			pass = answer.status === 302 && answer.location === expect.location;
			break;
		case "bodyRefused":
			pass = answer.status === 413 && errorCode(answer.body) === BODY_REFUSAL_CODE;
			break;
		case "passedToApp": {
			const code = errorCode(answer.body);
			pass = answered && code !== undefined && code !== BODY_REFUSAL_CODE;
			break;
		}
		case "answered":
			pass = answered;
			break;
		case "notice":
			pass = answer.secured === true && isNotice(answer);
			break;
	}
	return { pass, evidence: shown(answer) };
}

/** The errors of a connection the other side closed. */
const CUT = new Set(["ECONNRESET", "EPIPE"]);

/**
 * Whether the application's own answer may have been lost with its connection. Go 1.27.3, which
 * Caddy 2.11.9 is built with, closes a connection after an answer that leaves 256 KiB or more of
 * the body unread (net/http server.go `chunkWriter.writeHeader`), and waits first so that the
 * client is likelier to see the answer than the reset (`closeWriteAndWait`). An answer cut short
 * counts only with the expected status and nothing of its body: anything else has already failed.
 */
function lostToCut(check: Check, answer: Answer): boolean {
	const { expect } = check;
	return (
		answer.secured === true &&
		CUT.has(answer.error ?? "") &&
		(answer.status === undefined ||
			(expect.kind === "status" && answer.status === expect.status && !answer.body))
	);
}

/**
 * The verdict on a check whose bodies were sent `whole`, from each try's answers. It fails on one
 * notice, on any other answer the check does not expect, and when fewer than half the tries were
 * answered. An answer lost with its connection is counted and does not fail it alone, since that
 * happens under the site file as it should be too (Product Owner, #630 comment 7905539232).
 */
export function judgeTries(
	check: Check,
	tries: readonly (readonly Answer[])[],
): { pass: boolean; evidence: string } {
	const answers = tries.flat();
	const passes = (answer: Answer) => judge(check, answer).pass;
	const notices = tries.filter((each) => each.some(isNotice)).length;
	const answered = tries.filter((each) => each.every(passes)).length;
	const counts = new Map<string, number>();
	for (const answer of answers) {
		const text = isNotice(answer) ? "HTTP 503 (the notice)" : shown(answer);
		counts.set(text, (counts.get(text) ?? 0) + 1);
	}
	return {
		pass:
			answers.every((answer) => passes(answer) || lostToCut(check, answer)) &&
			answered * 2 >= tries.length,
		evidence: `${notices} of ${tries.length} tries answered the notice; ${[...counts].map(([text, count]) => `${text}: ${count}`).join(", ")}`,
	};
}
