// The Office Contact plugin's settings: its identity, the settings form staff fill in, and Office
// Contact as the stored values give it (Feature 003 #62; spec #51 "Office Contact plugin"). The
// module has no runtime import, so astro.config.mjs and node:test load it directly; the plugin
// (src/plugins/office-contact.ts) declares the form, and src/lib/office-contact.ts reads the
// values through EmDash.
//
// Office Contact lives in a plugin's settings because EmDash's native site settings accept only a
// fixed key set (emdash 1.1.0 src/api/schemas/settings.ts). A value that is empty, or not of its
// field's type, is left out, so its line disappears from the page.
//
// The coordinates are one text field, พิกัด, which takes them as Google Maps copies them
// ("18.4686, 100.1834"; #510). EmDash's Admin renders a number setting as an input without
// `step`, so the browser's constraint validation refuses a decimal before the save
// (docs/agents/emdash-1.1.0.md "Plugins and plugin settings"; @emdash-cms/admin 1.1.0
// dist/index.js SettingFieldInput). The text is parsed here, and the `latitude` and `longitude`
// settings stored before it are not read (Product Owner, 2026-12-14: no fallback, #510 comment
// 7690529671).

import type { SettingField } from "emdash";
import { mapHref } from "./map-link.ts";

/** The Office Contact plugin's identity, which its settings are stored under. */
export const OFFICE_CONTACT_PLUGIN = { id: "songhealth-office-contact", version: "1.0.0" } as const;

/**
 * The Office Contact settings form EmDash's Admin generates for the plugin, one field per value
 * (#51 "Office Contact plugin"). The Admin saves an emptied field as `null`, which deletes its
 * value (@emdash-cms/admin/dist/index.js PluginSettings, emdash 1.1.0
 * src/api/handlers/plugin-settings.ts), so an empty value never reaches a page. พิกัด is checked
 * when it is read (`officeContactFrom`), since a text setting takes any string.
 */
export const OFFICE_CONTACT_SETTINGS = {
	address: {
		type: "string",
		label: "ที่อยู่สำนักงาน",
		description: "แสดงในหน้าติดต่อเรา ขึ้นบรรทัดใหม่ได้",
		multiline: true,
	},
	telephone: {
		type: "string",
		label: "โทรศัพท์",
		description: "เบอร์หลักของสำนักงาน เช่น 054 591 234 ถ้าเป็นเบอร์เดียว ประชาชนแตะเพื่อโทรได้",
	},
	email: { type: "email", label: "อีเมล", description: "อีเมลที่ประชาชนใช้ติดต่อสำนักงาน" },
	opening_hours: {
		type: "string",
		label: "เวลาทำการ",
		description: "เช่น จันทร์–ศุกร์ 08:30–16:30 น. เว้นวันหยุดราชการ ขึ้นบรรทัดใหม่ได้",
		multiline: true,
	},
	coordinates: {
		type: "string",
		label: "พิกัด",
		description:
			"พิกัดของสำนักงานในรูปแบบ ละติจูด, ลองจิจูด คัดลอกจาก Google Maps ได้ เช่น 18.4686, 100.1834 ลิงก์ เปิดแผนที่ จะแสดงเมื่อพิกัดถูกต้อง",
	},
	line_url: {
		type: "url",
		label: "ลิงก์ LINE",
		description:
			"ลิงก์ LINE Official Account ของสำนักงาน ขึ้นต้นด้วย https:// เช่น https://lin.ee/…",
	},
} satisfies Record<string, SettingField>;

/** Office Contact as the pages show it. Every value is optional: an unset one is absent. */
export interface OfficeContact {
	address?: string;
	telephone?: string;
	email?: string;
	openingHours?: string;
	latitude?: number;
	longitude?: number;
	lineUrl?: string;
}

/**
 * A string value with its surrounding space trimmed, or undefined when it is empty or not a string.
 */
function trimmedText(value: unknown): string | undefined {
	return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

/**
 * พิกัด as Google Maps copies it: two decimal numbers, latitude then longitude, separated by one
 * comma, with optional spaces around each.
 */
const COORDINATES = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;

/**
 * The latitude and longitude a stored พิกัด gives, or undefined unless it is two numbers in that
 * form with the latitude within −90..90 and the longitude within −180..180, inclusive.
 */
function coordinatesFrom(value: unknown): { latitude: number; longitude: number } | undefined {
	const match = typeof value === "string" ? COORDINATES.exec(value) : null;
	if (!match) return undefined;
	const latitude = Number(match[1]);
	const longitude = Number(match[2]);
	return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
		? { latitude, longitude }
		: undefined;
}

/** Office Contact from the plugin's stored settings, keyed by field. */
export function officeContactFrom(settings: Record<string, unknown>): OfficeContact {
	const contact: OfficeContact = {
		address: trimmedText(settings.address),
		telephone: trimmedText(settings.telephone),
		email: trimmedText(settings.email),
		openingHours: trimmedText(settings.opening_hours),
		...coordinatesFrom(settings.coordinates),
		lineUrl: trimmedText(settings.line_url),
	};
	return Object.fromEntries(
		Object.entries(contact).filter(([, value]) => value !== undefined),
	) as OfficeContact;
}

/**
 * Whether /contact shows Office Contact's card: while any detail it holds is set, the address or
 * the map from both coordinates, the telephone number, the email address or the opening hours.
 * With none the page has no card (Feature 012 #369; spec #365 decision 9). The LINE address is an
 * official channel, which the page lists apart.
 */
export function officeContactShown(contact: OfficeContact): boolean {
	return (
		!!contact.address ||
		mapHref(contact.latitude, contact.longitude) !== undefined ||
		!!contact.telephone ||
		!!contact.email ||
		!!contact.openingHours
	);
}
