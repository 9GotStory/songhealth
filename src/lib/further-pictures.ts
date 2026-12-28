// The pictures under "ภาพเพิ่มเติม" on a News item's page (Feature 021 #699), as the page can show
// them: those src/lib/body-pictures.ts takes from the end of the News' body, each with its file's
// address, its name and its size.
//
// A picture whose stored file cannot be served is left out (src/lib/media.ts). A body's image block
// often has no size, which the lightbox needs, and keeps the alt text of the day it was picked, so
// both are read from the media library where the block lacks them (emdash 1.1.0
// src/api/handlers/media.ts handleMediaGet; docs/agents/emdash-1.1.0.md "Media").
import { handleMediaGet, type MediaValue } from "emdash";
import { getDb } from "emdash/runtime";
import type { BodyPicture } from "./body-pictures";
import { availableMedia, bodyImageMedia, mediaFileHref, type MediaRuntime } from "./media";

export interface FurtherPicture {
	/** The picture, with its size where the block or the library has one. */
	image: MediaValue;
	/** The address of its file, as it was uploaded. */
	href: string | undefined;
	/** Its name: its alt text, else the library's, else its caption, else its place. */
	alt: string;
	caption: string | undefined;
}

/** What the media library holds of a picture, or nothing for one it does not know. */
async function libraryItem(id: string | undefined) {
	const read = id ? await handleMediaGet(await getDb(), id) : undefined;
	return read?.success ? read.data.item : undefined;
}

/** The pictures whose files can be served, in their order. */
export async function furtherPictures(
	pictures: readonly BodyPicture[],
	runtime: MediaRuntime | undefined,
): Promise<FurtherPicture[]> {
	const shown = await Promise.all(
		pictures.map(async (picture) => {
			const media = await availableMedia(bodyImageMedia(picture), runtime);
			if (!media) return undefined;
			const sized = picture.width && picture.height;
			const item = sized && picture.alt ? undefined : await libraryItem(picture.asset?._ref);
			const { width, height } = sized ? picture : { width: item?.width, height: item?.height };
			return {
				image: { ...media, ...(width && height ? { width, height } : {}) },
				href: mediaFileHref(media, runtime),
				alt: picture.alt || item?.alt || picture.caption || "",
				caption: picture.caption || undefined,
			};
		}),
	);
	return shown
		.filter((picture) => picture !== undefined)
		.map((picture, index) => ({ ...picture, alt: picture.alt || `ภาพที่ ${index + 1}` }));
}
