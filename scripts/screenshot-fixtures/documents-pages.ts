// Screenshot content for the Documents list and a Document's page (Feature 021 #705; spec #692 "The
// pages"): a Document with every fact and a summary, one superseded with a next one, one expired
// whose file is gone, one with a title alone, and enough of one type and fiscal year for the
// page's foot. A Basic Page relates three of them. Captures the list plain, narrowed and narrowed
// to nothing, each Document's page and the Basic Page at the five widths the feature's tickets
// name, as documents-<case>-<width>.
//
//   scripts/dev-runtime-env.sh node scripts/capture-with-fixtures.ts \
//     scripts/screenshot-fixtures/documents-pages.ts <out-dir>

import type { Fixtures } from "../capture-with-fixtures.ts";
import { atWidths } from "./homepage-widths.ts";

const fixtures: Fixtures = async ({ admin, helpers, block, term }) => {
	const publish = async (
		collection: string,
		fields: Parameters<typeof helpers.createSyntheticEntry>[2],
	): Promise<string> => {
		const { entryId, result } = await helpers.createSyntheticEntry(admin, collection, fields);
		if (!result.ok) throw new Error(`${collection}: ${helpers.nativeRefusalOf(result)}`);
		await helpers.publishEntryAt(admin, collection, entryId!);
		return entryId!;
	};
	const topic = await term("topic", "[ตัวอย่าง] วัคซีนและภูมิคุ้มกัน");
	const document = async (
		title: string,
		{
			type,
			size = 245_000,
			fileGone = false,
			next,
			topics = [],
			...data
		}: {
			type?: string;
			size?: number;
			fileGone?: boolean;
			next?: string;
			topics?: string[];
			fiscal_year?: number;
			summary?: string;
			document_at?: string;
			owner_source?: string;
			domain_status?: "current" | "superseded" | "expired";
		} = {},
	): Promise<{ id: string; path: string }> => {
		const slug = helpers.syntheticSlug("shot");
		const file = await helpers.uploadSyntheticPdf(admin, `${slug}.pdf`, size);
		const id = await publish("documents", {
			slug,
			data: { title, file: file.value, ...data },
			taxonomies: {
				...(type === undefined ? {} : { document_type: [type] }),
				...(topics.length === 0 ? {} : { topic: topics }),
			},
			...(next === undefined ? {} : { references: { successor: [next] } }),
		});
		if (fileGone) {
			const removed = await helpers.deleteMedia(admin, file.mediaId);
			if (!removed.ok) throw new Error(`delete file: ${helpers.nativeRefusalOf(removed)}`);
		}
		return { id, path: `/documents/${slug}` };
	};

	const bare = await document("[ตัวอย่าง] บันทึกข้อความตัวอย่าง", { size: 2048 });
	const gone = await document("[ตัวอย่าง] คำสั่งแต่งตั้งคณะทำงานตัวอย่าง", {
		type: "order",
		fiscal_year: 2569,
		domain_status: "expired",
		fileGone: true,
	});
	for (const title of [
		"[ตัวอย่าง] แผนงานส่งเสริมสุขภาพผู้สูงอายุ",
		"[ตัวอย่าง] แผนงานป้องกันโรคในโรงเรียนและชุมชน ร่วมกับเครือข่ายบริการสุขภาพทุกตำบลของอำเภอ",
	]) {
		await document(title, { type: "plan", fiscal_year: 2570, size: 1_600_000 });
	}
	const plan = await document("[ตัวอย่าง] แผนปฏิบัติงานด้านสุขภาพ ปีงบประมาณ 2570", {
		type: "plan",
		fiscal_year: 2570,
		summary: "แผนงานและโครงการด้านสุขภาพตัวอย่างของเครือข่ายบริการสุขภาพ ประจำปีงบประมาณ 2570",
		document_at: "2026-10-01T03:00:00.000Z",
		owner_source: "กลุ่มงานตัวอย่าง",
		domain_status: "current",
		topics: [topic],
	});
	const old = await document("[ตัวอย่าง] แผนปฏิบัติงานด้านสุขภาพ ฉบับก่อนปรับปรุง", {
		type: "plan",
		fiscal_year: 2570,
		domain_status: "superseded",
		next: plan.id,
	});

	const pageSlug = helpers.syntheticSlug("shot");
	await publish("pages", {
		slug: pageSlug,
		data: {
			title: "[ตัวอย่าง] ข้อมูลเผยแพร่ของสำนักงาน",
			body: [block("หน้านี้รวมเอกสารตัวอย่างที่เกี่ยวข้องไว้ในที่เดียว")],
		},
		references: { documents: [plan.id, old.id, gone.id] },
	});

	return [
		...atWidths("documents-list", "/documents"),
		...atWidths("documents-filtered", "/documents?type=plan&year=2570"),
		...atWidths("documents-none", "/documents?type=order&year=2400"),
		...atWidths("documents-page", plan.path),
		...atWidths("documents-superseded", old.path),
		...atWidths("documents-expired", gone.path),
		...atWidths("documents-bare", bare.path),
		...atWidths("documents-basic-page", `/pages/${pageSlug}`),
	];
};

export default fixtures;
