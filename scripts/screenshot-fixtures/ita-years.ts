// Screenshot content for the ITA landing and a fiscal year's page (Feature 021 #709; spec #692
// "ITA") in the states the demo dataset does not hold, whose one fiscal year is 2570: nine fiscal
// years, and in 2569 a MOIT with a title of 175 characters, the longest of the office's published
// ITA content (scripts/screenshot-fixtures/ita-cases.ts), one with neither Evidence nor a last
// update, and one numbered 100. Captures the landing and the year's page at the five widths the
// feature's tickets name, as ita-nine-years-<width> and ita-year-cases-<width>.
//
//   scripts/dev-runtime-env.sh \
//     node scripts/capture-with-fixtures.ts scripts/screenshot-fixtures/ita-years.ts <dir>

import type { Fixtures } from "../capture-with-fixtures.ts";
import { atWidths } from "./homepage-widths.ts";

const YEAR = 2569;
const OTHER_YEARS = [2568, 2567, 2566, 2565, 2564, 2563, 2562];

const LONG = "ตัวชี้วัดสมมุติสำหรับทดสอบการแสดงผลชื่อที่ยาวมากของหน้าเว็บไซต์ "
	.repeat(3)
	.slice(0, 164)
	.trimEnd();

const fixtures: Fixtures = async ({ admin, helpers }) => {
	const publish = async (year: number, number: number, title: string, isBare = false) => {
		const entry = await helpers.createSyntheticEntry(admin, "moit", {
			slug: helpers.syntheticSlug(`shot-moit-${number}-${year}`),
			data: {
				title: `[ตัวอย่าง] ${title}`,
				fiscal_year: year,
				number,
				...(isBare ? {} : { updated_on: "2026-10-30T03:00:00.000Z" }),
				evidence: isBare
					? []
					: [
							{
								_type: "ita_link",
								label: "หลักฐานสมมุติ",
								url: "/about",
								round: "ไม่ระบุรอบ",
								current: false,
							},
						],
			},
		});
		if (!entry.result.ok) throw new Error(`moit: ${helpers.nativeRefusalOf(entry.result)}`);
		await helpers.publishEntryAt(admin, "moit", entry.entryId!);
	};

	await publish(YEAR, 1, LONG);
	await publish(YEAR, 2, "ตัวชี้วัดสมมุติที่ยังไม่มีหลักฐาน", true);
	await publish(YEAR, 100, "ตัวชี้วัดสมมุติลำดับสามหลัก");
	for (const year of OTHER_YEARS) await publish(year, 1, "ตัวชี้วัดสมมุติของปีก่อน");

	return [...atWidths("ita-nine-years", "/ita"), ...atWidths("ita-year-cases", `/ita/${YEAR}`)];
};

export default fixtures;
