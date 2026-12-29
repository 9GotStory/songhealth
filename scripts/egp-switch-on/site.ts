// What the switch-on command does on a site (#687): it reads and writes through EmDash's native
// APIs and the importer's own import path, with the helpers the migration and the demo dataset use
// (tests/browser/cms.helpers.ts). What to do comes from scripts/egp-switch-on/plan.ts; this module
// carries it out, a step at a time, and stops at the first refusal.

import { PROCUREMENT_TYPE } from "../../src/lib/announcement-types.ts";
import { EGP_IMPORTER_PLUGIN } from "../../src/lib/egp-announcements.ts";
import type { EgpNotice } from "../../src/lib/egp-announcements.ts";
import * as helpers from "../../tests/browser/cms.helpers.ts";
import { OwnWords } from "../command-failure.ts";
import {
	LIST,
	OLD_COLLECTIONS,
	OLD_NOTICES,
	REDIRECT_TABLE,
	hasUnpublishedChange,
	type Collection,
	type Entry,
	type EntryStep,
	type HeldRedirect,
	type OldFile,
	type RedirectSteps,
	type Site,
} from "./plan.ts";

const API = "/_emdash/api";

/** The Administrator whose API token is in `tokenFile`, a 0600 file, which is never printed. */
export async function administrator(origin: string, tokenFile: string): Promise<helpers.CmsActor> {
	return helpers.createPatActor({
		baseUrl: origin,
		token: await helpers.loadDevAccessToken(tokenFile),
		expected: { role: helpers.NATIVE_ROLES.administrator },
	});
}

/** What a request answered, or a refusal that says what was being done. */
function taken(what: string, result: helpers.NativeResult): helpers.NativeResult {
	if (!result.ok) throw new OwnWords(`${what}: ${helpers.nativeRefusalOf(result)}`);
	return result;
}

const call = async (
	admin: helpers.CmsActor,
	what: string,
	path: string,
	options: helpers.CmsRequestOptions = {},
) => taken(what, await helpers.cmsRequest(admin, `${API}${path}`, options));

const entriesAt = async (admin: helpers.CmsActor, path: string): Promise<Entry[]> =>
	(await helpers.listNativeItems(admin, `${API}/content/${path}`)) as unknown as Entry[];

/** The Announcements and the Documents of the site, those in the trash too. */
export async function readSite(admin: helpers.CmsActor): Promise<Site> {
	const held = async (collection: Collection) => ({
		live: await entriesAt(admin, collection),
		trash: await entriesAt(admin, `${collection}/trash`),
	});
	return { announcements: await held("announcements"), documents: await held("documents") };
}

const OLD_SLUGS = new Set<string | null>(OLD_NOTICES.map(({ slug }) => slug));

/** The saved revisions of an entry, in the trash or not, the newest first, 100 at most. */
async function revisionsOf(
	admin: helpers.CmsActor,
	collection: string,
	{ id }: Entry,
): Promise<Pick<Entry, "id" | "data">[]> {
	const path = `/content/${collection}/${id}/revisions?limit=100`;
	const answer = await call(admin, `reading the revisions of ${collection}/${id}`, path);
	return helpers.nativeDataOf(answer)?.items as Pick<Entry, "id" | "data">[];
}

/**
 * Every entry but the old ones in the trash, by collection, for `deleteFilesRefusals`. Both lists
 * give an entry's published fields alone, so an unpublished change is read from its revision, and
 * of an entry in the trash, whose list does not say whether it has one, the newest revision (emdash
 * 1.1.0 src/api/handlers/content.ts `handleContentListTrashed`, src/api/handlers/revision.ts
 * `handleRevisionList`). EmDash's own list of a file's uses is complete only once the Administrator
 * has indexed the site for it (docs/agents/emdash-1.1.0.md).
 */
export async function readEntries(
	admin: helpers.CmsActor,
	collections: readonly string[],
): Promise<Record<string, Entry[]>> {
	const entries: Record<string, Entry[]> = {};
	for (const collection of collections) {
		const live = await entriesAt(admin, collection);
		const changes: Entry[] = [];
		for (const entry of live.filter(hasUnpublishedChange)) {
			const revisions = await revisionsOf(admin, collection, entry);
			const change = revisions.find(({ id }) => id === entry.draftRevisionId);
			if (change === undefined) {
				throw new OwnWords(`the unpublished change of ${collection}/${entry.id} cannot be read`);
			}
			changes.push({ ...entry, data: change.data });
		}
		const old = (OLD_COLLECTIONS as readonly string[]).includes(collection);
		const trash = await entriesAt(admin, `${collection}/trash`);
		const others = trash.filter(({ slug }) => !old || !OLD_SLUGS.has(slug));
		for (const entry of others) {
			const [newest] = await revisionsOf(admin, collection, entry);
			if (newest !== undefined) changes.push({ ...entry, data: newest.data });
		}
		entries[collection] = [...live, ...changes, ...others];
	}
	return entries;
}

export const readRedirects = async (admin: helpers.CmsActor): Promise<HeldRedirect[]> =>
	(await helpers.listNativeItems(admin, `${API}/redirects`)) as unknown as HeldRedirect[];

/** What one list the import path took came to. */
export interface Imported {
	created: number;
	rewritten: number;
}

/** Gives one list of notices to the importer's import path (src/plugins/egp-importer.ts). */
export async function importList(admin: helpers.CmsActor, notices: EgpNotice[]): Promise<Imported> {
	const answer = helpers.nativeDataOf(
		await call(admin, "the import path", `/plugins/${EGP_IMPORTER_PLUGIN.id}/import`, {
			method: "POST",
			body: { notices },
		}),
	);
	const { created, rewritten } = answer ?? {};
	if (typeof created !== "number" || typeof rewritten !== "number") {
		throw new OwnWords("the import path did not answer with its counts");
	}
	return { created, rewritten };
}

export async function takeOut(admin: helpers.CmsActor, steps: readonly EntryStep[]): Promise<void> {
	for (const { collection, id, slug } of steps) {
		taken(
			`moving ${collection}/${slug} to the trash`,
			await helpers.trashEntry(admin, collection, id),
		);
	}
}

export async function putBack(admin: helpers.CmsActor, steps: readonly EntryStep[]): Promise<void> {
	for (const { collection, id, slug, inTrash, publishedAt } of steps) {
		const name = `${collection}/${slug}`;
		if (inTrash) taken(`restoring ${name}`, await helpers.restoreEntry(admin, collection, id));
		taken(
			`publishing ${name}`,
			await helpers.publishEntry(admin, collection, id, { publishedAt: publishedAt ?? undefined }),
		);
	}
}

export async function changeRedirects(
	admin: helpers.CmsActor,
	{ remove, update, create }: RedirectSteps,
): Promise<void> {
	for (const { id, source } of remove) {
		await call(admin, `removing the redirect ${source}`, `/redirects/${id}`, { method: "DELETE" });
	}
	for (const { id, source, destination } of update) {
		await call(admin, `changing the redirect ${source}`, `/redirects/${id}`, {
			method: "PUT",
			body: { destination, type: 301, enabled: true },
		});
	}
	for (const { source, destination } of create) {
		await call(admin, `making the redirect ${source}`, "/redirects", {
			method: "POST",
			body: { source, destination, type: 301 },
		});
	}
}

/** Those of `files` the Media Library still holds. */
export async function heldFiles(
	admin: helpers.CmsActor,
	files: readonly OldFile[],
): Promise<OldFile[]> {
	const held: OldFile[] = [];
	for (const file of files) {
		const read = await helpers.readMedia(admin, file.mediaId);
		if (read.status === 404) continue;
		taken(`reading the file of documents/${file.slug}`, read);
		held.push(file);
	}
	return held;
}

/** What an address answers a visitor: its status, and where a redirect sends them. */
async function visit(origin: string, path: string) {
	const response = await fetch(new URL(path, origin), { redirect: "manual" });
	await response.arrayBuffer();
	const location = response.headers.get("location");
	return {
		status: response.status,
		to: location === null ? undefined : new URL(location, origin).pathname,
	};
}

/** Deletes for good each of `files` the Media Library still holds, and says how many it did. */
export async function deleteFiles(
	admin: helpers.CmsActor,
	files: readonly OldFile[],
): Promise<number> {
	const there = await heldFiles(admin, files);
	for (const { slug, mediaId } of there) {
		taken(`deleting the file of documents/${slug}`, await helpers.deleteMedia(admin, mediaId));
	}
	return there.length;
}

/**
 * The deleted files whose address does not answer 404 to a visitor, each with what it answers.
 * EmDash deletes the item first, and a file its storage did not give up then stays until a later
 * cleanup (emdash 1.1.0 src/api/handlers/media.ts `handleMediaDelete`).
 */
export async function filesStillServed(
	admin: helpers.CmsActor,
	files: readonly OldFile[],
): Promise<string[]> {
	const served: string[] = [];
	for (const { slug, storageKey } of files) {
		const { status } = await visit(admin.baseUrl, `${API}/media/file/${storageKey}`);
		if (status !== 404) {
			served.push(`the file of documents/${slug} is deleted and still answers ${status}`);
		}
	}
	return served;
}

/** An address and what it answers a visitor, as a line. */
const answers = (path: string, { status, to }: Awaited<ReturnType<typeof visit>>): string =>
	`${path} answers ${status}${to === undefined ? "" : ` to ${to}`}`;

/** The table's addresses that do not answer as before the switch-on: a page, or a Legacy 301. */
export async function notAsBefore(admin: helpers.CmsActor): Promise<string[]> {
	const wrong: string[] = [];
	for (const { source, before } of REDIRECT_TABLE) {
		const answer = await visit(admin.baseUrl, source);
		if (answer.status !== (before === undefined ? 200 : 301) || answer.to !== before) {
			wrong.push(answers(source, answer));
		}
	}
	return wrong;
}

/** What a visitor meets at the table's addresses, and what the site holds. */
export interface Findings {
	/** The table's addresses that do not answer one 301 to their target, each with what it does. */
	redirects: string[];
	/** The targets that do not answer 200. */
	targets: string[];
	/** How many targets were read. */
	targetsRead: number;
	/** The old entries that are not in the trash. */
	standing: string[];
	/** The e-GP Announcements on the site, and those off it, such as a Hidden one. */
	published: number;
	unpublished: number;
	/** The published procurement Announcements that are neither the importer's nor old ones. */
	others: string[];
}

export async function findings(admin: helpers.CmsActor): Promise<Findings> {
	const redirects: string[] = [];
	for (const { source, destination } of REDIRECT_TABLE) {
		const answer = await visit(admin.baseUrl, source);
		if (answer.status !== 301 || answer.to !== destination) redirects.push(answers(source, answer));
	}
	const targets: string[] = [];
	const addresses = new Set(REDIRECT_TABLE.map(({ destination }) => destination));
	for (const address of addresses) {
		const answer = await visit(admin.baseUrl, address);
		if (answer.status !== 200) targets.push(answers(address, answer));
	}
	const site = await readSite(admin);
	const standing = OLD_COLLECTIONS.flatMap((collection) =>
		site[collection].live
			.filter(({ slug }) => OLD_SLUGS.has(slug))
			.map(({ slug }) => `${collection}/${slug}`),
	);
	const isImporters = ({ slug }: Entry) => slug?.startsWith("egp-") === true;
	const importers = site.announcements.live.filter(isImporters);
	const published = importers.filter(({ status }) => status === "published").length;
	const others: string[] = [];
	for (const entry of site.announcements.live) {
		const { id, slug, status } = entry;
		if (status !== "published" || OLD_SLUGS.has(slug) || isImporters(entry)) continue;
		const answer = await call(
			admin,
			`reading the type of announcements/${slug ?? id}`,
			`/content/announcements/${id}/terms/announcement_type`,
		);
		const terms = helpers.nativeDataOf(answer)?.terms as { slug: string }[] | undefined;
		if (terms?.some((term) => term.slug === PROCUREMENT_TYPE)) others.push(`${LIST}/${slug ?? id}`);
	}
	return {
		redirects,
		targets,
		targetsRead: addresses.size,
		standing,
		published,
		unpublished: importers.length - published,
		others,
	};
}
