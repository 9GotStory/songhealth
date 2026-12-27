// Screenshot content for the Homepage's News and Activities (Feature 021 #696; spec #692 "The
// Homepage", confirmation 11): the demo dataset's News and Activities are returned to draft for the
// run, and five or three of each take their place, by the CASE variable. Among five are a portrait,
// a landscape and a square picture and an item without one, and the newest of each has a title of
// the published length. Captures / at the five widths the feature's tickets name.
//
//   CASE=five scripts/dev-runtime-env.sh node scripts/capture-with-fixtures.ts \
//     scripts/screenshot-fixtures/homepage-news-activities.ts <out-dir>

import type { Fixtures } from "../capture-with-fixtures.ts";
import { atWidths, caseOf } from "./homepage-widths.ts";

const COUNTS = { five: 5, three: 3 };

const LANDSCAPE = { width: 1200, height: 750 };
const PORTRAIT = { width: 900, height: 1200 };
const SQUARE = { width: 1000, height: 1000 };

type Item = [title: string, picture?: { size: typeof LANDSCAPE; from: string; to: string }];

/** The News, the newest first. */
const NEWS: Item[] = [
	[
		"[ตัวอย่าง] สำนักงานสาธารณสุขอำเภอตัวอย่างร่วมกับโรงพยาบาลส่งเสริมสุขภาพตำบลทุกแห่งจัดกิจกรรมรณรงค์ตรวจคัดกรองความดันโลหิตสูงและเบาหวานในชุมชน",
		{ size: PORTRAIT, from: "#123c33", to: "#bae0cf" },
	],
	[
		"[ตัวอย่าง] เปิดรับสมัครอาสาสมัครสาธารณสุขรุ่นใหม่ประจำหมู่บ้าน",
		{ size: LANDSCAPE, from: "#0b6b57", to: "#f2d17a" },
	],
	[
		"[ตัวอย่าง] แนะนำการดูแลผู้สูงอายุช่วงอากาศเย็น",
		{ size: SQUARE, from: "#1d4f7c", to: "#cfe4f5" },
	],
	["[ตัวอย่าง] ปรับเวลาให้บริการวันหยุดยาว"],
	[
		"[ตัวอย่าง] รณรงค์กำจัดแหล่งเพาะพันธุ์ลูกน้ำยุงลายพร้อมกันทุกหมู่บ้าน",
		{ size: PORTRAIT, from: "#7c4a1d", to: "#f5e3cf" },
	],
];

/** The Activities, the newest first. */
const ACTIVITIES: Item[] = [
	[
		"[ตัวอย่าง] เดินรณรงค์ชุมชนปลอดลูกน้ำยุงลายร่วมกับอาสาสมัครสาธารณสุขและนักเรียนทุกหมู่บ้านในตำบลตัวอย่าง",
		{ size: LANDSCAPE, from: "#0b6b57", to: "#f2d17a" },
	],
	[
		"[ตัวอย่าง] อบรมเชิงปฏิบัติการปฐมพยาบาลเบื้องต้นสำหรับแกนนำชุมชน",
		{ size: PORTRAIT, from: "#1d4f7c", to: "#cfe4f5" },
	],
	[
		"[ตัวอย่าง] ประชุมเครือข่ายสุขภาพตำบลตัวอย่าง",
		{ size: SQUARE, from: "#123c33", to: "#bae0cf" },
	],
	["[ตัวอย่าง] ตรวจสุขภาพผู้สูงอายุเชิงรุกในชุมชน"],
	[
		"[ตัวอย่าง] ออกหน่วยให้ความรู้เรื่องอาหารปลอดภัยที่ตลาดนัด",
		{ size: LANDSCAPE, from: "#7c4a1d", to: "#f5e3cf" },
	],
];

const fixtures: Fixtures = async ({ admin, helpers, borrow, picture }) => {
	const which = caseOf(["five", "three"]);
	const add = async (
		collection: "news" | "activities",
		items: Item[],
		dated: (day: string) => { data?: object; publishedAt?: string },
	) => {
		await borrow(collection);
		for (const [index, [title, shape]] of items.slice(0, COUNTS[which]).entries()) {
			const { data, publishedAt } = dated(String(20 - index).padStart(2, "0"));
			const entry = await helpers.createSyntheticEntry(admin, collection, {
				slug: helpers.syntheticSlug("shot"),
				data: {
					title,
					...data,
					...(shape && {
						featured_image: {
							id: await picture(`ภาพประกอบ ${title}`, shape.from, shape.to, shape.size),
						},
					}),
				},
			});
			if (!entry.result.ok) {
				throw new Error(`${collection}: ${helpers.nativeRefusalOf(entry.result)}`);
			}
			const published = await helpers.publishEntry(
				admin,
				collection,
				entry.entryId!,
				publishedAt ? { publishedAt } : undefined,
			);
			if (!published.ok) throw new Error(`publish: ${helpers.nativeRefusalOf(published)}`);
		}
	};
	await add("news", NEWS, (day) => ({ publishedAt: `2026-06-${day}T03:00:00.000Z` }));
	await add("activities", ACTIVITIES, (day) => ({
		data: { activity_at: `2026-06-${day}T03:00:00.000Z` },
	}));
	return atWidths(`home-news-activities-${which}`, "/");
};

export default fixtures;
