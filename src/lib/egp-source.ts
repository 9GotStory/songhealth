// Reading e-GP (Feature 020 #684; spec #680 "The source"; ADR 0013): the address of a feed
// request, the notices a feed answer lists, a notice's page as its text and the day it went up,
// and the one function that sends a request, to e-GP's host alone. The module has no runtime
// import but its neighbour's, so node:test loads it directly with made-up answers.
//
// What the reading rests on was counted over the office's notices on e-GP, 178 listings and their
// 176 pages (#684):
// - the feed and the pages are Windows-874, and the feed's own declaration is not relied on;
// - a listing's link is http and e-GP answers it with a redirect to the same address on https, so
//   the https address is what is asked and kept;
// - a listing's link says W2 for every notice of a result, so a notice's type is the one the feed
//   was asked for, and its number and sequence number are the link's; a plan's listing has no
//   sequence number, and its description opens with its item's code;
// - every page, the one that says a file is not found among them, names its project in a hidden
//   input, which tells a notice's page from any other page e-GP answers with a 200;
// - a page's text sits in tables inside tables, and the items of a plan are the only rows with
//   text in two cells or more.

import { isDay, readNotice, type EgpNotice } from "./egp-announcements.ts";

/** The one host the application asks (ADR 0013; #684 comment 8071312175, answer 1). */
export const EGP_HOST = "process.gprocurement.go.th";

/** The office's own unit on e-GP, whose notices the feed is asked for (#680 "The source"). */
const OFFICE_UNIT = "210254000007";

/** How long one request may take, its answer's body included. */
const REQUEST_LIMIT_MS = 30_000;

type NoticeType = EgpNotice["type"];

/** The types each day is asked for, in the order the spec lists them (#680 "The source"). */
export const FEED_TYPES: readonly NoticeType[] = [
	"P0",
	"15",
	"B0",
	"D0",
	"W0",
	"D1",
	"W1",
	"D2",
	"W2",
];

/** What e-GP answered with a 200: its media type, empty when it names none, and its bytes. */
export interface Answer {
	type: string;
	body: ArrayBuffer;
}

/** The address of the feed of one type on one day. `anounceType` is e-GP's own spelling. */
export function feedUrl({ type, day }: { type: NoticeType; day: string }): string {
	const date = day.replaceAll("-", "");
	return `https://${EGP_HOST}/EPROCRssFeedWeb/egpannouncerss.xml?deptsubId=${OFFICE_UNIT}&anounceType=${type}&announceDate=${date}`;
}

/** Whether `url` is an address the importer may ask: https on e-GP's one host. */
export function isEgpPage(url: string): boolean {
	if (!URL.canParse(url)) return false;
	const { protocol, host } = new URL(url);
	return protocol === "https:" && host === EGP_HOST;
}

const textOf = ({ body }: Answer): string => new TextDecoder("windows-874").decode(body);

const NAMED_CHARACTERS: Record<string, string> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
	nbsp: " ",
};

/** The character a reference names, or the reference as it stands when it names none. */
function characterOf(reference: string, name: string): string {
	if (!name.startsWith("#")) return NAMED_CHARACTERS[name.toLowerCase()] ?? reference;
	const code = /^#x/i.test(name) ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
	return code <= 0x10ffff ? String.fromCodePoint(code) : reference;
}

/** `markup` without tags as one line: its characters read once, and its space collapsed. */
const plain = (markup: string): string =>
	markup
		.replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, characterOf)
		.replace(/[\s\p{Cc}]+/gu, " ")
		.trim();

/** The text of the first `name` element in a feed's `item`. */
const elementOf = (item: string, name: string): string =>
	plain(new RegExp(`<${name}>([^]*?)</${name}>`).exec(item)?.[1] ?? "");

/** A listing of the feed as a notice without its page, or what is wrong with it. */
function readListing(item: string, type: NoticeType): ReturnType<typeof readNotice> {
	const address = elementOf(item, "link").replace(/^http:/, "https:");
	const query = URL.canParse(address) ? new URL(address).searchParams : new URLSearchParams();
	const isPlan = type === "P0";
	const seqNo = query.get("seqNo") || (isPlan ? "0" : "");
	return readNotice({
		type,
		projectId: query.get("projectId"),
		seqNo: /^\d+$/.test(seqNo) ? Number(seqNo) : undefined,
		...(isPlan ? { item: elementOf(item, "description").split(",")[0]?.trim() } : {}),
		title: elementOf(item, "title"),
		link: address,
		feedDate: elementOf(item, "pubDate"),
		lines: [],
		webDate: null,
	});
}

/**
 * The notices the feed of `type` lists, without their pages' text, and what is wrong with each
 * listing that cannot be read: one that the feed counts in its `countbyday` and that is not found
 * among its items is one of these. Throws when the answer is not a whole feed.
 */
export function readFeed(
	answer: Answer,
	type: NoticeType,
): { notices: EgpNotice[]; unread: string[] } {
	const channel = /<channel>([^]*)<\/channel>/.exec(textOf(answer))?.[1];
	if (channel === undefined) throw new Error("คำตอบของ e-GP ไม่ใช่ฟีดประกาศที่ครบถ้วน");
	const notices: EgpNotice[] = [];
	const unread: string[] = [];
	for (const [, item = ""] of channel.matchAll(/<item>([^]*?)<\/item>/g)) {
		const listing = readListing(item, type);
		if ("refusal" in listing) unread.push(listing.refusal);
		else notices.push(listing.value);
	}
	const found = notices.length + unread.length;
	const counted = Number(/<countbyday>\s*(\d{1,3})\s*</.exec(channel)?.[1] ?? 0);
	for (let n = found; n < counted; n += 1) {
		unread.push(`the feed counts ${counted} listings and has ${found}`);
	}
	return { notices, unread };
}

/** What a page holds that no reader sees: comments, scripts, styles and the window's title. */
const UNSEEN = /<!--[^]*?-->|<(script|style|title)\b[^>]*>[^]*?<\/\1>/gi;

/** A tag that ends a line of text: a line break, or the start or end of a block or a cell. */
const LINE_END = /<\/?(?:br|p|div|table|thead|tbody|tfoot|tr|td|th|li|ul|ol|h[1-6]|hr)\b[^>]*>/gi;

const TAG = /<\/?[a-z!][^>]*>/gi;

/** The end of a form field that e-GP left in one notice's text, without the field's start. */
const FIELD_END = /" type="text" ?\/>/g;

/** A row of a table that holds no row of a table inside it. */
const INNER_ROW = /<tr\b[^>]*>((?:(?!<\/?tr\b)[^])*)<\/tr>/gi;

/** Stands for a row while the lines around it are read. Windows-874 has no such character. */
const ROW_MARK = "\u{E000}";

/**
 * A page's text in its own order: a line for each piece that a block, a cell or a line break
 * parts, and a row for each inner row of a table with text in two cells or more, its empty cells
 * kept. A rule drawn with dashes is no text.
 */
function linesOf(page: string): EgpNotice["lines"] {
	const rows: string[][] = [];
	const marked = page.replace(UNSEEN, "").replace(INNER_ROW, (row: string, inside: string) => {
		const cells = inside
			.split(/<t[dh]\b[^>]*>/i)
			.slice(1)
			.map((cell) => plain(cell.replace(LINE_END, " ").replace(TAG, "")));
		if (cells.filter((cell) => cell !== "").length < 2) return row;
		return `<br>${ROW_MARK}${rows.push(cells) - 1}<br>`;
	});
	return marked
		.replace(/\s+/g, " ")
		.replace(LINE_END, "\n")
		.replace(TAG, "")
		.replace(FIELD_END, "")
		.split("\n")
		.map((line) => (line.startsWith(ROW_MARK) ? rows[Number(line.slice(1))] : plain(line)))
		.filter((line) => typeof line !== "string" || !/^[-\s]*$/.test(line));
}

const THAI_MONTHS = [
	"มกราคม",
	"กุมภาพันธ์",
	"มีนาคม",
	"เมษายน",
	"พฤษภาคม",
	"มิถุนายน",
	"กรกฎาคม",
	"สิงหาคม",
	"กันยายน",
	"ตุลาคม",
	"พฤศจิกายน",
	"ธันวาคม",
];

const WEB_DAY = new RegExp(
	`ประกาศขึ้นเว็บวันที่\\s*(\\d{1,2})\\s*(?:เดือน\\s*)?(${THAI_MONTHS.join("|")})\\s*(?:พ\\.\\s*ศ\\.\\s*)?(\\d{4})`,
);

/** The day a notice's text says it went up on e-GP, or null when it names no day. */
function webDateOf(lines: EgpNotice["lines"]): string | null {
	const text = lines
		.flat()
		.join("\n")
		.replace(/[๐-๙]/g, (digit) => String(digit.charCodeAt(0) - "๐".charCodeAt(0)));
	const [, day = "", month = "", year = ""] = WEB_DAY.exec(text) ?? [];
	const written = [
		String(Number(year) - 543).padStart(4, "0"),
		String(THAI_MONTHS.indexOf(month) + 1).padStart(2, "0"),
		day.padStart(2, "0"),
	].join("-");
	return isDay(written) ? written : null;
}

/** The project a page of e-GP's names in its hidden input. */
function projectOf(page: string): string | undefined {
	const input = /<input\b[^>]*\bid="projectId"[^>]*>/i.exec(page)?.[0];
	return input === undefined ? undefined : /\bvalue="([^"]*)"/i.exec(input)?.[1];
}

/** An error of e-GP's own at the start of a page, which comes with a 200, and its code. */
const EGP_ERROR = /^(E\d+):/;

/** The code of e-GP's error for a notice whose file it no longer has. */
const FILE_NOT_FOUND = "E4514";

/**
 * The text of `notice`'s page and the day it went up on e-GP. A page whose file e-GP no longer
 * has, one without any text, and an answer that is a file and no page give no text. Throws when
 * the page is not the notice's own, as one that says e-GP is out of order, and when it shows
 * another error of e-GP's: neither may take the place of a text the site holds.
 */
export function readPage(
	answer: Answer,
	notice: Pick<EgpNotice, "projectId">,
): Pick<EgpNotice, "lines" | "webDate"> {
	const none = { lines: [], webDate: null };
	if (answer.type !== "" && !/html/i.test(answer.type)) return none;
	const page = textOf(answer);
	if (projectOf(page) !== notice.projectId) {
		throw new Error("หน้าที่ e-GP ส่งกลับมาไม่ใช่หน้าของประกาศนี้");
	}
	const lines = linesOf(page);
	const error = EGP_ERROR.exec(lines.flat()[0] ?? "")?.[1];
	if (error === FILE_NOT_FOUND) return none;
	if (error !== undefined) throw new Error(`e-GP ตอบหน้านี้ด้วยข้อผิดพลาด ${error}`);
	return { lines, webDate: webDateOf(lines) };
}

/** e-GP refused a request for coming too soon: a 429. */
export class Refused extends Error {
	constructor() {
		super("e-GP ขอให้พักการดึงชั่วคราว (รหัส 429)");
		this.name = "Refused";
	}
}

/**
 * Ask e-GP for `url` as `agent`, with `fetch`, and give its answer. It asks no other host and
 * follows no redirect to one. Throws `Refused` for a 429, and an error in plain words for any
 * other answer that is not a 200 or for none.
 */
export async function askEgp(
	fetch: (url: string, init: RequestInit) => Promise<Response>,
	agent: string,
	url: string,
): Promise<Answer> {
	if (!isEgpPage(url)) throw new Error(`the importer asks https://${EGP_HOST} alone`);
	const unreachable = (cause: unknown) => new Error("ติดต่อระบบ e-GP ไม่ได้", { cause });
	const response = await fetch(url, {
		headers: { "User-Agent": agent },
		redirect: "error",
		signal: AbortSignal.timeout(REQUEST_LIMIT_MS),
	}).catch((error: unknown) => {
		throw unreachable(error);
	});
	if (response.status !== 200) {
		await response.body?.cancel();
		if (response.status === 429) throw new Refused();
		throw new Error(`e-GP ตอบกลับด้วยรหัส ${response.status}`);
	}
	const body = await response.arrayBuffer().catch((error: unknown) => {
		throw unreachable(error);
	});
	return { type: response.headers.get("Content-Type") ?? "", body };
}

/** Whether a request's header can carry `value`: printable ASCII alone. */
const isHeaderText = (value: string | undefined): value is string =>
	value !== undefined && /^[\x20-\x7e]+$/.test(value);

/**
 * The User-Agent a request to e-GP names itself with: the site's address, then the office's
 * email, else its telephone number, else its contact page (#684 comment 8071312175, answer 3).
 */
export function userAgent(
	origin: string,
	{ email, telephone }: { email?: string; telephone?: string },
): string {
	const contact = [email, telephone].find(isHeaderText) ?? `${origin}/contact`;
	return `Songhealth (+${origin}; ${contact})`;
}
