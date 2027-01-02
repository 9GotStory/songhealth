// The rules of scripts/database-down.ts: what an address must answer while the database is down and
// once it is back. No container or server is touched here.

/** What one address answered: its status and body, or why it gave no whole answer. */
export type Reading = { status: number; body: string } | { error: string };

/** The H1 of src/pages/500.astro. */
const HEADING = "เว็บไซต์ขัดข้องชั่วคราว";

/** What is wrong with the answer of an address read while the database is down. */
export function downFault(reading: Reading): string | undefined {
	if ("error" in reading) return `no whole answer: ${reading.error}`;
	const { status, body } = reading;
	if (status !== 500) return `answered ${status}`;
	if (body.trim() === "") return "an empty answer";
	const heading = /<h1[^>]*>(.*?)<\/h1>/s
		.exec(body)?.[1]
		.replace(/<[^>]*>/g, "")
		.trim();
	if (heading !== HEADING) return "not the 500 page";
	return body.trimEnd().endsWith("</html>") ? undefined : "cut off before its end";
}

/** What is wrong with the answer of a page read once the database is back. */
export function backFault(reading: Reading): string | undefined {
	if ("error" in reading) return `no whole answer: ${reading.error}`;
	return reading.status === 200 ? undefined : `answered ${reading.status}`;
}
