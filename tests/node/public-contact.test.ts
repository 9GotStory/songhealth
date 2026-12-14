// Office Contact and the official channels (#62; spec #51 "Office Contact plugin" and "Public
// reads" (Contact), `01` §10, `03` §12).
//
// - Office Contact comes from the Office Contact plugin's settings. A value that is empty, or not
//   of its field's type, is left out, so its line disappears from the page.
// - The coordinates are one text value, พิกัด, as Google Maps copies them ("lat, lng"); a value
//   that is not two numbers on Earth leaves both out, so only the map link disappears (#510).
// - A telephone number or an email address is linked only when it is one number or one address.
// - The official channels are the native `social` settings and LINE. The Admin asks for a
//   username or handle in each `social` field (@emdash-cms/admin 1.1.0), so a handle becomes the
//   network's profile address; a pasted web address is kept, with or without its https://.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { emailHref, officialChannels, telephoneHref } from "../../src/lib/contact-links.ts";
import {
	OFFICE_CONTACT_SETTINGS,
	officeContactFrom,
	officeContactShown,
} from "../../src/lib/office-contact-settings.ts";

describe("the Office Contact plugin's settings form", () => {
	it("asks for each Office Contact value with the field type that checks it", () => {
		assert.deepEqual(
			Object.fromEntries(
				Object.entries(OFFICE_CONTACT_SETTINGS).map(([key, field]) => [key, field.type]),
			),
			{
				address: "string",
				telephone: "string",
				email: "email",
				opening_hours: "string",
				coordinates: "string",
				line_url: "url",
			},
		);
	});

	it("takes the address and opening hours on several lines", () => {
		const { address, opening_hours } = OFFICE_CONTACT_SETTINGS;
		assert.deepEqual(
			[address, opening_hours].map((field) => field?.type === "string" && field.multiline),
			[true, true],
		);
	});

	// #510: EmDash's Admin renders a number setting without `step`, so the browser refuses a
	// decimal; Office Contact takes the coordinates as Google Maps copies them, in one text field.
	it("asks for the coordinates on one line as พิกัด, with Google Maps' copied form as its example and when เปิดแผนที่ shows", () => {
		const { coordinates } = OFFICE_CONTACT_SETTINGS;
		assert.equal(coordinates.label, "พิกัด");
		assert.equal("multiline" in coordinates, false);
		assert.match(coordinates.description, /18\.4686, 100\.1834/);
		assert.match(coordinates.description, /เปิดแผนที่ จะแสดงเมื่อพิกัดถูกต้อง/);
	});

	it("labels every field in Thai", () => {
		const unlabelled = Object.entries(OFFICE_CONTACT_SETTINGS)
			.filter(([, field]) => !/[฀-๿]/.test(field.label))
			.map(([key]) => key);
		assert.deepEqual(unlabelled, []);
	});
});

describe("Office Contact from the plugin settings", () => {
	it("keeps every value that is set, trimmed", () => {
		assert.deepEqual(
			officeContactFrom({
				address: "  123 หมู่ 1 ตำบลบ้านกลาง\nอำเภอสอง จังหวัดแพร่ 54120 ",
				telephone: " 054 591 234 ",
				email: "songhealth@example.go.th",
				opening_hours: "จันทร์–ศุกร์ 08:30–16:30 น.",
				coordinates: "18.4686, 100.1834",
				line_url: "https://line.me/R/ti/p/@songhealth",
			}),
			{
				address: "123 หมู่ 1 ตำบลบ้านกลาง\nอำเภอสอง จังหวัดแพร่ 54120",
				telephone: "054 591 234",
				email: "songhealth@example.go.th",
				openingHours: "จันทร์–ศุกร์ 08:30–16:30 น.",
				latitude: 18.4686,
				longitude: 100.1834,
				lineUrl: "https://line.me/R/ti/p/@songhealth",
			},
		);
	});

	it("leaves out what is unset, empty or blank", () => {
		assert.deepEqual(officeContactFrom({}), {});
		assert.deepEqual(
			officeContactFrom({ address: "", telephone: "   ", email: null, opening_hours: "\n" }),
			{},
		);
	});
});

describe("Office Contact's coordinates from พิกัด", () => {
	/** The coordinates Office Contact reads from a stored พิกัด. */
	const read = (coordinates: unknown) => {
		const { latitude, longitude } = officeContactFrom({ coordinates });
		return { latitude, longitude };
	};

	it("reads the coordinates Google Maps copies, with any number of decimal places and spaces around each number", () => {
		for (const [stored, latitude, longitude] of [
			["18.469100402345575, 100.18339753602258", 18.469100402345575, 100.18339753602258],
			["18.4686,100.1834", 18.4686, 100.1834],
			[" -18.5 , -100.25 ", -18.5, -100.25],
			["18, 100", 18, 100],
		] as const) {
			assert.deepEqual(read(stored), { latitude, longitude }, JSON.stringify(stored));
		}
	});

	it("accepts both range edges on each side: latitude ±90 and longitude ±180", () => {
		for (const [stored, latitude, longitude] of [
			["90, 180", 90, 180],
			["-90, -180", -90, -180],
			["90.0, -180.0", 90, -180],
			["-90,180", -90, 180],
		] as const) {
			assert.deepEqual(read(stored), { latitude, longitude }, stored);
		}
	});

	it("leaves both coordinates out for anything else: empty, one number, three numbers, out of range, degrees-minutes-seconds, a space-only separator or text that is not a number", () => {
		for (const stored of [
			undefined,
			null,
			"",
			"   ",
			"18.4686",
			"18.4686,",
			", 100.1834",
			"18.4686, 100.1834, 5",
			"18,4686, 100,1834",
			"90.0001, 100.1834",
			"-90.0001, 100.1834",
			"18.4686, 180.0001",
			"18.4686, -180.0001",
			`18°28'08.8"N 100°11'00.2"E`,
			"18.4686 100.1834",
			"18.4686; 100.1834",
			"ละติจูด, ลองจิจูด",
			"18.4686, abc",
			"1e1, 100",
			"18.4686, 100.1834 ตำบลบ้านกลาง",
			18.4686,
			[18.4686, 100.1834],
		]) {
			assert.deepEqual(
				officeContactFrom({ coordinates: stored }),
				{},
				`${JSON.stringify(stored)} leaves out both coordinates`,
			);
		}
	});

	it("keeps every other value when the coordinates are invalid", () => {
		assert.deepEqual(
			officeContactFrom({
				address: "123 หมู่ 1",
				telephone: "054 591 234",
				coordinates: "18.4686 100.1834",
			}),
			{ address: "123 หมู่ 1", telephone: "054 591 234" },
		);
	});

	it("no longer reads the old latitude and longitude settings", () => {
		assert.deepEqual(officeContactFrom({ latitude: 18.4686, longitude: 100.1834 }), {});
	});
});

describe("whether /contact shows Office Contact's card", () => {
	// Feature 012 #369 (spec #365 decision 9): with no detail set /contact has no card.
	it("shows it while any detail is set: the address, both coordinates, the telephone, the email or the opening hours", () => {
		for (const contact of [
			{ address: "123 หมู่ 1" },
			{ latitude: 18.4686, longitude: 100.1834 },
			{ telephone: "054 591 234 ต่อ 12" },
			{ email: "a@example.invalid, b@example.invalid" },
			{ openingHours: "จันทร์–ศุกร์" },
		]) {
			assert.equal(officeContactShown(contact), true, JSON.stringify(contact));
		}
	});

	it("leaves it out with nothing set, with one coordinate alone, or with the LINE address alone, which is a channel", () => {
		for (const contact of [
			{},
			{ latitude: 18.4686 },
			{ longitude: 100.1834 },
			{ lineUrl: "https://lin.ee/songhealth" },
		]) {
			assert.equal(officeContactShown(contact), false, JSON.stringify(contact));
		}
	});
});

describe("the telephone link", () => {
	it("dials one number however staff spaced it", () => {
		assert.equal(telephoneHref("054 591 234"), "tel:054591234");
		assert.equal(telephoneHref("054-591234"), "tel:054591234");
		assert.equal(telephoneHref("(054) 591.234"), "tel:054591234");
		assert.equal(telephoneHref("+66 54 591 234"), "tel:+6654591234");
		assert.equal(telephoneHref("1669"), "tel:1669");
	});

	it("is absent when the text is not one number, so the text shows unlinked", () => {
		assert.equal(telephoneHref("054-591234 ต่อ 12"), undefined);
		assert.equal(telephoneHref("054-591234, 054-591235"), undefined);
		assert.equal(telephoneHref("โทร 054591234"), undefined);
		assert.equal(telephoneHref("12"), undefined);
	});
});

describe("the email link", () => {
	it("writes to one address", () => {
		assert.equal(emailHref("songhealth@example.go.th"), "mailto:songhealth@example.go.th");
	});

	it("is absent when the text is not one plain address, so the text shows unlinked", () => {
		// EmDash's email field checks only for an "@" (emdash 1.1.0
		// src/api/handlers/plugin-settings.ts).
		assert.equal(emailHref("สสอ.สอง @example.go.th"), undefined);
		assert.equal(emailHref("a@example.go.th, b@example.go.th"), undefined);
		assert.equal(emailHref("a@example.go.th?subject=x"), undefined);
		assert.equal(emailHref("@example.go.th"), undefined);
	});
});

describe("the official channels", () => {
	const LINE = "https://line.me/R/ti/p/@songhealth";

	it("link each handle the Admin asks for to its profile, Facebook, LINE and YouTube first", () => {
		assert.deepEqual(
			officialChannels(
				{
					twitter: "@songhealth",
					github: "songhealth",
					facebook: "songhealth.office",
					instagram: "songhealth_",
					linkedin: "songhealth",
					youtube: "@songhealthtv",
				},
				LINE,
			),
			[
				{ label: "Facebook", href: "https://www.facebook.com/songhealth.office" },
				{ label: "LINE", href: LINE },
				{ label: "YouTube", href: "https://www.youtube.com/@songhealthtv" },
				{ label: "X (Twitter)", href: "https://x.com/songhealth" },
				{ label: "Instagram", href: "https://www.instagram.com/songhealth_" },
				{ label: "LinkedIn", href: "https://www.linkedin.com/company/songhealth" },
				{ label: "GitHub", href: "https://github.com/songhealth" },
			],
		);
	});

	it("open a YouTube channel by its ID, and a handle given without its @ or in Thai", () => {
		assert.deepEqual(officialChannels({ youtube: "UCabcdefghijklmnopqrstuv" }), [
			{ label: "YouTube", href: "https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv" },
		]);
		assert.deepEqual(officialChannels({ youtube: "songhealthtv" }), [
			{ label: "YouTube", href: "https://www.youtube.com/@songhealthtv" },
		]);
		assert.deepEqual(officialChannels({ youtube: "@สาธารณสุขอำเภอสอง" }), [
			{ label: "YouTube", href: "https://www.youtube.com/@สาธารณสุขอำเภอสอง" },
		]);
	});

	it("keep a web address staff pasted instead of a handle, adding https:// when it is missing", () => {
		const page = "https://www.facebook.com/profile.php?id=100064000000000";
		assert.deepEqual(officialChannels({ facebook: ` ${page} ` }), [
			{ label: "Facebook", href: page },
		]);
		assert.deepEqual(
			officialChannels({ facebook: "www.facebook.com/songhealth", youtube: "youtube.com/@tv" }),
			[
				{ label: "Facebook", href: "https://www.facebook.com/songhealth" },
				{ label: "YouTube", href: "https://youtube.com/@tv" },
			],
		);
	});

	it("leave out a channel that is unset, empty, or neither a handle nor a web address", () => {
		assert.deepEqual(officialChannels(undefined, undefined), []);
		assert.deepEqual(officialChannels({ facebook: "", youtube: "  " }), []);
		assert.deepEqual(
			officialChannels(
				{ facebook: "สสอ. สอง", twitter: "javascript:alert(1)", github: "songhealth/x" },
				"line://ti/p/@songhealth",
			),
			[],
		);
	});
});
