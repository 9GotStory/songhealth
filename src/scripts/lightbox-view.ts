// The lightbox itself (Feature 019 #552; spec #551): PhotoSwipe 5.4.4 with the website's names,
// icons and look (src/styles/lightbox.css). ./lightbox.ts loads it when a picture is first opened.
//
// The library does the opening, the zoom, the gestures and the arrow keys. What is added here is
// what it lacks or does otherwise, each read in photoswipe 5.4.4 src/js:
// - its dialog has no name, and names its parts "carousel" and "slide" in English
//   (photoswipe.js `_createMainStructure`, main-scroll.js `appendHolders`);
// - the page behind stays within reach, so it is inert while the lightbox is open;
// - with `loop` on, two pictures go round although it draws them as a row with ends
//   (photoswipe.js `getLoopedIndex`, `canLoop`), so `loop` is off for two;
// - its zoom key is the letter z (keyboard.js), which a Thai layout types as another letter;
// - it holds back the arrow keys and the wheel from scrolling the page behind, but not the other
//   keys that scroll (keyboard.js, scroll-wheel.js);
// - a tap beside the controls hides them (`tapAction`), where a tap on the ground closes it and one
//   on the picture does nothing (decisions 7 and 9);
// - its zoom button follows the zoom level's number alone (ui/ui.js `_onZoomPanUpdate`), so it can
//   stay on a picture that has nothing to zoom, such as one that failed to load;
// - it names no state on its zoom button, which a screen reader then cannot tell;
// - a zoomed picture's top stops at the window's, under the controls (pan-bounds.js);
// - it ignores a close while it opens (photoswipe.js `close`), where Back, Escape and the close
//   button must still close it;
// - it fetches a failed picture again when it is come to, but leaves the message in its place when
//   that works, and puts nothing there when another shows by then (content.js `activate`, `append`,
//   `onLoaded`);
// - it trusts the size it is given, where a photo taken with the phone turned can have its width
//   and height swapped (decision 10).

import PhotoSwipe, { type SlideData } from "photoswipe";

import styles from "../styles/lightbox.css?inline";

// The module brings its styles itself: the build would link a stylesheet it imports from every page
// of the route, with a picture or without (scripts/built-styles/plan.ts says where Astro does).
document.head.append(Object.assign(document.createElement("style"), { textContent: styles }));

/**
 * The room over a zoomed picture's top, in px, for the controls and their gaps (DESIGN.md §9.13).
 */
const CONTROLS_ROOM = 64;

/**
 * A point so far up and left that a zoom held there ends at the picture's top left corner, where
 * the library stops it (slide/pan-bounds.js `correctPan`).
 */
const TOP_LEFT = { x: -1e6, y: -1e6 };

/** The keys that scroll a page, besides the arrow keys. */
const SCROLL_KEYS = ["PageUp", "PageDown", "Home", "End", " "];

type Slide = NonNullable<PhotoSwipe["currSlide"]>;

/** The icon src/components/Lightbox.astro holds under `name`, or its two for the zoom button. */
function iconOf(name: string): string {
	const icons = document.querySelector<HTMLTemplateElement>("template[data-lightbox-icons]");
	return [...(icons?.content.querySelectorAll(`[data-icon="${name}"]`) ?? [])]
		.map((icon) => icon.outerHTML)
		.join("");
}

/** The picture `link` opens, under the name it has on the page. */
function pictureOf(link: HTMLAnchorElement): SlideData {
	return {
		src: link.href,
		width: Number(link.dataset.width),
		height: Number(link.dataset.height),
		alt: link.querySelector("img")?.alt ?? "",
	};
}

/**
 * Give `slide` its file's own size once the browser has read it, upright as the browser shows it.
 * Returns whether that changed the size.
 */
function takeFileSize(slide: Slide): boolean {
	const { content } = slide;
	const image = content.element;
	if (!(image instanceof HTMLImageElement) || image.naturalWidth === 0) return false;
	if (image.naturalWidth === slide.width && image.naturalHeight === slide.height) return false;
	slide.width = content.width = image.naturalWidth;
	slide.height = content.height = image.naturalHeight;
	return true;
}

/** The message in place of `slide`'s picture, which stays while the picture is fetched again. */
const messageOf = (slide: Slide) => slide.container.querySelector(".pswp__error-msg-container");

/**
 * Whether the zoom button does something on `slide`: the library's own test, with its 0.01
 * (ui/ui.js `_onZoomPanUpdate`), on a picture that is there.
 */
function canZoom(slide: Slide): boolean {
	const { initial, secondary } = slide.zoomLevels;
	return slide.isZoomable() && !messageOf(slide) && secondary - initial >= 0.01;
}

/**
 * Open the picture of `link` with the rest of its set, the page's links with the same
 * `data-lightbox`, in the page's order. `onClose` runs as it starts to close, whichever way.
 */
export function showLightbox(link: HTMLAnchorElement, onClose: () => void): { close: () => void } {
	const set = [...document.querySelectorAll<HTMLAnchorElement>("a[data-lightbox]")].filter(
		({ dataset }) => dataset.lightbox === link.dataset.lightbox,
	);
	const pswp = new PhotoSwipe({
		dataSource: set.map(pictureOf),
		index: set.indexOf(link),
		loop: set.length > 2,
		bgOpacity: 0.95,
		showHideAnimationType: "fade",
		preloaderDelay: 500,
		pinchToClose: false,
		returnFocus: false,
		imageClickAction: "zoom",
		tapAction: (_point, { target }) => {
			if ((target as Element).matches(".pswp__item, .pswp__zoom-wrap")) pswp.close();
		},
		closeTitle: "ปิด",
		zoomTitle: "ซูมภาพ",
		arrowPrevTitle: "ภาพก่อนหน้า",
		arrowNextTitle: "ภาพถัดไป",
		errorMsg: "ไม่สามารถแสดงภาพนี้ได้",
		closeSVG: iconOf("close"),
		zoomSVG: iconOf("zoom"),
		arrowPrevSVG: iconOf("previous"),
		arrowNextSVG: iconOf("next"),
		// The library reads this one as the others, and its types leave it out (ui/ui-element.js).
		...{ preloaderSVG: iconOf("loading") },
	});

	// The zoom button and the Z key, which name no point, start a Post page's One Page at its heading
	// (DESIGN.md §9.13; #552 comment 7727395557 P4). The library's own zooms at the window's middle
	// (ui/button-zoom.js, keyboard.js, slide/slide.js `calculateZoomToPanOffset`).
	pswp.toggleZoom = () => {
		const slide = pswp.currSlide;
		const isOnePage = slide && link.dataset.lightbox === "picture" && slide.height > slide.width;
		slide?.toggleZoom(isOnePage ? TOP_LEFT : undefined);
	};

	/** What lay behind the lightbox and could take the focus. */
	let behind: HTMLElement[] = [];

	// The first event once the dialog is in the page, before it takes the focus.
	pswp.on("firstUpdate", () => {
		const dialog = pswp.element!;
		dialog.setAttribute("aria-label", "ดูภาพ");
		dialog.setAttribute("aria-modal", "true");
		for (const part of dialog.querySelectorAll("[aria-roledescription]")) {
			part.removeAttribute("aria-roledescription");
		}
		dialog.querySelector(".pswp__counter")?.setAttribute("aria-live", "polite");
		behind = [...document.body.children].filter(
			(part): part is HTMLElement => part instanceof HTMLElement && part !== dialog && !part.inert,
		);
		for (const part of behind) part.inert = true;
	});
	pswp.addFilter("contentErrorElement", (message) => {
		message.setAttribute("role", "alert");
		return message;
	});

	// A neighbour can have loaded before it gets its slide, so both moments are read.
	pswp.on("slideInit", ({ slide }) => void takeFileSize(slide));
	pswp.on("loadComplete", ({ slide, content, isError }) => {
		if (isError) return;
		const resized = takeFileSize(slide);
		const message = messageOf(slide);
		if (message) {
			message.remove();
			content.isAttached = false;
			content.append();
		}
		if (!resized && !message) return;
		slide.currZoomLevel = slide.zoomLevels.initial;
		slide.resize();
		slide.updateContentSize(true);
	});

	// The library keeps a picture for a while after its slide is gone, still tied to that slide
	// (slide/slide.js `destroy`). Untied, one that loads meanwhile waits for its next slide.
	pswp.on("slideDestroy", ({ slide }) => {
		if (slide.content.slide === slide) slide.content.slide = undefined;
	});

	pswp.on("calcBounds", ({ slide: { bounds } }) => {
		if (bounds.min.y > bounds.max.y) bounds.min.y += CONTROLS_ROOM;
	});

	pswp.on("keydown", (event) => {
		const key = event.originalEvent;
		// The space bar presses the button that has the focus.
		const presses = key.key === " " && (key.target as Element).matches("button");
		if (SCROLL_KEYS.includes(key.key) && !presses) key.preventDefault();
		if (key.code !== "KeyZ" || key.ctrlKey || key.metaKey || key.altKey) return;
		event.preventDefault();
		if (!key.repeat) pswp.toggleZoom();
	});

	pswp.on("close", onClose);
	pswp.on("destroy", () => {
		for (const part of behind) part.inert = false;
		link.focus({ preventScroll: true });
	});

	pswp.init();
	const dialog = pswp.element!;
	dialog.focus();

	const zoomButton = dialog.querySelector(".pswp__button--zoom")!;
	const sayZoom = () =>
		zoomButton.setAttribute("aria-pressed", String(dialog.classList.contains("pswp--zoomed-in")));
	const followPicture = () => {
		const slide = pswp.currSlide;
		if (!slide) return;
		const zoomable = canZoom(slide);
		dialog.classList.toggle("pswp--zoom-allowed", zoomable);
		dialog.classList.toggle(
			"pswp--zoomed-in",
			zoomable && slide.currZoomLevel > slide.zoomLevels.initial,
		);
		sayZoom();
		// A button that has just gone, at an end of two pictures or on one with nothing to zoom, hands
		// the focus on.
		const focused = document.activeElement;
		if (focused && dialog.contains(focused) && focused.getClientRects().length > 0) return;
		const arrow = focused?.matches(".pswp__button--arrow")
			? dialog.querySelector<HTMLElement>(".pswp__button--arrow:enabled")
			: null;
		(arrow ?? dialog).focus();
	};
	for (const event of ["change", "loadComplete", "resize"] as const) pswp.on(event, followPicture);
	followPicture();
	// After the library's own, which follows the zoom level with the class.
	pswp.on("zoomPanUpdate", sayZoom);

	let closeOnceOpen = false;
	const close = () => {
		if (pswp.opener.isOpen) pswp.close();
		else closeOnceOpen = true;
	};
	dialog.addEventListener("click", ({ target }) => {
		if ((target as Element).closest(".pswp__button--close")) close();
	});
	dialog.addEventListener("keydown", ({ key }) => {
		if (key === "Escape") close();
	});
	pswp.on("openingAnimationEnd", () => {
		if (closeOnceOpen) pswp.close();
	});
	return { close };
}
