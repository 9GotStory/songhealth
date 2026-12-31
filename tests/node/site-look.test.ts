// The pages a ticket changed without naming them (#706 retro): scripts/site-look/plan.ts, which
// scripts/site-look.ts feeds the source's pages, the demo dataset and the pictures' comparison.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { LOOK_VIEWS, lookReport, lookTargets, sitePages } from "../../scripts/site-look/plan.ts";

describe("sitePages", () => {
	it("holds each page with an address of its own, a search with results, and each demo entry's page", () => {
		assert.deepEqual(
			sitePages(
				[
					"src/pages/index.astro",
					"src/pages/404.astro",
					"src/pages/500.astro",
					"src/pages/news/index.astro",
					"src/pages/news/health.astro",
					"src/pages/news/[slug].astro",
					"src/pages/search.astro",
					"src/pages/robots.txt.ts",
					"src/components/Pager.astro",
				],
				[
					{ collection: "news", slug: "demo-news-a", data: {} },
					{ collection: "moit", slug: "demo-moit-1", data: { fiscal_year: 2570 } },
					{ collection: "moit", slug: "demo-moit-2", data: { fiscal_year: 2570 } },
					{ collection: "personnel", slug: "demo-person", data: {} },
					// These two show at /about and /about/organization, pages of the source.
					{ collection: "pages", slug: "about", data: {} },
					{ collection: "pages", slug: "organization", data: {} },
					{ collection: "pages", slug: "privacy", data: {} },
				],
			),
			[
				"/",
				"/ita/2570",
				"/ita/demo-moit-1",
				"/ita/demo-moit-2",
				"/news",
				"/news/demo-news-a",
				"/news/health",
				"/pages/privacy",
				"/search",
				"/search?q=วัคซีน",
			],
		);
	});
});

describe("lookTargets", () => {
	it("takes each page at each width, and with its text at 200 % on a phone, named by the stage, its address and the width", () => {
		const targets = lookTargets("before", ["/", "/news/demo-news-a", "/search?q=วัคซีน"]);
		assert.equal(targets.length, 3 * LOOK_VIEWS.length);
		assert.deepEqual(
			targets.filter((target) => target.endsWith("@1023")),
			[
				"before-home-1023=/@1023",
				"before-news-demo-news-a-1023=/news/demo-news-a@1023",
				"before-search-q-วัคซีน-1023=/search?q=วัคซีน@1023",
			],
		);
		assert.deepEqual(
			targets.filter((target) => target.includes("200%")),
			[
				"before-home-large-320=/@320:200%",
				"before-news-demo-news-a-large-320=/news/demo-news-a@320:200%",
				"before-search-q-วัคซีน-large-320=/search?q=วัคซีน@320:200%",
			],
		);
	});

	it("reads both sides of the breakpoints where a phone's and a tablet's layout end", () => {
		for (const width of ["639", "640", "1023", "1024"])
			assert.ok(LOOK_VIEWS.includes(width), width);
	});
});

describe("lookReport", () => {
	const pages = ["/", "/news", "/news/demo-news-a", "/news/demo-news-b", "/search?q=วัคซีน"];
	/** A comparison in which the pages of `changed` differ at the widths beside them. */
	const differing = (changed: Record<string, string[]>) => (page: string, view: string) =>
		changed[page]?.includes(view) ?? false;

	it("passes when nothing changed, and when each page that changed is named", () => {
		assert.deepEqual(lookReport(pages, differing({}), []), {
			lines: ["5 of 5 pages the same at every width"],
			unnamed: 0,
		});
		assert.deepEqual(lookReport(pages, differing({ "/news": ["320"] }), ["/news"]), {
			lines: ["changed, as named (1): /news", "4 of 5 pages the same at every width"],
			unnamed: 0,
		});
	});

	it("names a page that changed and was not named, with its widths", () => {
		assert.deepEqual(
			lookReport(
				pages,
				differing({ "/news": ["320"], "/news/demo-news-a": ["1023", "1024", "320:200%"] }),
				["/news"],
			),
			{
				lines: [
					"changed, as named (1): /news",
					"changed, NOT named: /news/demo-news-a at 1024 px, 1023 px, 320 px with text at 200 %",
					"3 of 5 pages the same at every width",
				],
				unnamed: 1,
			},
		);
	});

	it("takes an address that ends in / for the pages under it alone, and an address for its queries too", () => {
		const changed = differing({
			"/": ["320"],
			"/news": ["320"],
			"/news/demo-news-b": ["320"],
			"/search?q=วัคซีน": ["320"],
		});
		assert.deepEqual(lookReport(pages, changed, ["/news/", "/search"]), {
			lines: [
				"changed, as named (2): /news/demo-news-b, /search?q=วัคซีน",
				"changed, NOT named: / at 320 px",
				"changed, NOT named: /news at 320 px",
				"1 of 5 pages the same at every width",
			],
			unnamed: 2,
		});
		// "/" is the Homepage, not every page.
		assert.equal(lookReport(pages, changed, ["/"]).unnamed, 3);
	});

	it("refuses an address that no page has", () => {
		assert.throws(() => lookReport(pages, differing({}), ["/nwes"]), /no page at \/nwes/);
	});
});
