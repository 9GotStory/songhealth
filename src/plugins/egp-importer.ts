// The Songhealth e-GP importer (Feature 020 #681, #682, #683; spec #680 "The importer is a
// Songhealth plugin", "From notices to Announcements", "Publishing", "Hidden"; ADR 0013). It keeps
// each e-GP Notice it is given and writes the e-GP Announcement the notice belongs to
// (GLOSSARY.md): one published Announcement of the type จัดซื้อจัดจ้าง for a project's invitation,
// one for its result and one for a plan, each made at the address src/lib/egp-announcements.ts
// gives it and written from every notice the importer holds for that address. Its import path
// takes notices an Administrator hands it, already read: nothing here asks e-GP for anything.
// One that staff made Hidden, by the tick in its edit form, it keeps off the site until they
// turn the tick off.
//
// Extension gate (`10` §22): EmDash has no importer from an outside feed
// (docs/agents/emdash-1.1.0.md "Plugins and plugin settings"), and a native plugin is the
// platform's own extension point for content writes behind a route of its own (emdash 1.1.0
// src/plugins/types.ts PluginDefinition). It adds no collection, no role and no table of its own:
// the notices, and the id of the entry written for each address, live in the plugin's storage,
// and the Announcements are ordinary entries.
//
// What the build rests on, each read in emdash 1.1.0's source:
// - A route without `public` needs a signed-in user or a token, and `permission` names the native
//   permission it asks for; `plugins:manage` is the Administrator's alone
//   (src/plugins/http-route-dispatch.ts authorizePrivatePluginRouteRequest, @emdash-cms/auth 1.1.0
//   src/rbac.ts). The routes answer at /_emdash/api/plugins/{plugin id}/{route}
//   (src/astro/routes/api/plugins/[pluginId]/[...path].ts).
// - A plugin's `content.create` cannot name the slug: EmDash makes it from the title
//   (src/emdash-runtime.ts `contentCreate`, src/database/repositories/content.ts
//   generateUniqueSlug). So an entry is created with its address as the title, and takes its real
//   title in the update that follows; it is published only after that.
// - `content.getVersioned` and `content.getTrashedVersioned` find an entry by its slug as well as
//   by its id (src/emdash-runtime.ts pluginGetVersioned and pluginGetTrashedVersioned,
//   src/api/handlers/content.ts handleContentGet and handleContentGetIncludingTrashed). The
//   importer finds its entry by the id it recorded, so one whose slug staff changed is still the
//   one it rewrites (#681 comment 8052723849, answer 3), and else by the address.
// - `content.update` on a published entry of a collection with revisions, as Announcements are,
//   writes a draft revision, which `content.publish` makes live (src/plugins/context.ts
//   createContentAccessWithWrite, src/database/repositories/content.ts `updateDraftAware`).
// - A slug held by an entry in the trash is still taken, and a new entry would get the slug with
//   a number after it (generateUniqueSlug). So an e-GP Announcement in the trash is restored
//   before it is rewritten (`content.restore`, with the `content:restore` capability), and an
//   entry that still comes out at another address is trashed and the import refused.
// - A storage collection answers `query` only by a field its `indexes` declare, 100 documents a
//   page at most (src/database/repositories/plugin-storage.ts `query`, which calls
//   `validateWhereClause` of src/plugins/storage-query.ts). Each notice is therefore kept with
//   its address, and the notices of one address are asked for by it; the record of an address
//   is asked for by its entry's id, which is how a save tells an e-GP Announcement (#683).
// - A save by a person or a token, the Admin's own save two seconds after a change among them,
//   starts `content:afterSave` once its answer is built, and a publication, a scheduled one too,
//   starts `content:afterPublish`; neither answer waits for its hook, which on Node is started
//   and left to run (src/after.ts). Each needs `content:read`, which `content:write` brings
//   (src/emdash-runtime.ts runAfterSaveHooks and runDeferredContentHook, src/plugins/hooks.ts
//   HOOK_REQUIRED_CAPABILITY, src/plugins/define-plugin.ts with normalizePluginCapabilities of
//   src/plugins/types.ts; @emdash-cms/admin 1.1.0 dist/index.js AUTOSAVE_DELAY). The Hidden tick
//   is followed from the two (`followHiddenTick` below).
// - `content.unpublish` makes the entry a draft and keeps its draft revision, the tick in it
//   (src/database/repositories/content.ts `unpublish`), and `content.update` writes over the
//   draft's fields it names alone (`updateDraftAware`), so a rewrite leaves the tick as staff
//   saved it.
//
// astro.config.mjs registers this file as a native-format plugin entrypoint, which EmDash imports
// and calls as `createPlugin()` (src/astro/integration/virtual-modules.ts generatePluginsModule).
import { definePlugin, PluginRouteError, type PluginContext, type StorageCollection } from "emdash";
import {
	EGP_IMPORTER_PLUGIN,
	PROCUREMENT_TYPE,
	addressOf,
	countNotices,
	egpAnnouncement,
	hiddenStep,
	noticeId,
	noticeToKeep,
	readNotice,
	readNoticeIdentity,
	type EgpNotice,
	type Read,
} from "../lib/egp-announcements";

const ANNOUNCEMENTS = "announcements";
const ANNOUNCEMENT_TYPE = "announcement_type";

/** `T` with each of `K` present. */
type Has<T, K extends keyof T> = T & { [P in K]-?: NonNullable<T[P]> };

function has<T extends object, K extends keyof T>(
	value: T | undefined,
	...keys: K[]
): value is Has<T, K> {
	return value !== undefined && keys.every((key) => value[key] !== undefined);
}

/**
 * A notice as the importer keeps it, with its address beside it. The import path alone writes
 * one, after it read the notice whole.
 */
type KeptNotice = EgpNotice & { address: string };

/**
 * The importer's record of an address: the entry it wrote there, which is what tells an e-GP
 * Announcement from any other, and whether that entry is Hidden (GLOSSARY.md).
 */
interface EntryRecord {
	entryId: string;
	hidden?: true;
}

/** The storage, content and taxonomy access the importer's capabilities give it. */
function accessOf({ storage, content, taxonomies }: PluginContext) {
	const { notices, entries } = storage;
	if (
		!notices ||
		!entries ||
		!has(
			content,
			"create",
			"update",
			"delete",
			"getVersioned",
			"publish",
			"unpublish",
			"getTrashedVersioned",
			"restore",
		) ||
		!has(taxonomies, "addEntryTerms", "removeEntryTerms")
	) {
		throw new Error("the importer lacks a capability it declares");
	}
	return {
		notices: notices as StorageCollection<KeptNotice>,
		entries: entries as StorageCollection<EntryRecord>,
		content,
		taxonomies,
	};
}

type Access = ReturnType<typeof accessOf>;

/** The notices of a request's `notices` list, each read whole, or the first refusal. */
function readList<T>(input: unknown, read: (given: unknown) => Read<T>): T[] {
	const list = (input as { notices?: unknown } | null | undefined)?.notices;
	if (!Array.isArray(list) || list.length === 0) {
		throw PluginRouteError.badRequest("notices is a list of one notice or more");
	}
	return list.map((given: unknown, index) => {
		const result = read(given);
		if ("refusal" in result) {
			throw PluginRouteError.badRequest(`notice ${index + 1}: ${result.refusal}`);
		}
		return result.value;
	});
}

/** Give the entry the procurement type alone, whatever types it had. */
async function setProcurementType(access: Access, id: string): Promise<void> {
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
	access: Access,
	slug: string,
	held: EntryRecord | undefined,
	entryId: string,
	hidden: boolean,
): Promise<void> {
	if (held?.entryId === entryId && (held.hidden === true) === hidden) return;
	await access.entries.put(slug, { entryId, ...(hidden ? { hidden: true as const } : {}) });
}

/** Every notice the importer holds for an address, a page of its storage at a time. */
async function noticesOf(access: Access, address: string): Promise<EgpNotice[]> {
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
	access: Access,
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
	let existing: Awaited<ReturnType<Access["content"]["getVersioned"]>> = null;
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
			throw PluginRouteError.conflict(`the address ${slug} is taken`);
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
	await keepRecord(access, slug, record, id, hidden || wasHidden);
	if (hidden) {
		if (written.item.status === "published") {
			await access.content.unpublish(ANNOUNCEMENTS, id, { _rev: written._rev });
		}
	} else {
		await access.content.publish(ANNOUNCEMENTS, id, { _rev: written._rev });
		if (wasHidden) await access.entries.put(slug, { entryId: id });
	}
	return existing ? "rewritten" : "created";
}

/**
 * After an Announcement was saved or published: when it is an e-GP Announcement, do what its
 * Hidden tick asks (src/lib/egp-announcements.ts hiddenStep). An entry the importer has no
 * record of is another Announcement, and is left alone. One that is put back takes the latest
 * notice's content, and is published as it stands when the importer holds no notice for its
 * address any more.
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
 */
async function followHiddenTick(
	event: { content: Record<string, unknown>; collection: string },
	ctx: PluginContext,
): Promise<void> {
	const id = event.content.id;
	if (event.collection !== ANNOUNCEMENTS || typeof id !== "string") return;
	const access = accessOf(ctx);
	const [record] = (await access.entries.query({ where: { entryId: id }, limit: 1 })).items;
	if (record === undefined) return;
	// The entry's draft, which holds the tick as it was saved, on a published entry too
	// (src/emdash-runtime.ts pluginGetVersioned, hydrateDraftData).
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
			await access.entries.put(record.id, { entryId: id });
		}
		return;
	}
	await keepRecord(access, record.id, record.data, id, hidden);
	if (step === "take off") {
		await access.content.unpublish(ANNOUNCEMENTS, id, { _rev: entry._rev });
	}
}

export function createPlugin() {
	return definePlugin({
		...EGP_IMPORTER_PLUGIN,
		capabilities: ["content:write", "content:publish", "content:restore", "taxonomies:write"],
		storage: { notices: { indexes: ["address"] }, entries: { indexes: ["entryId"] } },
		hooks: { "content:afterSave": followHiddenTick, "content:afterPublish": followHiddenTick },
		routes: {
			// Keep each notice given, then write the e-GP Announcement of each address they belong
			// to, once, from every notice held for it. Every notice is read before any is kept, so a
			// list with one that is not whole, or of a kind the importer does not take, changes
			// nothing. A notice whose text is held stays as it is when it comes again without text
			// (src/lib/egp-announcements.ts noticeToKeep). The answer counts the notices given, each
			// once and the listings of one plan's as one, and the entries made and rewritten. A failure
			// part-way leaves the notices kept and the addresses before it written: the same list given
			// again finishes it, since every step can be repeated.
			import: {
				methods: ["POST"],
				permission: "plugins:manage",
				handler: async (ctx) => {
					const access = accessOf(ctx);
					const notices = readList(ctx.input, readNotice);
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
				},
			},
			// Forget notices the importer was given, by the parts that name each, the item's code of
			// a plan's listing among them, and say how many it removed from what it keeps, a plan's
			// listings each. Their Announcements stay as they are, and so does the record of an
			// address while its entry is there, in the trash too: it is what keeps a later import on
			// an entry staff moved. The record of an entry that is gone goes with the notice.
			forget: {
				methods: ["POST"],
				permission: "plugins:manage",
				handler: async (ctx) => {
					const access = accessOf(ctx);
					const identities = readList(ctx.input, readNoticeIdentity);
					let forgotten = 0;
					for (const id of new Set(identities.map(noticeId))) {
						if (await access.notices.delete(id)) forgotten += 1;
					}
					for (const slug of new Set(identities.map(addressOf))) {
						const id = (await access.entries.get(slug))?.entryId;
						if (id === undefined) continue;
						const there =
							(await access.content.getVersioned(ANNOUNCEMENTS, id)) ??
							(await access.content.getTrashedVersioned(ANNOUNCEMENTS, id));
						if (!there) await access.entries.delete(slug);
					}
					return { forgotten };
				},
			},
		},
	});
}
