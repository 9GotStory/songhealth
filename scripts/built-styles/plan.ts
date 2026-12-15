// What scripts/check-built-styles.ts reads in a built stylesheet (#249 retro). No runtime import,
// so tests/node/built-styles.test.ts loads it with plain node.
//
// The build's minifier, lightningcss 1.33.0, folded `animation-timeline` into the `animation`
// shorthand, and Chromium 153 drops such a declaration whole: the Homepage's reveal would have
// been gone from a built page while every browser suite passed, since the development runtime
// serves the stylesheet unminified (docs/design/DESIGN.md §8.12).

/**
 * Whether `css` holds the lightbox's styles. The build links the stylesheet of a module a page
 * loads later from every page of that route, with a picture or without (astro 7.3.5
 * dist/core/build/plugins/plugin-css.js, which follows `dynamicImporters`; #552), so
 * src/scripts/lightbox-view.ts carries them itself and no built stylesheet has them. The browser
 * suites cannot see this either: the development runtime links no such stylesheet.
 */
export const holdsLightbox = (css: string): boolean => /\.pswp\b/.test(css);

/**
 * Each `animation` shorthand in `css` that names a scroll or view timeline, which browsers drop.
 */
export function droppedAnimations(css: string): string[] {
	return [...css.matchAll(/(?<![-\w])animation\s*:\s*([^;}]*)/g)]
		.map(([, value]) => value!.trim())
		.filter((value) => /\b(?:view|scroll)\(/.test(value))
		.map((value) => `animation: ${value}`);
}

/**
 * Whether `css` gives the Homepage's reveal its view timeline: undefined where the stylesheet has
 * no reveal at all.
 */
export function revealHasTimeline(css: string): boolean | undefined {
	const rule = /\.scroll-reveal\s*\{([^}]*)\}/.exec(css)?.[1];
	return rule === undefined ? undefined : /animation-timeline\s*:\s*view\(\)/.test(rule);
}

/**
 * Whether `css` ends the reveal of a part that holds the keyboard's focus, and of that alone: with
 * `:focus-within` a press ends it too and moves the link under the press (#555).
 */
export function revealShowsFocus(css: string): boolean {
	return (
		/\.scroll-reveal:has\(:focus-visible\)\s*\{\s*animation-name\s*:\s*none\b/.test(css) &&
		!/\.scroll-reveal:focus-within\b/.test(css)
	);
}
