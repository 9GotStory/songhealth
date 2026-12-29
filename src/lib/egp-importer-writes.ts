// What the e-GP importer writes (Feature 020 #681, #682, #683, #721; spec #680 "From notices to
// Announcements", "Publishing", "Hidden"; `02` §6): its two sequences, the write of the e-GP
// Announcement of one address, which an import runs for each address of the notices it is given,
// and the step after a save or a publication of one. The plugin (src/plugins/egp-importer.ts)
// hands each what it calls of EmDash, `ImporterAccess`, so that node:test can hand them a
// stand-in that fails a step part-way (tests/node/egp-importer.helpers.ts), which the shared
// development runtime cannot. The module has no runtime import but its neighbours', so node:test
// loads it directly.
//
// What the sequences rest on in EmDash 1.1.0 is in the plugin's header, each line with its
// source.

import { PROCUREMENT_TYPE } from "./announcement-types.ts";
import {
	addressOf,
	countNotices,
	egpAnnouncement,
	hiddenStep,
	noticeId,
	noticeToKeep,
	type EgpNotice,
} from "./egp-announcements.ts";

export const ANNOUNCEMENTS = "announcements";
const ANNOUNCEMENT_TYPE = "announcement_type";

/**
 * A notice as the importer keeps it, with its address beside it. The import alone writes one,
 * after the notice was read whole.
 */
export type KeptNotice = EgpNotice & { address: string };

/**
 * The importer's record of an address: the entry it wrote there, which is what tells an e-GP
 * Announcement from any other, and whether that entry is Hidden (GLOSSARY.md).
 */
export interface EntryRecord {
	entryId: string;
	hidden?: true;
}

/** An entry as EmDash answers it to a plugin: `data` is its draft, on a published entry too. */
interface Entry {
	id: string;
	slug: string | null;
	status: string;
	data: Record<string, unknown>;
}

/** An entry with the `_rev` a publish, an unpublish or a restore of it must be given. */
interface VersionedEntry {
	item: Entry;
	_rev: string;
}

interface Term {
	id: string;
	slug: string;
}

/** One of the plugin's stores, as far as the sequences call it. */
export interface Store<T> {
	get(id: string): Promise<T | null>;
	put(id: string, data: T): Promise<void>;
	query(options: {
		where: Record<string, string>;
		limit: number;
		cursor?: string;
	}): Promise<{ items: Array<{ id: string; data: T }>; cursor?: string; hasMore: boolean }>;
}

/**
 * What the sequences call of EmDash: the plugin's two stores, the content and taxonomy
 * operations its capabilities give it, and the error thrown when an address is taken: the refusal
 * the import route answers with, or for a run its own (./egp-run.ts AddressTaken).
 */
export interface ImporterAccess {
	notices: Store<KeptNotice>;
	entries: Store<EntryRecord>;
	content: {
		create(collection: string, data: Record<string, unknown>): Promise<Entry>;
		update(collection: string, id: string, data: Record<string, unknown>): Promise<unknown>;
		delete(collection: string, id: string): Promise<unknown>;
		getVersioned(collection: string, key: string): Promise<VersionedEntry | null>;
		getTrashedVersioned(collection: string, key: string): Promise<VersionedEntry | null>;
		restore(collection: string, id: string, options: { _rev: string }): Promise<unknown>;
		publish(collection: string, id: string, options: { _rev: string }): Promise<unknown>;
		unpublish(collection: string, id: string, options: { _rev: string }): Promise<unknown>;
	};
	taxonomies: {
		getTerms(taxonomy: string): Promise<Term[]>;
		getEntryTerms(collection: string, id: string, options: { taxonomy: string }): Promise<Term[]>;
		addEntryTerms(
			collection: string,
			id: string,
			taxonomy: string,
			termIds: string[],
		): Promise<unknown>;
		removeEntryTerms(
			collection: string,
			id: string,
			taxonomy: string,
			termIds: string[],
		): Promise<unknown>;
	};
	addressTaken(slug: string): Error;
}

/** Give the entry the procurement type alone, whatever types it had. */
async function setProcurementType(access: ImporterAccess, id: string): Promise<void> {
	const procurement = (await access.taxonomies.getTerms(ANNOUNCEMENT_TYPE)).find(
		(term) => term.slug === PROCUREMENT_TYPE,
	);
	if (!procurement) throw new Error(`the Announcement type ${PROCUREMENT_TYPE} is missing`);
	const others = (
		await access.taxonomies.getEntryTerms(ANNOUNCEMENTS, id, { taxonomy: ANNOUNCEMENT_TYPE })
	).filter((term) => term.id !== procurement.id);
	if (others.length > 0) {
		await access.taxonomies.removeEntryTerms(
			ANNOUNCEMENTS,
			id,
			ANNOUNCEMENT_TYPE,
			others.map((term) => term.id),
		);
	}
	await access.taxonomies.addEntryTerms(ANNOUNCEMENTS, id, ANNOUNCEMENT_TYPE, [procurement.id]);
}

/**
 * Whether a Hidden tick read from an entry is on. The content API answers a boolean from its
 * column as 0 or 1 and from a draft revision as the value that was saved
 * (tests/browser/cms-personnel.spec.ts), and a plugin's read goes through the same handler.
 */
const isTicked = (value: unknown): boolean => value === true || value === 1;

/** Keep the importer's record of an address, unless the one `held` says the same. */
async function keepRecord(
	access: ImporterAccess,
	slug: string,
	held: EntryRecord | undefined,
	entryId: string,
	hidden: boolean,
): Promise<void> {
	if (held?.entryId === entryId && (held.hidden === true) === hidden) return;
	await access.entries.put(slug, { entryId, ...(hidden ? { hidden: true as const } : {}) });
}

/**
 * After the importer published an entry that was Hidden: its record says Hidden no more, unless
 * staff turned the tick on again meanwhile. The step after such a save, when it read the record
 * before this write, found it Hidden already and wrote nothing, so the entry is read again after
 * the write and a tick that is on goes back into the record. A step that reads the record after
 * the write marks it itself. So the tick turned off again puts the entry back at once, as `02`
 * §6 says (#721 comment 8068578229, answer 1).
 */
async function clearHiddenMark(access: ImporterAccess, slug: string, id: string): Promise<void> {
	await access.entries.put(slug, { entryId: id });
	const after = await access.content.getVersioned(ANNOUNCEMENTS, id);
	if (after && isTicked(after.item.data.hidden)) {
		await access.entries.put(slug, { entryId: id, hidden: true });
	}
}

/** Every notice the importer holds for an address, a page of its storage at a time. */
async function noticesOf(access: ImporterAccess, address: string): Promise<EgpNotice[]> {
	const held: EgpNotice[] = [];
	let cursor: string | undefined;
	do {
		const page = await access.notices.query({ where: { address }, limit: 100, cursor });
		held.push(...page.items.map(({ data }) => data));
		cursor = page.hasMore ? page.cursor : undefined;
	} while (cursor !== undefined);
	return held;
}

/**
 * Write the e-GP Announcement of `notices`, the ones held for one address, and publish it,
 * whatever state staff left it in, unless it is Hidden. The entry the importer wrote for the
 * address before is rewritten wherever staff moved it, else the entry at the address, which is
 * taken for the notices' whoever made it (#681 comment 8053431900); one in the trash is restored
 * first, and without either, as after an entry was deleted for good, a new one is made. Says
 * whether it made one.
 *
 * A Hidden entry is rewritten as any other and stays off the site: it is not published, and is
 * unpublished when it is on the site (#683; spec #680 "Hidden"). The tick is read from the entry,
 * and the importer writes it once alone: a new entry made where the Hidden one was deleted for
 * good is made Hidden (#683 comment 8061591774, answer 3).
 */
async function writeAnnouncement(
	access: ImporterAccess,
	notices: EgpNotice[],
): Promise<"created" | "rewritten"> {
	const { slug, title, details, announcementAt } = egpAnnouncement(notices);
	// The open and close dates are cleared with the rest (#681 comment 8052723849, answer 2).
	const data = {
		title,
		details,
		announcement_at: announcementAt,
		opens_at: null,
		closes_at: null,
	};

	const record = (await access.entries.get(slug)) ?? undefined;
	let existing: VersionedEntry | null = null;
	for (const key of record === undefined ? [slug] : [record.entryId, slug]) {
		const trashed = await access.content.getTrashedVersioned(ANNOUNCEMENTS, key);
		if (trashed) {
			await access.content.restore(ANNOUNCEMENTS, trashed.item.id, { _rev: trashed._rev });
		}
		existing = await access.content.getVersioned(ANNOUNCEMENTS, key);
		if (existing) break;
	}

	let id = existing?.item.id;
	if (id === undefined) {
		const made = await access.content.create(ANNOUNCEMENTS, {
			...data,
			title: slug,
			...(record?.hidden ? { hidden: true } : {}),
		});
		if (made.slug !== slug) {
			await access.content.delete(ANNOUNCEMENTS, made.id);
			throw access.addressTaken(slug);
		}
		id = made.id;
	}
	await access.content.update(ANNOUNCEMENTS, id, data);
	await setProcurementType(access, id);
	const written = await access.content.getVersioned(ANNOUNCEMENTS, id);
	if (!written) throw new Error(`the entry at ${slug} is gone`);
	const hidden = isTicked(written.item.data.hidden);
	const wasHidden = record?.hidden === true;
	// The record says Hidden from before the entry is taken off until after it is published
	// again, so a step that stops part-way is asked again by the next save and the next import.
	// A save by staff that lands between the read above and the publication or the unpublish
	// stops it too: EmDash refuses either once the entry's `_rev` is another (emdash 1.1.0
	// src/emdash-runtime.ts checkContentPolicy).
	await keepRecord(access, slug, record, id, hidden || wasHidden);
	if (hidden) {
		if (written.item.status === "published") {
			await access.content.unpublish(ANNOUNCEMENTS, id, { _rev: written._rev });
		}
	} else {
		await access.content.publish(ANNOUNCEMENTS, id, { _rev: written._rev });
		if (wasHidden) await clearHiddenMark(access, slug, id);
	}
	return existing ? "rewritten" : "created";
}

/**
 * Keep each notice of `notices`, read whole already, then write the e-GP Announcement of each
 * address they belong to, once, from every notice held for it. A notice whose text is held stays
 * as it is when it comes again without text (./egp-announcements.ts noticeToKeep). The answer
 * counts the notices given, each once and the listings of one plan's as one, and the entries made
 * and rewritten. A failure part-way leaves the notices kept and the addresses before it written:
 * the same list given again finishes it, since every step can be repeated.
 */
export async function importNotices(
	access: ImporterAccess,
	notices: EgpNotice[],
): Promise<{ notices: number; created: number; rewritten: number }> {
	for (const notice of notices) {
		const id = noticeId(notice);
		const held = (await access.notices.get(id)) ?? undefined;
		await access.notices.put(id, {
			...noticeToKeep(held, notice),
			address: addressOf(notice),
		});
	}
	const counts = { notices: countNotices(notices), created: 0, rewritten: 0 };
	for (const address of new Set(notices.map(addressOf))) {
		counts[await writeAnnouncement(access, await noticesOf(access, address))] += 1;
	}
	return counts;
}

/**
 * After an Announcement was saved or published: when it is an e-GP Announcement, do what its
 * Hidden tick asks (./egp-announcements.ts hiddenStep). An entry the importer has no record of is
 * another Announcement, and is left alone. One that is put back takes the latest notice's
 * content, and is published as it stands when the importer holds no notice for its address any
 * more.
 *
 * The importer's own writes do not come back here as work: its create and update run no hook
 * of its own, and after its own publication the entry is on the site with its tick off, which
 * asks for no step. That matters, since EmDash refuses a publish, an unpublish, a schedule or
 * a restore a plugin asks for on an entry while another of them on that entry, or the hooks
 * after one, is running, whichever plugin asked (emdash 1.1.0 src/emdash-runtime.ts
 * runPluginContentAction, whose guard is the collection and the entry, and
 * runDeferredContentHook).
 *
 * A step that fails is logged by EmDash and not tried again by it (src/emdash-runtime.ts
 * runAfterSaveHooks, runDeferredContentHook). The entry's next save and the next import of its
 * notice ask the same step again, and its next publication asks a take-off again: a take-off is
 * read from the tick, and a put-back from the record, which says Hidden until the entry is
 * published again.
 *
 * The record's mark is the one thing no later save asks again once the tick is off. An entry
 * staff unpublished and then ticked, whose step failed before it wrote the mark, is marked by
 * the next save that keeps the tick on and by the next import of its notice; the tick turned off
 * before either leaves it a draft until that import, as `02` §6 says of one staff unpublished and
 * never made Hidden (#721 comment 8069133214).
 */
export async function followHiddenTick(
	access: ImporterAccess,
	event: { content: Record<string, unknown>; collection: string },
): Promise<void> {
	const id = event.content.id;
	if (event.collection !== ANNOUNCEMENTS || typeof id !== "string") return;
	const [record] = (await access.entries.query({ where: { entryId: id }, limit: 1 })).items;
	if (record === undefined) return;
	// The entry's draft, which holds the tick as it was saved, on a published entry too
	// (emdash 1.1.0 src/emdash-runtime.ts pluginGetVersioned, hydrateDraftData).
	const entry = await access.content.getVersioned(ANNOUNCEMENTS, id);
	if (!entry) return;
	const hidden = isTicked(entry.item.data.hidden);
	const step = hiddenStep(
		{ ticked: hidden, published: entry.item.status === "published" },
		record.data.hidden === true,
	);
	if (step === "put back") {
		const notices = await noticesOf(access, record.id);
		if (notices.length > 0) {
			await writeAnnouncement(access, notices);
		} else {
			await access.content.publish(ANNOUNCEMENTS, id, { _rev: entry._rev });
			await clearHiddenMark(access, record.id, id);
		}
		return;
	}
	await keepRecord(access, record.id, record.data, id, hidden);
	if (step === "take off") {
		await access.content.unpublish(ANNOUNCEMENTS, id, { _rev: entry._rev });
	}
}
