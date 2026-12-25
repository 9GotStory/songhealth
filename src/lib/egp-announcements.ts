// From an e-GP Notice to its e-GP Announcement (Feature 020 #681; spec #680 "From notices to
// Announcements"; GLOSSARY.md): the address, title, details and announcement date the importer
// (src/plugins/egp-importer.ts) writes for a notice it is given, and the reading of a notice
// handed to its import path. The module has no runtime import, so astro.config.mjs and node:test
// load it directly.
//
// The module knows one kind of notice, the winner notice (W0), whose Announcement is the result
// stage of its project.

/** The importer plugin's identity, which its stored notices are kept under. */
export const EGP_IMPORTER_PLUGIN = { id: "songhealth-egp-importer", version: "1.0.0" } as const;

/** The Announcement type every e-GP Announcement has, by its term's slug (seed/seed.json). */
export const PROCUREMENT_TYPE = "procurement";

/** The kinds of e-GP Notice the importer takes, with the words that open the title. */
const KINDS = { W0: "ประกาศผู้ชนะการเสนอราคา" } as const;

type NoticeType = keyof typeof KINDS;

/** The method a project's name can end with, which the title leaves out. */
const TRAILING_METHOD = /โดยวิธีเฉพาะเจาะจง$/;

/** The words of the paragraph that links to the original. */
const ORIGINAL_LINK_TEXT = "ดูประกาศต้นฉบับที่ระบบ e-GP";

/** e-GP's own name; a notice's link is on it or on a host under it. */
const EGP_DOMAIN = "gprocurement.go.th";

/**
 * The most digits a project's number may have. EmDash cuts a slug at 80 characters
 * (@emdash-cms/admin 1.1.0 dist/slugify.js `slugify`), so a number of 70 digits or more would put
 * its entry at another address than the one this module names. 30 keeps every address well inside
 * that.
 */
const MAX_PROJECT_DIGITS = 30;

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
	/** The project's number, digits only, `MAX_PROJECT_DIGITS` at most. */
	projectId: string;
	/** The notice's place among its project's notices. */
	seqNo: number;
}

/** One e-GP Notice as it was read from e-GP, which the importer keeps (#680). */
export interface EgpNotice extends NoticeIdentity {
	/** The feed's title: the project's name, with its method at the end. */
	title: string;
	/** The notice's own page on e-GP. */
	link: string;
	/** The feed's date for the notice, a Bangkok day as YYYY-MM-DD. */
	feedDate: string;
	/** The notice's text, a line each. */
	lines: string[];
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

/** What the importer writes for one e-GP Announcement. */
interface EgpAnnouncement {
	/** The slug the entry is made at: its address is /announcements/{slug}, whatever the title. */
	slug: string;
	title: string;
	details: Paragraph[];
	/** The announcement date, the start of its day in Bangkok. */
	announcementAt: string;
}

/** The id a notice is stored under. */
export function noticeId({ type, projectId, seqNo }: NoticeIdentity): string {
	return `${type}-${projectId}-${seqNo}`;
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

/**
 * The slug of the e-GP Announcement a notice belongs to: the result stage of its project, whatever
 * the notice's place among the project's notices.
 */
export function addressOf({ projectId }: NoticeIdentity): string {
	return `egp-${projectId}-result`;
}

/** The e-GP Announcement of a winner notice (#680 "From notices to Announcements"). */
export function egpAnnouncement(notice: EgpNotice): EgpAnnouncement {
	return {
		slug: addressOf(notice),
		title: `${KINDS[notice.type]} ${projectName(notice.title)}`,
		details: [
			...notice.lines.map((line, index) => paragraph(`line-${index}`, line)),
			paragraph("original", ORIGINAL_LINK_TEXT, notice.link),
		],
		announcementAt: startOfBangkokDay(notice.webDate ?? notice.feedDate),
	};
}

const isText = (value: unknown): value is string =>
	typeof value === "string" && value.trim() !== "";

/** Whether `value` is a project's name: text with a letter or a digit beside the method. */
const isName = (value: unknown): value is string =>
	typeof value === "string" && /[\p{L}\p{N}]/u.test(projectName(value));

/** Whether `value` is a day of the calendar, written YYYY-MM-DD, in `FIRST_YEAR` or later. */
function isDay(value: unknown): value is string {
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

/** Whether `value` is a notice's text: one line or more, none empty. */
const isLines = (value: unknown): value is string[] =>
	Array.isArray(value) && value.length > 0 && value.every(isText);

const NOT_AN_OBJECT = "a notice is an object";
const A_DAY = `a day, YYYY-MM-DD, of ${FIRST_YEAR} or later`;

/** What a reading gives: the value read whole, or what is wrong with what was given. */
export type Read<T> = { value: T } | { refusal: string };

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** What is wrong with the parts that name a notice, or nothing. */
function identityRefusal(given: Record<string, unknown>): string | undefined {
	if (typeof given.type !== "string" || !Object.hasOwn(KINDS, given.type)) {
		return `type is one of ${Object.keys(KINDS).join(", ")}`;
	}
	if (
		typeof given.projectId !== "string" ||
		!/^\d+$/.test(given.projectId) ||
		given.projectId.length > MAX_PROJECT_DIGITS
	) {
		return `projectId is the project's number as text, 1 to ${MAX_PROJECT_DIGITS} digits`;
	}
	if (typeof given.seqNo !== "number" || !Number.isInteger(given.seqNo) || given.seqNo < 0) {
		return "seqNo is a whole number, 0 or more";
	}
	return undefined;
}

/**
 * The three parts that name a notice, from what the import path was given to forget, or what is
 * wrong with it: the name of the part, then what it must be.
 */
export function readNoticeIdentity(given: unknown): Read<NoticeIdentity> {
	if (!isRecord(given)) return { refusal: NOT_AN_OBJECT };
	const refusal = identityRefusal(given);
	if (refusal) return { refusal };
	const { type, projectId, seqNo } = given as unknown as NoticeIdentity;
	return { value: { type, projectId, seqNo } };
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
		return { refusal: "lines is the notice's text, one line or more, none empty" };
	}
	if (webDate !== null && !isDay(webDate)) {
		return { refusal: `webDate is ${A_DAY}, or null` };
	}
	return { value: { ...named.value, title, link, feedDate, lines: [...lines], webDate } };
}
