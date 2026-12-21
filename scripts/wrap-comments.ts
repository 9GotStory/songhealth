// The width of code comments (#65 retro), and the rewrap that keeps a comment to it (#147 retro).
//
// Prettier wraps code at the 100 columns of prettier.config.mjs but leaves a comment as it is
// written, so a long comment line passes the format check. In a code file a comment line keeps to
// 100 columns too, counted as Prettier counts them: a tab as 2 columns, its default tabWidth, and
// a nonspacing mark, such as a Thai vowel or tone mark written above or below its consonant, as
// none. A line that is a single word, such as a long address, cannot wrap and is left alone.
// tests/node/comment-width.test.ts checks every code file, and `npm run format` runs this script
// after Prettier to rewrap what that check would report in the files Prettier formats. A file
// .prettierignore lists is checked too and rewrapped by hand (#628):
//
//   node scripts/wrap-comments.ts
//
// Given paths, it rewraps only those, and `npm run format:files -- <path>...` formats a few files
// with the rewrap in about two seconds, where `npm run format` takes some eight (#317 retro: a
// one-file `npx prettier --write`, without the rewrap, failed the check three times).
//
// A line breaks only at a space outside a `code span`, so a Thai word stays whole. The words past
// the width move to the start of the paragraph's next line, or onto a new line where the paragraph
// ends: at a blank comment line, a list item, a JSDoc tag or code. A list item's next lines start
// under its words, and a one-line `/** … */` or `/* … */` comment opens into a block. The opening
// line of a longer block wraps as its other lines do (#628). An indented line that is not a list
// item's, such as a command line, stays as written for its author, and the check still reports it.
//
// In a script or an Astro component, a line that starts in code is no comment, whatever it starts
// with: one inside a template string, or a generator method's `*` (#635). The file's parser tells
// the two apart: TypeScript's, and ESLint's for an Astro component. A stylesheet is not parsed, so
// a line of its code that starts with `*` is read as a comment. A line whose comment ends before
// code stays as written for its author too.
//
// The same check lists each doc comment that opens right where another comment block ends
// (`stackedDocComments`, #463 retro), which no rewrap fixes: the block above documents nothing.

import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import astro from "eslint-plugin-astro";
import * as prettier from "prettier";
import ts from "typescript";
import tseslint from "typescript-eslint";

const ROOT = new URL("../", import.meta.url);

/** The widest a comment line may be. */
export const WIDTH = 100;

/** The code here: TypeScript, JavaScript modules, Astro components and styles. */
const CODE = /\.(ts|mjs|astro|css)$/;

/** How a comment line starts: with `//`, or as a line of a `/* … *\/` block. */
const COMMENT = /^\s*(\/\/|\/\*|\*)/;

/**
 * The files whose comments start with `#`: the shell scripts, the git hooks, PowerShell, the
 * site file for Caddy and the GitHub workflows. No command rewraps their comments, so they are
 * rewrapped by hand (#458 retro: the site file's comments reached review unchecked; #540 retro:
 * a workflow's header did).
 */
export const HASH_CODE = /\.(sh|caddy|ps1|ya?ml)$|^\.githooks\//;

/** A `#` comment line; a script's `#!` line is not one. */
const HASH_COMMENT = /^\s*#(?!!)/;

/** The ignore files Prettier reads, so the rewrap leaves alone each file Prettier does. */
const IGNORE_PATH = [".gitignore", ".prettierignore"].map((name) =>
	fileURLToPath(new URL(name, ROOT)),
);

/** The files git tracks or would track whose name matches `pattern`, from the repository root. */
function repositoryFiles(pattern: RegExp): string[] {
	return execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
		cwd: ROOT,
		encoding: "utf8",
	})
		.split("\0")
		.filter((name) => pattern.test(name));
}

/** The code files, those Prettier leaves alone too. */
export function codeFiles(): string[] {
	return repositoryFiles(CODE);
}

/** The code files Prettier formats. */
export async function formattedCode(): Promise<string[]> {
	const files: string[] = [];
	for (const file of codeFiles()) {
		const path = fileURLToPath(new URL(file, ROOT));
		if (!(await prettier.getFileInfo(path, { ignorePath: IGNORE_PATH })).ignored) files.push(file);
	}
	return files;
}

/** A line's width as Prettier counts it. */
export function widthOf(line: string): number {
	return [...line.replaceAll("\t", "  ").replace(/\p{Mn}/gu, "")].length;
}

/** The files whose comments start with `#`. */
export function hashCommented(): string[] {
	return repositoryFiles(HASH_CODE);
}

/** Whether a comment line is wider than `width` and holds more than one word, so it can wrap. */
function tooWide(line: string, width: number, comment = COMMENT): boolean {
	const words = line.replace(comment, "").trim();
	return comment.test(line) && widthOf(line) > width && /\s/.test(words);
}

/** Where a token starts and ends in its source. */
type Span = readonly [start: number, end: number];

/** The tokens of a script, comments left out, for a script that starts at `offset` of its file. */
function scriptTokens(source: string, offset = 0): Span[] {
	const file = ts.createSourceFile("script.ts", source, ts.ScriptTarget.Latest);
	const spans: Span[] = [];
	const visit = (node: ts.Node): void => {
		if (ts.isJSDoc(node)) return;
		const children = node.getChildren(file);
		if (children.length === 0) spans.push([offset + node.getStart(file), offset + node.end]);
		children.forEach(visit);
	};
	visit(file);
	return spans;
}

/** What is used here of ESLint's parser for Astro components. */
interface AstroParser {
	parseForESLint(
		source: string,
		options: object,
	): { ast: { tokens: { type: string; value: string; range: Span }[] } };
}

/** That parser, from the plugin's own configuration. */
const astroParser = astro.configs.recommended
	.map(({ languageOptions }) => languageOptions?.parser)
	.find((parser) => parser !== undefined) as AstroParser | undefined;

/**
 * The tokens of an Astro component, comments left out. The parser (astro-eslint-parser 3.2.0
 * lib/index.mjs) gives the body of a `<script>` or a `<style>` as one JSXText token: a script's is
 * read as a script, and a style's holds no template string.
 */
function astroTokens(source: string): Span[] {
	if (astroParser === undefined) {
		throw new Error("eslint-plugin-astro configures no parser for .astro files");
	}
	const options = { parser: tseslint.parser, range: true, tokens: true, comment: true };
	const { tokens } = astroParser.parseForESLint(source, options).ast;
	return tokens.flatMap((token, index) => {
		const isText = token.type === "JSXText";
		const after = tokens.slice(index + 1, index + 4).map(({ value }) => value);
		if (isText && after.join("") === "</script") return scriptTokens(token.value, token.range[0]);
		return isText && after.join("") === "</style" ? [] : [token.range];
	});
}

/** Put before a line that starts in code, so that no pattern here reads it as a comment. */
const CODE_MARK = "\0";

/**
 * The lines of a file's `source`, each that looks like a comment but starts in code behind a
 * CODE_MARK. The source is parsed only where a line is wider than `width`, and a stylesheet never.
 */
function markedLines(source: string, file: string, width: number): string[] {
	const lines = source.split("\n");
	if (file.endsWith(".css") || !lines.some((line) => tooWide(line, width))) return lines;
	const tokens = file.endsWith(".astro") ? astroTokens(source) : scriptTokens(source);
	let offset = 0;
	return lines.map((line) => {
		const start = offset + line.search(/\S/);
		offset += line.length + 1;
		const inCode = COMMENT.test(line) && tokens.some(([from, to]) => from <= start && start < to);
		return inCode ? CODE_MARK + line : line;
	});
}

/** Each comment line wider than WIDTH that could wrap, as `path:line (columns)`. */
export async function wideComments(files: string[]): Promise<string[]> {
	const found: string[] = [];
	for (const file of files) {
		const source = await readFile(new URL(file, ROOT), "utf8");
		const hash = HASH_CODE.test(file);
		const comment = hash ? HASH_COMMENT : COMMENT;
		(hash ? source.split("\n") : markedLines(source, file, WIDTH)).forEach((line, index) => {
			if (tooWide(line, WIDTH, comment)) {
				found.push(`${file}:${index + 1} (${widthOf(line)} columns)`);
			}
		});
	}
	return found;
}

/**
 * Each doc comment that opens on the line after another comment block ends, as `path:line` of its
 * opening: a doc comment sits directly above its own declaration, so the block above it documents
 * nothing (#463 retro: an edit put a new function between `nightRunning`'s comment and its own).
 */
export async function stackedDocComments(files: string[]): Promise<string[]> {
	const found: string[] = [];
	for (const file of files) {
		const lines = (await readFile(new URL(file, ROOT), "utf8")).split("\n");
		lines.forEach((line, index) => {
			if (line.trimStart().startsWith("/**") && lines[index - 1]?.trimEnd().endsWith("*/")) {
				found.push(`${file}:${index + 1}`);
			}
		});
	}
	return found;
}

/** A line comment or a block comment's inner line: its lead (indent, marker, space), its words. */
const LINE = /^(\s*(?:\/\/|\*(?!\/)) ?)(.*)$/;

/** The opening line of a block comment that goes on below: its indent, its opening, its words. */
const OPENING = /^(\s*)(?!\/\*.*\*\/)(\/\*\*? ?)(.*)$/;

/** A list item's marker at the start of a comment's words: "- ", "* ", "+ ", "1. " or "1) ". */
const LIST_ITEM = /^(?:[-*+]|\d+[.)]) /;

/**
 * Line `i` in its parts: the lead its words start after, the lead of the comment's lines below it,
 * and its words. A block written without stars goes on at its next line's own indent.
 */
function partsOf(
	lines: string[],
	i: number,
): { lead: string; below: string; text: string } | undefined {
	const line = lines[i] ?? "";
	const [, lead, words] = LINE.exec(line) ?? [];
	if (lead !== undefined && words !== undefined) return { lead, below: lead, text: words };
	const [, indent, opening, text] = OPENING.exec(line) ?? [];
	if (indent === undefined || opening === undefined || text === undefined) return undefined;
	const next = lines[i + 1] ?? "";
	const below = /^\s*\*/.test(next)
		? `${indent} * `
		: (/^\s*(?=\S)/.exec(next)?.[0] ?? `${indent}   `);
	return { lead: indent + opening, below, text };
}

/**
 * How line `i` wraps: the lead its words start after, and the continuation, the lead of the lines
 * that go on with it. A list item's next lines start under its words. An indented line wraps only
 * as one of those lines; any other, such as a command line, is left as written.
 */
function leadsOf(lines: string[], i: number): { lead: string; continuation: string } | undefined {
	const parts = partsOf(lines, i);
	if (parts === undefined) return undefined;
	const { lead, below, text } = parts;
	const item = LIST_ITEM.exec(text)?.[0];
	if (item !== undefined) return { lead, continuation: below + " ".repeat(item.length) };
	const indent = /^ */.exec(text)?.[0] ?? "";
	if (indent === "") return { lead, continuation: below };
	for (let j = i - 1; j >= 0; j--) {
		const { below: aboveLead, text: above = "" } = partsOf(lines, j) ?? {};
		if (aboveLead !== lead || above === "") return undefined;
		const aboveItem = LIST_ITEM.exec(above)?.[0];
		if (aboveItem !== undefined) {
			return aboveItem.length === indent.length
				? { lead: lead + indent, continuation: lead + indent }
				: undefined;
		}
		if (!above.startsWith(indent)) return undefined;
	}
	return undefined;
}

/**
 * Whether `line` goes on with the paragraph whose lines start with `lead`; a block's end does not.
 */
function continues(line: string | undefined, lead: string): line is string {
	if (line === undefined || !line.startsWith(lead) || /^\s*\*\//.test(line)) return false;
	const text = line.slice(lead.length);
	return /^[^\s@]/.test(text) && !LIST_ITEM.test(text);
}

/** A comment's words: its text split at each space outside a `code span`. */
function wordsOf(text: string): string[] {
	const words: string[] = [];
	let word = "";
	let code = false;
	for (const char of text) {
		if (char === "`") code = !code;
		if (char !== " " || code) word += char;
		else if (word !== "") {
			words.push(word);
			word = "";
		}
	}
	if (word !== "") words.push(word);
	// A span left open protects no space.
	return code ? text.split(" ").filter(Boolean) : words;
}

/** A one-line block comment: its indent, its opening (`/*` or `/**`) and its words. */
const ONE_LINE_BLOCK = /^(\s*)(\/\*\*?) (.*\S) \*\/$/;

/**
 * Takes from `words` those that fit in `width` columns, the first one always, joined into a line.
 * The end of a block moves on with the word before it, unless the line would keep no word, or only
 * a list item's marker.
 */
function fittingWords(words: string[], width: number): string {
	const taken = words.splice(0, 1);
	while (words[0] !== undefined && widthOf([...taken, words[0]].join(" ")) <= width) {
		taken.push(...words.splice(0, 1));
	}
	const fewest = LIST_ITEM.test(`${taken[0]} `) ? 2 : 1;
	if (words.length === 1 && words[0] === "*/" && taken.length > fewest) {
		words.unshift(...taken.splice(-1));
	}
	return taken.join(" ");
}

/** A line on which a block comment ends before code or another comment. */
const ENDS_BEFORE_MORE = /^\s*(?!\/\/).*\*\/\s*\S/;

/** The `source` of `file` with its comment lines wider than `width` rewrapped. */
export function wrapComments(source: string, width = WIDTH, file = "script.ts"): string {
	const lines = markedLines(source, file, width);
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i] ?? "";
		if (!tooWide(line, width) || ENDS_BEFORE_MORE.test(line)) continue;
		const block = ONE_LINE_BLOCK.exec(line);
		if (block) {
			const [, indent = "", opening = "", words = ""] = block;
			lines.splice(i, 1, indent + opening, `${indent} * ${words}`, `${indent} */`);
			continue;
		}
		const leads = leadsOf(lines, i);
		if (leads === undefined) continue;
		const { lead } = leads;
		const rest = wordsOf(line.slice(lead.length));
		const head = lead + fittingWords(rest, width - widthOf(lead));
		if (rest[0] === undefined) continue;
		// A slash right after a line's star would end the comment.
		const closes = leads.continuation.endsWith("*") && rest[0].startsWith("/");
		const continuation = leads.continuation + (closes ? " " : "");
		lines[i] = head;
		if (!COMMENT.test(continuation)) {
			// The check reads no line of a block without stars but its first, so each line of the words
			// moved off it is broken here.
			const moved: string[] = [];
			while (rest.length > 0) {
				moved.push(continuation + fittingWords(rest, width - widthOf(continuation)));
			}
			lines.splice(i + 1, 0, ...moved);
			continue;
		}
		const next = lines[i + 1];
		if (continues(next, continuation)) {
			lines[i + 1] = `${continuation}${rest.join(" ")} ${next.slice(continuation.length)}`;
		} else lines.splice(i + 1, 0, continuation + rest.join(" "));
	}
	return lines
		.map((line) => (line.startsWith(CODE_MARK) ? line.slice(CODE_MARK.length) : line))
		.join("\n");
}

/**
 * The files of `code` a rewrap takes: all of them, or only the given `paths`, written from the
 * repository root.
 */
export function givenCode(code: string[], paths: string[]): string[] {
	if (paths.length === 0) return code;
	const given = new Set(paths.map((path) => path.replace(/^\.\//, "")));
	return code.filter((file) => given.has(file));
}

/**
 * Rewraps in place each file of the code Prettier formats, or of the paths given, and names each
 * file it changes.
 */
async function main(paths: string[]): Promise<void> {
	for (const file of givenCode(await formattedCode(), paths)) {
		const url = new URL(file, ROOT);
		const source = await readFile(url, "utf8");
		const wrapped = wrapComments(source, WIDTH, file);
		if (wrapped === source) continue;
		await writeFile(url, wrapped);
		console.log(`${file}: comments rewrapped`);
	}
}

if (import.meta.main) await main(process.argv.slice(2));
