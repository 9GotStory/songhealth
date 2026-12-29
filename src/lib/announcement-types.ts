// Announcements by type, their `announcement_type` terms.
//
// The list (Feature 021 #702; spec #692 "New rules" 2): `/announcements?type=<slug>` narrows it to
// the Announcements that carry one term. The Homepage (#703; "New rules" 1): the current ones stand
// in two groups by their category, the first term they carry, procurement and every other one. An
// Announcement's page (#704; "New rules" 4) shows others of its category at its foot.
//
// The list reads every published Announcement with its terms, since EmDash cannot sort it
// (src/lib/announcements.ts; ADR 0004), so it is narrowed here, and the types its chips offer are
// those the same entries carry, with no read of their own. This module has no runtime import, so
// node:test checks it directly.

/** The query parameter that narrows the Announcements list to one type, by its term's slug. */
export const TYPE_PARAM = "type";

/** The procurement type's slug (seed/seed.json), which every e-GP Announcement has. */
export const PROCUREMENT_TYPE = "procurement";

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

/** The most Announcements a group on the Homepage shows. */
const GROUP_SIZE = 3;

/**
 * The Homepage's two groups of `current`, the current Announcements in the order they came in: the
 * first three whose category is procurement, and the first three of every other category or none.
 * The one the hero shows, by its database id, is left out before they are counted.
 */
export function homepageGroups<E extends Typed & { data: { id: string } }>(
	current: readonly E[],
	featuredId: string | undefined,
): { others: E[]; procurement: E[] } {
	const listed = current.filter(({ data }) => data.id !== featuredId);
	const isProcurement = (entry: E) => typesOf(entry)[0]?.slug === PROCUREMENT_TYPE;
	return {
		others: listed.filter((entry) => !isProcurement(entry)).slice(0, GROUP_SIZE),
		procurement: listed.filter(isProcurement).slice(0, GROUP_SIZE),
	};
}

/** The list's address, narrowed to one type by its slug when given. */
export function announcementListPath(type = ""): string {
	return type === ""
		? ANNOUNCEMENTS_PATH
		: `${ANNOUNCEMENTS_PATH}?${new URLSearchParams({ [TYPE_PARAM]: type })}`;
}

/** The most Announcements an Announcement's page shows at its foot. */
const FOOT_SIZE = 3;

/**
 * The others of its type at the foot of the page of `own`: the first three of `listed`, the
 * published Announcements in the list's order, that carry its category. The page's own, by its
 * database id, is left out before they are counted. One without a type has none.
 */
export function othersOfItsType<E extends Typed & { data: { id: string } }>(
	listed: readonly E[],
	own: E,
): E[] {
	const [category] = typesOf(own);
	if (!category) return [];
	return ofType(listed, category.slug)
		.filter(({ data }) => data.id !== own.data.id)
		.slice(0, FOOT_SIZE);
}
