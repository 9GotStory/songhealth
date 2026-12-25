// The Songhealth e-GP importer (Feature 020 #681 to #685; spec #680 "The importer is a
// Songhealth plugin", "From notices to Announcements", "Publishing", "Hidden"; ADR 0013). It keeps
// each e-GP Notice it is given and writes the e-GP Announcement the notice belongs to
// (GLOSSARY.md): one published Announcement of the type จัดซื้อจัดจ้าง for a project's invitation,
// one for its result and one for a plan, each made at the address src/lib/egp-announcements.ts
// gives it and written from every notice the importer holds for that address. Its import path
// takes notices an Administrator hands it, already read. Its page in the Admin, "ประกาศจาก
// e-GP", has an Editor or an Administrator ask for a run over a range of days (#684), which reads
// e-GP's feed and pages and hands the notices to the same import, and each Sunday at 19:00 it
// starts such a run itself, over the last 180 days (#685). One that staff made Hidden, by the tick
// in its edit form, it keeps off the site until they turn the tick off. Its one setting is the
// pause switch, the Administrator's alone, which stops every request to e-GP and nothing else, and
// is on until it is first turned off (#685 comment 8079100629).
//
// This file holds the plugin's routes, its hooks and EmDash's types. The two sequences that
// write, an address's e-GP Announcement and the step after a save or a publication of one, are
// in src/lib/egp-importer-writes.ts, which is handed what they call of EmDash, so that node:test
// reads them without the runtime (#721). A run's steps, the reading of e-GP and the page's blocks
// are in src/lib/egp-run.ts, egp-source.ts and egp-importer-page.ts in the same way (#684).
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
//   is followed from the two (src/lib/egp-importer-writes.ts `followHiddenTick`).
// - `content.unpublish` makes the entry a draft and keeps its draft revision, the tick in it
//   (src/database/repositories/content.ts `unpublish`), and `content.update` writes over the
//   draft's fields it names alone (`updateDraftAware`), so a rewrite leaves the tick as staff
//   saved it.
//
// - A request goes out with Node's own `fetch`, not with `ctx.http.fetch`, which asks
//   cloudflare-dns.com for a host's address before each request (src/plugins/context.ts
//   validatePluginHttpTarget, src/security/ssrf.ts resolveAndValidateExternalUrl,
//   cloudflareDohResolver), while the application may reach e-GP's host alone (ADR 0013; #684
//   comment 8071312175, answer 1). src/lib/egp-source.ts `askEgp` holds the one host.
// - `cron.schedule` keeps a task in the database, so a run goes on after a restart; a task that
//   is there already is given its next time anew, and one that is running keeps its lock; one whose
//   application stopped while it ran is taken up again after 10 minutes (src/plugins/cron.ts
//   CronAccessImpl `schedule`, CronExecutor `tick`, recoverStaleLocks). The hook's `timeout` ends
//   the wait for the handler and not the handler (src/plugins/hooks.ts executeWithTimeout), so a
//   slow call could meet the next one: the run is saved with `kv.compareAndSet`, and the one that
//   saves second stops.
// - One `cron` hook takes every task of the plugin, told apart by the event's `name`
//   (src/plugins/types.ts CronEvent): `run` for a run's steps and `weekly` for the weekly start.
//   EmDash calls nothing of a configured plugin when the application starts or when its settings
//   are saved (src/emdash-runtime.ts runPluginInstallLifecycle, setPluginStatus;
//   src/api/handlers/plugin-settings.ts), so the weekly task is asked for when the page is read,
//   and only when `cron.list()` does not hold it: `schedule` would give a weekly start that is
//   due, and not yet called, the Sunday after.
// - `ctx.settings.get` gives what is stored for a setting and never its schema's default, which
//   the Admin's settings form alone shows (src/plugins/settings.ts createSettingsAccess,
//   src/api/handlers/plugin-settings.ts buildSettingsResponse). The pause switch therefore reads
//   as on unless `false` is stored (src/lib/egp-run.ts isPausedBy), which is how a new
//   installation starts paused, and it is read at each call, since a save of the form calls
//   nothing here.
// - The Admin draws a plugin's page from the blocks its route named `admin` answers to a POST,
//   with `type` `page_load` or `form_submit` (@emdash-cms/admin 1.1.0 dist/index.js
//   SandboxedPluginPage). The page's link shows in the sidebar for every role; the route's
//   `permission` refuses an Author and a Contributor, since `content:publish_any` is the Editor's
//   and the Administrator's (@emdash-cms/auth 1.1.0 src/rbac.ts).
//
// astro.config.mjs registers this file as a native-format plugin entrypoint, which EmDash imports
// and calls as `createPlugin()` (src/astro/integration/virtual-modules.ts generatePluginsModule).
import {
	definePlugin,
	getPluginSettings,
	getSiteSettings,
	PluginRouteError,
	type PluginContext,
	type StorageCollection,
} from "emdash";
import {
	EGP_IMPORTER_PLUGIN,
	addressOf,
	noticeId,
	readNotice,
	readNoticeIdentity,
	type Read,
} from "../lib/egp-announcements";
import {
	ANNOUNCEMENTS,
	followHiddenTick,
	importNotices,
	type EntryRecord,
	type ImporterAccess,
	type KeptNotice,
} from "../lib/egp-importer-writes";
import {
	FETCH_ACTION,
	IMPORTER_PAGE,
	IMPORTER_SETTINGS,
	importerPage,
	startedMessage,
	type RefusedRequest,
} from "../lib/egp-importer-page";
import {
	AddressTaken,
	SCHEDULE,
	isPausedBy,
	onSchedule,
	readImporter,
	startRun,
	type Run,
	type RunAccess,
} from "../lib/egp-run";
import { askEgp, userAgent } from "../lib/egp-source";
import { OFFICE_CONTACT_PLUGIN, officeContactFrom } from "../lib/office-contact-settings";
import { publicOrigin } from "../lib/site-identity";

/** `T` with each of `K` present. */
type Has<T, K extends keyof T> = T & { [P in K]-?: NonNullable<T[P]> };

function has<T extends object, K extends keyof T>(
	value: T | undefined,
	...keys: K[]
): value is Has<T, K> {
	return value !== undefined && keys.every((key) => value[key] !== undefined);
}

/**
 * The storage, content and taxonomy access the importer's capabilities give it, with the refusal
 * its import route answers with when an address is taken.
 */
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
		addressTaken: (slug: string) => PluginRouteError.conflict(`the address ${slug} is taken`),
	} satisfies ImporterAccess;
}

/** Where the last run is kept in the plugin's key-value store. */
const RUN_KEY = "state:run";

/** The pause switch among the plugin's settings. */
const PAUSE_SETTING = "paused" satisfies keyof typeof IMPORTER_SETTINGS;

/**
 * How long EmDash waits for one call of a run: its steps start within 40 seconds, and the last may
 * wait 30 for e-GP and then write (src/lib/egp-run.ts, src/lib/egp-source.ts).
 */
const TICK_LIMIT_MS = 120_000;

/** The User-Agent of a request to e-GP, from the site's settings as they stand. */
async function agent(): Promise<string> {
	const [site, office] = await Promise.all([
		getSiteSettings(),
		getPluginSettings(OFFICE_CONTACT_PLUGIN.id),
	]);
	const origin = publicOrigin(site);
	if (origin === undefined) throw new Error("ยังไม่ได้ตั้งที่อยู่ของเว็บไซต์");
	return userAgent(origin, officeContactFrom(office));
}

/** What a run calls: the clock, e-GP, the import, and the plugin's own schedule and store. */
function runAccessOf(ctx: PluginContext): RunAccess {
	return {
		now: () => new Date(),
		wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
		isPaused: async () => isPausedBy(await ctx.settings.get(PAUSE_SETTING)),
		async wake(task) {
			const { cron } = ctx;
			if (!cron) throw new Error("the importer has no schedule");
			const next = async () => (await cron.list()).find(({ name }) => name === task)?.nextRunAt;
			let at = await next();
			// Only a task that is not there is asked for: asking again gives one its next time anew,
			// and would pass over a weekly start that is due and not yet called.
			if (at === undefined) {
				await cron.schedule(task, { schedule: SCHEDULE[task] });
				at = await next();
			}
			if (at === undefined) throw new Error(`the importer's task ${task} is not in the schedule`);
			return new Date(at);
		},
		async load() {
			const held = await ctx.kv.getVersioned<Run>(RUN_KEY);
			return held && { run: held.value, revision: held.revision };
		},
		async save(run, revision) {
			const saved = await ctx.kv.compareAndSet(RUN_KEY, revision, run);
			return saved.applied ? saved.revision : null;
		},
		ask: async (url) => askEgp(fetch, await agent(), url),
		write: (notices) =>
			importNotices(
				{ ...accessOf(ctx), addressTaken: (address) => new AddressTaken(address) },
				notices,
			),
		report: (message, cause) => ctx.log.warn(message, cause),
	};
}

/** What the Admin sends the page's route (@emdash-cms/blocks 1.1.0
 * dist/validation-CX9LT920.d.ts `BlockInteraction`). */
interface PageRequest {
	type?: unknown;
	action_id?: unknown;
	values?: { from?: unknown; to?: unknown };
}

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

/** The importer's step after a save or a publication, with what EmDash gives this plugin. */
const followTick = (
	event: { content: Record<string, unknown>; collection: string },
	ctx: PluginContext,
): Promise<void> => followHiddenTick(accessOf(ctx), event);

export function createPlugin() {
	return definePlugin({
		...EGP_IMPORTER_PLUGIN,
		capabilities: ["content:write", "content:publish", "content:restore", "taxonomies:write"],
		storage: { notices: { indexes: ["address"] }, entries: { indexes: ["entryId"] } },
		hooks: {
			"content:afterSave": followTick,
			"content:afterPublish": followTick,
			cron: {
				timeout: TICK_LIMIT_MS,
				handler: ({ name }, ctx) => onSchedule(runAccessOf(ctx), name),
			},
		},
		admin: {
			settingsSchema: IMPORTER_SETTINGS,
			pages: [{ ...IMPORTER_PAGE, icon: "download" }],
		},
		routes: {
			// The Admin's page: the last run, and the form that asks for one by hand (#684).
			admin: {
				methods: ["POST"],
				permission: "content:publish_any",
				handler: async (ctx) => {
					const access = runAccessOf(ctx);
					const { type, action_id, values } = (ctx.input ?? {}) as PageRequest;
					let refused: RefusedRequest | undefined;
					let toast: { message: string; type: "success" } | undefined;
					if (type === "form_submit" && action_id === FETCH_ACTION) {
						const days = { from: values?.from, to: values?.to };
						const answer = await startRun(access, days);
						if ("refusal" in answer) refused = { ...days, ...answer };
						else toast = { message: startedMessage(access.now()), type: "success" };
					}
					const importer = await readImporter(access);
					return { blocks: importerPage(importer, access.now(), refused), toast };
				},
			},
			// Keep each notice given, then write the e-GP Announcement of each address they belong
			// to, once, from every notice held for it (src/lib/egp-importer-writes.ts importNotices).
			// Every notice is read before any is kept, so a list with one that is not whole, or of a
			// kind the importer does not take, changes nothing.
			import: {
				methods: ["POST"],
				permission: "plugins:manage",
				handler: (ctx) => importNotices(accessOf(ctx), readList(ctx.input, readNotice)),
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
