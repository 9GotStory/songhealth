// Holds each time an evidence log states for a run file against the file's own time (#682 retro;
// scripts/log-times/plan.ts):
//
//   node scripts/log-times.ts <evidence log>
//
// A line states a file's time as `<time> <file>`, the time in UTC to the second
// (`LC_ALL=C date -u -r <file> +%FT%TZ`) and the file as the log names it, beside the log or in
// its `runs` folder. Prints each time that is not its file's, with both, and each file that is not
// there, and exits 1; else how many times match, and how many name no file, and exits 0.

import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

import { loggedTimes, wrongTimes } from "./log-times/plan.ts";

const [log] = process.argv.slice(2);
if (log === undefined) {
	console.error("usage: node scripts/log-times.ts <evidence log>");
	process.exit(2);
}

const folders = [dirname(log), join(dirname(log), "runs")];

/** The file's own time as the log writes one, or null when it is in neither folder. */
function timeOf(file: string): string | null {
	for (const folder of folders) {
		const stat = statSync(join(folder, file), { throwIfNoEntry: false });
		if (stat?.isFile())
			return new Date(Math.floor(stat.mtimeMs / 1000) * 1000).toISOString().replace(".000Z", "Z");
	}
	return null;
}

const { times, withoutFile } = loggedTimes(readFileSync(log, "utf8"));
const wrong = wrongTimes(times, Object.fromEntries(times.map(({ file }) => [file, timeOf(file)])));
for (const sentence of wrong) console.error(sentence);
if (wrong.length > 0) process.exit(1);
console.log(`${times.length} times match their files; ${withoutFile} times name no file`);
