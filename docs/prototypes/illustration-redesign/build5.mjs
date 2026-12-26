// PROTOTYPE (throwaway): the Homepage as the pasted "Homepage Layout" document arranges it, on
// today's tokens. Question: does the Product Owner take this page layout, and which way on the
// points where the document and earlier decisions differ (Leadership's place, the hero's tone)?
// Run from the repository root: node .tmp/prototypes/redesign-home/build5.mjs <fonts-dir>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { art, icon, landscape, waves } from "./art.mjs";
import { KEPT_WORDS, titleSplitter } from "../../../src/lib/thai-title.ts";
import { c, LIVE, esc, url, img, nav, motion, here, leaders } from "./build.mjs";
import { makeShell } from "./shell.mjs";

const c2 = JSON.parse(readFileSync(join(here, "content2.json"), "utf8"));
const css = readFileSync(join(here, "styles5.css"), "utf8").replace("/* @@MOTION@@ */", motion) + "\n" + readFileSync(join(here, "shell.css"), "utf8");
const DC = "https://songhealth-dc.pages.dev";
// v9: the site's own rule for Thai titles (src/lib/thai-title.ts), with the words this page needs.
const runs = titleSplitter([...KEPT_WORDS, "เจ้าพนักงาน", "อ่านรายละเอียด", "พระบรมราชินีนาถ", "พระบรมราชชนนี", "บรมราชชนนี", "พันปีหลวง", "ระดับสี", "(รายวัน)", "สิ่งก่อสร้าง", "ประจำวันที่", "เฉพาะเจาะจง", "ศรีนครินทรา", "พัชรกิติยาภา", "มหาวชิรุณหิศ", "ราชานุเคราะห์", "บรมโอรสาธิราช", "มกุฎราชกุมาร", "เจ้าฟ้า", "รู้ตัวเลข", "เช็กเลข", "ส่งเสริมสุขภาพ", "โรงพยาบาล", "สุขภาพ"]);
const k = (t) => runs(t).map((r) => (r.keep ? `<span class="kw">${esc(r.text)}</span>` : esc(r.text))).join("");
/** A person's name breaks only at its spaces. */
const person = (t) => t.split(" ").map((p) => `<span class="kw">${esc(p)}</span>`).join(" ");

// ---------- More font sets to try (all OFL), embedded like the first two ----------
const fontsDir = process.argv[2];
const TH = "U+0E01-0E5B,U+200C-200D,U+25CC";
const LA = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212";
const family = (name, pkg, weights) =>
	weights
		.flatMap((w) =>
			["thai", "latin"].map(
				(sub) =>
					`@font-face{font-family:"${name}";font-weight:${w};font-style:normal;font-display:swap;src:url(data:font/woff2;base64,${readFileSync(join(fontsDir, `@fontsource/${pkg}/files/${pkg}-${sub}-${w}-normal.woff2`)).toString("base64")}) format("woff2");unicode-range:${sub === "thai" ? TH : LA};}`,
			),
		)
		.join("\n");
// The Product Owner's pick (2026-12-24): Mitr for headings, Anuphan for text. Both OFL-1.1.
const chosenFonts = [family("Mitr", "mitr", [500, 600]), family("Anuphan", "anuphan", [400, 500, 600])].join("\n");
const MAP = "https://www.google.com/maps/search/?api=1&amp;query=18.468839117609683%2C100.18344928465352";
const sample = '<span class="sample">ตัวอย่าง</span>';
const more = (t, h) => `<a class="more" href="${url(h)}"><span>${t}</span>${icon.arrow(18)}</a>`;
const head = (title, link, lead = "", extra = "") =>
	`<div class="sh"><div><h2>${k(title)}${extra}</h2>${lead ? `<p>${lead}</p>` : ""}</div>${link ? more(...link) : ""}</div>`;
const lucide = (inner, s = 20) =>
	`<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const mail = lucide('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>');
const phone = lucide(
	'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
);

// Two more illustrations in the set's own style: a book with a heart, a report with rising bars.
const il = (name, inner) => `<svg class="il il-${name}" viewBox="0 0 120 120" aria-hidden="true" focusable="false">${inner}</svg>`;
const book = il(
	"book",
	`<path class="p-lilac" d="M22 40c14-6 30-6 44 4 14-10 30-10 44-4v56c-14-6-30-6-44 4-14-10-30-10-44-4z"/>
<path class="sf" d="M14 32c14-6 30-6 44 4 14-10 30-10 44-4v56c-14-6-30-6-44 4-14-10-30-10-44-4z"/><path class="s" d="M58 36v56"/>
<path class="s s2" d="M24 48c8-2 16-2 24 1M24 60c8-2 16-2 24 1M24 72c8-2 16-2 24 1"/>
<g class="m m-beat"><path class="sf fp" d="M80 76c-12-8-13-18-7-21 4-2 6 1 7 4 1-3 3-6 7-4 6 3 5 13-7 21z"/></g>
<g class="m m-twinkle"><path class="s s2" d="M104 12v12M98 18h12"/></g>`,
);
const chart = il(
	"chart",
	`<rect class="p-sage" x="24" y="28" width="84" height="76" rx="10"/><rect class="sf" x="14" y="18" width="84" height="76" rx="10"/>
<path class="s s2" d="M26 80h60"/><rect class="sf fy" x="30" y="60" width="12" height="20" rx="3"/><rect class="sf fs" x="50" y="50" width="12" height="30" rx="3"/>
<g class="m m-rise"><rect class="sf fp" x="70" y="40" width="12" height="40" rx="3"/></g>
<g class="m m-drop"><path class="s" d="M32 46l18-10 16 4 18-12"/><circle class="d" cx="84" cy="28" r="3.4"/></g>`,
);

// ---------- 01 Header ----------
// Until 2026-12-26 (H47): the bar with the menu's seven entries. shell.mjs holds the shell since.
const headerBefore = (current) => `
<a class="skip" href="#main">ข้ามไปยังเนื้อหาหลัก</a>
<header class="hd"><div class="wrap hd-in"><a class="brand" href="${LIVE}/">${img(c.site.logo)}<span><b>${k(c.site.title)}</b><small>จังหวัดแพร่ กระทรวงสาธารณสุข</small></span></a>
<nav class="nav" aria-label="เมนูหลัก">${nav.map(([t, h], i) => `<a href="${url(h)}"${i === current ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>
<div class="hd-tools"><a class="hd-btn" href="${LIVE}/search" aria-label="ค้นหา">${icon.search(20)}</a>
<details class="menu"><summary class="hd-btn" aria-label="เมนู">${icon.menu(22)}</summary><nav aria-label="เมนูหลัก (มือถือ)">${nav.map(([t, h], i) => `<a href="${url(h)}"${i === current ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav></details></div>
</div></header>`;

// ---------- 02 Hero ----------
const featuredItem = c.news[2]; // a stand-in: the live site has no Featured item today
const hero = `
<section class="hero"><div class="floaters" aria-hidden="true">${["heart", "leaf", "shield", "megaphone"].map((a, i) => art[a].replace('class="il ', `class="il fl-${i + 1} `)).join("")}</div>
<div class="wrap hero-grid"><div class="hero-copy">
<h1 class="hero-id vh">สำนักงานสาธารณสุขอำเภอสอง จังหวัดแพร่</h1>
<p class="hero-head"><span>ดูแลสุขภาพ</span><span>เคียงข้างชุมชน</span><span>${k("เพื่อคนอำเภอสอง")}</span></p>
<p class="hero-sub">ศูนย์กลางข้อมูล บริการ และการประสานงานด้านสุขภาพของประชาชนในอำเภอสอง</p>
<form class="search" action="${LIVE}/search" role="search"><label class="vh" for="q">ค้นหาในเว็บไซต์</label>${icon.search(20)}
<input id="q" name="q" type="search" placeholder="ค้นหาในเว็บไซต์"><button class="btn" type="submit">ค้นหา</button></form></div>
<div class="ft">${art.megaphone.replace('class="il ', 'class="il f1 ')}${art.heart.replace('class="il ', 'class="il f2 ')}
<a class="ft-card" href="${url(featuredItem.href)}"><span class="ft-pic">${img(featuredItem.img, "", 'fetchpriority="high"')}</span>
<div class="ft-text"><span class="tag">เรื่องเด่น</span><time datetime="${featuredItem.datetime}">${featuredItem.date}</time>
<h2 class="ft-title">${k(featuredItem.title)}</h2><span class="ft-go">อ่านรายละเอียด ${icon.arrow(18)}</span></div></a></div>
</div>${waves()}</section>`;

// ---------- 04 Leadership ----------
const lead = (at) => `
<section class="lead at-${at}"><div class="wrap lead-in"><h2>ผู้บริหาร</h2>
<ul class="pp-row">${leaders.map((l) => `<li class="pp">${img(l.img)}<span><b>${person(l.name)}</b><span class="pp-role">${k(l.role)}</span></span></li>`).join("")}</ul>
${more("ผู้บริหารทั้งหมด", "/about/leadership")}</div></section>`;

// ---------- 03 Services: the document's six examples (the live site has no Service yet) ----------
const services = [
	[art.station, "t-mint", "ค้นหาหน่วยบริการ", "โรงพยาบาลและ รพ.สต. ในอำเภอสอง พร้อมเวลาเปิดบริการและแผนที่", "/health-services"],
	[art.syringe, "t-sky", "ฉีดวัคซีนไข้หวัดใหญ่ประจำปี", "รับวัคซีนไข้หวัดใหญ่ตามสิทธิที่หน่วยบริการสุขภาพที่เกี่ยวข้อง", "/services"],
	[art.complaint, "t-peach", "ร้องเรียน\u00a0/ เสนอแนะ", "ส่งเรื่องร้องเรียน ชมเชย หรือเสนอแนะทางออนไลน์", "/contact/feedback"],
	[book, "t-blue", "ความรู้สุขภาพ", "บทความดูแลสุขภาพและโรคตามฤดูกาล", "/health/content"],
	[art.folder, "t-sun", "ดาวน์โหลดเอกสาร", "แบบฟอร์มและเอกสารเผยแพร่ของสำนักงาน", "/documents"],
	[art.shield, "t-sage", "ตรวจสอบสิทธิหลักประกันสุขภาพ", "ตรวจสอบสิทธิการรักษาพยาบาลของตนเองทางออนไลน์", "/services"],
];
const svcWave =
	'<svg class="svc-wave" viewBox="0 0 400 160" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 84c70-50 130 30 210 0s120-70 190-30v106H0z"/><path d="M0 122c90-30 150 20 230 0s110-40 170-10v48H0z"/></svg>';
const servicesSec = `
<section class="sec services"><div class="wrap">${head("บริการประชาชน", ["บริการทั้งหมด", "/services"], "", sample)}
<ul class="svc-grid">${services
	.map(
		([a, t, name, sum, h]) => `<li><a class="svc ${t}" href="${url(h)}">${svcWave}<div class="svc-text"><h3 class="svc-name">${k(name)}</h3><span class="svc-sum">${sum}</span><span class="svc-go">${icon.arrow(20)}</span></div>${a}</a></li>`,
	)
	.join("")}</ul></div></section>`;

// ---------- 05 News: the latest five, without the Featured item ----------
const newsItems = [c.news[0], c.news[1], c.news[3], c.news[4], c2.news.items[5]];
const newsSec = `
<section class="sec news"><div class="wrap">${head("ข่าวประชาสัมพันธ์", ["ข่าวทั้งหมด", "/news"])}
<div class="nw-grid"><a class="nw-lead" href="${url(newsItems[0].href)}"><span class="pic">${img(newsItems[0].img, "", 'loading="lazy"')}</span>
<div><time datetime="${newsItems[0].datetime}">${newsItems[0].date}</time><h3>${k(newsItems[0].title)}</h3></div></a>
<ul class="nw-list">${newsItems
	.slice(1)
	.map(
		(n) => `<li><a class="nw-row" href="${url(n.href)}"><span class="pic">${img(n.img, "", 'loading="lazy"')}</span><div><time datetime="${n.datetime}">${n.date}</time><h3>${k(n.title)}</h3></div></a></li>`,
	)
	.join("")}</ul></div></div></section>`;

// ---------- 06 Announcements ----------
// Two groups, so procurement never crowds out recruitment (H16). The titles are live (2026-12-24);
// the closing date is a sample: no live Announcement has one, though the CMS has the field.
const closing = '<span class="an-close">ปิดรับ 30 ธ.ค. 2569</span>' + sample;
const tile = (a) => {
	const [day, ...rest] = a.date.split(" ");
	return `<time class="an-date" datetime="${a.datetime}"><b>${day}</b>${rest.join(" ")}</time>`;
};
const hasClosing = (a) => a.href.endsWith("directive-5");
const procurement = [
	c.announcements[0],
	{ title: "ประกาศผู้ชนะการเสนอราคา (ชื่อสมมติ รายการที่หนึ่ง ยาวสองบรรทัดบนโทรศัพท์)", date: "25 ก.ย. 2568", datetime: "2025-09-25", href: "/announcements/procurement-19" },
	{ title: "ประกาศผู้ชนะการเสนอราคา (ชื่อสมมติ รายการที่สอง)", date: "22 ก.ย. 2568", datetime: "2025-09-22", href: "/announcements/procurement-17" },
];
const group = (title, items) => `<div class="an-group"><div class="an-gh"><h3>${title}</h3>${more("ดูทั้งหมด", "/announcements").replace("<span>ดูทั้งหมด</span>", `<span>ดูทั้งหมด</span><span class="vh">${title}</span>`)}</div>
<ul>${items.map((a) => `<li><a class="an2" href="${url(a.href)}">${tile(a)}<div><h4 class="an2-title">${k(a.title)}</h4>${hasClosing(a) ? `<p class="an2-meta">${closing}</p>` : ""}</div></a></li>`).join("")}</ul></div>`;
const annSec = `
<section class="sec ann"><div class="wrap">${head("ประกาศ", null)}
<div class="an-groups">${group("รับสมัครงานและประกาศทั่วไป", c.announcements.slice(1))}${group("จัดซื้อจัดจ้าง", procurement)}</div></div></section>`;

// ---------- 07 Health Content ----------
const healthSec = `
<section class="sec health"><div class="wrap">${head("ความรู้สุขภาพ", ["ความรู้สุขภาพทั้งหมด", "/health/content"])}
<ul class="chips" aria-label="หัวข้อสุขภาพ">${c.topics.map(([t, h]) => `<li><a href="${url(h)}">${t}</a></li>`).join("")}</ul>
<ul class="hc-grid">${c.health
	.map(
		(h) => `<li><a class="hc" href="${url(h.href)}"><span class="hc-topic">${h.cat}</span><h3 class="hc-title">${k(h.title)}</h3><p class="hc-sum">${k(h.summary)}</p></a></li>`,
	)
	.join("")}</ul></div></section>`;

// ---------- 08 Health Service Discovery ----------
const pin =
	'<g class="m m-pin"><path class="ls-pin" d="M910 222c-15-19-22-29-22-40a22 22 0 0 1 44 0c0 11-7 21-22 40z"/><circle class="ls-pin-dot" cx="910" cy="182" r="7"/></g>';
const land = landscape("light").replace('<path class="ls-front"', `${pin}<path class="ls-front"`);
const discSec = `
<section class="disc"><div class="wrap disc-grid"><div>
<h2><span>หน่วยบริการสุขภาพ</span><span>ในอำเภอสอง</span></h2>
<p class="disc-lead">ค้นหาโรงพยาบาลและโรงพยาบาลส่งเสริมสุขภาพตำบล พร้อมข้อมูลติดต่อ เวลาเปิดบริการ และแผนที่</p>
<dl class="disc-nums"><div><dt>หน่วยบริการ</dt><dd>17</dd></div><div><dt>ตำบล</dt><dd>8</dd></div></dl></div>
<form class="disc-form" action="${LIVE}/health-services"><label>ตำบล<select name="area">${c.discovery.areas.map((a) => `<option>${a === "ทุกพื้นที่" ? "ทุกตำบล" : a}</option>`).join("")}</select></label>
<label>ชื่อหน่วยบริการ<input name="q" type="text" autocomplete="off"></label><button class="btn" type="submit">${icon.search(20)} ค้นหา</button>
${more("ดูหน่วยบริการทั้งหมด", "/health-services")}</form></div>${land}</section>`;

// ---------- 09 Activities ----------
const actSec = `
<section class="sec acts"><div class="wrap">${head("ภาพกิจกรรม", ["กิจกรรมทั้งหมด", "/activities"])}
<ul class="act-grid">${c.activities
	.map(
		(a, i) => `<li class="act${i === 0 ? " act-lead" : ""}"><a href="${url(a.href)}"><span class="act-pic">${img(a.img, "", 'loading="lazy"')}</span>
<div class="act-cap"><time datetime="${a.datetime}">${a.date}</time><h3 class="act-title">${k(a.title)}</h3></div></a></li>`,
	)
	.join("")}</ul></div></section>`;

// ---------- 10 Quick Access: three, none repeated elsewhere on the page (H17) ----------
const quick = [
	[art.ita, "ITA", "ความโปร่งใส", "/ita"],
	[art.folder, "คลังเอกสาร", "เอกสารดาวน์โหลด", "/documents"],
	[chart, "Songhealth Data Center", "สถิติและรายงานสุขภาพ", DC],
];
const quickSec = `
<section class="sec quick"><div class="wrap">${head("ข้อมูลและเอกสารสำคัญ", null, "", sample)}
<ul class="qa-grid">${quick.map(([a, t, s, h]) => `<li><a class="qa" href="${url(h)}">${a}<div><h3>${t}${h === DC ? ` ${icon.out(16)}<span class="vh">(เว็บไซต์อื่น)</span>` : ""}</h3><small>${s}</small></div></a></li>`).join("")}</ul></div></section>`;

// ---------- 11 Contact ----------
const contactSec = `
<section class="sec contact" id="contact"><div class="wrap ct-grid"><div class="ct">
<h2>ติดต่อสำนักงาน</h2><a class="tel" href="tel:054000000">054 000 000</a>
<div class="ct-acts"><a class="btn" href="${LIVE}/contact/feedback">ร้องเรียนและเสนอแนะ</a><a class="btn ghost" href="${LIVE}/contact">ข้อมูลติดต่อทั้งหมด ${icon.arrow(18)}</a></div></div>
<ul class="ct-list ct-place"><li>${icon.pin(20)}<span>9/1 ม.5 ต.บ้านกลาง อ.สอง จ.แพร่ 54120<br>
<a class="more" href="${MAP}" target="_blank" rel="noopener"><span>เปิดเส้นทางใน Google Maps</span>${icon.out(18)}<span class="vh">(เปิดในแท็บใหม่)</span></a></span></li>
<li>${mail}<a href="mailto:office@example.com">office@example.com</a></li>
<li>${icon.clock(20)}<span>จันทร์–ศุกร์ 08:30–16:30 น. เว้นวันหยุดราชการ</span></li>
<li>${lucide('<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>')}<span><span class="ct-fb">Facebook ${icon.out(16)}</span>${sample}</span></li></ul>
</div></section>`;

// ---------- 12 Footer ----------
const footerBefore = `
<footer class="ft-site"><div class="wrap"><div class="ft-grid">
<div><a class="brand" href="${LIVE}/">${img(c.site.logo)}<span><b>${k(c.site.title)}</b><small>จังหวัดแพร่ กระทรวงสาธารณสุข</small></span></a></div>
<nav aria-label="เมนูหลักท้ายหน้า"><h2>เมนูหลัก</h2><ul>${nav
	.slice(1)
	.map(([t, h]) => `<li><a href="${url(h)}">${t}</a></li>`)
	.join("")}</ul></nav></div>
<nav class="ft-bottom" aria-label="ลิงก์ท้ายหน้า">${c.footerLinks.map(([t, h]) => `<a href="${url(h)}">${t}</a>`).join("")}</nav></div></footer>`;

const bar = `
<aside class="pbar" aria-label="ตัวเลือกของ prototype">
<fieldset><legend>เรื่องเด่น</legend><input type="checkbox" id="feat" checked><label for="feat">แสดง</label></fieldset>
</aside>`;

// The menu closes with Escape, a click outside it, or focus leaving it, as the live site's does.
const scriptBefore = `<script>
const menu = document.querySelector("details.menu");
const button = menu.querySelector("summary");
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && menu.open) { menu.open = false; button.focus(); } });
document.addEventListener("pointerdown", (e) => { if (!menu.contains(e.target)) menu.open = false; });
menu.addEventListener("focusout", (e) => { if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false; });
</script>`;

void [headerBefore, footerBefore, scriptBefore];
const shell = makeShell({ brand: `<a class="brand" href="${LIVE}/">${img(c.site.logo)}<span><b>${k(c.site.title)}</b><small>จังหวัดแพร่ กระทรวงสาธารณสุข</small></span></a>`, url, icon });
const headerFor = shell.headerFor;
const footer = shell.footerFor(true);
const innerFooter = shell.footerFor(false);
const script = shell.script;

const html = `<!doctype html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><meta name="theme-color" content="#ffffff"><title>Prototype · หน้าแรก Songhealth ตามเอกสาร Homepage Layout</title>
<style>${chosenFonts}\n${css}</style></head>
<body>${headerFor(0)}<main id="main">${hero}${lead(1)}${servicesSec}${newsSec}${annSec}${healthSec}${actSec}${quickSec}${contactSec}</main>${footer}${bar}${script}</body></html>`;
mkdirSync(join(here, "out"), { recursive: true });
writeFileSync(join(here, "out", "songhealth-home-layout.html"), html);
console.log("songhealth-home-layout.html", Math.round(html.length / 1024) + " kB");

// The inner pages (build6.mjs) stand on the same parts.
export { c, c2, chosenFonts, css, footer, innerFooter, headerFor, icon, img, k, LIVE, mail, more, phone, script, url, art, book, chart, waves, here, esc };
