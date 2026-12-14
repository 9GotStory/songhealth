// The "เปิดแผนที่" link (Feature 003 #57; spec #51 "Maps"): no page embeds a map (approved Q3), so a
// place links out to a map app by its coordinates. Health Service pages use it, and Office Contact
// (#62) shares it.
//
// Both take their coordinates as one text value, พิกัด, as Google Maps copies them ("18.4686,
// 100.1834"; Office Contact #510, Health Services #546), and `coordinatesFrom` reads it for both.
// EmDash's Admin renders a number field without `step`, so the browser's constraint validation
// refuses a decimal before the save (docs/agents/emdash-1.1.0.md "Admin input" and "Plugins and
// plugin settings").
//
// The link is a Google Maps URL, the search action with comma-separated coordinates: `api=1` is
// required, the comma is encoded as %2C, and no API key is needed. On Android and iOS it opens
// the Google Maps app when installed (developers.google.com/maps/documentation/urls/get-started,
// read 2026-10-29). Following it is the citizen's choice; loading the page contacts no map host.

const MAPS_SEARCH = "https://www.google.com/maps/search/";

/**
 * พิกัด as Google Maps copies it: two decimal numbers, latitude then longitude, separated by one
 * comma, with optional spaces around each.
 */
const COORDINATES = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;

/**
 * The latitude and longitude a stored พิกัด gives, or undefined unless it is two numbers in that
 * form with the latitude within −90..90 and the longitude within −180..180, inclusive.
 */
export function coordinatesFrom(
	value: unknown,
): { latitude: number; longitude: number } | undefined {
	const match = typeof value === "string" ? COORDINATES.exec(value) : null;
	if (!match) return undefined;
	const latitude = Number(match[1]);
	const longitude = Number(match[2]);
	return inRange(latitude, 90) && inRange(longitude, 180) ? { latitude, longitude } : undefined;
}

/** Whether `value` is a number from `-limit` to `limit`. */
function inRange(value: number | null | undefined, limit: number): value is number {
	return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit;
}

/** The map link of a place at these coordinates, or undefined when either is missing or invalid. */
export function mapHref(
	latitude: number | null | undefined,
	longitude: number | null | undefined,
): string | undefined {
	if (!inRange(latitude, 90) || !inRange(longitude, 180)) return undefined;
	const params = new URLSearchParams({ api: "1", query: `${latitude},${longitude}` });
	return `${MAPS_SEARCH}?${params}`;
}
