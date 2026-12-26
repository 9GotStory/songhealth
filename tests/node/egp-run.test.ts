// A run of the e-GP importer (Feature 020 #684, #685; spec #680 "The source", "Runs"; #684 comment
// 8071312175, #685 comment 8079100629): which requests it makes, in which order and when, what it
// does about a refusal and a failure, that it goes on from its saved position whatever stopped
// it, when the weekly run starts by itself, and what the pause switch stops.
//
// The test gives the run its clock, its request function, its schedule, its pause switch, the
// place its position is saved and the site it writes to, a stand-in for EmDash
// (egp-importer.helpers.ts). Every answer is made up (egp-source.helpers.ts), and no test asks
// e-GP for anything.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { importNotices } from "../../src/lib/egp-importer-writes.ts";
import {
	AddressTaken,
	SCHEDULE,
	advanceRun,
	isFeedClosed,
	isPausedBy,
	onSchedule,
	readImporter,
	startRun,
	type Run,
	type RunAccess,
} from "../../src/lib/egp-run.ts";
import { Refused, type Answer } from "../../src/lib/egp-source.ts";
import { standIn } from "./egp-importer.helpers.ts";
import {
	answer,
	feedAnswer,
	feedItem,
	feedLink,
	pageText,
	planContent,
	winnerContent,
	type FeedItem,
} from "./egp-source.helpers.ts";

const MINUTE = 60_000;
const TYPES = ["P0", "15", "B0", "D0", "W0", "D1", "W1", "D2", "W2"];

/** A Bangkok time, such as "2031-03-10 18:00:00", as the clock's milliseconds, and back. */
const bangkok = (time: string): number => Date.parse(`${time.replace(" ", "T")}+07:00`);
const timeOf = (ms: number): string =>
	new Date(ms + 7 * 60 * MINUTE).toISOString().slice(0, 19).replace("T", " ");

/** The nine feed requests of a day, as the scene names them. */
const feedsOf = (day: string): string[] => TYPES.map((type) => `${type} ${day}`);

class Died extends Error {}

/**
 * Whether a schedule's expression names the minute `at`: five fields, each a number or "*", read
 * in UTC, as EmDash reads a plugin's (emdash 1.1.0 src/plugins/cron.ts nextCronTime).
 */
function isDue(expression: string, at: number): boolean {
	const time = new Date(at);
	const parts = [
		time.getUTCMinutes(),
		time.getUTCHours(),
		time.getUTCDate(),
		time.getUTCMonth() + 1,
		time.getUTCDay(),
	];
	return expression.split(" ").every((field, n) => field === "*" || Number(field) === parts[n]);
}

/** The first minute after `after` that a schedule's task is called at. */
function nextDue(expression: string, after: number): number {
	let next = Math.floor(after / MINUTE) * MINUTE + MINUTE;
	while (!isDue(expression, next)) next += MINUTE;
	return next;
}

/**
 * e-GP, the clock and the site as a case sets them. A request takes a second, `feeds` holds what
 * the feed lists by "<type> <day>", and every other feed answer lists nothing.
 */
function scene(at: string, feeds: Record<string, FeedItem[]> = {}) {
	const site = standIn();
	let clock = bangkok(at);
	let saved: { run: string; revision: string } | null = null;
	let saves = 0;
	const asked: Array<{ what: string; at: number; answered: number }> = [];
	const failures: Array<{ what: string; times: number; error: Error }> = [];
	const pages = new Map<string, Answer>();
	let whileAsking: (() => void) | undefined;
	/**
	 * The schedule, as EmDash keeps one (emdash 1.1.0 src/plugins/cron.ts): each task with the
	 * times it is called at and the next of them. Asking for a task counts its next time anew, and
	 * a task is called at the first minute at or after its next time.
	 */
	const tasks = new Map<string, { schedule: string; next: number }>();
	let whileWaiting: (() => void) | undefined;
	let paused = false;
	/** The calls left before the application dies, and whether it is dead. */
	let life = Number.POSITIVE_INFINITY;
	let calls = 0;

	async function live(): Promise<void> {
		await Promise.resolve();
		calls += 1;
		life -= 1;
		if (life < 0) throw new Died("the application stopped");
	}

	function nameOf(url: string): string {
		const query = new URL(url).searchParams;
		const day = query.get("announceDate")?.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
		return day ? `${query.get("anounceType")} ${day}` : `page ${query.get("projectId")}`;
	}

	function answerTo(what: string): Answer {
		if (!what.startsWith("page ")) return feedAnswer(...(feeds[what] ?? []));
		const project = what.slice("page ".length);
		const content = project.startsWith("M") ? planContent : winnerContent();
		return pages.get(project) ?? answer(pageText(project, content));
	}

	const access: RunAccess = {
		now: () => new Date(clock),
		async isPaused() {
			await live();
			return paused;
		},
		async scheduled(task) {
			await live();
			const held = tasks.get(task);
			return held ? { schedule: held.schedule, next: new Date(held.next) } : null;
		},
		async schedule(task) {
			await live();
			tasks.set(task, { schedule: SCHEDULE[task], next: nextDue(SCHEDULE[task], clock) });
		},
		async wait(ms) {
			await live();
			clock += ms;
			whileWaiting?.();
		},
		async load() {
			await live();
			return saved && { run: JSON.parse(saved.run) as Run, revision: saved.revision };
		},
		async save(run, revision) {
			await live();
			if ((saved?.revision ?? null) !== revision) return null;
			saves += 1;
			saved = { run: JSON.stringify(run), revision: `revision-${saves}` };
			return saved.revision;
		},
		async ask(url) {
			await live();
			const what = nameOf(url);
			const request = { what, at: clock, answered: clock + 1000 };
			asked.push(request);
			clock = request.answered;
			whileAsking?.();
			const failure = failures.find((planned) => planned.what === what && planned.times > 0);
			if (failure) {
				failure.times -= 1;
				throw failure.error;
			}
			return answerTo(what);
		},
		async write(notices) {
			await live();
			const counts = await importNotices(site.access, notices);
			await live();
			return counts;
		},
		report() {},
	};

	return {
		site,
		access,
		asked,
		pages,
		/** The names of the requests made, in order. */
		names: () => asked.map(({ what }) => what),
		/** When each request named `what` was made. */
		timesOf: (what: string) =>
			asked.filter((request) => request.what === what).map((request) => timeOf(request.at)),
		run: (): Run => {
			assert.ok(saved, "a run was saved");
			return JSON.parse(saved.run) as Run;
		},
		clockTo(time: string) {
			clock = bangkok(time);
		},
		fail(what: string, times: number, error: Error) {
			failures.push({ what, times, error });
		},
		/** Have something happen while a request waits for its answer. */
		whileAsking(happen: () => void) {
			whileAsking = happen;
		},
		/** Have something happen at the end of each wait between two requests. */
		whileWaiting(happen: () => void) {
			whileWaiting = happen;
		},
		/** Have the schedule hold a task at other times, as an earlier Release asked for it. */
		scheduleAs(task: string, schedule: string) {
			tasks.set(task, { schedule, next: nextDue(schedule, clock) });
		},
		/** The times the schedule holds a task at. */
		scheduleOf: (task: string) => tasks.get(task)?.schedule,
		calls: () => calls,
		/** Whether a run asked for the schedule. */
		woken: () => tasks.has("run"),
		/** Turn the pause switch on or off. */
		pause(on: boolean) {
			paused = on;
		},
		/** What the Admin's page reads when someone opens it. */
		open: () => readImporter(access),
		/** Stop the application at the `nth` call from now, and start it again. */
		dieAt(nth: number) {
			life = nth - 1;
		},
		revive() {
			life = Number.POSITIVE_INFINITY;
		},
		start: (from: string, to: string) => startRun(access, { from, to }),
		/**
		 * What the schedule does in `count` minutes: at each, a call for every task whose next time
		 * has come, none beside another, with its next time counted from that minute. A task asked
		 * for during a minute's calls is called from the next minute on.
		 */
		async minutes(count: number) {
			const end = clock + count * MINUTE;
			while (clock < end) {
				const minute = Math.floor(clock / MINUTE) * MINUTE + MINUTE;
				clock = minute;
				for (const [task, held] of [...tasks]) {
					if (held.next > minute) continue;
					held.next = nextDue(held.schedule, minute);
					await onSchedule(access, task);
				}
			}
		},
		/** The schedule's minutes up to a Bangkok time, that minute's calls made. */
		async until(time: string) {
			while (clock < bangkok(time)) await this.minutes(1);
		},
		/** Tick until the run is finished, `days` at most. */
		async finish(days = 3) {
			const end = clock + days * 24 * 60 * MINUTE;
			while (this.run().finishedAt === undefined) {
				assert.ok(clock < end, `the run is finished within ${days} days`);
				await this.minutes(1);
			}
		},
	};
}

const winnerItem = (projectId: string, seqNo = 1): FeedItem =>
	feedItem({ link: feedLink(projectId, seqNo), title: `ซื้อของตัวอย่าง ${projectId}` });

const planItems = (projectId: string, ...codes: string[]): FeedItem[] =>
	codes.map((code) =>
		feedItem({
			title: `แผน ${code}`,
			link: feedLink(projectId, ""),
			description: `${code}, ' ', แผน`,
		}),
	);

const accepted = { started: true };

describe("a run's requests", () => {
	it("ask each day for the nine types in order, and each notice's page right after the feed that lists it", async () => {
		const s = scene("2031-03-10 18:00:00", {
			"P0 2031-03-04": planItems("M99080000001", "P99080000011", "P99080000012"),
			"W0 2031-03-04": [winnerItem("99010000001"), winnerItem("99010000002")],
			"W1 2031-03-05": [winnerItem("99010000003", 2)],
		});
		assert.deepEqual(await s.start("2031-03-04", "2031-03-05"), accepted);
		await s.finish();
		assert.deepEqual(s.names(), [
			"P0 2031-03-04",
			"page M99080000001",
			"15 2031-03-04",
			"B0 2031-03-04",
			"D0 2031-03-04",
			"W0 2031-03-04",
			"page 99010000001",
			"page 99010000002",
			"D1 2031-03-04",
			"W1 2031-03-04",
			"D2 2031-03-04",
			"W2 2031-03-04",
			...feedsOf("2031-03-05").slice(0, 7),
			"page 99010000003",
			"D2 2031-03-05",
			"W2 2031-03-05",
		]);
	});

	it("end with the pages of the last feed request's notices", async () => {
		const s = scene("2031-03-10 18:00:00", { "W2 2031-03-04": [winnerItem("99010000001")] });
		await s.start("2031-03-04", "2031-03-04");
		await s.finish();
		assert.deepEqual(s.names(), [...feedsOf("2031-03-04"), "page 99010000001"]);
		assert.ok(s.site.site("egp-99010000001-result"));
	});

	it("cross the end of a month and of a year a day at a time", async () => {
		const s = scene("2031-03-10 18:00:00");
		await s.start("2030-12-31", "2031-01-01");
		await s.finish();
		assert.deepEqual(s.names(), [...feedsOf("2030-12-31"), ...feedsOf("2031-01-01")]);
	});

	it("come one at a time, 3 seconds after the answer before, across the minutes' ticks too, and a failed one's", async () => {
		const s = scene("2031-03-10 18:00:00", { "W0 2031-03-04": [winnerItem("99010000001")] });
		await s.start("2031-03-04", "2031-03-07");
		s.fail("page 99010000001", 1, new Error("พัง"));
		await s.finish();
		const gaps = s.asked.slice(1).map((request, n) => request.at - s.asked[n].answered);
		assert.equal(gaps.length, 37);
		assert.equal(Math.min(...gaps), 3000);
		// Ten or so requests fit in a tick: most gaps are the 3 seconds alone.
		assert.ok(gaps.filter((gap) => gap === 3000).length > 25, gaps.join(" "));
	});

	it("leave a tick within its minute, and the next tick goes on", async () => {
		const s = scene("2031-03-10 18:00:00");
		await s.start("2031-03-04", "2031-03-07");
		await s.minutes(1);
		const inFirst = s.asked.length;
		assert.ok(inFirst > 5 && inFirst < 36, String(inFirst));
		assert.ok(s.asked.at(-1)!.answered < bangkok("2031-03-10 18:02:00"));
		await s.minutes(1);
		assert.ok(s.asked.length > inFirst);
	});

	it("are none once the run is finished", async () => {
		const s = scene("2031-03-10 18:00:00");
		await s.start("2031-03-04", "2031-03-04");
		await s.finish();
		await s.minutes(10);
		assert.deepEqual(s.names(), feedsOf("2031-03-04"));
	});

	it("are none before a run was ever asked for", async () => {
		const s = scene("2031-03-10 18:00:00");
		await advanceRun(s.access);
		assert.deepEqual(s.names(), []);
	});

	it("go to e-GP's one host: a notice whose link is on another is written without its text", async () => {
		const other = feedLink("99010000001", 1).replace("process.", "process5.");
		const s = scene("2031-03-10 18:00:00", { "W0 2031-03-04": [feedItem({ link: other })] });
		await s.start("2031-03-04", "2031-03-04");
		await s.finish();
		assert.deepEqual(s.names(), feedsOf("2031-03-04"));
		assert.match(
			JSON.stringify(s.site.site("egp-99010000001-result")),
			/ไม่มีข้อความของประกาศฉบับนี้ให้แสดง/,
		);
	});
});

describe("the hours the feed is closed", () => {
	for (const [time, closed] of [
		["2031-03-10 08:24:59", false],
		["2031-03-10 08:25:00", true],
		["2031-03-10 12:00:00", true],
		["2031-03-10 17:04:59", true],
		["2031-03-10 17:05:00", false],
		["2031-03-11 00:30:00", false],
	] as const) {
		it(`are${closed ? "" : " not"} on at ${time.slice(11)} in Bangkok`, () => {
			assert.equal(isFeedClosed(new Date(bangkok(time))), closed);
		});
	}

	it("hold a run asked for within them until 17:05 the same day", async () => {
		const s = scene("2031-03-10 12:00:20");
		assert.deepEqual(await s.start("2031-03-04", "2031-03-04"), accepted);
		await s.finish();
		assert.equal(timeOf(s.asked[0].at), "2031-03-10 17:05:00");
	});

	it("stop a run part-way, which goes on at 17:05 with the next request", async () => {
		const s = scene("2031-03-10 08:23:10");
		await s.start("2031-03-04", "2031-03-07");
		await s.finish();
		assert.deepEqual(s.names(), [
			...feedsOf("2031-03-04"),
			...feedsOf("2031-03-05"),
			...feedsOf("2031-03-06"),
			...feedsOf("2031-03-07"),
		]);
		const times = s.asked.map((request) => timeOf(request.at).slice(11));
		const morning = times.filter((time) => time < "08:25:00");
		assert.ok(morning.length > 0 && morning.length < 36, times.join(" "));
		assert.equal(times[morning.length], "17:05:00");
	});
});

describe("a failure just before the closed hours", () => {
	it("waits until the feed opens, not 2 minutes", async () => {
		const s = scene("2031-03-10 08:23:30");
		await s.start("2031-03-04", "2031-03-04");
		s.fail("P0 2031-03-04", 1, new Error("พัง"));
		await s.minutes(1);
		assert.equal(timeOf(Date.parse(s.run().waitUntil!)), "2031-03-10 17:05:00");
		await s.finish();
		assert.equal(s.timesOf("P0 2031-03-04")[1], "2031-03-10 17:05:00");
	});
});

describe("a refusal, 429", () => {
	it("is waited out for 2 minutes, then the same request is asked again", async () => {
		const s = scene("2031-03-10 18:00:00", { "W0 2031-03-04": [winnerItem("99010000001")] });
		await s.start("2031-03-04", "2031-03-04");
		s.fail("page 99010000001", 1, new Refused());
		await s.finish();
		assert.deepEqual(s.names(), [
			...feedsOf("2031-03-04").slice(0, 5),
			"page 99010000001",
			"page 99010000001",
			...feedsOf("2031-03-04").slice(5),
		]);
		const [first, second] = s.asked.filter(({ what }) => what === "page 99010000001");
		const waited = second.at - first.answered;
		assert.ok(waited >= 2 * MINUTE && waited <= 3 * MINUTE, String(waited));
	});

	it("three times in a row ends the night's work, and the same request is asked at 17:05", async () => {
		const s = scene("2031-03-10 18:00:00");
		await s.start("2031-03-04", "2031-03-04");
		s.fail("B0 2031-03-04", 3, new Refused());
		await s.finish();
		const times = s.timesOf("B0 2031-03-04");
		assert.equal(times.length, 4);
		assert.ok(times[2] < "2031-03-10 18:10", times.join());
		assert.equal(times[3], "2031-03-11 17:05:00");
	});

	it("three times in a row after midnight ends that night's work, until 17:05 the same day", async () => {
		const s = scene("2031-03-11 02:00:00");
		await s.start("2031-03-04", "2031-03-04");
		s.fail("B0 2031-03-04", 3, new Refused());
		await s.finish();
		assert.equal(s.timesOf("B0 2031-03-04")[3], "2031-03-11 17:05:00");
	});

	it("of a notice's page three times in a row skips no notice", async () => {
		const s = scene("2031-03-10 18:00:00", { "W0 2031-03-04": [winnerItem("99010000001")] });
		await s.start("2031-03-04", "2031-03-04");
		s.fail("page 99010000001", 3, new Refused());
		await s.finish();
		assert.equal(s.timesOf("page 99010000001")[3], "2031-03-11 17:05:00");
		assert.equal(s.run().skipped, 0);
		assert.ok(s.site.site("egp-99010000001-result"));
	});

	it("is counted in a row alone: an answer between starts the count again", async () => {
		const s = scene("2031-03-10 18:00:00");
		await s.start("2031-03-04", "2031-03-04");
		s.fail("P0 2031-03-04", 2, new Refused());
		s.fail("15 2031-03-04", 2, new Refused());
		await s.finish();
		assert.ok(s.run().finishedAt! < new Date(bangkok("2031-03-10 19:00:00")).toISOString());
	});
});

describe("refusals with another failure between them", () => {
	it("are not three in a row", async () => {
		const s = scene("2031-03-10 18:00:00");
		await s.start("2031-03-04", "2031-03-04");
		s.fail("P0 2031-03-04", 1, new Refused());
		s.fail("P0 2031-03-04", 1, new Error("พัง"));
		s.fail("P0 2031-03-04", 2, new Refused());
		await s.finish();
		assert.equal(s.timesOf("P0 2031-03-04").length, 5);
		assert.ok(timeOf(Date.parse(s.run().finishedAt!)) < "2031-03-10 19:00:00");
	});
});

describe("another failure", () => {
	it("of a feed request three times in a row ends the night's work, and nothing is skipped", async () => {
		const s = scene("2031-03-10 18:00:00");
		await s.start("2031-03-04", "2031-03-04");
		s.fail("B0 2031-03-04", 3, new Error("ติดต่อระบบ e-GP ไม่ได้"));
		await s.finish();
		assert.equal(s.timesOf("B0 2031-03-04")[3], "2031-03-11 17:05:00");
		assert.equal(s.run().skipped, 0);
	});

	it("of a notice's page is asked again after 2 minutes, and three times in a row skips the notice alone", async () => {
		const s = scene("2031-03-10 18:00:00", {
			"W0 2031-03-04": [winnerItem("99010000001"), winnerItem("99010000002")],
		});
		await s.start("2031-03-04", "2031-03-04");
		s.fail("page 99010000001", 3, new Error("e-GP ตอบกลับด้วยรหัส 500"));
		await s.finish();
		const times = s.timesOf("page 99010000001").map(bangkok);
		assert.equal(times.length, 3);
		assert.ok(times[1] - times[0] >= 2 * MINUTE && times[2] - times[1] >= 2 * MINUTE);
		const { skipped, notices, error } = s.run();
		assert.deepEqual({ skipped, notices }, { skipped: 1, notices: 2 });
		assert.match(error!.message, /99010000001/);
		assert.match(error!.message, /e-GP ตอบกลับด้วยรหัส 500/);
		assert.equal(s.site.site("egp-99010000001-result"), undefined);
		assert.ok(s.site.site("egp-99010000002-result"));
	});

	it("of a page that is not the notice's skips it the same way", async () => {
		const s = scene("2031-03-10 18:00:00", { "W0 2031-03-04": [winnerItem("99010000001")] });
		s.pages.set("99010000001", answer("<html><body>ระบบขัดข้อง</body></html>"));
		await s.start("2031-03-04", "2031-03-04");
		await s.finish();
		assert.equal(s.timesOf("page 99010000001").length, 3);
		assert.equal(s.run().skipped, 1);
	});

	it("of the write is tried again with the page, and the error says so in plain words, without EmDash's", async () => {
		const s = scene("2031-03-10 18:00:00", { "W0 2031-03-04": [winnerItem("99010000001")] });
		await s.start("2031-03-04", "2031-03-04");
		s.site.fail("content.publish");
		await s.finish();
		assert.equal(s.timesOf("page 99010000001").length, 2);
		assert.ok(s.site.site("egp-99010000001-result"));
		const { skipped, error } = s.run();
		assert.equal(skipped, 0);
		assert.match(error!.message, /99010000001/);
		assert.match(error!.message, /เขียนประกาศลงเว็บไซต์ไม่สำเร็จ/);
		assert.doesNotMatch(error!.message, /content\.publish/);
	});

	it("of the write names the address when another entry holds it", async () => {
		const s = scene("2031-03-10 18:00:00", { "W0 2031-03-04": [winnerItem("99010000001")] });
		s.access.write = () => Promise.reject(new AddressTaken("egp-99010000001-result"));
		await s.start("2031-03-04", "2031-03-04");
		await s.finish();
		assert.equal(s.run().skipped, 1);
		assert.match(s.run().error!.message, /99010000001 .*ที่อยู่ egp-99010000001-result/);
	});

	it("of a page that shows e-GP's own error leaves the text the site holds", async () => {
		const s = scene("2031-03-10 18:00:00", { "W0 2031-03-04": [winnerItem("99010000001")] });
		await s.start("2031-03-04", "2031-03-04");
		await s.finish();
		const before = JSON.stringify(s.site.site("egp-99010000001-result"));
		s.pages.set("99010000001", answer(pageText("99010000001", "<span>E4999:ระบบขัดข้อง</span>")));
		await s.start("2031-03-04", "2031-03-04");
		await s.finish();
		assert.equal(JSON.stringify(s.site.site("egp-99010000001-result")), before);
		assert.equal(s.run().skipped, 1);
	});

	it("that comes between refusals does not start their notice over for ever", async () => {
		const s = scene("2031-03-10 18:00:00", { "W0 2031-03-04": [winnerItem("99010000001")] });
		await s.start("2031-03-04", "2031-03-04");
		for (let n = 0; n < 5; n += 1) {
			s.fail("page 99010000001", 1, new Error("พัง"));
			s.fail("page 99010000001", 1, new Refused());
		}
		await s.finish(1);
		assert.equal(s.run().skipped, 1);
	});

	it("of a listing the feed gives without a project's number skips it at once, and the others are read", async () => {
		const s = scene("2031-03-10 18:00:00", {
			"W0 2031-03-04": [feedItem({ link: "ไม่ใช่ลิงก์" }), winnerItem("99010000002")],
		});
		await s.start("2031-03-04", "2031-03-04");
		await s.finish();
		const { skipped, notices, error } = s.run();
		assert.deepEqual({ skipped, notices }, { skipped: 1, notices: 1 });
		assert.match(error!.message, /1 รายการในฟีดของวันที่ 4 มี\.ค\. 2574 เพราะข้อมูลในรายการไม่ครบ/);
		assert.equal(s.timesOf("W0 2031-03-04").length, 1);
		assert.ok(s.site.site("egp-99010000002-result"));
	});
});

describe("a run's counts", () => {
	it("give the notices found, a plan once, and each Announcement once, as made or as rewritten", async () => {
		const s = scene("2031-03-10 18:00:00", {
			"P0 2031-03-04": planItems("M99080000001", "P99080000011", "P99080000012"),
			"W0 2031-03-04": [winnerItem("99010000001"), winnerItem("99010000002")],
			"W1 2031-03-05": [winnerItem("99010000001", 2)],
		});
		await s.start("2031-03-04", "2031-03-04");
		await s.finish();
		const first = s.run();
		assert.deepEqual([first.notices, Object.values(first.written)], [3, Array(3).fill("created")]);

		await s.start("2031-03-04", "2031-03-05");
		await s.finish();
		const second = s.run();
		assert.deepEqual(
			[second.notices, Object.values(second.written)],
			[4, Array(3).fill("rewritten")],
		);
		assert.match(String(s.site.site("egp-99010000001-result")?.title), /^ยกเลิก/);
	});

	it("say an Announcement the run made and then rewrote was made", async () => {
		const s = scene("2031-03-10 18:00:00", {
			"W0 2031-03-04": [winnerItem("99010000001")],
			"W1 2031-03-05": [winnerItem("99010000001", 2)],
		});
		await s.start("2031-03-04", "2031-03-05");
		await s.finish();
		assert.deepEqual(s.run().written, { "egp-99010000001-result": "created" });
	});
});

describe("a run cut short", () => {
	const feeds = {
		"P0 2031-03-04": planItems("M99080000001", "P99080000011", "P99080000012"),
		"W0 2031-03-04": [winnerItem("99010000001"), winnerItem("99010000002")],
	};
	const whole = async (dieAt?: number) => {
		const s = scene("2031-03-10 18:00:00", feeds);
		await s.start("2031-03-04", "2031-03-04");
		const before = s.calls();
		if (dieAt !== undefined) {
			s.dieAt(dieAt);
			await assert.rejects(s.finish(), Died);
			s.revive();
		}
		await s.finish();
		return { s, calls: s.calls() - before };
	};

	it("at any step goes on from that step: the same requests in the same order, one asked twice at most, and the same site", async () => {
		const { s: uncut, calls } = await whole();
		const shownBy = (s: typeof uncut) =>
			s.site.everyEntry().map(({ slug, live, status }) => ({ slug, live, status }));
		assert.ok(calls > 40, String(calls));
		for (let nth = 1; nth <= calls; nth += 1) {
			const { s } = await whole(nth);
			const names = s.names();
			assert.deepEqual(
				names.filter((name, n) => name !== names[n - 1]),
				uncut.names(),
				`stopped at call ${nth}`,
			);
			assert.ok(names.length <= uncut.names().length + 1, `stopped at call ${nth}`);
			assert.deepEqual(shownBy(s), shownBy(uncut), `stopped at call ${nth}`);
			const { notices, skipped } = s.run();
			assert.deepEqual({ notices, skipped }, { notices: 3, skipped: 0 }, `stopped at call ${nth}`);
			assert.equal(Object.keys(s.run().written).length, 3, `stopped at call ${nth}`);
		}
	});

	it("leaves the position to the tick that saved it last: one that finds it moved asks nothing more", async () => {
		const s = scene("2031-03-10 18:00:00");
		await s.start("2031-03-04", "2031-03-04");
		const { run, revision } = (await s.access.load())!;
		s.whileAsking(() => {
			s.whileAsking(() => {});
			void s.access.save({ ...run, next: 5 }, revision);
		});
		await s.minutes(1);
		assert.deepEqual(s.names(), ["P0 2031-03-04"]);
		assert.equal(s.run().next, 5);
	});
});

describe("asking for a run", () => {
	const now = "2031-03-10 18:00:00";
	for (const [words, from, to, refusal] of [
		["32 days", "2031-02-07", "2031-03-10", /ไม่เกิน 31 วัน/],
		["an end before its start", "2031-03-05", "2031-03-04", /อยู่ก่อนวันที่เริ่มต้น/],
		["a day after today", "2031-03-10", "2031-03-11", /หลังวันนี้/],
		["no start", "", "2031-03-04", /ให้ครบ/],
		["no end", "2031-03-04", undefined, /ให้ครบ/],
		["a day the calendar lacks", "2031-02-30", "2031-03-04", /ให้ครบ/],
	] as const) {
		it(`for ${words} is refused, and no run starts`, async () => {
			const s = scene(now);
			const answered = await startRun(s.access, { from, to });
			assert.ok("refusal" in answered);
			assert.match(answered.refusal, refusal);
			assert.equal(await s.access.load(), null);
			assert.equal(s.woken(), false);
		});
	}

	for (const [words, at, from, to] of [
		["31 days, the last of them today", now, "2031-02-08", "2031-03-10"],
		["today alone", now, "2031-03-10", "2031-03-10"],
		["the day that has begun in Bangkok alone", "2031-03-11 00:10:00", "2031-03-11", "2031-03-11"],
	] as const) {
		it(`for ${words} starts one`, async () => {
			const s = scene(at);
			assert.deepEqual(await s.start(from, to), accepted);
			const { kind, from: first, to: last, startedAt } = s.run();
			assert.deepEqual(
				{ kind, first, last, startedAt },
				{
					kind: "manual",
					first: from,
					last: to,
					startedAt: new Date(bangkok(at)).toISOString(),
				},
			);
		});
	}

	it("while one is unfinished is refused, and leaves that one as it was; once it is finished, a new one starts", async () => {
		const s = scene(now);
		await s.start("2031-03-04", "2031-03-07");
		await s.minutes(1);
		const before = s.run();
		const second = await s.start("2031-03-01", "2031-03-01");
		assert.ok("refusal" in second);
		assert.match(second.refusal, /ยังไม่เสร็จ/);
		assert.deepEqual(s.run(), before);
		await s.finish();
		assert.deepEqual(await s.start("2031-03-01", "2031-03-01"), accepted);
		assert.equal(s.run().finishedAt, undefined);
	});

	it("right after one finished waits 3 seconds after that one's last answer", async () => {
		const s = scene(now);
		await s.start("2031-03-04", "2031-03-04");
		await s.finish();
		await s.start("2031-03-05", "2031-03-05");
		await advanceRun(s.access);
		assert.equal(s.asked[9].at - s.asked[8].answered, 3000);
	});

	it("keeps when the last finished run ended, through a run under way, one the pause drops and the one after it, for the host's watch (#686)", async () => {
		const s = scene(now);
		await s.start("2031-03-04", "2031-03-04");
		assert.equal(s.run().lastFinishedAt, undefined);
		await s.finish();
		const first = s.run().finishedAt;
		assert.ok(first);
		await s.start("2031-03-05", "2031-03-05");
		assert.equal(s.run().lastFinishedAt, first);
		s.pause(true);
		await s.minutes(1);
		const { droppedAt, finishedAt, lastFinishedAt } = s.run();
		assert.ok(droppedAt);
		assert.deepEqual([finishedAt, lastFinishedAt], [undefined, first]);
		s.pause(false);
		await s.start("2031-03-06", "2031-03-06");
		assert.equal(s.run().lastFinishedAt, first);
		await s.finish();
		const second = s.run().finishedAt;
		assert.ok(second && second > first);
		await s.start("2031-03-07", "2031-03-07");
		assert.equal(s.run().lastFinishedAt, second);
	});

	it("twice at once starts one run and refuses the other", async () => {
		const s = scene(now);
		const answers = await Promise.all([
			s.start("2031-03-04", "2031-03-04"),
			s.start("2031-03-05", "2031-03-05"),
		]);
		assert.equal(answers.filter((answered) => "refusal" in answered).length, 1);
	});
});

describe("the weekly run", () => {
	it("starts at Sunday 19:00 in Bangkok once the page was opened, over the 180 days that end that day, on a run by hand's path, and ends the same night", async () => {
		const s = scene("2031-03-05 10:00:00", { "W0 2031-03-09": [winnerItem("99010000001")] });
		const { run, paused, nextWeekly } = await s.open();
		assert.deepEqual(
			{ run, paused, nextWeekly: timeOf(Date.parse(nextWeekly)) },
			{ run: null, paused: false, nextWeekly: "2031-03-09 19:00:00" },
		);
		await s.until("2031-03-09 18:59:00");
		assert.equal(await s.access.load(), null);
		await s.minutes(1);
		const { kind, from, to, startedAt } = s.run();
		assert.deepEqual(
			{ kind, from, to, startedAt: timeOf(Date.parse(startedAt)) },
			{ kind: "weekly", from: "2030-09-11", to: "2031-03-09", startedAt: "2031-03-09 19:00:00" },
		);
		await s.finish();
		const names = s.names();
		assert.equal(names.length, 180 * 9 + 1);
		assert.deepEqual(names.slice(0, 9), feedsOf("2030-09-11"));
		assert.deepEqual(names.slice(-6), [
			"W0 2031-03-09",
			"page 99010000001",
			...feedsOf("2031-03-09").slice(5),
		]);
		assert.ok(s.site.site("egp-99010000001-result"));
		assert.ok(timeOf(Date.parse(s.run().finishedAt!)) < "2031-03-10 00:00:00");
	});

	it("goes on as it was when the page is opened again, before it starts and while it runs", async () => {
		const s = scene("2031-03-05 10:00:00");
		await s.open();
		await s.open();
		await s.until("2031-03-09 19:00:00");
		await s.open();
		await s.finish();
		assert.equal(s.names().length, 180 * 9);
	});

	for (const [words, at, from, to, first] of [
		[
			"after midnight in Bangkok, while the day before lasts in UTC",
			"2031-03-10 00:29:30",
			"2030-09-12",
			"2031-03-10",
			"2031-03-10 00:31:00",
		],
		[
			"in the hours the feed is closed",
			"2031-03-10 08:59:30",
			"2030-09-12",
			"2031-03-10",
			"2031-03-10 17:05:00",
		],
	] as const) {
		it(`started late, ${words}, when the application is back after a Sunday it was down for, covers the 180 days that end on the day it starts, though the page was opened before the schedule's call`, async () => {
			const s = scene("2031-03-07 10:00:00");
			await s.open();
			s.clockTo(at);
			const { nextWeekly } = await s.open();
			assert.equal(timeOf(Date.parse(nextWeekly)), "2031-03-09 19:00:00");
			await s.minutes(1);
			assert.deepEqual([s.run().kind, s.run().from, s.run().to], ["weekly", from, to]);
			await s.until("2031-03-10 17:06:00");
			assert.equal(timeOf(s.asked[0].at), first);
		});
	}

	it("is left out while another run is unfinished, which goes on to its end, and starts the Sunday after", async () => {
		const s = scene("2031-03-09 18:50:00");
		await s.open();
		assert.deepEqual(await s.start("2031-02-07", "2031-03-09"), accepted);
		await s.until("2031-03-09 19:05:00");
		const meanwhile = s.run();
		assert.deepEqual([meanwhile.kind, meanwhile.finishedAt], ["manual", undefined]);
		await s.finish();
		// Left out, not kept for later: nothing starts when the run by hand ends.
		await s.until("2031-03-16 18:59:00");
		assert.deepEqual([s.run().kind, s.run().to], ["manual", "2031-03-09"]);
		assert.equal(s.names().length, 31 * 9);
		await s.until("2031-03-16 19:00:00");
		assert.deepEqual([s.run().kind, s.run().to], ["weekly", "2031-03-16"]);
	});

	it("that did not finish goes on the next night, at 17:05, to its end", async () => {
		const s = scene("2031-03-09 18:59:00");
		await s.open();
		await s.minutes(1);
		s.fail("B0 2030-09-11", 3, new Refused());
		await s.finish();
		const times = s.timesOf("B0 2030-09-11");
		assert.equal(times.length, 4);
		assert.ok(times[2] < "2031-03-09 19:15", times.join());
		assert.equal(times[3], "2031-03-10 17:05:00");
		assert.equal(s.run().kind, "weekly");
		assert.equal(s.names().length, 180 * 9 + 3);
	});

	it("is asked of the schedule anew when the schedule holds it at other times, and a run's task alike", async () => {
		const s = scene("2031-03-05 10:00:00");
		s.scheduleAs("weekly", "0 12 * * 1");
		s.scheduleAs("run", "30 * * * *");
		const { nextWeekly } = await s.open();
		assert.equal(timeOf(Date.parse(nextWeekly)), "2031-03-09 19:00:00");
		await s.start("2031-03-04", "2031-03-04");
		assert.deepEqual(
			[s.scheduleOf("weekly"), s.scheduleOf("run")],
			[SCHEDULE.weekly, SCHEDULE.run],
		);
	});

	it("leaves a run by hand asked for while it is unfinished refused", async () => {
		const s = scene("2031-03-09 18:59:00");
		await s.open();
		await s.minutes(2);
		const answered = await s.start("2031-03-04", "2031-03-04");
		assert.ok("refusal" in answered);
		assert.match(answered.refusal, /ยังไม่เสร็จ/);
		assert.equal(s.run().kind, "weekly");
	});
});

describe("the pause switch", () => {
	const PAUSED = /ผู้ดูแลระบบหยุดการดึงจาก e-GP ไว้ จึงยังสั่งดึงไม่ได้/;

	it("is on until it is first turned off: nothing kept for it reads as paused", () => {
		assert.deepEqual([undefined, null, true, false].map(isPausedBy), [true, true, true, false]);
	});

	it("is read with the page, on and off", async () => {
		const s = scene("2031-03-05 10:00:00");
		s.pause(true);
		assert.equal((await s.open()).paused, true);
		s.pause(false);
		assert.equal((await s.open()).paused, false);
	});

	it("on, lets no weekly run start at Sunday 19:00; turned off after it, none starts until the Sunday after", async () => {
		const s = scene("2031-03-09 18:50:00");
		await s.open();
		s.pause(true);
		await s.until("2031-03-09 19:30:00");
		s.pause(false);
		await s.until("2031-03-16 18:59:00");
		assert.equal(await s.access.load(), null);
		assert.deepEqual(s.names(), []);
		await s.minutes(1);
		assert.deepEqual([s.run().kind, s.run().to], ["weekly", "2031-03-16"]);
	});

	it("on, refuses a fetch by hand in words that say the importer is paused, whatever days it names, and starts none; off, the same fetch starts", async () => {
		const s = scene("2031-03-10 18:00:00");
		s.pause(true);
		for (const days of [
			{ from: "2031-03-04", to: "2031-03-04" },
			{ from: "", to: "2031-03-04" },
		]) {
			const answered = await startRun(s.access, days);
			assert.ok("refusal" in answered);
			assert.match(answered.refusal, PAUSED);
		}
		assert.equal(await s.access.load(), null);
		assert.equal(s.woken(), false);
		s.pause(false);
		assert.deepEqual(await s.start("2031-03-04", "2031-03-04"), accepted);
	});

	it("turned on drops a run that waits for 17:05 within a minute, with no request made, and the run does not come back when it is turned off", async () => {
		const s = scene("2031-03-10 12:00:20");
		await s.start("2031-03-04", "2031-03-04");
		s.pause(true);
		await s.minutes(1);
		const dropped = s.run();
		assert.equal(timeOf(Date.parse(dropped.droppedAt!)), "2031-03-10 12:01:00");
		assert.equal(dropped.finishedAt, undefined);
		s.pause(false);
		await s.until("2031-03-11 19:00:00");
		assert.deepEqual(s.names(), []);
		assert.deepEqual(s.run(), dropped);
	});

	it("turned on drops a run that waits out a failure, before its wait is over", async () => {
		const s = scene("2031-03-10 18:00:00");
		await s.start("2031-03-04", "2031-03-04");
		s.fail("P0 2031-03-04", 1, new Error("พัง"));
		await s.minutes(1);
		assert.ok(s.run().waitUntil);
		s.pause(true);
		await s.minutes(1);
		assert.equal(timeOf(Date.parse(s.run().droppedAt!)), "2031-03-10 18:02:00");
		await s.minutes(10);
		assert.deepEqual(s.names(), ["P0 2031-03-04"]);
	});

	it("turned on while a request is under way ends that request and makes no other: the run is dropped with what it had done, and what it wrote stays on the site, as does an Announcement from before it", async () => {
		const s = scene("2031-03-10 18:00:00", {
			"W0 2031-03-03": [winnerItem("99010000009")],
			"W0 2031-03-04": [winnerItem("99010000001")],
		});
		await s.start("2031-03-03", "2031-03-03");
		await s.finish();
		const earlier = s.site.everyEntry();
		const before = s.names().length;
		assert.deepEqual(
			earlier.map(({ slug, status }) => [slug, status]),
			[["egp-99010000009-result", "published"]],
		);
		await s.start("2031-03-04", "2031-03-07");
		s.whileAsking(() => {
			if (s.names().at(-1) === "D1 2031-03-04") s.pause(true);
		});
		await s.minutes(5);
		assert.deepEqual(s.names().slice(before), [
			...feedsOf("2031-03-04").slice(0, 5),
			"page 99010000001",
			"D1 2031-03-04",
		]);
		const { next, notices, written, droppedAt, finishedAt } = s.run();
		assert.deepEqual(
			{ next, notices, written, finishedAt },
			{
				next: 6,
				notices: 1,
				written: { "egp-99010000001-result": "created" },
				finishedAt: undefined,
			},
		);
		// The run starts after the 18:01 call that ended the earlier one, and is dropped in the next.
		assert.ok(timeOf(Date.parse(droppedAt!)) < "2031-03-10 18:03:00", String(droppedAt));
		assert.ok(s.site.site("egp-99010000001-result"));
		assert.deepEqual(
			s.site.everyEntry().filter(({ slug }) => slug === "egp-99010000009-result"),
			earlier,
		);
	});

	it("turned on between two requests, in the wait that keeps them apart, lets no other request be made", async () => {
		const s = scene("2031-03-10 18:00:00");
		await s.start("2031-03-04", "2031-03-04");
		s.whileWaiting(() => {
			if (s.names().length === 3) s.pause(true);
		});
		await s.minutes(2);
		assert.deepEqual(s.names(), feedsOf("2031-03-04").slice(0, 3));
		const { next, droppedAt } = s.run();
		assert.equal(next, 3);
		assert.ok(timeOf(Date.parse(droppedAt!)) < "2031-03-10 18:01:30", String(droppedAt));
	});

	it("on, leaves a finished run as it ended", async () => {
		const s = scene("2031-03-10 18:00:00");
		await s.start("2031-03-04", "2031-03-04");
		await s.finish();
		const finished = s.run();
		s.pause(true);
		await s.minutes(3);
		assert.deepEqual(s.run(), finished);
	});

	it("turned off after it dropped a run lets a new one be asked for, and the dropped run's requests are not made by it", async () => {
		const s = scene("2031-03-10 18:00:00");
		await s.start("2031-03-04", "2031-03-07");
		s.pause(true);
		await s.minutes(1);
		assert.ok(s.run().droppedAt);
		s.pause(false);
		assert.deepEqual(await s.start("2031-03-08", "2031-03-08"), accepted);
		await s.finish();
		assert.deepEqual(s.names(), feedsOf("2031-03-08"));
		assert.equal(s.run().droppedAt, undefined);
	});
});
