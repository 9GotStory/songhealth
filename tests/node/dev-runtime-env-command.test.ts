// The runtime wrapper's frame check run whole (#683 retro): scripts/dev-runtime-env.sh with a
// stand-in `node` on a private PATH that answers for scripts/browser-frames.ts, and a private
// HOME without a window. The wrapped command prints the three variables it was given.

import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import {
	ROOT,
	Sandbox,
	expectAsWanted,
	misses,
	runProgram,
	tool,
	type Wanted,
} from "./host-commands.helpers.ts";

const DRIVER = "/made-up/chrome-linux64/vk_swiftshader_icd.json";
const SHOW = 'echo "driver=[$VK_DRIVER_FILES] icd=[$VK_ICD_FILENAMES] gl=[$LIBGL_ALWAYS_SOFTWARE]"';

/** A PATH whose `node` is the frame check's stand-in, and the real one for anything else. */
class EnvBox extends Sandbox {
	constructor() {
		super("dev-runtime-env");
		this.setUp(() => {
			this.folders("bin", "home");
			for (const name of ["bash", "dirname", "realpath", "timeout", "sh"])
				symlinkSync(tool(name), this.path(`bin/${name}`));
			this.script(
				"bin/node",
				`case "$*" in *browser-frames.ts*) echo asked >> "${this.path("asked")}"; [ -z "$FRAMES_SAYS" ] || echo "$FRAMES_SAYS"; exit "\${FRAMES_EXIT:-0}";; *) exec "${process.execPath}" "$@";; esac`,
			);
		});
	}
}

interface Case extends Wanted {
	/** What the frame check prints and how it exits. */
	frames?: { says?: string; exit?: number };
	/** Variables the machine sets before the wrapper runs. */
	machine?: NodeJS.ProcessEnv;
	/** Whether the wrapper asked the frame check. */
	asked: boolean;
}

async function check(c: Case): Promise<void> {
	const box = new EnvBox();
	try {
		const env = {
			PATH: box.path("bin"),
			HOME: box.path("home"),
			FRAMES_SAYS: c.frames?.says ?? "",
			FRAMES_EXIT: String(c.frames?.exit ?? 0),
			...c.machine,
		};
		const ran = await runProgram(
			box,
			tool("bash"),
			[join(ROOT, "scripts/dev-runtime-env.sh"), "sh", "-c", SHOW],
			{ env },
		);
		const asked = box.read("asked") !== undefined;
		expectAsWanted(
			ran,
			misses(ran, c, asked === c.asked ? [] : [`the frame check was ${asked ? "" : "not "}asked`]),
		);
	} finally {
		box.remove();
	}
}

describe("the runtime wrapper's frame check", () => {
	it("leaves the command as it is when Chromium drew a frame", () =>
		check({
			asked: true,
			want: 0,
			has: ["driver=[] icd=[] gl=[]"],
			lacks: ["dev-runtime-env.sh:"],
		}));

	it("hands the command Chromium's software driver when no frame came, and says so", () =>
		check({
			frames: { says: DRIVER },
			asked: true,
			want: 0,
			has: [
				`driver=[${DRIVER}] icd=[${DRIVER}] gl=[1]`,
				`dev-runtime-env.sh: Chromium drew no frame: it runs on its software driver (${DRIVER})`,
			],
		}));

	for (const [name, value] of [
		["a driver", "/the-machine's/icd.json"],
		["an empty driver", ""],
	] as const)
		it(`asks nothing on a machine that already names ${name}`, () =>
			check({
				frames: { says: DRIVER },
				machine: { VK_ICD_FILENAMES: value },
				asked: false,
				want: 0,
				has: [`driver=[] icd=[${value}] gl=[]`],
				lacks: ["dev-runtime-env.sh:"],
			}));

	it("runs the command as it is when the frame check fails, and says so", () =>
		check({
			frames: { says: DRIVER, exit: 1 },
			asked: true,
			want: 0,
			has: ["driver=[] icd=[] gl=[]", "dev-runtime-env.sh: the frame check failed"],
		}));
});
