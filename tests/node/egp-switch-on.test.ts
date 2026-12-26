// The switch-on's decisions (scripts/egp-switch-on/plan.ts, #687): the redirect table, the steps
// each command takes from what a site holds, and the reading of the pulled files. The command run
// whole is egp-switch-on-command.test.ts.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	OLD_NOTICES,
	REDIRECT_TABLE,
	deleteFilesRefusals,
	historyCounts,
	importLists,
	oldFiles,
	putBackSteps,
	readHistory,
	redirectSteps,
	takeOutSteps,
	undoRedirectSteps,
	type Entry,
	type HeldRedirect,
} from "../../scripts/egp-switch-on/plan.ts";
import { noticeOf, planItem, winnerNotice } from "./egp-notices.helpers.ts";
import {
	WINNER_LINES,
	answer,
	feedAnswer,
	feedItem,
	feedLink,
	pageLink,
	pageText,
	winnerContent,
} from "./egp-source.helpers.ts";

const LEGACY = REDIRECT_TABLE.filter(({ before }) => before !== undefined);

/** A redirect the site holds. */
const held = (source: string, destination: string, changes: Partial<HeldRedirect> = {}) => ({
	id: `id of ${source}`,
	source,
	destination,
	type: 301,
	enabled: true,
	...changes,
});

describe("the redirect table", () => {
	it("holds three addresses of each of the 20 old notices, each once", () => {
		assert.equal(REDIRECT_TABLE.length, 60);
		assert.deepEqual(
			REDIRECT_TABLE.map(({ source }) => source),
			Array.from({ length: 20 }, (_, i) => `procurement-${i + 1}`).flatMap((slug) => [
				`/procurement/${slug}/`,
				`/announcements/${slug}`,
				`/documents/${slug}`,
			]),
		);
	});

	it("sends 16 notices to 16 results, and the one without a match and the sales to the list", () => {
		const results = new Set(OLD_NOTICES.flatMap(({ successor }) => successor ?? []));
		assert.equal(results.size, 16);
		for (const slug of results) assert.match(slug, /^egp-\d{11}-result$/);
		const toList = REDIRECT_TABLE.filter(({ destination }) => destination === "/announcements");
		assert.deepEqual(
			[...new Set(toList.map(({ source }) => /\d+/.exec(source)![0]))],
			["5", "18", "19", "20"],
		);
		assert.equal(toList.length, 12);
		for (const { source, destination } of REDIRECT_TABLE) {
			const { successor } = OLD_NOTICES[Number(/\d+/.exec(source)![0]) - 1];
			assert.equal(destination, successor ? `/announcements/${successor}` : "/announcements");
		}
	});
});

describe("redirectSteps", () => {
	it("changes a redirect the site holds, whatever its last slash, its type or its state", () => {
		const [first, , , second, , , third] = REDIRECT_TABLE;
		const steps = redirectSteps([
			held("/procurement/procurement-1", first.before!),
			held(second.source, second.destination, { type: 302 }),
			held(third.source, third.destination, { enabled: false }),
			held("/documents/procurement-1", "/announcements/egp-67129074717-result"),
			held("/", "/home"),
		]);
		assert.deepEqual(steps.update, [
			{
				id: "id of /procurement/procurement-1",
				source: first.source,
				destination: first.destination,
			},
			{ id: `id of ${second.source}`, source: second.source, destination: second.destination },
			{ id: `id of ${third.source}`, source: third.source, destination: third.destination },
		]);
		assert.deepEqual(steps.replaced, []);
		assert.equal(steps.asWanted, 1);
		assert.equal(steps.create.length, 56);
		assert.deepEqual(steps.remove, []);
	});

	it("refuses an address that has two redirects, one with its last slash", () => {
		const twice = [
			held("/procurement/procurement-2", "/a"),
			held("/procurement/procurement-2/", "/b"),
		];
		const message = /^\/procurement\/procurement-2\/ has 2 redirects$/;
		assert.throws(() => redirectSteps(twice), { message });
		assert.throws(() => undoRedirectSteps(twice), { message });
	});
});

describe("undoRedirectSteps", () => {
	it("finds nothing to undo where the migration's redirects stand alone", () => {
		const steps = undoRedirectSteps(LEGACY.map(({ source, before }) => held(source, before!)));
		assert.equal(steps.asWanted, 60);
		assert.deepEqual([steps.create, steps.update, steps.remove, steps.left], [[], [], [], []]);
	});

	it("puts right a Legacy redirect that is switched off or of another type", () => {
		const [first, second] = LEGACY;
		const { update, asWanted } = undoRedirectSteps([
			held(first.source, first.before!, { enabled: false }),
			held(second.source, second.before!, { type: 302 }),
		]);
		assert.deepEqual(
			update.map(({ source, destination }) => [source, destination]),
			[first, second].map(({ source, before }) => [source, before]),
		);
		assert.equal(asWanted, 40);
	});

	it("makes a Legacy redirect that is gone, and leaves the others gone", () => {
		const steps = undoRedirectSteps([]);
		assert.equal(steps.create.length, 20);
		assert.deepEqual(steps.create[0], {
			source: "/procurement/procurement-1/",
			destination: "/announcements/procurement-1",
		});
		assert.equal(steps.asWanted, 40);
	});

	it("leaves one that was sent elsewhere, of either kind", () => {
		const steps = undoRedirectSteps([
			held("/procurement/procurement-1/", "/x"),
			held("/documents/procurement-1", "/y"),
		]);
		assert.deepEqual(steps.left, ["/procurement/procurement-1/", "/documents/procurement-1"]);
		assert.deepEqual([steps.update, steps.remove], [[], []]);
	});
});

const entry = (slug: string, changes: Partial<Entry> = {}): Entry => ({
	id: `id of ${slug}`,
	slug,
	status: "published",
	publishedAt: "2031-01-02T03:00:00.000Z",
	liveRevisionId: "live",
	draftRevisionId: null,
	data: { file: { id: `media of ${slug}`, meta: { storageKey: `key of ${slug}` } } },
	...changes,
});

/** The site after the history import: the old entries published, and the table's e-GP ones. */
function imported(): {
	announcements: { live: Entry[]; trash: Entry[] };
	documents: { live: Entry[]; trash: Entry[] };
} {
	const old = () => OLD_NOTICES.map(({ slug }) => entry(slug));
	const results = OLD_NOTICES.flatMap(({ successor }) => (successor ? [entry(successor)] : []));
	return {
		announcements: { live: [...old(), ...results], trash: [] },
		documents: { live: old(), trash: [] },
	};
}

/** Changes the entry `slug` of a list. */
const change = (entries: Entry[], slug: string, changes: Partial<Entry>) =>
	Object.assign(
		entries.find((one) => one.slug === slug)!,
		changes,
	);

describe("takeOutSteps", () => {
	it("refuses an entry staff unpublished, one with a saved change, and one deleted for good", () => {
		const site = imported();
		change(site.announcements.live, "procurement-1", { status: "draft" });
		change(site.announcements.live, "procurement-2", { draftRevisionId: "draft" });
		change(site.documents.live, "procurement-3", { draftRevisionId: "live" });
		site.documents.live = site.documents.live.filter(({ slug }) => slug !== "procurement-4");
		assert.deepEqual(takeOutSteps(site).refusals, [
			"announcements/procurement-1 is not published",
			"announcements/procurement-2 holds a change that is not published",
			"documents/procurement-4 is neither on the site nor in the trash",
		]);
	});

	it("refuses while an e-GP Announcement of the table is missing or off the site", () => {
		const site = imported();
		change(site.announcements.live, "egp-68049311138-result", { status: "draft" });
		site.announcements.live = site.announcements.live.filter(
			({ slug }) => slug !== "egp-67129074717-result",
		);
		const why = "is not published: import the history, or see whether it is Hidden";
		assert.deepEqual(takeOutSteps(site).refusals, [
			`announcements/egp-67129074717-result ${why}`,
			`announcements/egp-68049311138-result ${why}`,
		]);
	});
});

describe("putBackSteps", () => {
	it("reads each entry's place: published, a draft, in the trash, or gone", () => {
		const site = imported();
		const [first, second, third, ...rest] = site.documents.live;
		site.documents = { live: [first, { ...second, status: "draft" }], trash: rest };
		const { steps, done, refusals } = putBackSteps(site);
		assert.deepEqual(refusals, [`documents/${third.slug} is neither on the site nor in the trash`]);
		assert.equal(done, 21);
		assert.deepEqual(steps.slice(0, 2), [
			{
				collection: "documents",
				id: "id of procurement-2",
				slug: "procurement-2",
				inTrash: false,
				publishedAt: "2031-01-02T03:00:00.000Z",
			},
			{
				collection: "documents",
				id: "id of procurement-4",
				slug: "procurement-4",
				inTrash: true,
				publishedAt: "2031-01-02T03:00:00.000Z",
			},
		]);
	});
});

describe("the old Documents' files", () => {
	it("are read from an entry on the site and one in the trash, and one without a file is named", () => {
		const site = imported();
		site.documents.trash = site.documents.live.splice(10);
		change(site.documents.live, "procurement-1", { data: { file: null } });
		change(site.documents.trash, "procurement-20", { data: {} });
		const { files, refusals } = oldFiles(site);
		assert.deepEqual(refusals, [
			"documents/procurement-1 names no file",
			"documents/procurement-20 names no file",
		]);
		assert.equal(files.length, 18);
		assert.deepEqual(files[17], {
			slug: "procurement-19",
			mediaId: "media of procurement-19",
			storageKey: "key of procurement-19",
		});
	});

	it("are not deleted while an entry names one by its id or by its key", () => {
		const site = imported();
		site.announcements.trash = site.announcements.live.splice(0, 20);
		site.documents = { live: [], trash: site.documents.live };
		const { files } = oldFiles(site);
		assert.deepEqual(deleteFilesRefusals(site, files, { pages: [entry("a", { data: {} })] }), []);
		assert.deepEqual(
			deleteFilesRefusals(site, files, {
				pages: [entry("a", { data: { body: "/file/key of procurement-3" } })],
				services: [
					entry("b", { slug: null, id: "an id", data: { x: { id: "media of procurement-4" } } }),
				],
			}),
			[
				"pages/id of a uses the file of documents/procurement-3",
				"services/an id uses the file of documents/procurement-4",
			],
		);
	});

	it("are not deleted while an old Announcement or Document is out of the trash", () => {
		const refusals = deleteFilesRefusals(imported(), [], {});
		assert.equal(refusals.length, 40);
		assert.equal(refusals[0], "announcements/procurement-1 is not in the trash");
		assert.equal(refusals[39], "documents/procurement-20 is not in the trash");
	});
});

describe("readHistory", () => {
	const page = (id: string) => ({ ...answer(pageText(id, winnerContent())), status: 200 });

	it("reads each listed notice with its page, by the page's own address", () => {
		const { body } = feedAnswer(feedItem());
		const [notice, ...others] = readHistory([{ type: "W0", body }], (link) =>
			link === pageLink("99010000001", 1) ? page("99010000001") : undefined,
		);
		assert.deepEqual(others, []);
		assert.equal(notice.projectId, "99010000001");
		assert.deepEqual(notice.lines, WINNER_LINES);
		assert.equal(notice.webDate, "2031-03-11");
	});

	it("refuses them all, by count, when some cannot be read whole", () => {
		const feeds = [
			{
				type: "W0",
				body: feedAnswer(
					feedItem(),
					feedItem({
						link: feedLink("99010000002", 1),
						description: "99010000002, เฉพาะเจาะจง, ประกาศ",
					}),
				).body,
			},
			{ type: "W0", body: feedAnswer(feedItem({ link: "http://example.invalid/" })).body },
			{ type: "ZZ", body: feedAnswer(feedItem()).body },
		];
		assert.throws(
			() =>
				readHistory(feeds, (link) =>
					link.includes("99010000002") ? undefined : { ...page("99010000001"), status: 404 },
				),
			{
				message:
					"the pulled files are not whole: a page that did not answer 200: 1; " +
					"a notice whose page was not pulled: 1; " +
					"an item of a feed the reader does not take: 1; " +
					"a feed of a type the importer does not take: 1",
			},
		);
	});
});

/** A project with one notice of each kind that ends a result, and a plan listed twice. */
const MADE_UP = [
	planItem("P1", "ของชิ้นที่หนึ่ง"),
	winnerNotice(),
	noticeOf("W1", 2, { projectId: "99010000002", lines: [] }),
	noticeOf("W0", 1, { projectId: "99010000002" }),
	noticeOf("D0", 1, { projectId: "99010000003" }),
	planItem("P2", "ของชิ้นที่สอง"),
	noticeOf("W0", 1, { projectId: "99010000004", lines: [] }),
];

describe("historyCounts", () => {
	it("counts a plan's listings as one notice, and each Announcement by its latest notice", () => {
		assert.deepEqual(historyCounts(MADE_UP), {
			listings: 7,
			notices: 6,
			announcements: 5,
			winner: 2,
			cancellation: 1,
			plan: 1,
			other: 1,
			withoutText: 2,
		});
	});
});

describe("importLists", () => {
	it("never parts an Announcement's notices, wherever the feeds gave them", () => {
		const lists = importLists(MADE_UP, 2);
		assert.deepEqual(
			lists.map((list) =>
				list.map(({ projectId, item, seqNo }) => item ?? `${projectId}-${seqNo}`),
			),
			[
				["P1", "P2", "99010000001-1"],
				["99010000002-2", "99010000002-1", "99010000003-1"],
				["99010000004-1"],
			],
		);
	});

	it("makes no empty list", () => {
		assert.equal(importLists(MADE_UP, 5).length, 1);
		assert.deepEqual(importLists([], 5), []);
	});
});
