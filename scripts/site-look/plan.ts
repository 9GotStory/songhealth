// Which pages of the site look otherwise than before (#706 retro: a shared hero's new gap moved
// the picture on the News pages, which the ticket did not name, and the full suite found it only
// after the merge). scripts/site-look.ts reads the source's pages and the demo dataset, takes the
// pictures and compares them; tests/node/site-look.test.ts reads this module.

import { CANONICAL_URL_PATTERNS } from "../../tests/canonical-url-patterns.ts";
import { stem } from "../capture-plan.ts";

/**
 * What each page is taken at, as a target of scripts/capture-screenshots.mjs names it after "@": a
 * desktop, both sides of the breakpoints at 1,024 and 640 px, and the narrowest phone, since the
 * News pages' fault showed at 1,023 px and not at 768; and that phone with text at 200 %, where a
 * shared row's tile widened on two pages #709 did not name (#709 retro).
 */
export const LOOK_VIEWS = ["1440", "1024", "1023", "640", "639", "320", "320:200%"];

/**
 * The status pages, which tests/browser/public-shell.spec.ts reads: the 404 page shows at any
 * missing address, where a reading would log a miss, and the 500 page where a page failed.
 */
const NO_ADDRESS = ["/404", "/500"];

/** The reserved Basic Pages the About section shows, at pages of the source. */
const ABOUT_SECTION_SLUGS = ["about", "organization"];

type Entry = { collection: string; slug: string; data: Record<string, unknown> };

/** An entry's addresses: its page, and a MOIT's fiscal year too; none for a Person. */
function addressesOf({ collection, slug, data }: Entry): string[] {
	if (collection === "moit") return [`/ita/${String(data.fiscal_year)}`, `/ita/${slug}`];
	const pattern = CANONICAL_URL_PATTERNS[collection];
	if (pattern === undefined) return [];
	if (collection === "pages" && ABOUT_SECTION_SLUGS.includes(slug)) return [];
	return [pattern.replace("{slug}", slug)];
}

/**
 * The site's pages: each file of src/pages with an address of its own, a search that finds the demo
 * dataset's entries, and the page of each entry.
 */
export function sitePages(files: readonly string[], entries: readonly Entry[]): string[] {
	const own = files
		.filter((file) => file.startsWith("src/pages/") && file.endsWith(".astro"))
		.filter((file) => !file.includes("["))
		.map((file) => file.slice("src/pages".length, -".astro".length).replace(/\/index$/, "") || "/")
		.filter((page) => !NO_ADDRESS.includes(page));
	return [...new Set([...own, "/search?q=วัคซีน", ...entries.flatMap(addressesOf)])].sort();
}

/** A page's picture in a view, without its stage and its ".png". */
export const pictureOf = (page: string, view: string) =>
	`${stem(page)}-${view.replace(/^(\d+):200%$/, "large-$1")}`;

/** The targets of scripts/capture-screenshots.mjs for `stage`, "before" or "after". */
export const lookTargets = (stage: string, pages: readonly string[]): string[] =>
	pages.flatMap((page) =>
		LOOK_VIEWS.map((view) => `${stage}-${pictureOf(page, view)}=${page}@${view}`),
	);

/** Whether `name` names `page`: the pages under it when it ends in "/", else it, with any query. */
const names = (name: string, page: string) =>
	name !== "/" && name.endsWith("/") ? page.startsWith(name) : page.split("?")[0] === name;

/**
 * The pages that differ in some view, those `named` first, then each other one with its views,
 * and how many are the same. A name no page has is a mistake in the call, and throws.
 */
export function lookReport(
	pages: readonly string[],
	differs: (page: string, view: string) => boolean,
	named: readonly string[],
): { lines: string[]; unnamed: number } {
	for (const name of named) {
		if (!pages.some((page) => names(name, page))) throw new Error(`no page at ${name}`);
	}
	const words = (view: string) =>
		view.endsWith(":200%") ? `${view.slice(0, -5)} px with text at 200 %` : `${view} px`;
	const changed = pages
		.map((page) => ({ page, views: LOOK_VIEWS.filter((view) => differs(page, view)) }))
		.filter(({ views }) => views.length > 0);
	const isNamed = ({ page }: { page: string }) => named.some((name) => names(name, page));
	const asNamed = changed.filter(isNamed).map(({ page }) => page);
	const others = changed.filter((entry) => !isNamed(entry));
	return {
		lines: [
			...(asNamed.length > 0
				? [`changed, as named (${asNamed.length}): ${asNamed.join(", ")}`]
				: []),
			...others.map(
				({ page, views }) => `changed, NOT named: ${page} at ${views.map(words).join(", ")}`,
			),
			`${pages.length - changed.length} of ${pages.length} pages the same at every width`,
		],
		unnamed: others.length,
	};
}
