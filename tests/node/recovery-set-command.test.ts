// The Recovery Set command run whole (#590; #586's cases): `scripts/recovery-set.ts` with
// stand-ins for podman, systemctl and grep (`tests/node/host-commands.helpers.ts` `HostBox`). Each
// case reads what the command says when a tool answers yes, answers no, or cannot answer: a refusal
// that names the tool's own failure, its standard error kept in a file, never the absent thing the
// tool was asked about.

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
	DATABASE_FILE,
	MANIFEST_FILE,
	MEDIA_FILE,
	RUNTIMES,
	buildManifest,
	serializeManifest,
} from "../../scripts/recovery-set/plan.ts";
import {
	APP_ENV,
	type HostBox,
	type HostCase,
	KEPT,
	OLD,
	SAY,
	SECRET,
	hostCase,
	tool,
} from "./host-commands.helpers.ts";

/**
 * A whole set: a dump, an empty media archive, and a manifest that names their sizes and hashes.
 */
function aSet(box: HostBox): void {
	box.folders("empty");
	box.write(`set/${DATABASE_FILE}`, "x");
	box.write(
		`set/${MEDIA_FILE}`,
		execFileSync(tool("tar"), ["--format=ustar", "-cf", "-", "-C", box.path("empty"), "."]),
	);
	const archive = (file: string) => {
		const bytes = readFileSync(box.path(`set/${file}`));
		return { size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
	};
	const h = "a".repeat(64);
	const manifest = buildManifest({
		runtime: RUNTIMES.production,
		serves: OLD,
		createdAt: new Date("2026-12-16T00:00:00Z"),
		versions: { pgDump: "pg_dump (PostgreSQL) 18.6", server: "18.6", emdash: "1.1.0" },
		archives: { database: archive(DATABASE_FILE), media: archive(MEDIA_FILE) },
		tables: [{ name: "media", rows: 1, sha256: h }],
		migrations: ["001_initial"],
		media: [],
	});
	box.write(`set/${MANIFEST_FILE}`, serializeManifest(manifest));
}

const B = ["backup", "production", "@/set"];
const RE = ["restore", "production", "@/set"];
const DB = "the database container systemd-songhealth-db";
const ASK = "podman failed while asking whether the container systemd-songhealth-db exists";
const NOROLE =
	"REFUSED: .config/containers/systemd/songhealth-app.env does not hold one unquoted PGUSER=<role> line of letters, digits and underscores";
const GREP = "REFUSED: grep failed while reading the PGUSER line";
const NOMARK =
	"REFUSED: the media volume songhealth-media has no .songhealth-media-store: provision a recreated store first";

const CASES: HostCase[] = [
	{
		name: "R1 backup, podman container exists exits 125",
		args: B,
		box: { podman: { exists: `${SAY}exit 125`, inspect: "exit 125" } },
		want: 1,
		has: [`REFUSED: ${ASK} (exit 125); ${KEPT}`, "nothing was changed"],
		lacks: ["does not exist", "start songhealth-db"],
		kept: "THE-TOOLS-TEXT",
	},
	{
		name: "R2 backup, no such container",
		args: B,
		box: { podman: { exists: "exit 1", inspect: "exit 125" } },
		want: 1,
		has: [`REFUSED: ${DB} does not exist: start songhealth-db.service first`],
		lacks: ["failed while"],
	},
	{
		name: "R3 backup, podman container inspect exits 125",
		args: B,
		box: { podman: { inspect: `${SAY}exit 125` } },
		want: 1,
		has: ["REFUSED: podman failed while inspecting the container systemd-songhealth-db (exit 125)"],
		lacks: ["does not exist", "start songhealth-db"],
		kept: "THE-TOOLS-TEXT",
	},
	{
		name: "R4 backup, the container stopped",
		args: B,
		box: { podman: { inspect: "echo false" } },
		want: 1,
		has: [`REFUSED: ${DB} is not running: start songhealth-db.service first`],
		lacks: ["failed while"],
	},
	{
		name: "R5 check, podman container exists is killed",
		args: ["check", "production", "@/set"],
		box: { podman: { exists: "kill -KILL $$" } },
		want: 1,
		has: [`REFUSED: ${ASK} (signal SIGKILL)`],
		lacks: ["does not exist"],
	},
	{
		name: "R6 backup, grep exits 2",
		args: B,
		box: { grep: `${SAY}exit 2` },
		want: 1,
		has: [`${GREP} (exit 2); ${KEPT}`],
		lacks: ["does not hold"],
		kept: "THE-TOOLS-TEXT",
	},
	{
		name: "R7 backup, grep cannot start",
		args: B,
		box: { grep: null },
		want: 1,
		has: [`${GREP} (not started, Error [EACCES])`],
		lacks: ["does not hold"],
	},
	{
		name: "R8 backup, no PGUSER line",
		args: B,
		prepare: (box) => box.write(APP_ENV, `PGPASSWORD=${SECRET}\n`),
		want: 1,
		has: [NOROLE],
		lacks: ["failed while"],
	},
	{
		name: "R9 backup, no environment file",
		args: B,
		prepare: (box) => box.unlink(APP_ENV),
		want: 1,
		has: [NOROLE],
		lacks: ["failed while", "ENOENT"],
	},
	{
		name: "R10 backup, every answer given",
		args: B,
		want: 1,
		has: ["pg_dump failed while reading its version (exit 9)"],
	},
	...[125, 2].map((code, k): HostCase => ({
		name: `R${11 + k} restore, podman unshare test exits ${code}`,
		args: RE,
		prepare: aSet,
		box: { podman: { test: `${SAY}exit ${code}` } },
		want: 1,
		has: [
			`REFUSED: test failed while looking for .songhealth-media-store in the volume songhealth-media under podman unshare (exit ${code}); ${KEPT}`,
		],
		lacks: ["has no .songhealth"],
		kept: "THE-TOOLS-TEXT",
	})),
	{
		name: "R13 restore, no marker",
		args: RE,
		prepare: aSet,
		box: { podman: { test: "exit 1" } },
		want: 1,
		has: [NOMARK],
		lacks: ["failed while"],
	},
	{
		name: "R14 restore, the marker there",
		args: RE,
		prepare: aSet,
		want: 1,
		has: ["REFUSED: podman failed while copying the dump into the db container (exit 9)"],
	},
	{
		name: "R15 backup, systemctl prints no state",
		args: B,
		box: { systemctl: "exit 1" },
		want: 1,
		has: [
			"REFUSED: cannot tell whether songhealth-app.service runs (systemctl is-active printed no state and exited 1): refusing",
		],
		lacks: ["says: nothing"],
	},
];

describe("recovery-set.ts when a tool answers yes, answers no, or cannot answer (#586)", () => {
	for (const c of CASES) it(c.name, () => hostCase("recovery-set.ts", c));
});
