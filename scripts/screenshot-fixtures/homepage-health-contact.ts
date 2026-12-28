// Screenshot content for the Homepage's Health Content and Contact sections (Feature 021 #697;
// spec #692 "The Homepage"): the demo dataset's Health Content is returned to draft for the run.
// CASE=channels shows four in its place, one with a title of the published length, one without a
// summary and one without a Health Topic, and a full Office Contact with three official channels;
// CASE=no-channels shows three, and the same Office Contact without a channel. Captures / at the
// five widths the feature's tickets name.
//
//   CASE=channels scripts/dev-runtime-env.sh node scripts/capture-with-fixtures.ts \
//     scripts/screenshot-fixtures/homepage-health-contact.ts <out-dir>

import type { Fixtures } from "../capture-with-fixtures.ts";
import { atWidths, caseOf } from "./homepage-widths.ts";

const COUNTS = { channels: 4, "no-channels": 3 };

/** The Health Content, the newest first. */
const ITEMS: Array<{ title: string; summary?: string; topic?: string }> = [
	{
		title:
			"[ตัวอย่าง] แนวทางการดูแลผู้สูงอายุที่มีภาวะความดันโลหิตสูงและเบาหวานร่วมกันที่บ้านสำหรับครอบครัวและอาสาสมัครสาธารณสุขประจำหมู่บ้านทุกตำบล",
		summary:
			"วัดความดันโลหิตและระดับน้ำตาลตามเวลาที่แพทย์นัด จดบันทึกทุกครั้ง และพาไปพบเจ้าหน้าที่ รพ.สต. ใกล้บ้านเมื่อค่าที่วัดได้สูงกว่าเกณฑ์",
		topic: "โรคไม่ติดต่อเรื้อรัง",
	},
	{
		title: "[ตัวอย่าง] 3 เก็บ ป้องกัน 3 โรค",
		summary: "เก็บบ้าน เก็บขยะ เก็บน้ำ ตัดวงจรยุงลาย ป้องกันไข้เลือดออก",
		topic: "ไข้เลือดออก",
	},
	{
		title: "[ตัวอย่าง] วัคซีนไข้หวัดใหญ่ ใครควรได้รับ",
		topic: "วัคซีนและการสร้างเสริมภูมิคุ้มกัน",
	},
	{
		title: "[ตัวอย่าง] ล้างมือให้ครบเจ็ดขั้นตอน",
		summary: "ล้างด้วยน้ำและสบู่ให้ทั่วถึงซอกนิ้ว ก่อนกินอาหารและหลังเข้าห้องน้ำทุกครั้ง",
	},
];

const fixtures: Fixtures = async ({ admin, helpers, borrow, term, officeContact }) => {
	const which = caseOf(["channels", "no-channels"]);
	await borrow("health_content");
	for (const [index, { title, summary, topic }] of ITEMS.slice(0, COUNTS[which]).entries()) {
		const entry = await helpers.createSyntheticEntry(admin, "health_content", {
			slug: helpers.syntheticSlug("shot"),
			data: { title, ...(summary ? { summary } : {}) },
			...(topic ? { taxonomies: { topic: [await term("topic", topic)] } } : {}),
		});
		if (!entry.result.ok) throw new Error(helpers.nativeRefusalOf(entry.result));
		const published = await helpers.publishEntry(admin, "health_content", entry.entryId!, {
			publishedAt: `2026-06-${20 - index}T03:00:00.000Z`,
		});
		if (!published.ok) throw new Error(`publish: ${helpers.nativeRefusalOf(published)}`);
	}
	await officeContact(
		{
			address: "[ตัวอย่าง] 99 หมู่ 1 ตำบลบ้านกลาง\nอำเภอสอง จังหวัดแพร่ 54120",
			telephone: "054 000 000",
			email: "contact@example.invalid",
			opening_hours: "จันทร์–ศุกร์ 08:30–16:30 น.\nเว้นวันหยุดราชการ",
			coordinates: "18.4686, 100.1834",
			...(which === "channels" ? { line_url: "https://lin.ee/example" } : {}),
		},
		which === "channels" ? { facebook: "example.songhealth", youtube: "@example-songhealth" } : {},
	);
	return atWidths(`home-health-contact-${which}`, "/");
};

export default fixtures;
