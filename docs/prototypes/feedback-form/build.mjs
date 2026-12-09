// PROTOTYPE (throwaway), Feature 018: the Feedback page /contact/feedback (grill 2026-12-09).
// Question: what should the page look like? Three structurally different variants, ?variant=A|B|C:
//   A "การ์ดฟอร์มเหนือขอบ"   the form in one white card over the field's edge, as /contact's details card
//   B "ฟอร์ม + แถบข้าง"      the form beside an aside (reply time, other channels, corruption channels)
//   C "ทีละขั้น"             numbered steps 1–3, each its own white block, types as described rows
// Each in three states (one file each): the empty form, a failed send, and the sent page.
// node .tmp/prototypes/feedback-form/build.mjs  →  feedback-*.html, proto.css
// Shell (header, footer) and the field's markup: the development runtime's /contact (demo dataset).
// The error colour #b42318 is NOT a token: the design system has none (a question for the PO).
import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";

const here = new URL("./", import.meta.url);
const O = "http://127.0.0.1:4324";
const live = await (await fetch(`${O}/contact`)).text();
const clean = (html) =>
	html
		.replace(/ data-astro-[a-z-]+="[^"]*"/g, "")
		.replace(/ data-astro-[a-z-]+(?=[ >])/g, "")
		.replace(/(href|src|action)="\//g, `$1="${O}/`)
		.replace(/(srcset)="[^"]*"/g, "");
const bodyOpen = live.indexOf(">", live.indexOf("<body")) + 1;
const header = clean(live.slice(bodyOpen, live.indexOf("<main")));
const footer = clean(live.slice(live.indexOf("</main>") + 7, live.indexOf("</body>"))).replace(/<script\b[\s\S]*?<\/script>/g, "");
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const icons = new Map();
for (const name of [
	"message-square", "message-square-warning", "shield-alert", "thumbs-up", "lightbulb", "send", "copy",
	"circle-check-big", "circle-alert", "clock", "phone", "mail", "map-pin", "lock", "arrow-right", "chevron-right",
	"arrow-up-right", "info", "user-round", "headset",
]) {
	const source = await readFile(`node_modules/@lucide/astro/src/icons/${name}.ts`, "utf8");
	const { node } = JSON.parse(source.match(/iconData: LucideIconData = (\{.*\});/)[1]);
	icons.set(name, node.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join(""));
}
const icon = (name, size = 16, cls = "") =>
	`<svg class="shrink-0 ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons.get(name)}</svg>`;

// Demo dataset's Office Contact, as /contact shows it on the development runtime.
const PHONE = "054 000 000";
const EMAIL = "contact@example.invalid";
const HOURS = "จันทร์–ศุกร์ 08.30–16.30 น.\nเว้นวันหยุดราชการ";
const ADDRESS = "[ตัวอย่าง] 99 หมู่ 1 ตำบลบ้านกลาง\nอำเภอสอง จังหวัดแพร่ 54120";
const REPLY = "สำนักงานจะแจ้งผลหรือความคืบหน้าภายใน 15 วัน";
const REF = "SH-7K3F-9QX2";
const TYPES = [
	{ v: "service", icon: "message-square-warning", label: "ร้องเรียนการให้บริการ", hint: "การบริการหรือการปฏิบัติงานของเจ้าหน้าที่" },
	{ v: "corruption", icon: "shield-alert", label: "ร้องเรียนการทุจริต", hint: "การทุจริตหรือประพฤติมิชอบ ผู้แจ้งไม่ต้องระบุชื่อ" },
	{ v: "compliment", icon: "thumbs-up", label: "ชมเชย", hint: "เจ้าหน้าที่หรือบริการที่ประทับใจ" },
	{ v: "suggestion", icon: "lightbulb", label: "เสนอแนะ", hint: "ความคิดเห็นเพื่อปรับปรุงบริการ" },
];
const FILLED = {
	type: "service",
	details: "[ตัวอย่าง] วันที่ 3 ธ.ค. ไปติดต่อขอเอกสารที่สำนักงานช่วงบ่าย รอนานเกือบชั่วโมงโดยไม่มีเจ้าหน้าที่แจ้งว่าต้องรอถึงเมื่อไร อยากให้มีบัตรคิวหรือป้ายบอกขั้นตอน",
	name: "",
	phone: "08x-xxx-xxxx",
	email: "",
};

// ---------------------------------------------------------------------------------------------
// The field and its heading: /contact's markup with this page's words (§7.8, §9.10)
// ---------------------------------------------------------------------------------------------
const breadcrumb = `<nav aria-label="เส้นทางนำทาง"><ol class="flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-surface-base/75">
<li class="flex min-w-0 items-center gap-2"><a class="underline underline-offset-4 text-surface-base" href="${O}/">หน้าแรก</a></li>
<li class="flex min-w-0 items-center gap-2">${icon("chevron-right")}<a class="underline underline-offset-4 text-surface-base" href="${O}/contact">ติดต่อเรา</a></li>
<li class="flex min-w-0 items-center gap-2">${icon("chevron-right")}<span aria-current="page" class="wrap-anywhere max-sm:truncate text-surface-base">ร้องเรียน ชมเชย และเสนอแนะ</span></li></ol></nav>`;
const headingBlock = (lead, after = "") => `<div class="flex min-w-0 flex-col gap-4"><div class="flex min-w-0 items-center gap-3.5 sm:gap-5">
<span aria-hidden="true" class="flex size-13 shrink-0 items-center justify-center rounded-16 sm:size-18 sm:rounded-22 bg-accent-warm text-brand-dark">${icon("message-square", 24)}</span>
<div class="min-w-0"><p class="mb-1.5 text-label font-semibold tracking-[0.02em] before:mr-2.5 before:opacity-55 before:content-['/'] after:ml-2.5 after:opacity-55 after:content-['/'] text-surface-base">ติดต่อ</p>
<h1 class="section-title wrap-anywhere text-surface-base">ร้องเรียน ชมเชย และเสนอแนะ</h1></div></div>
<p class="max-w-prose text-body-large">${lead}</p>${after}</div>`;
const field = (inner, { over = true } = {}) => `<div class="deep-field focus-ring-on-dark relative overflow-x-clip rounded-b-24 text-surface-base sm:rounded-b-32 sm:[--deep-field-glow:28%_12rem_at_100%_0%]">
<div aria-hidden="true" class="pointer-events-none absolute inset-0 overflow-clip rounded-b-[inherit]"><span class="absolute rounded-pill top-15 -right-42.5 size-130 border-[1.5px] border-surface-base/18 max-lg:hidden"></span></div>
<div class="page-container relative flex flex-col gap-6 sm:gap-8 pt-6 ${over ? "pb-24 sm:pb-32" : "pb-10 lg:pb-12"}">${breadcrumb}${inner}</div></div>`;
const LEAD = "แจ้งเรื่องถึงสำนักงานสาธารณสุขอำเภอสองได้ที่นี่ ไม่ต้องระบุชื่อก็ได้ ส่งแล้วได้เลขอ้างอิงไว้ติดตามเรื่อง";

// ---------------------------------------------------------------------------------------------
// Form parts
// ---------------------------------------------------------------------------------------------
const ERR = "text-[#b42318]";
const input =
	"block w-full min-h-13 rounded-14 border-[1.5px] border-border-input bg-surface-base px-4 text-body text-text-primary placeholder:text-text-secondary focus:outline-3 focus:outline-offset-2 focus:outline-brand-primary";
const labelCls = "text-label font-semibold text-text-primary";
const fieldWrap = (id, label, control, hint = "", req = false) => `<div class="flex flex-col gap-2">
<label for="${id}" class="${labelCls}">${label}${req ? ` <span class="${ERR}" aria-hidden="true">*</span>` : ` <span class="font-normal text-text-secondary">(ไม่บังคับ)</span>`}</label>${control}${hint ? `<p class="text-small text-text-secondary">${hint}</p>` : ""}</div>`;
const details = (v, rows = 7) =>
	fieldWrap(
		"fb-details",
		"รายละเอียด",
		`<textarea id="fb-details" name="details" rows="${rows}" maxlength="3000" required class="${input} py-3 leading-relaxed" placeholder="เล่าว่าเกิดอะไรขึ้น ที่ไหน เมื่อไร">${esc(v.details)}</textarea>
<p class="self-end text-small text-text-secondary">${v.details.length.toLocaleString("th-TH")} / 3,000 ตัวอักษร</p>`,
		"",
		true,
	);
const contactFields = (v, cols = "sm:grid-cols-2") => `<div class="grid gap-5 ${cols}">
${fieldWrap("fb-name", "ชื่อ–นามสกุล", `<input id="fb-name" name="name" autocomplete="name" class="${input}" value="${esc(v.name)}">`)}
${fieldWrap("fb-phone", "เบอร์โทรศัพท์", `<input id="fb-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" class="${input}" value="${esc(v.phone)}">`)}
${fieldWrap("fb-email", "อีเมล", `<input id="fb-email" name="email" type="email" autocomplete="email" class="${input}" value="${esc(v.email)}">`)}
</div>
<p class="flex items-start gap-2 text-small text-text-secondary">${icon("info", 16, "mt-1")}หากไม่ให้ช่องทางติดต่อ สำนักงานจะตอบกลับไม่ได้ แต่ยังติดตามเรื่องด้วยเลขอ้างอิงได้</p>`;
const corruptionNote = `<div class="flex items-start gap-3 rounded-16 bg-surface-soft p-4 text-small text-text-secondary-on-soft">${icon("shield-alert", 20, "mt-0.5 text-brand-primary")}
<p>เรื่องทุจริต หากไม่สะดวกแจ้งผ่านสำนักงาน แจ้งได้ที่ <b class="font-semibold text-text-primary">สำนักงานสาธารณสุขจังหวัดแพร่</b> หรือ <b class="font-semibold text-text-primary">ศูนย์ดำรงธรรม โทร 1567</b> [ตัวอย่างข้อความ]</p></div>`;
const privacy = `<p class="flex items-start gap-2 text-small text-text-secondary">${icon("lock", 16, "mt-1")}<span>ข้อมูลที่กรอกส่งถึงผู้รับผิดชอบงานร้องเรียนของสำนักงานทางอีเมลเท่านั้น เว็บไซต์ไม่เก็บข้อมูลนี้ไว้ <a class="text-brand-primary underline underline-offset-4" href="${O}/pages/privacy">นโยบายความเป็นส่วนตัว</a></span></p>`;
const submit = `<button type="submit" class="inline-flex min-h-13 items-center justify-center gap-2 rounded-pill bg-brand-primary px-8 text-body font-semibold text-surface-base hover:bg-brand-dark max-sm:w-full">${icon("send", 20)}ส่งเรื่อง</button>`;
const honeypot = `<div aria-hidden="true" class="hidden"><label>เว็บไซต์<input name="website" tabindex="-1" autocomplete="off"></label></div>`;
const failedBanner = `<div role="alert" class="flex items-start gap-3 rounded-16 border-[1.5px] border-[#b42318] bg-[#fef3f2] p-4">${icon("circle-alert", 20, `mt-0.5 ${ERR}`)}
<div class="flex flex-col gap-1"><p class="font-semibold ${ERR}">ส่งเรื่องไม่สำเร็จ</p><p class="text-small text-text-primary">ข้อความที่กรอกยังอยู่ ลองกดส่งอีกครั้ง หรือโทร <a class="font-semibold text-brand-primary underline underline-offset-4" href="tel:054000000">${PHONE}</a> ในเวลาทำการ</p></div></div>`;

// Type pickers, three shapes
const typeTiles = (sel) => `<fieldset class="flex flex-col gap-3"><legend class="${labelCls} mb-3">ประเภทเรื่อง <span class="${ERR}" aria-hidden="true">*</span></legend>
<div class="grid gap-3 sm:grid-cols-2">${TYPES.map(
	(t) => `<label class="relative flex min-h-16 cursor-pointer items-center gap-3 rounded-16 border-[1.5px] p-4 ${t.v === sel ? "border-brand-primary bg-surface-soft" : "border-border-default bg-surface-base hover:border-brand-primary"}">
<input type="radio" name="type" value="${t.v}" ${t.v === sel ? "checked" : ""} class="peer sr-only" required>
<span class="flex size-11 shrink-0 items-center justify-center rounded-14 ${t.v === sel ? "bg-brand-primary text-surface-base" : "bg-surface-soft text-brand-primary"}">${icon(t.icon, 20)}</span>
<span class="font-semibold text-text-primary">${t.label}</span>${t.v === sel ? `<span class="ml-auto text-brand-primary">${icon("circle-check-big", 20)}</span>` : ""}</label>`,
).join("")}</div></fieldset>`;
const typePills = (sel) => `<fieldset><legend class="${labelCls} mb-3">ประเภทเรื่อง <span class="${ERR}" aria-hidden="true">*</span></legend>
<div class="flex flex-wrap gap-2.5">${TYPES.map(
	(t) => `<label class="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill border-[1.5px] px-5 font-semibold ${t.v === sel ? "border-brand-primary bg-brand-primary text-surface-base" : "border-border-default bg-surface-base text-brand-primary hover:border-brand-primary"}">
<input type="radio" name="type" value="${t.v}" ${t.v === sel ? "checked" : ""} class="sr-only" required>${icon(t.icon, 16)}${t.label}</label>`,
).join("")}</div></fieldset>`;
const typeRows = (sel) => `<fieldset><legend class="sr-only">ประเภทเรื่อง</legend><div class="flex flex-col divide-y divide-divider overflow-clip rounded-16 border-[1.5px] border-border-default">${TYPES.map(
	(t) => `<label class="flex min-h-18 cursor-pointer items-center gap-4 px-4 py-3 sm:px-5 ${t.v === sel ? "bg-surface-soft" : "bg-surface-base hover:bg-surface-soft"}">
<span class="flex size-5 shrink-0 items-center justify-center rounded-pill border-2 ${t.v === sel ? "border-brand-primary" : "border-border-input"}">${t.v === sel ? '<span class="size-2.5 rounded-pill bg-brand-primary"></span>' : ""}</span>
<input type="radio" name="type" value="${t.v}" ${t.v === sel ? "checked" : ""} class="sr-only" required>
<span class="flex size-11 shrink-0 items-center justify-center rounded-14 bg-surface-soft text-brand-primary">${icon(t.icon, 20)}</span>
<span class="flex min-w-0 flex-col"><span class="font-semibold text-text-primary">${t.label}</span><span class="text-small text-text-secondary">${t.hint}</span></span></label>`,
).join("")}</div></fieldset>`;

// Info pieces
const infoRow = (ic, term, value) => `<div class="flex items-start gap-3"><span aria-hidden="true" class="flex size-11 shrink-0 items-center justify-center rounded-14 bg-surface-soft text-brand-primary">${icon(ic, 20)}</span>
<div class="flex min-w-0 flex-col gap-0.5 pt-0.5"><span class="text-label text-text-secondary">${term}</span><span class="whitespace-pre-line wrap-anywhere">${value}</span></div></div>`;
const phoneLink = `<a class="text-brand-primary underline underline-offset-4 font-semibold" href="tel:054000000">${PHONE}</a>`;
const emailLink = `<a class="text-brand-primary underline underline-offset-4" href="mailto:${EMAIL}">${EMAIL}</a>`;
const replyBadge = (dark = false) =>
	`<p class="inline-flex items-center gap-2 rounded-pill ${dark ? "bg-surface-base/12 text-surface-base" : "bg-surface-soft text-brand-dark"} px-4 py-2 text-label font-semibold">${icon("clock", 16)}${REPLY}</p>`;

// Sent pieces
const refBlock = (big = "text-h2") => `<div class="flex flex-col gap-2"><span class="text-label text-text-secondary">เลขอ้างอิงของคุณ</span>
<div class="flex flex-wrap items-center gap-3"><span class="${big} font-bold tracking-[0.06em] text-brand-dark tabular-nums">${REF}</span>
<button type="button" class="inline-flex min-h-11 items-center gap-2 rounded-pill border border-border-input bg-surface-soft px-5 text-label text-brand-primary hover:bg-surface-base">${icon("copy")}คัดลอก</button></div>
<p class="text-small text-text-secondary">จดหรือถ่ายภาพหน้าจอเก็บไว้ ใช้แจ้งเมื่อโทรสอบถามความคืบหน้า</p></div>`;
const backLink = `<a class="inline-flex min-h-11 items-center gap-2 rounded-pill border border-border-input bg-surface-base px-5 text-label text-brand-primary hover:bg-surface-soft" href="${O}/contact">กลับหน้าติดต่อเรา${icon("arrow-right")}</a>`;

// ---------------------------------------------------------------------------------------------
// Variants
// ---------------------------------------------------------------------------------------------
const card = "rounded-24 bg-surface-base p-5 text-text-primary shadow-deep sm:p-8";
const over = "page-container relative -mt-16 sm:-mt-22 flex flex-col gap-12 pb-16 lg:pb-20";

function variantA(state) {
	const v = state === "form" ? { type: "", details: "", name: "", phone: "", email: "" } : FILLED;
	if (state === "sent")
		return `${field(headingBlock(LEAD))}<div class="${over}"><section class="${card} flex max-w-3xl flex-col gap-6">
<div class="flex items-center gap-3 text-brand-primary">${icon("circle-check-big", 32)}<h2 class="text-h2 font-bold text-text-primary">ส่งเรื่องเรียบร้อยแล้ว</h2></div>
${refBlock()}${replyBadge()}<div>${backLink}</div></section></div>`;
	return `${field(headingBlock(LEAD, `<div>${replyBadge(true)}</div>`))}
<div class="${over}"><form class="${card} flex max-w-3xl flex-col gap-8" method="post" novalidate>
${state === "failed" ? failedBanner : ""}${typeTiles(v.type)}${corruptionNote}${details(v)}
<div class="flex flex-col gap-4 border-t border-divider pt-8"><h2 class="text-h3 font-semibold">ข้อมูลติดต่อกลับ</h2>${contactFields(v)}</div>
${honeypot}<div class="flex flex-col gap-4 border-t border-divider pt-6">${privacy}<div>${submit}</div></div></form>
<section class="flex max-w-3xl flex-col gap-4"><h2 class="text-h3 font-semibold">ติดต่อทางอื่น</h2>
<div class="grid gap-5 sm:grid-cols-2">${infoRow("phone", "โทรศัพท์", phoneLink)}${infoRow("clock", "เวลาทำการ", HOURS)}${infoRow("map-pin", "ยื่นเรื่องที่สำนักงาน", ADDRESS)}${infoRow("mail", "อีเมล", emailLink)}</div></section></div>`;
}

function variantB(state) {
	const v = state === "form" ? { type: "", details: "", name: "", phone: "", email: "" } : FILLED;
	const aside = `<aside class="flex flex-col gap-4 lg:sticky lg:top-6">
<div class="flex flex-col gap-3 rounded-24 bg-linear-140 from-brand-primary to-brand-dark p-6 text-surface-base shadow-card">${icon("clock", 24, "text-accent-warm")}
<p class="text-h3 font-semibold">ตอบกลับภายใน 15 วัน</p><p class="text-small">สำนักงานจะแจ้งผลหรือความคืบหน้าทางช่องทางที่ให้ไว้ หรือโทรสอบถามพร้อมเลขอ้างอิง</p></div>
<div class="flex flex-col gap-5 rounded-24 bg-surface-base p-6 shadow-card"><h2 class="text-h3 font-semibold">ติดต่อทางอื่น</h2>${infoRow("phone", "โทรศัพท์", phoneLink)}${infoRow("clock", "เวลาทำการ", HOURS)}${infoRow("map-pin", "ยื่นเรื่องที่สำนักงาน", ADDRESS)}</div>
<div class="flex flex-col gap-3 rounded-24 border-[1.5px] border-border-default bg-surface-base p-6"><div class="flex items-center gap-2 font-semibold text-text-primary">${icon("shield-alert", 20, "text-brand-primary")}เรื่องทุจริต</div>
<p class="text-small text-text-secondary">หากไม่สะดวกแจ้งผ่านสำนักงาน แจ้งได้ที่ สำนักงานสาธารณสุขจังหวัดแพร่ หรือศูนย์ดำรงธรรม โทร 1567 [ตัวอย่างข้อความ]</p></div></aside>`;
	if (state === "sent")
		return `${field(headingBlock(LEAD))}<div class="${over} lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-8">
<section class="${card} flex flex-col gap-6"><div class="flex items-center gap-3 text-brand-primary">${icon("circle-check-big", 32)}<h2 class="text-h2 font-bold text-text-primary">ส่งเรื่องเรียบร้อยแล้ว</h2></div>${refBlock()}<div>${backLink}</div></section>${aside}</div>`;
	return `${field(headingBlock(LEAD))}<div class="${over} lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-8">
<form class="${card} flex flex-col gap-7" method="post" novalidate>${state === "failed" ? failedBanner : ""}
${typePills(v.type)}${details(v, 8)}<details class="group rounded-16 border-[1.5px] border-border-default p-4 sm:p-5" ${state === "failed" ? "open" : ""}>
<summary class="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-text-primary">${icon("user-round", 20, "text-brand-primary")}<span class="flex-1">ข้อมูลติดต่อกลับ <span class="font-normal text-text-secondary">(ไม่บังคับ)</span></span>${icon("chevron-right", 20, "group-open:rotate-90")}</summary>
<div class="mt-4 flex flex-col gap-4">${contactFields(v, "")}</div></details>${honeypot}${privacy}<div>${submit}</div></form>${aside}</div>`;
}

function variantC(state) {
	const v = state === "form" ? { type: "", details: "", name: "", phone: "", email: "" } : FILLED;
	const steps = (cur) => `<ol class="flex flex-wrap gap-x-6 gap-y-2 text-label">${["เลือกประเภท", "เล่ารายละเอียด", "ช่องทางติดต่อ", "ได้เลขอ้างอิง"]
		.map(
			(s, i) =>
				`<li class="flex items-center gap-2 ${i + 1 <= cur ? "text-surface-base" : "text-surface-base/75"}"><span class="flex size-7 items-center justify-center rounded-pill text-small font-bold ${i + 1 <= cur ? "bg-accent-warm text-brand-dark" : "border-[1.5px] border-surface-base/60"}">${i + 1}</span>${s}</li>`,
		)
		.join("")}</ol>`;
	if (state === "sent")
		return `${field(`${headingBlock("ส่งเรื่องเรียบร้อยแล้ว ขอบคุณที่แจ้งให้สำนักงานทราบ")}${steps(4)}
<div class="flex max-w-3xl flex-col gap-3 rounded-24 bg-surface-base/12 p-6 sm:p-8"><span class="text-label">เลขอ้างอิงของคุณ</span>
<div class="flex flex-wrap items-center gap-3"><span class="text-display font-bold tracking-[0.04em] text-accent-warm tabular-nums max-sm:text-h1">${REF}</span>
<button type="button" class="inline-flex min-h-11 items-center gap-2 rounded-pill bg-surface-base px-5 text-label font-semibold text-brand-primary hover:bg-accent-warm hover:text-brand-dark">${icon("copy")}คัดลอก</button></div>
<p class="text-small">จดหรือถ่ายภาพหน้าจอเก็บไว้ ใช้แจ้งเมื่อโทรสอบถามความคืบหน้า</p>${replyBadge(true)}</div>`, { over: false })}
<div class="page-container py-10 lg:py-12">${backLink}</div>`;
	const step = (n, title, sub, body) => `<section class="flex flex-col gap-5 rounded-24 bg-surface-base p-5 shadow-card sm:flex-row sm:gap-6 sm:p-8">
<span aria-hidden="true" class="flex size-12 shrink-0 items-center justify-center rounded-pill bg-linear-140 from-brand-primary to-brand-dark text-h3 font-bold text-accent-warm">${n}</span>
<div class="flex min-w-0 flex-1 flex-col gap-5"><div><h2 class="text-h3 font-semibold">${title}</h2>${sub ? `<p class="text-small text-text-secondary">${sub}</p>` : ""}</div>${body}</div></section>`;
	return `${field(`${headingBlock(LEAD)}${steps(0)}`, { over: false })}
<div class="page-container py-10 lg:py-12"><form class="flex max-w-4xl flex-col gap-5" method="post" novalidate>${state === "failed" ? failedBanner : ""}
${step(1, "เลือกประเภทเรื่อง", "", typeRows(v.type) + corruptionNote)}
${step(2, "เล่ารายละเอียด", "เกิดอะไรขึ้น ที่ไหน เมื่อไร ยิ่งละเอียด เจ้าหน้าที่ยิ่งดำเนินการได้เร็ว", details(v))}
${step(3, "ช่องทางติดต่อกลับ", "ไม่บังคับ", contactFields(v))}${honeypot}
<div class="flex flex-col gap-4 rounded-24 bg-surface-soft p-5 sm:p-8">${replyBadge()}${privacy}<div>${submit}</div></div>
<p class="text-small text-text-secondary">ไม่สะดวกกรอกฟอร์ม โทร ${phoneLink} ${HOURS.split("\n")[0]}</p></form></div>`;
}

const VARIANTS = { A: "การ์ดฟอร์มเหนือขอบ", B: "ฟอร์ม + แถบข้าง", C: "ทีละขั้น" };
const render = { A: variantA, B: variantB, C: variantC };
const cases = [
	{ file: "feedback-form", name: "ฟอร์มว่าง", state: "form" },
	{ file: "feedback-failed", name: "ส่งไม่สำเร็จ (ข้อความยังอยู่)", state: "failed" },
	{ file: "feedback-sent", name: "ส่งสำเร็จ (เลขอ้างอิง)", state: "sent" },
];

const PROTO_CSS = `
:root{--font-noto-sans-thai:"Noto Sans Thai","Noto Sans",system-ui,sans-serif}
[data-variant][hidden]{display:none}
#proto-bar{position:fixed;left:50%;bottom:14px;translate:-50% 0;z-index:9999;display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:999px;background:#111;color:#fff;font:500 13px/1 system-ui,sans-serif;box-shadow:0 8px 24px rgb(0 0 0/.35);max-width:calc(100vw - 16px)}
#proto-bar button,#proto-bar select{font:inherit;color:#fff;background:#333;border:0;border-radius:999px;height:30px;padding:0 10px;cursor:pointer}
#proto-bar b{padding:0 6px;white-space:nowrap}
`;
const bar = `<div id="proto-bar"><button type="button" data-step="-1">←</button><b id="proto-label"></b><button type="button" data-step="1">→</button>
<select id="proto-case">${cases.map((c) => `<option value="${c.file}.html">${esc(c.name)}</option>`).join("")}</select></div>
<script>(() => {
const names = ${JSON.stringify(VARIANTS)}; const keys = Object.keys(names); const url = new URL(location.href);
let cur = keys.includes(url.searchParams.get("variant")) ? url.searchParams.get("variant") : keys[0];
if (url.searchParams.has("nobar")) document.getElementById("proto-bar").remove();
const show = () => { for (const el of document.querySelectorAll("[data-variant]")) el.hidden = el.dataset.variant !== cur;
 const l = document.getElementById("proto-label"); if (l) l.textContent = cur + " (" + names[cur] + ")";
 url.searchParams.set("variant", cur); history.replaceState(null, "", url); };
const step = (by) => { cur = keys[(keys.indexOf(cur) + by + keys.length) % keys.length]; show(); scrollTo(0, 0); };
for (const b of document.querySelectorAll("#proto-bar button")) b.addEventListener("click", () => step(Number(b.dataset.step)));
const sel = document.getElementById("proto-case"); if (sel) { sel.value = location.pathname.split("/").pop(); sel.addEventListener("change", () => { location.href = sel.value + "?variant=" + cur; }); }
addEventListener("keydown", (e) => { if (e.target.closest("input, textarea, select, [contenteditable]")) return; if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); });
show(); })();</script>`;

for (const c of cases) {
	const html = `<!doctype html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>PROTOTYPE · /contact/feedback · ${esc(c.name)}</title><link rel="stylesheet" href="proto.css"></head>
<body class="flex min-h-dvh flex-col bg-bg-page text-body text-text-primary">
${header}
<main id="main" tabindex="-1" class="flex-1">
${Object.keys(VARIANTS).map((k, i) => `<div data-variant="${k}"${i ? " hidden" : ""}>${render[k](c.state)}</div>`).join("\n")}
</main>
${footer}
${bar}
</body></html>`;
	await writeFile(new URL(`${c.file}.html`, here), html);
}

const globalCss = execFileSync("git", ["show", "origin/main:src/styles/global.css"], { encoding: "utf8" }).replace(
	'@import "tailwindcss" source("../");',
	'@import "tailwindcss" source(none);',
);
const compiler = await compile(globalCss, { base: here.pathname, onDependency() {} });
const scanner = new Scanner({ sources: [{ base: here.pathname, pattern: "*.html", negated: false }] });
await writeFile(new URL("proto.css", here), compiler.build(scanner.scan()) + PROTO_CSS);
console.log(cases.map((c) => `${c.file}.html  ${c.name}`).join("\n"));
