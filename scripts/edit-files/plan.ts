// A scripted edit of several files, planned before any file is written (#681 retro: a script
// wrote two files and stopped at the third, whose text the formatter had wrapped; #248 and #455
// retros). Each pair is a text its file holds once and the text that takes its place. A pair that
// fails refuses the whole edit, so the files stay as they were.

/** The pairs of each file, by its path: the text to find, then its replacement. */
export type Edits = Record<string, Array<[find: string, replacement: string]>>;

/** How many times `text` holds `part`, counting from the end of each match. */
const count = (text: string, part: string) => text.split(part).length - 1;

/** A text to find as a refusal shows it: its first 60 characters, its line ends written out. */
const shown = (find: string) =>
	find.length > 60 ? `${JSON.stringify(find.slice(0, 60))}…` : JSON.stringify(find);

/**
 * The new text of each file in `edits`, or every reason the edit cannot be made. A file's pairs
 * apply in order, each to the text the pairs before it left.
 */
export function planEdits(
	texts: Record<string, string>,
	edits: Edits,
): { texts: Record<string, string> } | { refusals: string[] } {
	const planned: Record<string, string> = {};
	const refusals: string[] = [];
	for (const [path, pairs] of Object.entries(edits)) {
		let text = texts[path];
		if (text === undefined) {
			refusals.push(`${path}: no such file`);
			continue;
		}
		for (const [index, [find, replacement]] of pairs.entries()) {
			const at = `${path}: pair ${index + 1}`;
			if (find === "") {
				refusals.push(`${at}: the text to find is empty`);
				continue;
			}
			const found = count(text, find);
			if (found !== 1) {
				refusals.push(`${at}: found ${found} times, not once: ${shown(find)}`);
				continue;
			}
			text = text.replace(find, () => replacement);
		}
		planned[path] = text;
	}
	return refusals.length > 0 ? { refusals } : { texts: planned };
}
