// scripts/dev-runtime-update.sh run whole up to the installer it hands over to (#694 retro): on a
// workstation short of memory it refuses while the runtime still serves. The installer asks for the
// same memory, but only after the update has stopped the application, and #694's promotion left the
// site down until it ran again. The runtime checkout is a throwaway repository under a private
// HOME, and the commit it moves to holds a stand-in installer.

import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import {
	ROOT,
	Sandbox,
	expectAsWanted,
	gitIn,
	misses,
	runProgram,
	tool,
	type Wanted,
} from "./host-commands.helpers.ts";

const SRC = "home/dev/songhealth-quadlet";
const REAL = ["bash", "dirname", "cat", "mv", "sed", "grep", "tail", "date", "python3", "git"];

/** Runs the update with `gib` GiB of memory available, and says what it did to the application. */
async function update(gib: number, wanted: Wanted, stopped: boolean): Promise<void> {
	const box = new Sandbox("update");
	try {
		box.folders("bin", "home/.config/containers/systemd", `${SRC}/scripts`);
		for (const name of REAL) symlinkSync(tool(name), box.path(`bin/${name}`));
		box.script("bin/id", "echo 1000");
		box.script("bin/awk", `echo ${gib}`);
		box.script("bin/podman", ":");
		box.script("bin/systemctl", `echo "$*" >> "${box.path("systemctl")}"`);
		box.write("home/.config/containers/systemd/songhealth-dev-app.container", "");
		box.script(`${SRC}/scripts/dev-runtime-install.sh`, "echo THE-INSTALLER-RAN");
		const git = (...args: string[]) => gitIn(box.path(SRC), box.path("home"), ...args);
		git("init", "--quiet", "--initial-branch=main");
		git("add", "--all");
		git("commit", "--quiet", "--message=one");
		git("remote", "add", "origin", box.path(SRC));
		const sha = git("rev-parse", "HEAD").trim();
		const ran = await runProgram(
			box,
			tool("bash"),
			[join(ROOT, "scripts/dev-runtime-update.sh"), "--sha", sha, "--no-backup"],
			{ env: { PATH: box.path("bin"), HOME: box.path("home") } },
		);
		const calls = box.read("systemctl") ?? "";
		const wrong =
			calls.includes("stop songhealth-dev-app.service") === stopped
				? []
				: [`the application was ${stopped ? "not " : ""}stopped`];
		expectAsWanted(ran, misses(ran, wanted, wrong));
	} finally {
		box.remove();
	}
}

describe("the development runtime's update", () => {
	it("refuses with too little memory, the application still running", () =>
		update(
			3,
			{ want: 1, has: ["only 3 GiB memory available"], lacks: ["THE-INSTALLER-RAN"] },
			false,
		));

	it("goes on to the installer with enough", () =>
		update(4, { want: 0, has: ["THE-INSTALLER-RAN"] }, true));
});
