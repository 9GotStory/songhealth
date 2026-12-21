// The width of comments (#65 retro) and their rewrap (#147 retro). scripts/wrap-comments.ts states
// the rule, counts the columns and rewraps; this suite checks that every comment of the code keeps
// to the rule, in the files .prettierignore lists too (#628), and how the rewrap moves words. It
// also checks that no doc comment of the code Prettier formats opens right where another comment
// block ends (#463 retro).

import assert from "node:assert/strict";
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
