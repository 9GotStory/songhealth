// พิกัด, a place's coordinates as one text value (#510, #546).
//
// Office Contact (#510) and each Health Service (#546) take their coordinates as Google Maps copies
// them, "lat, lng", because EmDash's Admin renders a number field without `step` and the browser
// refuses every decimal before the save (docs/agents/emdash-1.1.0.md "Admin input" and "Plugins
// and plugin settings"). One parser reads both (src/lib/map-link.ts `coordinatesFrom`):
// - valid is two decimal numbers separated by one comma, with optional spaces around each, the
//   latitude within −90..90 and the longitude within −180..180, inclusive;
// - anything else leaves both coordinates out, so only the map link ("เปิดแผนที่") disappears.
// The cases come from #546's Agent Brief ("Parsing") and run against both readers.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { withCoordinates } from "../../src/lib/health-service-directory.ts";
import { officeContactFrom } from "../../src/lib/office-contact-settings.ts";

/** The latitude and longitude keys a read value holds, and nothing else. */
function coordinatesOf(read: object) {
	return Object.fromEntries(
		Object.entries(read).filter(([key]) => key === "latitude" || key === "longitude"),
	);
}

/** Each reader of a stored พิกัด, giving the coordinates it reads. */
const READERS: Array<[string, (stored: unknown) => object]> = [
	["Office Contact", (stored) => coordinatesOf(officeContactFrom({ coordinates: stored }))],
	[
		"a Health Service",
		(stored) => coordinatesOf(withCoordinates({ coordinates: stored as string })),
	],
];

for (const [reader, read] of READERS) {
	describe(`${reader}'s coordinates from พิกัด`, () => {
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
				assert.deepEqual(read(stored), {}, `${JSON.stringify(stored)} leaves out both coordinates`);
			}
		});
	});
}
