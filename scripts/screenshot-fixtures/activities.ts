// Screenshot content for the Activities list and an Activity's page (Feature 021 #701): the demo
// dataset's Activities are returned to draft for the run and fourteen synthetic ones take their
// place, which make a full page and a second one. The newest has a landscape picture and three
// photographs, the second a portrait One Page and nine, the third twelve, and the fourth neither a
// picture, a date, a place nor a photograph. Captures the list, its second page and each of the
// four pages at the five widths the feature's tickets name, as activities-<case>-<width>.
//
//   scripts/dev-runtime-env.sh \
//     node scripts/capture-with-fixtures.ts scripts/screenshot-fixtures/activities.ts <out-dir>

import type { Fixtures } from "../capture-with-fixtures.ts";
import { atWidths } from "./homepage-widths.ts";

const COUNT = 14;

const TITLES = [
	"[ตัวอย่าง] คณะกรรมการ พชอ. สอง ประชุมติดตามงานสุขภาพของอำเภอ ครั้งที่ 3/2569",
	"[ตัวอย่าง] อบรมฟื้นฟูความรู้อาสาสมัครสาธารณสุขประจำหมู่บ้าน อำเภอสอง ประจำปี 2569",
	"[ตัวอย่าง] ลงพื้นที่ตรวจเยี่ยมการคัดกรองผู้สูงอายุ ตำบลบ้านกลาง",
	"[ตัวอย่าง] อบรมฟื้นฟูความรู้ อสม. ด้านการป้องกันโรคติดต่อ",
	"[ตัวอย่าง] รณรงค์กำจัดแหล่งเพาะพันธุ์ยุงลายร่วมกับโรงเรียนและชุมชน",
];
const SUMMARIES = [
	"ติดตามแผนงานด้านสุขภาพของอำเภอ และวางแผนรับมือโรคไข้เลือดออกช่วงฤดูฝน พร้อมทบทวนผลการคัดกรองโรคเบาหวานและความดันโลหิตสูงในทุกตำบล และกำหนดวันประชุมครั้งต่อไป",
	"อสม. 120 คนจากทุกตำบลฟื้นฟูความรู้การคัดกรองโรคไม่ติดต่อเรื้อรัง การป้องกันไข้เลือดออก และการดูแลผู้สูงอายุ",
	"ทีมสาธารณสุขอำเภอร่วมกับ อสม. คัดกรองภาวะสมองเสื่อมและภาวะหกล้มในผู้สูงอายุ",
];
const PLACES = [
	"ห้องประชุมที่ว่าการอำเภอสอง",
	"หอประชุมอำเภอสอง",
	"ศาลาอเนกประสงค์หมู่ 4 ตำบลบ้านกลาง",
];
/** The colours the photographs blend, in turn. */
const COLOURS = ["#0b6b57", "#123c33", "#bae0cf", "#d1ebde", "#e8f0d9", "#f2d17a", "#bfdcce"];
/** How many photographs each of the first Activities has; the others have none. */
const PHOTOGRAPHS = [3, 9, 12];
/** The place in the list of the Activity that has its title and its story alone. */
const BARE = 3;

const fixtures: Fixtures = async ({ admin, helpers, borrow, picture }) => {
	await borrow("activities");
	const landscapes: string[] = [];
	for (const [from, to] of [
		["#bfdcce", "#e8f0d9"],
		["#bae0cf", "#f2d17a"],
		["#d1ebde", "#0b6b57"],
	] as const) {
		landscapes.push(await picture(`ภาพประกอบกิจกรรมตัวอย่าง ${landscapes.length + 1}`, from, to));
	}
	const portrait = await picture(
		"ภาพ One Page การอบรมอาสาสมัครสาธารณสุข",
		"#123c33",
		"#bae0cf",
		helpers.ONE_PAGE_SIZE,
	);
	const photographs: string[] = [];
	for (let index = 0; index < Math.max(...PHOTOGRAPHS); index += 1) {
		photographs.push(
			await picture(
				`ภาพกิจกรรมตัวอย่าง ${index + 1}`,
				COLOURS[index % COLOURS.length],
				COLOURS[(index * 3 + 1) % COLOURS.length],
			),
		);
	}

	const paths: string[] = [];
	// The first is the newest: each one after it took place a day earlier.
	for (let index = 0; index < COUNT; index += 1) {
		const slug = helpers.syntheticSlug("shot");
		const day = `2026-10-${String(28 - index).padStart(2, "0")}T02:00:00.000Z`;
		const gallery = photographs.slice(0, PHOTOGRAPHS[index] ?? 0).map((id, place) => ({
			image: { id },
			...(place % 3 === 2 ? {} : { caption: `ภาพบรรยากาศกิจกรรม ช่วงที่ ${place + 1}` }),
		}));
		const title = TITLES[index % TITLES.length];
		const { entryId, result } = await helpers.createSyntheticEntry(admin, "activities", {
			slug,
			data: {
				title: index < TITLES.length ? title : `${title} ครั้งที่ ${COUNT - index}`,
				summary: SUMMARIES[index % SUMMARIES.length],
				...(index === BARE
					? {}
					: {
							activity_at: day,
							location_text: PLACES[index % PLACES.length],
							featured_image: {
								id: index === 1 ? portrait : landscapes[index % landscapes.length],
							},
						}),
				...(index === 1
					? {
							participants_text:
								"อาสาสมัครสาธารณสุขประจำหมู่บ้าน 120 คน\nเจ้าหน้าที่ รพ.สต. ทุกแห่ง",
						}
					: {}),
				...(gallery.length > 0 ? { gallery } : {}),
			},
		});
		if (!result.ok) throw new Error(`activity: ${helpers.nativeRefusalOf(result)}`);
		await helpers.publishEntryAt(admin, "activities", entryId!, day);
		paths.push(`/activities/${slug}`);
	}

	return [
		...atWidths("activities-list", "/activities"),
		...atWidths("activities-list-page-2", "/activities?page=2"),
		...atWidths("activities-three", paths[0]),
		...atWidths("activities-nine", paths[1]),
		...atWidths("activities-twelve", paths[2]),
		...atWidths("activities-bare", paths[BARE]),
	];
};

export default fixtures;
