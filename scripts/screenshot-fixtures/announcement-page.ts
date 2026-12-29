// Screenshot content for an Announcement's page (Feature 021 #704; spec #692 "The pages"): one
// closed with three files, one without a file and with a text, one open with a closing date, a file
// and a long title, one without a type, a file or a text, and one not open yet, without an
// announcement date and with a superseded file, and one with more files than its words are centred
// beside. The first three have a type, so each has others of
// its type for the page's foot. Captures each at the five widths the feature's tickets name, as
// announcement-page-<case>-<width>.
//
//   scripts/dev-runtime-env.sh node scripts/capture-with-fixtures.ts \
//     scripts/screenshot-fixtures/announcement-page.ts <out-dir>

import type { Fixtures } from "../capture-with-fixtures.ts";
import { atWidths } from "./homepage-widths.ts";

const DAY = 86_400_000;

const fixtures: Fixtures = async ({ admin, helpers, block }) => {
	const now = Date.now();
	const days = (count: number): string => new Date(now + count * DAY).toISOString();
	const publish = async (
		collection: string,
		fields: Parameters<typeof helpers.createSyntheticEntry>[2],
	): Promise<string> => {
		const { entryId, result } = await helpers.createSyntheticEntry(admin, collection, fields);
		if (!result.ok) throw new Error(`${collection}: ${helpers.nativeRefusalOf(result)}`);
		await helpers.publishEntryAt(admin, collection, entryId!);
		return entryId!;
	};
	const document = async (
		title: string,
		type: string | undefined,
		fiscalYear: number | undefined,
		size: number,
		domainStatus?: "superseded",
	): Promise<string> => {
		const slug = helpers.syntheticSlug("shot");
		const file = await helpers.uploadSyntheticPdf(admin, `${slug}.pdf`, size);
		return publish("documents", {
			slug,
			data: {
				title,
				file: file.value,
				...(fiscalYear === undefined ? {} : { fiscal_year: fiscalYear }),
				...(domainStatus === undefined ? {} : { domain_status: domainStatus }),
			},
			...(type === undefined ? {} : { taxonomies: { document_type: [type] } }),
		});
	};
	const announcement = async (
		title: string,
		type: string | undefined,
		data: Record<string, unknown>,
		documents: string[] = [],
	): Promise<string> => {
		const slug = helpers.syntheticSlug("shot");
		await publish("announcements", {
			slug,
			data: { title, ...data },
			...(type === undefined ? {} : { taxonomies: { announcement_type: [type] } }),
			...(documents.length === 0 ? {} : { references: { documents } }),
		});
		return `/announcements/${slug}`;
	};

	for (const [index, [title, type]] of (
		[
			["[ตัวอย่าง] รับสมัครผู้ช่วยเจ้าหน้าที่งานส่งเสริมสุขภาพ จำนวน 2 อัตรา", "recruitment"],
			["[ตัวอย่าง] ประกวดราคาจัดซื้อครุภัณฑ์สำนักงานตัวอย่าง", "procurement"],
			["[ตัวอย่าง] แผนการจัดซื้อจัดจ้างประจำปีงบประมาณ 2570", "procurement"],
			["[ตัวอย่าง] เชิญร่วมกิจกรรมวันสุขภาพตัวอย่าง", "general"],
		] as const
	).entries()) {
		await announcement(title, type, {
			announcement_at: days(-2 - index),
			...(index < 2 ? { opens_at: days(-2), closes_at: days(12 + index) } : {}),
		});
	}

	const files = await announcement(
		"[ตัวอย่าง] สอบราคาจ้างเหมาปรับปรุงห้องประชุมตัวอย่าง",
		"procurement",
		{ announcement_at: days(-60), opens_at: days(-60), closes_at: days(-30) },
		[
			await document("[ตัวอย่าง] เอกสารสอบราคาจ้างเหมาตัวอย่าง", "order", 2570, 245_000),
			await document(
				"[ตัวอย่าง] แบบรูปรายการงานปรับปรุงห้องประชุมและระบบไฟฟ้าภายในอาคารสำนักงานตัวอย่าง",
				"plan",
				2570,
				1_600_000,
			),
			await document("[ตัวอย่าง] ร่างสัญญาจ้างตัวอย่าง", undefined, undefined, 2048),
		],
	);
	const none = await announcement("[ตัวอย่าง] แจ้งปิดปรับปรุงอาคารสำนักงานชั่วคราว", "general", {
		announcement_at: days(-1),
		details: [
			block(
				"สำนักงานปิดปรับปรุงอาคารชั่วคราว ผู้มาติดต่อใช้บริการได้ที่อาคารตัวอย่างฝั่งตรงข้ามในวันและเวลาราชการ",
			),
			block("ช่องทางติดต่อระหว่างปิดปรับปรุง", "h2"),
			block("สอบถามรายละเอียดได้ผ่านหน้าติดต่อเราของเว็บไซต์นี้"),
		],
	});
	const closing = await announcement(
		"[ตัวอย่าง] รับสมัครอาสาสมัครตัวอย่างเพื่อช่วยงานรณรงค์สุขภาพในชุมชน ร่วมออกหน่วยให้ความรู้ทุกตำบลของอำเภอ ตลอดปีงบประมาณ 2570",
		"recruitment",
		{
			announcement_at: days(-1),
			opens_at: days(-3),
			closes_at: days(20),
			details: [
				block("ผู้สนใจอ่านคุณสมบัติในเอกสารแนบ แล้วยื่นใบสมัครที่สำนักงานในวันและเวลาราชการ"),
			],
		},
		[await document("[ตัวอย่าง] ใบสมัครอาสาสมัครตัวอย่าง", "plan", 2570, 84_000)],
	);
	const bare = await announcement(
		"[ตัวอย่าง] เชิญร่วมแสดงความคิดเห็นต่อร่างแผนสุขภาพอำเภอ",
		undefined,
		{ announcement_at: days(-5) },
	);

	const undated = await announcement(
		"[ตัวอย่าง] รับสมัครผู้ดูแลอาคารตัวอย่าง",
		"recruitment",
		{ opens_at: days(5), closes_at: days(25) },
		[await document("[ตัวอย่าง] คุณสมบัติผู้สมัครฉบับเดิม", "order", 2569, 52_000, "superseded")],
	);

	const many = await announcement(
		"[ตัวอย่าง] ประกาศผลการคัดเลือกผู้รับจ้างตัวอย่าง",
		"procurement",
		{ announcement_at: days(-8) },
		await Promise.all(
			["ประกาศผล", "รายชื่อผู้ยื่นข้อเสนอ", "รายงานการพิจารณา", "ขอบเขตของงาน"].map((title) =>
				document(`[ตัวอย่าง] ${title}`, "order", 2570, 60_000),
			),
		),
	);

	return [
		...atWidths("announcement-page-files", files),
		...atWidths("announcement-page-none", none),
		...atWidths("announcement-page-closing", closing),
		...atWidths("announcement-page-bare", bare),
		...atWidths("announcement-page-undated", undated),
		...atWidths("announcement-page-many", many),
	];
};

export default fixtures;
