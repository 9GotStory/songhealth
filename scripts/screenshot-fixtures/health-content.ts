// Screenshot content for the Health Content list and page (Feature 021 #700): three Health Content,
// one without a picture but with a source and a review date, one with a landscape picture and one
// with a portrait One Page. Captures the list with and without a Health Topic and each page at the
// five widths the feature's tickets name, as health-content-<case>-<width>.
//
//   scripts/dev-runtime-env.sh \
//     node scripts/capture-with-fixtures.ts scripts/screenshot-fixtures/health-content.ts <out-dir>

import type { Fixtures } from "../capture-with-fixtures.ts";
import { atWidths } from "./homepage-widths.ts";

const fixtures: Fixtures = async ({ admin, helpers, term, picture, block }) => {
	const topicSlug = await term("topic", "โรคไม่ติดต่อเรื้อรัง");
	const publish = async (data: Record<string, unknown>, topics: string[]): Promise<string> => {
		const slug = helpers.syntheticSlug("shot");
		const { entryId, result } = await helpers.createSyntheticEntry(admin, "health_content", {
			slug,
			data,
			taxonomies: { topic: topics },
		});
		if (!result.ok) throw new Error(`health content: ${helpers.nativeRefusalOf(result)}`);
		await helpers.publishEntryAt(admin, "health_content", entryId!);
		return `/health/content/${slug}`;
	};
	const body = [
		block("ดูแลสุขภาพได้ด้วยตนเองที่บ้าน เริ่มจากการกินอาหารให้ครบหมู่และออกกำลังกายสม่ำเสมอ"),
		block("ข้อควรปฏิบัติ", "h2"),
		block("ลดหวาน มัน เค็ม เพิ่มผักและผลไม้ และเคลื่อนไหวร่างกายอย่างน้อยสัปดาห์ละ 150 นาที"),
		block(
			"หากมีอาการผิดปกติ โปรดปรึกษาเจ้าหน้าที่ รพ.สต. ในพื้นที่ หรือโทรสายด่วนกรมควบคุมโรค 1422",
		),
	];

	const landscape = await publish(
		{
			title: "[ตัวอย่าง] 3 เก็บ ป้องกัน 3 โรค ช่วงฤดูฝน",
			summary:
				"เก็บบ้าน เก็บขยะ เก็บน้ำ ตัดวงจรยุงลาย ป้องกันไข้เลือดออก ไข้ซิกา และไข้ปวดข้อยุงลาย",
			source_text: "กรมควบคุมโรค กระทรวงสาธารณสุข",
			featured_image: { id: await picture("ภาพการป้องกันยุงลาย", "#bae0cf", "#f2d17a") },
			body,
		},
		[await term("topic", "ไข้เลือดออก")],
	);
	const portrait = await publish(
		{
			title: "[ตัวอย่าง] อ่านฉลากโภชนาการก่อนซื้อ ลดหวาน ลดเค็ม ป้องกันความดันโลหิตสูง",
			summary: "ดูพลังงาน น้ำตาล ไขมัน และโซเดียมต่อหนึ่งหน่วยบริโภคทุกครั้งก่อนหยิบใส่ตะกร้า",
			source_text: "กรมอนามัย กระทรวงสาธารณสุข",
			featured_image: {
				id: await picture(
					"ภาพ One Page การอ่านฉลากโภชนาการ",
					"#123c33",
					"#bae0cf",
					helpers.ONE_PAGE_SIZE,
				),
			},
			body,
		},
		[topicSlug],
	);
	const plain = await publish(
		{
			title: "[ตัวอย่าง] กินอย่างไรให้ห่างไกลโรคเบาหวาน",
			summary: "ลดหวาน มัน เค็ม เพิ่มผักผลไม้ และออกกำลังกายสม่ำเสมออย่างน้อยสัปดาห์ละ 150 นาที",
			source_text: "กรมอนามัย กระทรวงสาธารณสุข",
			reviewed_at: "2026-09-15T03:00:00.000Z",
			body,
		},
		[topicSlug],
	);

	return [
		...atWidths("health-content-list", "/health/content"),
		...atWidths("health-content-topic", `/health/content?topic=${topicSlug}`),
		...atWidths("health-content-landscape", landscape),
		...atWidths("health-content-portrait", portrait),
		...atWidths("health-content-none", plain),
	];
};

export default fixtures;
