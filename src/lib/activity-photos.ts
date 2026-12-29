// The photographs of an Activity's page, its gallery field (Feature 006 #148; Feature 021 #701),
// as the page can show them.
//
// A photograph whose media item was deleted in Admin is left out and not counted
// (src/lib/media.ts). Each takes its alt text from the media library, as EmDash saves an image
// inside a repeater the way it saves an image field (emdash 1.1.0 src/emdash-runtime.ts, the
// repeater sub-field normalisation), and the alt text names its link. One without alt text is named
// by its caption, else by its place, "ภาพที่ N", so no link goes without a name (WCAG 2.2 SC 2.4.4
// and 4.1.2; Product Owner, 2026-11-05: #148 comment 6649367649).
import type { ActivityData } from "./activities";
import { availableMedia, mediaFileHref, type MediaRuntime } from "./media";

/** The photographs of `gallery` whose files can be served, in their order. */
export async function activityPhotos(
	gallery: ActivityData["gallery"],
	runtime: MediaRuntime | undefined,
) {
	const shown = await Promise.all(
		(gallery ?? []).map(async ({ image, caption }) => {
			const available = await availableMedia(image, runtime);
			const href = available && mediaFileHref(available, runtime);
			return available && href ? { image: available, href, caption } : undefined;
		}),
	);
	return shown
		.filter((photo) => photo !== undefined)
		.map((photo, index) => ({
			...photo,
			alt: photo.image.alt || photo.caption || `ภาพที่ ${index + 1}`,
		}));
}

export type ActivityPhoto = Awaited<ReturnType<typeof activityPhotos>>[number];
