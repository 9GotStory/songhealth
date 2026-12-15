// What a citizen meets of the lightbox, for the suites of its two places: an Activity's photos
// (public-activity-photos.spec.ts) and a Post page's picture (public-posts.spec.ts) (Feature 019
// #552; spec #551 "Testing Decisions"). The parts are found by the names decision 14 gives them,
// never by the library's classes.

import type { Locator, Page } from "@playwright/test";

import { boxOf, expect } from "./public.helpers";

/** What the lightbox shows in place of a picture that fails to load (#551 decision 12). */
export const PICTURE_FAILED = "ไม่สามารถแสดงภาพนี้ได้";

/** The lightbox and its parts, whether or not it is open. */
export function lightboxOf(page: Page) {
	const dialog = page.getByRole("dialog", { name: "ดูภาพ", exact: true });
	const button = (name: string) => dialog.getByRole("button", { name, exact: true });
	return {
		dialog,
		/** The picture that shows; the neighbours are hidden from assistive technology. */
		picture: dialog.getByRole("img"),
		close: button("ปิด"),
		zoom: button("ซูมภาพ"),
		previous: button("ภาพก่อนหน้า"),
		next: button("ภาพถัดไป"),
		/** The counter, such as "3 / 12"; none for a picture that opens alone. */
		counter: dialog.getByText(/^\s*\d+ \/ \d+\s*$/),
	};
}

/**
 * Wait until `picture` is loaded and stands still, and give its box. A picture takes its place
 * from its file's own size once it has loaded.
 */
export async function settledBox(picture: Locator, label: string) {
	await expect
		.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth), {
			message: `${label} has loaded`,
		})
		.toBeGreaterThan(0);
	let box = await boxOf(picture, label);
	await expect
		.poll(
			async () => {
				const before = box;
				box = await boxOf(picture, label);
				return JSON.stringify(before) === JSON.stringify(box);
			},
			{ message: `${label} stands still`, intervals: [100] },
		)
		.toBe(true);
	return box;
}

/** A point on the ground beside `picture`, inside the window and on no control. */
export async function groundBeside(page: Page, picture: Locator) {
	const box = await settledBox(picture, "the picture");
	const { width, height } = page.viewportSize()!;
	const point =
		box.x > 120
			? { x: 100, y: height * 0.8 }
			: { x: width / 2, y: (box.y + box.height + height) / 2 };
	expect(
		point.x < box.x || point.y > box.y + box.height,
		"the point lies beside the picture, not on it",
	).toBe(true);
	return point;
}

/** The addresses of the requests `page` makes from now on, in order. */
export function requestsOf(page: Page): string[] {
	const urls: string[] = [];
	page.on("request", (request) => urls.push(request.url()));
	return urls;
}

/** Whether `url` is of the lightbox at all: the script that opens it, its module or the library. */
export const isLightboxCode = (url: string) => /photoswipe|lightbox/i.test(new URL(url).pathname);

/** Whether `url` is of the library or of the module that opens it. */
export const isLibrary = (url: string) => /photoswipe|lightbox-view/i.test(new URL(url).pathname);

/** Where the page stands: how far it is scrolled, its address, and the file its focus links to. */
export function standing(page: Page) {
	return page.evaluate(() => ({
		scrolled: Math.round(window.scrollY),
		address: location.pathname,
		focused: document.activeElement?.getAttribute("href") ?? document.activeElement?.tagName,
	}));
}
