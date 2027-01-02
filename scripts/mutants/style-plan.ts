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

/**
 * The rows of a ticket's table no wrong style of `names` is for, each as its number and the start
 * of its clause. A style is for row 29 of 404.md when its name starts with "29-" or "404-29-".
 */
export function rowsWithoutStyle(
	table: { name: string; text: string },
	names: readonly string[],
): string[] {
	return [...table.text.matchAll(/^\| *(\d+) *\| *(.*?) *\|/gm)]
		.filter(
			([, row]) =>
				!names.some(
					(name) => name.startsWith(`${row}-`) || name.startsWith(`${table.name}-${row}-`),
				),
		)
		.map(([, row, clause]) => `${row} ${clause.length > 90 ? `${clause.slice(0, 90)}…` : clause}`);
}

/** What Playwright's `-g` takes to run the cases whose titles hold one of `cases` as written. */
export const grepFor = (cases: readonly string[]): string =>
	[...new Set(cases)].map((title) => title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");

/** The words of `cases` that no title of `list`, what `playwright test --list` prints, holds. */
export function unknownCases(list: string, cases: readonly string[]): string[] {
	// `-g` reads a title after its describe blocks' with a space between them.
	const titles = list.replaceAll(" › ", " ");
	return [...new Set(cases)].filter((title) => !titles.includes(title));
}

/** What a copy prints once its style has changed an element of a page as the page opened. */
export const TOOK_EFFECT = "style-mutants: the wrong style took effect";

/** The function of a page that says so; a failure that names it is the copy's own, no check's. */
const TOOK_EFFECT_FUNCTION = "wrongStyleTookEffect";

/**
 * Runs in the page: puts `css` last in its head, then calls `tookEffect` when a property the css
 * sets reads another value on an element it selects. Transitions are off between the two readings,
 * since a value on its way still reads as the old one.
 */
function addWrongStyle({ css, tookEffect }: { css: string; tookEffect: string }): void {
	document.addEventListener("DOMContentLoaded", () => {
		const sheetOf = (text: string) => {
			const style = document.createElement("style");
			style.textContent = text;
			document.head.append(style);
			return style;
		};
		const still = sheetOf("*, ::before, ::after { transition: none !important }");
		const wrong = sheetOf(css);
		const styleRules = (rules: CSSRuleList): CSSStyleRule[] =>
			[...rules].flatMap((rule) =>
				rule instanceof CSSStyleRule
					? [rule]
					: "cssRules" in rule
						? styleRules(rule.cssRules as CSSRuleList)
						: [],
			);
		const looks = styleRules(wrong.sheet!.cssRules).flatMap(({ selectorText, style }) => {
			const pseudo = /::[a-z-]+/.exec(selectorText)?.[0];
			const hosts = selectorText.replace(/(^|[\s>+~,(])::/g, "$1*::").replace(/::[a-z-]+/g, "");
			return [...document.querySelectorAll(hosts)].map(
				(element) => () =>
					[...style]
						.map((name) => getComputedStyle(element, pseudo).getPropertyValue(name))
						.join("; "),
			);
		});
		const after = looks.map((look) => look());
		wrong.disabled = true;
		const changed = looks.some((look, index) => look() !== after[index]);
		wrong.disabled = false;
		still.remove();
		if (changed) (window as unknown as Record<string, () => void>)[tookEffect]();
	});
}

/**
 * The copy of `suite` beside it, so that its imports resolve, which puts `css` last in the head of
 * each page of the `page` fixture and of a browser the case launches itself, as `withLargeText`
 * does (#702 retro). Every case of a worker has the same `playwright`, so each wraps the launch as
 * it was before the first (#711 retro: wrapped twice, the second case failed on the copy's own
 * function and read "caught"). It prints TOOK_EFFECT once a case. The unchanged copy has no `css`.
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
{
let launch;
test.beforeEach(async ({ page, playwright }) => {
	let told = false;
	const add = async (page) => {
		await page.exposeFunction(${JSON.stringify(TOOK_EFFECT_FUNCTION)}, () => {
			if (!told) console.log(${JSON.stringify(TOOK_EFFECT)});
			told = true;
		});
		await page.addInitScript(${addWrongStyle.toString()}, ${JSON.stringify({ css, tookEffect: TOOK_EFFECT_FUNCTION })});
	};
	await add(page);
	launch ??= playwright.chromium.launch.bind(playwright.chromium);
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
}
`;
	return { path: join(dirname(suite.path), `mut-${name}.spec.ts`), text: suite.text + added };
}

/** At most this much of a value stands in a run's line: a text can fill a screen. */
const VALUE_LENGTH = 60;

/**
 * The first value that differs in a failed check's report, under the names it stands in, or its
 * "Expected" and "Received" lines. Most cases compare one object of many readings, so the check's
 * message alone names none of them (#707 retro: 55 of 56 lines were alike).
 */
function firstDifference(report: string): string {
	const short = (text: string) =>
		text.length > VALUE_LENGTH ? `${text.slice(0, VALUE_LENGTH)}…` : text;
	const lines = report.split("\n").map((line) => line.replace(/^ {4}/, ""));
	const header = lines.findIndex((line) => /^\+ Received +\+ +\d+$/.test(line));
	if (header === -1) {
		return lines
			.filter((line) => /^(Expected|Received)\b[^:]*: /.test(line))
			.slice(0, 2)
			.map(short)
			.join(" ");
	}
	const names: { name: string; depth: number }[] = [];
	const values = new Map<string, string>();
	for (const line of lines.slice(header + 1)) {
		const [, mark, indent, text] = /^([-+ ]) ( *)(\S.*)$/.exec(line) ?? [];
		if (mark === "-" || mark === "+") {
			// The first value expected and the first received beside it, a list's with its first member.
			const value = values.get(mark);
			const added = short(text.replace(/,$/, ""));
			if (value === undefined) values.set(mark, `${mark} ${added}`);
			else if (/[[{]$/.test(value)) values.set(mark, `${value} ${added}`);
		} else if (values.size > 0) {
			break;
		} else if (text !== undefined) {
			while (names.length > 0 && names.at(-1)!.depth >= indent.length) names.pop();
			const name = /^"(.*)": .*[[{]$/.exec(text)?.[1];
			if (name !== undefined) names.push({ name, depth: indent.length });
		}
	}
	const place = names.map(({ name }) => name).join(" › ");
	return `${place && `${place}: `}${[...values.values()].join(" ")}`;
}

/**
 * A run's line, and whether it is as wanted: the unchanged copy passes and a wrong style is caught.
 * A caught one's line holds the first failed check's own message and the first value that differs,
 * which say whether it is the check meant. One that passes says whether the style changed the page
 * at all (#707 retro: of seven that passed, three had changed nothing). A run that failed no case,
 * or failed on the copy's own function, is not a catch.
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
	if (status === 0) {
		const why = output.includes(TOOK_EFFECT)
			? "though it changed the page: no check of the case reads it"
			: "and changed nothing as its pages opened: read its selector and its value";
		return { line: `${name}: PASSES, ${why}`, wanted: false };
	}
	if (!/^\s+\d+ failed$/m.test(output)) {
		const why = /^Error: .*/m.exec(output)?.[0] ?? `exit ${status}`;
		return { line: `${name}: DID NOT RUN, ${why}`, wanted: false };
	}
	const failed = /^\s+((?:Error|TimeoutError): .*|Test timeout of .*)$/m.exec(output);
	if (failed?.[1].includes(TOOK_EFFECT_FUNCTION)) {
		return { line: `${name}: DID NOT RUN, ${failed[1]}`, wanted: false };
	}
	const difference = failed ? firstDifference(output.slice(failed.index)) : "";
	return {
		line: `${name}: caught, ${failed?.[1] ?? "no message"}${difference && `, ${difference}`}`,
		wanted: true,
	};
}

/** The list's last line, for an evidence log to copy: how many styles, and how each kind ended. */
export function styleTally(lines: readonly string[]): string {
	const ended = (how: string) =>
		lines.filter((line) => line.split(": ")[1]?.startsWith(how)).length;
	return `${lines.length} wrong styles: ${["caught", "PASSES", "DID NOT RUN"]
		.map((how) => `${ended(how)} ${how}`)
		.join(", ")}`;
}
