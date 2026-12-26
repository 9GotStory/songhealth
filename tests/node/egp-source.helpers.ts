// Made-up answers of e-GP, its feed and its notices' pages, for the node tests of what reads them
// (egp-source.test.ts) and of the run that asks for them (egp-run.test.ts). Their shapes are the
// real ones: the feed's elements and the page's nested tables, its hidden inputs and its script.
// Every number, name and word in them is made up (#680 comment 8050119826, row 23).

import type { Answer } from "../../src/lib/egp-source.ts";

/** `text` in Windows-874, which has Thai at 0xA1 to 0xFB and a no-break space at 0xA0. */
export function windows874(text: string): ArrayBuffer {
	const bytes = Array.from(text, (character) => {
		const code = character.codePointAt(0)!;
		if (code < 0x80 || code === 0xa0) return code;
		if (code >= 0x0e01 && code <= 0x0e5b) return code - 0x0e00 + 0xa0;
		throw new Error(`Windows-874 has no ${character}`);
	});
	return new Uint8Array(bytes).buffer;
}

export const answer = (text: string, type = "text/html; charset=TIS-620"): Answer => ({
	type,
	body: windows874(text),
});

/** The address the feed gives a notice's page, as the feed writes it: http, `&` escaped. */
export const feedLink = (projectId: string, seqNo: number | "", announ = "A"): string =>
	"http://process.gprocurement.go.th/egp2procmainWeb/jsp/procsearch.sch?servlet=gojsp" +
	`&amp;proc_id=ShowHTMLFile&amp;processFlows=Procure&amp;projectId=${projectId}` +
	`&amp;templateType=W2&amp;temp_Announ=${announ}&amp;temp_itemNo=0&amp;seqNo=${seqNo}`;

/** The same address as the importer keeps and asks for it. */
export const pageLink = (projectId: string, seqNo: number | "", announ = "A"): string =>
	feedLink(projectId, seqNo, announ).replace("http:", "https:").replaceAll("&amp;", "&");

export interface FeedItem {
	title: string;
	link: string;
	description: string;
	pubDate: string;
}

export const feedItem = (changes: Partial<FeedItem> = {}): FeedItem => ({
	title: "ซื้อเครื่องพิมพ์ตัวอย่าง โดยวิธีเฉพาะเจาะจง",
	link: feedLink("99010000001", 1),
	description: "99010000001, เฉพาะเจาะจง, ประกาศรายชื่อผู้ชนะการเสนอราคา",
	pubDate: "2031-03-04",
	...changes,
});

/** A feed answer that lists `items`, which declares `declared` as its encoding. */
export function feedText(items: FeedItem[], declared = "Windows-874"): string {
	const listed = items.map(
		({ title, link, description, pubDate }) =>
			`<item>\n<title>${title}</title>\n<link>${link}</link>\n` +
			`<description>${description}</description>\n<pubDate>${pubDate}</pubDate>\n<guid></guid>\n</item>\n`,
	);
	return (
		`<?xml version="1.0" encoding="${declared}" ?>\n<rss version="2.0">\n<channel>\n` +
		"<title>ประกาศจัดซื้อจัดจ้าง</title>\n<link>http://www.gprocurement.go.th</link>\n" +
		`<description>ประกาศ</description>\n<countbyday>${items.length}</countbyday>\n` +
		`${listed.join("")}</channel>\n</rss>`
	);
}

export const feedAnswer = (...items: FeedItem[]): Answer => answer(feedText(items), "text/xml");

/** A page of e-GP's that shows `content` for the project or the plan `projectId`. */
export const pageText = (projectId: string, content: string): string =>
	`<html>
<head>
<title>ประกาศเชิญชวน</title>
<script language="JavaScript">
	function setOnload(){ var f1 = document.form1; if(1 > 0){ f1.action = "<td>ไม่ใช่ข้อความ</td>"; } }
</script>
</head>
<body onload="setOnload();">
	<form name="form1" method="post">
		<table width="100%" border="0">
			<tr>
				<td align="center" width="100%">${content}&nbsp;</td>
			</tr>
		</table>
		<input type="hidden" id="pass" name="pass" value="null">
		<input type="hidden" id="projectId" name="projectId" value="${projectId}">
		<input type="hidden" id="templateType" name="templateType" value="W2">
	</form>
</body>
</html>`;

/**
 * A winner notice as e-GP serves one: a heading whose lines `<br>` parts, a rule of dashes, a
 * signature in a table of its own, and the line with the day it went up on e-GP.
 */
export const winnerContent = (
	webLine = "ประกาศขึ้นเว็บวันที่ ๑๑ มีนาคม ๒๕๗๔ &nbsp; โดย ผู้ลงประกาศ ตัวอย่าง",
) =>
	`<table align="center"><tbody><tr>
	<td align="center" colspan="2"><span id="LOGO"><b>( สำเนา )</b></span><br />
	<b>ประกาศ<span id="E1">สำนักงานตัวอย่าง</span></b><br />
	<b>เรื่อง ประกาศผู้ชนะการเสนอราคา <span>ซื้อเครื่องพิมพ์ตัวอย่าง &amp; อุปกรณ์</span></b><br />
	-------------------------------------------- </td></tr>
	<tr><td colspan="2">ผู้ได้รับการคัดเลือก ได้แก่ <span id="M20">ร้านตัวอย่าง</span>
	เป็นเงินทั้งสิ้น <span id="M30">๑๒,๓๔๕.๐๐</span> บาท</td></tr>
	<tr><td colspan="2">&nbsp;</td></tr>
	<tr><td>&nbsp;</td><td>ประกาศ ณ วันที่ ๔ มีนาคม พ.ศ. ๒๕๗๔</td></tr>
	<tr><td>&nbsp;</td><td><table><tr><td>( ผู้ลงนาม ตัวอย่าง )</td></tr><tr><td>สาธารณสุขอำเภอตัวอย่าง</td></tr></table></td></tr>
	</tbody></table>
	<table><tr><td><table><tr><td>สำเนาถูกต้อง</td><td>&nbsp;</td></tr>
	<tr><td colspan="2">${webLine}</td></tr></table></td></tr></table>`;

/** What the reader makes of `winnerContent()`. */
export const WINNER_LINES = [
	"( สำเนา )",
	"ประกาศสำนักงานตัวอย่าง",
	"เรื่อง ประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง & อุปกรณ์",
	"ผู้ได้รับการคัดเลือก ได้แก่ ร้านตัวอย่าง เป็นเงินทั้งสิ้น ๑๒,๓๔๕.๐๐ บาท",
	"ประกาศ ณ วันที่ ๔ มีนาคม พ.ศ. ๒๕๗๔",
	"( ผู้ลงนาม ตัวอย่าง )",
	"สาธารณสุขอำเภอตัวอย่าง",
	"สำเนาถูกต้อง",
	"ประกาศขึ้นเว็บวันที่ ๑๑ มีนาคม ๒๕๗๔ โดย ผู้ลงประกาศ ตัวอย่าง",
];

/** e-GP's answer for a notice whose file it no longer has, which comes with a 200. */
export const GONE_CONTENT =
	"<span style='font-size: 14pt; color: red;'>E4514:ไม่พบไฟล์ประกาศ</span>";

/** A procurement plan's page: its text, then its items in a table inside a table. */
export const planContent = `<table><tr><td colspan="4"><table><tr><td>ประกาศ <span id="deptName">สำนักงานตัวอย่าง</span></td></tr>
	<tr><td>เรื่อง เผยแพร่แผนการจัดซื้อจัดจ้าง ประจำปีงบประมาณ พ.ศ. <span id="budgetYear">๒๕๗๔</span></td></tr></table></td></tr>
	<tr><td><table><tr><td>&nbsp;</td><td>ประกาศ ณ วันที่ <span id="announceDate">๑ สิงหาคม พ.ศ. ๒๕๗๔</span></td></tr></table></td></tr>
	<!-- <b>ไม่ใช่</b>ข้อความ <tr><td>ไม่ใช่</td><td>ข้อความ</td></tr> -->
	<tr><td><table><tr><td><table border="1"><thead><tr><td>ลำดับที่</td><td>รหัสแผนจัดซื้อจัดจ้าง</td><td>ชื่อโครงการ</td><td>งบประมาณโครงการ<br>(บาท)</td><td>คาดว่าจะประกาศ<br />จัดซื้อจัดจ้าง<br />(เดือน/ปี)</td></tr></thead>
	<tr><td>๑</td><td>P๙๙๐๘๐๐๐๐๐๑๑</td><td>จัดซื้อเครื่องพิมพ์ตัวอย่าง</td><td>๙๕,๐๐๐.๐๐</td><td></td></tr>
	<tr><td>๒</td><td>P๙๙๐๘๐๐๐๐๐๑๒</td><td>จัดซื้อโต๊ะตัวอย่าง</td><td>๑๘,๐๐๐.๐๐</td><td>๐๙/๒๕๗๔</td></tr></table></td></tr></table></td></tr></table>`;
