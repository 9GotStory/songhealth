// The recovery link's command run whole (#590; #586's cases): `scripts/admin-recovery.ts` with
// stand-ins for podman and grep (`tests/node/host-commands.helpers.ts` `HostBox`). Each case reads
// what it says when grep, which reads the site's address from the application's environment file,
// answers, cannot answer or cannot start.

import { describe, it } from "node:test";

import { APP_ENV, type HostCase, KEPT, SAY, SECRET, hostCase } from "./host-commands.helpers.ts";

const WHO = ["someone@example.org", "@/out/link"];
const NOURL =
	"admin-recovery: the app's environment file does not hold one EMDASH_SITE_URL=<https origin> line";
const URL = "admin-recovery: grep failed while reading the site URL's line";

const CASES: HostCase[] = [
	{
		name: "L1 recovery link, grep exits 2",
		args: WHO,
		box: { grep: `${SAY}exit 2` },
		want: 1,
		has: [`${URL} (exit 2); ${KEPT}`],
		lacks: ["does not hold"],
		kept: "THE-TOOLS-TEXT",
	},
	{
		name: "L2 recovery link, grep cannot start",
		args: WHO,
		box: { grep: null },
		want: 1,
		has: [`${URL} (not started, Error [EACCES])`],
		lacks: ["does not hold"],
	},
	{
		name: "L3 recovery link, no such line",
		args: WHO,
		prepare: (box) => box.write(APP_ENV, `PGPASSWORD=${SECRET}\n`),
		want: 1,
		has: [NOURL],
		lacks: ["failed while"],
	},
	{
		name: "L4 recovery link, the line there",
		args: WHO,
		want: 1,
		has: ["the auth_tokens table has the columns"],
	},
	{
		name: "L5 recovery link, no environment file",
		args: WHO,
		prepare: (box) => box.unlink(APP_ENV),
		want: 1,
		has: [`${URL} (exit 2); ${KEPT}`],
		lacks: ["does not hold"],
	},
];

describe("admin-recovery.ts when grep answers, cannot answer or cannot start (#586)", () => {
	for (const c of CASES) it(c.name, () => hostCase("admin-recovery.ts", c));
});
