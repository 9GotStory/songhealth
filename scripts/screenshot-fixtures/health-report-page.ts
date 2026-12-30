// Screenshot content for a Health Report's page and its list (Feature 021 #708; spec #692 "Health
// Reports list", "Health Report page") in the states the demo dataset does not hold: a report with
// a long title, summary, Report Type and Document title; one with its Document alone; and one
// whose Document is not published. Captures each page at the five widths the feature's tickets
// name, as report-long-<width>, report-bare-<width> and report-unavailable-<width>, and the list
// that holds them, as reports-cases-<width>.
//
//   scripts/dev-runtime-env.sh \
//     node scripts/capture-with-fixtures.ts scripts/screenshot-fixtures/health-report-page.ts <dir>

import type { Fixtures } from "../capture-with-fixtures.ts";
import { atWidths } from "./homepage-widths.ts";

const LONG =
	"รายงานผลการเฝ้าระวัง ป้องกัน และควบคุมโรคติดต่อนำโดยแมลงและโรคติดต่อทางเดินหายใจในพื้นที่ตัวอย่าง ประจำไตรมาสที่สี่ พร้อมข้อเสนอแนะสำหรับหน่วยบริการสุขภาพและชุมชน";

const fixtures: Fixtures = async ({ admin, helpers, term }) => {
	const publish = async (collection: string, id: string) => {
		const published = await helpers.publishEntry(admin, collection, id);
		if (!published.ok) throw new Error(`publish: ${helpers.nativeRefusalOf(published)}`);
	};

	const publishReport = async (
		title: string,
		fields: {
			document?: string;
			documentPublished?: boolean;
			data?: Record<string, unknown>;
			taxonomies?: Record<string, string[]>;
		},
	) => {
		const document = await helpers.createSyntheticDocument(admin, "shot", {
			data: { title: `[ตัวอย่าง] ${fields.document ?? "เอกสารรายงาน"}` },
		});
		if (fields.documentPublished !== false) await publish("documents", document.id);
		const slug = helpers.syntheticSlug("shot");
		const created = await helpers.createSyntheticEntry(admin, "health_reports", {
			slug,
			data: { title: `[ตัวอย่าง] ${title}`, ...fields.data },
			...(fields.taxonomies ? { taxonomies: fields.taxonomies } : {}),
			references: { report_document: [document.id] },
		});
		if (!created.result.ok) {
			throw new Error(`health report: ${helpers.nativeRefusalOf(created.result)}`);
		}
		await publish("health_reports", created.entryId!);
		return slug;
	};

	const long = await publishReport(LONG, {
		document: `เอกสารฉบับเต็ม ${LONG}`,
		data: {
			summary:
				"จำนวนผู้ป่วย อัตราป่วย และการดำเนินงานควบคุมโรครายตำบล เปรียบเทียบกับค่ามัธยฐานห้าปีย้อนหลัง\nพร้อมแผนการดำเนินงานในไตรมาสถัดไป",
			report_at: "2026-10-05T03:00:00.000Z",
			reporting_period: "กรกฎาคม – กันยายน 2569",
			fiscal_year: 2569,
			owner_source: "กลุ่มงานควบคุมโรคติดต่อและโรคไม่ติดต่อ สำนักงานตัวอย่าง",
		},
		taxonomies: {
			report_type: [await term("report_type", "รายงานการเฝ้าระวังและสอบสวนโรคทางระบาดวิทยา")],
		},
	});
	const bare = await publishReport("รายงานที่มีเฉพาะเอกสาร", {});
	const unavailable = await publishReport("รายงานที่เอกสารยังไม่พร้อม", {
		documentPublished: false,
		data: { fiscal_year: 2569 },
	});

	return [
		...atWidths("report-long", `/health/reports/${long}`),
		...atWidths("report-bare", `/health/reports/${bare}`),
		...atWidths("report-unavailable", `/health/reports/${unavailable}`),
		...atWidths("reports-cases", "/health/reports"),
	];
};

export default fixtures;
