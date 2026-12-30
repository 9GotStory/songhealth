// What a page of one item shows of its list at its foot (Feature 021 #699; spec #692 "New rules"
// 4): a News page's "ข่าวล่าสุด", a Health Content page's "ความรู้สุขภาพอื่น", an Activity's
// "กิจกรรมล่าสุด" and a Health Report's "รายงานสุขภาพอื่น" (#708). The module imports nothing that needs
// the runtime, so node:test checks it directly.

/**
 * The first `count` of a list's `entries`, in their order, without the page's own item, which
 * `ownId` names by its database id. The caller reads one entry more than `count`, so a full row
 * shows when the page's own item is among them.
 */
export function othersAtFoot<Entry extends { data: { id: string } }>(
	entries: Entry[],
	ownId: string,
	count: number,
): Entry[] {
	return entries.filter(({ data }) => data.id !== ownId).slice(0, count);
}
