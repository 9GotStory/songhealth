// Screenshot content for the Homepage with four Frequently Used Services and four Quick Access
// shortcuts (Feature 021 #695; spec #692 "With fewer items"): the demo dataset's Homepage with the
// first four of its published Services in the Services menu, so the cards go two to a row from
// 640 px, and four shortcuts, which go two to a row from 640 px and four from 1,024 px. Captures /
// at the five widths the feature's tickets name.

import type { Fixtures } from "../capture-with-fixtures.ts";
import { HOMEPAGE_WIDTHS } from "./homepage-widths.ts";

const fixtures: Fixtures = async ({ admin, helpers, homepageMenus }) => {
	const services = (await helpers.listPublishedEntries(admin, "services")).slice(0, 4);
	if (services.length < 4) throw new Error("the runtime holds fewer than four published Services");
	await homepageMenus({
		services: services.map(({ id, data }) =>
			helpers.pickedMenuItem("services", { id, title: String(data?.title) }),
		),
		quickAccess: [
			{ label: "ITA", url: "/ita" },
			{ label: "คลังเอกสาร", url: "/documents" },
			{ label: "หน่วยบริการสุขภาพ", url: "/health-services" },
			{ label: "ร้องเรียนและเสนอแนะ", url: "/contact/feedback" },
		],
	});
	return HOMEPAGE_WIDTHS.map((width) => ({
		name: `home-four-services-${width}`,
		path: `/@${width}`,
	}));
};

export default fixtures;
