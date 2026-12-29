// Screenshot content for the Homepage's Announcements (Feature 021 #703; spec #692 "New rules" 1):
// the demo dataset's Announcements are returned to draft for the run, and those of the case take
// their place, by the CASE variable:
//
//   both         four outside procurement and four procurement ones, so each group leaves one out:
//                open with and without a closing date, not open yet, without a type, a long title
//   uneven       three procurement ones beside one general one
//   procurement  the procurement group alone
//
// Captures / at the five widths the feature's tickets name, as home-announcements-<case>-<width>.
//
//   CASE=both scripts/dev-runtime-env.sh node scripts/capture-with-fixtures.ts \
//     scripts/screenshot-fixtures/homepage-announcements.ts <out-dir>

import type { Fixtures } from "../capture-with-fixtures.ts";
import { atWidths, caseOf } from "./homepage-widths.ts";

const DAY = 86_400_000;

interface Item {
	title: string;
	type?: "recruitment" | "procurement" | "general";
	/** Days from now. */
	opens?: number;
	closes?: number;
}

/** Outside procurement, the newest first. */
const OTHERS: Item[] = [
	{
		title: "[ตัวอย่าง] แจ้งปิดปรับปรุงอาคารสำนักงานชั่วคราว",
		type: "general",
	},
	{
		title:
			"[ตัวอย่าง] รับสมัครอาสาสมัครตัวอย่างเพื่อช่วยงานรณรงค์สุขภาพในชุมชน ร่วมออกหน่วยให้ความรู้ทุกตำบลของอำเภอ ตลอดปีงบประมาณ 2570",
		type: "recruitment",
		opens: -3,
		closes: 20,
	},
	{
		title: "[ตัวอย่าง] เชิญร่วมแสดงความคิดเห็นต่อร่างแผนสุขภาพอำเภอ",
		opens: 15,
		closes: 45,
	},
	{
		title: "[ตัวอย่าง] รับสมัครผู้ช่วยเจ้าหน้าที่งานส่งเสริมสุขภาพ จำนวน 2 อัตรา",
		type: "recruitment",
	},
];

/** Procurement, the newest first. */
const PROCUREMENT: Item[] = [
	{
		title: "[ตัวอย่าง] ประกวดราคาจัดซื้อครุภัณฑ์สำนักงานตัวอย่าง",
		type: "procurement",
		opens: -2,
		closes: 12,
	},
	{
		title:
			"[ตัวอย่าง] ประกาศผู้ชนะการเสนอราคาจ้างเหมาปรับปรุงห้องประชุมตัวอย่างและระบบไฟฟ้าภายในอาคาร โดยวิธีเฉพาะเจาะจง",
		type: "procurement",
	},
	{
		title: "[ตัวอย่าง] แผนการจัดซื้อจัดจ้างประจำปีงบประมาณ 2570",
		type: "procurement",
	},
	{
		title: "[ตัวอย่าง] สอบราคาจัดซื้อวัสดุสำนักงานตัวอย่าง",
		type: "procurement",
	},
];

const CASES: Record<"both" | "uneven" | "procurement", Item[]> = {
	both: [...OTHERS, ...PROCUREMENT],
	uneven: [...OTHERS.slice(0, 1), ...PROCUREMENT.slice(0, 3)],
	procurement: PROCUREMENT.slice(0, 3),
};

const fixtures: Fixtures = async ({ admin, helpers, borrow }) => {
	const which = caseOf(["both", "uneven", "procurement"]);
	const now = Date.now();
	const days = (count: number): string => new Date(now + count * DAY).toISOString();
	await borrow("announcements");
	for (const [index, { title, type, opens, closes }] of CASES[which].entries()) {
		const entry = await helpers.createSyntheticEntry(admin, "announcements", {
			slug: helpers.syntheticSlug("shot"),
			data: {
				title,
				announcement_at: days(-1 - index),
				...(opens === undefined ? {} : { opens_at: days(opens) }),
				...(closes === undefined ? {} : { closes_at: days(closes) }),
			},
			...(type === undefined ? {} : { taxonomies: { announcement_type: [type] } }),
		});
		if (!entry.result.ok) throw new Error(`announcement: ${helpers.nativeRefusalOf(entry.result)}`);
		const published = await helpers.publishEntry(admin, "announcements", entry.entryId!);
		if (!published.ok) throw new Error(`publish: ${helpers.nativeRefusalOf(published)}`);
	}
	return atWidths(`home-announcements-${which}`, "/");
};

export default fixtures;
