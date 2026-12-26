// The times an evidence log states for its run files, read from the log's text and held against
// each file's own time (#682 retro: four times written from memory in one log; #368 and #461
// retros). A line states a file's time as the time, one space, then the file, as
// docs/agents/issue-tracker.md "Evidence log" asks. Every other time is named as unjudged, so
// that none passes unseen.

/** A time the log states: the log's line and the time, to the second in UTC. */
export interface StatedTime {
	line: number;
	time: string;
}

/** A time the log states for a file, with the file as the log names it. */
export interface LoggedTime extends StatedTime {
	file: string;
}

/** A UTC time to the second. */
const TIME = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z/g;

/**
 * What follows a time that states a file's: one space, then a path of letters, digits, `_`, `.`,
 * `/` and `-` that ends in a name, a dot and an extension of lower-case letters and digits, bare
 * or in backticks, up to the line's end, a space, a comma, colon, semicolon or closing round
 * bracket.
 */
const FILE = /^ (`?)([\w./-]*\w\.[a-z0-9]+)\1(?=$|[\s,:;)])/;

/**
 * The times `log` states: those a file follows, each with its file, and those it does not, which
 * the command names and leaves unjudged. A run's start or end is one; so is a file in brackets,
 * after two spaces, or named further along the line.
 */
export function loggedTimes(log: string): { times: LoggedTime[]; unjudged: StatedTime[] } {
	const times: LoggedTime[] = [];
	const unjudged: StatedTime[] = [];
	for (const [index, text] of log.split("\n").entries()) {
		for (const match of text.matchAll(TIME)) {
			const stated = { line: index + 1, time: match[0] };
			const file = FILE.exec(text.slice(match.index + match[0].length))?.[2];
			if (file === undefined) unjudged.push(stated);
			else times.push({ ...stated, file });
		}
	}
	return { times, unjudged };
}

/**
 * What the log gets wrong, a sentence for each: a time that is not its file's, and a file that
 * is not there. `fileTimes` holds each file's own time as the log writes one, or null for a file
 * that is not beside the log, in its runs folder or in the clone.
 */
export function wrongTimes(
	logged: LoggedTime[],
	fileTimes: Record<string, string | null>,
): string[] {
	return logged.flatMap(({ line, time, file }) => {
		const own = fileTimes[file] ?? null;
		if (own === null)
			return [`line ${line}: ${file} is not beside the log, in its runs folder or in the clone`];
		return own === time ? [] : [`line ${line}: ${file} is of ${own}, and the log says ${time}`];
	});
}
