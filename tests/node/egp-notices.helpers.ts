// Made-up e-GP Notices in the shape src/lib/egp-announcements.ts reads them, for the node tests
// that are given them: the rule from notices to their Announcement (egp-announcements.test.ts)
// and the importer's writes (egp-importer-writes.test.ts). Every notice here is made up (#680
// comment 8050119826, row 23).

import type { EgpNotice } from "../../src/lib/egp-announcements.ts";

export const LINK =
	"https://process.gprocurement.go.th/made-up/notice?projectId=99010000001&type=W0&seqNo=1";

/** A made-up winner notice, as the import path is given it. */
export function winnerNotice(changes: Partial<EgpNotice> = {}): EgpNotice {
	return {
		type: "W0",
		projectId: "99010000001",
		seqNo: 1,
		title: "ซื้อเครื่องพิมพ์ตัวอย่าง โดยวิธีเฉพาะเจาะจง",
		link: LINK,
		feedDate: "2031-03-04",
		lines: [
			"ประกาศสำนักงานตัวอย่าง",
			"เรื่อง ประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง โดยวิธีเฉพาะเจาะจง",
			"เป็นเงินทั้งสิ้น ๑๒,๓๔๕.๐๐ บาท (หนึ่งหมื่นสองพันสามร้อยสี่สิบห้าบาทถ้วน)",
			"ประกาศ ณ วันที่ ๔ มีนาคม พ.ศ. ๒๕๗๔",
		],
		webDate: "2031-03-11",
		...changes,
	};
}

/** A made-up notice of `type` in the winner notice's project, with a line and a link of its own. */
export function noticeOf(
	type: EgpNotice["type"],
	seqNo: number,
	changes: Partial<EgpNotice> = {},
): EgpNotice {
	return winnerNotice({
		type,
		seqNo,
		link: `${LINK}&made-up=${type}-${seqNo}`,
		lines: [`ประกาศฉบับ ${type} ลำดับ ${seqNo}`],
		...changes,
	});
}

export const PLAN_HEADER = [
	"ลำดับที่",
	"รหัสแผนจัดซื้อจัดจ้าง",
	"ชื่อโครงการ",
	"งบประมาณโครงการ (บาท)",
];

/**
 * A made-up item of the plan M99080000001, as the feed lists one: the plan's page, an item's name.
 */
export function planItem(item: string, title: string, changes: Partial<EgpNotice> = {}): EgpNotice {
	return {
		type: "P0",
		projectId: "M99080000001",
		seqNo: 0,
		item,
		title,
		link: "https://process.gprocurement.go.th/made-up/plan?projectId=M99080000001",
		feedDate: "2031-08-01",
		lines: [
			"ประกาศสำนักงานตัวอย่าง",
			"เรื่อง เผยแพร่แผนการจัดซื้อจัดจ้าง ประจำปีงบประมาณ พ.ศ. ๒๕๗๔",
			PLAN_HEADER,
			["๑", "P๙๙๐๘๐๐๐๐๐๑๑", "จัดซื้อเครื่องพิมพ์ตัวอย่าง", "๙๕,๐๐๐.๐๐"],
			["๒", "P๙๙๐๘๐๐๐๐๐๑๒", "จัดซื้อโต๊ะตัวอย่าง", "๑๘,๐๐๐.๐๐"],
			"ประกาศ ณ วันที่ ๑ สิงหาคม พ.ศ. ๒๕๗๔",
		],
		webDate: "2031-08-02",
		...changes,
	};
}
