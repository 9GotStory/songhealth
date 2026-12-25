// PROTOTYPE (throwaway): builds three self-contained Homepage variants from content.json.
// Question: which structure and how much graphic does the Product Owner pick (A, B or C)?
// Run from the repository root: node .tmp/prototypes/redesign-home/build.mjs <fonts-dir>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { art, icon, landscape, waves, blob } from "./art.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const fontsDir = process.argv[2];
const c = JSON.parse(readFileSync(join(here, "content.json"), "utf8"));
const LIVE = "https://songhealth.moph.go.th";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const url = (href) => (href?.startsWith("/") ? LIVE + href : href);
const img = (i, alt = "", extra = "") =>
	`<img src="${i.src}" width="${i.w}" height="${i.h}" alt="${esc(alt)}" decoding="async" ${extra}>`;
/** A title in phrases that stay whole: "a|b|c" breaks only between them. */
const nb = (s) =>
	s
		.split("|")
		.map((p) => `<span class="nb">${esc(p)}</span>`)
		.join("<wbr>");

// ---------- Content ----------
const leaders = [
	["นายกีระติ เวียงนาค", "สาธารณสุขอำเภอสอง"],
	["นายสวัสดิ์ ดวงใจ", "ผู้ช่วยสาธารณสุขอำเภอสอง"],
	["นายเกียรติศักดิ์ ทิพยกมลพันธ์", "ผู้ช่วยสาธารณสุขอำเภอสอง"],
].map(([name, role], i) => ({ name, role, img: c.leaders[i].img }));
// The live site has no Service yet: the demo dataset's six, shown as samples.
const services = [
	["complaint", "t-peach", "ร้องเรียนการปฏิบัติงาน|หรือการให้บริการ", "แจ้งเรื่องที่ไม่ได้รับความสะดวกหรือไม่เป็นธรรมจากการปฏิบัติงานของเจ้าหน้าที่"],
	["heart", "t-lilac", "แจ้งปัญหา|ด้านสุขภาพ", "แจ้งปัญหาสุขภาพในชุมชน เพื่อให้เจ้าหน้าที่ติดตามและประสานการดูแล"],
	["leaf", "t-mint", "แจ้งปัญหาสิ่งแวดล้อม|ที่กระทบสุขภาพ", "แจ้งเหตุรำคาญ กลิ่น ควัน น้ำเสีย หรือขยะที่กระทบสุขภาพของชุมชน"],
	["syringe", "t-sky", "ฉีดวัคซีนไข้หวัดใหญ่|ประจำปี", "รับวัคซีนไข้หวัดใหญ่ตามสิทธิที่หน่วยบริการสุขภาพที่เกี่ยวข้อง"],
	["document", "t-sun", "ขอข้อมูลหรือเอกสาร|จากสำนักงาน", "ขั้นตอนและช่องทางการขอข้อมูลข่าวสารของราชการ"],
	["shield", "t-sage", "ตรวจสอบสิทธิ|หลักประกันสุขภาพ", "ตรวจสอบสิทธิการรักษาพยาบาลของตนเองทางออนไลน์"],
];
const topicArt = { "cold-season": "cold", pm25: "pm25", stroke: "stroke", dengue: "dengue" };
const quickArt = { "/ita": ["ita", "t-mint"], "/announcements": ["megaphone", "t-sun"], "/documents": ["folder", "t-sky"] };
const featuredItem = c.news[2]; // a stand-in: the live site has no Featured item today
const nav = c.nav.slice(0, 7);

// ---------- Shared parts ----------
const heading = (a, title, more, lead = "", extra = "") => `
<div class="sh">${art[a]}<div class="sh-text"><h2>${title}${extra}</h2>${lead ? `<p class="lead">${lead}</p>` : ""}</div>
${more ? `<a class="more" href="${url(more[1])}"><span>${more[0]}</span>${icon.arrow(18)}</a>` : ""}</div>`;

const brand = `<a class="brand" href="${LIVE}/">${img(c.site.logo)}<span><b>${c.site.title}</b><small>${c.site.tagline}</small></span></a>`;

const header = `
<a class="skip" href="#main">ข้ามไปยังเนื้อหาหลัก</a>
<header class="hd"><div class="wrap hd-in">${brand}
<nav class="nav" aria-label="เมนูหลัก">${nav.map(([t, h], i) => `<a href="${url(h)}"${i === 0 ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>
<a class="hd-search" href="${LIVE}/search" aria-label="ค้นหา">${icon.search(20)}</a>
<details class="menu"><summary aria-label="เมนู">${icon.menu(22)}</summary><nav aria-label="เมนูหลัก (มือถือ)">${nav.map(([t, h]) => `<a href="${url(h)}">${t}</a>`).join("")}</nav></details>
</div></header>`;

const heroCopy = `
<p class="hero-chip">เว็บไซต์ทางการ · กระทรวงสาธารณสุข</p>
<h1 class="vh">${c.site.title}</h1>
<p class="hero-head">${nb("ศูนย์กลางข้อมูล บริการ |และการประสานงาน|ด้านสุขภาพ |ของประชาชน|ในอำเภอสอง |จังหวัดแพร่")}</p>
<form class="search" action="${LIVE}/search" role="search"><label class="vh" for="q">ค้นหาในเว็บไซต์</label>${icon.search(20)}
<input id="q" name="q" type="search" placeholder="คุณกำลังมองหาอะไร?"><button type="submit" aria-label="ค้นหา">${icon.arrow(20)}</button></form>`;

const featured = `
<a class="featured" href="${url(featuredItem.href)}"><span class="ft-pic">${blob()}${blob("blob2")}${img(featuredItem.img)}</span>
<span class="ft-text"><span class="ft-tag">เรื่องเด่น</span><span class="ft-title">${esc(featuredItem.title)}</span><span class="ft-date">${featuredItem.date}</span></span></a>`;

const svcCard = ([a, tint, name, sum], v) => `
<li><a class="svc ${tint}" href="${LIVE}/services">${v === "b" ? `<span class="svc-art">${art[a]}</span>` : art[a]}
${v === "c" ? `<span class="svc-text"><span class="svc-name">${nb(name)}</span><span class="svc-sum">${sum}</span></span>` : `<span class="svc-name">${nb(name)}</span><span class="svc-sum">${sum}</span>`}
<span class="svc-go">${icon.arrow(20)}</span></a></li>`;

const servicesSec = (v) => `
<section class="sec services"><div class="wrap">
${heading("care", "บริการประชาชน", ["บริการทั้งหมด", "/services"], "", '<span class="sample">ตัวอย่าง</span>')}
<ul class="svc-grid">${services.map((s) => svcCard(s, v)).join("")}</ul></div></section>`;

const leadersSec = `
<section class="sec leaders"><div class="wrap leaders-in">
${heading("people", "ผู้บริหาร", ["ผู้บริหารทั้งหมด", "/about/leadership"])}
<ul class="ld-list">${leaders.map((l) => `<li class="ld"><span class="face">${blob()}${img(l.img)}</span><span><b>${l.name}</b><span>${l.role}</span></span></li>`).join("")}</ul>
</div></section>`;

const newsItem = (n, lead = false) => `
<a class="nw${lead ? " nw-lead" : ""}" href="${url(n.href)}"><span class="nw-pic">${img(n.img, "", lead ? "" : 'loading="lazy"')}</span>
<span class="nw-body"><time datetime="${n.datetime}">${n.date}</time><h3 class="nw-title">${esc(n.title)}</h3></span></a>`;

const newsBlock = `
${heading("news", "ข่าวประชาสัมพันธ์", ["ข่าวทั้งหมด", "/news"])}
<div class="nw-grid">${newsItem(c.news[0], true)}
<ul class="nw-list">${c.news.slice(1).map((n) => `<li>${newsItem(n)}</li>`).join("")}</ul></div>`;

const annBlock = `
${heading("megaphone", "ประกาศ", ["ประกาศทั้งหมด", "/announcements"], "ข้อมูลที่อาจมีวันสิ้นสุด|หรือการดำเนินการ".replace("|", ""))}
<ul class="an-list">${c.announcements
	.map((a) => {
		const [day, ...rest] = a.date.split(" ");
		return `<li><a class="an" href="${url(a.href)}"><time class="an-date" datetime="${a.datetime}"><b>${day}</b><span>${rest.join(" ")}</span></time>
<span class="an-body"><span class="an-cat">${a.summary}</span><span class="an-title">${esc(a.title)}</span></span><span class="an-go">${icon.arrow(20)}</span></a></li>`;
	})
	.join("")}</ul>`;

const healthSec = `
<section class="sec health"><div class="wrap">
${heading("heart", "ความรู้สุขภาพ", ["ความรู้สุขภาพทั้งหมด", "/health/content"])}
<ul class="chips" aria-label="หัวข้อสุขภาพ">${c.topics.map(([t, h]) => `<li><a href="${url(h)}">${t}</a></li>`).join("")}</ul>
<ul class="hc-grid">${c.health
	.map(
		(h) => `<li><a class="hc" href="${url(h.href)}">${art[topicArt[h.href.split("/").pop()]]}
<span class="hc-topic">${h.cat}</span><h3 class="hc-title">${esc(h.title)}</h3><p class="hc-sum">${esc(h.summary)}</p><span class="hc-go">อ่านต่อ ${icon.arrow(18)}</span></a></li>`,
	)
	.join("")}</ul></div></section>`;

const discSec = `
<section class="sec disc"><div class="wrap"><div class="disc-panel hov">
<div class="disc-copy">${art.station}<h2>${nb("หน่วยบริการสุขภาพ|ในอำเภอสอง")}</h2><p>เลือกตำบลหรือพิมพ์ชื่อ เพื่อดูข้อมูลติดต่อ เวลาเปิดบริการ และแผนที่</p>
<dl class="disc-nums"><div><dt>หน่วยบริการ</dt><dd>17</dd></div><div><dt>พื้นที่</dt><dd>8</dd></div></dl></div>
<form class="disc-form" action="${LIVE}/health-services"><label>พื้นที่รับผิดชอบ<select name="area">${c.discovery.areas.map((a) => `<option>${a}</option>`).join("")}</select></label>
<label>ชื่อหน่วยบริการ<input name="q" type="text" autocomplete="off"></label><button class="btn" type="submit">${icon.search(20)} ค้นหา</button></form>
</div></div></section>`;

const actSec = `
<section class="sec acts"><div class="wrap">
${heading("camera", "กิจกรรม", ["กิจกรรมทั้งหมด", "/activities"])}
<ul class="act-grid">${c.activities
	.map(
		(a, i) => `<li class="act${i === 0 ? " act-lead" : ""}"><a href="${url(a.href)}"><span class="act-pic">${a.img ? img(a.img, "", 'loading="lazy"') : ""}</span>
<span class="act-cap"><time datetime="${a.datetime}">${a.date}</time><span class="act-title">${esc(a.title)}</span></span></a></li>`,
	)
	.join("")}</ul></div></section>`;

const quickBlock = `
${heading("folder", nb("ข้อมูลและ|เอกสารสำคัญ"), null)}
<ul class="qa-grid">${c.quick.map(([t, h]) => `<li><a class="qa ${quickArt[h][1]}" href="${url(h)}">${art[quickArt[h][0]]}<span class="qa-name">${t}</span>${icon.arrow(20)}</a></li>`).join("")}</ul>`;

const contactBlock = `
<div class="ct-panel hov"><div class="ct-main">${art.phone}<h2>ติดต่อสำนักงาน</h2><a class="tel" href="tel:054000000">054 000 000</a></div>
<ul class="ct-list"><li>${icon.pin(20)}<span>9/1 ม.5 ต.บ้านกลาง อ.สอง จ.แพร่ 54120<br><a href="https://www.google.com/maps/search/?api=1&amp;query=18.468839117609683%2C100.18344928465352" target="_blank" rel="noopener">เปิดแผนที่ ${icon.out(16)}<span class="vh">(เปิดในแท็บใหม่)</span></a></span></li>
<li>${icon.clock(20)}<span>จันทร์–ศุกร์ 08:30–16:30 น. เว้นวันหยุดราชการ</span></li></ul>
<a class="btn" href="${LIVE}/contact">ข้อมูลติดต่อทั้งหมด ${icon.arrow(18)}</a></div>`;

const footer = (v) => `
<footer class="ft">${v === "b" ? waves() : ""}<div class="wrap ft-in"><a class="brand" href="${LIVE}/">${img(c.site.logo)}<span><b>${c.site.title}</b><small>จังหวัดแพร่ · กระทรวงสาธารณสุข</small></span></a>
<nav class="ft-links" aria-label="ลิงก์ท้ายหน้า">${c.footerLinks.map(([t, h]) => `<a href="${url(h)}">${t}</a>`).join("")}</nav></div></footer>`;

// ---------- The three variants ----------
const variants = {
	a: {
		name: "A · พื้นกลางล้วน สีอยู่ในการ์ด",
		main: `
<section class="hero"><div class="wrap hero-grid"><div class="hero-copy">${heroCopy}</div>${featured}</div>${landscape("light")}</section>
${servicesSec("a")}${leadersSec}
<section class="sec"><div class="wrap na-grid"><div class="news">${newsBlock}</div><div class="anns">${annBlock}</div></div></section>
${healthSec}${discSec}${actSec}
<section class="sec"><div class="wrap qc-grid"><div class="quick">${quickBlock}</div><div class="contact">${contactBlock}</div></div></section>`,
	},
	b: {
		name: "B · แถบหัวสีอ่อนแบบ mesh gradient",
		main: `
<section class="hero"><div class="floaters" aria-hidden="true">${["heart", "leaf", "syringe", "shield", "megaphone", "folder"].map((a, i) => art[a].replace('class="il ', `class="il fl-${i + 1} `)).join("")}</div>
<div class="wrap hero-center">${heroCopy}</div>${waves()}</section>
<div class="wrap ft-wrap">${featured}</div>
${servicesSec("b")}${leadersSec}
<section class="sec news"><div class="wrap">${newsBlock}</div></section>
<section class="anns">${waves()}<div class="wrap">${annBlock}</div>${waves("waves-b")}</section>
${healthSec}${discSec}${actSec}
<section class="sec quick"><div class="wrap">${quickBlock}</div></section>
<section class="sec contact" style="padding-top:0"><div class="wrap">${contactBlock}</div></section>`,
	},
	c: {
		name: "C · เขียวเข้มเฉพาะ hero",
		main: `
<section class="hero"><div class="wrap hero-grid"><div class="hero-copy">${heroCopy}</div>${featured}</div>${landscape("deep")}</section>
${servicesSec("c")}${leadersSec}
<section class="sec news"><div class="wrap">${newsBlock}</div></section>
<section class="sec anns"><div class="wrap anns-in">${annBlock.replace('<ul class="an-list">', '</div><ul class="an-list">').replace('<div class="sh">', '<div><div class="sh">')}</div></section>
${healthSec}${discSec}${actSec}
<section class="sec quick"><div class="wrap">${quickBlock}</div></section>
<section class="sec contact" style="padding-top:0"><div class="wrap">${contactBlock}</div></section>`,
	},
};

// ---------- Motion: one set of keyframes, three triggers ----------
const KF = {
	pop: "from{transform:scale(.55)}60%{transform:scale(1.12)}to{transform:scale(1)}",
	beat: "0%,100%{transform:scale(1)}25%{transform:scale(1.1)}50%{transform:scale(1)}75%{transform:scale(1.07)}",
	sway: "0%,100%{transform:rotate(0)}30%{transform:rotate(-7deg)}70%{transform:rotate(5deg)}",
	float: "0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}",
	push: "0%,100%{transform:translateX(0)}50%{transform:translateX(-9px)}",
	drop: "0%{transform:translateY(-12px);opacity:0}40%{opacity:1}100%{transform:translateY(0)}",
	twinkle: "0%,100%{transform:scale(1)}40%{transform:scale(.4)}70%{transform:scale(1.2)}",
	fall: "0%{transform:translateY(-14px) rotate(-25deg)}100%{transform:translateY(0) rotate(0)}",
	drift: "0%,100%{transform:translateX(0)}50%{transform:translateX(8px)}",
	spin: "from{transform:rotate(0)}to{transform:rotate(360deg)}",
	flutter: "0%,50%,100%{transform:scaleX(1)}25%,75%{transform:scaleX(.5)}",
	scan: "0%,100%{transform:translate(0,0)}35%{transform:translate(-14px,-10px)}70%{transform:translate(-4px,-20px)}",
	wave: "0%,100%{transform:scale(1);opacity:1}40%{transform:scale(.8);opacity:.3}",
	rise: "0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}",
	pin: "0%{transform:translateY(-18px)}60%{transform:translateY(3px)}100%{transform:translateY(0)}",
	ring: "0%,100%{transform:rotate(0)}20%{transform:rotate(-9deg)}40%{transform:rotate(8deg)}60%{transform:rotate(-6deg)}80%{transform:rotate(4deg)}",
	sun: "from{transform:translateY(46px)}to{transform:translateY(0)}",
	cloud: "from{transform:translateX(-46px)}to{transform:translateX(0)}",
	flag: "0%,100%{transform:skewY(0)}33%{transform:skewY(-9deg)}66%{transform:skewY(6deg)}",
	tree: "0%,100%{transform:rotate(0)}40%{transform:rotate(4deg)}75%{transform:rotate(-2deg)}",
};
const names = Object.keys(KF);
const HOVER = ":is(a, .hov, .sh):is(:hover, :focus-visible)";
const motion = `
@media (prefers-reduced-motion: no-preference) {
${names.map((n) => `@keyframes il-${n}{${KF[n]}}@keyframes il-${n}-h{${KF[n]}}`).join("\n")}
/* 1. Entering the window: the visitor's scrolling drives it. */
@supports (animation-timeline: view()) {
.il .m{animation-duration:1ms;animation-timing-function:linear;animation-fill-mode:both;animation-timeline:view();animation-range:entry 15% cover 45%}
${names.map((n) => `.il .m-${n}{animation-name:il-${n}}`).join("")}
}
/* 2. The page opening: one round in the hero, over within three seconds. */
.hero .il .m,.land .m{animation-timeline:auto;animation-duration:1.5s;animation-timing-function:cubic-bezier(.3,.7,.3,1);animation-delay:.25s;animation-fill-mode:both;animation-iteration-count:1}
${names.map((n) => `.hero .il .m-${n},.land .m-${n}{animation-name:il-${n}}`).join("")}
.land .m-late,.il .m-late{animation-delay:.6s}
.land .m-flag{transform-origin:0% 50%;animation-iteration-count:2}
.land .m-tree{transform-origin:50% 100%}
/* 3. A link or a panel under the pointer, or a link with the keyboard's focus: one round. */
${HOVER} .il .m{animation-timeline:auto;animation-duration:.9s;animation-timing-function:ease-in-out;animation-delay:0s;animation-iteration-count:1}
${names.map((n) => `${HOVER} .il .m-${n}{animation-name:il-${n}-h}`).join("")}
}`;

// ---------- Fonts, embedded so each file stands alone ----------
const b64 = (p) => readFileSync(p).toString("base64");
const TH = "U+0E01-0E5B,U+200C-200D,U+25CC";
const LA = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212";
const face = (family, weight, file, range = "") =>
	`@font-face{font-family:"${family}";font-weight:${weight};font-style:normal;font-display:swap;src:url(data:font/woff2;base64,${b64(file)}) format("woff2");${range ? `unicode-range:${range};` : ""}}`;
const noto = { 400: "Regular", 500: "Medium", 600: "SemiBold", 700: "Bold" };
const fonts = [
	...Object.entries(noto).map(([w, n]) => face("Noto Sans Thai", w, join(root, `src/assets/fonts/NotoSansThai-${n}.woff2`))),
	...["thai", "latin"].map((s) => face("Prompt", 600, join(fontsDir, `@fontsource/prompt/files/prompt-${s}-600-normal.woff2`), s === "thai" ? TH : LA)),
	...[400, 500, 600].flatMap((w) => ["thai", "latin"].map((s) => face("Sarabun", w, join(fontsDir, `@fontsource/sarabun/files/sarabun-${s}-${w}-normal.woff2`), s === "thai" ? TH : LA))),
].join("\n");

const css = readFileSync(join(here, "styles.css"), "utf8").replace("/* @@MOTION@@ (build.mjs writes the keyframes and their triggers here) */", motion);

const bar = (key) => `
<aside class="pbar" aria-label="ตัวเลือกของ prototype"><b>${variants[key].name}</b>
<fieldset><legend>สี</legend><input type="radio" name="pal" id="pal-new" checked><label for="pal-new">เขียวใหม่ + pastel</label><input type="radio" name="pal" id="pal-cur"><label for="pal-cur">token ปัจจุบัน</label></fieldset>
<fieldset><legend>ฟอนต์</legend><input type="radio" name="font" id="font-noto" checked><label for="font-noto">Noto Sans Thai</label><input type="radio" name="font" id="font-duo"><label for="font-duo">Prompt + Sarabun</label></fieldset>
<fieldset><legend>เรื่องเด่น</legend><input type="checkbox" id="feat" checked><label for="feat">แสดง</label></fieldset></aside>`;

export { c, LIVE, esc, url, img, nb, nav, heading, brand, variants, footer, motion, fonts, css, topicArt, here };
export { leaders };
export { heroCopy, featured, servicesSec, leadersSec, newsBlock, annBlock, healthSec, discSec, actSec, quickBlock, contactBlock };

mkdirSync(join(here, "out"), { recursive: true });
for (const key of process.argv[1] === fileURLToPath(import.meta.url) ? Object.keys(variants) : []) {
	const html = `<!doctype html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Prototype ${key.toUpperCase()} · หน้าแรก Songhealth</title>
<style>${fonts}\n${css}</style></head>
<body class="v-${key}">${header}<main id="main">${variants[key].main}</main>${footer(key)}${bar(key)}</body></html>`;
	const file = join(here, "out", `songhealth-home-${key.toUpperCase()}.html`);
	writeFileSync(file, html);
	console.log(file, Math.round(html.length / 1024) + " kB");
}
