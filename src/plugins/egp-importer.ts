// The Songhealth e-GP importer (Feature 020 #681; spec #680 "The importer is a Songhealth plugin",
// "From notices to Announcements", "Publishing"; ADR 0013). It keeps each e-GP Notice it is given
// and writes the e-GP Announcement of that notice (GLOSSARY.md): one published Announcement of the
// type จัดซื้อจัดจ้าง, at the address src/lib/egp-announcements.ts gives it. This ticket builds its
// import path: an Administrator hands it notices that were already read, and nothing here asks
// e-GP for anything.
//
// Extension gate (`10` §22): EmDash has no importer from an outside feed
// (docs/agents/emdash-1.1.0.md "Plugins and plugin settings"), and a native plugin is the
// platform's own extension point for content writes behind a route of its own (emdash 1.1.0
// src/plugins/types.ts PluginDefinition). It adds no collection, no role and no table of its own:
// the notices live in the plugin's storage, and the Announcements are ordinary entries.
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
//   by its id (src/emdash-runtime.ts pluginGetVersioned, src/api/handlers/content.ts
//   handleContentGet), so the address is the importer's only key to an entry.
// - `content.update` on a published entry writes a draft revision, which `content.publish` makes
//   live (src/plugins/context.ts createContentAccessWithWrite, `updateDraftAware`).
// - A slug held by an entry in the trash is still taken, and a new entry would get the slug with
//   a number after it (generateUniqueSlug). So an e-GP Announcement in the trash is restored
//   before it is rewritten (`content.restore`, with the `content:restore` capability), and an
//   entry that still comes out at another address is trashed and the import refused.
//
// astro.config.mjs registers this file as a native-format plugin entrypoint, which EmDash imports
// and calls as `createPlugin()` (src/astro/integration/virtual-modules.ts generatePluginsModule).
import { definePlugin, PluginRouteError, type PluginContext } from "emdash";
import {
	EGP_IMPORTER_PLUGIN,
	PROCUREMENT_TYPE,
	egpAnnouncement,
	noticeId,
	readNotice,
	readNoticeIdentity,
	type EgpNotice,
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

/** The storage, content and taxonomy access the importer's capabilities give it. */
function accessOf({ storage, content, taxonomies }: PluginContext) {
	const notices = storage.notices;
	if (
		!notices ||
		!has(
			content,
			"create",
			"update",
			"delete",
			"getVersioned",
			"publish",
			"getTrashedVersioned",
			"restore",
		) ||
		!has(taxonomies, "addEntryTerms", "removeEntryTerms")
	) {
		throw new Error("the importer lacks a capability it declares");
	}
	return { notices, content, taxonomies };
}

type Access = ReturnType<typeof accessOf>;

/** The notices of a request's `notices` list, each read whole, or the first refusal. */
function readList<T>(
	input: unknown,
	read: (given: unknown) => T | { refusal: string },
): Exclude<T, { refusal: string }>[] {
	const list = (input as { notices?: unknown } | null | undefined)?.notices;
	if (!Array.isArray(list) || list.length === 0) {
		throw PluginRouteError.badRequest("notices is a list of one notice or more");
	}
	return list.map((given: unknown, index) => {
		const result = read(given);
		if (typeof result === "object" && result !== null && "refusal" in result) {
			throw PluginRouteError.badRequest(`notice ${index + 1}: ${result.refusal}`);
		}
		return result as Exclude<T, { refusal: string }>;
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
 * Write the e-GP Announcement of `notice` and publish it: the entry at its address is rewritten,
 * one in the trash is restored first, and without either a new one is made. Says whether it made
 * one.
 */
async function writeAnnouncement(
	access: Access,
	notice: EgpNotice,
): Promise<"created" | "rewritten"> {
	const { slug, title, details, announcementAt } = egpAnnouncement(notice);
	const data = { title, details, announcement_at: announcementAt };

	const trashed = await access.content.getTrashedVersioned(ANNOUNCEMENTS, slug);
	if (trashed) await access.content.restore(ANNOUNCEMENTS, trashed.item.id, { _rev: trashed._rev });
	const existing = await access.content.getVersioned(ANNOUNCEMENTS, slug);

	let id = existing?.item.id;
	if (id === undefined) {
		const made = await access.content.create(ANNOUNCEMENTS, { ...data, title: slug });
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
	await access.content.publish(ANNOUNCEMENTS, id, { _rev: written._rev });
	return existing ? "rewritten" : "created";
}

export function createPlugin() {
	return definePlugin({
		...EGP_IMPORTER_PLUGIN,
		capabilities: ["content:write", "content:publish", "content:restore", "taxonomies:write"],
		storage: { notices: { indexes: [] } },
		routes: {
			// Keep each notice given and write its e-GP Announcement. Every notice is read before any
			// is kept, so a list with one that is not whole changes nothing.
			import: {
				methods: ["POST"],
				permission: "plugins:manage",
				handler: async (ctx) => {
					const access = accessOf(ctx);
					const notices = readList(ctx.input, (given) => {
						const read = readNotice(given);
						return "notice" in read ? read.notice : read;
					});
					const counts = { notices: notices.length, created: 0, rewritten: 0 };
					for (const notice of notices) {
						await access.notices.put(noticeId(notice), notice);
						counts[await writeAnnouncement(access, notice)] += 1;
					}
					return counts;
				},
			},
			// Forget notices the importer was given, by the three parts that name each. Their
			// Announcements stay as they are.
			forget: {
				methods: ["POST"],
				permission: "plugins:manage",
				handler: async (ctx) => {
					const access = accessOf(ctx);
					const identities = readList(ctx.input, (given) => {
						const read = readNoticeIdentity(given);
						return "identity" in read ? read.identity : read;
					});
					let forgotten = 0;
					for (const id of new Set(identities.map(noticeId))) {
						if (await access.notices.delete(id)) forgotten += 1;
					}
					return { forgotten };
				},
			},
		},
	});
}
