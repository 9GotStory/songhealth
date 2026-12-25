// The times an evidence log states for its run files, read from the log's text and held against
// each file's own time (#682 retro: four times written from memory in one log; #368 and #461
// retros). A line states a file's time as the time, a space, then the file, as
// docs/agents/issue-tracker.md "Evidence log" asks.

/** A time the log states for a file: the log's line, the time to the second in UTC, the file. */
export interface LoggedTime {
	line: number;
	time: string;
	file: string;
}

/** A UTC time to the second, then what follows it up to the next space. */
const TIME = /(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)(?: (\S+))?/g;

/** A path that ends in a file's extension, before the comma, colon or bracket that closes it. */
const FILE = /^[\w./-]*\w\.[a-z0-9]+(?=$|[,:;)])/;

/**
 * The times `log` states, each with the file that follows it, and how many times no file
 * follows: a run's start or end, or a time whose file the line names further on.
 */
export function loggedTimes(log: string): { times: LoggedTime[]; withoutFile: number } {
	const times: LoggedTime[] = [];
	let withoutFile = 0;
	for (const [index, text] of log.split("\n").entries()) {
		for (const [, time, next] of text.matchAll(TIME)) {
			const file = next === undefined ? undefined : FILE.exec(next)?.[0];
			if (time === undefined || file === undefined) withoutFile += 1;
			else times.push({ line: index + 1, time, file });
		}
	}
	return { times, withoutFile };
}

/**
 * What the log gets wrong, a sentence for each: a time that is not its file's, and a file that
 * is not there. `fileTimes` holds each file's own time as the log writes one, or null for a file
 * that is not beside the log or in its runs folder.
 */
export function wrongTimes(
	logged: LoggedTime[],
	fileTimes: Record<string, string | null>,
): string[] {
	return logged.flatMap(({ line, time, file }) => {
		const own = fileTimes[file] ?? null;
		if (own === null) return [`line ${line}: ${file} is not beside the log or in its runs folder`];
		return own === time ? [] : [`line ${line}: ${file} is of ${own}, and the log says ${time}`];
	});
}
