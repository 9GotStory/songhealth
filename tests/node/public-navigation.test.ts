// The breadcrumb the shell derives for an inner page (#86; spec #51 user story 5, `03` §14), and
// the main navigation's entries and their pages (`03` §2; Feature 021 #693, comments 8097453330 and
// 8097722788).
//
// - It leads with หน้าแรก and the main-navigation section the page declares, then the page's own
//   crumbs, and ends with the current page as text without a link.
// - A section's landing page has no crumbs of its own, so its breadcrumb ends at the section.
// - A page that belongs to no section follows หน้าแรก directly.
// - The main navigation has six entries and หน้าแรก is none of them. ITA is the last. The shell
//   marks it as the page on the ITA landing and as the current section on a year's page and a
//   MOIT's.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { MAIN_NAVIGATION, breadcrumbTrail, currentMark } from "../../src/lib/navigation.ts";

describe("breadcrumbTrail", () => {
	it("leads a page with หน้าแรก and its section, as `03` §14's examples read", () => {
		assert.deepEqual(breadcrumbTrail("news", [{ label: "ชื่อข่าว" }]), [
			{ label: "หน้าแรก", href: "/" },
			{ label: "ข่าวสาร", href: "/news" },
			{ label: "ชื่อข่าว" },
		]);
		assert.deepEqual(
			breadcrumbTrail("health", [
				{ label: "ความรู้สุขภาพ", href: "/health/content" },
				{ label: "ชื่อเรื่อง" },
			]),
			[
				{ label: "หน้าแรก", href: "/" },
				{ label: "ข้อมูลสุขภาพ", href: "/health" },
				{ label: "ความรู้สุขภาพ", href: "/health/content" },
				{ label: "ชื่อเรื่อง" },
			],
		);
	});

	it("leads an ITA page through ITA and its fiscal year, as หน้าแรก › ITA › ปีงบประมาณ › MOIT reads", () => {
		assert.deepEqual(
			breadcrumbTrail("ita", [
				{ label: "ปีงบประมาณ 2570", href: "/ita/2570" },
				{ label: "MOIT 2" },
			]),
			[
				{ label: "หน้าแรก", href: "/" },
				{ label: "ITA", href: "/ita" },
				{ label: "ปีงบประมาณ 2570", href: "/ita/2570" },
				{ label: "MOIT 2" },
			],
		);
	});

	it("ends a section's landing page at the section, as the current page", () => {
		assert.deepEqual(breadcrumbTrail("services", []), [
			{ label: "หน้าแรก", href: "/" },
			{ label: "บริการประชาชน" },
		]);
	});

	it("follows หน้าแรก directly on a page that belongs to no section", () => {
		assert.deepEqual(breadcrumbTrail(undefined, [{ label: "ติดต่อเรา" }]), [
			{ label: "หน้าแรก", href: "/" },
			{ label: "ติดต่อเรา" },
		]);
	});
});

describe("the main navigation", () => {
	it("has six entries, each over its own pages, and หน้าแรก is none of them", () => {
		assert.deepEqual(
			MAIN_NAVIGATION.map(({ label, href, pages }) => [
				label,
				href,
				pages.map((page) => [page.label, page.href]),
			]),
			[
				[
					"เกี่ยวกับเรา",
					"/about",
					[
						["โครงสร้างองค์กร", "/about/organization"],
						["ผู้บริหาร", "/about/leadership"],
						["บุคลากร", "/about/personnel"],
						["นโยบาย แผน และผลการดำเนินงาน", "/about"],
					],
				],
				[
					"ข่าวสาร",
					"/news",
					[
						["ข่าวประชาสัมพันธ์", "/news"],
						["กิจกรรม", "/activities"],
						["ประกาศ", "/announcements"],
						["จัดซื้อจัดจ้าง", "/announcements?type=procurement"],
					],
				],
				[
					"บริการประชาชน",
					"/services",
					[
						["บริการทั้งหมด", "/services"],
						["สถานบริการสุขภาพ", "/health-services"],
						["ร้องเรียน ชมเชย เสนอแนะ", "/contact/feedback"],
					],
				],
				[
					"ข้อมูลสุขภาพ",
					"/health",
					[
						["ความรู้สุขภาพ", "/health/content"],
						["รายงานสุขภาพ", "/health/reports"],
						["ข่าวสุขภาพ", "/news/health"],
					],
				],
				["เอกสารเผยแพร่", "/documents", [["เอกสารทั้งหมด", "/documents"]]],
				["ITA", "/ita", [["การประเมินคุณธรรมและความโปร่งใส", "/ita"]]],
			],
		);
	});

	it("ends with ITA, the page on the ITA landing and the current section on a year's page and a MOIT's", () => {
		const ita = MAIN_NAVIGATION[MAIN_NAVIGATION.length - 1];
		assert.deepEqual({ label: ita.label, href: ita.href }, { label: "ITA", href: "/ita" });
		assert.equal(currentMark(ita, "ita", "/ita"), "page");
		assert.equal(currentMark(ita, "ita", "/ita/2570"), "true");
		assert.equal(currentMark(ita, "ita", "/ita/moit-2-2570"), "true");
		assert.equal(currentMark(ita, "documents", "/documents"), undefined);
	});
});
