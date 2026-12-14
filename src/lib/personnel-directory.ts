// The Leadership and Personnel rules (Feature 003 #61; spec #51 "Public reads" (About), `03` §5,
// GLOSSARY Personnel and Leadership).
//
// Personnel is the office's public directory, and Leadership is a view of it, not another kind of
// record. Only a person with `public_visible` set appears; off or unset, they appear nowhere. The
// rules filter in code: EmDash binds a boolean `where` value, but its `WhereValue` type admits only
// strings (emdash 1.1.0 src/loader.ts bindableFilterValue, WhereValue), and the pages read every
// published Personnel entry either way. The module has no import, so node:test checks it directly;
// src/lib/personnel.ts reads through EmDash and uses it.

/** The fields of a Personnel entry the rules read (seed/seed.json). */
export interface DirectoryData {
	/** The display name. */
	title: string;
	prefix?: string | null;
	organizational_unit?: string | null;
	public_visible?: boolean | null;
	/** The person's Leadership order, 1 first; empty when they are not Leadership. */
	leadership_order?: number | null;
}

/** Personnel in one organizational unit, its leaders first, then by name. */
export interface UnitGroup<E> {
	/** The unit's name, or undefined for the Personnel whose unit is not set. */
	unit: string | undefined;
	people: E[];
}

/** Thai collation, for names and units. Node 26.13.0 ships full ICU data. */
const THAI = new Intl.Collator("th");

/** Whether the person may appear on the public site. */
function isVisible(data: DirectoryData): boolean {
	return data.public_visible === true;
}

/** The person's Leadership order, or undefined when they are not Leadership. */
function orderOf(data: DirectoryData): number | undefined {
	const order = data.leadership_order;
	return typeof order === "number" && Number.isFinite(order) ? order : undefined;
}

/** By display name in Thai order, then by id so the order is the same on every request. */
function compareNames<E extends { id: string; data: DirectoryData }>(a: E, b: E): number {
	return THAI.compare(a.data.title, b.data.title) || THAI.compare(a.id, b.id);
}

/**
 * A person as the site names them: the prefix before the display name, joined as Thai writes a
 * title such as นาย or นายแพทย์.
 */
export function shownName(data: Pick<DirectoryData, "title" | "prefix">): string {
	return `${data.prefix?.trim() ?? ""}${data.title}`;
}

/** Leaders first, by Leadership order with ties by name, then everyone else by name. */
function compareLeadersFirst<E extends { id: string; data: DirectoryData }>(a: E, b: E): number {
	const [orderA, orderB] = [orderOf(a.data), orderOf(b.data)];
	if (orderA !== orderB) {
		if (orderA === undefined) return 1;
		if (orderB === undefined) return -1;
		return orderA - orderB;
	}
	return compareNames(a, b);
}

/** The Leadership: the visible Personnel with a Leadership order, ascending, ties by name. */
export function leadership<E extends { id: string; data: DirectoryData }>(
	entries: readonly E[],
): E[] {
	return entries
		.filter((entry) => isVisible(entry.data) && orderOf(entry.data) !== undefined)
		.toSorted(compareLeadersFirst);
}

/**
 * The Leadership the Homepage's strip shows: the first three, in Leadership order with its tie
 * rule, and fewer when fewer exist (Feature 008 #243; spec #239 "Leadership strip").
 */
export function homepageLeadership<E extends { id: string; data: DirectoryData }>(
	entries: readonly E[],
): E[] {
	return leadership(entries).slice(0, 3);
}

/**
 * The visible Personnel by organizational unit. A unit is matched with the spaces around it
 * trimmed. The units holding a leader come first, by the lowest Leadership order among their
 * people, ties by the unit's name in Thai order; the other units follow in Thai order (#511, which
 * replaces spec #51's Thai order for the units holding Leadership). The Personnel without a unit
 * come last, a leader among them too. Inside each, the leaders come first in Leadership order,
 * then everyone else by name.
 */
export function personnelByUnit<E extends { id: string; data: DirectoryData }>(
	entries: readonly E[],
): UnitGroup<E>[] {
	const byUnit = new Map<string | undefined, E[]>();
	for (const entry of entries.filter((candidate) => isVisible(candidate.data))) {
		const unit = entry.data.organizational_unit?.trim() || undefined;
		byUnit.set(unit, [...(byUnit.get(unit) ?? []), entry]);
	}
	const groups = [...byUnit].map(([unit, people]) => {
		const sorted = people.toSorted(compareLeadersFirst);
		return { unit, people: sorted, lowest: orderOf(sorted[0]!.data) ?? Infinity };
	});
	return groups
		.toSorted((a, b) => {
			// Each unit is one group, so at most one of the two is the group without a unit.
			if (a.unit === undefined) return 1;
			if (b.unit === undefined) return -1;
			return a.lowest - b.lowest || THAI.compare(a.unit, b.unit);
		})
		.map(({ unit, people }) => ({ unit, people }));
}
