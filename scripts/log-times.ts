// Holds each time an evidence log states for a run file against the file's own time (#682 retro;
// scripts/log-times/plan.ts):
//
//   node scripts/log-times.ts <evidence log>
//
// A line states a file's time as `<time> <file>`, the time in UTC to the second
// (`LC_ALL=C date -u -r <file> +%FT%TZ`) and the file as the log names it, bare or in backticks:
// the one beside the log, else the one in its `runs` folder, else the one at that path in the
// clone, where the log is `.tmp/<ticket>/evidence-<ticket>.md`. Prints each time that is not its
// file's, with both, and each file that is not there, and exits 1. Else it names each time that no
// file follows, by its line, for the reader to judge, then how many times match, and exits 0, or 1
// where the log states times and none of them is a file's, since nothing was held against
// anything (#721 retro). A log that cannot be read is named, exit 2.

import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

import { loggedTimes, wrongTimes } from "./log-times/plan.ts";

const [log] = process.argv.slice(2);
if (log === undefined) {
	console.error("usage: node scripts/log-times.ts <evidence log>");
	process.exit(2);
}

/** The log's text, or the end of the command when it cannot be read. */
function textOf(path: string): string {
	try {
		return readFileSync(path, "utf8");
	} catch {
		console.error(`${path} cannot be read`);
		process.exit(2);
	}
}

const folders = [dirname(log), join(dirname(log), "runs"), join(dirname(log), "../..")];

/** The file's own time as the log writes one, or null when it is in none of the folders. */
function timeOf(file: string): string | null {
	for (const folder of folders) {
		const stat = statSync(join(folder, file), { bigint: true, throwIfNoEntry: false });
		// Whole seconds from the nanoseconds, as `date` cuts them: the millisecond reading is a
		// rounded number, which can land on the next second.
		if (stat?.isFile()) {
			const seconds = Number(stat.mtimeNs / 1_000_000_000n);
			return new Date(seconds * 1000).toISOString().replace(".000Z", "Z");
		}
	}
	return null;
}

const { times, unjudged } = loggedTimes(textOf(log));
const wrong = wrongTimes(times, Object.fromEntries(times.map(({ file }) => [file, timeOf(file)])));
for (const sentence of wrong) console.error(sentence);
if (wrong.length > 0) process.exit(1);
for (const { line, time } of unjudged) console.log(`line ${line}: no file follows ${time}`);
console.log(`${times.length} times match their files; ${unjudged.length} are not judged`);
if (times.length === 0 && unjudged.length > 0) {
	console.error("no time in the log states a file's: write each as `<time> <file>`");
	process.exit(1);
}
