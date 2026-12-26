// A scripted edit of several files, planned before any file is written (#681 retro: a script
// wrote two files and stopped at the third, whose text the formatter had wrapped; #248 and #455
// retros). Each pair is a text its file holds once and the text that takes its place. A pair that
// fails refuses the whole edit, so the files stay as they were.

import { resolve } from "node:path";

/** The pairs of each file, by its path: the text to find, then its replacement. */
export type Edits = Record<string, Array<[find: string, replacement: string]>>;

/** How many times `text` holds `part`, counting from the end of each match. */
const count = (text: string, part: string) => text.split(part).length - 1;

/** A text to find as a refusal shows it: its first 60 characters, its line ends written out. */
const shown = (find: string) =>
	find.length > 60 ? `${JSON.stringify(find.slice(0, 60))}…` : JSON.stringify(find);

/** A line with its spacing taken out and each of its quotes a double one, escaped or not. */
const folded = (line: string) => line.replace(/\s+/g, "").replace(/\\?['"`]/g, '"');

/**
 * What a refusal adds of a text the file does not hold, so that the file need not be read to see
 * why (#685 retro: an indentation, then the formatter's single quotes, each cost a second call):
 * the first of its lines the file lacks, named when the text has several, and the file's first
 * line that has that line with other spacing or quotes. A text whose lines are all there is said
 * to be there in another order or with lines between.
 */
function whyNotFound(text: string, find: string): string {
	const lines = find.split("\n");
	const at = lines.findIndex((line) => !text.includes(line));
	const lacked = lines[at];
	if (lacked === undefined) return "; the file has each of its lines, but not one after the other";
	const lack = lines.length > 1 ? `; the file lacks its line ${at + 1}: ${shown(lacked)}` : "";
	const sought = folded(lacked);
	if (sought === "") return lack;
	const held = text.split("\n");
	const near = held.findIndex((line) => folded(line).includes(sought));
	const nearLine = held[near];
	if (nearLine === undefined) return lack;
	return `${lack}; line ${near + 1} of the file has it with other spacing or quotes: ${shown(nearLine)}`;
}

/** Whether `value` is a pair: the text to find and its replacement. */
const isPair = (value: unknown): value is [string, string] =>
	Array.isArray(value) && value.length === 2 && value.every((part) => typeof part === "string");

/**
 * The new text of each file in `edits`, or every reason the edit cannot be made. `edits` is what
 * the edits file held, in any shape: an object of paths, each to its pairs, is the one that
 * passes. A file's pairs apply in order, each to the text the pairs before it left.
 */
export function planEdits(
	texts: Record<string, string>,
	edits: unknown,
): { texts: Record<string, string> } | { refusals: string[] } {
	if (typeof edits !== "object" || edits === null || Array.isArray(edits)) {
		return { refusals: ["the edits are an object, each path to its pairs"] };
	}
	const planned: Record<string, string> = {};
	const refusals: string[] = [];
	const named = new Map<string, string>();
	for (const [path, pairs] of Object.entries(edits)) {
		// Two spellings of one file would each be planned from the file's first text.
		const sameAs = named.get(resolve(path));
		if (sameAs !== undefined) {
			refusals.push(`${path}: the same file as ${sameAs}`);
			continue;
		}
		named.set(resolve(path), path);
		let text = texts[path];
		if (text === undefined) {
			refusals.push(`${path}: the file cannot be read`);
			continue;
		}
		if (!Array.isArray(pairs)) {
			refusals.push(`${path}: its pairs are a list`);
			continue;
		}
		for (const [index, pair] of pairs.entries()) {
			const at = `${path}: pair ${index + 1}`;
			if (!isPair(pair)) {
				refusals.push(`${at}: a pair is two texts, the one to find and its replacement`);
				continue;
			}
			const [find, replacement] = pair;
			if (find === "") {
				refusals.push(`${at}: the text to find is empty`);
				continue;
			}
			const found = count(text, find);
			if (found !== 1) {
				const why = found === 0 ? whyNotFound(text, find) : "";
				refusals.push(`${at}: found ${found} times, not once: ${shown(find)}${why}`);
				continue;
			}
			text = text.replace(find, () => replacement);
		}
		planned[path] = text;
	}
	return refusals.length > 0 ? { refusals } : { texts: planned };
}
