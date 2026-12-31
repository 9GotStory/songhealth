// The places a document names a word, for scripts/document-mentions.ts. Nothing here reads a file,
// so node:test covers it (tests/node/document-mentions.test.ts).

/** How many characters an excerpt shows on each side of a hit. */
const AROUND = 110;

export interface Mention {
	/** The hit's line, from 1. */
	line: number;
	/** The heading it stands under, without its signs. */
	section: string;
	/** The hits so near that they share an excerpt, with the words around them on one line. */
	words: string;
}

/** `word` as a pattern: any case, its spaces and hyphens as any space, line end or hyphen. */
function patternOf(word: string): RegExp {
	const parts = word.split(/[\s-]+/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
	return new RegExp(parts.join("(?:\\s+|-)"), "gi");
}

/** Each place `text` names one of `words`, in order, up to the heading that starts `before`. */
export function mentions(text: string, words: string[], { before }: { before?: string }) {
	const end = before === undefined ? text.length : text.indexOf(`\n${before}`);
	if (end === -1) throw new Error(`the document has no heading "${before}"`);
	const body = text.slice(0, end);
	const hits = words
		.flatMap((word) => [...body.matchAll(patternOf(word))])
		.map((match) => ({ from: match.index, to: match.index + match[0].length }))
		.sort((a, b) => a.from - b.from);
	const near: typeof hits = [];
	for (const hit of hits) {
		const last = near.at(-1);
		if (last && hit.from - last.to <= AROUND) last.to = Math.max(last.to, hit.to);
		else near.push({ ...hit });
	}
	return near.map(({ from, to }): Mention => {
		const start = Math.max(0, from - AROUND);
		const stop = Math.min(body.length, to + AROUND);
		const excerpt = body.slice(start, stop).replace(/\s+/g, " ").trim();
		const above = body.slice(0, from);
		return {
			line: above.split("\n").length,
			section: [...above.matchAll(/^#+ (.+)$/gm)].at(-1)?.[1] ?? "",
			words: `${start > 0 ? "…" : ""}${excerpt}${stop < body.length ? "…" : ""}`,
		};
	});
}

/** How often `text` names `word`, up to the heading that starts `before`. */
export function countOf(text: string, word: string, { before }: { before?: string }): number {
	const body = before === undefined ? text : text.slice(0, text.indexOf(`\n${before}`));
	return [...body.matchAll(patternOf(word))].length;
}
