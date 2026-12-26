// The shell every page of the prototype stands in, as picked on 2026-12-26 (#692 comment
// 8097192458): a white bar with the emblem, the name, the search link and one button; the button
// opens a panel of the menu's six entries with their pages; the footer is a dark card. Its
// measures are in `shell.css`.
const GROUPS = [
	{ key: "about", label: "เกี่ยวกับเรา", href: "/about", links: [["โครงสร้างองค์กร", "/about/organization"], ["ผู้บริหาร", "/about/leadership"], ["บุคลากร", "/about/personnel"], ["นโยบาย แผน และผลการดำเนินงาน", "/about"]] },
	{ key: "news", label: "ข่าวสาร", href: "/news", links: [["ข่าวประชาสัมพันธ์", "/news"], ["กิจกรรม", "/activities"], ["ประกาศ", "/announcements"], ["จัดซื้อจัดจ้าง", "/announcements?type=procurement"]] },
	{ key: "services", label: "บริการประชาชน", href: "/services", links: [["บริการทั้งหมด", "/services"], ["สถานบริการสุขภาพ", "/health-services"], ["ร้องเรียน ชมเชย เสนอแนะ", "/contact/feedback"]] },
	{ key: "health", label: "ข้อมูลสุขภาพ", href: "/health", links: [["ความรู้สุขภาพ", "/health/content"], ["รายงานสุขภาพ", "/health/reports"], ["ข่าวสุขภาพ", "/news/health"]] },
	{ key: "documents", label: "เอกสารเผยแพร่", href: "/documents", links: [["เอกสารทั้งหมด", "/documents"]] },
	{ key: "ita", label: "ITA", href: "/ita", links: [["การประเมินคุณธรรมและความโปร่งใส", "/ita"]] },
];
// The old menu's seven entries by their place, as the builders name a page's section: the entry
// that holds it.
const SECTION = [null, "about", "news", "services", "health", "documents", "ita"];

/**
 * The shell's parts. `brand` is the emblem and the name as a link; `url` turns a site address into
 * a link.
 */
export const makeShell = ({ brand, url, icon }) => {
	const a = ([t, h]) => `<a href="${url(h)}">${t}</a>`;
	const tel = `<a class="ft-tel" href="tel:054000000">054 000 000</a>`;
	const hours = "จันทร์–ศุกร์ 08:30–16:30 น.";
	const panel = (current, home) => `<div class="sx-panel"><div class="sx-groups">${GROUPS.map((g) => `<section><h2><a href="${url(g.href)}"${g.key === current ? ' aria-current="true"' : ""}>${g.label}</a></h2><ul>${g.links.map((l) => `<li>${a(l)}</li>`).join("")}</ul></section>`).join("")}</div>
<p class="sx-panel-foot"><a class="btn" href="${url("/contact")}">ติดต่อเรา</a>${home ? "" : `<a class="sx-tel" href="tel:054000000">054 000 000</a><span>${hours}</span>`}</p></div>`;
	return {
		/** `section` is the old menu's place of the page's section; 0 is the Homepage. */
		headerFor: (section) => `
<a class="skip" href="#main">ข้ามไปยังเนื้อหาหลัก</a>
<header class="hd sx"><div class="wrap hd-in">${brand}
<div class="hd-tools"><a class="hd-btn" href="${url("/search")}" aria-label="ค้นหา">${icon.search(20)}</a>
<details class="sx-menu"><summary class="sx-menu-btn">${icon.menu(22)}<span>เมนู</span></summary><nav aria-label="เมนูหลัก">${panel(SECTION[section], section === 0)}</nav></details></div></div></header>`,
		footerFor: (home) => `
<footer class="zf"><div class="wrap"><div class="ft-site zf-card"><div class="zf-top">${brand}${home ? "" : `<div class="zf-tel"><h2>ติดต่อสำนักงาน</h2>${tel}<p>${hours}</p></div>`}</div>
<nav class="zf-line" aria-label="เมนูหลักท้ายหน้า">${GROUPS.map((g) => a([g.label, g.href])).join("")}</nav>
<p class="zf-bottom">${a(["ติดต่อเรา", "/contact"])}${a(["นโยบายความเป็นส่วนตัว", "/pages/privacy"])}${a(["การเข้าถึงเว็บไซต์", "/pages/accessibility"])}</p></div></div></footer>`,
		// The panel closes with Escape, a press outside it, or focus leaving it, as the live site's
		// menu does.
		script: `<script>
const menu = document.querySelector("details.sx-menu");
const button = menu.querySelector("summary");
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && menu.open) { menu.open = false; button.focus(); } });
document.addEventListener("pointerdown", (e) => { if (!menu.contains(e.target)) menu.open = false; });
menu.addEventListener("focusout", (e) => { if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false; });
</script>`,
	};
};
