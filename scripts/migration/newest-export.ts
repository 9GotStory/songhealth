// The newest export of the Legacy site on this machine, which the leak check reads
// (scripts/leak-check.ts, scripts/capture-with-fixtures.ts). It stays outside the repository
// (ADR 0008), so CI has none.

import { readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { isMissing } from "../command-failure.ts";

const EXPORTS = join(homedir(), ".local/state/songhealth-migration");

/** The newest export's path, whose dated name sorts last, or none. */
export function newestExport(): string | undefined {
	let names: string[];
	try {
		names = readdirSync(EXPORTS);
	} catch (error) {
		if (isMissing(error)) return undefined;
		throw error;
	}
	const newest = names
		.filter((name) => /^WordPress\..*\.xml$/.test(name))
		.sort()
		.at(-1);
	return newest && join(EXPORTS, newest);
}
