// Removes the synthetic entries, terms and media that a stopped browser suite left on the
// development runtime (#694 retro: two runs ended for low memory left 7 and 61):
//
//   scripts/dev-runtime-env.sh node scripts/remove-synthetic.ts [--apply]
//
// It lists them; with --apply it deletes them for good, and refuses while a Songhealth browser
// suite runs, whose fixtures they would be. An item that holds the suites' mark under a name of its
// own, such as a demo entry a test had changed, is named and left. It acts as the development
// Administrator, whom no production has (cms.helpers.ts devAdminActor). Exit status: 0 with nothing
// left to remove or look at, 1 with something, 2 on a wrong argument.
//
// Then `demo-dataset.ts add` gives back what the suite had borrowed, and
// scripts/dev-runtime-residue.sh counts everything a suite can leave, menu items, bylines,
// redirects and settings too, which this command does not remove.

import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import {
	SYNTHETIC_FIXTURE_MARK,
	cmsRequest,
	deleteMedia,
	deleteSyntheticTerms,
	devAdminActor,
	listNativeItems,
	nativeDataOf,
	nativeRefusalOf,
	permanentlyDeleteEntry,
	scrubEmbeddedSecrets,
	trashEntry,
	type CmsActor,
	type NativeResult,
} from "../tests/browser/cms.helpers.ts";
import { sortLeft, type LeftItem, type Place } from "./remove-synthetic/plan.ts";

const COMMON = fileURLToPath(new URL("dev-runtime-common.sh", import.meta.url));

/** "pid directory" of each Songhealth browser suite's process, a line each. */
function runningSuites(): string {
	return execFileSync("bash", ["-c", '. "$1"; running_suites', "bash", COMMON], {
		encoding: "utf8",
	}).trim();
}

/** The data of the native answer at `path`; a refusal throws. */
async function read(admin: CmsActor, path: string): Promise<Record<string, unknown>> {
	const answer = await cmsRequest(admin, path);
	const data = nativeDataOf(answer);
	if (!answer.ok || data === undefined) throw new Error(`${path}: ${nativeRefusalOf(answer)}`);
	return data;
}

const itemAt = (place: Place, name: unknown, item: unknown): LeftItem => ({
	place,
	name: String(name),
	text: JSON.stringify(item),
});

async function itemsOf(admin: CmsActor): Promise<LeftItem[]> {
	const items: LeftItem[] = [];
	const { items: collections } = await read(admin, "/_emdash/api/schema/collections");
	for (const { slug: collection } of collections as { slug: string }[]) {
		for (const inTrash of [false, true]) {
			const path = `/_emdash/api/content/${collection}${inTrash ? "/trash" : ""}`;
			for (const entry of await listNativeItems(admin, path)) {
				const place = { kind: "entry", collection, id: String(entry.id), inTrash } as const;
				items.push(itemAt(place, entry.slug, entry));
			}
		}
	}
	const { taxonomies } = await read(admin, "/_emdash/api/taxonomies");
	for (const { name: taxonomy } of taxonomies as { name: string }[]) {
		const { terms } = await read(admin, `/_emdash/api/taxonomies/${taxonomy}/terms`);
		for (const term of terms as { slug: string }[])
			items.push(itemAt({ kind: "term", taxonomy, slug: term.slug }, term.slug, term));
	}
	for (const media of await listNativeItems(admin, "/_emdash/api/media"))
		items.push(itemAt({ kind: "media", id: String(media.id) }, media.filename, media));
	return items;
}

/** Deletes the item for good. Returns why it was not deleted, if it was not. */
async function remove(admin: CmsActor, place: Place): Promise<string | undefined> {
	const refusalOf = (answer: NativeResult) => (answer.ok ? undefined : nativeRefusalOf(answer));
	if (place.kind === "term") return (await deleteSyntheticTerms(admin, [place])).at(0);
	if (place.kind === "media") return refusalOf(await deleteMedia(admin, place.id));
	const { collection, id, inTrash } = place;
	if (!inTrash) {
		const refused = refusalOf(await trashEntry(admin, collection, id, { overrideLock: true }));
		if (refused !== undefined) return refused;
	}
	return refusalOf(await permanentlyDeleteEntry(admin, collection, id));
}

function nameOf({ place, name }: LeftItem): string {
	if (place.kind === "media") return `media ${name}`;
	if (place.kind === "term") return `${place.taxonomy} term ${name}`;
	return `${place.collection} ${name}${place.inTrash ? " in trash" : ""}`;
}

async function main(args: string[]): Promise<number> {
	const apply = args.length === 1 && args[0] === "--apply";
	if (args.length > 0 && !apply) {
		console.error("usage: node scripts/remove-synthetic.ts [--apply]");
		return 2;
	}
	const suites = apply ? runningSuites() : "";
	if (suites !== "") {
		console.error(`a browser suite is running, and these may be its fixtures:\n${suites}`);
		return 1;
	}
	const admin = await devAdminActor();
	const left = sortLeft(await itemsOf(admin), SYNTHETIC_FIXTURE_MARK);
	let kept = left.look.length;
	for (const item of left.look) console.log(`look at it, not a suite's own: ${nameOf(item)}`);
	for (const item of left.remove) {
		const refused = apply ? await remove(admin, item.place) : "listed; --apply removes it";
		if (refused !== undefined) kept += 1;
		console.log(`${nameOf(item)}: ${refused ?? "removed"}`);
	}
	console.log(`${left.remove.length} synthetic items, ${left.look.length} to look at`);
	return kept === 0 ? 0 : 1;
}

if (import.meta.main) {
	try {
		process.exitCode = await main(process.argv.slice(2));
	} catch (error) {
		console.error(
			`FAIL: ${scrubEmbeddedSecrets(error instanceof Error ? error.message : String(error))}`,
		);
		process.exitCode = 1;
	}
}
