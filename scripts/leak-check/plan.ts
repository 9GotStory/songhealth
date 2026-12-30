// What scripts/leak-check.ts gives Gitleaks to read, and where its findings stand (#527). It
// imports nothing, so node:test checks it directly (tests/node/leak-check-plan.test.ts).

/** A line of a file, or a piece of one, under the line's own number: it holds no line break. */
export interface Line {
	file: string;
	line: number;
	text: string;
}

/**
 * How many rules a Gitleaks configuration holds, each under its own `[[rules]]` line, as the README
 * has them written.
 */
export function ruleCount(config: string): number {
	return config.match(/^[ \t]*\[\[rules\]\]/gm)?.length ?? 0;
}

/** Whether two rules share an id. */
export function sharesId(config: string): boolean {
	const ids = [...config.matchAll(/^[ \t]*(["']?)id\1[ \t]*=[ \t]*(["'])(.*?)\2/gm)].map(
		(m) => m[3],
	);
	return new Set(ids).size < ids.length;
}

/** A file's lines. */
export function linesOf(file: string, text: string): Line[] {
	return text.split("\n").map((line, index) => ({ file, line: index + 1, text: line }));
}

/**
 * The lines a file gains in its own diff of `--unified=0`. In a merge's combined diff (`--cc`),
 * where each line starts with one column for each parent and a hunk's header with one `@` more than
 * the parents, those are the lines the merge adds to every parent, `+` in each column (#617; git
 * 2.56.1, git-diff(1) "COMBINED DIFF FORMAT").
 */
export function addedLines(file: string, diff: string): Line[] {
	const added: Line[] = [];
	// What is left of the hunk, in each parent and in the new file: a line of a file can look like
	// a diff's header.
	let [parents, removing, adding, next] = [1, [0], 0, 0];
	for (const line of diff.split("\n")) {
		if (line.startsWith("\\")) continue;
		if (adding > 0 || removing.some((left) => left > 0)) {
			const columns = line.slice(0, parents);
			for (const [index, column] of [...columns].entries()) if (column !== "+") removing[index]--;
			if (!columns.includes("-")) {
				if (columns === "+".repeat(parents))
					added.push({ file, line: next, text: line.slice(parents) });
				next++;
				adding--;
			}
			continue;
		}
		const hunk = /^(@@+) ((?:-\d+(?:,\d+)? )+)\+(\d+)(?:,(\d+))? \1/.exec(line);
		if (hunk !== null) {
			parents = hunk[1].length - 1;
			removing = [...hunk[2].matchAll(/-\d+(?:,(\d+))?/g)].map((side) => Number(side[1] ?? 1));
			[next, adding] = [Number(hunk[3]), Number(hunk[4] ?? 1)];
		}
	}
	return added;
}

/**
 * What a text may name a commit by: 7 to 40 hex digits, a letter and a digit among them, that stand
 * alone. A digest is written after `sha256:`, and a comment's number has no letter.
 */
const COMMIT = /(?<![\w#-]|sha256:)(?=\d*[a-f])(?=[a-f]*\d)[0-9a-f]{7,40}(?![\w-])/g;

/** The commits a text names, each once. */
export function commitNames(text: string): string[] {
	return [...new Set(text.match(COMMIT))];
}

/** The longest piece of a line, in characters, and how far each piece reaches into the next. */
const PIECE = 4000;
const OVERLAP = 200;

/** The lines, each one longer than a piece cut into pieces that overlap. */
export function piecesOf(lines: Line[]): Line[] {
	return lines.flatMap((line) => {
		const pieces = [{ ...line, text: line.text.slice(0, PIECE) }];
		for (let end = PIECE; end < line.text.length; end += PIECE - OVERLAP)
			pieces.push({ ...line, text: line.text.slice(end - OVERLAP, end - OVERLAP + PIECE) });
		return pieces;
	});
}

/** More bytes than a file's kind is read from. */
const SIGNS = 40_000;

/**
 * The pieces as the one text Gitleaks reads on its standard input, a blank line before each.
 * Gitleaks 8.30.1 cuts a long input at the first blank line after 100,000 bytes, or after 125,000
 * wherever that falls, and misses a name across the cut. It also reads nothing of an input that
 * looks like a file of some kinds, such as a PDF, by a sign at its start or as far in as byte
 * 32,769: the spaces before the pieces keep that room (#527 comment 7798605921).
 */
export function inputOf(pieces: Line[]): string {
	return " ".repeat(SIGNS) + pieces.map(({ text }) => `\n\n${text}`).join("");
}

/**
 * The piece a line of `inputOf(pieces)` belongs to, counted from 1. A blank line has one too, so
 * that no finding is lost.
 */
export function pieceAt(pieces: Line[], line: number): Line {
	return pieces[Math.max(0, Math.ceil((line - 3) / 2))];
}
