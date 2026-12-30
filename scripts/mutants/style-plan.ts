// The rules of scripts/style-mutants.ts: the wrong styles of a list, the copy of a browser suite
// that puts one into each page, and the line each run prints. No file or browser is touched here.

import { dirname, join } from "node:path";

import { namedEntries, UNCHANGED } from "./plan.ts";

/** One wrong style, and the words of the case's title that must fail under it. */
export interface StyleMutant {
	name: string;
	case: string;
	css: string;
}

/** The wrong styles of a list file: an object, each name to its `case` and its `css`. */
export function parseStyleMutants(json: string): StyleMutant[] | { error: string } {
	const entries = namedEntries(json);
	if ("error" in entries) return entries;
	const mutants: StyleMutant[] = [];
	for (const [name, value] of entries) {
		const { case: title, css } = (value ?? {}) as Record<string, unknown>;
		if (typeof title !== "string" || typeof css !== "string" || !title.trim() || !css.trim()) {
			return { error: `"${name}" is not a case and its css` };
		}
		mutants.push({ name, case: title, css });
	}
	return mutants.length === 0 ? { error: "the list names no wrong style" } : mutants;
}

/** What Playwright's `-g` takes to run the cases whose titles hold one of `cases` as written. */
export const grepFor = (cases: readonly string[]): string =>
	[...new Set(cases)].map((title) => title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");

/**
 * The copy of `suite` beside it, so that its imports resolve, which puts `css` last in the head of
 * each page of the `page` fixture and of a browser the case launches itself, as `withLargeText`
 * does (#702 retro). The unchanged copy has no `css`.
 */
export function styleCopy(
	suite: { path: string; text: string },
	name: string,
	css?: string,
): { path: string; text: string } {
	const added =
		css === undefined
			? ""
			: `
test.beforeEach(async ({ page, playwright }) => {
	const add = (page) =>
		page.addInitScript((css) => {
			document.addEventListener("DOMContentLoaded", () => {
				const style = document.createElement("style");
				style.textContent = css;
				document.head.append(style);
			});
		}, ${JSON.stringify(css)});
	await add(page);
	const launch = playwright.chromium.launch.bind(playwright.chromium);
	playwright.chromium.launch = async (options) => {
		const browser = await launch(options);
		const newPage = browser.newPage.bind(browser);
		browser.newPage = async (options) => {
			const page = await newPage(options);
			await add(page);
			return page;
		};
		return browser;
	};
});
`;
	return { path: join(dirname(suite.path), `mut-${name}.spec.ts`), text: suite.text + added };
}

/**
 * A run's line, and whether it is as wanted: the unchanged copy passes and a wrong style is caught.
 * A caught one's line holds the first failed check's own message, which says whether it is the
 * check meant. A run that failed no case, such as one whose words no title holds, is not a catch.
 */
export function styleVerdict(
	name: string,
	{ status, output }: { status: number | null; output: string },
): { line: string; wanted: boolean } {
	if (name === UNCHANGED) {
		return status === 0
			? { line: `${UNCHANGED}: passes`, wanted: true }
			: { line: `${UNCHANGED}: FAILS, before any wrong style`, wanted: false };
	}
	if (status === 0) return { line: `${name}: PASSES`, wanted: false };
	if (!/^\s+\d+ failed$/m.test(output)) {
		const why = /^Error: .*/m.exec(output)?.[0] ?? `exit ${status}`;
		return { line: `${name}: DID NOT RUN, ${why}`, wanted: false };
	}
	const message = /^\s+((?:Error|TimeoutError): .*|Test timeout of .*)$/m.exec(output)?.[1];
	return { line: `${name}: caught, ${message ?? "no message"}`, wanted: true };
}

/** The list's last line, for an evidence log to copy: how many styles, and how each kind ended. */
export function styleTally(lines: readonly string[]): string {
	const ended = (how: string) =>
		lines.filter((line) => line.split(": ")[1]?.startsWith(how)).length;
	return `${lines.length} wrong styles: ${["caught", "PASSES", "DID NOT RUN"]
		.map((how) => `${ended(how)} ${how}`)
		.join(", ")}`;
}
