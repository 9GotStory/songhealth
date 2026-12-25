// PROTOTYPE (throwaway): the News list and a News page, on the signed-off Homepage's parts.
// Questions: does the list read better as picture cards or as rows; does a News page that follows
// its picture's shape work for a portrait poster, a landscape picture and a poster with a long
// text? Run from the repository root: node .tmp/prototypes/redesign-home/build6.mjs <fonts-dir>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { art, book, chart, c2, chosenFonts, css, esc, footer, headerFor, here, icon, img, k, LIVE, more, script, url, waves } from "./build5.mjs";

const c3 = JSON.parse(readFileSync(join(here, "content3.json"), "utf8"));
const css6 = readFileSync(join(here, "styles6.css"), "utf8");
const NEWS = 2; // the menu's "ข่าวสาร"
// The prototype's own pages link to each other; every other link goes to the live site.
const pages = { "/news": "news-list.html", "/news/news-360": "news-portrait.html", "/news/news-259": "news-landscape.html", "/news/news-288": "news-square.html", "/news/news-255": "news-text.html", "/announcements": "announcements.html", "/announcements/directive-5": "announcement-open.html", "/announcements/procurement-20": "announcement-file.html", "/activities": "activities.html", "/activities/news-404": "activity-photos.html", "/activities/news-406": "activity-square.html", "/activities/news-397": "activity-poster.html", "/news/health": "news-health.html", "/health/content": "health-content.html", "/services": "services.html", "/health-services": "health-services.html", "/health-services/11170": "health-service-hospital.html", "/health-services/06421": "health-service-huamueang.html", "/health-services/10368": "health-service-maeram.html", "/documents": "documents.html", "/documents/plan-18": "document-plan.html", "/documents/plan-12": "document-old.html" };
const to = (h) => pages[h] ?? url(h);

// The inner pages' footer says how to reach the office: they have no Contact section.
const innerFooter = footer.replace('<nav aria-label="เมนูหลักท้ายหน้า">', `<div class="ft-contact"><h2>ติดต่อสำนักงาน</h2><a class="ft-tel" href="tel:054000000">054 000 000</a><p>จันทร์–ศุกร์ 08:30–16:30 น.</p></div>
<nav aria-label="เมนูหลักท้ายหน้า">`).replace('class="ft-grid"', 'class="ft-grid ft-inner"');

const crumbs = (items) => `<nav class="crumbs" aria-label="เส้นทางหน้า"><ol>${items
	.map(([t, h]) => (h ? `<li><a href="${h}">${t}</a></li>` : `<li aria-current="page"><span>${k(t)}</span></li>`))
	.join("")}</ol></nav>`;

const page = (file, title, body, bar = "", section = NEWS) => {
	const html = `<!doctype html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><meta name="theme-color" content="#ffffff"><title>Prototype · ${title}</title>
<style>${chosenFonts}\n${css}\n${css6}</style></head>
<body class="inner">${headerFor(section)}<main id="main">${body}</main>${innerFooter}${bar}${script}</body></html>`;
	writeFileSync(join(here, "out", file), html);
	console.log(file, Math.round(html.length / 1024) + " kB");
};

// ---------- The Homepage's parts, for every inner page (H28, H29) ----------
// The hero with the breadcrumb at its top: words at the left and the white card with two drawings
// at the right; with no card, the Homepage's hero without a Featured item (one centred column, the
// drawings around).
const isPoster = (i) => i.w / i.h < 0.9;
const pair = (a, b) => art[a].replace('class="il ', 'class="il f1 ') + art[b].replace('class="il ', 'class="il f2 ');
const around = (names) => `<div class="floaters" aria-hidden="true">${names.map((a, i) => (a ? art[a].replace('class="il ', `class="il fl-${i + 1} `) : "")).join("")}</div>`;
const hero = (trail, copy, card, { next = "", drawn = [] } = {}) => `<section class="hero ah${card ? "" : " ah-center"}"${next ? ` style="--next: ${next}"` : ""}>${card ? "" : around(drawn)}<div class="wrap">${crumbs(trail)}</div>
<div class="wrap hero-grid"><div class="hero-copy">${copy}</div>${card ? `<div class="ft">${card}</div>` : ""}</div>${waves()}</section>`;
const hHead = (title, link, lead = "") => `<div class="sh"><div><h2>${k(title)}</h2>${lead ? `<p>${lead}</p>` : ""}</div>${link ? `<a class="more" href="${link[1]}"><span>${link[0]}</span>${icon.arrow(18)}</a>` : ""}</div>`;
// The newest item of a list, in the hero's card.
const newest = (x, go) => `<a class="ft-card" href="${to(x.href)}"><span class="ft-pic">${img(x.img, "", 'fetchpriority="high"')}</span>
<div class="ft-text"><span class="tag">ล่าสุด</span><time datetime="${x.datetime}">${x.date}</time><h2 class="ft-title">${k(x.title)}</h2><span class="ft-go">${go} ${icon.arrow(18)}</span></div></a>`;
// The Homepage's small card, for the latest items at a page's foot.
// A News picture has words to read, so `whole` shows it uncropped whatever its shape.
const small = (x, whole = false) => `<li class="act"><a href="${to(x.href)}"><span class="act-pic${whole || isPoster(x.img) ? " is-poster" : ""}">${img(x.img, "", 'loading="lazy"')}</span><div class="act-cap"><time datetime="${x.datetime}">${x.date}</time><h3 class="act-title">${k(x.title)}</h3></div></a></li>`;

// ---------- /news ----------
const items = c2.news.items;
const card = (n, i) => `<li><a class="nc" href="${to(n.href)}"><span class="nc-pic">${img(n.img, "", i < 3 ? "" : 'loading="lazy"')}</span>
<div class="nc-text"><time datetime="${n.datetime}">${n.date}</time><h3 class="nc-title">${k(n.title)}</h3></div></a></li>`;
page(
	"news-list.html",
	"ข่าวประชาสัมพันธ์",
	`${hero(
		[["หน้าแรก", "songhealth-home-layout.html"], ["ข่าวสาร", null]],
		`<h1 class="ah-h1 ah-big">${k("ข่าวประชาสัมพันธ์")}</h1><p class="hero-sub">${k("ข่าวและประชาสัมพันธ์จากสำนักงานสาธารณสุขอำเภอสอง")}</p>
<ul class="chips ah-chips" aria-label="มุมมองข่าว"><li><a href="news-list.html" aria-current="page">ข่าวทั้งหมด</a></li><li><a href="news-health.html">ข่าวสุขภาพ</a></li></ul>`,
		pair("megaphone", "heart") + newest(items[0], "อ่านรายละเอียด"),
	)}
<section class="sec ah-white"><div class="wrap">${hHead("ข่าวก่อนหน้านี้", null)}<ul class="nc-grid">${items.slice(1).map(card).join("")}</ul>
<nav class="pager" aria-label="หน้าของรายการข่าว"><span aria-current="page">หน้า 1</span><a class="btn" href="${LIVE}/news?page=2">หน้าถัดไป ${icon.arrow(18)}</a></nav></div></section>`,
);

// ---------- /news/{slug} ----------
// The picture stands whole in the hero's card; a portrait one, which is a poster with words to
// read, may be taller.
const article = (id, file) => {
	const a = c3[id];
	const [main, ...rest] = a.pics;
	const body = a.body.replace(/<h2>ประเด็นสุขภาพ<\/h2>$/, "").replace(/<h4><strong>(.*?)<\/strong><\/h4>/g, "<h2>$1</h2>");
	const others = items.filter((n) => n.href !== `/news/${id}`).slice(0, 4);
	page(
		file,
		a.title,
		`<article>${hero(
			[["หน้าแรก", "songhealth-home-layout.html"], ["ข่าวสาร", "news-list.html"], [a.title, null]],
			`<p class="ah-meta"><time datetime="${a.datetime}">เผยแพร่ ${a.date}</time></p><h1 class="ah-h1">${k(a.title)}</h1>
${a.topics.length ? `<ul class="chips ah-chips" aria-label="ประเด็นสุขภาพ">${a.topics.map(([t, h]) => `<li><a href="${url(h)}">${t}</a></li>`).join("")}</ul>` : ""}`,
			`${pair("megaphone", "heart")}<figure class="ft-card ah-photo${isPoster(main) ? " ah-poster" : ""}"><a class="ft-pic" href="${LIVE}/news/${id}" aria-label="เปิดภาพขนาดเต็ม: ${a.title}">${img(main, main.alt || a.title, 'fetchpriority="high"')}</a><figcaption><a class="full" href="${LIVE}/news/${id}">${icon.search(18)} เปิดภาพขนาดเต็ม</a></figcaption></figure>`,
			{ next: body ? "" : rest.length ? "var(--page)" : "" },
		)}
${body ? `<section class="sec ah-white ah-story"><div class="wrap"><div class="ar-body">${body}</div></div></section>` : ""}
${rest.length ? `<section class="sec ah-tint ar-gal"><div class="wrap">${hHead("ภาพเพิ่มเติม", null, `${rest.length} รูป`)}<ul>${rest.map((p, i) => `<li><a href="${LIVE}/news/${id}">${img(p, p.alt || `ภาพที่ ${i + 2}`, 'loading="lazy"')}</a></li>`).join("")}</ul></div></section>` : ""}</article>
<aside class="sec ah-white" aria-label="ข่าวล่าสุด"><div class="wrap">${hHead("ข่าวล่าสุด", ["ข่าวทั้งหมด", "news-list.html"])}<ul class="act-grid">${others.map((n) => small(n, true)).join("")}</ul></div></aside>`,
	);
};
article("news-360", "news-portrait.html");
article("news-259", "news-landscape.html");
article("news-288", "news-square.html");
article("news-255", "news-text.html");

// ---------- /announcements, with a filter by type (H16) ----------
// Each view is its own file, as each will be its own address. Live titles, dates and types
// (content4.json, 2026-12-24). The two states are samples: no live Announcement has a closing date
// yet.
const announcements = JSON.parse(readFileSync(join(here, "content4.json"), "utf8"));
const OPEN = "/announcements/directive-5";
const closedOne = announcements.find((a) => a.title === "ประกาศที่ปิดแล้ว (ชื่อสมมติ)").href;
// The live order: current ones first, then the closed, each newest first.
const ordered = [...announcements.filter((a) => a.href !== closedOne), ...announcements.filter((a) => a.href === closedOne)];
const sampleTag = '<span class="sample">ตัวอย่าง</span>';
const state = (a) =>
	a.href === OPEN
		? `<p class="an3-state"><span class="st st-open">เปิดอยู่</span><span class="an-close">ปิดรับ 30 ธ.ค. 2569</span>${sampleTag}</p>`
		: a.href === closedOne
			? `<p class="an3-state"><span class="st st-closed">ปิดแล้ว</span><span>ปิดรับ 30 ก.ย. 2568</span>${sampleTag}</p>`
			: "";
const row = (a, showType) => {
	const [day, ...rest] = a.date.split(" ");
	return `<li><a class="an2 an3${a.href === closedOne ? " is-closed" : ""}" href="${to(a.href)}"><time class="an-date" datetime="${a.datetime}"><b>${day}</b>${rest.join(" ")}</time>
<div class="an3-text">${showType ? `<p class="an3-type">${a.type}</p>` : ""}<h2 class="an2-title">${k(a.title)}</h2>${state(a)}</div></a></li>`;
};
const VIEWS = [
	["ทั้งหมด", "announcements.html", null],
	["รับสมัครงาน", "announcements-recruitment.html", "รับสมัครงาน"],
	["จัดซื้อจัดจ้าง", "announcements-procurement.html", "จัดซื้อจัดจ้าง"],
	["ประกาศทั่วไป", "announcements-general.html", "ประกาศทั่วไป"],
];
const announcementPage = (file, view, rows, pager = "") => {
	const [label, , type] = view;
	page(
		file,
		type ? `ประกาศ: ${label}` : "ประกาศ",
		`${hero(
			[["หน้าแรก", "songhealth-home-layout.html"], ["ข่าวสาร", "news-list.html"], ["ประกาศ", null]],
			`<h1 class="ah-h1 ah-big">ประกาศ</h1><p class="hero-sub">${k("ประกาศของสำนักงานสาธารณสุขอำเภอสองที่ประชาชนควรทราบหรือต้องดำเนินการ")}</p>
<nav aria-label="ประเภทประกาศ"><ul class="chips ah-chips">${VIEWS.map((v) => `<li><a href="${v[1]}"${v === view ? ' aria-current="page"' : ""}>${v[0]}</a></li>`).join("")}</ul></nav>`,
			null,
			{ next: "var(--page)", drawn: ["megaphone", "document", "shield", "folder"] },
		)}
<section class="sec ah-tint"><div class="wrap"><ul class="an-panel">${rows.map((a) => row(a, !type)).join("")}</ul>${pager}</div></section>`,
	);
};
const pagerNav = (inner) => `<nav class="pager" aria-label="หน้าของรายการประกาศ">${inner}</nav>`;
announcementPage("announcements.html", VIEWS[0], ordered.slice(0, 20), pagerNav(`<span aria-current="page">หน้า 1</span><a class="btn" href="announcements-2.html">หน้าถัดไป ${icon.arrow(18)}</a>`));
announcementPage("announcements-2.html", VIEWS[0], ordered.slice(20), pagerNav(`<a class="btn" href="announcements.html">หน้าก่อนหน้า</a><span aria-current="page">หน้า 2</span>`));
for (const v of VIEWS.slice(1)) announcementPage(v[1], v, ordered.filter((a) => a.type === v[2]));

// ---------- /announcements/{slug} ----------
// The page of a notice is its files: every live Announcement has one or two PDFs and no text of its
// own.
const download = '<svg class="ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>';
const FILES = {
	"/announcements/directive-5": [
		['ประกาศรับสมัคร (ชื่อสมมติ) – รายละเอียด', "13.9 MB", "/documents/directive-5", "/_emdash/api/media/file/01M91Z0NA6D22RTXKW8XRC80CZ.pdf"],
		['ประกาศรับสมัคร (ชื่อสมมติ) – ใบสมัคร', "154.5 KB", "/documents/directive-5-2", "/_emdash/api/media/file/01M91Z0NEFFFRB3JR891YREA4A.pdf"],
	],
	"/announcements/procurement-20": [["เอกสารประกาศ (ชื่อสมมติ)", "4 MB", "/documents/procurement-20", "/_emdash/api/media/file/01M91Z0Q8QKF6F5NFV9TXBRVY5.pdf"]],
};
const announcement = (href, file) => {
	const a = announcements.find((x) => x.href === href);
	const view = VIEWS.find((v) => v[2] === a.type);
	const open = href === OPEN;
	const others = ordered.filter((x) => x.type === a.type && x.href !== href).slice(0, 3);
	page(
		file,
		a.title,
		`<article>${hero(
			[["หน้าแรก", "songhealth-home-layout.html"], ["ข่าวสาร", "news-list.html"], ["ประกาศ", "announcements.html"], [a.title, null]],
			`<ul class="chips ah-chips ah-type" aria-label="ประเภทประกาศ"><li><a href="${view[1]}">${a.type}</a></li></ul><h1 class="ah-h1">${k(a.title)}</h1>
${open ? `<p class="ah-state"><span class="st st-open">เปิดอยู่</span><strong>ปิดรับ 30 ธ.ค. 2569</strong>${sampleTag}</p>` : ""}
<dl class="ah-facts"><div><dt>วันที่ประกาศ</dt><dd><time datetime="${a.datetime}">${a.date}</time></dd></div>${open ? `<div><dt>วันที่เริ่มต้น</dt><dd>11 มิ.ย. 2569</dd></div><div><dt>วันที่สิ้นสุด</dt><dd>30 ธ.ค. 2569</dd></div>` : ""}</dl>`,
			`${pair("document", "megaphone")}<section class="ft-card ah-files" aria-labelledby="files"><h2 id="files">เอกสารที่เกี่ยวข้อง</h2><ul>${FILES[href]
				.map(([t, size, doc, f]) => `<li class="fl"><span class="fl-type" aria-hidden="true">PDF</span><div class="fl-text"><h3><a href="${url(doc)}">${k(t)}</a></h3><p>PDF · ${size}</p></div><a class="btn fl-get" href="${url(f)}">${download}ดาวน์โหลด<span class="vh"> ${t} (PDF, ${size})</span></a></li>`)
				.join("")}</ul></section>`,
		)}</article>
<aside class="sec ah-white" aria-label="${a.type}อื่น"><div class="wrap">${hHead(`${a.type}อื่น`, ["ดูทั้งหมด", view[1]])}
<ul class="an-panel an-flat">${others.map((x) => row(x, false).replace("<h2 ", "<h3 ").replace("</h2>", "</h3>")).join("")}</ul></div></aside>`,
	);
};
announcement("/announcements/directive-5", "announcement-open.html");
announcement("/announcements/procurement-20", "announcement-file.html");

// ---------- /activities and /activities/{slug}: the data and the list's card ----------
// Live content of 2026-12-24 (content5.json). An Activity's pictures are photographs, so a card
// fills its frame with the photo; a portrait picture, which is a poster, is shown whole (H14).
const c5 = JSON.parse(readFileSync(join(here, "content5.json"), "utf8"));
const place = (a) => (a.meta.includes("·") ? a.meta.split("·")[1].trim() : "");
const actCard = (a, i) => `<li><a class="ac${isPoster(a.img) ? " is-poster" : ""}" href="${to(a.href)}"><span class="ac-pic">${img(a.img, "", i < 3 ? "" : 'loading="lazy"')}</span>
<div class="ac-text"><p class="ac-meta"><time datetime="${a.datetime}">${a.date}</time>${place(a) ? `<span>${place(a)}</span>` : ""}</p><h3 class="nc-title">${k(a.title)}</h3><p class="ac-sum">${a.summary}</p></div></a></li>`;
// A set of more than nine folds: eight show on a phone (two to a row), nine from 640 px (three to a
// row).
const FOLD = 9;

// ---------- The Activities pages, on the Homepage's own parts (accepted, H28) ----------
// The hero with its white card and its two drawings, the section heads and the small Activity cards
// are the Homepage's classes, unchanged; the backgrounds alternate as there. The two earlier sets
// are kept in v1-activities/ (even cards under a list heading; the News page's layout) and
// v2-activities/.
const drawings = pair("camera", "heart");
{
	const [first, ...rest] = c5.list;
	page(
		"activities.html",
		"กิจกรรม",
		`<section class="hero ah"><div class="wrap">${crumbs([["หน้าแรก", "songhealth-home-layout.html"], ["ข่าวสาร", "news-list.html"], ["กิจกรรม", null]])}</div>
<div class="wrap hero-grid"><div class="hero-copy"><h1 class="ah-h1 ah-big">กิจกรรม</h1><p class="hero-sub">${k("กิจกรรม การประชุม และการลงพื้นที่ของสำนักงานสาธารณสุขอำเภอสองและเครือข่าย")}</p></div>
<div class="ft">${drawings}<a class="ft-card" href="${to(first.href)}"><span class="ft-pic">${img(first.img, "", 'fetchpriority="high"')}</span>
<div class="ft-text"><span class="tag">ล่าสุด</span><time datetime="${first.datetime}">${first.date}</time><h2 class="ft-title">${k(first.title)}</h2><span class="ft-go">ดูกิจกรรมนี้ ${icon.arrow(18)}</span></div></a></div></div>${waves()}</section>
<section class="sec ah-white"><div class="wrap">${hHead("กิจกรรมก่อนหน้านี้", null)}<ul class="ac-grid">${rest.map(actCard).join("")}</ul>
<nav class="pager" aria-label="หน้าของรายการกิจกรรม"><span aria-current="page">หน้า 1</span><a class="btn" href="${LIVE}/activities?page=2">หน้าถัดไป ${icon.arrow(18)}</a></nav></div></section>`,
	);
}
const hActivity = (id, file) => {
	const a = c5.pages[id];
	const href = `/activities/${id}`;
	const n = a.gallery.length;
	const facts = a.facts.length ? `<dl class="ah-facts">${a.facts.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join("")}</dl>` : "";
	const others = c5.list.filter((x) => x.href !== href).slice(0, 4);
	page(
		file,
		a.title,
		`<article><section class="hero ah"><div class="wrap">${crumbs([["หน้าแรก", "songhealth-home-layout.html"], ["ข่าวสาร", "news-list.html"], ["กิจกรรม", "activities.html"], [a.title, null]])}</div>
<div class="wrap hero-grid"><div class="hero-copy"><p class="ah-meta"><time datetime="${a.datetime}">เผยแพร่ ${a.date}</time></p><h1 class="ah-h1">${k(a.title)}</h1>${facts}</div>
<div class="ft">${drawings}<figure class="ft-card ah-photo"><a class="ft-pic" href="${LIVE}${href}" aria-label="เปิดภาพขนาดเต็ม: ${a.title}">${img(a.lead, a.lead.alt || a.title, 'fetchpriority="high"')}</a><figcaption><a class="full" href="${LIVE}${href}">${icon.search(18)} เปิดภาพขนาดเต็ม</a></figcaption></figure></div></div>${waves()}</section>
<section class="sec ah-white ah-story"><div class="wrap"><p class="ac-story">${a.summary}</p></div></section>
${n ? `<section class="sec ah-tint gal${n > FOLD ? " gal-folds" : ""}"><div class="wrap">${hHead("ภาพกิจกรรม", null, `${n} รูป`)}<ul>${a.gallery.map((p, i) => `<li><a href="${LIVE}${href}">${img(p, p.alt || `ภาพที่ ${i + 1}`, 'loading="lazy"')}</a></li>`).join("")}</ul>${n > FOLD ? `<details class="gal-more"><summary class="btn ghost"><span class="when-closed">ดูรูปทั้งหมด (${n} รูป)</span><span class="when-open">ย่อชุดภาพ</span></summary></details>` : ""}</div></section>` : ""}</article>
<aside class="sec ah-white" aria-label="กิจกรรมล่าสุด"><div class="wrap">${hHead("กิจกรรมล่าสุด", ["กิจกรรมทั้งหมด", "activities.html"])}
<ul class="act-grid">${others.map((x) => `<li class="act"><a href="${to(x.href)}"><span class="act-pic${isPoster(x.img) ? " is-poster" : ""}">${img(x.img, "", 'loading="lazy"')}</span><div class="act-cap"><time datetime="${x.datetime}">${x.date}</time><h3 class="act-title">${k(x.title)}</h3></div></a></li>`).join("")}</ul></div></aside>`,
	);
};
hActivity("news-404", "activity-photos.html");
hActivity("news-406", "activity-square.html");
hActivity("news-397", "activity-poster.html");

// ---------- /news/health, /health/content and /health/content/{slug} (H30) ----------
// Live content of 2026-12-25 (content7.json): twelve Health News, all with a picture and one Health
// Topic offered; seven Health Content, none with a picture, one Health Topic each, a summary, a
// body and a source.
const c7 = JSON.parse(readFileSync(join(here, "content7.json"), "utf8"));
const HEALTH = 4; // the menu's "ข้อมูลสุขภาพ"
const topicOf = (x) => x.texts[0].replace(x.date, "").replace(/^·/, "").trim();

// Health News: the News list's page, narrowed to News that carries a Health Topic. A second row of
// chips, under its own label, narrows it to one Health Topic.
const hn = c7.healthNews.items.filter((x) => x.img);
const hnCard = (n, i) => `<li><a class="nc" href="${to(n.href)}"><span class="nc-pic">${img(n.img, "", i < 3 ? "" : 'loading="lazy"')}</span>
<div class="nc-text"><span class="nc-meta"><time datetime="${n.datetime}">${n.date}</time> · ${topicOf(n)}</span><h3 class="nc-title">${k(n.title)}</h3></div></a></li>`;
page(
	"news-health.html",
	"ข่าวสุขภาพ",
	`${hero(
		[["หน้าแรก", "songhealth-home-layout.html"], ["ข่าวสาร", "news-list.html"], ["ข่าวสุขภาพ", null]],
		`<h1 class="ah-h1 ah-big">${k("ข่าวสุขภาพ")}</h1><p class="hero-sub">${k("ข่าวสารด้านสุขภาพจากสำนักงานสาธารณสุขอำเภอสอง เลือกประเด็นสุขภาพที่สนใจได้")}</p>
<ul class="chips ah-chips" aria-label="มุมมองข่าว"><li><a href="news-list.html">ข่าวทั้งหมด</a></li><li><a href="news-health.html" aria-current="page">ข่าวสุขภาพ</a></li></ul>
<nav class="ah-topics" aria-labelledby="hn-topics"><span id="hn-topics">ประเด็นสุขภาพ</span><ul class="chips">${c7.healthNews.topics
			.map(([slug, label]) => `<li><a href="${slug ? `${LIVE}/news/health?topic=${slug}` : "news-health.html"}"${slug ? "" : ' aria-current="true"'}>${label}</a></li>`)
			.join("")}</ul></nav>`,
		pair("heart", "megaphone") + newest(hn[0], "อ่านรายละเอียด"),
	)}
<section class="sec ah-white"><div class="wrap">${hHead("ข่าวสุขภาพก่อนหน้านี้", null)}<ul class="nc-grid">${hn.slice(1).map(hnCard).join("")}</ul>
<nav class="pager" aria-label="หน้าของรายการข่าวสุขภาพ"><span aria-current="page">หน้า 1</span><a class="btn" href="${LIVE}/news/health?page=2">หน้าถัดไป ${icon.arrow(18)}</a></nav></div></section>`,
);

// Health Content has no picture (and the Homepage shows it as text, PO 2026-12-24), so its pages
// open on the hero without a card, as the Announcements list does. Each topic's view is its own
// file, as its own address.
const hcFile = (href) => `health-${href.split("/").pop()}.html`;
const hc = c7.content.items.map((x) => ({ ...x, topic: topicOf(x), summary: x.texts[1] ?? "", slug: x.href.split("/").pop() }));
for (const x of hc) pages[x.href] = hcFile(x.href);
const hcViews = c7.content.topics.map(([slug, label]) => [slug, label, slug ? `health-content-${slug}.html` : "health-content.html"]);
const hcCard = (x, h = "h3") => `<li><a class="hc" href="${to(x.href)}"><span class="hc-topic">${x.topic} · <time datetime="${x.datetime}">${x.date}</time></span><${h} class="hc-title">${k(x.title)}</${h}><p class="hc-sum">${k(x.summary)}</p></a></li>`;
// Two drawings, at the top corners: the chips and a long title reach where the lower two would
// stand.
const hcDrawn = ["heart", null, "syringe", null];
for (const view of hcViews) {
	const [slug, label, file] = view;
	const rows = hc.filter((x) => !slug || x.slug === slug);
	page(
		file,
		slug ? `ความรู้สุขภาพ: ${label}` : "ความรู้สุขภาพ",
		`${hero(
			[["หน้าแรก", "songhealth-home-layout.html"], ["ข้อมูลสุขภาพ", "health.html"], ["ความรู้สุขภาพ", null]],
			`<h1 class="ah-h1 ah-big">${k("ความรู้สุขภาพ")}</h1><p class="hero-sub">${k("ความรู้ด้านสุขภาพสำหรับประชาชนในอำเภอสอง เลือกประเด็นสุขภาพที่สนใจได้")}</p>
<nav aria-label="ประเด็นสุขภาพ"><ul class="chips ah-chips">${hcViews.map((v) => `<li><a href="${v[2]}"${v === view ? ' aria-current="page"' : ""}>${v[1]}</a></li>`).join("")}</ul></nav>`,
			null,
			{ drawn: hcDrawn },
		)}
<section class="sec ah-white hl"><div class="wrap"><ul class="hc-grid">${rows.map((x) => hcCard(x, "h2")).join("")}</ul></div></section>`,
		"",
		HEALTH,
	);
}
// A Health Content page: date, title, summary and its Health Topic in the hero; the body in one
// centred column with its source under it; two other Health Content at the foot.
for (const x of hc) {
	const a = c7.pages[x.href];
	const others = hc.filter((o) => o !== x).slice(0, 2);
	page(
		hcFile(x.href),
		x.title,
		`<article>${hero(
			[["หน้าแรก", "songhealth-home-layout.html"], ["ข้อมูลสุขภาพ", "health.html"], ["ความรู้สุขภาพ", "health-content.html"], [x.title, null]],
			`<p class="ah-meta">เผยแพร่ <time datetime="${x.datetime}">${x.date}</time></p><h1 class="ah-h1">${k(x.title)}</h1><p class="hero-sub">${k(x.summary)}</p>
<ul class="chips ah-chips" aria-label="ประเด็นสุขภาพ">${a.topics.map(([t, h]) => `<li><a href="health-content-${h.split("=").pop()}.html">${t}</a></li>`).join("")}</ul>`,
			null,
			{ drawn: hcDrawn },
		)}
<section class="sec ah-white ah-story"><div class="wrap"><div class="ar-body">${a.body}${a.source ? `<p class="hc-source">${esc(a.source)}</p>` : ""}</div></div></section></article>
<aside class="sec ah-tint hl" aria-label="ความรู้สุขภาพอื่น"><div class="wrap">${hHead("ความรู้สุขภาพอื่น", ["ความรู้สุขภาพทั้งหมด", "health-content.html"])}
<ul class="hc-grid">${others.map((x) => hcCard(x)).join("")}</ul></div></aside>`,
		"",
		HEALTH,
	);
}

// ---------- /services and /services/{slug} (first draft after H31) ----------
// The live site has no Service (2026-12-25: "/services" answers "ยังไม่มีข้อมูลบริการ"), so every Service
// here is a sample, marked. The Health Services a Service names are live ones (content9.json,
// 2026-12-25). The fields and their order are the live page's (src/pages/services/[slug].astro).
const c9 = JSON.parse(readFileSync(join(here, "content9.json"), "utf8"));
const SERVICES = 3; // the menu's "บริการประชาชน"
const svcWave =
	'<svg class="svc-wave" viewBox="0 0 400 160" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 84c70-50 130 30 210 0s120-70 190-30v106H0z"/><path d="M0 122c90-30 150 20 230 0s110-40 170-10v48H0z"/></svg>';
const lucide = (d, size = 20) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const hospital = lucide('<path d="M12 7v4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M14 9h-4"/><path d="M18 11h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h2"/><path d="M18 21V5a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16"/>', 24);
const mapPin = lucide('<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>', 18);
const external = lucide('<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>', 18);
const OWNERSHIP = {
	direct: "สำนักงานสาธารณสุขอำเภอสองให้บริการเอง",
	coordinated: "สำนักงานสาธารณสุขอำเภอสองรับเรื่องและประสานให้ โดยมีหน่วยงานอื่นร่วมดำเนินการ",
	related_health_service: "หน่วยบริการสุขภาพที่เกี่ยวข้อง เช่น โรงพยาบาลหรือ รพ.สต. เป็นผู้ให้บริการ",
	external_digital: "หน่วยงานภายนอกให้บริการทางออนไลน์ เว็บไซต์นี้แนะนำช่องทางเข้าถึงเท่านั้น",
};
const CATS = { prevention: "ส่งเสริมสุขภาพและป้องกันโรค", rights: "สิทธิและหลักประกันสุขภาพ", consumer: "คุ้มครองผู้บริโภค", voice: "ร้องเรียนและเสนอแนะ" };
const hsOf = (names) => names.map((n) => c9.rows.find((r) => r.name === n));
const sv = [
	{
		file: "service-vaccine.html", art: "syringe", tint: "t-sky", cat: "prevention", own: "related_health_service",
		title: "ฉีดวัคซีนไข้หวัดใหญ่ประจำปี",
		summary: "รับวัคซีนไข้หวัดใหญ่ตามสิทธิที่หน่วยบริการสุขภาพที่เกี่ยวข้อง",
		provider: "โรงพยาบาลสอง และโรงพยาบาลส่งเสริมสุขภาพตำบลในอำเภอสอง",
		channels: [["รับบริการที่หน่วยบริการสุขภาพใกล้บ้าน ในวันและเวลาราชการ"], ["สอบถามวันให้บริการทางโทรศัพท์ 054 000 000"]],
		rich: [
			["คุณสมบัติและเงื่อนไข", "<p>ให้บริการแก่ประชาชนกลุ่มเสี่ยงตามสิทธิ ได้แก่</p><ul><li>ผู้มีอายุ 65 ปีขึ้นไป</li><li>หญิงตั้งครรภ์ที่มีอายุครรภ์ 4 เดือนขึ้นไป</li><li>เด็กอายุ 6 เดือนถึง 2 ปี</li><li>ผู้มีโรคเรื้อรัง เช่น โรคหัวใจ เบาหวาน หอบหืด</li></ul>"],
			["ขั้นตอนการรับบริการ", "<ol><li>ตรวจสอบวันให้บริการของหน่วยบริการสุขภาพใกล้บ้าน</li><li>ยื่นบัตรประจำตัวประชาชนที่จุดคัดกรอง</li><li>ตอบแบบคัดกรองก่อนรับวัคซีน</li><li>รับวัคซีน แล้วนั่งสังเกตอาการ 30 นาที</li></ol>"],
			["เอกสารที่ต้องเตรียม", "<ul><li>บัตรประจำตัวประชาชน</li><li>สมุดบันทึกสุขภาพ หรือสมุดฝากครรภ์ (ถ้ามี)</li></ul>"],
			["สถานที่และช่องทางติดต่อ", "<p>โรงพยาบาลสอง และโรงพยาบาลส่งเสริมสุขภาพตำบลทุกแห่งในอำเภอสอง ดูที่ตั้งและแผนที่ได้จากรายการหน่วยบริการสุขภาพท้ายหน้านี้</p>"],
		],
		text: [["ระยะเวลาดำเนินการ", "ประมาณ 45 นาที รวมเวลาสังเกตอาการหลังรับวัคซีน"], ["ค่าธรรมเนียม", "ไม่มีค่าใช้จ่ายสำหรับกลุ่มเสี่ยงตามสิทธิ"], ["หมายเหตุ", "วัคซีนมีจำนวนจำกัด ให้บริการตามลำดับจนกว่าวัคซีนจะหมด"]],
		docs: [["แบบคัดกรองก่อนรับวัคซีนไข้หวัดใหญ่", "120 KB"]],
		hs: hsOf(["โรงพยาบาลสอง", "โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านหนุน", "โรงพยาบาลส่งเสริมสุขภาพตำบลหัวเมือง"]),
	},
	{
		file: "service-rights.html", art: "shield", tint: "t-sage", cat: "rights", own: "external_digital",
		title: "ตรวจสอบสิทธิหลักประกันสุขภาพ",
		summary: "ตรวจสอบสิทธิการรักษาพยาบาลของตนเองทางออนไลน์",
		provider: "สำนักงานหลักประกันสุขภาพแห่งชาติ (สปสช.)",
		ext: "https://www.nhso.go.th",
		channels: [["เว็บไซต์ สปสช.", "https://www.nhso.go.th"], ["สายด่วน สปสช. 1330"]],
		rich: [], text: [], docs: [], hs: [],
	},
	// H34: "ร้องเรียน" is the site's own feedback page; the card goes to it, with the Homepage card's
	// words.
	{ link: "feedback.html", art: "complaint", tint: "t-peach", cat: "voice", own: "direct", title: "ร้องเรียน\u00a0/ เสนอแนะ", summary: "ส่งเรื่องร้องเรียน ชมเชย หรือเสนอแนะทางออนไลน์" },
	{ art: "heart", tint: "t-mint", cat: "prevention", own: "related_health_service", title: "ตรวจคัดกรองเบาหวานและความดันโลหิตสูง", summary: "ตรวจคัดกรองประจำปีสำหรับผู้มีอายุ 35 ปีขึ้นไป" },
	{ art: "megaphone", tint: "t-sun", cat: "prevention", own: "direct", title: "ขอรับทรายกำจัดลูกน้ำยุงลาย", summary: "ขอรับทรายกำจัดลูกน้ำสำหรับชุมชนและโรงเรียนในช่วงฤดูฝน" },
].sort((x, y) => x.title.localeCompare(y.title, "th"));
const svCats = Object.entries(CATS).filter(([slug]) => sv.some((x) => x.cat === slug));
const svViews = [["", "ทุกหมวด", "services.html"], ...svCats.map(([slug, label]) => [slug, label, `services-${slug}.html`])];
const svCard = (x) => `<li><a class="svc ${x.tint}" href="${x.file ?? x.link ?? "services.html"}">${svcWave}<div class="svc-text"><span class="svc-cat">${CATS[x.cat]}</span><h2 class="svc-name">${k(x.title)}</h2><span class="svc-sum">${x.summary}</span><span class="svc-go">${icon.arrow(20)}</span></div>${art[x.art]}</a></li>`;
const svLead = "บริการที่สำนักงานสาธารณสุขอำเภอสองให้บริการเอง ประสานให้ หรือแนะนำช่องทาง พร้อมผู้ให้บริการ ช่องทาง ขั้นตอน และเอกสารที่ต้องเตรียมก่อนไปรับบริการ";
const svRelated = `<ul class="sv-links"><li><a class="more" href="health-services.html"><span>ค้นหาหน่วยบริการสุขภาพที่เกี่ยวข้อง</span>${icon.arrow(18)}</a></li><li><a class="more" href="documents.html"><span>คู่มือและแบบฟอร์ม</span>${icon.arrow(18)}</a></li></ul>`;
const svHero = (chips) =>
	hero(
		[["หน้าแรก", "songhealth-home-layout.html"], ["บริการประชาชน", null]],
		`<h1 class="ah-h1 ah-big">${k("บริการประชาชน")}</h1><p class="hero-sub sv-lead">${k(svLead)}</p>${chips}${svRelated}`,
		null,
		{ drawn: ["shield", null, "syringe", null] },
	);
for (const view of svViews) {
	const rows = sv.filter((x) => !view[0] || x.cat === view[0]);
	page(
		view[2],
		view[0] ? `บริการประชาชน: ${view[1]}` : "บริการประชาชน",
		`${svHero(`<nav aria-label="หมวดบริการ"><ul class="chips ah-chips">${svViews.map((v) => `<li><a href="${v[2]}"${v === view ? ' aria-current="page"' : ""}>${v[1]}</a></li>`).join("")}</ul></nav>`)}
<section class="sec ah-white"><div class="wrap"><p class="sv-note">${sampleTag} บริการในหน้านี้เป็นเนื้อหาสมมุติ เว็บไซต์จริงยังไม่มีบริการลงไว้</p><ul class="svc-grid">${rows.map(svCard).join("")}</ul></div></section>`,
		"",
		SERVICES,
	);
}
// Today's real state: no Service. The page still leads to the two places people look for next.
page(
	"services-empty.html",
	"บริการประชาชน (ยังไม่มีบริการ)",
	`${svHero("")}
<section class="sec ah-white"><div class="wrap"><div class="sv-empty">${art.folder}<p>ยังไม่มีข้อมูลบริการ</p></div></div></section>`,
	"",
	SERVICES,
);

const mapsUrl = (name) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`;
const hsRow = (h, tag = "h3") => `<li class="hs"><span class="hs-ic" aria-hidden="true">${hospital}</span><div class="hs-text"><p class="hs-meta">${h.ps[0].replace("•", " · ")}</p><${tag}><a href="${to(h.href)}">${k(h.name)}</a></${tag}>${h.ps[1] ? `<p class="hs-addr">${h.ps[1]}</p>` : ""}</div>${h.map ? `<a class="hs-map" href="${mapsUrl(h.name)}" target="_blank" rel="noopener">${mapPin}เปิดแผนที่<span class="vh"> ${h.name} (เปิดในแท็บใหม่)</span></a>` : ""}</li>`;
const svPage = (x) => {
	const host = x.ext ? new URL(x.ext).host : "";
	const body = [
		x.channels?.length ? `<h2>ช่องทางรับบริการ</h2><ul>${x.channels.map(([t, h]) => `<li>${h ? `<a href="${h}">${t}</a>` : t}</li>`).join("")}</ul>` : "",
		...x.rich.map(([h, html]) => `<h2>${h}</h2>${html}`),
		...x.text.map(([h, t]) => `<h2>${h}</h2><p>${t}</p>`),
	].join("");
	page(
		x.file,
		x.title,
		`<article>${hero(
			[["หน้าแรก", "songhealth-home-layout.html"], ["บริการประชาชน", "services.html"], [x.title, null]],
			`<ul class="chips ah-chips ah-type" aria-label="หมวดบริการ"><li><a href="services-${x.cat}.html">${CATS[x.cat]}</a></li></ul><h1 class="ah-h1">${k(x.title)}</h1><p class="hero-sub">${k(x.summary)}</p><p class="sv-note">${sampleTag} บริการตัวอย่าง เนื้อหาสมมุติเพื่อดูการจัดวาง</p>`,
			`${pair(x.art, "heart")}<section class="ft-card ah-files sv-who" aria-labelledby="who"><h2 id="who">ผู้ให้บริการ</h2><p class="sv-own">${OWNERSHIP[x.own]}</p>
<dl class="sv-dl"><div><dt>หน่วยงานผู้ให้บริการ</dt><dd>${x.provider}</dd></div></dl>
${x.ext ? `<p class="sv-ext"><a class="btn" href="${x.ext}" target="_blank" rel="noopener">ไปยังเว็บไซต์ของบริการ ${external}<span class="vh"> (เปิดในแท็บใหม่)</span></a><span>ลิงก์นี้พาออกจากเว็บไซต์ของสำนักงานไปยัง ${host}</span></p>` : ""}</section>`,
		)}
${body ? `<section class="sec ah-white ah-story"><div class="wrap"><div class="ar-body sv-body">${body}</div></div></section>` : ""}
${x.docs.length ? `<section class="sec ah-tint" aria-labelledby="sv-docs"><div class="wrap sv-narrow"><div class="sh"><div><h2 id="sv-docs">เอกสารที่เกี่ยวข้อง</h2></div></div><ul class="sv-files">${x.docs
			.map(([t, size]) => `<li class="fl"><span class="fl-type" aria-hidden="true">PDF</span><div class="fl-text"><h3><a href="${LIVE}/documents">${k(t)}</a>${sampleTag}</h3><p>PDF · ${size}</p></div><a class="btn fl-get" href="${LIVE}/documents">${download}ดาวน์โหลด<span class="vh"> ${t} (PDF, ${size})</span></a></li>`)
			.join("")}</ul></div></section>` : ""}
${x.hs.length ? `<section class="sec ah-white" aria-labelledby="sv-hs"><div class="wrap sv-narrow"><div class="sh"><div><h2 id="sv-hs">${k("หน่วยบริการสุขภาพที่ให้บริการนี้")}</h2></div><a class="more" href="health-services.html"><span>หน่วยบริการทั้งหมด</span>${icon.arrow(18)}</a></div>
<ul class="hs-list">${x.hs
			.map((h) => hsRow(h))
			.join("")}</ul></div></section>` : ""}</article>`,
		"",
		SERVICES,
	);
};
for (const x of sv.filter((x) => x.file)) svPage(x);

// ---------- /health-services and /health-services/{slug} (first draft after H32) ----------
// Live content of 2026-12-25 (content9.json): seventeen Health Services in eight subdistricts, by
// name, and three of their pages. No live Health Service names a Service, so "บริการที่ให้" is a
// sample, marked.
const hsAreas = c9.selects[0][1].filter(([slug]) => slug);
const areaOf = (h) => h.ps[0].split("•")[1]?.trim() ?? "";
const hsTitle = "หน่วยบริการสุขภาพที่เกี่ยวข้อง";
const hsLead = "ค้นหาโรงพยาบาล รพ.สต. และหน่วยบริการสุขภาพอื่นที่เกี่ยวข้องกับอำเภอสอง ตามพื้นที่รับผิดชอบหรือชื่อ พร้อมที่อยู่ เวลาทำการ ช่องทางติดต่อ และลิงก์เปิดแผนที่";
const hsTrail = [["หน้าแรก", "songhealth-home-layout.html"], ["บริการประชาชน", "services.html"]];
// The Homepage's search form (section 08) is the hero's card: the same two fields as the live
// page's form.
const hsForm = (area, name, reset) => `${pair("station", "heart")}<form class="disc-form hs-form" action="health-services.html" aria-label="ค้นหาหน่วยบริการ"><label>พื้นที่รับผิดชอบ<select name="area"><option value="">ทุกพื้นที่</option>${hsAreas
	.map(([slug, label]) => `<option value="${slug}"${slug === area ? " selected" : ""}>${label}</option>`)
	.join("")}</select></label>
<label>ชื่อหน่วยบริการ<input name="name" type="text" autocomplete="off" value="${name}"></label><button class="btn" type="submit">${icon.search(20)} ค้นหา</button>${reset ? `<a class="more" href="health-services.html"><span>ดูหน่วยบริการทั้งหมด</span>${icon.arrow(18)}</a>` : ""}</form>`;
const hsList = (file, title, rows, area = "", name = "") =>
	page(
		file,
		title,
		`${hero(
			[...hsTrail, [hsTitle, null]],
			`<h1 class="ah-h1 hs-h1">${k(hsTitle)}</h1><p class="hero-sub">${k(hsLead)}</p>
<dl class="ah-facts"><div><dt>หน่วยบริการ</dt><dd>${c9.rows.length} แห่ง</dd></div><div><dt>พื้นที่รับผิดชอบ</dt><dd>${hsAreas.length} ตำบล</dd></div></dl>`,
			hsForm(area, name, area || name),
			{ next: "var(--page)" },
		)}
<section class="sec ah-tint" aria-label="รายการหน่วยบริการ"><div class="wrap">${
			rows.length
				? `<p class="hs-count">${area || name ? `พบ ${rows.length} แห่ง${area ? `ใน${hsAreas.find(([slug]) => slug === area)[1]}` : ""}` : `ทั้งหมด ${rows.length} แห่ง เรียงตามชื่อ`}</p><ul class="hs-list">${rows.map((h) => hsRow(h, "h2")).join("")}</ul>`
				: `<div class="sv-empty">${art.station}<p>ไม่พบหน่วยบริการตามที่ค้นหา</p><a class="btn" href="health-services.html">ดูหน่วยบริการทั้งหมด</a></div>`
		}</div></section>`,
		"",
		SERVICES,
	);
hsList("health-services.html", hsTitle, c9.rows);
for (const [slug, label] of hsAreas) hsList(`health-services-${slug}.html`, `${hsTitle}: ${label}`, c9.rows.filter((h) => areaOf(h) === label), slug);
hsList("health-services-none.html", `${hsTitle}: ไม่พบ`, [], "", "คลินิก");

const hsSampleServices = ["ฉีดวัคซีนไข้หวัดใหญ่ประจำปี", "ตรวจคัดกรองเบาหวานและความดันโลหิตสูง"];
const hsPage = (href, withServices) => {
	const h = c9.rows.find((r) => r.href === href);
	const d = Object.fromEntries(c9.pages[href].dl.flat().map(([term, text]) => [term, text]));
	const address = d["ที่ตั้ง"]?.split("\n")[0] ?? "";
	const area = d["พื้นที่รับผิดชอบ"];
	const areaSlug = hsAreas.find(([, label]) => label === area)?.[0];
	const near = c9.rows.filter((r) => r !== h && areaOf(r) === area);
	const services = withServices ? sv.filter((x) => hsSampleServices.includes(x.title)) : [];
	const contact = [
		address ? `<div><dt>ที่ตั้ง</dt><dd>${address}<a class="btn hs-open" href="${mapsUrl(h.name)}" target="_blank" rel="noopener">${mapPin}เปิดแผนที่<span class="vh"> ${h.name} (เปิดในแท็บใหม่)</span></a></dd></div>` : "",
		d["เวลาทำการ"] ? `<div><dt>เวลาทำการ</dt><dd>${d["เวลาทำการ"]}</dd></div>` : "",
		d["ช่องทางติดต่อ"] ? `<div><dt>ช่องทางติดต่อ</dt><dd>${d["ช่องทางติดต่อ"]}</dd></div>` : "",
	].join("");
	page(
		pages[href],
		h.name,
		`<article>${hero(
			[...hsTrail, [hsTitle, "health-services.html"], [h.name, null]],
			`<p class="hs-kind">${d["ประเภทหน่วยบริการ"]}</p><h1 class="ah-h1">${k(h.name)}</h1>
<dl class="ah-facts">${[["รหัสหน่วยบริการ", d["รหัสหน่วยบริการ"]], ["สังกัด", d["สังกัด"]], ["สถานะการให้บริการ", d["สถานะการให้บริการ"]], ["พื้นที่รับผิดชอบ", area && `<a href="health-services-${areaSlug}.html">${area}</a>`]]
				.filter(([, v]) => v)
				.map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`)
				.join("")}</dl>`,
			`${pair("station", "heart")}<section class="ft-card ah-files sv-who" aria-labelledby="where"><h2 id="where">ที่ตั้งและการติดต่อ</h2><dl class="sv-dl hs-dl">${contact}</dl></section>`,
			services.length ? {} : { next: "var(--page)" },
		)}
${services.length ? `<section class="sec ah-white" aria-labelledby="hs-services"><div class="wrap"><div class="sh"><div><h2 id="hs-services">บริการที่ให้${sampleTag}</h2></div><a class="more" href="services.html"><span>บริการทั้งหมด</span>${icon.arrow(18)}</a></div>
<ul class="svc-grid">${services.map((x) => svCard(x).replace("<h2 ", "<h3 ").replace("</h2>", "</h3>")).join("")}</ul></div></section>` : ""}</article>
${near.length ? `<aside class="sec ah-tint" aria-label="หน่วยบริการอื่นใน${area}"><div class="wrap">${hHead(`หน่วยบริการอื่นใน${area}`, ["หน่วยบริการทั้งหมด", "health-services.html"])}<ul class="hs-list">${near.map((r) => hsRow(r)).join("")}</ul></div></aside>` : ""}`,
		"",
		SERVICES,
	);
};
hsPage("/health-services/11170", true);
hsPage("/health-services/06421", false);
hsPage("/health-services/10368", false);

// ---------- /documents and /documents/{slug} (first draft after H33) ----------
// Live content of 2026-12-25 (content10.json): the list's first page (twenty Documents, all PDF,
// each with a Document Type and a fiscal year; none has a summary, a date or a status), four
// Document Types, four fiscal years, no Health Topic offered. The states a Document can state are
// samples, marked.
const c10 = JSON.parse(readFileSync(join(here, "content10.json"), "utf8"));
const DOCS = 5; // the menu's "เอกสารเผยแพร่"
const docs = c10.rows.map((r) => {
	const [type, year] = r.ps[1].split("•").map((x) => x.trim());
	const [, kind, size] = r.get[0].match(/\(([^,]+), ([^)]+)\)/);
	return { ...r, type, year: year.replace("ปีงบประมาณ ", ""), kind, size };
});
const docTypes = c10.selects.find(([n]) => n === "type")[1].filter(([v]) => v);
const docYears = c10.selects.find(([n]) => n === "year")[1].filter(([v]) => v);
const docRow = (r, tag = "h2", state = "") => `<li class="fl"><span class="fl-type" aria-hidden="true">${r.kind}</span><div class="fl-text"><p>${r.type}${r.year ? ` · ปีงบประมาณ ${r.year}` : ""} · ${r.kind} ${r.size}</p><${tag}><a href="${to(r.href)}">${k(r.title)}</a></${tag}>${state}</div><a class="btn fl-get" href="${url(r.get[1])}">${download}ดาวน์โหลด<span class="vh"> ${r.title} (${r.kind}, ${r.size})</span></a></li>`;
// Several fields narrow this list, so the filter is the Homepage's form in the hero's card, as in
// the directory.
const docForm = (type, year) => `${pair("folder", "document")}<form class="disc-form hs-form" action="documents.html" aria-label="กรองเอกสาร"><label>ประเภทเอกสาร<select name="type"><option value="">ทุกประเภท</option>${docTypes
	.map(([v, l]) => `<option value="${v}"${v === type ? " selected" : ""}>${l}</option>`)
	.join("")}</select></label>
<label>ปีงบประมาณ<select name="year"><option value="">ทุกปีงบประมาณ</option>${docYears.map(([v, l]) => `<option value="${v}"${v === year ? " selected" : ""}>${l}</option>`).join("")}</select></label>
<button class="btn" type="submit">แสดงผล</button>${type || year ? `<a class="more" href="documents.html"><span>ดูเอกสารทั้งหมด</span>${icon.arrow(18)}</a>` : ""}</form>`;
const docList = (file, title, rows, type = "", year = "", pager = "") =>
	page(
		file,
		title,
		`${hero(
			[["หน้าแรก", "songhealth-home-layout.html"], ["เอกสารเผยแพร่", null]],
			`<h1 class="ah-h1 ah-big">${k("เอกสารเผยแพร่")}</h1><p class="hero-sub">${k("แบบฟอร์ม คู่มือ แผนงาน รายงาน และเอกสารอื่นของสำนักงานสาธารณสุขอำเภอสอง")}</p>`,
			docForm(type, year),
			{ next: "var(--page)" },
		)}
<section class="sec ah-tint" aria-label="รายการเอกสาร"><div class="wrap">${
			rows.length
				? `<ul class="sv-files">${rows.map((r) => docRow(r)).join("")}</ul>${pager}`
				: `<div class="sv-empty">${art.folder}<p>ไม่พบเอกสารตามตัวกรองที่เลือก</p><a class="btn" href="documents.html">ดูเอกสารทั้งหมด</a></div>`
		}</div></section>`,
		"",
		DOCS,
	);
docList("documents.html", "เอกสารเผยแพร่", docs, "", "", `<nav class="pager" aria-label="หน้าของรายการเอกสาร"><span aria-current="page">หน้า 1</span><a class="btn" href="${LIVE}/documents?page=2">หน้าถัดไป ${icon.arrow(18)}</a></nav>`);
docList("documents-plan-2569.html", "เอกสารเผยแพร่: แผนงาน ปีงบประมาณ 2569", docs.filter((r) => r.type === "แผนงาน" && r.year === "2569"), "plan", "2569");
docList("documents-none.html", "เอกสารเผยแพร่: ไม่พบ", [], "order", "2566");

// A Document's page: its file in the hero's card. `old` shows the two things a superseded Document
// states (samples: no live Document has a status or a successor).
const docPage = (href, old) => {
	const r = docs.find((x) => x.href === href);
	const next = old ? docs.find((x) => x.href === "/documents/plan-18") : null;
	const others = docs.filter((x) => x !== r && x.type === r.type && x.year === r.year).slice(0, 3);
	page(
		pages[href],
		r.title,
		`<article>${hero(
			[["หน้าแรก", "songhealth-home-layout.html"], ["เอกสารเผยแพร่", "documents.html"], [r.title, null]],
			`<p class="hs-kind">${r.type}</p><h1 class="ah-h1">${k(r.title)}</h1>
${old ? `<p class="ah-state"><span class="st st-closed">ถูกแทนที่แล้ว</span>${sampleTag}</p><p class="doc-next">เอกสารฉบับถัดไป: <a href="${to(next.href)}">${k(next.title)}</a></p>` : ""}
<dl class="ah-facts"><div><dt>ปีงบประมาณ</dt><dd>${r.year}</dd></div></dl>`,
			`${pair("document", "folder")}<section class="ft-card ah-files sv-who" aria-labelledby="doc-file"><h2 id="doc-file">ไฟล์เอกสาร</h2>
<div class="doc-file"><span class="fl-type" aria-hidden="true">${r.kind}</span><p>${r.kind} · ${r.size}</p></div>
<a class="btn doc-get" href="${url(r.get[1])}">${download}ดาวน์โหลดเอกสาร<span class="vh"> ${r.title} (${r.kind}, ${r.size})</span></a></section>`,
			{ next: "var(--page)" },
		)}</article>
${others.length ? `<aside class="sec ah-tint" aria-label="${r.type}อื่น ปีงบประมาณ ${r.year}"><div class="wrap">${hHead(`${r.type}อื่น ปีงบประมาณ ${r.year}`, ["เอกสารทั้งหมด", "documents.html"])}<ul class="sv-files">${others.map((x) => docRow(x, "h3")).join("")}</ul></div></aside>` : ""}`,
		"",
		DOCS,
	);
};
docPage("/documents/plan-18", false);
docPage("/documents/plan-12", true);

// ---------- /ita, /ita/{year}, /ita/{moit} (first draft after H34) ----------
// Live content of 2026-12-25 (content11.json): four fiscal years of twenty-two MOITs each; fiscal
// year 2570 has no Evidence yet; four MOIT pages of 2569 and one of 2570 were read. Every Evidence
// live is a file, a page of this site or another site's page; none is unavailable or without a
// link.
const c11 = JSON.parse(readFileSync(join(here, "content11.json"), "utf8"));
const ITA = 6; // the menu's "ITA"
const HOME = "songhealth-home-layout.html";
const itaTitle = "การประเมินคุณธรรมและความโปร่งใส (ITA)";
const itaLead = "การประเมินคุณธรรมและความโปร่งใส (MOPH ITA) คือการประเมินสำนักงานสาธารณสุขอำเภอสองที่กระทรวงสาธารณสุขจัดทุกปี เว็บไซต์นี้เผยแพร่หลักฐานการประเมินของแต่ละปีงบประมาณ";
const itaYears = c11.years.map((y) => ({ href: y.href, year: y.href.split("/").pop(), count: y.text.match(/ตัวชี้วัด (\d+)/)[1], rows: c11.yearPages[y.href].rows }));
pages["/ita"] = "ita.html";
for (const y of itaYears) pages[y.href] = `ita-${y.year}.html`;
for (const href of Object.keys(c11.moits)) pages[href] = `ita-${href.split("/").pop()}.html`;
const YEAR_TINTS = ["t-sage", "t-sky", "t-peach", "t-sun"];
page(
	"ita.html",
	itaTitle,
	`${hero([["หน้าแรก", HOME], ["ITA", null]], `<h1 class="ah-h1 ita-h1">${k(itaTitle)}</h1><p class="hero-sub ita-lead">${k(itaLead)}</p>`, "", { next: "var(--page)", drawn: ["ita", null, "shield", null] })}
<section class="sec ah-tint" aria-label="ปีงบประมาณ"><div class="wrap"><ul class="svc-grid ita-years">${itaYears
		.map((y, i) => `<li><a class="svc ${YEAR_TINTS[i % 4]}" href="${to(y.href)}">${svcWave}<div class="svc-text"><span class="svc-cat">ปีงบประมาณ</span><h2 class="svc-name ita-year">${y.year}</h2><span class="svc-sum">ตัวชี้วัด ${y.count} รายการ</span><span class="svc-go">${icon.arrow(20)}</span></div>${art.ita}</a></li>`)
		.join("")}</ul></div></section>`,
	"",
	ITA,
);
// A fiscal year: its MOITs as the directory's rows, the number where the directory has its icon.
const moitRow = (r) => `<li class="hs"><span class="hs-ic ita-no" aria-hidden="true"><small>MOIT</small>${r.number}</span><div class="hs-text"><h2><a href="${to(r.href)}"><span class="vh">MOIT ${r.number} </span>${k(r.title.replace(/^MOIT \d+\s*/, ""))}</a></h2><p class="hs-meta">${r.meta}</p></div></li>`;
for (const y of itaYears)
	page(
		pages[y.href],
		`ITA ปีงบประมาณ พ.ศ. ${y.year}`,
		`${hero(
			[["หน้าแรก", HOME], ["ITA", "ita.html"], [`ปีงบประมาณ ${y.year}`, null]],
			`<h1 class="ah-h1 ah-big">${k(`ITA ปีงบประมาณ พ.ศ. ${y.year}`)}</h1><p class="hero-sub">${k(`ตัวชี้วัด MOIT ${y.rows.length} รายการของปีงบประมาณ พ.ศ. ${y.year} พร้อมหลักฐานที่เผยแพร่`)}</p>
<nav aria-label="ปีงบประมาณ"><ul class="chips ah-chips">${itaYears.map((x) => `<li><a href="${to(x.href)}"${x === y ? ' aria-current="page"' : ""}>${x.year}</a></li>`).join("")}</ul></nav>`,
			"",
			{ next: "var(--page)", drawn: ["ita", null, "document", null] },
		)}
<section class="sec ah-tint" aria-label="ตัวชี้วัด"><div class="wrap"><ol class="hs-list">${y.rows.map(moitRow).join("")}</ol></div></section>`,
		"",
		ITA,
	);
// A MOIT: its Requirements as cards that open and close, each Evidence a link.
const chevron = (d) => lucide(`<path d="${d}"/>`, 18);
const evidence = (x) => {
	const [label, detail, current] = x.parts;
	const kind = x.href.includes("/media/") ? "file" : x.href.startsWith("http") ? "ext" : "page";
	return `<li><a class="ev" href="${kind === "page" ? to(x.href) : url(x.href)}"${kind === "ext" ? ' target="_blank" rel="noopener"' : ""}>${kind === "file" ? download : ""}<span class="ev-text"><span>${esc(label)}</span><span class="ev-detail">${esc(detail)}</span>${current ? `<span class="ev-now">${current}</span>` : ""}</span>${kind === "ext" ? `<span class="vh">(เปิดในแท็บใหม่)</span>${external}` : kind === "page" ? icon.arrow(16) : ""}</a></li>`;
};
const evidences = (list) => (list.length ? `<ul class="ev-list">${list.map(evidence).join("")}</ul>` : "");
const moitPage = (href) => {
	const m = c11.moits[href];
	const [, label, title] = m.h1.match(/^(MOIT \d+)\s*(.*)$/);
	const year = href.split("-").pop();
	const cards = m.cards.map((c) => {
		const [, no, name] = c.title.match(/^(\d+)\.\s*(.*)$/);
		return { ...c, no, name, n: c.top.length + c.subs.reduce((a, s) => a + s.pills.length, 0) };
	});
	const total = cards.reduce((a, c) => a + c.n, 0);
	const updated = (m.head.find((x) => x.includes("ปรับปรุงล่าสุด")) ?? "").split("ปรับปรุงล่าสุด ")[1];
	const near = (rel, words, d) => {
		const n = m.neighbours.find((x) => x[0] === rel);
		return n ? `<a class="ita-nb-a${rel === "next" ? " is-next" : ""}" rel="${rel}" href="${to(n[1])}">${rel === "prev" ? chevron(d) : ""}<span><small>${words}</small><b>${n[2].replace(words, "").match(/^MOIT \d+/)[0]}<span class="vh"> ${esc(n[2].replace(words, "").replace(/^MOIT \d+\s*/, ""))}</span></b></span>${rel === "next" ? chevron(d) : ""}</a>` : "";
	};
	page(
		pages[href],
		`${label} ${title}`,
		`<article>${hero(
			[["หน้าแรก", HOME], ["ITA", "ita.html"], [`ปีงบประมาณ ${year}`, to(`/ita/${year}`)], [label, null]],
			`<p class="hs-kind">ITA ปีงบประมาณ พ.ศ. ${year}</p><h1 class="ah-h1"><span class="ita-pre">${label}</span> ${k(title)}</h1>
<dl class="ah-facts"><div><dt>หลักฐาน</dt><dd>${total} รายการ</dd></div><div><dt>ข้อกำหนด</dt><dd>${cards.length} ข้อ</dd></div>${updated ? `<div><dt>ปรับปรุงล่าสุด</dt><dd>${updated}</dd></div>` : ""}</dl>`,
			"",
			{ next: "var(--page)", drawn: ["ita", null, "document", null] },
		)}
<section class="sec ah-tint" aria-label="ข้อกำหนดและหลักฐาน"><div class="wrap"><div class="rq-grid">
<nav class="rq-toc" aria-label="สารบัญข้อกำหนด"><p>สารบัญ</p><ol>${cards.map((c, i) => `<li><a href="#requirement-${i + 1}"><span class="rq-no">${c.no}</span><span class="rq-toc-t">${esc(c.name)}</span><span class="rq-toc-n">${c.n}<span class="vh"> รายการ</span></span></a></li>`).join("")}</ol></nav>
<div class="rq-list">${cards
			.map(
				(c, i) => `<details class="rq" id="requirement-${i + 1}" open><summary><span class="rq-no" aria-hidden="true">${c.no}</span><h2><span class="vh">${c.no}. </span>${k(c.name)}</h2><span class="rq-count">${c.n} รายการ</span>${chevron("m6 9 6 6 6-6")}</summary>${
					c.top.length || c.subs.length ? `<div class="rq-body">${evidences(c.top)}${c.subs.map((s) => `<section><h3>${k(s.title)}</h3>${evidences(s.pills)}</section>`).join("")}</div>` : ""
				}</details>`,
			)
			.join("")}</div></div>
<nav class="ita-nb" aria-label="ตัวชี้วัดอื่นในปีงบประมาณเดียวกัน">${near("prev", "ตัวชี้วัดก่อนหน้า", "m15 18-6-6 6-6")}${near("next", "ตัวชี้วัดถัดไป", "m9 18 6-6-6-6")}</nav></div></section></article>`,
		"",
		ITA,
	);
};
Object.keys(c11.moits).forEach(moitPage);

// ---------- /contact/feedback (first draft after H35; H34: "ร้องเรียน" is this page, redrawn)
// ---------- The live page's words and fields (src/pages/contact/feedback.astro, FeedbackForm,
// FeedbackSent) and its "ติดต่อทางอื่น" part as read on 2026-12-25 (content12.json). The form here
// sends nothing: its button opens the sent state's sample.
const c12 = JSON.parse(readFileSync(join(here, "content12.json"), "utf8"));
const LUCIDE = join(here, "../../../node_modules/@lucide/astro/src/icons");
const lu = (name, size = 20) => {
	const data = JSON.parse(readFileSync(join(LUCIDE, `${name}.ts`), "utf8").match(/iconData: LucideIconData = (\{.*\});/)[1]);
	return lucide(data.node.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([a, v]) => `${a}="${v}"`).join(" ")}/>`).join(""), size);
};
const FB = "ร้องเรียน ชมเชย และเสนอแนะ";
const FB_LEAD = "แจ้งเรื่องถึงสำนักงานสาธารณสุขอำเภอสองได้ที่นี่ ไม่ต้องระบุชื่อก็ได้ ส่งแล้วได้เลขอ้างอิงไว้ติดตามเรื่อง";
const FB_HANDLING = "สำนักงานตรวจสอบเรื่องทุกวันทำการ และรับเรื่องเพื่อประสานแก้ไขภายใน 1&nbsp;วันทำการ";
const FB_TYPES = [["service", "ร้องเรียนการให้บริการ", "message-square-warning"], ["corruption", "ร้องเรียนการทุจริต", "shield-alert"], ["compliment", "ชมเชย", "thumbs-up"], ["suggestion", "เสนอแนะ", "lightbulb"]];
pages["/contact/feedback"] = "feedback.html";
pages["/contact"] = "contact.html";
pages["/search"] = "search.html";
pages["/health"] = "health.html";
pages["/health/reports"] = "health-reports.html";
pages["/pages/privacy"] = "page-privacy.html";
pages["/pages/accessibility"] = "page-accessibility.html";
const fbHero = (sent) =>
	hero(
		[["หน้าแรก", HOME], ["ติดต่อเรา", to("/contact")], [FB, null]],
		`<h1 class="ah-h1 ita-h1">${k(FB)}</h1><p class="hero-sub ita-lead">${k(FB_LEAD)}</p>${sent ? "" : `<p class="fb-chip">${lu("clock", 16)}<span>${FB_HANDLING}</span></p>`}`,
		"",
		{ next: "var(--page)", drawn: ["complaint", null, "megaphone", null] },
	);
const [fbTel, fbMap, fbMail] = c12.links;
const fbOther = `<aside class="fb-other" aria-labelledby="feedback-other"><h2 id="feedback-other">ติดต่อทางอื่น</h2>
<dl class="sv-dl"><div><dt>โทรศัพท์</dt><dd><a class="fb-link" href="${fbTel[1]}">${lu("phone", 18)}${fbTel[0]}</a></dd></div>
<div><dt>เวลาทำการ</dt><dd>${c12.other[4]}</dd></div>
<div><dt>ยื่นเรื่องที่สำนักงาน</dt><dd>${c12.other[6]}<br><a class="fb-link" href="${esc(fbMap[1])}" target="_blank" rel="noopener">${mapPin}เปิดแผนที่<span class="vh"> (เปิดในแท็บใหม่)</span></a></dd></div>
<div><dt>อีเมล</dt><dd><a class="fb-link" href="${fbMail[1]}">${lu("mail", 18)}${fbMail[0]}</a></dd></div></dl></aside>`;
const req = '<span class="fb-req" aria-hidden="true">*</span>';
// `v`: the values the form holds; `bad`: each refused field's message; `alert`: the box over the
// form.
const fbForm = (v = {}, bad = {}, alert = "") => {
	const by = (field, ids = []) => {
		const all = [...ids, ...(bad[field] ? [`feedback-${field}-error`] : [])];
		return `${bad[field] ? ' aria-invalid="true"' : ""}${all.length ? ` aria-describedby="${all.join(" ")}"` : ""}`;
	};
	const err = (field) => (bad[field] ? `<p class="fb-err" id="feedback-${field}-error">${bad[field]}</p>` : "");
	return `<form class="fb-form" action="feedback-sent.html" method="get" novalidate aria-label="แบบส่งเรื่อง">${alert}
<fieldset class="fb-types"><legend>ประเภทเรื่อง ${req}</legend><div class="fb-type-grid">${FB_TYPES.map(([value, label, ic]) => `<label class="fb-type"><input type="radio" name="type" value="${value}" required${v.type === value ? " checked" : ""}${by("type")}><span class="fb-type-ic" aria-hidden="true">${lu(ic)}</span><span>${label}</span>${lu("circle-check-big")}</label>`).join("")}</div>${err("type")}</fieldset>
<div class="fb-note">${lu("shield-alert")}<p>เรื่องทุจริต หากไม่สะดวกแจ้งผ่านสำนักงาน แจ้งได้ที่ <b>สำนักงานสาธารณสุขจังหวัดแพร่</b> หรือ <b>ศูนย์ดำรงธรรม โทร <a href="tel:1567">1567</a></b></p></div>
<div class="fb-field"><label for="feedback-details">รายละเอียด ${req}</label><textarea id="feedback-details" name="details" rows="7" maxlength="3000" required${by("details", ["feedback-details-hint"])}>${v.details ?? ""}</textarea>${err("details")}<p class="fb-hint" id="feedback-details-hint">ไม่เกิน 3,000 ตัวอักษร</p></div>
<div class="fb-part"><h2>${k("ข้อมูลติดต่อกลับ")}</h2><div class="fb-contact">${[["name", "ชื่อ–นามสกุล", "text", "name"], ["telephone", "เบอร์โทรศัพท์", "tel", "tel"], ["email", "อีเมล", "email", "email"]]
		.map(([name, label, type, auto]) => `<div class="fb-field"><label for="feedback-${name}">${label} <span class="fb-opt">(ไม่บังคับ)</span></label><input id="feedback-${name}" name="${name}" type="${type}" autocomplete="${auto}" value="${v[name] ?? ""}"${name === "email" ? ` spellcheck="false"${by("email")}` : ""}>${name === "email" ? err("email") : ""}</div>`)
		.join("")}</div>
<p class="fb-info">${lu("info", 16)}<span>หากไม่ให้ช่องทางติดต่อ สำนักงานจะตอบกลับไม่ได้ แต่ยังติดตามเรื่องด้วยเลขอ้างอิงได้</span></p></div>
<div class="fb-part"><p class="fb-info">${lu("lock", 16)}<span>ข้อมูลที่กรอกส่งถึงผู้รับผิดชอบงานร้องเรียนของสำนักงานทางอีเมลเท่านั้น เว็บไซต์ไม่เก็บข้อมูลนี้ไว้ <a href="${url("/pages/privacy")}">นโยบายความเป็นส่วนตัว</a></span></p>
<div><button class="btn fb-send" type="submit">${lu("send")}ส่งเรื่อง</button></div></div></form>`;
};
const fbAlert = (title, text) => `<div class="fb-alert" role="alert">${lu("circle-alert")}<div><p><b>${title}</b></p><p>${text}</p></div></div>`;
const fbPage = (file, title, form) => page(file, title, `${fbHero(false)}<section class="sec ah-tint" aria-label="ส่งเรื่อง"><div class="wrap fb-grid">${form}${fbOther}</div></section>`, "", -1);
fbPage("feedback.html", FB, fbForm());
fbPage("feedback-refused.html", `แก้ไขข้อมูล – ${FB}`, fbForm({ email: "somchai@" }, { type: "เลือกประเภทเรื่อง", details: "กรอกรายละเอียดของเรื่อง", email: "อีเมลไม่ถูกต้อง เช่น name@example.com" }, fbAlert("ส่งเรื่องไม่ได้", "ตรวจสอบช่องที่ทำเครื่องหมายด้านล่าง")));
fbPage("feedback-failed.html", FB, fbForm({ type: "suggestion", details: "(ตัวอย่างข้อความ) ขอเสนอให้เพิ่มที่นั่งรอบริเวณหน้าสำนักงาน" }, {}, fbAlert("ส่งเรื่องไม่สำเร็จ", `ข้อความที่กรอกยังอยู่ ลองกดส่งอีกครั้ง หรือโทร <a href="${fbTel[1]}">${fbTel[0]}</a> ในเวลาทำการ`)));
page(
	"feedback-sent.html",
	FB,
	`${fbHero(true)}<section class="sec ah-tint" aria-label="ผลการส่งเรื่อง"><div class="wrap"><section class="fb-sent" aria-labelledby="feedback-sent"><div class="fb-sent-head">${lu("circle-check-big", 28)}<h2 id="feedback-sent">${k("ส่งเรื่องเรียบร้อยแล้ว")}</h2></div>
<div class="fb-ref"><p class="fb-ref-l">เลขอ้างอิงของคุณ ${sampleTag}</p><div class="fb-ref-row"><p class="fb-ref-n" translate="no">SH-7K2M-9QXD</p><button class="btn ghost fb-copy" type="button">${lu("copy")}คัดลอก</button></div>
<p class="fb-hint">จดหรือถ่ายภาพหน้าจอเก็บไว้ ใช้แจ้งเมื่อโทรสอบถามความคืบหน้า</p></div>
<p class="fb-info">${lu("clock", 16)}<span>${FB_HANDLING}</span></p><a class="more" href="${to("/contact")}"><span>กลับหน้าติดต่อเรา</span>${icon.arrow(18)}</a></section></div></section>`,
	"",
	-1,
);

// ---------- /about and its six pages (first draft after H36) ----------
// Live content of 2026-12-25 (content13.json): the About page's six destinations and Basic Page
// text, the organization page's text and table, three leaders, eleven people in five units
// (pictures at 360 px), and the first page of the three document lists (18 plans, 7 policies, 20
// results; results has a second page).
const c13 = JSON.parse(readFileSync(join(here, "content13.json"), "utf8"));
const ABOUT = 1; // the menu's "เกี่ยวกับเรา"
const ABOUT_ART = { "/about/organization": ["station", "t-sage"], "/about/leadership": ["people", "t-sky"], "/about/personnel": ["care", "t-peach"], "/about/policies": ["shield", "t-sun"], "/about/plans": ["document", "t-mint"], "/about/results": ["folder", "t-blue"] };
pages["/about"] = "about.html";
for (const x of c13.about.cards) pages[x.href] = `about-${x.href.split("/").pop()}.html`;
// A page's own links inside its text go to the prototype's pages.
const linked = (html) => html.replace(/href="(\/[^"]*)"/g, (m, h) => `href="${to(h)}"`);
// The six pages of this section, as chips under every one's heading (new against the live site).
const aboutChips = (here_) => `<nav aria-label="หัวข้อในเกี่ยวกับเรา"><ul class="chips ah-chips">${c13.about.cards.map((x) => `<li><a href="${to(x.href)}"${x.href === here_ ? ' aria-current="page"' : ""}>${x.title}</a></li>`).join("")}</ul></nav>`;
const aboutHero = (href, title, lead, card = "", drawn = [], next = "var(--page)") =>
	hero([["หน้าแรก", HOME], ["เกี่ยวกับเรา", "about.html"], [title, null]], `<h1 class="ah-h1 ah-big">${k(title)}</h1><p class="hero-sub ita-lead">${k(lead)}</p>${aboutChips(href)}`, card, { next, drawn });
page(
	"about.html",
	"เกี่ยวกับเรา",
	`${hero([["หน้าแรก", HOME], ["เกี่ยวกับเรา", null]], `<h1 class="ah-h1 ah-big">${k(c13.about.h1)}</h1><p class="hero-sub ita-lead">${k(c13.about.summary)}</p>`, "", { next: "var(--page)", drawn: ["people", null, "station", null] })}
<section class="sec ah-tint" aria-label="หัวข้อในเกี่ยวกับเรา"><div class="wrap"><ul class="svc-grid">${c13.about.cards
		.map((x) => `<li><a class="svc ${ABOUT_ART[x.href][1]}" href="${to(x.href)}">${svcWave}<div class="svc-text"><h2 class="svc-name">${k(x.title)}</h2><span class="svc-sum">${x.summary}</span><span class="svc-go">${icon.arrow(20)}</span></div>${art[ABOUT_ART[x.href][0]]}</a></li>`)
		.join("")}</ul></div></section>
<section class="sec ah-white ah-story"><div class="wrap"><div class="ar-body sv-body ab-body">${linked(c13.about.body)}</div></div></section>`,
	"",
	ABOUT,
);
page(
	pages["/about/organization"],
	c13.organization.h1,
	`<article>${aboutHero("/about/organization", c13.organization.h1, c13.organization.summary, "", ["station", null, "document", null], "")}
<section class="sec ah-white ah-story"><div class="wrap"><div class="ar-body sv-body ab-body">${linked(c13.organization.body).replace("<div><table>", '<div class="ab-table"><table>')}</div></div></section></article>`,
	"",
	ABOUT,
);
// A person: the picture, the name, the position, and the unit where the page gives it.
const face = (pic) => (pic ? `<span class="sf-pic"><img src="${pic.src}" width="${pic.w}" height="${pic.h}" alt="" loading="lazy" decoding="async"></span>` : `<span class="sf-pic sf-none" aria-hidden="true">${lu("user-round", 32)}</span>`);
const person = (x, pic, tag) => `<li class="sf">${face(pic)}<div class="sf-text"><${tag}>${k(x.name)}</${tag}><p class="sf-role">${x.ps[0]}</p>${x.ps[1] ? `<p class="sf-unit">${x.ps[1]}</p>` : ""}</div></li>`;
const [head, ...deputies] = c13.leaders;
page(
	pages["/about/leadership"],
	"ผู้บริหาร",
	`${aboutHero(
		"/about/leadership",
		"ผู้บริหาร",
		"ผู้บริหารของสำนักงานสาธารณสุขอำเภอสอง",
		`${pair("people", "heart")}<div class="ft-card sf-head">${face(c13.leaderPics[0])}<div class="sf-text"><h2>${k(head.name)}</h2><p class="sf-role">${head.ps[0]}</p></div></div>`,
	)}
<section class="sec ah-tint" aria-label="ผู้บริหารท่านอื่น"><div class="wrap"><ol class="sf-grid sf-two">${deputies.map((x, i) => person(x, c13.leaderPics[i + 1], "h2")).join("")}</ol></div></section>`,
	"",
	ABOUT,
);
let nthPic = 0;
page(
	pages["/about/personnel"],
	"บุคลากร",
	`${aboutHero("/about/personnel", "บุคลากร", "บุคลากรของสำนักงานสาธารณสุขอำเภอสอง แยกตามหน่วยงาน", "", ["people", null, "care", null])}
<div class="sec ah-tint"><div class="wrap sf-units">${c13.units
		.map((u, i) => `<section class="sf-unit-box" aria-labelledby="unit-${i + 1}"><div class="sf-unit-head"><h2 id="unit-${i + 1}">${k(u.unit)}</h2><p>${u.people.length} คน</p></div><ul class="sf-grid">${u.people.map((x) => person(x, c13.personPics[nthPic++], "h3")).join("")}</ul></section>`)
		.join("")}</div></div>`,
	"",
	ABOUT,
);
// The three lists of Documents by Document Type: the Documents list's rows.
const aboutDocs = { "/about/policies": ["นโยบาย", ["shield", null, "document", null]], "/about/plans": ["แผนงาน", ["document", null, "folder", null]], "/about/results": ["ผลการดำเนินงาน", ["folder", null, "ita", null]] };
for (const [href, [title, drawn]] of Object.entries(aboutDocs)) {
	const rows = c13.lists[href.replace("/about", "")].rows.map((r) => {
		const [type, year] = r.ps[1].split("•").map((x) => x.trim());
		const [, kind, size] = r.get[0].match(/\(([^,]+), ([^)]+)\)/);
		return { ...r, type, year: (year ?? "").replace("ปีงบประมาณ ", ""), kind, size };
	});
	page(
		pages[href],
		title,
		`${aboutHero(href, title, `เอกสาร${title}ของสำนักงานสาธารณสุขอำเภอสอง`, "", drawn)}
<section class="sec ah-tint" aria-label="รายการเอกสาร"><div class="wrap"><ul class="sv-files">${rows.map((r) => docRow(r)).join("")}</ul>${rows.length === 20 ? `<nav class="pager" aria-label="หน้าของรายการเอกสาร"><span aria-current="page">หน้า 1</span><a class="btn" href="${LIVE}${href}?page=2">หน้าถัดไป ${icon.arrow(18)}</a></nav>` : ""}</div></section>`,
		"",
		ABOUT,
	);
}

// ---------- /contact (first draft after H37) ----------
// Live content of 2026-12-25 (content14.json): the lead, the Office Contact's four details and the
// two routes. The live page shows no official channel today (none is set): `contact-channels.html`
// shows two as a sample.
const c14 = JSON.parse(readFileSync(join(here, "content14.json"), "utf8"));
const ctLead = "ที่อยู่ เวลาทำการ และช่องทางติดต่อสำนักงานสาธารณสุขอำเภอสอง จังหวัดแพร่";
if (!c14.text.includes(ctLead)) throw new Error("the Contact page's lead changed");
const ctOf = Object.fromEntries(c14.dl);
const ctLink = (start) => c14.links.find(([, h]) => h.startsWith(start));
const [ctTel, ctMail, ctMap] = [ctLink("tel:"), ctLink("mailto:"), ctLink("https://www.google.com/maps")];
const ctRoutes = [
	{ href: "/contact/feedback", art: "complaint", tint: "t-peach", title: "ร้องเรียนและเสนอแนะ", text: "ส่งเรื่องร้องเรียน ชมเชย หรือเสนอแนะถึงสำนักงานทางออนไลน์ ได้เลขอ้างอิงไว้ติดตาม" },
	{ href: "/health-services", art: "station", tint: "t-sky", title: "ติดต่อหน่วยบริการสุขภาพ", text: "ที่อยู่ เวลาทำการ และช่องทางติดต่อของโรงพยาบาลและ รพ.สต. อยู่ในหน่วยบริการสุขภาพที่เกี่ยวข้อง" },
];
const ctPage = (file, channels = []) =>
	page(
		file,
		"ติดต่อเรา",
		`${hero(
			[["หน้าแรก", HOME], ["ติดต่อเรา", null]],
			`<h1 class="ah-h1 ah-big">ติดต่อเรา</h1><p class="hero-sub">${k(ctLead)}</p>
<p class="ct-call"><span>โทรศัพท์</span><a class="tel" href="${ctTel[1]}">${ctTel[0]}</a></p>`,
			`${pair("phone", "heart")}<section class="ft-card ah-files sv-who" aria-labelledby="office"><h2 id="office">ที่ตั้งและการติดต่อ</h2><dl class="sv-dl hs-dl ct-dl">
<div><dt>ที่ตั้ง</dt><dd>${ctOf["ที่ตั้ง"].split("เปิดแผนที่")[0]}<a class="btn hs-open" href="${esc(ctMap[1])}" target="_blank" rel="noopener">${mapPin}เปิดแผนที่<span class="vh"> (เปิดในแท็บใหม่)</span></a></dd></div>
<div><dt>เวลาทำการ</dt><dd>${ctOf["เวลาทำการ"]}</dd></div>
<div><dt>อีเมล</dt><dd><a class="fb-link" href="${ctMail[1]}">${lu("mail", 18)}${ctMail[0]}</a></dd></div>
${channels.length ? `<div><dt>ช่องทางทางการ${sampleTag}</dt><dd><ul class="chips ct-chips">${channels.map((x) => `<li><a href="${LIVE}/contact" target="_blank" rel="noopener">${x}${lu("arrow-up-right", 16)}<span class="vh"> (เปิดในแท็บใหม่)</span></a></li>`).join("")}</ul></dd></div>` : ""}</dl></section>`,
			{ next: "var(--page)" },
		)}
<section class="sec ah-tint" aria-label="ช่องทางอื่น"><div class="wrap"><ul class="svc-grid ct-routes">${ctRoutes
			.map((x) => `<li><a class="svc ${x.tint}" href="${to(x.href)}">${svcWave}<div class="svc-text"><h2 class="svc-name">${k(x.title)}</h2><span class="svc-sum">${x.text}</span><span class="svc-go">${icon.arrow(20)}</span></div>${art[x.art]}</a></li>`)
			.join("")}</ul></div></section>`,
		"",
		-1,
	);
ctPage("contact.html");
ctPage("contact-channels.html", ["Facebook", "LINE"]);

// ---------- /search, the 404 page and the Basic Pages (first draft after H38) ----------
// Live content of 2026-12-25 (content15.json): the Search page's start state, the first page of
// "สุขภาพ" (85 results in eight groups), a query too short and one that finds nothing; the two Basic
// Pages the footer links. The 404 page's words are from src/pages/404.astro: no missing address was
// asked of the live site.
const c15 = JSON.parse(readFileSync(join(here, "content15.json"), "utf8"));
const SEARCH_LEAD = c15.search.start.ps[1];
// The Homepage's own search form, with the query it holds.
const searchForm = (id, value, placeholder) =>
	`<form class="search sr-form" action="search-found.html" role="search"><label class="vh" for="${id}">ค้นหาในเว็บไซต์</label>${icon.search(20)}<input id="${id}" name="q" type="search"${value ? ` value="${esc(value)}"` : ""} placeholder="${placeholder}"><button class="btn" type="submit">ค้นหา</button></form>`;
const searchHero = (st, under = "", drawn = [null, null, null, null]) =>
	hero([["หน้าแรก", HOME], ["ค้นหา", null]], `<h1 class="ah-h1 ah-big">ค้นหาข้อมูล</h1>${st.q ? "" : `<p class="hero-sub ita-lead">${k(SEARCH_LEAD)}</p>`}${searchForm("search-query", st.q, st.placeholder)}${under}`, "", { next: "var(--page)", drawn });
// Each kind's icon, as the site's (src/lib/search-matcher.ts KIND_ICONS), by the result's address.
const KIND_ICON = [["/activities", "heart"], ["/news", "message-square"], ["/announcements", "file-text"], ["/services", "users"], ["/health-services", "hospital"], ["/health/content", "heart-pulse"], ["/health", "file-chart-column"], ["/documents", "folder-open"], ["/ita", "shield-check"], ["/", "info"]];
const srRow = (r) => {
	const [meta, snippet] = r.ps.filter(Boolean);
	const [kind, date] = meta.split(" • ");
	return `<li class="hs"><span class="hs-ic" aria-hidden="true">${lu(KIND_ICON.find(([start]) => r.href.startsWith(start))[1], 24)}</span><div class="hs-text"><p class="hs-meta">${kind}${date ? ` · <time datetime="${r.datetime}">${date}</time>` : ""}</p><h2><a href="${to(r.href)}">${k(r.title)}</a></h2>${snippet ? `<p class="hs-addr sr-snip">${snippet}</p>` : ""}</div></li>`;
};
const searchPage = (file, title, st, under, body) => page(file, title, `${searchHero(st, under, body ? undefined : ["news", null, "document", null])}${body ? `<section class="sec ah-tint" aria-label="ผลการค้นหา"><div class="wrap">${body}</div></section>` : ""}`, "", -1);
searchPage("search.html", "ค้นหา", c15.search.start, "", "");
{
	const st = c15.search.found;
	const rows = st.results.filter((r, i, all) => all.findIndex((x) => x.href === r.href) === i);
	const groups = st.groups.map(([text, href, current]) => {
		const [, label, n] = text.match(/^(.*?)(\d+) รายการ$/);
		return `<li><a href="${current ? "search-found.html" : `${LIVE}${href.replace(/&/g, "&amp;")}`}"${current ? ' aria-current="true"' : ""}>${label}<span class="sr-n">${n}<span class="vh"> รายการ</span></span></a></li>`;
	});
	const next = st.links.find(([text]) => text === "หน้าถัดไป");
	searchPage(
		"search-found.html",
		"ค้นหา: พบ",
		st,
		`<nav aria-label="กลุ่มผลการค้นหา"><ul class="chips ah-chips sr-groups">${groups.join("")}</ul></nav>`,
		`<p class="sr-count">${st.ps[1]}</p><ul class="hs-list">${rows.map(srRow).join("")}</ul>${next ? `<nav class="pager" aria-label="หน้าของผลการค้นหา"><span aria-current="page">หน้า 1</span><a class="btn" href="${LIVE}${next[1].replace(/&/g, "&amp;")}">หน้าถัดไป ${icon.arrow(18)}</a></nav>` : ""}`,
	);
}
const browse = (st) => st.links.filter(([, h]) => h !== "/").map(([text, h]) => `<li><a href="${to(h)}">${text}</a></li>`);
for (const [file, title, st] of [["search-nothing.html", "ค้นหา: ไม่พบ", c15.search.nothing], ["search-short.html", "ค้นหา: คำสั้นเกินไป", c15.search.short]]) {
	const links = browse(st);
	searchPage(file, title, st, "", `<div class="sv-empty sr-empty">${art.folder}<p>${esc(st.ps[1])}</p><p class="sr-hint">${st.ps[2]}</p>${links.length ? `<ul class="chips sr-browse">${links.join("")}</ul>` : ""}</div>`);
}
// The pages of a status (H39, H40): no breadcrumb, the status number over the heading (H39: the 404
// page's label "ขออภัย" is gone), the sentence, then what the visitor can do.
const errLinks = (...links) => `<div class="ct-acts nf-acts">${links.map(([text, href, main]) => `<a class="btn${main ? "" : " ghost"}" href="${href}">${text}</a>`).join("")}</div>`;
const errPage = (file, code, title, text, under, drawn) =>
	page(
		file,
		title,
		hero([], `<p class="nf-code" aria-hidden="true">${code}</p><h1 class="ah-h1">${k(title)}</h1><p class="hero-sub ita-lead">${text}</p>${under}`, "", { next: "var(--page)", drawn }).replace(/<div class="wrap"><nav class="crumbs".*?<\/nav><\/div>/s, '<div class="wrap nf-top"></div>'),
		"",
		-1,
	);
const errHome = ["กลับไปหน้าแรก", HOME];
const errContact = ["ติดต่อเรา", to("/contact")];
const errTel = `<p class="nf-tel">ติดต่อสำนักงาน <a class="fb-link" href="${ctTel[1]}">${lu("phone", 18)}${ctTel[0]}</a></p>`;
errPage("not-found.html", 404, "ไม่พบหน้าที่คุณต้องการ", "ที่อยู่นี้อาจพิมพ์ไม่ถูกต้อง หรือหน้านี้อาจถูกย้ายหรือนำออกแล้ว", `${searchForm("not-found-query", "", "คุณกำลังมองหาอะไร?")}${errLinks(errHome, errContact)}`, ["folder", null, "document", null]);
// The words of the three below are the prototype's own (the site has no such page today): a draft
// for the Product Owner. None says "ขออภัย".
errPage("error-400.html", 400, "คำขอไม่ถูกต้อง", "ที่อยู่หรือข้อมูลที่ส่งมาไม่อยู่ในรูปแบบที่เว็บไซต์รับได้ กรุณาตรวจสอบที่อยู่แล้วลองใหม่อีกครั้ง", errLinks(errHome, errContact), ["document", null, "folder", null]);
errPage("error-403.html", 403, "ไม่สามารถเข้าถึงหน้านี้ได้", "หน้านี้ไม่เปิดให้เข้าชม หากคิดว่าเป็นข้อผิดพลาด กรุณาติดต่อสำนักงาน", errLinks(errHome, errContact), ["shield", null, "document", null]);
errPage("error-500.html", 500, "เว็บไซต์ขัดข้องชั่วคราว", "ระบบไม่สามารถแสดงหน้านี้ได้ในขณะนี้ กรุณาลองใหม่อีกครั้งในภายหลัง", `${errLinks(["ลองใหม่อีกครั้ง", "error-500.html", true], errHome)}${errTel}`, ["care", null, "heart", null]);
// A failed search (the site answers 500 on the Search page itself): the live message without its
// "ขออภัย".
{
	const st = { ...c15.search.nothing, q: c15.search.found.q };
	searchPage("search-failed.html", "ค้นหา: ขัดข้อง", st, "", `<div class="sv-empty sr-empty">${art.folder}<p>ระบบค้นหาขัดข้องชั่วคราว</p><p class="sr-hint">กรุณาลองใหม่อีกครั้งในภายหลัง หรือเลือกดูข้อมูลจากหมวดต่อไปนี้</p><ul class="chips sr-browse">${browse(c15.search.nothing).join("")}</ul></div>`);
}
// The proxy's notice while the application is stopped for the night's Recovery Set (deploy/caddy/
// songhealth.caddy, `handle_errors 502`, answered with 503). It must need nothing the stopped
// application serves, so this file stands alone: no font, picture, script or link into the site;
// the device's own type. Its title, its `songhealth-notice` meta and its two sentences are the live
// notice's.
{
	const html = `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="songhealth-notice" content="nightly-recovery-set">
<title>Prototype · สำรองข้อมูลประจำวัน | สำนักงานสาธารณสุขอำเภอสอง</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(42% 60% at 6% 10%,#dbe7f7 0,transparent 70%),radial-gradient(40% 64% at 94% 0%,#fbe7b3 0,transparent 70%),#eaf5f0;color:#16211d;font-family:system-ui,sans-serif;line-height:1.7}
main{width:100%;max-width:40rem;padding:3rem 1.25rem;text-align:center}
.office{margin:0;color:#0b6b57;font-weight:700}
.code{margin:1rem 0 0;color:#0b6b57;font-size:clamp(4.5rem,13vw,8.5rem);font-weight:600;line-height:1;letter-spacing:.02em}
h1{margin:.25rem 0 1rem;color:#123c33;font-size:clamp(1.5rem,3.4vw,2.25rem);line-height:1.4;text-wrap:balance}
p{margin:0}
.tel{margin-top:1.5rem}
.tel a{display:inline-block;padding:.6rem .25rem;color:#123c33;font-weight:700;text-underline-offset:4px}
a:focus-visible{outline:3px solid #0b6b57;outline-offset:3px;border-radius:6px}
</style>
</head>
<body>
<main>
<p class="office">สำนักงานสาธารณสุขอำเภอสอง</p>
<p class="code" aria-hidden="true">503</p>
<h1>ขณะนี้เว็บไซต์กำลังสำรองข้อมูลประจำวัน</h1>
<p>เว็บไซต์ปิดชั่วคราวเพียงไม่กี่นาที กรุณากลับมาใหม่อีกครั้งในอีกสักครู่</p>
<p class="tel">ติดต่อสำนักงาน <a href="${ctTel[1]}">${ctTel[0]}</a></p>
</main>
</body>
</html>`;
	writeFileSync(join(here, "out", "error-503.html"), html);
	console.log("error-503.html", Math.round(html.length / 1024) + " kB");
}
// A Basic Page: the heading and the summary on the hero, the text in the article column on white.
for (const [href, x] of Object.entries(c15.pages))
	page(
		pages[href],
		x.h1,
		`<article>${hero([["หน้าแรก", HOME], [x.h1, null]], `<h1 class="ah-h1 ah-big">${k(x.h1)}</h1><p class="hero-sub ita-lead">${k(x.ps[0])}</p>`, "", { drawn: href.endsWith("privacy") ? ["shield", null, "document", null] : ["care", null, "people", null] })}
<section class="sec ah-white ah-story"><div class="wrap"><div class="ar-body sv-body ab-body">${linked(x.body)}</div></div></section></article>`,
		"",
		-1,
	);

// ---------- /health, /health/reports and a Health Report's page (first draft after H41) ----------
// Live content of 2026-12-25 (content16.json): the hub's heading, lead and two destinations with
// their leads; the Health Reports list's heading and lead. The live site has no Health Report today
// ("ยังไม่มีรายงาน สุขภาพ"), so the three reports are the repository's demo ones
// (scripts/demo-dataset/content.ts), shown as samples with made-up dates and file sizes.
const c16 = JSON.parse(readFileSync(join(here, "content16.json"), "utf8"));
const hubTrail = [["หน้าแรก", HOME], ["ข้อมูลสุขภาพ", "health.html"]];
const withArt = (svg, slot) => svg.replace('class="il ', `class="il ${slot} `);
page(
	"health.html",
	c16.hub.h1,
	`${hero([["หน้าแรก", HOME], [c16.hub.h1, null]], `<h1 class="ah-h1 ah-big">${k(c16.hub.h1)}</h1><p class="hero-sub ita-lead">${k(c16.hub.ps[1])}</p>`, "", { next: "var(--page)", drawn: ["heart", null, "leaf", null] })}
<section class="sec ah-tint" aria-label="หัวข้อในข้อมูลสุขภาพ"><div class="wrap"><ul class="svc-grid ct-routes">${[
		["health-content.html", "t-blue", "ความรู้สุขภาพ", c16.hub.ps[2], book],
		["health-reports.html", "t-sage", "รายงานสุขภาพ", c16.hub.ps[3], chart],
	]
		.map(([href, tint, title, text, drawing]) => `<li><a class="svc ${tint}" href="${href}">${svcWave}<div class="svc-text"><h2 class="svc-name">${k(title)}</h2><span class="svc-sum">${text}</span><span class="svc-go">${icon.arrow(20)}</span></div>${drawing}</a></li>`)
		.join("")}</ul></div></section>`,
	"",
	HEALTH,
);
const reports = [
	{ file: "health-report-dengue.html", type: "รายงานสถานการณ์โรค", title: "รายงานสถานการณ์โรคไข้เลือดออก อำเภอสอง ไตรมาส 4/2569", summary: "จำนวนผู้ป่วย อัตราป่วย และการดำเนินงานควบคุมโรคไข้เลือดออกรายตำบล", period: "กรกฎาคม – กันยายน 2569", year: 2569, date: "17 ธ.ค. 2569", datetime: "2026-12-17", size: "1.2 MB" },
	{ file: "health-report-performance.html", type: "รายงานผลการดำเนินงาน", title: "รายงานผลการดำเนินงานสาธารณสุข อำเภอสอง ปีงบประมาณ 2569", summary: "สรุปผลการดำเนินงานตามตัวชี้วัดสำคัญของเครือข่ายบริการสุขภาพอำเภอสอง", period: "ตุลาคม 2568 – กันยายน 2569", year: 2569, size: "2.4 MB" },
	{ file: "health-report-vaccine.html", type: "รายงานสถานการณ์โรค", title: "รายงานความครอบคลุมการได้รับวัคซีนในเด็ก ไตรมาส 3/2569", summary: "ความครอบคลุมการได้รับวัคซีนพื้นฐานของเด็กอายุ 1–5 ปี แยกตามหน่วยบริการ", period: "เมษายน – มิถุนายน 2569", year: 2569, date: "25 ก.ย. 2569", datetime: "2026-09-25", size: "860 KB" },
];
// A report's row: the Health Service list's, with its type, report date and fiscal year, its
// summary and its reporting period.
const hrRow = (r, tag = "h2") =>
	`<li class="hs"><span class="hs-ic" aria-hidden="true">${lu("file-chart-column", 24)}</span><div class="hs-text"><p class="hs-meta">${r.type}${r.date ? ` · <time datetime="${r.datetime}">${r.date}</time>` : ""} · ปีงบประมาณ ${r.year}</p><${tag}><a href="${r.file}">${k(r.title)}</a></${tag}><p class="hs-addr sr-snip">${r.summary}</p><p class="hs-meta">ช่วงเวลาของรายงาน: ${r.period}</p></div></li>`;
const hrList = (file, title, rows) =>
	page(
		file,
		title,
		`${hero([...hubTrail, ["รายงานสุขภาพ", null]], `<h1 class="ah-h1 ah-big">${k(c16.list.h1)}</h1><p class="hero-sub ita-lead">${k(c16.list.ps[1])}</p>`, "", { next: "var(--page)", drawn: ["document", null, "folder", null] })}
<section class="sec ah-tint" aria-label="รายการรายงานสุขภาพ"><div class="wrap">${rows.length ? `<p class="sr-count">รายงาน ${rows.length} รายการ${sampleTag}</p><ul class="hs-list">${rows.map((r) => hrRow(r)).join("")}</ul>` : `<div class="sv-empty">${chart}<p>ยังไม่มีรายงานสุขภาพ</p></div>`}</div></section>`,
		"",
		HEALTH,
	);
hrList("health-reports.html", "รายงานสุขภาพ", reports);
hrList("health-reports-none.html", "รายงานสุขภาพ: ยังไม่มี", []);
for (const r of reports.slice(0, 2)) {
	const others = reports.filter((x) => x !== r);
	const facts = [["วันที่รายงาน", r.date && `<time datetime="${r.datetime}">${r.date}</time>`], ["ช่วงเวลาของรายงาน", r.period], ["ปีงบประมาณ", r.year], ["เจ้าของ/แหล่งที่มา", "สำนักงานสาธารณสุขอำเภอสอง"]];
	page(
		r.file,
		r.title,
		`<article>${hero(
			[...hubTrail, ["รายงานสุขภาพ", "health-reports.html"], [r.title, null]],
			`<p class="hs-kind">${r.type}</p>${sampleTag}<h1 class="ah-h1">${k(r.title)}</h1><p class="hero-sub">${r.summary}</p>
<dl class="ah-facts">${facts.filter(([, v]) => v).map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join("")}</dl>`,
			`${withArt(chart, "f1")}${withArt(art.document, "f2")}<section class="ft-card ah-files sv-who" aria-labelledby="report-document"><h2 id="report-document">เอกสารรายงาน</h2>
<p class="hr-doc"><a href="documents.html">${k(`เอกสาร${r.title}`)}</a></p>
<div class="doc-file"><span class="fl-type" aria-hidden="true">PDF</span><p>PDF · ${r.size}</p></div>
<a class="btn doc-get" href="documents.html">${download}ดาวน์โหลดเอกสาร<span class="vh"> เอกสาร${r.title} (PDF, ${r.size})</span></a></section>`,
			{ next: "var(--page)" },
		)}</article>
<aside class="sec ah-tint" aria-label="รายงานสุขภาพอื่น"><div class="wrap">${hHead("รายงานสุขภาพอื่น", ["รายงานสุขภาพทั้งหมด", "health-reports.html"])}<ul class="hs-list">${others.map((x) => hrRow(x, "h3")).join("")}</ul></div></aside>`,
		"",
		HEALTH,
	);
}
