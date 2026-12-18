// The site's own origin comes from ownSiteOrigin, never from Astro.url (#610 retro).
//
// astro 7.4.14 gives a request the address of `localhost` at the server's port unless its Host
// matches `security.allowedDomains`, which the site leaves empty (src/lib/site-identity.ts
// ownSiteOrigin). `astro dev` keeps the Host, so the development runtime's browser suites pass
// either way and only the production image showed it: a page that tells its links by
// `Astro.url.origin` marks the site's own full address as another website. This check reads every
// file under src/ that git tracks or would track; the pre-commit hook runs it, and CI with
// test:node.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const ROOT = new URL("../../", import.meta.url);

/** A read of the request's own origin or host through Astro.url. */
const OWN_ORIGIN_READ = /\bAstro\.url\.(?:origin|host|hostname)\b/;

/** Each line of `text` that reads Astro.url's origin or host, as "<line>: <text>". */
function ownOriginReads(text: string): string[] {
	return text
		.split("\n")
		.flatMap((line, index) => (OWN_ORIGIN_READ.test(line) ? [`${index + 1}: ${line.trim()}`] : []));
}

describe("the site's own origin", () => {
	it("finds a read of Astro.url's origin, host or hostname, and not of its path or query", () => {
		const text = [
			"const external = isExternalHref(href, Astro.url.origin);",
			"const { pathname } = Astro.url;",
			"const host = Astro.url.host;",
			"const page = Astro.url.searchParams.get('page');",
			"if (Astro.url.hostname === 'x') {}",
		].join("\n");
		assert.deepEqual(ownOriginReads(text), [
			"1: const external = isExternalHref(href, Astro.url.origin);",
			"3: const host = Astro.url.host;",
			"5: if (Astro.url.hostname === 'x') {}",
		]);
	});

	it("is read through ownSiteOrigin in every file under src/", () => {
		const files = execFileSync(
			"git",
			["ls-files", "-z", "--cached", "--others", "--exclude-standard", "src"],
			{ cwd: ROOT, encoding: "utf8" },
		)
			.split("\0")
			.filter(Boolean);
		const reads = files.flatMap((file) =>
			ownOriginReads(readFileSync(new URL(file, ROOT), "utf8")).map((read) => `${file}:${read}`),
		);
		assert.deepEqual(reads, [], "use ownSiteOrigin(Astro.url) from src/lib/site-identity.ts");
	});
});
