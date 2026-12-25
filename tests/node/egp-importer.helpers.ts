// A stand-in for what the e-GP importer calls of EmDash (Feature 020 #721): the access its two
// sequences take as a parameter (src/lib/egp-importer-writes.ts ImporterAccess), held in memory,
// for the node tests of the importer's writes (egp-importer-writes.test.ts). It holds Announcements
// with their status, their draft and what the site shows of them, a trash, the plugin's two
// stores and the Announcement types, and a case can make the n-th call of one operation throw, or
// have something happen just before it.
//
// It does what EmDash 1.1.0 does where the importer's sequences depend on it. Each line below is
// a fact of docs/agents/emdash-1.1.0.md "Plugins and plugin settings", which names its source:
// - `create` makes a draft whose slug comes from its title, with -1, -2 and so on while an entry
//   holds it, one in the trash too;
// - `update` writes the fields it names into the entry's draft and leaves what the site shows;
// - `getVersioned` finds an entry outside the trash by its id or its slug and answers its draft,
//   and `getTrashedVersioned` one in the trash alone;
// - `publish` makes the draft what the site shows, `unpublish` takes the entry off the site and
//   keeps its draft, `delete` moves the entry to the trash, and `restore` brings it back as a
//   draft at its own slug;
// - a store answers `query` by a field its plugin declared as an index, 100 documents a page at
//   most, in the order they were first kept;
// - `publish` and `unpublish` are refused, "Revision precondition did not match", when the `_rev`
//   they are given is not the entry's own any more, and `restore` likewise, "Content changed
//   while the operation was in progress"; every write to the entry, a save by staff too,
//   changes its `_rev`.
//
// It has no hooks: a case starts the importer's step after a save or a publication itself, as
// EmDash starts it after its answer (the same section, "A save, a create's and an update's").
// It does not hold EmDash's guard on a plugin's content actions either: a case that needs its
// refusal makes that call throw.

import type {
	EntryRecord,
	ImporterAccess,
	KeptNotice,
	Store,
} from "../../src/lib/egp-importer-writes.ts";

const ANNOUNCEMENTS = "announcements";
const ANNOUNCEMENT_TYPE = "announcement_type";

/** The Announcement types of the seed the importer's cases need, by their terms' slugs. */
const TYPES = ["general", "procurement"];

type Named<
	Part extends keyof ImporterAccess,
	Name extends string,
> = `${Name}.${keyof ImporterAccess[Part] & string}`;

/** A call the importer makes, as a case names it. */
export type Operation =
	| Named<"content", "content">
	| Named<"notices", "notices">
	| Named<"entries", "entries">
	| Named<"taxonomies", "taxonomies">;

type Fields = Record<string, unknown>;

/** An Announcement as the stand-in holds it. */
interface HeldEntry {
	id: string;
	slug: string;
	status: "draft" | "published";
	/** What the edit form shows, and what the importer reads. */
	draft: Fields;
	/**
	 * What the site shows at the entry's address, or null while it is off the site: the draft as
	 * it stood when the entry was published, without the Hidden tick, which no public page shows
	 * (`02` §6).
	 */
	live: Fields | null;
	trashed: boolean;
	/** Counts the writes to the entry: its `_rev` is made from it. */
	version: number;
	/** The slugs of its Announcement types. */
	types: string[];
}

interface Plan {
	operation: Operation | "any";
	/** How many matching calls are still to come before the one the plan is for. */
	toGo: number;
	run: (operation: Operation) => void | Promise<void>;
}

const copy = <T>(value: T): T => structuredClone(value);

/** What the site shows of a draft once it is published. */
function shownOf(draft: Fields): Fields {
	const { hidden: _tick, ...shown } = copy(draft);
	return shown;
}

/** One of the plugin's stores, with the fields its plugin declared as indexes. */
function storeOf<T>(indexes: string[], called: (name: "get" | "put" | "query") => Promise<void>) {
	const documents = new Map<string, T>();
	const access: Store<T> = {
		async get(id: string) {
			await called("get");
			const held = documents.get(id);
			return held === undefined ? null : copy(held);
		},
		async put(id: string, data: T) {
			await called("put");
			documents.set(id, copy(data));
		},
		async query({ where, limit, cursor }) {
			await called("query");
			const fields = Object.entries(where);
			const unknown = fields.find(([field]) => !indexes.includes(field));
			if (unknown) throw new Error(`the store has no index on ${unknown[0]}`);
			const matching = [...documents].filter(([, data]) =>
				fields.every(([field, value]) => (data as Fields)[field] === value),
			);
			const from = cursor === undefined ? 0 : Number(cursor);
			const to = from + Math.min(limit, 100);
			return {
				items: matching.slice(from, to).map(([id, data]) => ({ id, data: copy(data) })),
				hasMore: to < matching.length,
				...(to < matching.length ? { cursor: String(to) } : {}),
			};
		},
	};
	return { documents, access };
}

/**
 * A site with no Announcement and an importer that holds nothing. `types` are the Announcement
 * types it has, the seed's two unless a case says otherwise.
 */
export function standIn({ types = TYPES }: { types?: string[] } = {}) {
	const held = new Map<string, HeldEntry>();
	const calls: Operation[] = [];
	const plans: Plan[] = [];
	let made = 0;

	/** Count a call, and do what a case planned for it before it does anything. */
	async function called(operation: Operation): Promise<void> {
		calls.push(operation);
		for (const plan of [...plans]) {
			if (plan.operation !== "any" && plan.operation !== operation) continue;
			plan.toGo -= 1;
			if (plan.toGo > 0) continue;
			plans.splice(plans.indexOf(plan), 1);
			await plan.run(operation);
		}
	}

	const notices = storeOf<KeptNotice>(["address"], (name) => called(`notices.${name}`));
	const entries = storeOf<EntryRecord>(["entryId"], (name) => called(`entries.${name}`));

	const everyEntry = () => [...held.values()];
	const revOf = (entry: HeldEntry) => `${entry.id}@${entry.version}`;
	const answerOf = (entry: HeldEntry) => ({
		id: entry.id,
		slug: entry.slug,
		status: entry.status,
		data: copy(entry.draft),
	});

	function among(collection: string, key: string, trashed: boolean): HeldEntry | undefined {
		if (collection !== ANNOUNCEMENTS) throw new Error(`no collection ${collection}`);
		return everyEntry().find(
			(entry) => entry.trashed === trashed && (entry.id === key || entry.slug === key),
		);
	}

	/** The entry outside the trash, or in it, that a write names by its id. */
	function entryOf(collection: string, id: string, trashed = false): HeldEntry {
		const entry = among(collection, id, trashed);
		if (entry?.id !== id) throw new Error(`no entry ${id}`);
		return entry;
	}

	/**
	 * The same, for a write that is refused once the entry has changed since `_rev` was read, in
	 * the words EmDash refuses a publish or an unpublish with, and a restore.
	 */
	function unchanged(collection: string, id: string, _rev: string, trashed = false): HeldEntry {
		const entry = entryOf(collection, id, trashed);
		if (revOf(entry) !== _rev) {
			throw new Error(
				trashed
					? "Content changed while the operation was in progress"
					: "Revision precondition did not match",
			);
		}
		return entry;
	}

	function make(data: Fields, wanted: string): HeldEntry {
		let slug = wanted;
		for (let taken = 1; everyEntry().some((entry) => entry.slug === slug); taken += 1) {
			slug = `${wanted}-${taken}`;
		}
		made += 1;
		const entry: HeldEntry = {
			id: `entry-${made}`,
			slug,
			status: "draft",
			draft: copy(data),
			live: null,
			trashed: false,
			version: 1,
			types: [],
		};
		held.set(entry.id, entry);
		return entry;
	}

	function change(entry: HeldEntry, changes: Partial<HeldEntry>): void {
		Object.assign(entry, changes, { version: entry.version + 1 });
	}

	/** Publish the entry: its draft is what the site shows. */
	function putOnSite(entry: HeldEntry): void {
		change(entry, { status: "published", live: shownOf(entry.draft) });
	}

	/** Unpublish the entry: it is a draft, and the site shows nothing at its address. */
	function takeOffSite(entry: HeldEntry): void {
		change(entry, { status: "draft", live: null });
	}

	const termOf = (slug: string) => ({ id: `term-${slug}`, slug });

	/** Refuse a taxonomy that is not the Announcement types. */
	function known(taxonomy: string): void {
		if (taxonomy !== ANNOUNCEMENT_TYPE) throw new Error(`no taxonomy ${taxonomy}`);
	}

	/** The slugs of the Announcement types that `termIds` name. */
	function typesNamed(taxonomy: string, termIds: string[]): string[] {
		known(taxonomy);
		return termIds.map((id) => {
			const slug = types.find((type) => termOf(type).id === id);
			if (slug === undefined) throw new Error(`no term ${id}`);
			return slug;
		});
	}

	const access: ImporterAccess = {
		notices: notices.access,
		entries: entries.access,
		content: {
			async create(collection, data) {
				await called("content.create");
				if (collection !== ANNOUNCEMENTS) throw new Error(`no collection ${collection}`);
				// The slug EmDash makes of a title that is an address already is that address.
				return answerOf(make(data, String(data.title).toLowerCase()));
			},
			async update(collection, id, data) {
				await called("content.update");
				const entry = entryOf(collection, id);
				change(entry, { draft: { ...entry.draft, ...copy(data) } });
			},
			async delete(collection, id) {
				await called("content.delete");
				change(entryOf(collection, id), { trashed: true });
			},
			async getVersioned(collection, key) {
				await called("content.getVersioned");
				const entry = among(collection, key, false);
				return entry ? { item: answerOf(entry), _rev: revOf(entry) } : null;
			},
			async getTrashedVersioned(collection, key) {
				await called("content.getTrashedVersioned");
				const entry = among(collection, key, true);
				return entry ? { item: answerOf(entry), _rev: revOf(entry) } : null;
			},
			async restore(collection, id, { _rev }) {
				await called("content.restore");
				change(unchanged(collection, id, _rev, true), {
					trashed: false,
					status: "draft",
					live: null,
				});
			},
			async publish(collection, id, { _rev }) {
				await called("content.publish");
				putOnSite(unchanged(collection, id, _rev));
			},
			async unpublish(collection, id, { _rev }) {
				await called("content.unpublish");
				takeOffSite(unchanged(collection, id, _rev));
			},
		},
		taxonomies: {
			async getTerms(taxonomy) {
				await called("taxonomies.getTerms");
				known(taxonomy);
				return types.map(termOf);
			},
			async getEntryTerms(collection, id, { taxonomy }) {
				await called("taxonomies.getEntryTerms");
				known(taxonomy);
				return entryOf(collection, id).types.map(termOf);
			},
			async addEntryTerms(collection, id, taxonomy, termIds) {
				await called("taxonomies.addEntryTerms");
				const entry = entryOf(collection, id);
				entry.types = [...new Set([...entry.types, ...typesNamed(taxonomy, termIds)])];
			},
			async removeEntryTerms(collection, id, taxonomy, termIds) {
				await called("taxonomies.removeEntryTerms");
				const gone = typesNamed(taxonomy, termIds);
				const entry = entryOf(collection, id);
				entry.types = entry.types.filter((type) => !gone.includes(type));
			},
		},
		addressTaken: (slug) => new Error(`the address ${slug} is taken`),
	};

	/** The entry a case names by its id or its slug, in the trash too. */
	function entry(key: string): HeldEntry {
		const found = among(ANNOUNCEMENTS, key, false) ?? among(ANNOUNCEMENTS, key, true);
		if (!found) throw new Error(`the case names no entry ${key}`);
		return found;
	}

	return {
		/** What the importer's sequences are handed. */
		access,
		/** Every call the importer made, in order. */
		calls,
		/**
		 * Make the `nth` call of `operation` from now, or of any operation, throw before it does
		 * anything, with the message "<operation> failed".
		 */
		fail(operation: Operation | "any", nth = 1): void {
			plans.push({
				operation,
				toGo: nth,
				run: (operation) => {
					throw new Error(`${operation} failed`);
				},
			});
		},
		/** Have `happen` run just before the `nth` call of `operation` from now. */
		before(operation: Operation, nth: number, happen: () => void | Promise<void>): void {
			plans.push({ operation, toGo: nth, run: happen });
		},
		/** What staff and visitors do, none of it a call of the importer's. */
		staff: {
			/** Make an Announcement at `slug`, a draft, and say its id. */
			make(slug: string, data: Fields = {}): string {
				return make({ title: slug, ...data }, slug).id;
			},
			/** Save `data` in the entry's edit form. */
			save(key: string, data: Fields): void {
				const saved = entry(key);
				change(saved, { draft: { ...saved.draft, ...copy(data) } });
			},
			publish(key: string): void {
				putOnSite(entry(key));
			},
			unpublish(key: string): void {
				takeOffSite(entry(key));
			},
			trash(key: string): void {
				change(entry(key), { trashed: true });
			},
			deleteForGood(key: string): void {
				held.delete(entry(key).id);
			},
			move(key: string, slug: string): void {
				change(entry(key), { slug });
			},
			setTypes(key: string, ...slugs: string[]): void {
				entry(key).types = slugs;
			},
		},
		/** The entry of an id or a slug, in the trash too, as the stand-in holds it. */
		entry: (key: string): Readonly<HeldEntry> => entry(key),
		/** Every entry, in the trash too, in the order they were made. */
		everyEntry: (): ReadonlyArray<Readonly<HeldEntry>> => everyEntry(),
		/** What the site shows at /announcements/`slug`, or undefined for a missing page. */
		site(slug: string): Fields | undefined {
			return among(ANNOUNCEMENTS, slug, false)?.live ?? undefined;
		},
		/** What EmDash hands the importer's step after a save or a publication of the entry. */
		event(key: string) {
			return { collection: ANNOUNCEMENTS, content: answerOf(entry(key)) as Fields };
		},
		/** The importer's record of an address, as its store holds it. */
		record: (slug: string): EntryRecord | undefined => entries.documents.get(slug),
		/** Every record the importer keeps, by its address. */
		records: entries.documents,
		/** The notices the importer keeps, by the id each is kept under. */
		notices: notices.documents,
	};
}

export type StandIn = ReturnType<typeof standIn>;
