// From e-GP Notices to their e-GP Announcement (Feature 020 #681, #682, #683; spec #680 "From
// notices to Announcements", "Hidden"; GLOSSARY.md): the address, title, details and announcement
// date the importer (src/plugins/egp-importer.ts) writes for the notices it holds of one address,
// which of two copies of a notice it keeps, the reading of a notice handed to its import path,
// and what its Hidden tick asks of the importer after staff saved or published the entry. The
// module has no runtime import, so astro.config.mjs and node:test load it directly.
//
// A project has two Announcements, one for each stage that has a notice: its invitation and its
// result. A procurement plan has one. A plan's notice comes to the import path once for each item
// e-GP's feed lists it as, and those listings are one notice.

/** The importer plugin's identity, which its stored notices are kept under. */
export const EGP_IMPORTER_PLUGIN = { id: "songhealth-egp-importer", version: "1.0.0" } as const;

/**
 * Where the importer keeps its last run in the plugin's key-value store, and its pause switch among
 * the plugin's settings. The host's watch reads both rows (scripts/watch/plan.ts `EGP_QUERY`).
 */
export const RUN_KEY = "state:run";
export const PAUSE_SETTING = "paused";

/** The Announcement type every e-GP Announcement has, by its term's slug (seed/seed.json). */
export const PROCUREMENT_TYPE = "procurement";

/**
 * The kinds of e-GP Notice the importer takes, by the type e-GP's feed gives each, with the stage
 * a kind belongs to and the words that open the title. They stand in the order of a procurement's
 * steps: of two notices of one stage that nothing else tells apart, the later kind here shows
 * (#682 comment 8056939010, answer 3).
 */
const KINDS = [
	{ type: "P0", stage: "plan", words: "แผนการจัดซื้อจัดจ้าง" },
	{ type: "B0", stage: "invitation", words: "ร่างเอกสารประกวดราคา" },
	{ type: "15", stage: "invitation", words: "ประกาศราคากลาง" },
	{ type: "D0", stage: "invitation", words: "ประกาศเชิญชวน" },
	{ type: "D2", stage: "invitation", words: "เปลี่ยนแปลงประกาศเชิญชวน" },
	{ type: "D1", stage: "invitation", words: "ยกเลิกประกาศเชิญชวน" },
	{ type: "W0", stage: "result", words: "ประกาศผู้ชนะการเสนอราคา" },
	{ type: "W2", stage: "result", words: "เปลี่ยนแปลงประกาศผู้ชนะการเสนอราคา" },
	{ type: "W1", stage: "result", words: "ยกเลิกประกาศผู้ชนะการเสนอราคา" },
] as const;

type Kind = (typeof KINDS)[number];
type NoticeType = Kind["type"];

/** Each kind by its type, with its place among a procurement's steps. */
const KIND_OF = Object.fromEntries(
	KINDS.map((kind, step) => [kind.type, { ...kind, step }]),
) as Record<NoticeType, Kind & { step: number }>;

/** The method a project's name can end with, which the title leaves out. */
const TRAILING_METHOD = /โดยวิธีเฉพาะเจาะจง$/;

/** The words of the paragraph that links to the original. */
const ORIGINAL_LINK_TEXT = "ดูประกาศต้นฉบับที่ระบบ e-GP";

/** The one line of a notice e-GP serves no text for (#682 comment 8056939010, answer 2). */
const NO_TEXT = "ระบบ e-GP ไม่มีข้อความของประกาศฉบับนี้ให้แสดง";

/** e-GP's own name; a notice's link is on it or on a host under it. */
const EGP_DOMAIN = "gprocurement.go.th";

/**
 * The most characters a project's or a plan's number may have. EmDash cuts a slug at 80
 * characters (@emdash-cms/admin 1.1.0 dist/slugify.js `slugify`), and the longest address,
 * egp-<project number>-invitation, has 15 beside the number, so a number of 66 or more would put
 * its entry at another address than the one this module names. 30 keeps every address well
 * inside that. The code of a plan's item, which is part of the id its listing is kept under,
 * takes the same bound.
 */
const MAX_NUMBER_LENGTH = 30;

/** A project's number: digits alone. */
const PROJECT_NUMBER = /^\d+$/;

/** A plan's number as e-GP writes it: digits, with one capital letter before them or none. */
const PLAN_NUMBER = /^[A-Z]?\d+$/;

/** The code of a plan's item, as e-GP writes it: capital letters and digits. */
const ITEM_CODE = /^[A-Z0-9]+$/;

/**
 * The first year a notice's day may be in, a round floor under the office's notices, which were
 * pulled from 2017-10-01 on (#680 "The history, and the switch-on"). A day far below it is a
 * misreading, and the first day of the year 0000 starts, in Bangkok, in a year an ISO string
 * writes with a sign.
 */
const FIRST_YEAR = 2000;

/** What names one e-GP Notice: e-GP gives none a stable id (#680 "The source"). */
export interface NoticeIdentity {
	type: NoticeType;
	/**
	 * The project's number, digits only; of a plan, the plan's number, which may open with a
	 * capital letter. `MAX_NUMBER_LENGTH` characters at most.
	 */
	projectId: string;
	/** The notice's place among its project's notices. */
	seqNo: number;
	/**
	 * Of a plan alone: the code of the item this listing of the notice names. The feed lists a
	 * plan once for each of its items, all with the plan's own page, so the code is what tells
	 * the listings of one notice apart.
	 */
	item?: string;
}

/** One e-GP Notice as it was read from e-GP, which the importer keeps (#680). */
export interface EgpNotice extends NoticeIdentity {
	/** The feed's title: the project's name, with its method at the end; of a plan, its item's. */
	title: string;
	/** The notice's own page on e-GP. */
	link: string;
	/** The feed's date for the notice, a Bangkok day as YYYY-MM-DD. */
	feedDate: string;
	/**
	 * The notice's text in its own order: a line, or a row of a table as its cells. Empty where
	 * e-GP serves no text for the notice.
	 */
	lines: Array<string | string[]>;
	/** The day the notice went up on e-GP, as YYYY-MM-DD, or null where its text names none. */
	webDate: string | null;
}

interface Span {
	_type: "span";
	_key: string;
	text: string;
	marks: string[];
}

/** A paragraph of an Announcement's details, the shape the Admin's editor saves. */
interface Paragraph {
	_type: "block";
	_key: string;
	style: "normal";
	markDefs: Array<{ _type: "link"; _key: string; href: string }>;
	children: Span[];
}

/**
 * A table of an Announcement's details, the shape the Admin's editor saves and EmDash's own
 * component shows on a public page (@emdash-cms/admin 1.1.0 dist/portable-text-table.d.ts
 * PortableTextTableBlock; emdash 1.1.0 src/components/Table.astro).
 */
interface Table {
	_type: "table";
	_key: string;
	hasHeaderRow: true;
	rows: Array<{
		_type: "tableRow";
		_key: string;
		cells: Array<{ _type: "tableCell"; _key: string; isHeader?: true; content: Span[] }>;
	}>;
}

/** What the importer writes for one e-GP Announcement. */
interface EgpAnnouncement {
	/** The slug the entry is made at: its address is /announcements/{slug}, whatever the title. */
	slug: string;
	title: string;
	details: Array<Paragraph | Table>;
	/** The announcement date, the start of its day in Bangkok. */
	announcementAt: string;
}

/** What tells one notice from another: its type, its number and its sequence number. */
const noticeKey = ({ type, projectId, seqNo }: NoticeIdentity): string =>
	`${type}-${projectId}-${seqNo}`;

/**
 * The id a notice is kept under: of a plan's, one for each listing, with the item's code at the
 * end.
 */
export function noticeId(notice: NoticeIdentity): string {
	return notice.item === undefined ? noticeKey(notice) : `${noticeKey(notice)}-${notice.item}`;
}

/** How many notices a list holds: the listings of one plan's notice count once, as any repeat. */
export function countNotices(notices: NoticeIdentity[]): number {
	return new Set(notices.map(noticeKey)).size;
}

/** The start of a YYYY-MM-DD day in Bangkok, which keeps no daylight saving time. */
function startOfBangkokDay(day: string): string {
	return new Date(`${day}T00:00:00+07:00`).toISOString();
}

function paragraph(key: string, text: string, href?: string): Paragraph {
	return {
		_type: "block",
		_key: key,
		style: "normal",
		markDefs: href ? [{ _type: "link", _key: `${key}-link`, href }] : [],
		children: [{ _type: "span", _key: `${key}-text`, text, marks: href ? [`${key}-link`] : [] }],
	};
}

/** The project's name as a title shows it: without the method at its end. */
function projectName(title: string): string {
	return title.trim().replace(TRAILING_METHOD, "").trim();
}

/** The rows of a table, the first its header. `key` opens every key of the table. */
function table(key: string, rows: string[][]): Table {
	return {
		_type: "table",
		_key: key,
		hasHeaderRow: true,
		rows: rows.map((cells, row) => ({
			_type: "tableRow",
			_key: `${key}-row-${row}`,
			cells: cells.map((text, cell) => ({
				_type: "tableCell",
				_key: `${key}-row-${row}-cell-${cell}`,
				...(row === 0 ? { isHeader: true as const } : {}),
				content: [{ _type: "span", _key: `${key}-row-${row}-cell-${cell}-text`, text, marks: [] }],
			})),
		})),
	};
}

/** A notice's text as blocks: a paragraph for each line, and one table for each run of rows. */
function textBlocks(lines: EgpNotice["lines"]): Array<Paragraph | Table> {
	const parts: Array<{ index: number; line: string } | { index: number; rows: string[][] }> = [];
	lines.forEach((line, index) => {
		const last = parts.at(-1);
		if (typeof line === "string") parts.push({ index, line });
		else if (last !== undefined && "rows" in last) last.rows.push(line);
		else parts.push({ index, rows: [line] });
	});
	return parts.map((part) =>
		"rows" in part
			? table(`line-${part.index}`, part.rows)
			: paragraph(`line-${part.index}`, part.line),
	);
}

/**
 * The slug of the e-GP Announcement a notice belongs to: its project's invitation or result,
 * whatever the notice's place among the project's notices, or its plan, by the plan's number in
 * lowercase, as EmDash writes every slug (@emdash-cms/admin 1.1.0 dist/slugify.js `slugify`; #682
 * comment 8056939010, answer 4).
 */
export function addressOf({ type, projectId }: NoticeIdentity): string {
	const { stage } = KIND_OF[type];
	return stage === "plan" ? `egp-plan-${projectId.toLowerCase()}` : `egp-${projectId}-${stage}`;
}

/**
 * The order of a plan's items: by their codes, the lowest first, a shorter code before a longer
 * one, as P9 is before P10.
 */
function byItemCode({ item: a = "" }: EgpNotice, { item: b = "" }: EgpNotice): number {
	return a.length - b.length || Number(a > b) - Number(a < b);
}

/** The day a notice is dated by: the day it went up on e-GP, else the feed's date. */
const dayOf = (notice: EgpNotice): string => notice.webDate ?? notice.feedDate;

/**
 * Whether `notice` shows over `other`, a notice of the same address: by the higher sequence
 * number, then the later day, then the later kind (#680 "From notices to Announcements"; #682
 * comment 8056939010, answer 3).
 */
function isLater(notice: EgpNotice, other: EgpNotice): boolean {
	const order =
		notice.seqNo - other.seqNo ||
		dayOf(notice).localeCompare(dayOf(other)) ||
		KIND_OF[notice.type].step - KIND_OF[other.type].step;
	return order > 0;
}

/**
 * The e-GP Announcement of the notices held for one address, one or more, in any order (#680
 * "From notices to Announcements"). It shows the latest of them. A plan's notice is held as its
 * listings, one for each item, which share the plan's page: the Announcement is written from the
 * listing of the lowest code among the latest notice's, and its title says how many more that
 * notice lists (#682 comment 8056939010, answer 1).
 */
export function egpAnnouncement(notices: EgpNotice[]): EgpAnnouncement {
	const [first, ...others] = notices;
	if (first === undefined) throw new Error("an e-GP Announcement has a notice");
	const latest = others.reduce((later, notice) => (isLater(notice, later) ? notice : later), first);
	const listings = notices.filter((notice) => noticeKey(notice) === noticeKey(latest));
	const shown = listings.reduce(
		(lowest, notice) => (byItemCode(notice, lowest) < 0 ? notice : lowest),
		latest,
	);
	const more = listings.length > 1 ? ` และอีก ${listings.length - 1} รายการ` : "";
	return {
		slug: addressOf(shown),
		title: `${KIND_OF[shown.type].words} ${projectName(shown.title)}${more}`,
		details: [
			...(hasText(shown) ? textBlocks(shown.lines) : [paragraph("no-text", NO_TEXT)]),
			paragraph("original", ORIGINAL_LINK_TEXT, shown.link),
		],
		announcementAt: startOfBangkokDay(dayOf(shown)),
	};
}

/** Whether the importer holds a notice's text. */
const hasText = (notice: EgpNotice): boolean => notice.lines.length > 0;

/**
 * The copy of a notice the importer keeps when it is given the notice: the one given, unless it
 * comes without text and the one held has its text. Once a notice's text is held, e-GP no longer
 * serving it changes nothing (#680 "From notices to Announcements", "Never a loss").
 */
export function noticeToKeep(held: EgpNotice | undefined, given: EgpNotice): EgpNotice {
	return held !== undefined && hasText(held) && !hasText(given) ? held : given;
}

/**
 * What the importer does about an e-GP Announcement after staff saved or published it (#683; spec
 * #680 "Hidden"): one whose Hidden tick is on is taken off the site when it is published, by a
 * person or a schedule too (#683 comment 8061591774, answer 2), and one the importer holds as
 * Hidden, `wasHidden`, that is off the site is put back once the tick is off. Any other is left
 * as it is: one that is on the site already, and one staff unpublished without the tick, which is
 * back at the next run that reads its notice, not at a save.
 */
export function hiddenStep(
	entry: { ticked: boolean; published: boolean },
	wasHidden: boolean,
): "take off" | "put back" | "leave" {
	if (entry.ticked) return entry.published ? "take off" : "leave";
	return wasHidden && !entry.published ? "put back" : "leave";
}

const isText = (value: unknown): value is string =>
	typeof value === "string" && value.trim() !== "";

/** Whether `value` is a number or a code of e-GP's, of `shape` and `MAX_NUMBER_LENGTH` at most. */
const isCode = (value: unknown, shape: RegExp): value is string =>
	typeof value === "string" && shape.test(value) && value.length <= MAX_NUMBER_LENGTH;

/** Whether `value` is a project's name: text with a letter or a digit beside the method. */
const isName = (value: unknown): value is string =>
	typeof value === "string" && /[\p{L}\p{N}]/u.test(projectName(value));

/** Whether `value` is a day of the calendar, written YYYY-MM-DD, in `FIRST_YEAR` or later. */
export function isDay(value: unknown): value is string {
	if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const time = Date.parse(`${value}T00:00:00Z`);
	return (
		!Number.isNaN(time) &&
		new Date(time).toISOString().startsWith(value) &&
		Number(value.slice(0, 4)) >= FIRST_YEAR
	);
}

/** Whether `value` is an https address on e-GP's name or a host under it. */
function isEgpLink(value: unknown): value is string {
	if (typeof value !== "string" || !URL.canParse(value)) return false;
	const { protocol, hostname } = new URL(value);
	return protocol === "https:" && (hostname === EGP_DOMAIN || hostname.endsWith(`.${EGP_DOMAIN}`));
}

/** Whether `value` is a row of a table: one cell or more, each a text, one at least not empty. */
const isRow = (value: unknown): value is string[] =>
	Array.isArray(value) && value.every((cell) => typeof cell === "string") && value.some(isText);

/** Whether `value` is a notice's text: lines, none empty, and rows, or nothing at all. */
const isLines = (value: unknown): value is Array<string | string[]> =>
	Array.isArray(value) && value.every((line) => isText(line) || isRow(line));

const NOT_AN_OBJECT = "a notice is an object";
const A_DAY = `a day, YYYY-MM-DD, of ${FIRST_YEAR} or later`;

/** What a reading gives: the value read whole, or what is wrong with what was given. */
export type Read<T> = { value: T } | { refusal: string };

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** What is wrong with the parts that name a notice, or nothing. */
function identityRefusal(given: Record<string, unknown>): string | undefined {
	const kind = KINDS.find(({ type }) => type === given.type);
	if (kind === undefined) {
		return `type is one of ${KINDS.map(({ type }) => type).join(", ")}`;
	}
	const isPlan = kind.stage === "plan";
	if (!isCode(given.projectId, isPlan ? PLAN_NUMBER : PROJECT_NUMBER)) {
		return isPlan
			? `projectId is the plan's number as text, digits after one capital letter or none, 1 to ${MAX_NUMBER_LENGTH} characters`
			: `projectId is the project's number as text, 1 to ${MAX_NUMBER_LENGTH} digits`;
	}
	if (typeof given.seqNo !== "number" || !Number.isInteger(given.seqNo) || given.seqNo < 0) {
		return "seqNo is a whole number, 0 or more";
	}
	if (isPlan && !isCode(given.item, ITEM_CODE)) {
		return `item is the code of the plan's item as text, 1 to ${MAX_NUMBER_LENGTH} capital letters and digits`;
	}
	return undefined;
}

/**
 * The parts that name a notice, the item's code of a plan's listing among them, from what the
 * import path was given to forget, or what is wrong with it: the name of the part, then what it
 * must be.
 */
export function readNoticeIdentity(given: unknown): Read<NoticeIdentity> {
	if (!isRecord(given)) return { refusal: NOT_AN_OBJECT };
	const refusal = identityRefusal(given);
	if (refusal) return { refusal };
	const { type, projectId, seqNo, item } = given as unknown as NoticeIdentity;
	return {
		value: { type, projectId, seqNo, ...(KIND_OF[type].stage === "plan" ? { item } : {}) },
	};
}

/**
 * A whole e-GP Notice from what the import path was given, without anything else it held, or what
 * is wrong with it: the name of the part, then what it must be.
 */
export function readNotice(given: unknown): Read<EgpNotice> {
	const named = readNoticeIdentity(given);
	if ("refusal" in named) return named;
	const { title, link, feedDate, lines, webDate } = given as Record<string, unknown>;
	if (!isName(title)) return { refusal: "title is the project's name" };
	if (!isEgpLink(link)) return { refusal: `link is an https address on ${EGP_DOMAIN}` };
	if (!isDay(feedDate)) return { refusal: `feedDate is ${A_DAY}` };
	if (!isLines(lines)) {
		return {
			refusal:
				"lines is the notice's text, a list of lines, none empty, and of rows, each a list of cells with text in one at least",
		};
	}
	if (webDate !== null && !isDay(webDate)) {
		return { refusal: `webDate is ${A_DAY}, or null` };
	}
	const text = lines.map((line) => (typeof line === "string" ? line : [...line]));
	return { value: { ...named.value, title, link, feedDate, lines: text, webDate } };
}
