// Which drawing a Service card and a Quick Access tile show (Feature 021 #695; spec #692 "New
// rules" 7, confirmations 3 and 4; the two tables in #692 comment 8063394880).
//
// - A Service card's drawing follows the icon name staff choose in the Service editor, one drawing
//   for each of the 18 names. A Service without a choice, or whose stored name is outside the set,
//   shows the standard one, care.
// - A Quick Access tile's drawing follows where its entry leads: the site's section by its address,
//   the most specific address first, then the Songhealth Data Center and any other website.
//
// The drawings are components (src/components/drawings), so the last case reads the source that
// pairs each name with its component.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { objectAt, objectsAt, parseObject } from "./json.helpers.ts";

import { drawingForDestination, drawingForIcon } from "../../src/lib/drawing-choice.ts";

const SITE = "https://songhealth.example";

/** Each name staff choose, with its drawing (#692 comment 8063394880). */
const BY_ICON_NAME = [
	["มือประคองหัวใจ", "care"],
	["ข้อความแจ้งเตือน", "complaint"],
	["ตาชั่ง", "scale"],
	["หลอดไฟ", "bulb"],
	["เครื่องหมายคำถาม", "question"],
	["หัวใจและชีพจร", "heart"],
	["ใบไม้", "leaf"],
	["เม็ดยา", "pill"],
	["เอกสาร", "document"],
	["กลุ่มคน", "people"],
	["ลูกโลก", "globe"],
	["เข็มฉีดยา", "syringe"],
	["โล่", "shield"],
	["หูฟังแพทย์", "stethoscope"],
	["เด็กเล็ก", "baby"],
	["โทรศัพท์", "phone"],
	["แผ่นรายการ", "clipboard"],
	["โทรโข่ง", "megaphone"],
] as const;

/** Destinations with their drawing: each line of the table, at its address and under it. */
const BY_DESTINATION = [
	["/ita", "ita"],
	["/ita/2570", "ita"],
	["/documents", "folder"],
	["/documents/form-1", "folder"],
	["/announcements", "megaphone"],
	["/announcements/recruit", "megaphone"],
	["/news", "news"],
	["/news/health", "news"],
	["/activities", "camera"],
	["/activities/walk", "camera"],
	["/services", "care"],
	["/services/vaccine", "care"],
	["/health-services", "station"],
	["/health-services/song", "station"],
	["/health/content", "book"],
	["/health/content/dengue", "book"],
	["/health/reports", "chart"],
	["/health/reports/q3", "chart"],
	["/health", "heart"],
	["/about", "people"],
	["/about/leadership", "people"],
	["/contact/feedback", "complaint"],
	["/contact", "phone"],
	["/", "document"],
	["/search", "document"],
	["/pages/privacy", "document"],
	["https://songhealth-dc.pages.dev", "chart"],
	["https://songhealth-dc.pages.dev/reports?year=2570", "chart"],
	["https://other.example", "globe"],
	["https://other.example/ita", "globe"],
	["https://dc.other.example/songhealth-dc.pages.dev", "globe"],
] as const;

describe("a Service card's drawing", () => {
	it("is the chosen icon name's own, for each of the 18 names the Service editor offers", () => {
		const seed = parseObject(
			readFileSync(new URL("../../seed/seed.json", import.meta.url), "utf8"),
		);
		const services = objectsAt(seed, "collections").find(({ slug }) => slug === "services");
		const icon = services && objectsAt(services, "fields").find(({ slug }) => slug === "icon");
		assert.ok(icon, "the services collection has the icon field");
		assert.deepEqual(
			BY_ICON_NAME.map(([name]) => name),
			objectAt(icon, "validation").options,
		);
		assert.deepEqual(
			BY_ICON_NAME.map(([name]) => [name, drawingForIcon(name)]),
			BY_ICON_NAME,
		);
	});

	it("is the standard one, care, without a choice and for a name outside the set", () => {
		for (const choice of [null, undefined, "", "ดาว", "โล่ ", "shield", "toString"]) {
			assert.equal(drawingForIcon(choice), "care", String(choice));
		}
	});
});

describe("a Quick Access tile's drawing", () => {
	it("follows where the entry leads, the most specific address first", () => {
		assert.deepEqual(
			BY_DESTINATION.map(([href]) => [href, drawingForDestination(href, SITE)]),
			BY_DESTINATION,
		);
	});

	it("reads the address alone: its query, its fragment and a slash at its end change nothing", () => {
		assert.equal(drawingForDestination("/documents?type=form", SITE), "folder");
		assert.equal(drawingForDestination("/contact/?from=menu#map", SITE), "phone");
		assert.equal(drawingForDestination("/health/", SITE), "heart");
	});

	it("reads a full address of the site as the site's own, whichever scheme it has", () => {
		assert.equal(drawingForDestination(`${SITE}/ita`, SITE), "ita");
		assert.equal(
			drawingForDestination("http://songhealth.example/contact/feedback", SITE),
			"complaint",
		);
	});

	it("takes no section for an address that only begins with the section's letters", () => {
		for (const href of [
			"/italy",
			"/newsletter",
			"/health-food",
			"/contact/feedbacks",
			"/health/other",
		]) {
			assert.equal(drawingForDestination(href, SITE), "document", href);
		}
	});
});

describe("each drawing a card or a tile can show", () => {
	it("is drawn by its own component", () => {
		const root = new URL("../../src/components/", import.meta.url);
		const source = readFileSync(new URL("ChosenDrawing.astro", root), "utf8");
		const names = new Set([...BY_ICON_NAME, ...BY_DESTINATION].map(([, drawing]) => drawing));
		assert.equal(names.size, 25);
		for (const name of names) {
			const component = `${name[0].toUpperCase()}${name.slice(1)}Drawing`;
			assert.match(source, new RegExp(`^\\t${name}: ${component},$`, "m"), name);
			const file = new URL(`drawings/${component}.astro`, root);
			assert.ok(existsSync(file), `${component} exists`);
			assert.ok(
				readFileSync(file, "utf8").includes(`<Drawing name="${name}" `),
				`${component} names itself ${name}`,
			);
		}
	});
});

describe("a drawing's moving parts", () => {
	const root = new URL("../../src/", import.meta.url);
	const styles = readFileSync(new URL("styles/global.css", root), "utf8");
	/** Each drawing's keyframes by name, with the properties their steps change. */
	const keyframes = new Map(
		[...styles.matchAll(/^@keyframes (drawing-\w+) \{\n([\s\S]*?)^\}/gm)].map(([, name, steps]) => [
			name,
			new Set([...steps.matchAll(/^\t\t([\w-]+):/gm)].map(([, property]) => property)),
		]),
	);

	it("each name keyframes the stylesheet has, and every keyframes is one a part names", () => {
		const drawings = new URL("components/drawings/", root);
		const named = readdirSync(drawings).flatMap((file) =>
			[...readFileSync(new URL(file, drawings), "utf8").matchAll(/--drawing-move:([\w-]+)/g)].map(
				([, name]) => name,
			),
		);
		assert.deepEqual([...new Set(named)].sort(), [...keyframes.keys()].sort());
	});

	it('change by transforms alone (spec #692 "Motion")', () => {
		assert.ok(keyframes.size > 0, "the keyframes are found");
		for (const [name, properties] of keyframes) {
			for (const property of properties) {
				assert.ok(["translate", "rotate", "scale"].includes(property), `${name}: ${property}`);
			}
		}
	});
});
