// The first page of a list whose newest item stands in the hero's card, apart from the others: the
// News lists' (Feature 021 #698; spec #692 "News and Health News") and the Activities' (#701;
// "Activities"; docs/design/DESIGN.md §7.9).

/** Where a list's page stands: its number, from 1, and whether a Health Topic narrows it. */
export interface ListPage {
	page: number;
	narrowed: boolean;
}

/**
 * The newest of a list's `entries`, for the hero's card, and the others in their order. A
 * later page, a list narrowed by a Health Topic and a page with no entry have none apart.
 */
export function newestApart<Entry>(
	entries: Entry[],
	{ page, narrowed }: ListPage,
): { newest: Entry | undefined; others: Entry[] } {
	if (page > 1 || narrowed) return { newest: undefined, others: entries };
	const [newest, ...others] = entries;
	return { newest, others };
}
