// Opens a page's pictures in the lightbox (Feature 019 #552; spec #551): a press on a link that
// carries src/lib/media.ts `lightboxData` opens its picture over the page, in place of its file.
// src/components/Lightbox.astro runs it on the pages that have such links. The library and its
// styles (./lightbox-view.ts) load at the first press, so a page costs no more until then.
//
// The link is what works without it (decision 11): where the code does not load, has not come
// within five seconds or cannot run, the press opens the file, so it is never without an answer
// (story 23). A press with Ctrl, Cmd, Shift or Alt stays the browser's own. A middle click is no
// `click` event.
//
// Back closes the lightbox and stays on the page (decision 7), which PhotoSwipe 5.4.4 has nothing
// for: an open lightbox has a history entry of its own, at the page's address. Closing any other
// way goes back over that entry, so the next Back leaves the page as it would have. The entry is
// then ahead, and Forward, a reload or a return from another page can land on it with nothing to
// show (a browser that kept the page whole comes back to the open lightbox), so the page steps off
// it at once.
//
// Where the page's address ends in a fragment, as it does once the skip link was followed, that
// step back also moves the focus to the fragment's target, after its `popstate`. Without an
// animation the lightbox has gone and given its link the focus by then, so the link gets it again
// two frames later (#701 comment 8168702766: Chrome 159 and Chromium 153). While a lightbox still
// fades out the link is inert and this does nothing: ./lightbox-view.ts gives it the focus at the
// end.

/** What marks the lightbox's history entry in its state. */
const ENTRY = "lightbox";

/** How long a press waits for the lightbox's code, in milliseconds, before it opens the file. */
const LONGEST_WAIT = 5_000;

/** The module that shows the lightbox; it fails when the code has not come within LONGEST_WAIT. */
function loadView() {
	return Promise.race([
		import("./lightbox-view"),
		new Promise<never>((_, reject) => setTimeout(reject, LONGEST_WAIT)),
	]);
}

const onEntry = () => Boolean((history.state as Record<string, unknown> | null)?.[ENTRY]);

export function openPicturesInLightbox(): void {
	/** The open lightbox. */
	let shown: { close: () => void } | undefined;
	/** The link that opened it, until the step back over its entry. */
	let opener: HTMLAnchorElement | undefined;
	let loading = false;

	if (onEntry()) history.back();
	window.addEventListener("popstate", () => {
		if (shown) shown.close();
		else if (onEntry()) history.back();
		const link = opener;
		if (!link || onEntry()) return;
		opener = undefined;
		requestAnimationFrame(() => requestAnimationFrame(() => link.focus({ preventScroll: true })));
	});

	document.addEventListener("click", (event) => {
		if (event.defaultPrevented) return;
		if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
		const link = (event.target as Element).closest<HTMLAnchorElement>("a[data-lightbox]");
		if (!link) return;
		event.preventDefault();
		if (loading || shown) return;
		loading = true;
		loadView()
			.then(({ showLightbox }) => {
				shown = showLightbox(link, () => {
					shown = undefined;
					if (onEntry()) history.back();
				});
				opener = link;
				history.pushState({ ...history.state, [ENTRY]: true }, "");
			})
			// Code that did not load, or could not show the picture: the link opens the file.
			.catch(() => location.assign(link.href))
			.finally(() => {
				loading = false;
			});
	});
}
