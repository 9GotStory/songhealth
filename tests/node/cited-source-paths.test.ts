// Source paths cited in code comments (#93 retro).
//
// CODING_STANDARDS "Comments" asks a comment that relies on platform behaviour to name the package,
// its pinned version and the source path, such as `emdash 1.1.0 src/api/schemas/settings.ts`. A
// path that moved or was mistyped still reads as evidence: in #93 a trimmed header cited
// src/relations/, which emdash 1.1.0 does not have, and a helper still named the Office Contact
// settings module by a file name it no longer has. Each path a comment cites must exist in the
// repository, in EmDash, or in an installed package the same comment block names, and a path joined
// to its package, such as @emdash-cms/auth/src/types.ts, in that package. A path found only in an
// installed package comes with that package's version in its comment block or the file's header
// (#175 retro: two joined citations without one reached review). The check reads the files git
// tracks or would track, so it sees a new file before it is staged (#115 retro). A package name
// matches in any case, so "Astro 7.4.14" names astro. An EmDash source path that src/ or scripts/
// cites must also be recorded in docs/agents/emdash-1.1.0.md (#64 retro), whose own paths
// tests/node/package-facts.test.ts checks.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";

import { parseObject, stringAt, stringsAt } from "./json.helpers.ts";

import { HASH_CODE } from "../../scripts/wrap-comments.ts";

const ROOT = new URL("../../", import.meta.url);

/** How a path of an installed package is written, for a failure's message (#716 retro). */
const ACCEPTED =
	"A package's file is cited as `<package> <version> dist/<file>`, the package and its version on the path's line or beside it in the same comment.";

/** A cited source path: relative, under src/, dist/ or lib/, with a code file's extension. */
const CITED_PATH =
	/(?<![\w./@-])((?:src|dist|lib)\/[\w.[\]/-]+?\.(?:ts|tsx|mts|js|mjs|astro))(?![\w/-])/g;

/**
 * A cited path joined to the package it is in, such as `@emdash-cms/auth/src/types.ts`, perhaps
 * after `node_modules/`: the package, then the path inside it.
 */
const JOINED_PATH =
	/(?<![\w./@-])(?:node_modules\/)?((?:@[\w.-]+\/)?[a-z][\w.-]*)\/((?:src|dist|lib)\/[\w.[\]/-]+?\.(?:ts|tsx|mts|js|mjs|astro))(?![\w/-])/g;

/** A comment line that ends in the folder part of a cited path, such as `(src/components/`. */
const SPLIT_PATH = /(?<![\w./@-])\(?(?:src|dist|lib)\/[\w.[\]/-]*\/$/;

/** A word that may name a package, such as `playwright-core` or `@emdash-cms/admin`. */
const PACKAGE_NAME = /(?:@[\w.-]+\/)?[\w.-]+/g;

/**
 * The code files git tracks or would track, outside the Feature 001 and 002 records in specs/, and
 * the files whose comments start with `#`: the shell scripts, hooks, PowerShell and the site file
 * for Caddy (#458 retro: the site file's platform claims reached review without their versions).
 */
function codeFiles(): string[] {
	return execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
		cwd: ROOT,
		encoding: "utf8",
	})
		.split("\0")
		.filter(
			(file) =>
				(/\.(?:ts|tsx|mts|js|mjs|astro)$/.test(file) || HASH_CODE.test(file)) &&
				!file.startsWith("specs/"),
		);
}

/** A comment line: once trimmed, it starts with //, /* or *, or in `file` of HASH_CODE with #. */
function isComment(line: string, file: string): boolean {
	const text = line.trimStart();
	if (HASH_CODE.test(file)) return text.startsWith("#") && !text.startsWith("#!");
	return text.startsWith("//") || text.startsWith("/*") || text.startsWith("*");
}

/** The installed packages a comment line names, in any case: "Astro 7.4.14" names `astro`. */
function namedPackages(line: string): string[] {
	return [...line.matchAll(PACKAGE_NAME)]
		.map(([name]) => `node_modules/${name.toLowerCase()}/`)
		.filter((root) => existsSync(new URL(`${root}package.json`, ROOT)));
}

/** A comment block's words, without its comment markers and line breaks. */
function prose(block: string[]): string {
	return block
		.map((line) => line.trimStart().replace(/^(?:\/\/|\/\*+|\*\/?|#)/, ""))
		.join(" ")
		.replace(/\s+/g, " ");
}

/**
 * Every cited path, as `file:line path`, with the roots it may resolve against (the repository,
 * EmDash, and the installed packages named so far in its comment block) and its context: the words
 * of its comment block and of its file's first comment block, the header.
 */
async function citedPaths(): Promise<
	Array<{ at: string; path: string; roots: string[]; context: string }>
> {
	const cited: Array<{ at: string; path: string; roots: string[]; context: string }> = [];
	for (const file of codeFiles()) {
		const lines = (await readFile(new URL(file, ROOT), "utf8")).split("\n");
		let blockPackages = new Set<string>();
		let block: string[] = [];
		let header: string | undefined;
		const inBlock: Array<{ at: string; path: string; roots: string[] }> = [];
		const endBlock = () => {
			if (block.length > 0) header ??= prose(block);
			const context = `${prose(block)} ${header ?? ""}`;
			for (const path of inBlock.splice(0)) cited.push({ ...path, context });
			block = [];
			blockPackages = new Set();
		};
		lines.forEach((line, index) => {
			if (!isComment(line, file)) {
				endBlock();
				return;
			}
			block.push(line);
			for (const root of namedPackages(line)) blockPackages.add(root);
			const roots = ["", "node_modules/emdash/", ...blockPackages];
			for (const [, path] of line.matchAll(CITED_PATH)) {
				inBlock.push({ at: `${file}:${index + 1}`, path, roots });
			}
			// A scoped name is always a package; an unscoped one, such as the first folder of a
			// repository path, is one only when it is installed.
			for (const [, name, path] of line.matchAll(JOINED_PATH)) {
				const root = `node_modules/${name}/`;
				if (name.startsWith("@") || existsSync(new URL(`${root}package.json`, ROOT))) {
					inBlock.push({ at: `${file}:${index + 1}`, path, roots: [root] });
				}
			}
		});
		endBlock();
	}
	return cited;
}

/** The installed packages `path` resolves in among its roots, none when the repository has it. */
function packagesHolding({ path, roots }: { path: string; roots: string[] }): string[] {
	const holders = roots.filter((root) => existsSync(new URL(root + path, ROOT)));
	return holders.includes("") ? [] : holders;
}

/** Whether `path` resolves only under EmDash among its roots. */
function onlyInEmDash(cited: { path: string; roots: string[] }): boolean {
	const holders = packagesHolding(cited);
	return holders.length > 0 && holders.every((root) => root === "node_modules/emdash/");
}

/** The version of the installed package at `root`, such as `1.1.0`. */
async function versionAt(root: string): Promise<string> {
	return stringAt(
		parseObject(await readFile(new URL(`${root}package.json`, ROOT), "utf8")),
		"version",
	);
}

describe("cited source paths", () => {
	it("are found in the code comments", async () => {
		const cited = await citedPaths();
		assert.ok(cited.some(({ path }) => path === "src/loader.ts"));
		assert.ok(cited.some(({ at }) => at.startsWith("deploy/caddy/songhealth.caddy:")));
	});

	it("stay whole on one comment line", async () => {
		// A path broken at a slash, "(src/components/" with "InnerHero.astro)" on the next line,
		// matches no cited path, so the checks below never see it (#345 retro). A comment line that
		// ends in such a folder, with the next line a comment, keeps the whole path on one line.
		const broken: string[] = [];
		for (const file of codeFiles()) {
			const lines = (await readFile(new URL(file, ROOT), "utf8")).split("\n");
			lines.forEach((line, index) => {
				const next = lines[index + 1];
				if (
					isComment(line, file) &&
					next !== undefined &&
					isComment(next, file) &&
					SPLIT_PATH.test(line)
				) {
					broken.push(`${file}:${index + 1}`);
				}
			});
		}
		assert.deepEqual(broken, []);
	});

	it("exist in the repository, in EmDash, or in the package the line names", async () => {
		const missing = (await citedPaths())
			.filter(({ path, roots }) => !roots.some((root) => existsSync(new URL(root + path, ROOT))))
			.map(({ at, path }) => `${at} ${path}`);
		// dist/ is the build's output, so a new worktree has none until it builds (#459 retro).
		const unbuilt = !existsSync(new URL("dist/", ROOT));
		assert.deepEqual(
			missing,
			[],
			unbuilt
				? "dist/ is the build's output: run `npm run build:check` first"
				: `each cited path exists. ${ACCEPTED}`,
		);
	});

	it("found only in EmDash are recorded in docs/agents/emdash-1.1.0.md, for the site's code", async () => {
		// CLAUDE.md asks for each EmDash fact the code relies on to be added to the facts file with
		// its source path, so a new EmDash version has one list to verify again (#64 retro). The
		// check covers EmDash's own source, src/, as src/, scripts/ and deploy/ cite it: the code the
		// site and its operations run. A test cites the platform to explain what it checks, and an
		// accepted Feature 001 or 002 file's claims, such as a bundle name under EmDash's dist/, are
		// checked again when a change touches it (CODING_STANDARDS "Comments").
		const facts = await readFile(new URL("docs/agents/emdash-1.1.0.md", ROOT), "utf8");
		const unrecorded = (await citedPaths())
			.filter(({ at, path }) => /^(?:src|scripts|deploy)\//.test(at) && path.startsWith("src/"))
			.filter(onlyInEmDash)
			.filter(({ path }) => !facts.includes(path))
			.map(({ at, path }) => `${at} ${path}`);
		assert.deepEqual(unrecorded, []);
	});

	it("found only in EmDash come with EmDash's pinned version in their comment or the file's header", async () => {
		// CODING_STANDARDS "Comments": a comment that relies on platform behaviour names the package,
		// its pinned version and the source path (#66 retro). A file whose header states the version
		// it relies on, as "Platform behaviour relied on (emdash 1.1.0)" does, covers its comments.
		const pinned = stringsAt(
			parseObject(await readFile(new URL("package.json", ROOT), "utf8")),
			"dependencies",
		).emdash;
		const unnamed = (await citedPaths())
			.filter(onlyInEmDash)
			.filter(({ context }) => !context.toLowerCase().includes(`emdash ${pinned}`))
			.map(({ at, path }) => `${at} ${path}`);
		assert.deepEqual(unnamed, []);
	});

	it("found only in another installed package come with its version in their comment or the file's header", async () => {
		// The same rule for every other package, such as `@emdash-cms/admin 1.1.0 dist/index.js` or
		// `@emdash-cms/auth/src/types.ts` in a block that says 1.1.0 (#175 retro).
		const unnamed: string[] = [];
		for (const cited of await citedPaths()) {
			const holders = packagesHolding(cited);
			if (holders.length === 0 || onlyInEmDash(cited)) continue;
			const versions = await Promise.all(holders.map(versionAt));
			if (!versions.some((version) => cited.context.includes(version))) {
				unnamed.push(`${cited.at} ${cited.path}`);
			}
		}
		assert.deepEqual(unnamed, [], ACCEPTED);
	});
});
