// EmDash's types for `Astro.locals` (emdash 1.1.0 locals.d.ts), which its generated
// emdash-env.d.ts references on a dev server; the repository does not keep that generated file.
/// <reference types="emdash/locals" />

// Every .astro module, as ESLint's type-checked rules see one: typescript-eslint reads an .astro
// file through astro-eslint-parser 3.2.0, which gives the program the TSX of the file it lints
// alone (lib/index.mjs, its patched getSourceFile), and astro 7.4.14 declares no `*.astro` module,
// so a component imported from another .astro file would be `any`. Here its props and result are
// `unknown` instead, so the no-unsafe-* rules check the frontmatter that uses it (Product Owner,
// #626 comment 7898775992). `astro check` resolves each import to its file and keeps the real
// types.
declare module "*.astro" {
	const Component: (props: Record<string, unknown>) => unknown;
	export default Component;
}
