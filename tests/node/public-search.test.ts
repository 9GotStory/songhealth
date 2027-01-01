// Search (#63, #125, #600; spec #51 "Search", spec #121 "Public routes", ADR 0002).
//
// - A query is normalised: Unicode NFC, Latin letters lower-cased, zero-width characters
//   (U+200B–U+200D, U+FEFF) removed, whitespace collapsed and trimmed. It needs at least 2
//   characters after that, else it is too short, and it is capped at 100 characters. The query,
//   the group and the page come from the address. Thai and Arabic digits compare as the same
//   (#600).
// - The query splits on whitespace into terms, and an entry matches when every term appears as a
//   substring of at least one of its fields, so Thai matches without word spaces.
// - Results rank by the best tier each term hits (title, then summary, then body), and a tie goes
//   to the newer entry. Each group counts its results, and a page shows a fixed number of them.
//   The MOITs form the group ITA, the last of `08` §7.
// - A MOIT is searched by its title, its summary and the labels of its Evidence: every file and
//   link block's label, in the order its page shows them (src/lib/ita.ts groupEvidence), and
//   nothing else of its blocks. The word MOIT finds every MOIT, and with it a MOIT's number finds
//   that MOIT, before any other result (Product Owner, 2026-12-17: #600 comment 7801213066).
// - A result's snippet is HTML-escaped plain text: the summary, or the text around the match, cut
//   between words, with the terms marked.
// - A search answers the start page, too short, nothing found or results. Any failure becomes the
//   failed state, logged without the query and carrying no detail: a read that answers an error,
//   as EmDash's query functions do, a read that throws, or the matching. The browser suite cannot
//   make the development runtime fail, so this is where the failed state is driven (Product
//   Owner, 2026-10-30: #63 comment 6518347225), and where its words are read.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { format } from "node:util";

import { evidenceLabels, type EvidenceBlock } from "../../src/lib/ita.ts";
import {
	FAILED_WORDS,
	KIND_LABELS,
	SEARCH_GROUPS,
	SEARCH_PAGE_SIZE,
	SNIPPET_LENGTH,
	parseGroup,
	parseQuery,
	parseSearchRequest,
	searchOutcome,
	searchPage,
	type Searchable,
	type SearchKind,
} from "../../src/lib/search-matcher.ts";
import { fileBlock, linkBlock, requirementBlock } from "./ita.helpers.ts";

/** A published entry as the search reads it: its kind, its text by tier, name and list date. */
function entry(
	id: string,
	text: { title: string | string[]; summary?: string | string[]; body?: string | string[] },
	options: { kind?: SearchKind; date?: string | null; name?: string } = {},
): Searchable & { id: string } {
	const list = (value: string | string[] | undefined) =>
		value === undefined ? [] : Array.isArray(value) ? value : [value];
	return {
		id,
		kind: options.kind ?? "news",
		text: { title: list(text.title), summary: list(text.summary), body: list(text.body) },
		listDate: options.date ?? null,
		name: options.name,
	};
}

/** MOIT `number`, with no list date, as src/lib/search.ts reads one. */
function moit(id: string, number: number, text: Parameters<typeof entry>[1]) {
	return entry(id, text, { kind: "moit", name: `MOIT ${number}` });
}

/** The terms of `q`, which must be a query. */
function termsOf(q: string): string[] {
	const query = parseQuery(q);
	assert.equal(query.kind, "terms", `"${q}" is a query`);
	return query.kind === "terms" ? query.terms : [];
}

/** The ids of the entries a search finds for `q` in `group`, in the order it ranks them. */
function found(
	entries: ReadonlyArray<Searchable & { id: string }>,
	q: string,
	group = "all",
): string[] {
	return searchPage(entries, termsOf(q), parseGroup(group), 1).results.map(
		(result) => result.entry.id,
	);
}

describe("parseQuery", () => {
	it("asks nothing when the address carries no query", () => {
		assert.deepEqual(parseQuery(null), { kind: "none" });
	});

	it("rejects a query of fewer than two characters after normalisation as too short, an empty one included", () => {
		assert.deepEqual(parseQuery(""), { kind: "too-short", text: "" });
		assert.deepEqual(parseQuery(" \t\u200B\uFEFF "), { kind: "too-short", text: "" });
		assert.deepEqual(parseQuery("ก"), { kind: "too-short", text: "ก" });
		assert.deepEqual(parseQuery("  a  "), { kind: "too-short", text: "a" });
		assert.deepEqual(
			parseQuery("ก\u200B"),
			{ kind: "too-short", text: "ก" },
			"a zero-width character is not one",
		);
	});

	it("accepts two characters, Thai without spaces included", () => {
		assert.deepEqual(parseQuery("ไข"), { kind: "terms", text: "ไข", terms: ["ไข"] });
		assert.deepEqual(parseQuery("ไข้เลือดออก"), {
			kind: "terms",
			text: "ไข้เลือดออก",
			terms: ["ไข้เลือดออก"],
		});
	});

	it("normalises to NFC, lower-cases Latin letters, drops zero-width characters and splits on whitespace", () => {
		assert.deepEqual(parseQuery("  CAFE\u0301 \u200Bวัคซีน\uFEFF\n\tCOVID-19  "), {
			kind: "terms",
			text: "CAF\u00C9 วัคซีน COVID-19",
			terms: ["caf\u00E9", "วัคซีน", "covid-19"],
		});
	});

	it("keeps each term once", () => {
		assert.deepEqual(termsOf("ข่าว ข่าว สอง"), ["ข่าว", "สอง"]);
	});

	it("reads Thai digits as Arabic ones in the terms, and keeps the query as typed", () => {
		assert.deepEqual(parseQuery("ปี ๐๑๒๓๔๕๖๗๘๙ 0123456789"), {
			kind: "terms",
			text: "ปี ๐๑๒๓๔๕๖๗๘๙ 0123456789",
			terms: ["ปี", "0123456789"],
		});
	});

	it("caps the query at 100 characters", () => {
		const long = "ก".repeat(98) + "ขค" + "งจฉ";
		assert.deepEqual(parseQuery(long), {
			kind: "terms",
			text: "ก".repeat(98) + "ขค",
			terms: ["ก".repeat(98) + "ขค"],
		});
		assert.deepEqual(termsOf(`${"ก".repeat(99)} ขค`), ["ก".repeat(99)]);
		assert.deepEqual(
			termsOf(`\u200B${"ก".repeat(99)}ข`),
			["ก".repeat(99) + "ข"],
			"counted after normalisation",
		);
	});
});

describe("parseSearchRequest", () => {
	it("reads the query, the group and the page from the address", () => {
		const request = parseSearchRequest(
			new URLSearchParams({ q: "วัคซีน", group: "news", page: "3" }),
		);
		assert.deepEqual(request.query, { kind: "terms", text: "วัคซีน", terms: ["วัคซีน"] });
		assert.equal(request.group.id, "news");
		assert.equal(request.page, 3);
	});

	it("reads a group or page that is not one as ทุกประเภท and the first page", () => {
		const request = parseSearchRequest(new URLSearchParams({ group: "ข่าว", page: "0" }));
		assert.deepEqual(request.query, { kind: "none" });
		assert.equal(request.group.id, "all");
		assert.equal(request.page, 1);
	});
});

describe("searchPage matching", () => {
	const dengue = entry("dengue", {
		title: "รณรงค์ป้องกันโรคไข้เลือดออกในชุมชน",
		summary: "อสม.ร่วมกำจัดแหล่งเพาะพันธุ์ยุงลาย",
		body: "เจ้าหน้าที่ รพ.สต.บ้านกลาง ลงพื้นที่ตำบลสอง",
	});
	const vaccine = entry("vaccine", {
		title: "Influenza Vaccine สำหรับผู้สูงอายุ",
		body: "ฉีดวัคซีนไข้หวัดใหญ่ฟรีที่โรงพยาบาลสอง",
	});
	const all = [dengue, vaccine];

	it("finds a Thai substring of a title, a summary or a body without word spaces", () => {
		assert.deepEqual(found(all, "ไข้เลือด"), ["dengue"], "part of a word in the title");
		assert.deepEqual(found(all, "เพาะพันธุ์ยุง"), ["dengue"], "in the summary");
		assert.deepEqual(found(all, "บ้านกลาง"), ["dengue"], "in the body");
		assert.deepEqual(found(all, "ไข้หวัด"), ["vaccine"]);
		assert.deepEqual(found(all, "มาลาเรีย"), []);
	});

	it("matches Latin text in any case", () => {
		assert.deepEqual(found(all, "influenza"), ["vaccine"]);
		assert.deepEqual(found(all, "VACCINE"), ["vaccine"]);
		assert.deepEqual(found(all, "vAcCiNe สูงอายุ"), ["vaccine"]);
	});

	it("matches content stored in NFD or with zero-width characters", () => {
		const stored = [
			entry("nfd", { title: "Cafe\u0301 สุขภาพ" }),
			entry("zero-width", { title: "วัค\u200Bซีน\uFEFFเด็ก" }),
		];
		assert.deepEqual(found(stored, "caf\u00E9"), ["nfd"]);
		assert.deepEqual(found(stored, "วัคซีนเด็ก"), ["zero-width"]);
	});

	it("finds the same results in the same order for Thai and Arabic digits, whichever the text writes", () => {
		const entries = [
			entry("arabic-body", { title: "แผน", body: "ปีงบประมาณ 2569" }),
			entry("thai-title", { title: "ประกาศปี ๒๕๖๙" }, { date: "2026-01-01T03:00:00Z" }),
			entry("arabic-title", { title: "ประกาศปี 2569" }, { date: "2026-02-01T03:00:00Z" }),
			entry("thai-summary", { title: "แผน", summary: "ปีงบประมาณ ๒๕๖๙" }),
			entry("other-year", { title: "ประกาศปี ๒๕๖๘ และ 2567" }),
		];
		const expected = ["arabic-title", "thai-title", "thai-summary", "arabic-body"];
		assert.deepEqual(found(entries, "2569"), expected);
		assert.deepEqual(found(entries, "๒๕๖๙"), expected);
		assert.deepEqual(found(entries, "๒๕69"), expected, "both in one number");
	});

	it("matches an entry only when every term appears in one of its fields", () => {
		assert.deepEqual(found(all, "ไข้ สอง"), ["dengue", "vaccine"], "both have both");
		assert.deepEqual(found(all, "ไข้เลือดออก สอง"), ["dengue"], "terms in different fields");
		assert.deepEqual(found(all, "ไข้เลือดออก วัคซีน"), [], "no entry has both");
	});
});

describe("searchPage ranking", () => {
	it("ranks a title hit above a summary hit above a body hit, whatever their dates", () => {
		const entries = [
			entry(
				"body",
				{ title: "ประกาศ", body: "ตรวจคัดกรองเบาหวาน" },
				{ date: "2026-10-20T03:00:00Z" },
			),
			entry(
				"summary",
				{ title: "ข่าว", summary: "คัดกรองเบาหวาน" },
				{ date: "2026-09-01T03:00:00Z" },
			),
			entry("title", { title: "คัดกรองเบาหวานฟรี" }, { date: "2025-01-01T03:00:00Z" }),
		];
		assert.deepEqual(found(entries, "เบาหวาน"), ["title", "summary", "body"]);
	});

	it("scores each term by the best tier it hits", () => {
		const entries = [
			entry("summary-only", { title: "ข่าว", summary: "เบาหวาน ความดัน" }),
			entry("title-and-body", { title: "เบาหวาน", body: "ความดัน" }),
			entry("title-twice", { title: "เบาหวาน ความดัน", body: "เบาหวาน ความดัน" }),
		];
		assert.deepEqual(found(entries, "ความดัน เบาหวาน"), [
			"title-twice",
			"title-and-body",
			"summary-only",
		]);
	});

	it("gives a tie to the newer entry, and to the order given when neither is newer", () => {
		const entries = [
			entry("undated", { title: "วัคซีน" }),
			entry("older", { title: "วัคซีน" }, { date: "2026-01-01T03:00:00Z" }),
			entry("newer", { title: "วัคซีน" }, { date: "2026-10-01T03:00:00Z" }),
			entry("undated-too", { title: "วัคซีน" }, { date: null }),
			entry("same-day", { title: "วัคซีน" }, { date: "2026-10-01T03:00:00Z" }),
		];
		assert.deepEqual(found(entries, "วัคซีน"), [
			"newer",
			"same-day",
			"older",
			"undated",
			"undated-too",
		]);
	});
});

describe("a MOIT by the number its result shows (#600)", () => {
	// In the ITA pages' order, as src/lib/search.ts hands them over: the newest year first, then by
	// number. The older MOIT 5 holds both terms in its title, and only the order given puts it
	// second.
	const moits = [
		moit("2570-1", 1, { title: "การเผยแพร่ข้อมูล", summary: "กรอบแนวทาง" }),
		moit("2570-5", 5, { title: "แผนการจัดซื้อ", body: "1.1 บันทึกข้อความ" }),
		moit("2570-15", 15, { title: "ชมรมจริยธรรม", body: "1.5 แผนของชมรม" }),
		moit("2569-5", 5, { title: "การจัดซื้อตาม MOIT 5", summary: "รายงานผล" }),
		moit("2569-15", 15, { title: "ชมรมจริยธรรม", body: "1.4 รายงาน" }),
	];
	const news = entry(
		"news",
		{ title: "เผยแพร่ผล MOIT 5 และ MOIT 15", summary: "MOIT 5" },
		{ date: "2026-12-01T03:00:00Z" },
	);
	const all = [news, ...moits];

	it("finds a MOIT by its title, its summary or its Evidence labels as it did", () => {
		assert.deepEqual(found(all, "จัดซื้อ"), ["2570-5", "2569-5"], "a title");
		assert.deepEqual(found(all, "กรอบแนวทาง"), ["2570-1"], "a summary");
		assert.deepEqual(found(all, "รายงาน"), ["2569-5", "2569-15"], "a summary, then a label");
	});

	it("finds none by a number without the word MOIT", () => {
		assert.deepEqual(found(all, "15"), ["news"]);
		assert.deepEqual(found(all, "จัดซื้อ 5"), ["2569-5"], "the one whose title holds the 5");
	});

	it("lists each year's MOIT of that number first, in the order given, whatever else holds the words", () => {
		const expected = ["2570-5", "2569-5", "news", "2570-15"];
		assert.deepEqual(found(all, "MOIT 5"), expected);
		assert.deepEqual(found(all, "moit 5"), expected, "in lower case");
		assert.deepEqual(found(all, "MOIT ๕"), expected, "with a Thai digit");
	});

	it("takes the number whole", () => {
		assert.deepEqual(found(all, "MOIT 15"), ["2570-15", "2569-15", "news"]);
		assert.deepEqual(found(moits, "MOIT 1"), ["2570-1", "2570-5", "2570-15", "2569-15"]);
		assert.deepEqual(found(moits, "MOIT 22"), []);
	});

	it("finds every MOIT by the word MOIT alone, and narrows them by any other word", () => {
		assert.deepEqual(
			found(moits, "MOIT"),
			moits.map(({ id }) => id),
		);
		assert.deepEqual(found(moits, "moit แผน"), ["2570-5", "2570-15"], "a title, then a label");
		assert.deepEqual(found(moits, "MOIT 5 รายงาน"), ["2569-5"], "every term still has to match");
		assert.deepEqual(found(moits, "MOI"), ["2569-5"], "part of the word is not the word");
	});

	it("counts the word MOIT as a title hit, so a dated title that holds it comes before in a tie", () => {
		const plan = entry(
			"plan",
			{ title: "ประกาศผล MOIT", summary: "แผน" },
			{ date: "2026-12-01T03:00:00Z" },
		);
		assert.deepEqual(
			found([plan, ...moits], "MOIT แผน"),
			["2570-5", "plan", "2570-15"],
			"two title hits, a title and a summary hit, a title and a label hit",
		);
		assert.deepEqual(found([...moits, plan], "MOIT"), ["plan", ...moits.map(({ id }) => id)]);
	});

	it("shows the MOIT's summary, else its first Evidence label, without marking its number", () => {
		const snippets = (q: string, ...entries: typeof moits) =>
			searchPage(entries, termsOf(q), parseGroup("ita"), 1).results.map(({ snippet }) => snippet);
		const summary = "แผนจัดซื้อ ปีงบประมาณ 2565 ของ MOIT 5";
		const body = ["1.1 บันทึก", "1.5 ฟอร์มเผยแพร่"];
		const summarised = moit("summarised", 5, { title: "การจัดซื้อ", summary, body });
		const labelled = moit("labelled", 5, { title: "การจัดซื้อ", summary: "", body });
		assert.deepEqual(snippets("MOIT 5", summarised, labelled), [summary, "1.1 บันทึก"]);
		assert.deepEqual(
			snippets("MOIT 5 ฟอร์ม", summarised),
			["1.5 <mark>ฟอร์ม</mark>เผยแพร่"],
			"another word is marked where it is found",
		);
		const other = moit("other", 15, { title: "ชมรม", body });
		assert.deepEqual(
			snippets("MOIT 5", other),
			["1.<mark>5</mark> ฟอร์มเผยแพร่"],
			"a 5 that is not the MOIT's number is marked",
		);
	});
});

describe("search groups", () => {
	it("offers ทุกประเภท and the groups of `08` §7, ITA last, in order", () => {
		assert.deepEqual(
			SEARCH_GROUPS.map(({ label }) => label),
			[
				"ทุกประเภท",
				"ข่าวสาร",
				"บริการประชาชน",
				"ข้อมูลสุขภาพ",
				"หน่วยบริการ",
				"เอกสาร",
				"เกี่ยวกับเรา",
				"ITA",
			],
		);
	});

	it("reads a known group from the address, and any other value as ทุกประเภท", () => {
		assert.equal(parseGroup("news").id, "news");
		assert.equal(parseGroup("health-services").id, "health-services");
		assert.equal(parseGroup("ita").id, "ita");
		for (const other of [null, "", "NEWS", "toString"]) {
			assert.equal(parseGroup(other).id, "all", `${other}`);
		}
	});

	const kinds: SearchKind[] = [
		"news",
		"activity",
		"announcement",
		"service",
		"health_service",
		"health_content",
		"health_report",
		"document",
		"page",
		"moit",
	];
	const everyKind = kinds.map((kind) => entry(kind, { title: `สอง ${kind}` }, { kind }));
	const groupOf = (group: string) => found(everyKind, "สอง", group);

	it("names each kind in Thai", () => {
		assert.deepEqual(
			kinds.map((kind) => KIND_LABELS[kind]),
			[
				"ข่าว",
				"กิจกรรม",
				"ประกาศ",
				"บริการประชาชน",
				"หน่วยบริการสุขภาพ",
				"ความรู้สุขภาพ",
				"รายงานสุขภาพ",
				"เอกสารเผยแพร่",
				"หน้าข้อมูล",
				"ตัวชี้วัด MOIT",
			],
		);
	});

	it("narrows the results to the kinds of the chosen group", () => {
		assert.deepEqual(groupOf("all"), kinds);
		assert.deepEqual(groupOf("news"), ["news", "activity", "announcement"]);
		assert.deepEqual(groupOf("services"), ["service"]);
		assert.deepEqual(groupOf("health"), ["health_content", "health_report"]);
		assert.deepEqual(groupOf("health-services"), ["health_service"]);
		assert.deepEqual(groupOf("documents"), ["document"]);
		assert.deepEqual(groupOf("about"), ["page"]);
		assert.deepEqual(groupOf("ita"), ["moit"]);
	});

	it("counts the results of every group, whichever group is chosen", () => {
		const entries = [
			...everyKind,
			entry("more-news", { title: "สอง" }),
			entry("other", { title: "หนึ่ง" }),
		];
		const expected = {
			all: 11,
			news: 4,
			services: 1,
			health: 2,
			"health-services": 1,
			documents: 1,
			about: 1,
			ita: 1,
		};
		assert.deepEqual(searchPage(entries, ["สอง"], parseGroup("all"), 1).counts, expected);
		assert.deepEqual(searchPage(entries, ["สอง"], parseGroup("documents"), 1).counts, expected);
	});
});

describe("evidenceLabels", () => {
	it("are the labels of a MOIT's file and link blocks, in the order its page shows them: before any Requirement, then each card's own and its sub-Requirements'", () => {
		assert.deepEqual(
			evidenceLabels([
				fileBlock("คู่มือการประเมิน", "manual.pdf"),
				requirementBlock("0.1", "ข้อย่อยที่มาก่อนข้อหลัก"),
				linkBlock("ประกาศของกระทรวง", "https://www.moph.go.th/"),
				requirementBlock("1", "ข้อมูลพื้นฐาน"),
				linkBlock("1.1 ข้อมูลผู้บริหาร", "/about/leadership", { current: true }),
				requirementBlock("1.2", "นโยบายของผู้บริหาร"),
				fileBlock("1.2 ฟอร์มเผยแพร่", "form.pdf", { round: "รอบ 6 เดือน" }),
				requirementBlock("1.2.1", "นโยบายรอบ 12 เดือน"),
				fileBlock("1.2.1 ฟอร์มเผยแพร่", "form.pdf", { round: "รอบ 12 เดือน" }),
				requirementBlock("2", "ข้อที่ยังไม่มีหลักฐาน"),
			]),
			[
				"คู่มือการประเมิน",
				"ประกาศของกระทรวง",
				"1.1 ข้อมูลผู้บริหาร",
				"1.2 ฟอร์มเผยแพร่",
				"1.2.1 ฟอร์มเผยแพร่",
			],
		);
	});

	it("leave out the Requirements, a file's name and note, a link's address, the Round and a block of another type", () => {
		const retired = { _type: "ita_retired_note", label: "บันทึกชนิดที่เลิกใช้" } as unknown;
		assert.deepEqual(
			evidenceLabels([
				requirementBlock("1", "คำสั่ง / ประกาศ ที่ระบุกรอบแนวทาง"),
				retired as EvidenceBlock,
				fileBlock("1.1 คำสั่ง", "คำสั่งแต่งตั้ง-2570.pdf", {
					round: "รอบ 6 เดือน",
					note: "ต.ค. 2569",
				}),
				linkBlock("1.2 ข้อมูลการติดต่อ", "/contact"),
			]),
			["1.1 คำสั่ง", "1.2 ข้อมูลการติดต่อ"],
		);
	});

	it("are none for a MOIT without Evidence blocks", () => {
		for (const blocks of [[], null, undefined, [requirementBlock("1", "ข้อที่ยังไม่มีหลักฐาน")]]) {
			assert.deepEqual(evidenceLabels(blocks), []);
		}
	});
});

describe("search pages", () => {
	const all = parseGroup("all");
	const many = Array.from({ length: SEARCH_PAGE_SIZE * 2 + 1 }, (_, index) =>
		entry(
			`n${index}`,
			{ title: "วัคซีน" },
			{ date: new Date(Date.UTC(2026, 0, 100 - index)).toISOString() },
		),
	);
	const ids = (page: number) =>
		searchPage(many, ["วัคซีน"], all, page).results.map((result) => result.entry.id);

	it("shows a fixed number of results to a page, and says whether a further page follows", () => {
		assert.equal(SEARCH_PAGE_SIZE, 20);
		assert.deepEqual(
			ids(1),
			many.slice(0, 20).map((e) => e.id),
		);
		assert.deepEqual(
			ids(2),
			many.slice(20, 40).map((e) => e.id),
		);
		assert.deepEqual(ids(3), ["n40"]);
		assert.equal(searchPage(many, ["วัคซีน"], all, 2).hasMore, true);
		assert.equal(searchPage(many, ["วัคซีน"], all, 3).hasMore, false);
	});

	it("shows no results on a page past the last, while still counting them", () => {
		const past = searchPage(many, ["วัคซีน"], all, 4);
		assert.deepEqual(past.results, []);
		assert.equal(past.hasMore, false);
		assert.equal(past.counts.all, 41);
	});
});

describe("search snippets", () => {
	/** The snippet of the one entry a search for `q` finds. */
	function snippet(text: Parameters<typeof entry>[1], q: string): string {
		const { results } = searchPage([entry("one", text)], termsOf(q), parseGroup("all"), 1);
		assert.equal(results.length, 1, `"${q}" finds the entry`);
		return results[0].snippet;
	}

	it("shows the summary when the title alone matches, else the start of the body, else nothing", () => {
		const title = "วัคซีนไข้หวัดใหญ่";
		assert.equal(
			snippet({ title, summary: "ฉีดฟรีสำหรับผู้สูงอายุ", body: "ที่โรงพยาบาลสอง" }, "วัคซีน"),
			"ฉีดฟรีสำหรับผู้สูงอายุ",
		);
		assert.equal(snippet({ title, body: ["", "ที่โรงพยาบาลสอง"] }, "วัคซีน"), "ที่โรงพยาบาลสอง");
		assert.equal(snippet({ title }, "วัคซีน"), "");
	});

	it("marks the terms in the summary, or in the body when only the body matches", () => {
		assert.equal(
			snippet({ title: "ข่าว", summary: "รณรงค์ป้องกันไข้เลือดออก" }, "ไข้เลือด"),
			"รณรงค์ป้องกัน<mark>ไข้เลือด</mark>ออก",
		);
		assert.equal(
			snippet({ title: "ข่าว", summary: "ประชาสัมพันธ์", body: "ลงพื้นที่บ้านกลาง" }, "บ้านกลาง"),
			"ลงพื้นที่<mark>บ้านกลาง</mark>",
		);
	});

	it("marks every term as the text writes it, in NFC with zero-width characters removed", () => {
		assert.equal(
			snippet({ title: "ข่าว", body: "Influenza  vaccine\n ฟรี" }, "VACCINE influenza"),
			"<mark>Influenza</mark> <mark>vaccine</mark> ฟรี",
		);
		assert.equal(
			snippet({ title: "ข่าว", summary: "Cafe\u0301\u200B สุขภาพ" }, "caf\u00E9"),
			"<mark>Caf\u00E9</mark> สุขภาพ",
		);
		assert.equal(
			snippet({ title: "ข่าว", summary: "ตรวจสุขภาพประจำปี" }, "สุขภาพ ขภาพประจำ"),
			"ตรวจ<mark>สุขภาพประจำ</mark>ปี",
			"overlapping terms make one mark",
		);
	});

	it("marks a number as the text writes it, whichever digits the query has", () => {
		const summary = "แผนปี ๒๕๖๙ และ 2569";
		const marked = "แผนปี <mark>๒๕๖๙</mark> และ <mark>2569</mark>";
		assert.equal(snippet({ title: "แผน", summary }, "2569"), marked);
		assert.equal(snippet({ title: "แผน", summary }, "๒๕๖๙"), marked);
		const around = "ประกาศสำนักงานสาธารณสุขอำเภอสอง".repeat(10);
		const cut = snippet({ title: "แผน", body: `${around} ๒๕๖๙ ${around}` }, "2569");
		assert.match(cut, /^….+ <mark>๒๕๖๙<\/mark> .+…$/, "in a text that is cut");
	});

	it("never splits a character from its vowel or tone mark", () => {
		assert.equal(
			snippet({ title: "ข่าว", summary: "ปู่ย่าตายาย" }, "ปู"),
			"<mark>ปู่</mark>ย่าตายาย",
		);
	});

	it("escapes the text as HTML, marks included", () => {
		assert.equal(
			snippet({ title: "ข่าว", summary: `<script>alert("x")</script> & 'ok'` }, "alert"),
			"&lt;script&gt;<mark>alert</mark>(&quot;x&quot;)&lt;/script&gt; &amp; &#39;ok&#39;",
		);
		assert.equal(
			snippet({ title: "ข่าว", summary: "a <b> tag" }, "<b>"),
			"a <mark>&lt;b&gt;</mark> tag",
		);
	});

	it("cuts a long text around the first match, between words, and marks the cuts", () => {
		const before =
			"สำนักงานสาธารณสุขอำเภอสองร่วมกับโรงพยาบาลส่งเสริมสุขภาพตำบลจัดกิจกรรมรณรงค์".repeat(3);
		const after =
			"ผู้สนใจสามารถยื่นใบสมัครได้ที่สำนักงานในวันและเวลาราชการพร้อมสำเนาบัตรประชาชน".repeat(3);
		const body = `${before}ฉีดวัคซีนป้องกันโรคหัด${after}`;
		const cut = snippet({ title: "ข่าว", body }, "วัคซีน");
		assert.ok(cut.startsWith("…") && cut.endsWith("…"), cut);
		const kept = cut.slice(1, -1).replace(/<\/?mark>/g, "");
		assert.ok(kept.length <= SNIPPET_LENGTH, `at most ${SNIPPET_LENGTH} characters: ${cut}`);
		const start = body.indexOf(kept);
		assert.ok(start > 0, `a part of the body: ${cut}`);
		const words = [...new Intl.Segmenter("th", { granularity: "word" }).segment(body)];
		for (const at of [start, start + kept.length]) {
			assert.ok(
				words.some(({ index }) => index === at),
				`the cuts fall between words: ${cut}`,
			);
		}
		assert.ok(cut.includes("<mark>วัคซีน</mark>"), cut);
		const lead = kept.indexOf("วัคซีน");
		assert.ok(lead >= 20 && lead <= 80, `some text before the match: ${cut}`);
	});

	it("cuts inside a word too long for the snippet, between characters", () => {
		const address = `https://example.org/${"a".repeat(300)}`;
		const cut = snippet({ title: "วัคซีน", body: address }, "วัคซีน");
		assert.equal(cut, `${address.slice(0, SNIPPET_LENGTH)}…`, "the start of a long word");
		const inside = snippet({ title: "ข่าว", body: `${address}วัคซีน${address}` }, "วัคซีน");
		assert.ok(inside.includes("<mark>วัคซีน</mark>"), inside);
		const kept = inside.slice(1, -1).replace(/<\/?mark>/g, "");
		assert.ok(kept.length <= SNIPPET_LENGTH, `at most ${SNIPPET_LENGTH} characters: ${inside}`);
	});
});

describe("searchOutcome", () => {
	const entries = [entry("dengue", { title: "ไข้เลือดออก" })];
	type Entry = (typeof entries)[number];
	const request = (q?: string) =>
		parseSearchRequest(new URLSearchParams(q === undefined ? {} : { q }));
	const answering =
		(...reads: Array<{ entries: Entry[]; error?: unknown }>) =>
		() =>
			Promise.resolve(reads);

	it("answers the start page without a query, and too short below two characters, without reading", async () => {
		let reads = 0;
		const counting = () => {
			reads += 1;
			return Promise.resolve([{ entries }]);
		};
		assert.equal((await searchOutcome(request(), counting)).state, "start");
		assert.equal((await searchOutcome(request("ก"), counting)).state, "too-short");
		assert.equal(reads, 0, "nothing is read");
	});

	it("answers nothing found, or one page of results over every collection read", async () => {
		const read = answering(
			{ entries },
			{ entries: [entry("vaccine", { title: "วัคซีนไข้หวัด" })] },
		);
		assert.equal((await searchOutcome(request("มาลาเรีย"), read)).state, "nothing");
		const outcome = await searchOutcome(request("ไข้"), read);
		assert.equal(outcome.state, "found");
		if (outcome.state === "found") {
			assert.deepEqual(
				outcome.found.results.map((result) => result.entry.id),
				["dengue", "vaccine"],
			);
		}
	});

	it("fails the whole search when a collection's read answers an error, rather than show the rest", async (t) => {
		const logged = t.mock.method(console, "error", () => {});
		const query = "ประวัติผู้ป่วย ไข้";
		const outcome = await searchOutcome(
			request(query),
			answering(
				{ entries },
				{ entries: [], error: new Error('relation "ec_news" does not exist') },
			),
		);
		assert.deepEqual(outcome, { ...request(query), state: "failed" }, "no detail in the outcome");
		assert.equal(logged.mock.callCount(), 1, "the failure is logged");
		const line = format(...logged.mock.calls[0].arguments);
		assert.match(line, /ec_news/, "the log keeps the error");
		assert.ok(!line.includes("ประวัติผู้ป่วย"), `the log leaves the query out: ${line}`);
	});

	it("says a failed search in words that neither apologise nor show a detail", () => {
		assert.deepEqual(FAILED_WORDS, {
			message: "ระบบค้นหาขัดข้องชั่วคราว",
			hint: "กรุณาลองใหม่อีกครั้งในภายหลัง หรือเลือกดูข้อมูลจากหมวดต่อไปนี้",
		});
		const page = readFileSync(new URL("../../src/pages/search.astro", import.meta.url), "utf8");
		// No browser suite can make a search fail, so the page's own lines are read.
		assert.match(
			page,
			/outcome\.state === "failed"\) Astro\.response\.status = 500;/,
			"a failed search answers 500",
		);
		assert.match(
			page,
			/outcome\.state === "failed"\s*\? FAILED_WORDS/,
			"/search says these words when a search failed",
		);
		assert.ok(!page.includes("ขออภัย"), "no state of /search says ขออภัย");
	});

	it("fails the search when a read throws", async (t) => {
		const logged = t.mock.method(console, "error", () => {});
		const outcome = await searchOutcome(request("ประวัติผู้ป่วย"), () =>
			Promise.reject(new Error("connect ECONNREFUSED 10.0.0.5:5432")),
		);
		assert.deepEqual(outcome, { ...request("ประวัติผู้ป่วย"), state: "failed" });
		const line = format(...logged.mock.calls[0].arguments);
		assert.ok(!line.includes("ประวัติผู้ป่วย"), `the log leaves the query out: ${line}`);
	});

	it("fails the search when matching fails", async (t) => {
		const logged = t.mock.method(console, "error", () => {});
		const broken = {
			id: "broken",
			kind: "news" as const,
			get text(): Searchable["text"] {
				throw new TypeError("an entry the search cannot read");
			},
		};
		const outcome = await searchOutcome(request("ข่าว"), () =>
			Promise.resolve([{ entries: [broken] }]),
		);
		assert.equal(outcome.state, "failed");
		assert.equal(logged.mock.callCount(), 1, "the failure is logged");
	});
});
