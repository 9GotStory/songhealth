// scripts/egp-switch-on.ts run whole (#687): each case starts the command as a child process on a
// throwaway HOME, against a site of its own on the loopback (egp-switch-on.helpers.ts), and reads
// what it printed, how it exited and what it left on the site. No runtime is used.

import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { describe, it, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";

import { OLD_NOTICES, REDIRECT_TABLE } from "../../scripts/egp-switch-on/plan.ts";
import { SwitchOnSite, TOKEN } from "./egp-switch-on.helpers.ts";
import {
	feedItem,
	feedLink,
	feedText,
	pageText,
	winnerContent,
	windows874,
} from "./egp-source.helpers.ts";
import {
	ROOT,
	SECRET,
	Sandbox,
	expectAsWanted,
	misses,
	runCommand,
} from "./host-commands.helpers.ts";

const COMMAND = fileURLToPath(new URL("../../scripts/egp-switch-on.ts", import.meta.url));

/** A case's folder, with the token's file in it, removed at the case's end. */
function sandbox(t: TestContext): Sandbox {
	const box = new Sandbox("egp-switch-on");
	t.after(() => box.remove());
	box.write("token", `${TOKEN}\n`);
	return box;
}

const run = (box: Sandbox, args: readonly string[]) =>
	runCommand(box, COMMAND, args, { HOME: box.top, PATH: process.env.PATH });

/** Runs `<command> <target>` against `site`, and fails on every way it is not as wanted. */
async function onSite(
	t: TestContext,
	site: SwitchOnSite,
	args: readonly string[],
	wanted: Parameters<typeof misses>[1],
): Promise<void> {
	const box = sandbox(t);
	const { origin, close } = await site.listen();
	try {
		const target = ["--origin", origin, "--token-file", box.path("token")];
		const ran = await run(box, [...args, ...target]);
		expectAsWanted(ran, misses(ran, { ...wanted, lacks: [...(wanted.lacks ?? []), TOKEN] }));
	} finally {
		close();
	}
}

/** The made-up projects of a folder of pulled files, a winner notice each. */
const projectsOf = (count: number) =>
	Array.from({ length: count }, (_, i) => String(99_010_000_001 + i));

/** Writes a folder of pulled files as the pull left them, one feed that lists every project. */
function pulled(box: Sandbox, projects: readonly string[], page: { status?: number } = {}): string {
	const items = projects.map((id) =>
		feedItem({
			link: feedLink(id, 1),
			description: `${id}, เฉพาะเจาะจง, ประกาศรายชื่อผู้ชนะการเสนอราคา`,
		}),
	);
	box.write("scan/raw/W0-20310304.xml", new Uint8Array(windows874(feedText(items))));
	const lines = projects.map((id) => {
		box.write(`scan/pages/${id}.bin`, new Uint8Array(windows874(pageText(id, winnerContent()))));
		const link = feedLink(id, 1).replaceAll("&amp;", "&");
		return {
			link,
			status: 200,
			content_type: "text/html; charset=TIS-620",
			file: `${id}.bin`,
			...page,
		};
	});
	box.write("scan/details.jsonl", `${lines.map((line) => JSON.stringify(line)).join("\n")}\n`);
	return box.path("scan");
}

describe("egp-switch-on import", () => {
	it("counts the pulled files with --dry-run and reaches no site", async (t) => {
		const box = sandbox(t);
		const ran = await run(box, ["import", pulled(box, projectsOf(12)), "--dry-run"]);
		expectAsWanted(
			ran,
			misses(ran, {
				want: 0,
				has: [
					"the pulled files: 12 notices, listed 12 times",
					"e-GP Announcements: 12 (12 end on a winner notice, 0 on a cancellation, 0 plans, 0 on another notice), 0 without text",
				],
				lacks: ["imported", "99010000001", "ตัวอย่าง"],
			}),
		);
	});

	it("gives the import path ten e-GP Announcements at a time and adds up its counts", async (t) => {
		const box = sandbox(t);
		const site = new SwitchOnSite();
		await onSite(t, site, ["import", pulled(box, projectsOf(12))], {
			want: 0,
			has: ["imported: 4 created, 2 rewritten"],
		});
		assert.deepEqual(site.imported, [10, 2]);
		assert.deepEqual(
			new Set(site.writes),
			new Set(["POST plugins/songhealth-egp-importer/import"]),
		);
	});

	it("says what it had imported when a list is refused", async (t) => {
		const box = sandbox(t);
		const site = new SwitchOnSite();
		site.failAt = 2;
		await onSite(t, site, ["import", pulled(box, projectsOf(12))], {
			want: 1,
			has: ["imported: 2 created, 1 rewritten", "import: the import path: ", "MADE_UP_FAILURE"],
		});
	});

	it("stops when the import path answers without its counts", async (t) => {
		const box = sandbox(t);
		const site = new SwitchOnSite();
		site.importAnswer = {};
		await onSite(t, site, ["import", pulled(box, projectsOf(12))], {
			want: 1,
			has: ["import: the import path did not answer with its counts"],
		});
		assert.equal(site.imported.length, 1);
	});

	it("sends nothing when a page was not pulled whole", async (t) => {
		const box = sandbox(t);
		const site = new SwitchOnSite();
		await onSite(t, site, ["import", pulled(box, projectsOf(2), { status: 503 })], {
			want: 1,
			has: ["the pulled files are not whole: a page that did not answer 200: 2"],
		});
		assert.deepEqual(site.writes, []);
	});

	it("refuses a folder inside the repository", async (t) => {
		const inside = mkdtempSync(join(ROOT, "tests/node/.egp-switch-on-"));
		t.after(() => rmSync(inside, { recursive: true }));
		const ran = await run(sandbox(t), ["import", inside, "--dry-run"]);
		expectAsWanted(
			ran,
			misses(ran, { want: 1, has: ["import: the folder is inside the repository"] }),
		);
	});

	it("quotes nothing of a file it cannot parse", async (t) => {
		const box = sandbox(t);
		const folder = pulled(box, projectsOf(1));
		box.write("scan/details.jsonl", `${SECRET}\n`);
		const ran = await run(box, ["import", folder, "--dry-run"]);
		assert.equal(ran.code, 1);
		assert.match(ran.err, /^import: an unexpected error \(SyntaxError/);
		assert.doesNotMatch(ran.out + ran.err, new RegExp(`${SECRET}|Unexpected token`));
	});
});

/** Whether each old entry is in the trash, as one answer when all agree. */
const inTrash = (site: SwitchOnSite) => [
	...new Set(
		(["announcements", "documents"] as const).flatMap((collection) =>
			OLD_NOTICES.map(({ slug }) => site.entry(collection, slug).trashed),
		),
	),
];

/** The site after the history import and the take-out, as a case's starting point. */
function takenOut(): SwitchOnSite {
	const site = new SwitchOnSite().addSuccessors();
	for (const { slug } of OLD_NOTICES) {
		site.entry("announcements", slug).trashed = true;
		site.entry("documents", slug).trashed = true;
	}
	return site;
}

describe("egp-switch-on take-out and put-back", () => {
	it("moves the 40 old entries to the trash and nothing else", async (t) => {
		const site = new SwitchOnSite().addSuccessors();
		// More than a page of the list, so an old entry stands on the second.
		for (let i = 0; i < 90; i++)
			site.entries.announcements.unshift({
				...site.entry("announcements", "procurement-1"),
				id: `x${i}`,
				slug: `x${i}`,
			});
		await onSite(t, site, ["take-out"], { want: 0, has: ["in the trash: 40 now, 0 already"] });
		assert.deepEqual(inTrash(site), [true]);
		assert.equal(site.writes.length, 40);
		assert.equal(site.writes[0], "DELETE content/announcements/announcements-procurement-1");
		assert.equal(site.writes[20], "DELETE content/documents/documents-procurement-1");
	});

	it("goes on where a run stopped", async (t) => {
		const site = new SwitchOnSite().addSuccessors();
		site.failAt = 26;
		await onSite(t, site, ["take-out"], {
			want: 1,
			has: ["take-out: moving documents/procurement-6 to the trash: ", "MADE_UP_FAILURE"],
		});
		site.failAt = undefined;
		await onSite(t, site, ["take-out"], { want: 0, has: ["in the trash: 15 now, 25 already"] });
		assert.deepEqual(inTrash(site), [true]);
	});

	it("changes nothing while something stands in its way, and names each", async (t) => {
		const site = new SwitchOnSite();
		site.entry("announcements", "procurement-2").status = "draft";
		await onSite(t, site, ["take-out"], {
			want: 1,
			has: [
				"take-out: stopped before changing anything:",
				"announcements/procurement-2 is not published",
				"announcements/egp-67129074717-result is not published",
			],
		});
		assert.deepEqual(site.writes, []);
	});

	it("brings the 40 back, Documents first, each with the date it had", async (t) => {
		const site = takenOut();
		await onSite(t, site, ["put-back"], {
			want: 0,
			has: [
				"back on the site: 40 now, 0 already",
				"old addresses: 60 of 60 answer as before the switch-on",
			],
		});
		assert.deepEqual(inTrash(site), [false]);
		assert.equal(site.writes[0], "POST content/documents/documents-procurement-1/restore");
		const before = new SwitchOnSite();
		for (const collection of ["announcements", "documents"] as const) {
			for (const { slug } of OLD_NOTICES) {
				const { status, publishedAt } = site.entry(collection, slug);
				assert.equal(status, "published");
				assert.equal(publishedAt, before.entry(collection, slug).publishedAt);
			}
		}
	});

	it("publishes an entry an earlier run restored and did not publish", async (t) => {
		const site = takenOut();
		site.failAt = 2;
		await onSite(t, site, ["put-back"], {
			want: 1,
			has: ["put-back: publishing documents/procurement-1: "],
		});
		site.failAt = undefined;
		await onSite(t, site, ["put-back"], { want: 0, has: ["back on the site: 40 now, 0 already"] });
		assert.equal(site.entry("documents", "procurement-1").status, "published");
	});

	it("brings nothing back while an old entry is gone for good, and names it", async (t) => {
		const site = takenOut();
		site.entries.announcements = site.entries.announcements.filter(
			({ slug }) => slug !== "procurement-8",
		);
		await onSite(t, site, ["put-back"], {
			want: 1,
			has: ["announcements/procurement-8 is neither on the site nor in the trash"],
		});
		assert.deepEqual(site.writes, []);
	});

	it("brings nothing back while a redirect of the table hides an old address", async (t) => {
		const site = switchedOn();
		await onSite(t, site, ["put-back"], {
			want: 1,
			has: [
				"put-back: stopped before changing anything:",
				"40 old addresses are redirected: run undo-redirects first",
			],
		});
		assert.deepEqual(site.writes, []);
	});

	it("exits 1 when an old address does not answer as it did, and names it", async (t) => {
		const site = takenOut();
		site.redirects.shift();
		site.redirects[1].destination = "/y";
		site.redirects.push({
			id: "own",
			source: "/documents/procurement-2",
			destination: "/x",
			type: 301,
			enabled: true,
		});
		await onSite(t, site, ["put-back"], {
			want: 1,
			has: [
				"back on the site: 40 now, 0 already",
				"old addresses: 57 of 60 answer as before the switch-on",
				"  /procurement/procurement-1/ answers 404",
				"  /documents/procurement-2 answers 301 to /x",
				"  /procurement/procurement-3/ answers 301 to /y",
			],
		});
	});

	it("brings nothing back once a file is deleted", async (t) => {
		const site = takenOut();
		site.files.delete("procurement-3");
		await onSite(t, site, ["put-back"], {
			want: 1,
			has: ["1 files are deleted: only a Recovery Set brings them back"],
		});
		assert.deepEqual(site.writes, []);
	});
});

const destinationOf = (site: SwitchOnSite, source: string) =>
	site.redirects.find((held) => held.source === source)?.destination;

describe("egp-switch-on redirect and undo-redirects", () => {
	it("gives the site the table, once, and takes it back", async (t) => {
		const site = takenOut();
		const before = structuredClone(site.redirects);
		// Two that go where the table says and do not work as it asks.
		const [first, second] = REDIRECT_TABLE;
		const { destination } = second;
		Object.assign(site.redirects[0], { destination: first.destination, type: 302 });
		Object.assign(site.redirects[1], { enabled: false });
		site.redirects.push({ ...second, id: "off", destination, type: 302, enabled: false });
		site.redirects.push({
			id: "own",
			source: "/staff",
			destination: "/x",
			type: 301,
			enabled: true,
		});
		await onSite(t, site, ["redirect"], {
			want: 0,
			has: ["redirects: 39 made, 21 changed, 0 removed, 0 already as wanted"],
		});
		for (const { source, destination } of REDIRECT_TABLE) {
			const held = site.redirects.find((redirect) => redirect.source === source);
			assert.deepEqual([held?.destination, held?.type, held?.enabled], [destination, 301, true]);
		}
		await onSite(t, site, ["redirect"], {
			want: 0,
			has: ["redirects: 0 made, 0 changed, 0 removed, 60 already as wanted"],
		});
		await onSite(t, site, ["undo-redirects"], {
			want: 0,
			has: ["redirects: 0 made, 20 changed, 40 removed, 0 already as wanted"],
		});
		assert.deepEqual(
			site.redirects.filter(({ id }) => id !== "own"),
			before,
		);
		assert.equal(destinationOf(site, "/staff"), "/x");
	});

	it("sends no address to an e-GP Announcement that is not on the site", async (t) => {
		const site = new SwitchOnSite();
		await onSite(t, site, ["redirect"], {
			want: 1,
			has: [
				"redirect: stopped before changing anything:",
				"announcements/egp-67129074717-result is not published",
			],
		});
		assert.deepEqual(site.writes, []);
	});

	it("says where a redirect it changes was sent by somebody else", async (t) => {
		const site = takenOut();
		site.redirects[0].destination = "/staff-choice";
		await onSite(t, site, ["redirect"], {
			want: 0,
			has: [
				"redirects: 40 made, 20 changed, 0 removed, 0 already as wanted",
				"was sent elsewhere before: /procurement/procurement-1/ to /staff-choice",
			],
			lacks: ["before: /procurement/procurement-2/"],
		});
	});

	it("leaves a redirect somebody sent elsewhere, and names it", async (t) => {
		const site = takenOut();
		site.redirects[0].destination = "/staff-choice";
		await onSite(t, site, ["undo-redirects"], {
			want: 0,
			has: ["left as it is, sent elsewhere since: /procurement/procurement-1/"],
		});
		assert.equal(destinationOf(site, "/procurement/procurement-1/"), "/staff-choice");
	});
});

/** The site after the redirects too. */
function switchedOn(): SwitchOnSite {
	const site = takenOut();
	site.redirects = REDIRECT_TABLE.map(({ source, destination }, i) => ({
		id: `r${i}`,
		source,
		destination,
		type: 301,
		enabled: true,
	}));
	return site;
}

describe("egp-switch-on verify", () => {
	it("passes a site as the switch-on leaves it, and changes nothing", async (t) => {
		const site = switchedOn();
		site.add("announcements", "egp-99-result", { status: "draft" });
		site.add("announcements", "staff-recruits", { type: "recruitment" });
		site.add("announcements", "staff-buys", { type: "procurement" });
		site.add("announcements", "staff-draft", { type: "procurement", status: "draft" });
		await onSite(t, site, ["verify"], {
			want: 0,
			has: [
				"redirects: 60 of 60 answer a 301 to their target",
				"targets: 17 of 17 answer 200",
				"old entries still on the site: 0",
				"e-GP Announcements: 16 published, 1 not published",
				"other published procurement Announcements: 1",
				"  /announcements/staff-buys",
			],
			lacks: ["staff-recruits", "staff-draft"],
		});
		assert.deepEqual(site.writes, []);
	});

	it("fails on each address and entry that is not as it should be", async (t) => {
		const site = switchedOn();
		site.redirects[0].destination = "/announcements/elsewhere";
		site.redirects[1].type = 302;
		site.redirects[2].enabled = false;
		site.entry("announcements", "egp-67129404651-result").status = "draft";
		site.entry("documents", "procurement-9").trashed = false;
		site.entry("announcements", "procurement-10").trashed = false;
		await onSite(t, site, ["verify"], {
			want: 1,
			has: [
				"redirects: 57 of 60",
				"/procurement/procurement-1/ answers 301 to /announcements/elsewhere",
				"/announcements/procurement-1 answers 302 to /announcements/egp-67129074717-result",
				"/documents/procurement-1 answers 404",
				"targets: 16 of 17",
				"/announcements/egp-67129404651-result answers 404",
				"old entries still on the site: 2",
				"other published procurement Announcements: 0",
				"documents/procurement-9",
			],
		});
	});

	for (const [what, breakIt] of [
		["a redirect", (site: SwitchOnSite) => (site.redirects[5].enabled = false)],
		[
			"a target",
			(site: SwitchOnSite) =>
				(site.entry("announcements", "egp-67129404651-result").status = "draft"),
		],
		[
			"an old entry",
			(site: SwitchOnSite) => (site.entry("documents", "procurement-9").trashed = false),
		],
	] as const) {
		it(`exits 1 on ${what} alone`, async (t) => {
			const site = switchedOn();
			breakIt(site);
			await onSite(t, site, ["verify"], { want: 1, has: ["e-GP Announcements: "] });
		});
	}
});

describe("egp-switch-on delete-files", () => {
	it("deletes the 20 files, and finds nothing left the second time", async (t) => {
		const site = switchedOn();
		await onSite(t, site, ["delete-files"], {
			want: 0,
			has: ["files: 20 deleted, 0 already gone"],
		});
		assert.equal(site.files.size, 0);
		await onSite(t, site, ["delete-files"], {
			want: 0,
			has: ["files: 0 deleted, 20 already gone"],
		});
	});

	it("exits 1 as long as a deleted file still answers, however often it runs", async (t) => {
		const site = switchedOn();
		site.stuck.add("procurement-3");
		const has = ["the file of documents/procurement-3 is deleted and still answers 200"];
		await onSite(t, site, ["delete-files"], {
			want: 1,
			has: ["files: 20 deleted, 0 already gone", ...has],
		});
		await onSite(t, site, ["delete-files"], {
			want: 1,
			has: ["files: 0 deleted, 20 already gone", ...has],
		});
		site.stuck.clear();
		await onSite(t, site, ["delete-files"], { want: 0, has: ["files: 0 deleted"] });
	});

	it("deletes nothing while an unpublished change or an entry in the trash uses a file", async (t) => {
		const site = switchedOn();
		const uses = (slug: string) => ({ body: `/_emdash/api/media/file/KEY-${slug}.pdf` });
		site.add("pages", "changed", { draftRevisionId: "d", draftData: uses("procurement-7") });
		// Of another collection, so no old entry, though it has the slug of one.
		site.add("pages", "procurement-1", { trashed: true, data: uses("procurement-8") });
		site.add("pages", "both", {
			trashed: true,
			draftRevisionId: "e",
			draftData: uses("procurement-9"),
		});
		await onSite(t, site, ["delete-files"], {
			want: 1,
			has: [
				"pages/pages-both uses the file of documents/procurement-9",
				"pages/pages-changed uses the file of documents/procurement-7",
				"pages/pages-procurement-1 uses the file of documents/procurement-8",
			],
			lacks: ["announcements/", "documents/documents-"],
		});
		assert.deepEqual(site.writes, []);
	});

	it("deletes nothing while an unpublished change cannot be read", async (t) => {
		const site = switchedOn();
		site.add("pages", "changed", { draftRevisionId: "gone" });
		await onSite(t, site, ["delete-files"], {
			want: 1,
			has: ["delete-files: the unpublished change of pages/pages-changed cannot be read"],
		});
		assert.deepEqual(site.writes, []);
	});

	it("deletes nothing while an old entry is out of the trash or an entry uses a file", async (t) => {
		const site = switchedOn();
		site.entry("announcements", "procurement-4").trashed = false;
		site.entry("documents", "procurement-11").data = {};
		site.add("pages", "a-page", {
			data: { body: "/_emdash/api/media/file/KEY-procurement-7.pdf" },
		});
		await onSite(t, site, ["delete-files"], {
			want: 1,
			has: [
				"delete-files: stopped before changing anything:",
				"announcements/procurement-4 is not in the trash",
				"documents/procurement-11 names no file",
				"pages/pages-a-page uses the file of documents/procurement-7",
			],
		});
		assert.deepEqual(site.writes, []);
	});
});

describe("egp-switch-on's command line", () => {
	it("refuses a token that is not an Administrator's", async (t) => {
		const site = new SwitchOnSite().addSuccessors();
		site.role = 40;
		await onSite(t, site, ["take-out"], { want: 1, has: ["IDENTITY_MISMATCH"] });
		assert.deepEqual(site.writes, []);
	});

	for (const args of [
		[],
		["import"],
		["import", "/a-folder"],
		["import", "/a-folder", "--dry-run", "--origin", "http://127.0.0.1:1"],
		["import", "/a-folder", "/another", "--dry-run"],
		["take-out"],
		["take-out", "--dry-run", "--origin", "http://127.0.0.1:1", "--token-file", "/a"],
		["take-out", "more", "--origin", "http://127.0.0.1:1", "--token-file", "/a"],
		["take-out", "--origin", "no-address", "--token-file", "/a"],
		["toString", "--origin", "http://127.0.0.1:1", "--token-file", "/a"],
		["verify", "--origin", "http://127.0.0.1:1"],
		["verify", "--unknown"],
	]) {
		it(`answers its usage to "${args.join(" ")}"`, async (t) => {
			const ran = await run(sandbox(t), args);
			expectAsWanted(ran, misses(ran, { want: 2, has: ["usage: node scripts/egp-switch-on.ts"] }));
		});
	}
});
