// Thai titles keep compound words whole (#145; spec #144 "Shared: Thai titles keep compound words
// whole"), "ร้องเรียน" among them (#195; spec #190 "Thai-title word").
//
// - A title splits into runs, each kept together or plain, which give the title back unchanged
//   when joined.
// - At each place the longest listed word that starts there is kept, so "ความดันโลหิตสูง" wins over
//   "ความดันโลหิต" and "ตรวจคัดกรอง" over "คัดกรอง". Every occurrence is kept, and two listed words
//   side by side stay two runs, so a line can still break between them.
// - Text outside the list is untouched: plain runs hold it as written, characters that need
//   escaping included, since the page escapes each run once as it renders it.
// - A listed word has 1 to 15 characters, so a kept run fits the narrowest card column; a list
//   with a longer or an empty word is refused.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { titleRuns, titleSplitter } from "../../src/lib/thai-title.ts";

const kept = (text: string) => ({ text, keep: true });
const plain = (text: string) => ({ text, keep: false });

describe("titleRuns", () => {
	it("keeps the longest listed word over a shorter one it contains", () => {
		assert.deepEqual(titleRuns("วัดความดันโลหิตสูงฟรี"), [
			plain("วัด"),
			kept("ความดันโลหิตสูง"),
			plain("ฟรี"),
		]);
		assert.deepEqual(titleRuns("ตรวจคัดกรองมะเร็ง"), [kept("ตรวจคัดกรอง"), plain("มะเร็ง")]);
		assert.deepEqual(titleRuns("ผลการคัดกรอง"), [plain("ผลการ"), kept("คัดกรอง")]);
	});

	it("keeps every occurrence, and two listed words side by side as two runs", () => {
		assert.deepEqual(titleRuns("เบาหวาน รู้ทันเบาหวาน"), [
			kept("เบาหวาน"),
			plain(" รู้ทัน"),
			kept("เบาหวาน"),
		]);
		assert.deepEqual(titleRuns("สำนักงานสาธารณสุขอำเภอสอง"), [
			plain("สำนักงาน"),
			kept("สาธารณสุข"),
			kept("อำเภอสอง"),
		]);
	});

	it("leaves a title with no listed word as one plain run, and an empty title with none", () => {
		assert.deepEqual(titleRuns("ประชุมประชาคมตำบล"), [plain("ประชุมประชาคมตำบล")]);
		assert.deepEqual(titleRuns(""), []);
	});

	it("keeps ร้องเรียน at every occurrence, side by side too, and the listed words around it", () => {
		assert.deepEqual(titleRuns("แบบคำร้องเรียนการปฏิบัติงาน"), [
			plain("แบบคำ"),
			kept("ร้องเรียน"),
			plain("การ"),
			kept("ปฏิบัติงาน"),
		]);
		assert.deepEqual(titleRuns("ร้องเรียนร้องเรียน เรื่องร้องเรียน"), [
			kept("ร้องเรียน"),
			kept("ร้องเรียน"),
			plain(" เรื่อง"),
			kept("ร้องเรียน"),
		]);
	});

	it("keeps จัดซื้อ, จัดจ้าง, เฉพาะเจาะจง and ความคิดเห็น whole, a line free to break between จัดซื้อ and จัดจ้าง (#703 comment 8184443850)", () => {
		assert.deepEqual(titleRuns("แผนการจัดซื้อจัดจ้างโดยวิธีเฉพาะเจาะจงและรับฟังความคิดเห็น"), [
			plain("แผนการ"),
			kept("จัดซื้อ"),
			kept("จัดจ้าง"),
			plain("โดยวิธี"),
			kept("เฉพาะเจาะจง"),
			plain("และรับฟัง"),
			kept("ความคิดเห็น"),
		]);
	});

	it("keeps สอบราคา, จ้างเหมา, ห้องประชุม and ส่งเสริม whole (#704, by #703 comment 8186308163)", () => {
		assert.deepEqual(titleRuns("สอบราคาจ้างเหมาปรับปรุงห้องประชุมกลุ่มงานส่งเสริมสุขภาพ"), [
			kept("สอบราคา"),
			kept("จ้างเหมา"),
			plain("ปรับปรุง"),
			kept("ห้องประชุม"),
			plain("กลุ่มงาน"),
			kept("ส่งเสริม"),
			kept("สุขภาพ"),
		]);
	});

	it("keeps คัดเลือก and ข้อเสนอ whole (#704, by #703 comment 8186308163)", () => {
		assert.deepEqual(titleRuns("ผลการคัดเลือกผู้ยื่นข้อเสนอราคา"), [
			plain("ผลการ"),
			kept("คัดเลือก"),
			plain("ผู้ยื่น"),
			kept("ข้อเสนอ"),
			plain("ราคา"),
		]);
	});

	it("keeps each of the 33 words of #705 comment 8201292271 whole", () => {
		const words =
			"หน่วยงาน เจ้าหน้าที่ งบประมาณ คณะกรรมการ เสนอราคา ผู้ชนะ จิตอาสา ปฏิบัติการ เฝ้าระวัง ขับเคลื่อน คำแนะนำ ผู้ป่วย ความรู้ ยาเสพติด กลุ่มเสี่ยง สถานพยาบาล ปฐมภูมิ เผยแพร่ ผู้บริหาร ดำเนินงาน แห่งชาติ เข้มแข็ง เปราะบาง สถานที่ กำลังใจ ปีใหม่ ประกอบการ ลงพื้นที่ วันที่ เกี่ยวกับ ปราบปราม ความเสี่ยง ตรวจเยี่ยม".split(
				" ",
			);
		assert.equal(new Set(words).size, 33);
		const split = words.filter(
			(word) =>
				titleRuns(`งาน${word}ใน`).filter((run) => run.keep && run.text === word).length !== 1,
		);
		assert.deepEqual(split, []);
	});

	it("keeps คณะทำงาน and ความครอบคลุม whole, seen broken on /documents (#705)", () => {
		assert.deepEqual(titleRuns("คำสั่งแต่งตั้งคณะทำงานความครอบคลุมวัคซีน"), [
			plain("คำสั่งแต่งตั้ง"),
			kept("คณะทำงาน"),
			kept("ความครอบคลุม"),
			plain("วัคซีน"),
		]);
	});

	it("keeps สิ่งแวดล้อม, ขั้นตอน and หลักประกัน whole, seen broken on the Services' pages (#707)", () => {
		assert.deepEqual(
			titleRuns("ปัญหาสิ่งแวดล้อมที่กระทบสุขภาพ ขั้นตอนตรวจสอบสิทธิหลักประกัน")
				.filter(({ keep }) => keep)
				.map(({ text }) => text),
			["สิ่งแวดล้อม", "สุขภาพ", "ขั้นตอน", "หลักประกัน"],
		);
	});

	it("keeps ที่เกี่ยวข้อง whole (#706 comment 8209719427, item 3), and สะเอียบ, seen broken in the directory (#706)", () => {
		assert.deepEqual(
			titleRuns("หน่วยบริการสุขภาพที่เกี่ยวข้อง รพ.สต.สะเอียบ")
				.filter(({ keep }) => keep)
				.map(({ text }) => text)
				.slice(-2),
			["ที่เกี่ยวข้อง", "สะเอียบ"],
		);
	});

	it("keeps ห้วยหม้าย and โรงพยาบาลสอง whole, seen broken in the directory (#706)", () => {
		assert.deepEqual(titleRuns("รพ.สต.ห้วยหม้าย โรงพยาบาลสอง"), [
			plain("รพ.สต."),
			kept("ห้วยหม้าย"),
			plain(" "),
			kept("โรงพยาบาลสอง"),
		]);
	});

	it("keeps ตั้งครรภ์ and บ้านกลาง whole, seen broken on a Health Service's page (#706)", () => {
		assert.deepEqual(titleRuns("ตรวจสุขภาพหญิงตั้งครรภ์ รพ.สต.บ้านกลาง"), [
			plain("ตรวจ"),
			kept("สุขภาพ"),
			plain("หญิง"),
			kept("ตั้งครรภ์"),
			plain(" รพ.สต."),
			kept("บ้านกลาง"),
		]);
	});

	it("keeps วันที่ whole inside ประจำวันที่, a line free to break before it (#705 comment 8201292271)", () => {
		assert.deepEqual(titleRuns("ผลการเสนอราคาประจำวันที่ 5"), [
			plain("ผลการ"),
			kept("เสนอราคา"),
			plain("ประจำ"),
			kept("วันที่"),
			plain(" 5"),
		]);
	});

	it("keeps ทันตกรรม whole inside a longer title (#702 comment 8180236982)", () => {
		assert.deepEqual(titleRuns("งดให้บริการคลินิกทันตกรรมชั่วคราว"), [
			plain("งดให้บริการคลินิก"),
			kept("ทันตกรรม"),
			plain("ชั่วคราว"),
		]);
	});

	it("keeps สุขภาพ whole, alone and inside a longer name (#696 comment 8122510523, item 1)", () => {
		assert.deepEqual(titleRuns("โรงพยาบาลส่งเสริมสุขภาพตำบล"), [
			plain("โรงพยาบาล"),
			kept("ส่งเสริม"),
			kept("สุขภาพ"),
			plain("ตำบล"),
		]);
		assert.deepEqual(titleRuns("สุขภาพ"), [kept("สุขภาพ")]);
	});

	it("keeps เสนอแนะ, the Feedback page's title's last word, whole (#513 comment 7568283528, item 2)", () => {
		assert.deepEqual(titleRuns("ร้องเรียน ชมเชย และเสนอแนะ"), [
			kept("ร้องเรียน"),
			plain(" ชมเชย และ"),
			kept("เสนอแนะ"),
		]);
	});

	it("leaves ร้อง and เรียน plain when they are not that word", () => {
		assert.deepEqual(titleRuns("แบบคำร้อง เรียนเชิญ"), [plain("แบบคำร้อง เรียนเชิญ")]);
		assert.deepEqual(titleRuns("ร้อง เรียน"), [plain("ร้อง เรียน")]);
	});

	it("gives a title holding ร้องเรียน back unchanged when its runs are joined", () => {
		const title = `ร้องเรียน <ร้องเรียน> & "ร้องเรียน" ร้องเรียนร้องเรียน`;
		assert.equal(
			titleRuns(title)
				.map(({ text }) => text)
				.join(""),
			title,
		);
	});

	it("keeps a listed word among Thai, Latin and digits", () => {
		assert.deepEqual(titleRuns("ประชุม COVID-19 ครั้งที่ 7/2569"), [
			plain("ประชุม COVID-19 "),
			kept("ครั้งที่"),
			plain(" 7/2569"),
		]);
	});

	it("keeps characters that need escaping as they are, for the page to escape once", () => {
		assert.deepEqual(titleRuns(`<b>เบาหวาน</b> & "ไต" 'วาย'`), [
			plain("<b>"),
			kept("เบาหวาน"),
			plain(`</b> & "ไต" 'วาย'`),
		]);
	});
});

describe("titleSplitter", () => {
	it("splits by the words it is given", () => {
		assert.deepEqual(titleSplitter(["ฝนตก"])("วันนี้ฝนตกหนัก"), [
			plain("วันนี้"),
			kept("ฝนตก"),
			plain("หนัก"),
		]);
	});

	it("keeps the longest word whatever the list's order", () => {
		assert.deepEqual(titleSplitter(["ความดันโลหิต", "ความดันโลหิตสูง"])("วัดความดันโลหิตสูง"), [
			plain("วัด"),
			kept("ความดันโลหิตสูง"),
		]);
	});

	it("refuses a listed word longer than 15 characters, and an empty one", () => {
		assert.doesNotThrow(() => titleSplitter(["ความดันโลหิตสูง"]));
		assert.throws(() => titleSplitter(["ความดันโลหิตสูงมาก"]), /ความดันโลหิตสูงมาก.*18/);
		assert.throws(() => titleSplitter([""]), RangeError);
	});
});
