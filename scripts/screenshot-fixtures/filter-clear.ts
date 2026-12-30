// Screenshot content for the filter forms' clear action (#197; spec #190, the clear
// action): each of the two lists narrowed by an applied filter to a published entry made here,
// so the clear link shows. Each list is captured whole, since a close-up would draw its selects
// open (scripts/capture-screenshots.mjs), at the widths the ticket names and both sides of the
// 640 px edge.

import type { Fixtures } from "../capture-with-fixtures.ts";

const WIDTHS = [320, 375, 639, 640, 1440];
const FISCAL_YEAR = 2569;
const NAME_WORD = "รพ.สต.";

const fixtures: Fixtures = async ({ admin, helpers, term }) => {
	const publish = (collection: string, { id }: { id: string }) =>
		helpers.publishEntryAt(admin, collection, id);
	const type = await term("document_type", "ตัวอย่างประเภทเอกสาร");
	const topic = await term("topic", "ตัวอย่างประเด็นสุขภาพ");
	const area = await term("area", "ตัวอย่างตำบล");

	await publish(
		"documents",
		await helpers.createSyntheticDocument(admin, "shot", {
			data: { title: "[ตัวอย่าง] เอกสารตามตัวกรองที่เลือก", fiscal_year: FISCAL_YEAR },
			taxonomies: { document_type: [type], topic: [topic] },
		}),
	);
	await publish(
		"health_services",
		await helpers.createSyntheticHealthService(admin, "shot", {
			data: { title: `[ตัวอย่าง] ${NAME_WORD}ตามตำบลที่เลือก` },
			taxonomies: { area: [area] },
		}),
	);

	const lists = [
		{ name: "documents-clear", path: `/documents?type=${type}&topic=${topic}&year=${FISCAL_YEAR}` },
		{
			name: "health-services-clear",
			path: `/health-services?area=${area}&name=${encodeURIComponent(NAME_WORD)}`,
		},
	];
	return lists.flatMap(({ name, path }) =>
		WIDTHS.map((width) => ({ name: `${name}-${width}`, path: `${path}@${width}` })),
	);
};

export default fixtures;
