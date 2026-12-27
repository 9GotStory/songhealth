// What scripts/remove-synthetic.ts removes, from what it read of the runtime.

/** Where an item is kept, by the names its native routes take. */
export type Place =
	| { kind: "entry"; collection: string; id: string; inTrash: boolean }
	| { kind: "term"; taxonomy: string; slug: string }
	| { kind: "media"; id: string };

/**
 * An item of the runtime: its own name (an entry's or a term's slug, a file's name), and its JSON.
 */
export interface LeftItem {
	place: Place;
	name: string;
	text: string;
}

/** Entries go first: they use the terms and the pictures. */
const ORDER = { entry: 0, term: 1, media: 2 } as const;

/**
 * The items a suite made, whose own name starts with `mark`, in the order they are removed; and the
 * others that hold the mark, such as a demo entry a test had changed, for a person to look at.
 */
export function sortLeft(
	items: readonly LeftItem[],
	mark: string,
): { remove: LeftItem[]; look: LeftItem[] } {
	const marked = items.filter(({ text }) => text.includes(mark));
	const isOwn = ({ name }: LeftItem) => name.startsWith(mark);
	return {
		remove: marked
			.filter(isOwn)
			.sort((one, other) => ORDER[one.place.kind] - ORDER[other.place.kind]),
		look: marked.filter((item) => !isOwn(item)),
	};
}
