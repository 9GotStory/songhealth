// Screenshot content for the Homepage's Leadership strip, Service cards and Quick Access (Feature
// 021 #695; spec #692 "The Homepage"): the demo dataset's Homepage with its six Services, a third
// Leadership, who has no picture, after the dataset's two, and three shortcuts in the Quick Access
// menu, which the dataset leaves empty, the last to another website. Captures / at the five widths
// the feature's tickets name.

import type { Fixtures } from "../capture-with-fixtures.ts";
import { HOMEPAGE_WIDTHS } from "./homepage-widths.ts";

const fixtures: Fixtures = async ({ admin, helpers, homepageMenus }) => {
	const third = await helpers.createSyntheticEntry(admin, "personnel", {
		slug: helpers.syntheticSlug("shot"),
		data: {
			title: "[ตัวอย่าง] ธนพล รักษ์ดี",
			current_assignment: "ผู้ช่วยสาธารณสุขอำเภอสอง",
			public_visible: true,
			leadership_order: 99,
		},
	});
	if (!third.result.ok) throw new Error(`personnel: ${helpers.nativeRefusalOf(third.result)}`);
	const published = await helpers.publishEntry(admin, "personnel", third.entryId!);
	if (!published.ok) throw new Error(`publish: ${helpers.nativeRefusalOf(published)}`);
	await homepageMenus({
		quickAccess: [
			{ label: "ITA", url: "/ita" },
			{ label: "คลังเอกสาร", url: "/documents" },
			{ label: "Songhealth Data Center", url: "https://songhealth-dc.pages.dev" },
		],
	});
	return HOMEPAGE_WIDTHS.map((width) => ({
		name: `home-quick-access-${width}`,
		path: `/@${width}`,
	}));
};

export default fixtures;
