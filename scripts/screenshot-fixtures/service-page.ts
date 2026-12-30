// Screenshot content for a Service's page (Feature 011 #344; Feature 021 #707; spec #692
// "Services") and the catalog in the states the demo dataset does not hold: a Service with two
// Service Categories, one of a long name, whose offering Health Services are an inactive one
// without coordinates and one closed for now with a display name; a Service with no Service
// Category, provider or external link, which has no card; one whose card holds the provider alone;
// and one whose card holds the external link alone. Captures each at the five widths the feature's
// tickets name, as service-categories-<width>, service-no-card-<width>, service-unit-alone-<width>
// and service-link-alone-<width>, and the catalog that lists them, as services-cases-<width>.
//
//   scripts/dev-runtime-env.sh \
//     node scripts/capture-with-fixtures.ts scripts/screenshot-fixtures/service-page.ts <out-dir>

import type { Fixtures } from "../capture-with-fixtures.ts";
import { atWidths } from "./homepage-widths.ts";

const fixtures: Fixtures = async ({ admin, helpers, term, block }) => {
	const categories = [
		await term("service_category", "แจ้งปัญหาสุขภาพ"),
		await term(
			"service_category",
			"ขอข้อมูล ขอเอกสาร และบริการอื่นของสำนักงานสำหรับประชาชนและหน่วยงาน",
		),
	];

	const publishService = async (
		title: string,
		fields: { data: Record<string, unknown>; taxonomies?: Record<string, string[]> },
	) => {
		const slug = helpers.syntheticSlug("shot");
		const entry = await helpers.createSyntheticEntry(admin, "services", {
			slug,
			data: { title, ...fields.data },
			...(fields.taxonomies ? { taxonomies: fields.taxonomies } : {}),
		});
		if (!entry.result.ok) throw new Error(`service: ${helpers.nativeRefusalOf(entry.result)}`);
		const published = await helpers.publishEntry(admin, "services", entry.entryId!);
		if (!published.ok) throw new Error(`publish: ${helpers.nativeRefusalOf(published)}`);
		return { slug, id: entry.entryId! };
	};

	const categorised = await publishService("[ตัวอย่าง] ตรวจคัดกรองสุขภาพประจำปี", {
		data: {
			summary: "ตรวจคัดกรองโรคเรื้อรังตามสิทธิ\nที่หน่วยบริการสุขภาพในพื้นที่ของท่าน",
			ownership_type: "related_health_service",
			channels: [
				{ label: "ติดต่อหน่วยบริการสุขภาพที่ให้บริการด้วยตนเอง" },
				{ label: "ส่งเรื่องทางออนไลน์", url: "/contact/feedback" },
			],
			steps: [block("นำบัตรประจำตัวประชาชนไปที่หน่วยบริการ"), block("รับการตรวจตามนัด")],
		},
		taxonomies: { service_category: categories },
	});
	const bare = await publishService("[ตัวอย่าง] สอบถามขั้นตอนการรับบริการ", {
		data: { duration: "ตอบกลับภายใน 3 วันทำการ" },
	});

	const unitAlone = await publishService("[ตัวอย่าง] ขอใช้ห้องประชุม", {
		data: { provider_text: "กลุ่มงานตัวอย่าง สำนักงานตัวอย่าง" },
	});
	const linkAlone = await publishService("[ตัวอย่าง] แบบประเมินสุขภาพออนไลน์", {
		data: { external_url: "https://health-check.example.org/start" },
	});

	const area = await term("area", "ตำบลตัวอย่างเหนือ");
	const clinic = await term("facility_type", "โรงพยาบาลส่งเสริมสุขภาพตำบล");
	for (const healthService of [
		{
			data: {
				title: "[ตัวอย่าง] โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านตัวอย่าง",
				display_name: "[ตัวอย่าง] รพ.สต.บ้านตัวอย่าง",
				operational_status: "temporarily_closed",
				address: "99 หมู่ 9 ตำบลตัวอย่าง อำเภอสอง จังหวัดแพร่ 54120",
				coordinates: "18.471, 100.191",
			},
		},
		{
			data: {
				title: "[ตัวอย่าง] สถานีอนามัยบ้านตัวอย่างใต้",
				operational_status: "inactive",
				address: "12 หมู่ 4 ตำบลตัวอย่าง อำเภอสอง จังหวัดแพร่ 54120",
			},
		},
	]) {
		const entry = await helpers.createSyntheticEntry(admin, "health_services", {
			slug: helpers.syntheticSlug("shot"),
			data: healthService.data,
			taxonomies: { facility_type: [clinic], area: [area] },
			references: { offered_services: [categorised.id] },
		});
		if (!entry.result.ok) {
			throw new Error(`health service: ${helpers.nativeRefusalOf(entry.result)}`);
		}
		const published = await helpers.publishEntry(admin, "health_services", entry.entryId!);
		if (!published.ok) throw new Error(`publish: ${helpers.nativeRefusalOf(published)}`);
	}

	return [
		...atWidths("service-categories", `/services/${categorised.slug}`),
		...atWidths("service-no-card", `/services/${bare.slug}`),
		...atWidths("service-unit-alone", `/services/${unitAlone.slug}`),
		...atWidths("service-link-alone", `/services/${linkAlone.slug}`),
		...atWidths("services-cases", "/services"),
	];
};

export default fixtures;
