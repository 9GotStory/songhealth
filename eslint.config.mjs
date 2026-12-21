// ESLint for Songhealth (#471): typescript-eslint's type-checked recommended rules and
// eslint-plugin-astro's recommended rules, with eslint-config-prettier last so that no rule
// checks what Prettier formats. `npm run lint` reads the whole tree, CI runs it on every pull
// request, and the pre-commit hook lints the staged code files. tsc's noUnusedLocals, Knip and
// jscpd keep what they check: unused names, files, exports and dependencies, and duplicated code.

import { defineConfig } from "eslint/config";
import astro from "eslint-plugin-astro";
import prettier from "eslint-config-prettier";
import tseslint from "typescript-eslint";

export default defineConfig(
	{
		ignores: [
			// Generated output, dependencies' caches and test output (.gitignore lists them too).
			"dist/",
			"build/",
			"coverage/",
			".astro/",
			".vite/",
			".cache/",
			".emdash/",
			"media/",
			".tmp/",
			"tmp/",
			"test-results/",
			"playwright-report/",
			// Records, not maintained code: the documents and the accepted Feature 001 and 002
			// evidence drivers (Knip ignores specs/ for the same reason).
			"docs/",
			"specs/",
			// Local agent integrations, kept out of Git by .git/info/exclude.
			".agents/",
			".claude/",
			".codex/",
			// The accepted T021 fixture route stays unchanged, and tsconfig.json leaves it outside
			// the project, so the type-checked rules cannot read it (#54 retro).
			"tests/browser/fixtures/cms-public-reads.astro",
		],
	},
	tseslint.configs.recommendedTypeChecked,
	{
		languageOptions: {
			parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
		},
	},
	astro.configs.recommended,
	// eslint-plugin-astro reads the frontmatter and expressions with its default parser unless it
	// is given typescript-eslint's. Its parser has no projectService: it warns once a file and reads
	// the nearest tsconfig.json instead, which project: true asks for (astro-eslint-parser 3.2.0
	// lib/index.mjs parseScriptInternal).
	{
		files: ["**/*.astro"],
		languageOptions: {
			parserOptions: {
				parser: tseslint.parser,
				extraFileExtensions: [".astro"],
				projectService: false,
				project: true,
			},
		},
	},
	{
		rules: {
			// node:test's suites and cases return promises that the runner awaits itself.
			"@typescript-eslint/no-floating-promises": [
				"error",
				{
					allowForKnownSafeCalls: [
						{ from: "package", package: "node:test", name: ["describe", "it", "test", "suite"] },
					],
				},
			],
			// tsc's noUnusedLocals (tsconfig.json) reports unused names already.
			"@typescript-eslint/no-unused-vars": "off",
		},
	},
	// In an .astro file, a component imported from another .astro file, and every value taken from
	// its props, is error-typed or `any` to typescript-eslint: TypeScript has no declaration for
	// `*.astro` modules (astro 7.4.14 declares none), and astro-eslint-parser 3.2.0 hands the
	// program the TSX of the file it lints alone (lib/index.mjs, its patched getSourceFile). Only
	// Astro's own tools, which `astro check` runs in `npm run typecheck`, read those imports. So the
	// no-unsafe-* rules are off in .astro files only (#626); unbound-method stays on.
	{
		files: ["**/*.astro"],
		rules: {
			"@typescript-eslint/no-unsafe-argument": "off",
			"@typescript-eslint/no-unsafe-assignment": "off",
			"@typescript-eslint/no-unsafe-call": "off",
			"@typescript-eslint/no-unsafe-member-access": "off",
			"@typescript-eslint/no-unsafe-return": "off",
		},
	},
	prettier,
);
