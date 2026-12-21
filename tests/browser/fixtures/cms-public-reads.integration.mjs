// Development-only Astro integration that injects the Feature 002 public-read fixture route
// into the development runtime (specs/002-cms-content-model/tasks.md T021; contracts/public-read.md
// "Verification Boundary"). Test support only: it is never registered in the canonical
// astro.config.mjs.
//
// Platform behaviour this file relies on:
// - astro 7.4.14 dist/integrations/hooks.js runHookConfigSetup: the `astro:config:setup` hook
//   receives `command` and an `injectRoute({ pattern, entrypoint, prerender })` callback, which
//   records the route with origin "external".
// - emdash 1.1.0 src/astro/integration/index.ts buildMiddlewareEntries: EmDash adds its runtime,
//   auth and request-context middleware with order "pre", so the injected page's native query
//   calls run behind the same middleware as every other route.
//
// Registration: deploy/dev-quadlet/astro.dev.config.mjs appends `cmsPublicReadsIntegration()` to
// the canonical integrations, and the runtime starts `astro dev` with that configuration. A
// config-level integration is read at server start, and `astro dev` restarts only for a change to
// its `--config` file or a watched file (astro 7.4.14 dist/core/dev/restart.js
// shouldRestartContainer), so a change here reaches the runtime only by promoting a commit
// (scripts/dev-runtime-update.sh restarts the app). Without it the route is absent and the suite
// holds.
//
// Access boundary: SONGHEALTH_T021_ROUTE_TOKEN is a secret held only in the application server's
// environment (the podman secret songhealth-qdev-t021-route-token). The route refuses every
// request, before any data read, unless it presents the same token in the
// x-songhealth-t021-route-access header; with the variable absent it answers 503
// ROUTE_ACCESS_UNPROVISIONED. Host and Origin are not the boundary: they can be spoofed inside the
// container network.

/** The single reserved route pattern this integration may inject. */
export const T021_ROUTE_PATTERN = "/__feature002/public-reads";

/** Header carrying the coordinated test's route access token. */
export const T021_ROUTE_ACCESS_HEADER = "x-songhealth-t021-route-access";

/** Server-only env var holding the route access token (fail-closed input). */
export const T021_ROUTE_TOKEN_ENV = "SONGHEALTH_T021_ROUTE_TOKEN";

/** Stable identity the fixture page reports on its `probe` case. */
export const T021_FIXTURE_ID = "songhealth:t021:cms-public-reads";

/** Fixture contract version (bump on any breaking route-contract change). */
export const T021_FIXTURE_VERSION = 1;

/**
 * The only collections the fixture route may read. Bounded to the live
 * Feature 002 seed schema (seed/seed.json slugs); the route never exposes a
 * generic "any collection" query surface.
 */
export const T021_ALLOWED_COLLECTIONS = Object.freeze([
	"documents",
	"pages",
	"news",
	"activities",
	"announcements",
	"health_content",
	"services",
	"health_reports",
]);

/**
 * The only reference field slugs the fixture route may hydrate per
 * collection (seed/seed.json reference bindings). Unknown fields are
 * refused before any read.
 *
 * @type {Readonly<Record<string, readonly string[]>>}
 */
export const T021_REFERENCE_FIELDS = Object.freeze({
	documents: Object.freeze(["successor"]),
	pages: Object.freeze(["documents"]),
	announcements: Object.freeze(["documents"]),
	services: Object.freeze(["documents"]),
	health_reports: Object.freeze(["report_document"]),
});

/**
 * The approved synthetic fixture namespace (the accepted helpers'
 * SYNTHETIC_FIXTURE_MARK): every slug/fixture this suite creates carries it,
 * and real editorial content never does. Entry-family reads are admitted
 * ONLY for ids in this namespace, and collection reads are admitted only
 * when the request itself binds to it via the `marker` parameter.
 */
export const T021_SYNTHETIC_MARKER = "songhealth-f002-synthetic";

/**
 * Bounded default page size for collection reads when the caller omits
 * `limit` (Lead corrective round 1, R1): an omitted limit must never become
 * an unbounded native read.
 */
export const T021_DEFAULT_COLLECTION_LIMIT = 10;

/** Longest accepted opaque pagination cursor (defense in depth). */
export const T021_MAX_CURSOR_LENGTH = 512;

/** Longest accepted entry id or slug (locale-prefixed ids included). */
export const T021_MAX_ID_LENGTH = 255;

/**
 * Resolve one incoming fixture-route request against the access boundary and
 * the bounded input contract — WITHOUT performing any native query. The
 * .astro fixture delegates to this before it touches the EmDash helpers, so
 * the boundary itself stays plain ESM (importable by the offline controls)
 * and the page stays thin.
 *
 * Fail-closed order: access token first (403/503 before anything else, no
 * data read), then method (405), then the bounded input contract (400).
 * `unprovisioned` is returned when the server-side token env is absent; the
 * page maps that to 503 so the coordinator can distinguish "integration not
 * installed" (404) from "installed but access capability not provisioned".
 *
 * @param {Request} request
 * @param {URL} url
 * @param {Record<string, string | undefined>} env
 */
export async function resolveT021FixtureRequest(request, url, env) {
	const serverToken = env[T021_ROUTE_TOKEN_ENV];
	if (typeof serverToken !== "string" || serverToken.length === 0) {
		return { status: 503, body: { error: "ROUTE_ACCESS_UNPROVISIONED" } };
	}
	const presented =
		request.headers.get(T021_ROUTE_ACCESS_HEADER) ??
		request.headers.get(T021_ROUTE_ACCESS_HEADER.toUpperCase());
	if (presented === null || presented.length === 0) {
		return { status: 403, body: { error: "ROUTE_ACCESS_DENIED" } };
	}
	if (!(await constantTimeEquals(presented, serverToken))) {
		return { status: 403, body: { error: "ROUTE_ACCESS_DENIED" } };
	}
	if (request.method !== "GET") {
		return { status: 405, body: { error: "METHOD_NOT_ALLOWED" } };
	}
	const params = url.searchParams;
	const queryCase = params.get("case") ?? "probe";
	switch (queryCase) {
		case "probe":
			return {
				status: 200,
				body: {
					case: "probe",
					fixtureId: T021_FIXTURE_ID,
					fixtureVersion: T021_FIXTURE_VERSION,
					route: T021_ROUTE_PATTERN,
					ready: true,
				},
			};
		case "collection": {
			const collection = params.get("collection");
			if (collection === null || !T021_ALLOWED_COLLECTIONS.includes(collection)) {
				return { status: 400, body: { error: "UNKNOWN_COLLECTION" } };
			}
			const marker = params.get("marker");
			if (marker !== T021_SYNTHETIC_MARKER) {
				return { status: 400, body: { error: "SYNTHETIC_MARKER_REQUIRED" } };
			}
			const forbidden = forbiddenFilterParams(params);
			if (forbidden !== undefined) {
				return { status: 400, body: { error: "FORBIDDEN_FILTER", param: forbidden } };
			}
			const limit = optionalLimit(params);
			if (limit.error !== undefined) {
				return { status: 400, body: { error: "INVALID_LIMIT", param: limit.error } };
			}
			const cursor = optionalCursor(params);
			if (cursor.error !== undefined) {
				return { status: 400, body: { error: "INVALID_CURSOR", param: cursor.error } };
			}
			return {
				status: 200,
				body: {
					query: {
						kind: "collection",
						collection,
						// Bounded default (R1): an omitted limit is never an
						// unbounded native read.
						limit: limit.value ?? T021_DEFAULT_COLLECTION_LIMIT,
						cursor: cursor.value,
					},
				},
			};
		}
		case "entry":
		case "entry-with-references":
		case "references": {
			const collection = params.get("collection");
			if (collection === null || !T021_ALLOWED_COLLECTIONS.includes(collection)) {
				return { status: 400, body: { error: "UNKNOWN_COLLECTION" } };
			}
			const id = params.get("id");
			if (
				id === null ||
				id.length === 0 ||
				id.length > T021_MAX_ID_LENGTH ||
				!/^[A-Za-z0-9][A-Za-z0-9._~:/-]*$/.test(id)
			) {
				return { status: 400, body: { error: "INVALID_ID" } };
			}
			if (!isSyntheticEntryId(id)) {
				// R1: arbitrary real-record ids/slugs/ULIDs are refused before
				// any native query; only the synthetic fixture namespace is
				// admitted.
				return { status: 400, body: { error: "NON_SYNTHETIC_ID" } };
			}
			let field;
			if (queryCase !== "entry") {
				field = params.get("field");
				const allowed = T021_REFERENCE_FIELDS[collection] ?? [];
				if (field === null || !allowed.includes(field)) {
					return { status: 400, body: { error: "UNKNOWN_REFERENCE_FIELD" } };
				}
			}
			const forbidden = forbiddenFilterParams(params);
			if (forbidden !== undefined) {
				return { status: 400, body: { error: "FORBIDDEN_FILTER", param: forbidden } };
			}
			const limit = optionalLimit(params);
			if (limit.error !== undefined) {
				return { status: 400, body: { error: "INVALID_LIMIT", param: limit.error } };
			}
			const cursor = optionalCursor(params);
			if (cursor.error !== undefined) {
				return { status: 400, body: { error: "INVALID_CURSOR", param: cursor.error } };
			}
			return {
				status: 200,
				body: {
					query: {
						kind: queryCase,
						collection,
						id,
						...(field !== undefined ? { field } : {}),
						limit: limit.value,
						cursor: cursor.value,
					},
				},
			};
		}
		default:
			return { status: 400, body: { error: "UNKNOWN_CASE" } };
	}
}

/**
 * Admit an entry id only inside the synthetic fixture namespace (corrective
 * round 1, R1): after one optional locale-prefix segment, the id must START
 * with the synthetic slug prefix. Real editorial slugs and internal ULIDs
 * never carry it, so arbitrary real-record reads are refused here — before
 * any native query. Returns true when the id is synthetic-namespaced.
 *
 * @param {string} id
 * @returns {boolean}
 */
function isSyntheticEntryId(id) {
	const slash = id.indexOf("/");
	const bare = slash === -1 ? id : id.slice(slash + 1);
	return bare.startsWith(`${T021_SYNTHETIC_MARKER}-`);
}

/**
 * Filter inputs the route never accepts, so it cannot be coerced into a
 * draft listing or an arbitrary-value query: the published-only native
 * default is the only visibility this fixture ever asks for. Returns the
 * first offending parameter name, or undefined.
 *
 * @param {URLSearchParams} params
 * @returns {string | undefined}
 */
function forbiddenFilterParams(params) {
	for (const name of ["status", "where", "orderBy", "locale", "draft"]) {
		if (params.has(name)) {
			return name;
		}
	}
	return undefined;
}

/**
 * An optional query parameter, read: its value (undefined when absent), or the error that names it.
 * @template T
 * @typedef {{ value: T | undefined; error?: undefined }
 *   | { value?: undefined; error: string }} Optional
 */

/**
 * Bounded optional limit: an integer 1..100. Returns { value } (undefined
 * when absent) or { error } naming the offending parameter.
 *
 * @param {URLSearchParams} params
 * @returns {Optional<number>}
 */
function optionalLimit(params) {
	const raw = params.get("limit");
	if (raw === null) {
		return { value: undefined };
	}
	const parsed = Number.parseInt(raw, 10);
	if (!Number.isInteger(parsed) || String(parsed) !== raw.trim() || parsed < 1 || parsed > 100) {
		return { error: "limit" };
	}
	return { value: parsed };
}

/**
 * Bounded opaque cursor: a non-empty string of sane length. Returns { value }
 * (undefined when absent) or { error }. Cursors are passed through to the
 * native helper untouched.
 *
 * @param {URLSearchParams} params
 * @returns {Optional<string>}
 */
function optionalCursor(params) {
	const raw = params.get("cursor");
	if (raw === null) {
		return { value: undefined };
	}
	if (raw.length === 0 || raw.length > T021_MAX_CURSOR_LENGTH) {
		return { error: "cursor" };
	}
	return { value: raw };
}

/**
 * Constant-time string equality for the route access token, on Web Crypto
 * (available in the dev server runtime and in Node 24): compare fixed-length
 * SHA-256 digests, accumulating the XOR of every byte before deciding.
 *
 * @param {string} a
 * @param {string} b
 * @returns {Promise<boolean>}
 */
async function constantTimeEquals(a, b) {
	/** @param {string} text */
	const digest = async (text) => {
		const bytes = new TextEncoder().encode(text);
		const view = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
		return view;
	};
	const [left, right] = await Promise.all([digest(a), digest(b)]);
	let difference = left.length ^ right.length;
	const length = Math.max(left.length, right.length);
	for (let index = 0; index < length; index += 1) {
		difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
	}
	return difference === 0;
}

/**
 * The development-only test integration. Injects the reserved public-read
 * fixture route in the `dev` command ONLY; every other command — build,
 * preview, sync, and any unknown value — is rejected BEFORE injection, so
 * the route never exists in a production build, a preview server or a
 * type-sync pass.
 *
 * Failure behavior: this integration throws only for a misconfigured
 * injection state it cannot truthfully report (never for non-dev commands,
 * which are the expected refusals logged and skipped). Access failures are
 * per-request in the page (fail closed there), not startup failures: a dev
 * server started without SONGHEALTH_T021_ROUTE_TOKEN still boots, and the
 * route answers 503 until the capability is provisioned.
 *
 * @returns {import("astro").AstroIntegration}
 */
export function cmsPublicReadsIntegration() {
	return {
		name: "songhealth-t021-cms-public-reads",
		hooks: {
			"astro:config:setup"(options) {
				const { command, injectRoute, logger } = options;
				if (command !== "dev") {
					logger.info(
						`songhealth T021 public-read fixture: command "${command}" is not dev — route injection refused (development-only test integration)`,
					);
					return;
				}
				injectRoute({
					pattern: T021_ROUTE_PATTERN,
					entrypoint: new URL("./cms-public-reads.astro", import.meta.url),
					prerender: false,
				});
			},
		},
	};
}
