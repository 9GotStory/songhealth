// What scripts/measure-text-contrast.ts works out from its readings and from a fixtures module's
// captures, without a browser (#287 retro: each ticket found the lowest reading of each text by
// eye, and wrote a second fixture to read a page whose slug the first had made).

/** The names no width showed, each once: a selector that finds nothing to read. */
export function neverRead(tries: { name: string; shown: boolean }[]): string[] {
	const shown = new Set(tries.filter((one) => one.shown).map(({ name }) => name));
	return [...new Set(tries.map(({ name }) => name))].filter((name) => !shown.has(name));
}

/** An element's border as its screenshot holds it: its size, the border's width, its radius. */
export interface Edge {
	width: number;
	height: number;
	border: number;
	radius: number;
}

/**
 * Whether the pixel at `x`, `y` of an element's screenshot lies inside its border, two pixels clear
 * of it. A curved border is not drawn alike in the two screenshots a reading compares, so its
 * blended pixels counted as text and read 1.45:1 on a button whose words have 10.01:1 (#697 retro).
 * An element without a border has no such edge, and every pixel is inside.
 */
export function insideBorder(x: number, y: number, edge: Edge): boolean {
	if (edge.border === 0) return true;
	const inset = edge.border + 2;
	const radius = Math.max(0, Math.min(edge.radius, edge.width / 2, edge.height / 2) - inset);
	/** How far a pixel's middle lies past the straight part of a side, in the curve's own box. */
	const past = (at: number, size: number) =>
		Math.max(inset + radius - (at + 0.5), at + 0.5 - (size - inset - radius), 0);
	const [across, down] = [past(x, edge.width), past(y, edge.height)];
	return radius === 0 ? across === 0 && down === 0 : Math.hypot(across, down) <= radius;
}

/** One reading: a text at a width, with its contrast ratio when the width showed and read it. */
export interface Reading {
	width: number;
	/** What names the text: its selector, or its tag and first words. */
	text: string;
	ratio?: number;
}

/** A text's lowest reading over the widths, and the widths that read it; none when no width did. */
export interface Lowest {
	text: string;
	lowest?: number;
	widths: number[];
}

/**
 * Each text's lowest ratio, to the two places a reading is printed with, and every width that read
 * it, in the order the texts and the widths first come.
 */
export function lowestReadings(readings: readonly Reading[]): Lowest[] {
	const byText = new Map<string, Lowest>();
	for (const { width, text, ratio } of readings) {
		const entry = byText.get(text) ?? { text, widths: [] };
		byText.set(text, entry);
		if (ratio === undefined) continue;
		const rounded = Math.round(ratio * 100) / 100;
		if (entry.lowest === undefined || rounded < entry.lowest) {
			entry.lowest = rounded;
			entry.widths = [width];
		} else if (rounded === entry.lowest) {
			entry.widths.push(width);
		}
	}
	return [...byText.values()];
}

/** "768", "768 and 320" or "1024, 768 and 320". */
function listed(widths: readonly number[]): string {
	const last = widths.at(-1);
	return widths.length < 2 ? `${last}` : `${widths.slice(0, -1).join(", ")} and ${last}`;
}

/** The lines the script prints after its readings: each text's lowest ratio and where. */
export function summaryLines(readings: readonly Reading[]): string[] {
	return lowestReadings(readings).map(({ text, lowest, widths }) =>
		lowest === undefined
			? `lowest  ${text}  not read at any width`
			: `lowest  ${text}  ${lowest.toFixed(2)}:1 at ${listed(widths)} px`,
	);
}

/**
 * The closing lines of --fold: the texts whose names differ only in their numbers or in a
 * repeat's count, " (2)", as the rows of a list do, on one line each, with the lowest reading of
 * them all, the widths that read it and how many texts it folds. A record quotes these whole
 * where the per-text lines run to a hundred (#318 retro: thirteen pages of 18 to 109 lines each).
 */
export function foldedLines(readings: readonly Reading[]): string[] {
	// The numbers in the words only: a tag's own digit, h1 or h2, names another text.
	const fold = (text: string) =>
		text
			.replace(/ \(\d+\)$/, "")
			.replace(/"[^"]*"/, (words) => words.replace(/\d+(?:[.,]\d+)*/g, "#"));
	const texts = new Map<string, Set<string>>();
	for (const { text } of readings) {
		const folded = fold(text);
		texts.set(folded, (texts.get(folded) ?? new Set()).add(text));
	}
	return lowestReadings(readings.map((reading) => ({ ...reading, text: fold(reading.text) }))).map(
		({ text, lowest, widths }) => {
			const count = texts.get(text)!.size;
			const of = count > 1 ? ` (${count} texts)` : "";
			return lowest === undefined
				? `folded  ${text}  not read at any width${of}`
				: `folded  ${text}  ${lowest.toFixed(2)}:1 at ${listed([...new Set(widths)])} px${of}`;
		},
	);
}

/** A page a fixtures module returns (scripts/capture-with-fixtures.ts `Capture`). */
type Capture = string | { name: string; path: string };

/**
 * The page of the first capture named `name`, or `name` and a width ("news-landscape" for
 * "news-landscape-1440"), without the width, selector or click its path ends in. A fixtures module
 * gives its pages synthetic slugs, so a page is asked for by its capture's name.
 */
export function fixturePath(captures: readonly Capture[], name: string): string {
	const named = captures.filter((capture) => typeof capture !== "string");
	const found = named.find(
		(capture) =>
			capture.name === name ||
			(capture.name.startsWith(`${name}-`) && /^\d+$/.test(capture.name.slice(name.length + 1))),
	);
	if (found === undefined) {
		// A plain path has no name: it is measured by that path (#341 retro).
		const plain = new Set(
			captures.flatMap((capture) =>
				typeof capture === "string" ? [capture.replace(/[@!].*$/, "")] : [],
			),
		);
		const paths =
			plain.size > 0
				? `; its plain paths, measured as written without "fixture:": ${[...plain].join(", ")}`
				: "";
		throw new Error(
			`no capture named ${name}: ${named.map((capture) => capture.name).join(", ")}${paths}`,
		);
	}
	return found.path.replace(/[@!].*$/, "");
}
