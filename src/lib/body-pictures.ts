// The pictures at the end of a rich-text body, which a News page shows under "ภาพเพิ่มเติม" (Feature
// 021 #699; Product Owner, 2026-12-28: #699 comment 8145570671, item 1). A News has no field for a
// set of pictures, so staff put them in its body. One between paragraphs belongs to the text beside
// it and stays there. The module imports nothing that needs the runtime, so node:test checks it
// directly.

/** An image block, or a picture of a gallery block, as the Admin editor saves it. */
export interface BodyPicture {
	asset?: {
		_ref?: string;
		url?: string;
		provider?: string;
		meta?: { storageKey?: unknown };
	};
	alt?: string;
	caption?: string;
	width?: number;
	height?: number;
	/** The Admin saves an object; an import can leave the address alone (emdash 1.1.0
	 * src/content/converters/image-link.ts). */
	link?: string | { href?: string };
}

interface Block {
	_type: string;
	children?: unknown;
	images?: unknown;
}

/**
 * Whether a text block shows no words, as the empty paragraph the editor leaves after a picture.
 */
function isEmptyText({ _type, children }: Block): boolean {
	const spans = Array.isArray(children) ? (children as { text?: unknown }[]) : [];
	return (
		_type === "block" &&
		spans.every(({ text }) => text === undefined || (typeof text === "string" && !text.trim()))
	);
}

/** The pictures a block is, or undefined for a block that is none of them. */
function picturesOf(block: Block): BodyPicture[] | undefined {
	if (block._type === "gallery") {
		return Array.isArray(block.images) ? (block.images as BodyPicture[]) : [];
	}
	// A picture staff gave a link leads elsewhere, so it is not one of a set to look at.
	const image = block as BodyPicture;
	const address = typeof image.link === "string" ? image.link : image.link?.href;
	return block._type === "image" && !address?.trim() ? [image] : undefined;
}

/**
 * A body's `text` and the `pictures` of the image and gallery blocks at its end, with no text after
 * them, in their order. Empty paragraphs among them go with them. A body that ends with none keeps
 * every block, unless empty paragraphs are all it has: it then has no text.
 */
export function splitEndPictures<B extends Block>(
	body: readonly B[],
): { text: B[]; pictures: BodyPicture[] } {
	const pictures: BodyPicture[] = [];
	let end = body.length;
	while (end > 0) {
		const block = body[end - 1];
		const own = picturesOf(block);
		if (own === undefined && !isEmptyText(block)) break;
		pictures.unshift(...(own ?? []));
		end -= 1;
	}
	return { text: end === 0 || pictures.length > 0 ? body.slice(0, end) : [...body], pictures };
}
