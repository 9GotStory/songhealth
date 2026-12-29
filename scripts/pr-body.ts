// A pull request's body with its screenshots' tables, checked for private names (#703 retro: #699,
// #700 and #703 each wrote this by hand; scripts/pr-body/plan.ts).
//
//   node scripts/pr-body.ts <template.md> <output of evidence-branch.sh> <body.md>
//
// The template is the whole body, with {{heights}} where the pages' heights go and {{screenshots}}
// where the table of before and after images goes, each once and on a line of its own. The body is
// written, then read by scripts/leak-check.ts, whose exit status this command ends with.

import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { fillBody } from "./pr-body/plan.ts";

const [template, printed, body, ...rest] = process.argv.slice(2);
if (template === undefined || printed === undefined || body === undefined || rest.length > 0) {
	console.error(
		"usage: node scripts/pr-body.ts <template.md> <output of evidence-branch.sh> <body.md>",
	);
	process.exit(2);
}
try {
	writeFileSync(body, fillBody(readFileSync(template, "utf8"), readFileSync(printed, "utf8")));
} catch (error) {
	console.error((error as Error).message);
	process.exit(1);
}
const leakCheck = fileURLToPath(new URL("leak-check.ts", import.meta.url));
process.exit(spawnSync(process.execPath, [leakCheck, body], { stdio: "inherit" }).status ?? 1);
