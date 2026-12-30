// Which pages of the site look otherwise than before (#706 retro: a shared hero's new gap moved
// the picture on the News pages, which the ticket did not name, and the full suite found it only
// after the merge). scripts/site-look.ts reads the source's pages and the demo dataset, takes the
// pictures and compares them; tests/node/site-look.test.ts reads this module.

import { CANONICAL_URL_PATTERNS } from "../../tests/canonical-url-patterns.ts";
import { stem } from "../capture-plan.ts";

/**
 * A desktop, both sides of the breakpoints at 1,024 and 640 px, and the narrowest phone: the News
 * pages' fault showed at 1,023 px and not at 768.
 */
export const LOOK_WIDTHS = [1440, 1024, 1023, 640, 639, 320];

/** Pages Astro shows at another address than their file's: reading one would log a miss. */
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

/** A page's picture at a width, without its stage and its ".png". */
export const pictureOf = (page: string, width: number) => `${stem(page)}-${width}`;

/** The targets of scripts/capture-screenshots.mjs for `stage`, "before" or "after". */
export const lookTargets = (stage: string, pages: readonly string[]): string[] =>
	pages.flatMap((page) =>
		LOOK_WIDTHS.map((width) => `${stage}-${pictureOf(page, width)}=${page}@${width}`),
	);

/** Whether `name` names `page`: the pages under it when it ends in "/", else it, with any query. */
const names = (name: string, page: string) =>
	name !== "/" && name.endsWith("/") ? page.startsWith(name) : page.split("?")[0] === name;

/**
 * The pages that differ at some width, those `named` first, then each other one with its widths,
 * and how many are the same. A name no page has is a mistake in the call, and throws.
 */
export function lookReport(
	pages: readonly string[],
	differs: (page: string, width: number) => boolean,
	named: readonly string[],
): { lines: string[]; unnamed: number } {
	for (const name of named) {
		if (!pages.some((page) => names(name, page))) throw new Error(`no page at ${name}`);
	}
	const changed = pages
		.map((page) => ({ page, widths: LOOK_WIDTHS.filter((width) => differs(page, width)) }))
		.filter(({ widths }) => widths.length > 0);
	const isNamed = ({ page }: { page: string }) => named.some((name) => names(name, page));
	const asNamed = changed.filter(isNamed).map(({ page }) => page);
	const others = changed.filter((entry) => !isNamed(entry));
	return {
		lines: [
			...(asNamed.length > 0
				? [`changed, as named (${asNamed.length}): ${asNamed.join(", ")}`]
				: []),
			...others.map(({ page, widths }) => `changed, NOT named: ${page} at ${widths.join(", ")} px`),
			`${pages.length - changed.length} of ${pages.length} pages the same at every width`,
		],
		unnamed: others.length,
	};
}
