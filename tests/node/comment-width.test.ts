// The width of comments (#65 retro) and their rewrap (#147 retro). scripts/wrap-comments.ts states
// the rule, counts the columns and rewraps; this suite checks that every comment of the code keeps
// to the rule, in the files .prettierignore lists too (#628), how the rewrap moves words, and that
// neither takes a line of code, such as one inside a template string, for a comment (#635). It also
// checks that no doc comment of the code Prettier formats opens right where another comment block
// ends (#463 retro).

import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import {
	codeFiles,
	formattedCode,
	givenCode,
	hashCommented,
	stackedDocComments,
	wideComments,
	widthOf,
	wrapComments,
} from "../../scripts/wrap-comments.ts";

/** Twenty words, wider than a comment line may be. */
const WIDE = "word ".repeat(20) + "end";

/** What the width check reports for a file `name` that holds `source`, as `name:line (columns)`. */
async function reported(name: string, source: string): Promise<string[]> {
	const scratch = await mkdtemp(join(tmpdir(), "songhealth-test-"));
	try {
		await writeFile(join(scratch, name), source);
		return (await wideComments([join(scratch, name)])).map((entry) =>
			entry.slice(scratch.length + 1),
		);
	} finally {
		await rm(scratch, { recursive: true });
	}
}

describe("comment width", () => {
	it("reads the code Prettier formats and leaves out what .prettierignore lists", async () => {
		const files = await formattedCode();
		assert.ok(files.includes("src/pages/index.astro"));
		assert.ok(!files.includes("tests/browser/foundation.spec.ts"));
	});

	it("reads every code file for its width, those .prettierignore lists too", async () => {
		const files = codeFiles();
		for (const file of await formattedCode()) assert.ok(files.includes(file), file);
		// A 165-column line in the fixture reached review (#626 retro).
		assert.ok(files.includes("tests/browser/fixtures/cms-public-reads.integration.mjs"));
		assert.ok(files.includes("tests/browser/foundation.spec.ts"));
		assert.ok(!files.includes("docs/design/DESIGN.md"));
	});

	it("counts a Thai mark above or below its consonant as no column, as Prettier does", () => {
		assert.equal(widthOf("\t// ค้นหาบริการ"), 2 + 3 + 9);
	});

	it("keeps every comment line of the code within 100 columns", async () => {
		const wide = await wideComments(codeFiles());
		// The message names the one-command fix for just these files (#419 retro: a one-file
		// `npx prettier --write` left the comments, and `npm run format -- <file>` ran the whole tree).
		const files = [...new Set(wide.map((entry) => entry.slice(0, entry.lastIndexOf(":"))))];
		const formatted = await formattedCode();
		const rewrapped = files.filter((file) => formatted.includes(file));
		const byHand = files.filter((file) => !formatted.includes(file));
		const remedies = [
			...(rewrapped.length > 0
				? [`npm run format:files -- ${rewrapped.join(" ")} rewraps their comment lines`]
				: []),
			...(byHand.length > 0
				? [`rewrap by hand, since .prettierignore lists the file: ${byHand.join(" ")}`]
				: []),
		];
		assert.deepEqual(wide, [], [...remedies, ...wide].join("\n"));
	});

	it("reports a wide comment and no line inside a template string beside it", async () => {
		assert.deepEqual(
			await reported("a.ts", `const q = \`\n// ${WIDE}\n * ${WIDE}\n\`;\n// ${WIDE}\n`),
			["a.ts:5 (106 columns)"],
		);
		assert.deepEqual(
			await reported(
				"a.astro",
				`---\n// ${WIDE}\nconst q = \`\n// ${WIDE}\n\`;\n---\n\n<p>{q}</p>\n`,
			),
			["a.astro:2 (106 columns)"],
		);
	});

	it("keeps every # comment line of the shell scripts, hooks, PowerShell, workflows and the site file within 100 columns", async () => {
		const files = hashCommented();
		assert.ok(files.includes("deploy/caddy/songhealth.caddy"));
		assert.ok(files.includes(".githooks/pre-commit"));
		// The workflows too: checks.yml's header reached review at 118 columns (#540 retro).
		assert.ok(files.includes(".github/workflows/checks.yml"));
		// Prettier does not format these files, so no command rewraps them: the lines are rewrapped
		// by hand (#458 retro).
		const wide = await wideComments(files);
		assert.deepEqual(wide, [], `rewrap these # comment lines by hand:\n${wide.join("\n")}`);
	});

	it("opens no doc comment of the code Prettier formats right where another comment block ends", async () => {
		const stacked = await stackedDocComments(await formattedCode());
		assert.deepEqual(
			stacked,
			[],
			`a comment block ends on the line above each of these doc comments and documents nothing; move it above its own declaration, or remove it:\n${stacked.join("\n")}`,
		);
	});
});

describe("comment rewrap", () => {
	it("moves the words past the width to the start of the paragraph's next line", () => {
		assert.equal(
			wrapComments("// one two three four five\n// six seven\nconst x = 1;\n", 16),
			"// one two three\n// four five six\n// seven\nconst x = 1;\n",
		);
	});

	it("starts a new line where the paragraph ends, at a blank comment line or code", () => {
		assert.equal(
			wrapComments("// one two three four\n//\n// one two three four\nx();\n", 16),
			"// one two three\n// four\n//\n// one two three\n// four\nx();\n",
		);
	});

	it("keeps a list item's next lines under its words, and a new item on its own line", () => {
		assert.equal(
			wrapComments("// - one two three four\n//   five\n// - six\n", 16),
			"// - one two\n//   three four\n//   five\n// - six\n",
		);
		assert.equal(
			wrapComments("// one two three four\n// - five\n", 16),
			"// one two three\n// four\n// - five\n",
		);
	});

	it("opens a one-line block comment into a block, in code and in a stylesheet", () => {
		assert.equal(
			wrapComments("\t/** one two three four */\n", 16),
			"\t/**\n\t * one two\n\t * three four\n\t */\n",
		);
		assert.equal(
			wrapComments("/* one two three four five */\n", 16),
			"/*\n * one two three\n * four five\n */\n",
		);
	});

	it("moves the opening words of a multi-line block to its next line", () => {
		assert.equal(
			wrapComments("\t/** one two three four\n\t * five */\n", 16),
			"\t/** one two\n\t * three four\n\t * five */\n",
		);
		assert.equal(
			wrapComments("/* one two three four\n * five\n */\n", 16),
			"/* one two three\n * four five\n */\n",
		);
	});

	it("starts a new line for the opening words where no paragraph goes on", () => {
		assert.equal(
			wrapComments("/** one two three four\n */\n", 16),
			"/** one two\n * three four\n */\n",
		);
		assert.equal(
			wrapComments("/** one two three four\n *\n * five */\n", 16),
			"/** one two\n * three four\n *\n * five */\n",
		);
	});

	it("keeps an opening list item's next lines under its words", () => {
		assert.equal(
			wrapComments("/** - one two three four five\n * - six */\n", 16),
			"/** - one two\n *   three four\n *   five\n * - six */\n",
		);
	});

	it("gives the opening words of a block without stars lines of their own", () => {
		assert.equal(
			wrapComments("/* one two three four five six\n   seven */\n", 16),
			"/* one two three\n   four five six\n   seven */\n",
		);
		assert.equal(
			wrapComments("\t/* one two three four five\n\n\t   six */\n", 16),
			"\t/* one two\n\t   three four\n\t   five\n\n\t   six */\n",
		);
	});

	it("keeps a block's end on the line of its last word", () => {
		assert.equal(
			wrapComments("/** one two three\n * four */\n", 15),
			"/** one two\n * three\n * four */\n",
		);
		// A word as wide as the line leaves the end no room beside it.
		assert.equal(
			wrapComments("/** one\n * abcdefghijklmnop */\n", 16),
			"/** one\n * abcdefghijklmnop\n * */\n",
		);
		// A list item's marker is not left alone on its line.
		assert.equal(
			wrapComments("/** one\n * - abcdefghijk */\n", 16),
			"/** one\n * - abcdefghijk\n *   */\n",
		);
		assert.equal(
			wrapComments("/** one\n * - two six ab */\n", 16),
			"/** one\n * - two six\n *   ab */\n",
		);
	});

	it("leaves an opening with an indented text, and a block that ends before code, as written", () => {
		const command = "/**   node scripts/wrap-comments.ts\n * one */\n";
		assert.equal(wrapComments(command, 16), command);
		const before = "/* one two three */ const four = 4;\n";
		assert.equal(wrapComments(before, 16), before);
		const empty = "/**/ call(one, two, three);\n";
		assert.equal(wrapComments(empty, 16), empty);
		// A line comment that names a block's end is a comment to its end.
		assert.equal(wrapComments("// one two */ three four\n", 16), "// one two */\n// three four\n");
		const last = "/* one\n * two three */ call(four);\n";
		assert.equal(wrapComments(last, 16), last);
		const typed = "/** @type {X} */ const x = /** @type {Y} */\n\t(y);\n";
		assert.equal(wrapComments(typed, 16), typed);
	});

	it("puts a space between a line's star and a moved word that starts with a slash", () => {
		// No other word, and no other marker, gets a space of its own.
		assert.equal(
			wrapComments("/* one\n *two three four five\n *six */\n", 16),
			"/* one\n *two three four\n *five six */\n",
		);
		assert.equal(wrapComments("// one two three /four\n", 16), "// one two three\n// /four\n");
		assert.equal(
			wrapComments("/* one\n *two three four /five six\n */\n", 16),
			"/* one\n *two three four\n * /five six\n */\n",
		);
		assert.equal(
			wrapComments("/* one\n *two three four /five\n *six */\n", 16),
			"/* one\n *two three four\n * /five\n *six */\n",
		);
	});

	it("moves no word onto the line that ends a block whose stars have no space after them", () => {
		assert.equal(
			wrapComments("/* one\n *two three four five\n */\n", 16),
			"/* one\n *two three four\n *five\n */\n",
		);
	});

	it("leaves a line inside a template string as written, and rewraps the comments around it", () => {
		assert.equal(
			wrapComments("const q = `${\n// one two three four\nfive}`;\n", 16),
			"const q = `${\n// one two three\n// four\nfive}`;\n",
		);
		const text = "`\n// one two three four\n\t * one two three four\n`";
		assert.equal(
			wrapComments(`// one two three four\nconst q = ${text};\n// one two three four\n`, 16),
			`// one two three\n// four\nconst q = ${text};\n// one two three\n// four\n`,
		);
	});

	it("reads a script's body as a script, whatever its tag holds, and no text after a closed tag", () => {
		assert.equal(
			wrapComments("<script a={b < c}>\n// one two three four\n</script>\n", 16, "a.astro"),
			"<script a={b < c}>\n// one two three\n// four\n</script>\n",
		);
		const text = '<script src="x" />\n// one two three four\n<p>a</p>\n';
		assert.equal(wrapComments(text, 16, "a.astro"), text);
	});

	it("leaves a generator method, which starts with a star, as written", () => {
		const method = "class A {\n\t*one(two, three, four) {}\n}\n";
		assert.equal(wrapComments(method, 16), method);
	});

	it("tells comments from code in each part of an Astro component", () => {
		const text = "`\n// one two three four\n`";
		const page = (comment: string, css: string) =>
			[
				"---",
				"interface Props { five: string }",
				comment,
				`const q = ${text};`,
				"---",
				"<p>",
				"* one two three four `",
				"{",
				comment,
				`${text}}`,
				"</p>",
				"<script>",
				comment,
				`const q = ${text};`,
				"</script>",
				"<style>",
				css,
				"</style>",
				"",
			].join("\n");
		assert.equal(
			wrapComments(page("// one two three four", "/* one two three four */"), 16, "a.astro"),
			page("// one two three\n// four", "/*\n * one two three\n * four\n */"),
		);
	});

	it("rewraps a comment in a stylesheet whose code holds a backtick", () => {
		assert.equal(
			wrapComments("a { b: url(c`d) }\n/* one two three four\n */\n", 16, "a.css"),
			"a { b: url(c`d) }\n/* one two three\n * four\n */\n",
		);
	});

	it("breaks a line outside a code span, so the span stays whole", () => {
		assert.equal(wrapComments("// one `a b c d` two\n", 12), "// one\n// `a b c d`\n// two\n");
	});

	it("measures a line as the check does: a tab as 2 columns, a Thai mark as none", () => {
		assert.equal(wrapComments("\t// one two three\n", 16), "\t// one two\n\t// three\n");
		const thai = "// ค้นหาบริการ ค้นหาบริการ\n";
		assert.equal(wrapComments(thai, 22), thai);
		assert.equal(wrapComments(thai, 21), "// ค้นหาบริการ\n// ค้นหาบริการ\n");
	});

	it("leaves a single word and an indented line outside a list as written", () => {
		const long = "// https://example.com/a/long/path\n//\n//   node scripts/wrap-comments.ts\n";
		assert.equal(wrapComments(long, 16), long);
	});
});

describe("the files a rewrap takes", () => {
	const code = ["src/a.astro", "src/b.ts", "scripts/c.mjs"];

	it("takes every file of the code Prettier formats when no path is given", () => {
		assert.deepEqual(givenCode(code, []), code);
	});

	it("takes only the given paths among them, written from the repository root or as ./ paths", () => {
		assert.deepEqual(givenCode(code, ["./src/b.ts", "scripts/c.mjs"]), [
			"src/b.ts",
			"scripts/c.mjs",
		]);
	});

	it("leaves out a given path Prettier does not format here, such as a Markdown file", () => {
		assert.deepEqual(givenCode(code, ["docs/design/DESIGN.md", "src/a.astro"]), ["src/a.astro"]);
	});
});
