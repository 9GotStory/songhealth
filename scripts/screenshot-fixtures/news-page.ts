// Screenshot content for a News item's page and a Basic Page (Feature 021 #699): three News, one
// with a portrait One Page and a long text, one with a landscape picture and five more pictures at
// the end of its text, and one without a picture; and a Basic Page with a summary, a text and two
// related Documents. Captures each at the five widths the feature's tickets name, as
// news-page-<case>-<width> and basic-page-<width>.
//
//   scripts/dev-runtime-env.sh \
//     node scripts/capture-with-fixtures.ts scripts/screenshot-fixtures/news-page.ts <out-dir>

import type { Fixtures } from "../capture-with-fixtures.ts";
import { atWidths } from "./homepage-widths.ts";

const fixtures: Fixtures = async ({ admin, helpers, term, picture, block }) => {
	/** Create and publish an entry with its slug and fields; gives its id. */
	const publish = async (
		collection: string,
		fields: Parameters<typeof helpers.createSyntheticEntry>[2],
	) => {
		const { entryId, result } = await helpers.createSyntheticEntry(admin, collection, fields);
		if (!result.ok) throw new Error(`${collection}: ${helpers.nativeRefusalOf(result)}`);
		await helpers.publishEntryAt(admin, collection, entryId!);
		return entryId!;
	};
	const bodyPicture = async (alt: string, from: string, to: string) => {
		const id = await picture(alt, from, to);
		const item = helpers.nativeItemOf(await helpers.readMedia(admin, id));
		if (typeof item?.storageKey !== "string") throw new Error(`body picture ${id}: no stored file`);
		return {
			_type: "image",
			_key: id,
			asset: { _ref: id, url: `/_emdash/api/media/file/${item.storageKey}` },
			alt,
		};
	};
	const news = async (
		title: string,
		data: Record<string, unknown>,
		topics: readonly string[] = [],
	): Promise<string> => {
		const slug = helpers.syntheticSlug("shot");
		const topic: string[] = [];
		for (const label of topics) topic.push(await term("topic", label));
		await publish("news", {
			slug,
			data: { title, ...data },
			taxonomies: { news_category: [await term("news_category", "ประชาสัมพันธ์")], topic },
		});
		return `/news/${slug}`;
	};

	const plain = await news(
		"[ตัวอย่าง] แจ้งกำหนดการตรวจคัดกรองสายตาผู้สูงอายุ",
		{
			body: [
				block(
					"สำนักงานสาธารณสุขอำเภอสองขอเชิญผู้สูงอายุในพื้นที่เข้ารับการตรวจคัดกรองสายตาโดยไม่มีค่าใช้จ่าย ในวันและเวลาราชการ",
				),
			],
		},
		["การดูแลผู้สูงอายุ"],
	);
	const landscape = await news("[ตัวอย่าง] รณรงค์ป้องกันโรคไข้เลือดออกช่วงฤดูฝน", {
		featured_image: {
			id: await picture("ภาพการรณรงค์ป้องกันโรคไข้เลือดออก", "#bae0cf", "#f2d17a"),
		},
		body: [
			block("ชวนทุกครัวเรือนกำจัดแหล่งเพาะพันธุ์ยุงลายด้วยหลัก 3 เก็บ ป้องกัน 3 โรค"),
			await bodyPicture("ภาพ อสม. สำรวจภาชนะน้ำขัง", "#d1ebde", "#0b6b57"),
			await bodyPicture("ภาพการแจกทรายกำจัดลูกน้ำ", "#bfdcce", "#e8f0d9"),
			await bodyPicture("ภาพการให้ความรู้ในโรงเรียน", "#f2d17a", "#d1ebde"),
			await bodyPicture("ภาพการทำความสะอาดชุมชน", "#e8f0cc", "#bae0cf"),
			await bodyPicture("ภาพผู้ร่วมกิจกรรม", "#123c33", "#bae0cf"),
		],
	});
	const portraitTitle =
		"[ตัวอย่าง] อำเภอสองรณรงค์ตรวจคัดกรองเบาหวานและความดันโลหิตสูงในผู้สูงอายุ ประจำปี 2569";
	const portrait = await news(
		portraitTitle,
		{
			summary:
				"ทีมสาธารณสุขอำเภอสองร่วมกับ อสม. ตรวจคัดกรองผู้สูงอายุใน 8 ตำบล ผู้ที่มีความเสี่ยงได้รับนัดตรวจซ้ำที่ รพ.สต. ใกล้บ้าน",
			source_text: "สำนักงานสาธารณสุขอำเภอสอง",
			featured_image: {
				id: await picture(
					`ภาพ One Page ${portraitTitle}`,
					"#123c33",
					"#bae0cf",
					helpers.ONE_PAGE_SIZE,
				),
			},
			body: [
				block(
					"การตรวจคัดกรองครั้งนี้วัดความดันโลหิตและระดับน้ำตาลในเลือด พร้อมให้คำแนะนำเรื่องอาหารและการออกกำลังกายแก่ผู้สูงอายุและผู้ดูแล",
				),
				block("ผลการตรวจคัดกรอง", "h2"),
				block(
					"ผู้ที่มีความดันโลหิตสูงหรือมีระดับน้ำตาลในเลือดสูง เจ้าหน้าที่ รพ.สต. จะติดตามทุกรายภายในหนึ่งเดือน",
				),
				block("ประชาชนที่ยังไม่ได้รับการตรวจ ติดต่อ รพ.สต. ในพื้นที่ได้ในวันและเวลาราชการ"),
			],
		},
		["โรคไม่ติดต่อเรื้อรัง", "การดูแลผู้สูงอายุ"],
	);

	const documents: string[] = [];
	for (const title of [
		"[ตัวอย่าง] แผนปฏิบัติการด้านสาธารณสุข อำเภอสอง ปีงบประมาณ 2570",
		"[ตัวอย่าง] คู่มือการใช้บริการของสำนักงานสาธารณสุขอำเภอสอง",
	]) {
		const slug = helpers.syntheticSlug("shot");
		const file = await helpers.uploadSyntheticPdf(admin, `${slug}.pdf`);
		documents.push(
			await publish("documents", {
				slug,
				data: { title, file: file.value, fiscal_year: 2570 },
				taxonomies: { document_type: ["plan"] },
			}),
		);
	}
	const basic = helpers.syntheticSlug("shot");
	await publish("pages", {
		slug: basic,
		data: {
			title: "[ตัวอย่าง] ข้อแนะนำการใช้เว็บไซต์สำนักงานสาธารณสุขอำเภอสอง",
			summary: "วิธีค้นหาข่าว ประกาศ และเอกสารของสำนักงาน และช่องทางแจ้งปัญหาการใช้งาน",
			body: [
				block("การค้นหาข้อมูล", "h2"),
				block("พิมพ์คำที่ต้องการในช่องค้นหาด้านบนของทุกหน้า ระบบจะแสดงผลจากทุกหมวดของเว็บไซต์"),
				block("การแจ้งปัญหา", "h2"),
				block("หากพบข้อมูลไม่ถูกต้องหรือหน้าเว็บใช้งานไม่ได้ โปรดแจ้งสำนักงานผ่านหน้าติดต่อเรา"),
			],
		},
		references: { documents },
	});

	return [
		...atWidths("news-page-portrait", portrait),
		...atWidths("news-page-landscape", landscape),
		...atWidths("news-page-none", plain),
		...atWidths("basic-page", `/pages/${basic}`),
	];
};

export default fixtures;
