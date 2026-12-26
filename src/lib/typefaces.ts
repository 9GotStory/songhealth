// The site's two typefaces, from the files in src/assets/fonts/ (Feature 021 #693; spec #692
// "Foundations"): Mitr for headings and titles, Anuphan for every other text and for every number.
// astro.config.mjs hands them to Astro's Fonts API, and scripts/demo-dataset.ts prints the demo
// PDFs and One Pages in them. The module imports nothing, so both read it as it is.
//
// Each weight is two files, as Google Fonts splits a family: one of Thai and one of Latin, each
// asked for its own characters. Mitr is asked for no digit, Arabic or Thai, nor for the slash that
// joins two numbers (4/2569), so a number inside a heading falls to the next family of the
// heading's stack, Anuphan (src/styles/global.css --font-heading).

type UnicodeRange = [string, ...string[]];

/** Google Fonts' `thai` range beside the Thai block, whose digits are U+0E50 to U+0E59. */
const THAI_MARKS = ["U+02D7", "U+0303", "U+0331", "U+200C-200D", "U+25CC"];

/** Google Fonts' `latin` range beside Latin-1, whose digits are U+0030 to U+0039. */
const LATIN_MARKS = [
	...["U+0131", "U+0152-0153", "U+02BB-02BC", "U+02C6", "U+02DA", "U+02DC", "U+0304", "U+0308"],
	...["U+0329", "U+2000-206F", "U+20AC", "U+2122", "U+2191", "U+2193", "U+2212", "U+2215"],
	...["U+FEFF", "U+FFFD"],
];

/** One file of a typeface: a weight's Thai or its Latin. */
export interface FontFace {
	weight: number;
	/** The file's name in src/assets/fonts/. */
	file: string;
	/** The characters the file is asked for. */
	unicodeRange: UnicodeRange;
}

/** The files of `family` at each of `weights`. */
function facesOf(
	family: string,
	weights: number[],
	ranges: { thai: UnicodeRange; latin: UnicodeRange },
): FontFace[] {
	return weights.flatMap((weight) =>
		(["thai", "latin"] as const).map((script) => ({
			weight,
			file: `${family}-${script}-${weight}-normal.woff2`,
			unicodeRange: ranges[script],
		})),
	);
}

/** Every text but a heading or a title, and every number. */
export const ANUPHAN = facesOf("anuphan", [400, 500, 600], {
	thai: ["U+0E01-0E5B", ...THAI_MARKS],
	latin: ["U+0000-00FF", ...LATIN_MARKS],
});

/** Headings and titles, without their numbers. */
export const MITR = facesOf("mitr", [500, 600], {
	thai: ["U+0E01-0E4F", "U+0E5A-0E5B", ...THAI_MARKS],
	latin: ["U+0000-002E", "U+003A-00FF", ...LATIN_MARKS],
});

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
