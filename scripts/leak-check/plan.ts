// What scripts/leak-check.ts gives Gitleaks to read and what it says of the answer (#527). It
// imports nothing, so node:test checks it directly (tests/node/leak-check-plan.test.ts).

/** A text Gitleaks reads, and the file it is shown under. */
export interface Document {
	file: string;
	text: string;
}

/** Where a private name stands. */
export interface Place {
	file: string;
	line: number;
}

/**
 * How many rules a Gitleaks configuration holds, each under its own `[[rules]]` line, as the README
 * has them written. Gitleaks passes a configuration without one, such as under `[[rule]]`.
 */
export function ruleCount(config: string): number {
	return config.match(/^[ \t]*\[\[rules\]\]/gm)?.length ?? 0;
}

/** Whether two rules share an id: Gitleaks 8.30.1 then reads the last one alone (the tests). */
export function sharesId(config: string): boolean {
	const ids = [...config.matchAll(/^[ \t]*id[ \t]*=[ \t]*(["'])(.*?)\1/gm)].map(([, , id]) => id);
	return new Set(ids).size < ids.length;
}

/**
 * The documents as the one text Gitleaks reads on its standard input. The line break before them
 * keeps a PDF from standing first: Gitleaks 8.30.1 reads nothing of an input that starts as one
 * (the tests).
 */
export function inputOf(documents: Document[]): string {
	return documents.map(({ text }) => `\n${text}`).join("");
}

/**
 * The place in its own document of each line of `inputOf(documents)`, counted from 1. Each line
 * given has a place, so that no finding is lost: the line before the first document is its first.
 */
export function placesOf(documents: Document[], lines: number[]): Place[] {
	let start = 1;
	const starts = documents.map(({ file, text }) => {
		const document = { file, start };
		start += text.split("\n").length;
		return document;
	});
	return lines.map((line) => {
		const { file, start } = starts.findLast((document) => document.start < line) ?? starts[0]!;
		return { file, line: Math.max(1, line - start) };
	});
}

/**
 * The lines that name each place once, and each of `names` that holds a term itself: `held` has
 * their lines in the list the command `list` prints, counted from 1. Such a file is named by that
 * line everywhere, since its name is never to be printed.
 */
export function linesOf(places: Place[], names: string[], held: number[], list: string): string[] {
	const shown = (file: string) => {
		const line = names.indexOf(file) + 1;
		return held.includes(line) ? `the file on line ${line} of \`${list}\`` : file;
	};
	const found = [
		...held.map((line) => `${shown(names[line - 1]!)}, its name`),
		...places.map(({ file, line }) => `${shown(file)}:${line}`),
	];
	return [...new Set(found)].map((place) => `${place}: a private name`);
}
