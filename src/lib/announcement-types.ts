// The Announcements list by type (Feature 021 #702; spec #692 "New rules" 2):
// `/announcements?type=<slug>` narrows the list to the Announcements that carry one
// `announcement_type` term.
//
// The list reads every published Announcement with its terms, since EmDash cannot sort it
// (src/lib/announcements.ts; ADR 0004), so it is narrowed here, and the types its chips offer are
// those the same entries carry, with no read of their own. This module has no runtime import, so
// node:test checks it directly.

/** The query parameter that narrows the Announcements list to one type, by its term's slug. */
export const TYPE_PARAM = "type";

/** The Announcements list's address. */
export const ANNOUNCEMENTS_PATH = "/announcements";

/** An `announcement_type` term, as far as the list reads it. */
export interface AnnouncementType {
	slug: string;
	label: string;
}

/** An entry with its terms by taxonomy name, as the query functions hydrate them. */
interface Typed {
	data: { terms?: Record<string, AnnouncementType[]> };
}

const typesOf = ({ data }: Typed): AnnouncementType[] => data.terms?.announcement_type ?? [];

/** The type a `?type=` value names, or "" for the whole list: none given, or spaces alone. */
export function namedType(value: string | null): string {
	return value?.trim() ?? "";
}

/** The entries that carry `type`, in the order they came in; every entry when `type` is "". */
export function ofType<E extends Typed>(entries: readonly E[], type: string): E[] {
	return entries.filter((entry) => type === "" || typesOf(entry).some(({ slug }) => slug === type));
}

/** The types that at least one of `entries` carries, each once, by label in Thai order. */
export function offeredTypes(entries: readonly Typed[]): AnnouncementType[] {
	const labels = new Map(entries.flatMap(typesOf).map(({ slug, label }) => [slug, label]));
	return [...labels]
		.map(([slug, label]) => ({ slug, label }))
		.sort((a, b) => a.label.localeCompare(b.label, "th"));
}

/** The list's address, narrowed to one type by its slug when given. */
export function announcementListPath(type = ""): string {
	return type === ""
		? ANNOUNCEMENTS_PATH
		: `${ANNOUNCEMENTS_PATH}?${new URLSearchParams({ [TYPE_PARAM]: type })}`;
}
