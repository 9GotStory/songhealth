// Reading e-GP (Feature 020 #684; spec #680 "The source"): the address of a feed request, the
// notices a feed answer lists, a notice's page as lines and rows with the day it went up, and the
// one request function, which reaches e-GP's host alone.
//
// Every answer here is made up (egp-source.helpers.ts), and no test asks e-GP for anything.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	EGP_HOST,
	FEED_TYPES,
	Refused,
	askEgp,
	feedUrl,
	readFeed,
	readPage,
	userAgent,
} from "../../src/lib/egp-source.ts";
import {
	GONE_CONTENT,
	WINNER_LINES,
	answer,
	feedAnswer,
	feedItem,
	feedLink,
	feedText,
	pageLink,
	pageText,
	planContent,
	winnerContent,
} from "./egp-source.helpers.ts";
import { winnerNotice } from "./egp-notices.helpers.ts";

const PROJECT = "99010000001";
const PLAN = "M99080000001";

/** A notice of the made-up project, or of the made-up plan, as the feed's reader hands it on. */
const winner = winnerNotice({ link: pageLink(PROJECT, 1), lines: [], webDate: null });

describe("the feed's address", () => {
	it("asks e-GP's host for one type on one day, of the office's own unit", () => {
		assert.equal(
			feedUrl({ type: "W0", day: "2031-03-04" }),
			"https://process.gprocurement.go.th/EPROCRssFeedWeb/egpannouncerss.xml" +
				"?deptsubId=210254000007&anounceType=W0&announceDate=20310304",
		);
	});

	it("is asked for the nine types, in the spec's order", () => {
		assert.deepEqual(FEED_TYPES, ["P0", "15", "B0", "D0", "W0", "D1", "W1", "D2", "W2"]);
	});
});

describe("a feed answer", () => {
	it("lists a notice with its project and sequence number from its link, its type from the feed asked, its title and its day", () => {
		const read = readFeed(feedAnswer(feedItem({ link: feedLink(PROJECT, 3) })), "W1");
		assert.deepEqual(read, {
			notices: [
				{
					type: "W1",
					projectId: PROJECT,
					seqNo: 3,
					title: "ซื้อเครื่องพิมพ์ตัวอย่าง โดยวิธีเฉพาะเจาะจง",
					link: pageLink(PROJECT, 3),
					feedDate: "2031-03-04",
					lines: [],
					webDate: null,
				},
			],
			unread: [],
		});
	});

	for (const declared of ["UTF-8", "ISO-8859-1", "Windows-874"]) {
		it(`is read as Windows-874 when it declares ${declared}`, () => {
			const { notices } = readFeed(answer(feedText([feedItem()], declared), "text/xml"), "W0");
			assert.equal(notices[0]?.title, "ซื้อเครื่องพิมพ์ตัวอย่าง โดยวิธีเฉพาะเจาะจง");
		});
	}

	it("lists a plan once for each of its items, with the item's code from the description and no sequence number", () => {
		const items = ["P99080000011", "P99080000012"].map((code) =>
			feedItem({
				title: `แผน ${code}`,
				link: feedLink(PLAN, ""),
				description: `${code}, ' ', ประกาศแผน`,
			}),
		);
		const { notices, unread } = readFeed(feedAnswer(...items), "P0");
		assert.deepEqual(unread, []);
		assert.deepEqual(
			notices.map(({ type, projectId, seqNo, item, link }) => [type, projectId, seqNo, item, link]),
			[
				["P0", PLAN, 0, "P99080000011", pageLink(PLAN, "")],
				["P0", PLAN, 0, "P99080000012", pageLink(PLAN, "")],
			],
		);
	});

	it("lists nothing on a day without a notice", () => {
		assert.deepEqual(readFeed(feedAnswer(), "W0"), { notices: [], unread: [] });
	});

	it("reads the characters its title escapes once, an escaped entity staying as it was written", () => {
		const title = "ซื้อ &quot;ก&quot; &lt;ข&gt; &#3588;&#x0E07; &amp;lt; จำนวน&nbsp;๒ &unknown;";
		const { notices } = readFeed(feedAnswer(feedItem({ title })), "W0");
		assert.equal(notices[0]?.title, 'ซื้อ "ก" <ข> คง &lt; จำนวน ๒ &unknown;');
	});

	it("keeps the notices it can read and says which listing it cannot, and why", () => {
		const { notices, unread } = readFeed(
			feedAnswer(
				feedItem({ link: feedLink(PROJECT, "") }),
				feedItem({ link: feedLink("99A", 1) }),
				feedItem({ link: "ไม่ใช่ลิงก์" }),
				feedItem({ pubDate: "" }),
				feedItem({ link: feedLink("99010000002", 1) }),
			),
			"W0",
		);
		assert.deepEqual(
			notices.map(({ projectId }) => projectId),
			["99010000002"],
		);
		assert.deepEqual(
			unread.map((reason) => reason.split(" ")[0]),
			["seqNo", "projectId", "projectId", "feedDate"],
		);
	});

	it("says which listings its own count has and it cannot find, such as one whose end is missing", () => {
		const text = feedText([feedItem(), feedItem({ link: feedLink("99010000002", 1) })]);
		const { notices, unread } = readFeed(answer(text.replace("</item>", ""), "text/xml"), "W0");
		assert.equal(notices.length, 1);
		assert.deepEqual(unread, ["the feed counts 2 listings and has 1"]);
		const garbled = feedText([feedItem()]).replace("<countbyday>1<", "<countbyday>99999999<");
		assert.deepEqual(readFeed(answer(garbled, "text/xml"), "W0").unread, []);
	});

	it("is refused when it is not a whole feed: a page in its place, or a feed cut short", () => {
		const whole = feedText([feedItem()]);
		for (const text of [
			"<html><body>ปิดปรับปรุงระบบ</body></html>",
			"",
			whole.slice(0, whole.indexOf("</channel>")),
		]) {
			assert.throws(() => readFeed(answer(text), "W0"), /ไม่ใช่ฟีดประกาศที่ครบถ้วน/);
		}
	});
});

describe("a notice's page", () => {
	const read = (content: string, notice = winner) =>
		readPage(answer(pageText(notice.projectId, content)), notice);

	it("is its text as lines in the page's order, without its script, its title, its empty cells or its rule of dashes", () => {
		assert.deepEqual(read(winnerContent()).lines, WINNER_LINES);
	});

	for (const [words, webLine, day] of [
		["in Thai numerals without พ.ศ.", "ประกาศขึ้นเว็บวันที่ ๑๑ มีนาคม ๒๕๗๔ โดย ก", "2031-03-11"],
		["in Thai numerals with พ.ศ.", "ประกาศขึ้นเว็บวันที่ ๑ ธันวาคม พ.ศ. ๒๕๗๓ โดย ก", "2030-12-01"],
		["with เดือน before the month", "ประกาศขึ้นเว็บวันที่ ๙ เดือน มกราคม พ.ศ.๒๕๗๔", "2031-01-09"],
		["in Arabic numerals", "ประกาศขึ้นเว็บวันที่ 28 กุมภาพันธ์ 2574 โดย ก", "2031-02-28"],
		["that is no day of the calendar", "ประกาศขึ้นเว็บวันที่ ๓๑ เมษายน ๒๕๗๔", null],
		["without its day", "ประกาศขึ้นเว็บวันที่ มีนาคม ๒๕๗๔", null],
	] as const) {
		it(`gives the day it went up on e-GP ${words} as ${day}`, () => {
			assert.equal(read(winnerContent(webLine)).webDate, day);
		});
	}

	it("gives no day when it does not say when it went up, though it says when it was signed", () => {
		const page = read(winnerContent("เอกสารนี้พิมพ์จากระบบ"));
		assert.equal(page.webDate, null);
		assert.ok(page.lines.includes("ประกาศ ณ วันที่ ๔ มีนาคม พ.ศ. ๒๕๗๔"));
	});

	it("loses the end of a form field that e-GP left in its text, and keeps the words around it", () => {
		const left =
			'<p>เรื่อง <span>ยกเลิกประกาศ</span>" type="text"/> ตัวอย่าง</p><p>" type="text" /></p>';
		assert.deepEqual(read(left).lines, ["เรื่อง ยกเลิกประกาศ ตัวอย่าง"]);
	});

	it("is without text when e-GP answers that the file is not found", () => {
		for (const content of [
			GONE_CONTENT,
			GONE_CONTENT.replace("</span>", "<br>กรุณาติดต่อ</span>"),
		]) {
			assert.deepEqual(read(content), { lines: [], webDate: null });
		}
	});

	it("is refused when e-GP answers with another error of its own, which is no text of the notice", () => {
		assert.throws(() => read(GONE_CONTENT.replace("E4514", "E5001")), /ข้อผิดพลาด E5001/);
	});

	it("is without text when it is a page that shows a file in the notice's place, or a file itself", () => {
		assert.deepEqual(read(""), { lines: [], webDate: null });
		assert.deepEqual(readPage(answer("%PDF-1.7", "application/pdf"), winner), {
			lines: [],
			webDate: null,
		});
	});

	it("of a plan gives the plan's items as rows, each cell on one line and an empty cell kept, and its text as lines", () => {
		const plan = {
			...winner,
			type: "P0" as const,
			projectId: PLAN,
			seqNo: 0,
			item: "P99080000011",
		};
		assert.deepEqual(read(planContent, plan), {
			lines: [
				"ประกาศ สำนักงานตัวอย่าง",
				"เรื่อง เผยแพร่แผนการจัดซื้อจัดจ้าง ประจำปีงบประมาณ พ.ศ. ๒๕๗๔",
				"ประกาศ ณ วันที่ ๑ สิงหาคม พ.ศ. ๒๕๗๔",
				[
					"ลำดับที่",
					"รหัสแผนจัดซื้อจัดจ้าง",
					"ชื่อโครงการ",
					"งบประมาณโครงการ (บาท)",
					"คาดว่าจะประกาศ จัดซื้อจัดจ้าง (เดือน/ปี)",
				],
				["๑", "P๙๙๐๘๐๐๐๐๐๑๑", "จัดซื้อเครื่องพิมพ์ตัวอย่าง", "๙๕,๐๐๐.๐๐", ""],
				["๒", "P๙๙๐๘๐๐๐๐๐๑๒", "จัดซื้อโต๊ะตัวอย่าง", "๑๘,๐๐๐.๐๐", "๐๙/๒๕๗๔"],
			],
			webDate: null,
		});
	});

	it("gives a table's row of two cells as a row, and one with text in one cell alone as a line", () => {
		const rows =
			"<table><tr><td>ราคากลาง</td><td>๑๐๐</td></tr><tr><td>&nbsp;</td><td>หมายเหตุ</td></tr></table>";
		assert.deepEqual(read(rows).lines, [["ราคากลาง", "๑๐๐"], "หมายเหตุ"]);
	});

	it("is refused when it is not the notice's: another project's page, or a page e-GP shows in its place", () => {
		for (const text of [
			pageText("99010000002", winnerContent()),
			pageText("99010000002", GONE_CONTENT),
			"<html><body>ระบบขัดข้องชั่วคราว กรุณาลองใหม่</body></html>",
		]) {
			assert.throws(() => readPage(answer(text), winner), /ไม่ใช่หน้าของประกาศนี้/);
		}
	});
});

describe("a request to e-GP", () => {
	/** A stand-in for `fetch` that keeps what it was asked and answers `response`. */
	function standInFetch(response: () => Response | Promise<Response>) {
		const asked: Array<{ url: string; init: RequestInit }> = [];
		const fetch = (url: string, init: RequestInit) => {
			asked.push({ url, init });
			return Promise.resolve().then(response);
		};
		return { asked, fetch };
	}
	const AGENT = "Songhealth (+https://example.org; office@example.org)";

	it("names the site in its User-Agent, follows no redirect and gives the answer's bytes and type", async () => {
		const { asked, fetch } = standInFetch(
			() => new Response("ok", { headers: { "Content-Type": "text/xml" } }),
		);
		const url = feedUrl({ type: "W0", day: "2031-03-04" });
		const got = await askEgp(fetch, AGENT, url);
		assert.equal(new TextDecoder().decode(got.body), "ok");
		assert.equal(got.type, "text/xml");
		assert.equal(asked.length, 1);
		assert.equal(asked[0]?.url, url);
		assert.deepEqual(asked[0]?.init.headers, { "User-Agent": AGENT });
		assert.equal(asked[0]?.init.redirect, "error");
		assert.ok(asked[0]?.init.signal instanceof AbortSignal);
	});

	for (const url of [
		"https://example.org/",
		"https://process5.gprocurement.go.th/egp",
		"https://other-process.gprocurement.go.th/egp",
		"https://process.gprocurement.go.th.example.org/",
		"http://process.gprocurement.go.th/egp",
		"https://process.gprocurement.go.th:8443/egp",
		"https://example.org@example.net/",
	]) {
		it(`is not made to ${url}`, async () => {
			const { asked, fetch } = standInFetch(() => new Response("ok"));
			await assert.rejects(askEgp(fetch, AGENT, url), new RegExp(EGP_HOST.replaceAll(".", "\\.")));
			assert.deepEqual(asked, []);
		});
	}

	it("tells a refusal, 429, from any other answer that is not the page", async () => {
		const url = pageLink(PROJECT, 1);
		const refused = standInFetch(() => new Response("", { status: 429 }));
		await assert.rejects(askEgp(refused.fetch, AGENT, url), Refused);
		const broken = standInFetch(() => new Response("", { status: 503 }));
		await assert.rejects(
			askEgp(broken.fetch, AGENT, url),
			(error: Error) =>
				!(error instanceof Refused) && /e-GP ตอบกลับด้วยรหัส 503/.test(error.message),
		);
	});

	it("says in plain words that e-GP could not be reached", async () => {
		const { fetch } = standInFetch(() => {
			throw new TypeError("fetch failed");
		});
		await assert.rejects(askEgp(fetch, AGENT, pageLink(PROJECT, 1)), {
			message: "ติดต่อระบบ e-GP ไม่ได้",
		});
	});
});

describe("the User-Agent", () => {
	const origin = "https://example.org";
	for (const [words, contact, expected] of [
		["the office's email", { email: "a@example.org", telephone: "054 000 000" }, "a@example.org"],
		["its telephone number without an email", { telephone: "054 000 000" }, "054 000 000"],
		["the contact page without either", {}, "https://example.org/contact"],
		[
			"the contact page when a header cannot carry the others",
			{ email: "ก@example.org", telephone: "๐๕๔\n000" },
			"https://example.org/contact",
		],
	] as const) {
		it(`names the site's address and ${words}`, () => {
			assert.equal(userAgent(origin, contact), `Songhealth (+${origin}; ${expected})`);
		});
	}
});
