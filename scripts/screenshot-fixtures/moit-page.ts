// Screenshot content for a MOIT's page (Feature 021 #710; spec #692 "The pages"): MOIT 2 of a
// fiscal year with one before it and one after it. Its Evidence is of every kind a visitor meets: a
// file, one with a note and a Round, one deleted from the library, a page of this site marked
// current, another website, an email address, and an address without a link. One Requirement has a
// sub-Requirement, one no Evidence, one no number (a full stop alone, since the field is required)
// and one a long title, and one piece of Evidence stands before the first. The last of the year has
// a "before" alone. Captured at the five widths the feature's tickets name, as
// moit-page-<case>-<width>: `open`, `closed` (its second Requirement closed) and `last`.
// scripts/screenshot-fixtures/ita-cases.ts holds a MOIT at the sizes of the office's published
// content, one without a Requirement and one without Evidence.
//
//   scripts/dev-runtime-env.sh node scripts/capture-with-fixtures.ts \
//     scripts/screenshot-fixtures/moit-page.ts <out-dir>

import type { Fixtures } from "../capture-with-fixtures.ts";
import { atWidths, HOMEPAGE_WIDTHS } from "./homepage-widths.ts";

const YEAR = 2566;
const NO_ROUND = "ไม่ระบุรอบ";
const CLOSED = "รายงานผลการดำเนินงานตัวอย่าง";

const requirement = (number: string, title: string) => ({
	_type: "ita_requirement",
	number,
	title,
});
const link = (label: string, url: string, current = false) => ({
	_type: "ita_link",
	label,
	url,
	round: NO_ROUND,
	current,
});

const fixtures: Fixtures = async ({ admin, helpers }) => {
	const mark = helpers.SYNTHETIC_FIXTURE_MARK;
	const pdf = await helpers.uploadSyntheticPdf(admin, `${mark}-shot-moit-page.pdf`, 245_000);
	const gone = await helpers.uploadSyntheticPdf(admin, `${mark}-shot-moit-page-gone.pdf`);
	const file = (label: string, more: Record<string, unknown> = {}) => ({
		_type: "ita_file",
		label,
		file: pdf.value,
		round: NO_ROUND,
		...more,
	});
	const evidence = [
		file("บันทึกข้อความนำตัวอย่าง"),
		requirement("1", "ข้อมูลพื้นฐานตัวอย่างที่เป็นปัจจุบัน"),
		link("1.1 รายนามผู้บริหารตัวอย่าง", "/about/leadership", true),
		file("1.2 นโยบายของผู้บริหารตัวอย่าง"),
		link("1.3 คู่มือตัวอย่างของหน่วยงานต้นสังกัด", "https://www.example.org/manual"),
		link("1.4 อีเมลตัวอย่าง", "mailto:example@example.org"),
		link("1.5 เอกสารตัวอย่างที่ยังไม่มีที่อยู่ให้เปิด", "#example"),
		requirement("2", CLOSED),
		file("รายงานผลการดำเนินงานตัวอย่าง", { round: "รอบ 6 เดือน", note: "ต.ค. – มี.ค." }),
		file("รายงานผลการดำเนินงานตัวอย่าง", { round: "รอบ 12 เดือน" }),
		file("รายงานฉบับเดิมตัวอย่าง", { file: gone.value }),
		requirement("2.1", "แบบแสดงความบริสุทธิ์ใจตัวอย่างในการจัดซื้อจัดจ้าง"),
		file("แบบฟอร์มตัวอย่างสำหรับวงเงินไม่เกิน 100,000 บาท"),
		requirement(
			"3",
			"ผลการดำเนินการตัวอย่างตามแผนการจัดซื้อจัดจ้างและการจัดหาพัสดุ ประจำปีงบประมาณ พ.ศ. 2566 ของหน่วยงานในสังกัดทุกแห่งของอำเภอ",
		),
		requirement(".", "เอกสารอื่นตัวอย่างที่ไม่มีเลขข้อ"),
		file("เอกสารประกอบตัวอย่าง"),
	];
	const paths: string[] = [];
	for (const [number, title] of [
		[1, "[ตัวอย่าง] การเผยแพร่ข้อมูลตัวอย่างผ่านเว็บไซต์"],
		[2, "[ตัวอย่าง] หน่วยงานเปิดเผยข้อมูลข่าวสารตัวอย่างที่เป็นปัจจุบัน"],
		[3, "[ตัวอย่าง] รายงานการวิเคราะห์ผลการจัดซื้อจัดจ้างตัวอย่าง"],
	] as const) {
		const slug = helpers.syntheticSlug(`shot-moit-page-${number}`);
		const entry = await helpers.createSyntheticEntry(admin, "moit", {
			slug,
			data: {
				title,
				fiscal_year: YEAR,
				number,
				summary:
					"ข้อมูลพื้นฐานตัวอย่าง แผนและผลการดำเนินงานตัวอย่าง และเอกสารประกอบการประเมินตัวอย่าง",
				updated_on: "2026-10-30T03:00:00.000Z",
				evidence: number === 2 ? evidence : evidence.slice(1, 5),
			},
		});
		if (!entry.result.ok) throw new Error(`moit: ${helpers.nativeRefusalOf(entry.result)}`);
		await helpers.publishEntryAt(admin, "moit", entry.entryId!);
		paths.push(`/ita/${slug}`);
	}
	const removed = await helpers.deleteMedia(admin, gone.mediaId);
	if (!removed.ok) throw new Error(`delete file: ${helpers.nativeRefusalOf(removed)}`);
	const [, opened, last] = paths;
	return [
		...atWidths("moit-page-open", opened),
		...HOMEPAGE_WIDTHS.map((width) => ({
			name: `moit-page-closed-${width}`,
			path: `${opened}@${width}!2. ${CLOSED}`,
		})),
		...atWidths("moit-page-last", last),
	];
};

export default fixtures;
