// Whether a posted issue comment's body is the file it was posted from (#421 retro item 3: a
// read-back by hand twice met a trailing empty line, and once the log said the body matched), and
// how a document or a code comment cites it.
// GitHub may hold the body with CRLF line ends and without the file's last newline, so both sides
// are read with LF ends and without white space at their end.

const lines = (text: string) => text.replaceAll("\r\n", "\n").trimEnd().split("\n");

const quoted = (line: string | undefined) =>
	line === undefined ? "(ended)" : JSON.stringify(line);

/** A comment as GitHub's REST API gives it, as far as a citation reads it. */
export interface PostedComment {
	created_at: string;
	html_url: string;
}

/**
 * The words that cite a comment, with its day in Thailand: "2026-12-29: #701 comment 8169369954"
 * (#701 retro: four citations gave the day before).
 */
export function citation({ created_at, html_url }: PostedComment): string {
	const [, issue, id] = /\/(\d+)#issuecomment-(\d+)$/.exec(html_url)!;
	// Sweden's form of a date is the ISO one.
	const day = new Date(created_at).toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });
	return `${day}: #${issue} comment ${id}`;
}

/** "matches", or the first line, counted from 1, where the posted body and the file differ. */
export function compareBodies(posted: string, file: string): string {
	const one = lines(posted);
	const other = lines(file);
	let at = 0;
	while (at < Math.max(one.length, other.length) && one[at] === other[at]) at++;
	if (at === one.length && at === other.length) return "matches";
	return `differs at line ${at + 1}: posted ${quoted(one[at])}  |  file ${quoted(other[at])}`;
}
