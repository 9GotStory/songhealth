// Screenshot content for the Health Service Directory (#57; Feature 021 #706): published Health
// Services across two Areas, one temporarily closed and one inactive, and Services one of them
// offers. Captures /health-services plain, filtered by Area and name and filtered to nothing, and
// three Health Service pages, the last without a card, at the five widths the feature's tickets
// name.
//
//   scripts/dev-runtime-env.sh node scripts/capture-with-fixtures.ts \
//     scripts/screenshot-fixtures/health-services.ts <out-dir>

import type { Fixtures } from "../capture-with-fixtures.ts";
import { atWidths } from "./homepage-widths.ts";

const SERVICES = [
	"[ตัวอย่าง] ฉีดวัคซีนไข้หวัดใหญ่ประจำปี",
	"[ตัวอย่าง] ตรวจคัดกรองเบาหวานและความดันโลหิตสูง",
	"[ตัวอย่าง] ฝากครรภ์และตรวจสุขภาพหญิงตั้งครรภ์",
];

const HEALTH_SERVICES = [
	{
		key: "hospital",
		title: "[ตัวอย่าง] โรงพยาบาลสอง",
		code: "00000",
		displayName: undefined,
		type: "โรงพยาบาลชุมชน",
		areas: ["ตำบลบ้านกลาง", "ตำบลห้วยหม้าย"],
		affiliation: "สำนักงานสาธารณสุขจังหวัดแพร่ กระทรวงสาธารณสุข",
		status: "active",
		address: "123 หมู่ 1 ตำบลบ้านกลาง อำเภอสอง จังหวัดแพร่ 54120",
		hours: "ผู้ป่วยนอก จันทร์–ศุกร์ 08.00–16.00 น.\nห้องฉุกเฉิน ทุกวัน 24 ชั่วโมง",
		contact: "โทร 054 000 100\nห้องฉุกเฉิน โทร 1669",
		coordinates: "18.4719, 100.1953",
		offers: [0, 1, 2],
	},
	{
		key: "ban-klang",
		code: undefined,
		title: "[ตัวอย่าง] โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านกลาง",
		displayName: "[ตัวอย่าง] รพ.สต.บ้านกลาง",
		type: "โรงพยาบาลส่งเสริมสุขภาพตำบล",
		areas: ["ตำบลบ้านกลาง"],
		affiliation: "องค์การบริหารส่วนจังหวัดแพร่",
		status: "temporarily_closed",
		address: "45 หมู่ 3 ตำบลบ้านกลาง อำเภอสอง จังหวัดแพร่ 54120",
		hours: "จันทร์–ศุกร์ 08.30–16.30 น.",
		contact: "โทร 054 000 200",
		coordinates: "18.4602, 100.1801",
		offers: [1, 0],
	},
	{
		key: "huai-mai",
		code: undefined,
		title: "[ตัวอย่าง] โรงพยาบาลส่งเสริมสุขภาพตำบลห้วยหม้าย",
		displayName: "[ตัวอย่าง] รพ.สต.ห้วยหม้าย",
		type: "โรงพยาบาลส่งเสริมสุขภาพตำบล",
		areas: ["ตำบลห้วยหม้าย"],
		affiliation: "องค์การบริหารส่วนจังหวัดแพร่",
		status: "active",
		address: "7 หมู่ 5 ตำบลห้วยหม้าย อำเภอสอง จังหวัดแพร่ 54120",
		hours: "จันทร์–ศุกร์ 08.30–16.30 น.",
		contact: "โทร 054 000 300",
		coordinates: "18.5011, 100.2207",
		offers: [],
	},
	{
		key: "old-station",
		code: undefined,
		title: "[ตัวอย่าง] สถานีอนามัยบ้านเหล่า",
		displayName: undefined,
		type: "สถานีอนามัย",
		areas: ["ตำบลห้วยหม้าย"],
		affiliation: undefined,
		status: "inactive",
		address: undefined,
		hours: undefined,
		contact: undefined,
		coordinates: undefined,
		offers: [],
	},
] as const;

const fixtures: Fixtures = async ({ admin, helpers, term }) => {
	const services: string[] = [];
	for (const title of SERVICES) {
		const entry = await helpers.createSyntheticEntry(admin, "services", {
			slug: helpers.syntheticSlug("shot"),
			data: { title },
		});
		if (!entry.result.ok) throw new Error(`service: ${helpers.nativeRefusalOf(entry.result)}`);
		const published = await helpers.publishEntry(admin, "services", entry.entryId!);
		if (!published.ok) throw new Error(`publish: ${helpers.nativeRefusalOf(published)}`);
		services.push(entry.entryId!);
	}
	const slugs = new Map<string, string>();
	for (const healthService of HEALTH_SERVICES) {
		const slug = helpers.syntheticSlug("shot");
		const areas: string[] = [];
		for (const area of healthService.areas) areas.push(await term("area", area));
		const entry = await helpers.createSyntheticEntry(admin, "health_services", {
			slug,
			data: {
				title: healthService.title,
				...(healthService.code ? { facility_code: healthService.code } : {}),
				...(healthService.displayName ? { display_name: healthService.displayName } : {}),
				operational_status: healthService.status,
				...(healthService.affiliation ? { affiliation_text: healthService.affiliation } : {}),
				...(healthService.address ? { address: healthService.address } : {}),
				...(healthService.hours ? { opening_hours: healthService.hours } : {}),
				...(healthService.contact ? { public_contact: healthService.contact } : {}),
				...(healthService.coordinates ? { coordinates: healthService.coordinates } : {}),
			},
			taxonomies: {
				facility_type: [await term("facility_type", healthService.type)],
				area: areas,
			},
			references: { offered_services: healthService.offers.map((index) => services[index]) },
		});
		if (!entry.result.ok)
			throw new Error(`health service: ${helpers.nativeRefusalOf(entry.result)}`);
		const published = await helpers.publishEntry(admin, "health_services", entry.entryId!);
		if (!published.ok) throw new Error(`publish: ${helpers.nativeRefusalOf(published)}`);
		slugs.set(healthService.key, slug);
	}
	const banKlang = await term("area", "ตำบลบ้านกลาง");
	return [
		...atWidths("health-services-list", "/health-services"),
		...atWidths(
			"health-services-filtered",
			`/health-services?area=${banKlang}&name=${encodeURIComponent("รพ.สต.")}`,
		),
		...atWidths(
			"health-services-none",
			`/health-services?name=${encodeURIComponent("ไม่มีชื่อนี้")}`,
		),
		...atWidths("health-service-hospital", `/health-services/${slugs.get("hospital")}`),
		...atWidths("health-service-closed", `/health-services/${slugs.get("ban-klang")}`),
		...atWidths("health-service-centred", `/health-services/${slugs.get("old-station")}`),
	];
};

export default fixtures;
