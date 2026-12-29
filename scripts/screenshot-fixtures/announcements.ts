// Screenshot content for the Announcements list (Feature 021 #702): seven Announcements of the
// seeded types, open with and without a closing date, not open yet and closed, one without a type
// and one with a long title. Captures the list under "ทั้งหมด", narrowed to one type and narrowed
// to a type no Announcement carries, at the five widths the feature's tickets name, as
// announcements-<case>-<width>.
//
//   scripts/dev-runtime-env.sh \
//     node scripts/capture-with-fixtures.ts scripts/screenshot-fixtures/announcements.ts <out-dir>

import type { Fixtures } from "../capture-with-fixtures.ts";
import { atWidths } from "./homepage-widths.ts";

const DAY = 86_400_000;

const fixtures: Fixtures = async ({ admin, helpers }) => {
	const now = Date.now();
	const days = (count: number): string => new Date(now + count * DAY).toISOString();
	for (const { title, type, ...dates } of [
		{
			title: "[ตัวอย่าง] รับสมัครผู้ช่วยเจ้าหน้าที่งานส่งเสริมสุขภาพ จำนวน 2 อัตรา",
			type: "recruitment",
			announcement_at: days(-1),
			opens_at: days(-1),
			closes_at: days(20),
		},
		{
			title:
				"[ตัวอย่าง] รับสมัครอาสาสมัครตัวอย่างเพื่อช่วยงานรณรงค์สุขภาพในชุมชน ร่วมออกหน่วยให้ความรู้ทุกตำบลของอำเภอ ตลอดปีงบประมาณ 2570",
			type: "recruitment",
			announcement_at: days(-2),
			opens_at: days(15),
			closes_at: days(45),
		},
		{
			title: "[ตัวอย่าง] ประกวดราคาจัดซื้อครุภัณฑ์สำนักงานตัวอย่าง",
			type: "procurement",
			announcement_at: days(-3),
			opens_at: days(-3),
			closes_at: days(12),
		},
		{
			title: "[ตัวอย่าง] แจ้งปิดปรับปรุงอาคารสำนักงานชั่วคราว",
			type: "general",
			announcement_at: days(-4),
			closes_at: days(8),
		},
		{
			title: "[ตัวอย่าง] เชิญร่วมแสดงความคิดเห็นต่อร่างแผนสุขภาพอำเภอ",
			type: undefined,
			announcement_at: days(-5),
			opens_at: days(-5),
		},
		{
			title: "[ตัวอย่าง] สอบราคาจ้างเหมาปรับปรุงห้องประชุมตัวอย่าง",
			type: "procurement",
			announcement_at: days(-60),
			opens_at: days(-60),
			closes_at: days(-30),
		},
		{
			title: "[ตัวอย่าง] รับสมัครผู้เข้าร่วมโครงการเลิกบุหรี่ รุ่นที่ 1",
			type: "recruitment",
			announcement_at: days(-90),
			opens_at: days(-90),
			closes_at: days(-62),
		},
	]) {
		const entry = await helpers.createSyntheticEntry(admin, "announcements", {
			slug: helpers.syntheticSlug("shot"),
			data: { title, ...dates },
			...(type === undefined ? {} : { taxonomies: { announcement_type: [type] } }),
		});
		if (!entry.result.ok) throw new Error(`announcement: ${helpers.nativeRefusalOf(entry.result)}`);
		const published = await helpers.publishEntry(admin, "announcements", entry.entryId!);
		if (!published.ok) throw new Error(`publish: ${helpers.nativeRefusalOf(published)}`);
	}

	return [
		...atWidths("announcements-all", "/announcements"),
		...atWidths("announcements-recruitment", "/announcements?type=recruitment"),
		...atWidths("announcements-none", "/announcements?type=no-such-type"),
	];
};

export default fixtures;
