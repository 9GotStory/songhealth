// A run of the e-GP importer (Feature 020 #684, #685; spec #680 "The source", "Runs"; #684 comment
// 8071312175; #685 comment 8079100629): it asks e-GP's feed for each day of a range and each type
// of notice, then for the page of each notice the feed lists, and hands what it read to the import
// (./egp-importer-writes.ts importNotices). Staff ask for one by hand, over a range of days, and
// the importer starts one by itself each week, over the last 180 days.
//
// A run is a position, saved after each step, and a step is one request with what its answer
// asks for. The schedule calls `advanceRun` once a minute, which takes steps from the saved
// position for most of the minute. So a restart of the application, the closed hours, a refusal
// and a failure are one case: the next call goes on from the position. An application that stops
// between a step and its save asks that one request again, which changes nothing, since the
// import writes the same notices to the same end; an Announcement that step made is then counted
// as rewritten, as one is whose write failed after it was made.
//
// The Administrator's pause switch stops all of it: while it is on no run starts, and the
// minute's call drops the run that is under way, which does not come back when the switch is
// turned off. It stops nothing else of the importer: the import of notices already read and the
// Hidden switch ask e-GP nothing (#685 comment 8079100629, answer 1).
//
// The plugin (src/plugins/egp-importer.ts) hands in the clock, the request, the import, the
// schedule, the pause switch and the place the position is saved, `RunAccess`, so node:test gives
// its own. The module has no runtime
// import but its neighbours'.

import { addressOf, countNotices, isDay, type EgpNotice } from "./egp-announcements.ts";
import {
	FEED_TYPES,
	Refused,
	feedUrl,
	isEgpPage,
	readFeed,
	readPage,
	type Answer,
} from "./egp-source.ts";
import { formatThaiDate } from "./thai-date.ts";

/** The time between an answer and the next request. */
const SPACING_MS = 3000;

/** How long a request that was refused or failed waits before it is asked again. */
const RETRY_MS = 2 * 60_000;

/** How many refusals in a row, or failures at one position, give a request up. */
const TRIES = 3;

/**
 * How long one call of `advanceRun` starts requests. The last of them may take its whole time
 * limit after it (./egp-source.ts askEgp), and its notice is then written.
 */
const TICK_MS = 40_000;

/** The most days a run by hand may ask for. */
export const MOST_DAYS = 31;

const DAY_MS = 24 * 60 * 60_000;

/** What went wrong last, in words for staff, and when. */
interface RunError {
	message: string;
	at: string;
}

/** A run as it is saved. Its times are ISO instants, and its days Bangkok days as YYYY-MM-DD. */
export interface Run {
	kind: "manual" | "weekly";
	/** The first and the last day it asks for. */
	from: string;
	to: string;
	startedAt: string;
	finishedAt?: string;
	/**
	 * When the last run that finished before it ended, none before any did: this record takes that
	 * run's place, and the host's watch counts from the last finished one (#686).
	 */
	lastFinishedAt?: string;
	/** When the pause switch dropped it, unfinished. */
	droppedAt?: string;
	/** How many of its feed requests are answered: day by day, the types of a day in order. */
	next: number;
	/**
	 * The notices the last feed answer listed whose page is still to be read: a list for each
	 * page, since the listings of one plan share theirs.
	 */
	pages: EgpNotice[][];
	/** When the last request ended, answered or not. */
	askedAt?: string;
	/** How many times in a row the request at the position was refused, a 429. */
	refused: number;
	/** How many times it failed otherwise, refusals between them or not, before it was given up. */
	failed: number;
	/** No request before this time: the last refusal or failure is waited out until then. */
	waitUntil?: string;
	/** The notices found. */
	notices: number;
	/** What the run did first with each Announcement it wrote, by its address. */
	written: Record<string, "created" | "rewritten">;
	/** The notices it gave up, and the listings of the feed it could not read. */
	skipped: number;
	error?: RunError;
}

/** Another entry holds the address a notice's Announcement belongs at. */
export class AddressTaken extends Error {
	constructor(address: string) {
		super(`มีเนื้อหาอื่นใช้ที่อยู่ ${address} อยู่แล้ว`);
		this.name = "AddressTaken";
	}
}

/** What a run calls of the application. */
export interface RunAccess {
	now(): Date;
	wait(ms: number): Promise<void>;
	/** Whether the Administrator's pause switch is on (`isPausedBy`). */
	isPaused(): Promise<boolean>;
	/**
	 * The task as the schedule holds it: the times it is called at, and the next of them, which
	 * is past while a call is due and not yet made. Null when the schedule does not hold it.
	 */
	scheduled(task: Task): Promise<{ schedule: string; next: Date } | null>;
	/**
	 * Have `onSchedule` called for `task` at the times `SCHEDULE` gives it. A task the schedule
	 * holds already gets those times and its next one counted anew, from now.
	 */
	schedule(task: Task): Promise<void>;
	/** The run as it was saved last, with the revision a save of it must name, or null. */
	load(): Promise<{ run: Run; revision: string } | null>;
	/**
	 * Save `run` in the place of the revision given, null for none yet, and give the new
	 * revision; or give null, with nothing saved, when another save came first.
	 */
	save(run: Run, revision: string | null): Promise<string | null>;
	/** Ask e-GP for an address (./egp-source.ts askEgp). */
	ask(url: string): Promise<Answer>;
	/**
	 * Import notices that were read whole (./egp-importer-writes.ts importNotices). It throws
	 * `AddressTaken`, whose words are shown to staff; the words of any other error go to the log.
	 */
	write(notices: EgpNotice[]): Promise<{ created: number; rewritten: number }>;
	/** Tell the application's log what went wrong, in its own words. */
	report(message: string, cause: unknown): void;
}

/**
 * The importer's tasks in EmDash's schedule, each with the times it is called at, which EmDash
 * reads in UTC (emdash 1.1.0 src/plugins/cron.ts nextCronTime): `run` each minute, for a run's
 * steps, and `weekly` on Sunday at 19:00 in Bangkok, which is 12:00 UTC, for the weekly run's
 * start (#680 "Runs").
 */
export const SCHEDULE = { run: "* * * * *", weekly: "0 12 * * 0" } as const;

type Task = keyof typeof SCHEDULE;

/** How many days the weekly run reads, the day it starts the last of them. */
const WEEKLY_DAYS = 180;

/**
 * Whether the importer is paused, by what its switch keeps. It is until an Administrator first
 * turns the switch off, so a new installation starts paused (#680 "Runs"): EmDash keeps nothing
 * for a setting before its form is saved, and gives a plugin null then (emdash 1.1.0
 * src/plugins/settings.ts createSettingsAccess `get`).
 */
export const isPausedBy = (kept: unknown): boolean => kept !== false;

/** Whether a run takes no more steps: it finished, or the pause switch dropped it. */
const isOver = ({ finishedAt, droppedAt }: Run): boolean =>
	finishedAt !== undefined || droppedAt !== undefined;

/** What the Admin's page reads of the importer. */
export interface Importer {
	/** The last run, or null before any. */
	run: Run | null;
	paused: boolean;
	/** When the next weekly run starts, an ISO instant. */
	nextWeekly: string;
}

/** The time of an instant in Bangkok, which keeps no daylight saving time, as an ISO string. */
const inBangkok = (time: Date): string => new Date(time.getTime() + 7 * 60 * 60_000).toISOString();

/** The Bangkok day of an instant, as YYYY-MM-DD. */
const bangkokDay = (time: Date): string => inBangkok(time).slice(0, 10);

/** The times each day the feed closes and opens at, five minutes inside e-GP's own (#680). */
export const CLOSES_AT = "08:25";
export const OPENS_AT = "17:05";

/** Whether no request may be made at `time`: from 08:25 to 17:05 in Bangkok, each day. */
export function isFeedClosed(time: Date): boolean {
	const clock = inBangkok(time).slice(11, 16);
	return clock >= CLOSES_AT && clock < OPENS_AT;
}

/** The first time after `time` that the feed opens. */
function nextOpening(time: Date): Date {
	const today = new Date(`${bangkokDay(time)}T${OPENS_AT}:00+07:00`);
	return today > time ? today : new Date(today.getTime() + DAY_MS);
}

const startOf = (day: string): number => Date.parse(`${day}T00:00:00Z`);

/** How many days a range has, both its ends counted. */
const daysIn = ({ from, to }: Pick<Run, "from" | "to">): number =>
	(startOf(to) - startOf(from)) / DAY_MS + 1;

/** How many feed requests a run has. */
export const feedRequests = (run: Pick<Run, "from" | "to">): number =>
	daysIn(run) * FEED_TYPES.length;

/** The type and the day of a run's feed request `next`. */
function feedRequest({ from, next }: Run): { type: EgpNotice["type"]; day: string } {
	const day = new Date(startOf(from) + Math.floor(next / FEED_TYPES.length) * DAY_MS);
	return { type: FEED_TYPES[next % FEED_TYPES.length], day: day.toISOString().slice(0, 10) };
}

/**
 * Have the schedule hold `task` at the times `SCHEDULE` gives it, and give the next of them. It
 * asks only for a task that is not there, or is there with other times, as after a Release that
 * changed them: asking counts a task's next time anew (emdash 1.1.0 src/plugins/cron.ts
 * CronAccessImpl `schedule`), which would pass over a weekly start that is due and not yet called,
 * as one is when the application comes back after a Sunday it was down for.
 */
async function keepScheduled(access: RunAccess, task: Task): Promise<Date> {
	const held = await access.scheduled(task);
	if (held?.schedule === SCHEDULE[task]) return held.next;
	await access.schedule(task);
	const asked = await access.scheduled(task);
	if (asked === null) throw new Error(`the schedule does not hold the importer's task ${task}`);
	return asked.next;
}

/**
 * Save a new run over the days `from` to `to` in the place of the one held, which is over, and
 * say whether it is the one saved: another may have been saved first.
 */
async function begin(
	access: RunAccess,
	kind: Run["kind"],
	{ from, to }: Pick<Run, "from" | "to">,
	held: { run: Run; revision: string } | null,
): Promise<boolean> {
	const lastFinishedAt = held?.run.finishedAt ?? held?.run.lastFinishedAt;
	const run: Run = {
		kind,
		from,
		to,
		startedAt: access.now().toISOString(),
		...(lastFinishedAt === undefined ? {} : { lastFinishedAt }),
		next: 0,
		pages: [],
		// The first request keeps its distance from the last one of the run before.
		...(held?.run.askedAt === undefined ? {} : { askedAt: held.run.askedAt }),
		refused: 0,
		failed: 0,
		notices: 0,
		written: {},
		skipped: 0,
	};
	// The schedule comes first: a run that is saved without it would never go on.
	await keepScheduled(access, "run");
	return (await access.save(run, held?.revision ?? null)) !== null;
}

/**
 * Start a run by hand over the days `from` to `to`, or say why not, in words for staff. None
 * starts while the importer is paused, whatever the days. Both days are asked for, none after
 * today, and one run goes at a time (#684 comment 8071312175, answer 3).
 */
export async function startRun(
	access: RunAccess,
	{ from, to }: { from?: unknown; to?: unknown },
): Promise<{ started: true } | { refusal: string }> {
	if (await access.isPaused()) {
		return { refusal: "ผู้ดูแลระบบหยุดการดึงจาก e-GP ไว้ จึงยังสั่งดึงไม่ได้" };
	}
	const now = access.now();
	if (!isDay(from) || !isDay(to)) {
		return { refusal: "เลือกวันที่เริ่มต้นและวันที่สิ้นสุดให้ครบทั้งสองวัน" };
	}
	if (to < from) return { refusal: "วันที่สิ้นสุดอยู่ก่อนวันที่เริ่มต้น" };
	if (to > bangkokDay(now)) return { refusal: "เลือกวันที่หลังวันนี้ไม่ได้" };
	const days = daysIn({ from, to });
	if (days > MOST_DAYS) {
		return { refusal: `เลือกได้ไม่เกิน ${MOST_DAYS} วันต่อครั้ง ช่วงที่เลือกมี ${days} วัน` };
	}
	const unfinished = { refusal: "การดึงครั้งก่อนยังไม่เสร็จ รอให้เสร็จก่อนแล้วจึงสั่งใหม่" };
	const held = await access.load();
	if (held !== null && !isOver(held.run)) return unfinished;
	return (await begin(access, "manual", { from, to }, held)) ? { started: true } : unfinished;
}

/**
 * Start the weekly run, over the 180 days that end on the day it starts, in Bangkok. None starts
 * while the importer is paused or another run is unfinished: that week's run is left out, not
 * kept for later (#685 comment 8079100629, answer 3, items 1 and 2).
 */
async function startWeeklyRun(access: RunAccess): Promise<void> {
	if (await access.isPaused()) return;
	const held = await access.load();
	if (held !== null && !isOver(held.run)) return;
	const to = bangkokDay(access.now());
	const from = new Date(startOf(to) - (WEEKLY_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);
	await begin(access, "weekly", { from, to }, held);
}

/** The run once a feed request is answered: its notices are found, and their pages are next. */
function afterFeed(access: RunAccess, run: Run, answer: Answer): Run {
	const { type, day } = feedRequest(run);
	const { notices, unread } = readFeed(answer, type);
	const pages = Object.values(Object.groupBy(notices, ({ link }) => link)) as EgpNotice[][];
	const after = {
		...run,
		next: run.next + 1,
		pages,
		notices: run.notices + countNotices(notices),
		skipped: run.skipped + unread.length,
	};
	if (unread.length === 0) return after;
	const message = `ข้ามประกาศ ${unread.length} รายการในฟีดของวันที่ ${formatThaiDate(day)} เพราะข้อมูลในรายการไม่ครบหรือผิดรูปแบบ`;
	access.report(message, unread);
	return { ...after, error: { message, at: access.now().toISOString() } };
}

/** The run once the notices of one page are written, with the page's text. */
async function afterPage(
	access: RunAccess,
	run: Run,
	listings: EgpNotice[],
	answer: Answer | undefined,
): Promise<Run> {
	const [notice] = listings as [EgpNotice];
	const page = answer ? readPage(answer, notice) : { lines: [], webDate: null };
	const { created } = await access
		.write(listings.map((listing) => ({ ...listing, ...page })))
		.catch((cause: unknown) => {
			if (cause instanceof AddressTaken) throw cause;
			throw new Error("เขียนประกาศลงเว็บไซต์ไม่สำเร็จ", { cause });
		});
	const address = addressOf(notice);
	const did = run.written[address] ?? (created > 0 ? "created" : "rewritten");
	return { ...run, pages: run.pages.slice(1), written: { ...run.written, [address]: did } };
}

/**
 * The run after its request was refused or failed. It is asked again after `RETRY_MS`, or when
 * the feed opens where that falls in the hours it is closed. Three refusals in a row, or three
 * failures of one feed request, end the night's work: it is asked again when the feed opens next.
 * Three failures of one notice give the notice up, and the run goes on (#684 comment 8071312175,
 * answer 2).
 */
function afterFailure(access: RunAccess, run: Run, error: unknown): Run {
	const now = access.now();
	const [notice] = run.pages[0] ?? [];
	const what = notice
		? `นำเข้าประกาศเลขที่ ${notice.projectId} ไม่ได้`
		: `อ่านฟีดของวันที่ ${formatThaiDate(feedRequest(run).day)} ไม่ได้`;
	const message = `${what}: ${error instanceof Error ? error.message : String(error)}`;
	access.report(message, error);

	const isRefusal = error instanceof Refused;
	const refused = isRefusal ? run.refused + 1 : 0;
	const failed = isRefusal ? run.failed : run.failed + 1;
	const after = { ...run, error: { message, at: now.toISOString() } };
	const afresh = { refused: 0, failed: 0 };
	if (refused < TRIES && failed < TRIES) {
		const soon = new Date(now.getTime() + RETRY_MS);
		const waitUntil = isFeedClosed(soon) ? nextOpening(soon) : soon;
		return { ...after, refused, failed, waitUntil: waitUntil.toISOString() };
	}
	if (isRefusal || notice === undefined) {
		return { ...after, ...afresh, waitUntil: nextOpening(now).toISOString() };
	}
	return { ...after, ...afresh, pages: run.pages.slice(1), skipped: run.skipped + 1 };
}

/** The run after the step at its position, whose request, when it has one, is for `url`. */
async function takeStep(access: RunAccess, run: Run, url: string | undefined): Promise<Run> {
	let askedAt = run.askedAt;
	let after: Run;
	try {
		let answer: Answer | undefined;
		if (url !== undefined) {
			try {
				answer = await access.ask(url);
			} finally {
				askedAt = access.now().toISOString();
			}
		}
		const [listings] = run.pages;
		after = {
			...(listings
				? await afterPage(access, run, listings, answer)
				: afterFeed(access, run, answer!)),
			refused: 0,
			failed: 0,
		};
	} catch (error) {
		after = afterFailure(access, run, error);
	}
	const isDone = after.pages.length === 0 && after.next === feedRequests(after);
	return {
		...after,
		...(askedAt === undefined ? {} : { askedAt }),
		...(isDone ? { finishedAt: access.now().toISOString() } : {}),
	};
}

/** The address of the request at a run's position, or none for a notice on another host. */
function addressAt(run: Run): string | undefined {
	const [listings] = run.pages;
	if (listings === undefined) return feedUrl(feedRequest(run));
	const [{ link }] = listings as [EgpNotice];
	return isEgpPage(link) ? link : undefined;
}

/** Drop the run held when the importer is paused, and say whether it is. */
async function droppedByPause(
	access: RunAccess,
	{ run, revision }: { run: Run; revision: string },
): Promise<boolean> {
	if (!(await access.isPaused())) return false;
	await access.save({ ...run, droppedAt: access.now().toISOString() }, revision);
	return true;
}

/**
 * Take a run's steps from its saved position for most of a minute. It stops with nothing done when
 * no run is on, while the run waits after a refusal or a failure, and in the hours the feed is
 * closed, and at once when another save of the run came before its own. While the importer is
 * paused it takes no step: it drops the run, waiting or not. The switch is read at each step,
 * and again after the wait that keeps two requests apart, so no request is sent once it is on,
 * and a request under way ends first (#685 comment 8079100629, answer 3, items 4 and 5).
 */
export async function advanceRun(access: RunAccess): Promise<void> {
	const end = access.now().getTime() + TICK_MS;
	let held = await access.load();
	while (held !== null && !isOver(held.run)) {
		const { run, revision } = held;
		if (await droppedByPause(access, held)) return;
		if (run.waitUntil !== undefined && access.now() < new Date(run.waitUntil)) return;
		const url = addressAt(run);
		if (url !== undefined && run.askedAt !== undefined) {
			const early = Date.parse(run.askedAt) + SPACING_MS - access.now().getTime();
			if (early > 0) {
				await access.wait(early);
				if (await droppedByPause(access, held)) return;
			}
		}
		const now = access.now();
		if (now.getTime() >= end || isFeedClosed(now)) return;
		const after = await takeStep(access, run, url);
		const saved = await access.save(after, revision);
		held = saved === null ? null : { run: after, revision: saved };
	}
}

/**
 * What the schedule's call for a task does: the weekly run's start for `weekly`, and a run's
 * steps for any other, which is `run`.
 */
export const onSchedule = (access: RunAccess, task: string): Promise<void> =>
	task === ("weekly" satisfies Task) ? startWeeklyRun(access) : advanceRun(access);

/**
 * What the Admin's page reads of the importer. Reading it asks the schedule for the weekly run:
 * EmDash calls nothing of a plugin when the application starts or when its settings are saved, so
 * the first opening of the page is what sets it (#685 comment 8079100629, answer 3, item 8).
 */
export async function readImporter(access: RunAccess): Promise<Importer> {
	const nextWeekly = await keepScheduled(access, "weekly");
	const paused = await access.isPaused();
	const held = await access.load();
	return { run: held?.run ?? null, paused, nextWeekly: nextWeekly.toISOString() };
}
