// The body scripts/pr-body.ts writes: a template with the two tables that
// scripts/evidence-branch.sh prints put where it marks them. Nothing here reads or writes a file,
// so node:test covers it (tests/node/pr-body.test.ts).

const HEIGHTS = "{{heights}}";
const SCREENSHOTS = "{{screenshots}}";

/** `template` with the tables of `printed`, the output of scripts/evidence-branch.sh. */
export function fillBody(template: string, printed: string): string {
	for (const mark of [HEIGHTS, SCREENSHOTS]) {
		const times = template.split(mark).length - 1;
		if (times !== 1) throw new Error(`pr-body: the template has ${mark} ${times} times, not once`);
	}
	const lines = printed.split("\n");
	const rows = lines.filter((line) => line.startsWith("| ") && line.includes("![Before: "));
	if (rows.length === 0)
		throw new Error("pr-body: the output of evidence-branch.sh holds no row of images");
	const [, after = ""] = printed.split(/^heights \(px\):\n/m);
	const heights = /^(?:\|.*\n?)+/.exec(after)?.[0].trimEnd();
	if (heights === undefined)
		throw new Error("pr-body: the output of evidence-branch.sh holds no table of heights");
	const images = ["| Page | Before | After |", "|---|---|---|", ...rows.sort()].join("\n");
	return template.replace(HEIGHTS, () => heights).replace(SCREENSHOTS, () => images);
}
