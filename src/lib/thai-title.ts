// Thai titles that keep compound words whole (Feature 006 #145; spec #144 "Shared: Thai titles keep
// compound words whole").
//
// Chromium ends a Thai line where its word segmentation ends a word, and that segmentation splits
// compounds that read as one word: "เบา|หวาน", "อำเภอ|สอง", "ความดัน|โลหิต" (seen in #145's red
// run with @playwright/test 1.63.0's Chromium on main e5fd8a6; Node 26.13.0's Intl.Segmenter("th")
// gives the same splits, spec #144 "Version-specific evidence"). A title splits into runs: each
// word of the curated list below is a run kept together, and the text around it is plain.
// ThaiTitle.astro renders a kept run so that a line cannot break inside it, but in a window under
// 14 rem, and leaves the text as it is, so copied text and search read the title as written.
//
// At each place the longest listed word that starts there is kept, so "ความดันโลหิตสูง" wins over
// "ความดันโลหิต" and "ตรวจคัดกรอง" over "คัดกรอง", and every occurrence is kept. Two listed words
// side by side stay two runs, so a line can still break between them, as the header's
// "สำนักงานสาธารณสุข" / "อำเภอสอง" does. A run holds the title's characters as they are: the page
// escapes each run as it renders it (astro 7.4.14's @astrojs/runtime 0.1.4
// dist/internal/server/render/any.js renderChild).
//
// A listed word has at most 15 characters, so a kept run fits the narrowest card column at the
// usual text size. The list is curated: a compound it does not name can still break, and a word
// that a reported bad break shows joins it in a later change.

/** The most characters (Unicode code points) a listed word may have. */
const KEPT_WORD_MAX = 15;

/**
 * The Thai compound words a title keeps on one line: the 26 spec #144 lists, "ร้องเรียน" (spec #190
 * "Thai-title word"), "เสนอแนะ" (Product Owner, #513 comment 7568283528, item 2), "สุขภาพ"
 * (Product Owner, 2026-12-27: #696 comment 8122510523, item 1), "ทันตกรรม" (Product Owner,
 * 2026-12-29: #702 comment 8180236982), and "จัดซื้อ", "จัดจ้าง", "เฉพาะเจาะจง" and "ความคิดเห็น"
 * (Product Owner, 2026-12-29: #703 comment 8184443850), and "จ้างเหมา", "สอบราคา", "ห้องประชุม",
 * "ส่งเสริม", "คัดเลือก" and "ข้อเสนอ", each seen broken on an Announcement's page (#704, by #703
 * comment 8186308163), and the 33 from "หน่วยงาน" to "ตรวจเยี่ยม", which the segmentation splits and
 * the office's own titles use often (Product Owner, 2026-12-30: #705 comment 8201292271), and
 * "คณะทำงาน" and "ความครอบคลุม", seen broken on /documents (#705), and "ตั้งครรภ์", "บ้านกลาง",
 * "ห้วยหม้าย", "โรงพยาบาลสอง" and "สะเอียบ", seen broken on the Health Services' pages (#706), each by
 * #703 comment 8186308163, and "ที่เกี่ยวข้อง" (Product Owner, 2026-12-30: #706 comment 8209719427,
 * item 3), and "สิ่งแวดล้อม", "ขั้นตอน" and "หลักประกัน", seen broken on the Services' pages (#707, by
 * #703 comment 8186308163), and "ความโปร่งใส" and "เปิดเผย", seen broken on the ITA pages (#709, by
 * the same comment), and "ข้อกำหนด", on a MOIT's page (#710, by the same comment), and
 * "ฟลูออไรด์", "ประถมศึกษา", "เกียรติบัตร", "ส่วนตัว", "ส่วนบุคคล" and "ขึ้นไป", in /search's results
 * (#715, by the same comment).
 * scripts/thai-title-widths.ts measures how wide each one is on the page.
 */
export const KEPT_WORDS = [
	"เบาหวาน",
	"ความดันโลหิตสูง",
	"ความดันโลหิต",
	"ปฏิบัติงาน",
	"อำเภอสอง",
	"จังหวัดแพร่",
	"สาธารณสุข",
	"ไข้เลือดออก",
	"ไข้หวัดใหญ่",
	"ผู้สูงอายุ",
	"ยุงลาย",
	"สมองเสื่อม",
	"หกล้ม",
	"อัมพาต",
	"คุณภาพชีวิต",
	"ประชาสัมพันธ์",
	"อาสาสมัคร",
	"ตรวจคัดกรอง",
	"คัดกรอง",
	"ประจำปี",
	"ครั้งที่",
	"ห่างไกล",
	"ออกกำลังกาย",
	"ประจำหมู่บ้าน",
	"หลังคาเรือน",
	"เครือข่าย",
	"ร้องเรียน",
	"เสนอแนะ",
	"สุขภาพ",
	"ทันตกรรม",
	"จัดซื้อ",
	"จัดจ้าง",
	"เฉพาะเจาะจง",
	"ความคิดเห็น",
	"จ้างเหมา",
	"สอบราคา",
	"ห้องประชุม",
	"ส่งเสริม",
	"คัดเลือก",
	"ข้อเสนอ",
	"หน่วยงาน",
	"เจ้าหน้าที่",
	"งบประมาณ",
	"คณะกรรมการ",
	"เสนอราคา",
	"ผู้ชนะ",
	"จิตอาสา",
	"ปฏิบัติการ",
	"เฝ้าระวัง",
	"ขับเคลื่อน",
	"คำแนะนำ",
	"ผู้ป่วย",
	"ความรู้",
	"ยาเสพติด",
	"กลุ่มเสี่ยง",
	"สถานพยาบาล",
	"ปฐมภูมิ",
	"เผยแพร่",
	"ผู้บริหาร",
	"ดำเนินงาน",
	"แห่งชาติ",
	"เข้มแข็ง",
	"เปราะบาง",
	"สถานที่",
	"กำลังใจ",
	"ปีใหม่",
	"ประกอบการ",
	"ลงพื้นที่",
	"วันที่",
	"เกี่ยวกับ",
	"ปราบปราม",
	"ความเสี่ยง",
	"ตรวจเยี่ยม",
	"คณะทำงาน",
	"ความครอบคลุม",
	"ตั้งครรภ์",
	"บ้านกลาง",
	"ห้วยหม้าย",
	"โรงพยาบาลสอง",
	"สะเอียบ",
	"ที่เกี่ยวข้อง",
	"สิ่งแวดล้อม",
	"ขั้นตอน",
	"หลักประกัน",
	"ความโปร่งใส",
	"เปิดเผย",
	"ข้อกำหนด",
	"ฟลูออไรด์",
	"ประถมศึกษา",
	"เกียรติบัตร",
	"ส่วนตัว",
	"ส่วนบุคคล",
	"ขึ้นไป",
];

/** A part of a title: a listed word kept together, or the plain text around it. */
export interface TitleRun {
	text: string;
	keep: boolean;
}

/**
 * A function that splits a title into runs by `words`. A word that is empty or longer than
 * KEPT_WORD_MAX is refused with a RangeError.
 */
export function titleSplitter(words: readonly string[]): (title: string) => TitleRun[] {
	for (const word of words) {
		const length = [...word].length;
		if (length === 0 || length > KEPT_WORD_MAX) {
			throw new RangeError(
				`a kept word has 1 to ${KEPT_WORD_MAX} characters: "${word}" has ${length}`,
			);
		}
	}
	const longestFirst = [...words].sort((a, b) => b.length - a.length);
	return (title) => {
		const runs: TitleRun[] = [];
		let plainFrom = 0;
		let at = 0;
		while (at < title.length) {
			const word = longestFirst.find((candidate) => title.startsWith(candidate, at));
			if (word === undefined) {
				at += 1;
				continue;
			}
			if (plainFrom < at) runs.push({ text: title.slice(plainFrom, at), keep: false });
			runs.push({ text: word, keep: true });
			at += word.length;
			plainFrom = at;
		}
		if (plainFrom < title.length) runs.push({ text: title.slice(plainFrom), keep: false });
		return runs;
	};
}

/** `title` split into runs by the Thai keep-together list. */
export const titleRuns = titleSplitter(KEPT_WORDS);
