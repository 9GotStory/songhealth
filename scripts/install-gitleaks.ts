// Installs the pinned Gitleaks, as CI does before the secret scan (#617;
// .github/workflows/checks.yml):
//
//   node scripts/install-gitleaks.ts <dir> [<release archive>]
//
// It downloads the release's archive, or reads the one given, and refuses it unless its SHA-256 is
// the pinned one (scripts/secret-scan/plan.ts `GITLEAKS`). Only then does it unpack the binary into
// <dir> and check the version it prints. Exit 0: installed. Exit 1: refused, or a step that failed,
// with nothing run from the archive. Exit 2: a wrong use.

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { errorName, failureText, OwnWords, runTool } from "./command-failure.ts";
import { checksumRefusal, GITLEAKS, versionRefusal } from "./secret-scan/plan.ts";

const COMMAND = "install-gitleaks";

async function archive(given: string | undefined): Promise<Buffer> {
	if (given !== undefined) {
		try {
			return readFileSync(given);
		} catch (error) {
			throw new OwnWords(`${given} cannot be read: ${errorName(error)}`);
		}
	}
	let response;
	try {
		response = await fetch(GITLEAKS.url);
	} catch (error) {
		throw new OwnWords(`${GITLEAKS.url} cannot be fetched: ${errorName(error)}`);
	}
	if (!response.ok) throw new OwnWords(`${GITLEAKS.url} answered ${response.status}`);
	return Buffer.from(await response.arrayBuffer());
}

async function install(dir: string, given: string | undefined): Promise<void> {
	const bytes = await archive(given);
	const refusal = checksumRefusal(createHash("sha256").update(bytes).digest("hex"));
	if (refusal !== undefined) throw new OwnWords(refusal);
	mkdirSync(dir, { recursive: true });
	const file = join(dir, GITLEAKS.asset);
	writeFileSync(file, bytes);
	const doing = "unpacking the release";
	const tar = runTool(COMMAND, "tar", ["-xzf", file, "-C", dir, "gitleaks"], {
		tool: "tar",
		doing,
	});
	rmSync(file);
	if ("failure" in tar) throw new OwnWords(tar.failure);
	const binary = join(dir, "gitleaks");
	const version = runTool(COMMAND, binary, ["version"], {
		tool: "gitleaks",
		doing: "reading its version",
	});
	if ("failure" in version) throw new OwnWords(version.failure);
	const wrong = versionRefusal(version.output);
	if (wrong !== undefined) throw new OwnWords(wrong);
	console.log(
		`${COMMAND}: gitleaks ${GITLEAKS.version} in ${binary}, SHA-256 of its release checked`,
	);
}

async function main(args: string[]): Promise<number> {
	if (args.length < 1 || args.length > 2 || args.some((arg) => arg.startsWith("-"))) {
		console.error("usage: node scripts/install-gitleaks.ts <dir> [<release archive>]");
		return 2;
	}
	try {
		await install(resolve(args[0]!), args[1]);
		return 0;
	} catch (error) {
		console.error(`${COMMAND}: ${failureText(error)}`);
		return 1;
	}
}

if (import.meta.main) process.exitCode = await main(process.argv.slice(2));
