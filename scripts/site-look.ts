// Every page of the demo dataset's site before and after a ticket, and the pages that changed
// (#706 retro; scripts/site-look/plan.ts): about five minutes a side, on the development runtime.
//
//   scripts/dev-runtime-env.sh node scripts/site-look.ts before <dir>
//   scripts/dev-runtime-env.sh node scripts/site-look.ts after <dir> [<address>...]
//
// `before` runs while the runtime still serves the ticket's base, before its first promotion;
// `after` once it serves the ticket's head, on the same day, since a page can show what is open
// today. `after` takes the pictures again, compares them, and names each page that changed. The
// addresses are the pages the ticket changes: "/news" is that page, "/news/" the pages under it.
// Exits 1 while a page that is not among them changed. `scripts/evidence-pairs.ts --cases <dir>`
// then says where on the page. The 404 page is not read: each read would be logged as a miss.
// Each page is taken at six widths, and at 320 px with text at 200 % (scripts/site-look/plan.ts).

import { spawnSync } from "node:child_process";
import { existsSync, globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { demoDataset } from "./demo-dataset/content.ts";
import { lookReport, lookTargets, pictureOf, sitePages } from "./site-look/plan.ts";

const [stage, dir, ...named] = process.argv.slice(2);
if (
	(stage !== "before" && stage !== "after") ||
	dir === undefined ||
	(stage === "before" && named.length > 0)
) {
	console.error("usage: node scripts/site-look.ts before <dir>");
	console.error("       node scripts/site-look.ts after <dir> [<address>...]");
	process.exit(2);
}

const root = fileURLToPath(new URL("..", import.meta.url));
const pages = sitePages(
	globSync("src/pages/**/*.astro", { cwd: root }),
	demoDataset(new Date()).entries,
);
const picture = (side: string, page: string, view: string) =>
	join(dir, `${side}-${pictureOf(page, view)}.png`);

if (stage === "after") {
	// A mistake in the call shows before the five minutes, not after them.
	try {
		lookReport(pages, () => false, named);
	} catch (error) {
		console.error(`site-look: ${(error as Error).message}`);
		process.exit(2);
	}
	if (!existsSync(picture("before", "/", "1440"))) {
		console.error(`site-look: ${dir} holds no before pictures`);
		process.exit(2);
	}
}

const capture = spawnSync(
	process.execPath,
	[
		join(root, "scripts/capture-screenshots.mjs"),
		"--source",
		"site-look",
		dir,
		...lookTargets(stage, pages),
	],
	{ stdio: ["ignore", "ignore", "inherit"] },
);
if (capture.status !== 0) {
	console.error("site-look: the capture failed");
	process.exit(2);
}

if (stage === "before") {
	console.log(`${pages.length} pages taken before the change, in ${dir}`);
} else {
	const { lines, unnamed } = lookReport(
		pages,
		(page, view) => {
			const before = picture("before", page, view);
			return (
				// A page with no before picture is new, so it counts as changed.
				!existsSync(before) ||
				!readFileSync(before).equals(readFileSync(picture("after", page, view)))
			);
		},
		named,
	);
	for (const line of lines) console.log(line);
	process.exitCode = unnamed > 0 ? 1 : 0;
}
