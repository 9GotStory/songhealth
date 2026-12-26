// What the switch-on of the e-GP importer writes, decided without a runtime (Feature 020 #687; spec
// #680 "The history, and the switch-on"): the notices the pulled files hold and how they go to the
// import path, the redirect table, and the steps that take the 20 old procurement Announcements
// off the site and bring them back. scripts/egp-switch-on/site.ts carries the steps out, and
// scripts/egp-switch-on.ts is the command.

import {
	addressOf,
	countNotices,
	egpAnnouncement,
	readNotice,
	type EgpNotice,
} from "../../src/lib/egp-announcements.ts";
import { FEED_TYPES, readFeed, readPage, type Answer } from "../../src/lib/egp-source.ts";
import { OwnWords } from "../command-failure.ts";

// ---------------------------------------------------------------------------
// The redirect table
// ---------------------------------------------------------------------------

/**
 * The e-GP project of each old notice, from procurement-1 to procurement-20, and none for one that
 * goes to the list. Matched by hand and checked by the Product Owner (#687 comment 8084935689):
 * procurement-5 has no notice on e-GP, and 18 to 20 are auction sales, which e-GP does not list.
 */
const PROJECTS: readonly (string | undefined)[] = [
	"67129074717",
	"67129404651",
	"67129290854",
	"68019594359",
	undefined,
	"68039038735",
	"68029276610",
	"68029199532",
	"68029477018",
	"68039194544",
	"68059264766",
	"68099403964",
	"68099377697",
	"68099242107",
	"68089624190",
	"68059034353",
	"68049311138",
	undefined,
	undefined,
	undefined,
];

/** The list an old notice without an e-GP Announcement goes to. */
export const LIST = "/announcements";

/** One old notice: the slug its Announcement and its Document share, and where it goes. */
export interface OldNotice {
	slug: string;
	/** The e-GP Announcement's slug, or none for the list. */
	successor: string | undefined;
}

export const OLD_NOTICES: readonly OldNotice[] = PROJECTS.map((project, index) => ({
	slug: `procurement-${index + 1}`,
	successor: project && addressOf({ type: "W0", projectId: project, seqNo: 1 }),
}));

/** One row of the redirect table. */
export interface TableRow {
	source: string;
	destination: string;
	/** Where the migration's redirect sends a Legacy address, which an undo gives it back. */
	before?: string;
}

/**
 * The redirect table: of each old notice its Legacy address, its Announcement's and its Document's.
 * A Legacy address has a redirect from the migration (scripts/migration/import-plan.ts), which is
 * changed and not left to pass through a second one.
 */
export const REDIRECT_TABLE: readonly TableRow[] = OLD_NOTICES.flatMap(({ slug, successor }) => {
	const destination = successor === undefined ? LIST : `${LIST}/${successor}`;
	return [
		{ source: `/procurement/${slug}/`, destination, before: `${LIST}/${slug}` },
		{ source: `${LIST}/${slug}`, destination },
		{ source: `/documents/${slug}`, destination },
	];
});

/** A redirect as EmDash lists it (emdash 1.1.0 src/database/repositories/redirect.ts Redirect). */
export interface HeldRedirect {
	id: string;
	source: string;
	destination: string;
	type: number;
	enabled: boolean;
}

/** What to do to a site's redirects, and how many of the table's need nothing. */
export interface RedirectSteps {
	create: { source: string; destination: string }[];
	update: { id: string; source: string; destination: string }[];
	remove: { id: string; source: string }[];
	asWanted: number;
	/** The sources whose redirect somebody has since sent elsewhere, which an undo leaves. */
	left: string[];
	/** The redirects changed that went to neither place the table knows, and where they went. */
	replaced: { source: string; destination: string }[];
}

const noSteps = (): RedirectSteps => ({
	create: [],
	update: [],
	remove: [],
	asWanted: 0,
	left: [],
	replaced: [],
});

/**
 * EmDash matches an address with or without its last slash, so two such sources are one (emdash
 * 1.1.0 src/astro/middleware/redirect.ts).
 */
const withoutSlash = (source: string): string => source.replace(/(?<=.)\/$/, "");

function heldFor(row: TableRow, held: readonly HeldRedirect[]): HeldRedirect | undefined {
	const found = held.filter(({ source }) => withoutSlash(source) === withoutSlash(row.source));
	if (found.length > 1) throw new OwnWords(`${row.source} has ${found.length} redirects`);
	return found[0];
}

const isWanted = (held: HeldRedirect, destination: string): boolean =>
	held.destination === destination && held.type === 301 && held.enabled;

/** The steps that give a site which holds `held` every redirect of the table. */
export function redirectSteps(held: readonly HeldRedirect[]): RedirectSteps {
	const steps = noSteps();
	for (const row of REDIRECT_TABLE) {
		const { source, destination, before } = row;
		const found = heldFor(row, held);
		if (found === undefined) steps.create.push({ source, destination });
		else if (isWanted(found, destination)) steps.asWanted += 1;
		else {
			steps.update.push({ id: found.id, source, destination });
			if (found.destination !== destination && found.destination !== before) {
				steps.replaced.push({ source, destination: found.destination });
			}
		}
	}
	return steps;
}

/**
 * The steps that give the site the migration's redirects again: a Legacy address goes to its old
 * Announcement, and the others lose theirs. One sent elsewhere since is left as it is.
 */
export function undoRedirectSteps(held: readonly HeldRedirect[]): RedirectSteps {
	const steps = noSteps();
	for (const row of REDIRECT_TABLE) {
		const { source, before } = row;
		const found = heldFor(row, held);
		if (found === undefined) {
			if (before === undefined) steps.asWanted += 1;
			else steps.create.push({ source, destination: before });
		} else if (before !== undefined && isWanted(found, before)) {
			steps.asWanted += 1;
		} else if (found.destination !== row.destination && found.destination !== before) {
			steps.left.push(source);
		} else if (before === undefined) {
			steps.remove.push({ id: found.id, source });
		} else {
			steps.update.push({ id: found.id, source, destination: before });
		}
	}
	return steps;
}

/** What hides the old entries from a visitor: a redirect of the table at an entry's own address. */
export function hiddenByRedirects(held: readonly HeldRedirect[]): string[] {
	const hidden = REDIRECT_TABLE.filter(
		(row) => row.before === undefined && heldFor(row, held)?.destination === row.destination,
	);
	return hidden.length === 0
		? []
		: [`${hidden.length} old addresses are redirected: run undo-redirects first`];
}

// ---------------------------------------------------------------------------
// The old entries
// ---------------------------------------------------------------------------

/**
 * An entry as EmDash's content list or its trash gives it (emdash 1.1.0
 * src/database/repositories/types.ts ContentItem).
 */
export interface Entry {
	id: string;
	slug: string | null;
	status: string;
	publishedAt: string | null;
	liveRevisionId?: string | null;
	draftRevisionId?: string | null;
	data: Record<string, unknown>;
}

/** The entries of one collection, on the site or a draft of it, and in the trash. */
interface Held {
	live: readonly Entry[];
	trash: readonly Entry[];
}

/** The collections an old notice has an entry in. */
export const OLD_COLLECTIONS = ["announcements", "documents"] as const;
export type Collection = (typeof OLD_COLLECTIONS)[number];
export type Site = Record<Collection, Held>;

export interface EntryStep {
	collection: Collection;
	id: string;
	slug: string;
	/** Of an entry to bring back: whether it is in the trash still, and the date it had. */
	inTrash: boolean;
	publishedAt: string | null;
}

/** The steps a site needs, how many entries need none, and what stands in the way of them all. */
export interface EntrySteps {
	steps: EntryStep[];
	done: number;
	refusals: string[];
}

const slugsOf = (entries: readonly Entry[]) => new Map(entries.map((entry) => [entry.slug, entry]));

const stepOf = (collection: Collection, slug: string, entry: Entry, inTrash: boolean) => ({
	collection,
	id: entry.id,
	slug,
	inTrash,
	publishedAt: entry.publishedAt,
});

/** Reads the old entries of each collection in turn: `judge` has each one's place on the site. */
function eachOld(
	site: Site,
	order: readonly Collection[],
	judge: (at: {
		collection: Collection;
		slug: string;
		live?: Entry;
		trashed?: Entry;
	}) => EntryStep | "done" | { refusal: string },
): EntrySteps {
	const result: EntrySteps = { steps: [], done: 0, refusals: [] };
	for (const collection of order) {
		const live = slugsOf(site[collection].live);
		const trash = slugsOf(site[collection].trash);
		for (const { slug } of OLD_NOTICES) {
			const at = { collection, slug, live: live.get(slug), trashed: trash.get(slug) };
			const answer =
				at.live === undefined && at.trashed === undefined
					? { refusal: "is neither on the site nor in the trash" }
					: judge(at);
			if (answer === "done") result.done += 1;
			else if ("refusal" in answer) {
				result.refusals.push(`${collection}/${slug} ${answer.refusal}`);
			} else result.steps.push(answer);
		}
	}
	return result;
}

/** Whether staff saved a change of an entry that they have not published. */
export const hasUnpublishedChange = ({ draftRevisionId, liveRevisionId }: Entry): boolean =>
	draftRevisionId != null && draftRevisionId !== liveRevisionId;

/** The e-GP Announcements of the table that are not on the site, each as a reason to stop. */
export function missingSuccessors(site: Site): string[] {
	const announcements = slugsOf(site.announcements.live);
	return OLD_NOTICES.flatMap(({ successor }) =>
		successor === undefined || announcements.get(successor)?.status === "published"
			? []
			: `announcements/${successor} is not published: import the history, or see whether it is Hidden`,
	);
}

/**
 * The steps that move the old Announcements, then their Documents, to the trash. An entry that is
 * not published, or holds a change nobody published, refuses the whole step, since bringing it back
 * publishes it (`putBackSteps`). So does an e-GP Announcement of the table that is not on the site.
 */
export function takeOutSteps(site: Site): EntrySteps {
	const result = eachOld(site, OLD_COLLECTIONS, ({ collection, slug, live }) => {
		if (live === undefined) return "done";
		if (live.status !== "published") return { refusal: "is not published" };
		if (hasUnpublishedChange(live)) return { refusal: "holds a change that is not published" };
		return stepOf(collection, slug, live, false);
	});
	result.refusals.push(...missingSuccessors(site));
	return result;
}

/**
 * The steps that bring the old Documents, then their Announcements, back with the date each had.
 * EmDash restores an entry as a draft (emdash 1.1.0 src/database/repositories/content.ts
 * `restore`), so each is published again; one an earlier run restored and did not publish is
 * published now.
 */
export const putBackSteps = (site: Site): EntrySteps =>
	eachOld(site, ["documents", "announcements"], ({ collection, slug, live, trashed }) => {
		if (live?.status === "published") return "done";
		return live === undefined
			? stepOf(collection, slug, trashed!, true)
			: stepOf(collection, slug, live, false);
	});

/** A Document's file: its Media Library item, and the key its address ends in. */
export interface OldFile {
	slug: string;
	mediaId: string;
	storageKey: string;
}

/** The file an entry's `file` field names, as the Admin's picker saves it, or none. */
function fileOf(slug: string, { data }: Entry): OldFile | undefined {
	const file = data.file as { id?: unknown; meta?: { storageKey?: unknown } } | null | undefined;
	const mediaId = file?.id;
	const storageKey = file?.meta?.storageKey;
	return typeof mediaId === "string" && typeof storageKey === "string"
		? { slug, mediaId, storageKey }
		: undefined;
}

/** The old Documents' files, read from the entries wherever they are. */
export function oldFiles(site: Site): { files: OldFile[]; refusals: string[] } {
	const entries = slugsOf([...site.documents.live, ...site.documents.trash]);
	const files: OldFile[] = [];
	const refusals: string[] = [];
	for (const { slug } of OLD_NOTICES) {
		const entry = entries.get(slug);
		const file = entry && fileOf(slug, entry);
		if (file) files.push(file);
		else refusals.push(`documents/${slug} names no file`);
	}
	return { files, refusals };
}

/**
 * What stands in the way of deleting `files` for good: an old entry that is not in the trash, or a
 * file that another entry holds, since EmDash deletes a file whether it is used or not (emdash
 * 1.1.0 src/api/handlers/media.ts `handleMediaDelete`). `entries` are the other entries that may
 * hold one, by collection. Each is named by its id: a draft's slug can hold words nobody published.
 */
export function deleteFilesRefusals(
	site: Site,
	files: readonly OldFile[],
	entries: Readonly<Record<string, readonly Entry[]>>,
): string[] {
	const refusals: string[] = [];
	for (const collection of OLD_COLLECTIONS) {
		const trash = slugsOf(site[collection].trash);
		for (const { slug } of OLD_NOTICES) {
			if (!trash.has(slug)) refusals.push(`${collection}/${slug} is not in the trash`);
		}
	}
	for (const [collection, held] of Object.entries(entries)) {
		for (const entry of held) {
			const text = JSON.stringify(entry);
			for (const { slug, mediaId, storageKey } of files) {
				if (text.includes(mediaId) || text.includes(storageKey)) {
					refusals.push(`${collection}/${entry.id} uses the file of documents/${slug}`);
				}
			}
		}
	}
	return refusals;
}

// ---------------------------------------------------------------------------
// The history
// ---------------------------------------------------------------------------

/** A feed's answer as it was pulled: the type its request named, and its bytes. */
export interface PulledFeed {
	type: string;
	body: ArrayBuffer;
}

/** The page of a notice as it was pulled, with the status it came with. */
export type PulledPage = Answer & { status: number };

/**
 * Every notice the pulled feeds list, each with its page's text, read as the importer reads them.
 * A feed or a page it cannot read whole refuses them all, by how many there are of each.
 */
export function readHistory(
	feeds: readonly PulledFeed[],
	pageOf: (link: string) => PulledPage | undefined,
): EgpNotice[] {
	const notices: EgpNotice[] = [];
	const wrong = new Map<string, number>();
	const refuse = (what: string) => wrong.set(what, (wrong.get(what) ?? 0) + 1);
	for (const { type, body } of feeds) {
		const known = FEED_TYPES.find((feedType) => feedType === type);
		if (known === undefined) {
			refuse("a feed of a type the importer does not take");
			continue;
		}
		const feed = readFeed({ type: "text/xml", body }, known);
		for (const _ of feed.unread) refuse("an item of a feed the reader does not take");
		for (const listing of feed.notices) {
			const page = pageOf(listing.link);
			if (page === undefined) refuse("a notice whose page was not pulled");
			else if (page.status !== 200) refuse("a page that did not answer 200");
			else {
				const notice = readNotice({ ...listing, ...readPage(page, listing) });
				if ("refusal" in notice) refuse("a notice the import path does not take");
				else notices.push(notice.value);
			}
		}
	}
	if (wrong.size > 0) {
		const counts = [...wrong].map(([what, count]) => `${what}: ${count}`);
		throw new OwnWords(`the pulled files are not whole: ${counts.join("; ")}`);
	}
	return notices;
}

/** The notices of each e-GP Announcement, in the order the feeds gave the first of them. */
const byAddress = (notices: readonly EgpNotice[]): EgpNotice[][] => [
	...Map.groupBy(notices, addressOf).values(),
];

/** How the title opens of an e-GP Announcement whose latest notice is of each kind counted. */
const ENDS = {
	winner: "ประกาศผู้ชนะการเสนอราคา ",
	cancellation: "ยกเลิกประกาศผู้ชนะการเสนอราคา ",
	plan: "แผนการจัดซื้อจัดจ้าง ",
} as const;

/** What the pulled files hold, in counts. */
export interface HistoryCounts {
	/** The feeds' items: a plan has one for each thing it buys. */
	listings: number;
	notices: number;
	announcements: number;
	winner: number;
	cancellation: number;
	plan: number;
	other: number;
	withoutText: number;
}

export function historyCounts(notices: readonly EgpNotice[]): HistoryCounts {
	const counts: HistoryCounts = {
		listings: notices.length,
		notices: countNotices([...notices]),
		announcements: 0,
		winner: 0,
		cancellation: 0,
		plan: 0,
		other: 0,
		withoutText: 0,
	};
	for (const held of byAddress(notices)) {
		const { title, details } = egpAnnouncement(held);
		const end = (["winner", "cancellation", "plan"] as const).find((kind) =>
			title.startsWith(ENDS[kind]),
		);
		counts.announcements += 1;
		counts[end ?? "other"] += 1;
		if (details.some(({ _key }) => _key === "no-text")) counts.withoutText += 1;
	}
	return counts;
}

/**
 * The lists the import path is given, each of `size` e-GP Announcements at most. An Announcement's
 * notices are never parted: the path counts a plan's listings as one notice within a list.
 */
export function importLists(notices: readonly EgpNotice[], size: number): EgpNotice[][] {
	const groups = byAddress(notices);
	return Array.from({ length: Math.ceil(groups.length / size) }, (_, index) =>
		groups.slice(index * size, (index + 1) * size).flat(),
	);
}
