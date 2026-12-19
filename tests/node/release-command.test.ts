// The Release command run whole (#590; #586's cases): `scripts/release.ts` of a throwaway
// repository with its own origin, with stand-ins for podman and gh and a git that fails on chosen
// calls. Each case reads what `cut`, `pin` and `pinned` say and do when a tool answers yes, answers
// no, or cannot answer, and whether the cut built an image.

import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { HARNESS_FILES } from "../../scripts/release/plan.ts";
import {
	GIT,
	ROOT,
	SECRET,
	Sandbox,
	type Ran,
	type Wanted,
	expectAsWanted,
	gitIn,
	misses,
	runCommand,
	tool,
} from "./host-commands.helpers.ts";

/** A repository whose one commit is on its origin's main, with the files the cut reads. */
class ReleaseBox extends Sandbox {
	readonly repo = this.path("repo");
	constructor(version: string) {
		super("release");
		this.setUp(() => {
			this.folders("bin", "home", "tmp", "releases", "repo");
			cpSync(join(ROOT, "scripts"), join(this.repo, "scripts"), { recursive: true });
			for (const file of [
				...HARNESS_FILES,
				"deploy/Containerfile",
				"deploy/quadlet/songhealth-app.container",
			])
				cpSync(join(ROOT, file), join(this.repo, file));
			this.write("repo/package.json", JSON.stringify({ type: "module", version }));
			this.script("repo/scripts/production-image-check.sh", "exit 0");
			this.git("init", "-q");
			this.git("add", ".");
			this.git("commit", "-qm", "first");
			gitIn(this.top, this.top, "init", "-q", "--bare", this.path("origin.git"));
			this.git("remote", "add", "origin", this.path("origin.git"));
			this.git("push", "-q", "origin", "HEAD:refs/heads/main");
			this.git("fetch", "-q", "origin");
		});
	}

	git(...args: string[]): string {
		return gitIn(this.repo, this.top, ...args);
	}

	/**
	 * gh that reports every check passed; podman whose `image exists` runs `feature` for Feature
	 * 001's image and `image` for any other, with `$n` the count of `image exists` calls so far, and
	 * whose image runs print the harness files' hashes; a git that runs `fails[1]` on the calls
	 * whose arguments hold `fails[0]`. These answers are #586's stand-in's, which names no run of
	 * the real tools: their forms are untried against them.
	 */
	tools(feature: string, image: string, fails?: readonly [string, string]): void {
		const sums = HARNESS_FILES.map(
			(file) =>
				`${createHash("sha256")
					.update(readFileSync(join(this.repo, file)))
					.digest("hex")}  ${file}`,
		).join("\\n");
		const calls = this.path("calls");
		this.script("bin/gh", `echo '[{"name":"checks","status":"completed","conclusion":"success"}]'`);
		this.script(
			"bin/podman",
			`[ "$1" = --root ] && shift 4
echo "podman $1 $2" >> ${calls}
case "$1 $2" in
"images -aq") echo ${"0".repeat(64)};;
"image exists") n=$(${tool("grep")} -c 'image exists' ${calls}); case "$3" in *0.0.1*) ${feature};; *) ${image};; esac;;
"image inspect") echo sha256:${"e".repeat(64)};;
save*) while [ $# -gt 0 ]; do [ "$1" = --output ] && printf x > "$2"; shift; done;;
run*) printf '${sums}\\n';;
esac`,
		);
		this.script(
			"bin/git",
			`${fails ? `case "$*" in *"${fails[0]}"*) ${fails[1]};; esac\n` : ""}exec ${GIT} -c user.name=x -c user.email=x@x.invalid "$@"`,
		);
	}

	run(args: readonly string[]): Promise<Ran> {
		return runCommand(
			this,
			join(this.repo, "scripts/release.ts"),
			[...args, "--releases", this.path("releases")],
			{
				// git, gh and podman are the sandbox's; bash, rm and the other system tools the cut
				// runs are /usr/bin's, as on the workstation and CI's Ubuntu runner.
				PATH: `${this.path("bin")}:/usr/bin`,
				HOME: this.path("home"),
				TMPDIR: this.path("tmp"),
			},
		);
	}

	/** A record for 9.9.9 that holds `text`. */
	record(text = "{}"): void {
		mkdirSync(this.path("releases/9.9.9"));
		this.write("releases/9.9.9/record.json", text);
	}
}

interface Case extends Wanted {
	name: string;
	/** The command's arguments; for a case with `then`, the arguments `then` gives. */
	args?: readonly string[];
	version?: string;
	/** Feature 001's image's `podman image exists` step; `exit 0` by default. */
	feature?: string;
	/** Any other image's; `exit 1` by default. */
	image?: string;
	prepare?: (box: ReleaseBox) => void;
	git?: readonly [string, string];
	/** Whether the cut built an image. */
	built?: boolean;
	/**
	 * Runs after a whole cut, on tools that answer, and gives the arguments of the run under test.
	 */
	then?: (box: ReleaseBox) => Promise<readonly string[]>;
}

async function releaseCase(c: Case): Promise<void> {
	const version = c.version ?? "9.9.9";
	const box = new ReleaseBox(version);
	try {
		let args = c.args ?? [];
		if (c.then) {
			box.tools("exit 0", "exit 1");
			const cut = await box.run(["cut", version]);
			if (cut.code !== 0)
				throw new Error(`the cut a case starts from failed\n${cut.out}${cut.err}`);
			args = await c.then(box);
		}
		c.prepare?.(box);
		box.tools(c.feature ?? "exit 0", c.image ?? "exit 1", c.git);
		box.write("calls", "");
		const ran = await box.run(args);
		box.open();
		const extra: string[] = [];
		const built = (box.read("calls") ?? "").includes("podman build");
		if (c.built !== undefined && built !== c.built) extra.push(c.built ? "did not build" : "built");
		expectAsWanted(ran, misses(ran, c, extra));
	} finally {
		box.remove();
	}
}

/** The cut, then the pin committed and pushed to origin's main; the case runs `pinned` on it. */
async function pinned(box: ReleaseBox): Promise<readonly string[]> {
	const pin = await box.run(PIN);
	if (pin.code !== 0) throw new Error(`the pin a case starts from failed\n${pin.out}${pin.err}`);
	box.git("commit", "-qam", "pin");
	box.git("push", "-q", "origin", "HEAD:refs/heads/main");
	box.git("fetch", "-q", "origin");
	return ["pinned", "9.9.9", "HEAD"];
}

const CUT = ["cut", "9.9.9"];
const PIN = ["pin", "9.9.9"];
const REF = "release: refused: ";
const STOP = { want: 1, built: false } as const;
const IM = "localhost/songhealth-app:9.9.9";
const TOLD = "could not be told (";
const RJ = "<sandbox>/releases/9.9.9/record.json";
const F1 = "the Feature 001 image localhost/songhealth-app:0.0.1@sha256:4cfccf41…";
const mode = (path: string, m: number) => (box: ReleaseBox) => {
	box.record();
	box.close(path, m);
};
/** Feature 001's image is there for the first ask alone. */
const FEATURE_ONCE = "[ $n = 1 ] && exit 0; exit 125";

const CASES: Case[] = [
	{
		name: "C1 cut, every tool answers",
		args: CUT,
		want: 0,
		built: true,
		has: ["wrote <sandbox>/releases/9.9.9/record.json", "tagged "],
	},
	{
		name: "C2 cut, the image there",
		args: CUT,
		image: "exit 0",
		has: [`${REF}9.9.9 already has an image: ${IM}`],
		lacks: [TOLD],
		...STOP,
	},
	{
		name: "C3 cut, podman image exists exits 125",
		args: CUT,
		image: "exit 125",
		has: [
			`${REF}whether 9.9.9 already has an image, ${IM}, ${TOLD}podman image exists exited 125)`,
		],
		lacks: ["9.9.9 already has an image:"],
		...STOP,
	},
	{
		name: "C4 cut, the tag there",
		args: CUT,
		prepare: (box) => box.git("tag", "v9.9.9"),
		has: [`${REF}9.9.9 already has a tag`],
		lacks: [TOLD],
		...STOP,
	},
	...(
		[
			["a", 128],
			["b", 1],
		] as const
	).map(([n, code]): Case => ({
		name: `C5${n} cut, the tag there, git fails with ${code}`,
		args: CUT,
		prepare: (box) => box.git("tag", "v9.9.9"),
		git: ["refs/tags/", `exit ${code}`],
		has: [`${REF}whether 9.9.9 already has a tag ${TOLD}git show-ref exited ${code})`],
		...STOP,
	})),
	{
		name: "C6 cut, a record there",
		args: CUT,
		prepare: (box) => box.record(),
		has: [`${REF}9.9.9 already has a record`],
		lacks: [TOLD],
		...STOP,
	},
	{
		name: "C7 cut, the releases folder mode 0",
		args: CUT,
		prepare: mode("releases", 0),
		has: [
			`${REF}whether 9.9.9 already has a record ${TOLD}<sandbox>/releases/9.9.9 cannot be read (EACCES)`,
		],
		...STOP,
	},
	{
		name: "C8 cut, the record's own folder mode 0",
		args: CUT,
		prepare: mode("releases/9.9.9", 0),
		has: [`${REF}9.9.9 already has a record`],
		...STOP,
	},
	{
		name: "C9 cut, podman image exists of Feature 001's exits 125",
		args: CUT,
		feature: "exit 125",
		has: [
			`${REF}whether ${F1} is in the workstation's storage ${TOLD}podman image exists exited 125)`,
		],
		lacks: [`${REF}${F1} is not`],
		...STOP,
	},
	{
		name: "C10 cut, Feature 001's image gone",
		args: CUT,
		feature: "exit 1",
		has: [`${REF}${F1} is not in the workstation's storage`],
		lacks: [TOLD],
		...STOP,
	},
	{
		name: "C11 cut, podman image exists of Feature 001's fails after the build",
		args: CUT,
		feature: FEATURE_ONCE,
		want: 1,
		built: true,
		has: [
			`${REF}whether ${F1} is in the workstation's storage ${TOLD}podman image exists exited 125)`,
		],
	},
	{
		name: "C12 cut, git merge-base exits 128",
		args: CUT,
		git: ["merge-base", "exit 128"],
		has: [
			`${REF}9.9.9 is a Release, and whether the commit is on origin/main ${TOLD}git merge-base exited 128)`,
		],
		lacks: ["the commit is not on origin/main"],
		...STOP,
	},
	{
		name: "C13 cut, the commit not on main",
		args: CUT,
		prepare: (box) => box.git("commit", "-q", "--allow-empty", "-m", "later"),
		has: [`${REF}9.9.9 is a Release, and the commit is not on origin/main`],
		lacks: [TOLD],
		...STOP,
	},
	{
		name: "C14 cut of a candidate, git merge-base exits 128",
		args: ["cut", "9.9.9-rc.1"],
		git: ["merge-base", "exit 128"],
		want: 0,
		built: true,
		has: ["is a release candidate: it gets no tag"],
	},
	{
		name: "C15 cut, git show exits 128",
		args: CUT,
		git: ["show ", "exit 128"],
		has: [`${REF}package.json at `, "could not be read (git show exited 128)"],
		lacks: ["holds no package.json"],
		...STOP,
	},
	{
		name: "C16 cut, git cat-file exits 128",
		args: CUT,
		git: ["cat-file", "exit 128"],
		has: [`${REF}whether `, ` holds package.json ${TOLD}git cat-file exited 128)`],
		lacks: ["holds no package.json"],
		...STOP,
	},
	{
		name: "C17 cut, the commit without package.json",
		args: CUT,
		prepare: (box) => {
			box.git("rm", "-q", "--cached", "package.json");
			appendFileSync(box.path("repo/.git/info/exclude"), "package.json\n");
			box.git("commit", "-qm", "none");
			box.git("push", "-q", "origin", "HEAD:refs/heads/main");
		},
		has: [REF, " holds no package.json"],
		lacks: [TOLD, "could not be read"],
		...STOP,
	},
	{
		name: "C18 a failed cut, podman image exists fails at its end",
		args: CUT,
		feature: FEATURE_ONCE,
		image: "[ $n -lt 3 ] && exit 1; exit 125",
		want: 1,
		built: true,
		has: [
			`release: the cut failed, and whether its image ${IM} stays could not be told (podman image exists exited 125)`,
		],
	},
	{
		name: "C19 a failed cut, its image there",
		args: CUT,
		feature: FEATURE_ONCE,
		image: "[ $n -lt 3 ] && exit 1; exit 0",
		want: 1,
		built: true,
		has: [`the cut failed; its image ${IM} stays`],
	},
	{
		name: "P1 pin, no record",
		args: PIN,
		want: 1,
		has: [`${REF}9.9.9 has no record at ${RJ}`],
		lacks: ["cannot be read"],
	},
	...(
		[
			["a", PIN],
			["b", ["pinned", "9.9.9", "HEAD"]],
		] as const
	).flatMap(([n, args]): Case[] => [
		{
			name: `P2${n} ${args[0]}, the record's folder mode 0`,
			args,
			prepare: mode("releases/9.9.9", 0),
			want: 1,
			has: [`${REF}${RJ} cannot be read (EACCES)`],
			lacks: ["has no record"],
		},
		{
			name: `P3${n} ${args[0]}, the record mode 0`,
			args,
			prepare: mode("releases/9.9.9/record.json", 0),
			want: 1,
			has: [`${REF}${RJ} cannot be read (EACCES)`],
			lacks: ["has no record"],
		},
		{
			name: `P4${n} ${args[0]}, the record not JSON`,
			args,
			prepare: (box) => box.record(SECRET),
			want: 1,
			has: [`${REF}${RJ} is not JSON`],
		},
		{
			name: `P5${n} ${args[0]}, the record null`,
			args,
			prepare: (box) => box.record("null"),
			want: 1,
			has: [`${REF}the record's version undefined is not SemVer`],
		},
	]),
	{
		name: "Q1 pinned, every tool answers",
		then: pinned,
		want: 0,
		has: ["deployment-configuration commit"],
	},
	{
		name: "Q2 pinned, git merge-base exits 128",
		then: pinned,
		git: ["merge-base", "exit 128"],
		want: 1,
		has: [
			`${REF}whether `,
			" descends from the build commit ",
			`${TOLD}git merge-base exited 128)`,
		],
		lacks: ["does not descend"],
	},
	{
		name: "Q3 pinned, git show exits 128",
		then: pinned,
		git: ["show ", "exit 128"],
		want: 1,
		has: ["could not be read (git show exited 128)"],
		lacks: ["holds no"],
	},
	{
		name: "Q4 pinned, git merge-base says no",
		then: pinned,
		git: ["merge-base", "exit 1"],
		want: 1,
		has: ["does not descend from the build commit"],
		lacks: [TOLD],
	},
];

describe("release.ts when a tool answers yes, answers no, or cannot answer (#586)", () => {
	for (const c of CASES) it(c.name, () => releaseCase(c));
});
