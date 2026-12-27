// The site's two typefaces, from the files in src/assets/fonts/ (Feature 021 #693; spec #692
// "Foundations"): Mitr for headings and titles, the numbers in them too (comment 8099701394), and
// Anuphan for every other text and number.
// astro.config.mjs hands them to Astro's Fonts API, and scripts/demo-dataset.ts prints the demo
// PDFs and One Pages in them. The module imports nothing, so both read it as it is.
//
// Each weight is two files, as Google Fonts splits a family: one of Thai and one of Latin, each
// asked for its own characters.

type UnicodeRange = [string, ...string[]];

/** The characters of each file: Google Fonts' `thai` and `latin` ranges. */
const RANGES: Record<"thai" | "latin", UnicodeRange> = {
	thai: ["U+02D7", "U+0303", "U+0331", "U+0E01-0E5B", "U+200C-200D", "U+25CC"],
	latin: [
		...(["U+0000-00FF", "U+0131", "U+0152-0153", "U+02BB-02BC", "U+02C6", "U+02DA"] as const),
		...["U+02DC", "U+0304", "U+0308", "U+0329", "U+2000-206F", "U+20AC", "U+2122", "U+2191"],
		...["U+2193", "U+2212", "U+2215", "U+FEFF", "U+FFFD"],
	],
};

/** One file of a typeface: a weight's Thai or its Latin. */
export interface FontFace {
	weight: number;
	/** The file's name in src/assets/fonts/. */
	file: string;
	/** The characters the file is asked for. */
	unicodeRange: UnicodeRange;
}

/** The files of `family` at each of `weights`. */
function facesOf(family: string, weights: number[]): FontFace[] {
	return weights.flatMap((weight) =>
		(["thai", "latin"] as const).map((script) => ({
			weight,
			file: `${family}-${script}-${weight}-normal.woff2`,
			unicodeRange: RANGES[script],
		})),
	);
}

/** Every text but a heading or a title. */
export const ANUPHAN = facesOf("anuphan", [400, 500, 600]);

/** Headings and titles. */
export const MITR = facesOf("mitr", [500, 600]);

/** `faces` as the variants of Astro's local font provider. */
export function fontVariants(faces: FontFace[]) {
	return faces.map(({ weight, file, unicodeRange }) => ({
		weight,
		style: "normal" as const,
		display: "swap" as const,
		src: [`./src/assets/fonts/${file}`] as [string],
		unicodeRange,
	}));
}
