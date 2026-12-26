// The record a browser suite keeps of its Admin sessions (tests/browser/cms.helpers.ts), which
// tells the development runtime's Admin-activity guard a test's page loads from a person's.

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { env } from "node:process";
import { describe, it } from "node:test";

import { closeDevAdminSession, openDevAdminSession } from "../browser/cms.helpers.ts";

const RECORD = "SONGHEALTH_ADMIN_TEST_SESSIONS";

/** A browser context signed in as the development Administrator, whose logout is `logout`. */
const contextWith = (logout: () => Promise<{ status(): number }>) => ({
	request: {
		get: () =>
			Promise.resolve({
				status: () => 200,
				json: () => Promise.resolve({ data: { user: { email: "dev@emdash.local", role: 50 } } }),
			}),
		post: logout,
	},
});

/** The lines recorded for a session whose logout is `logout`, and what closing it gave. */
async function recorded(logout: () => Promise<{ status(): number }>) {
	const folder = await mkdtemp(join(tmpdir(), "songhealth-admin-session-"));
	const before = env[RECORD];
	env[RECORD] = join(folder, "sessions");
	try {
		const context = contextWith(logout);
		await openDevAdminSession(context);
		const closed = await closeDevAdminSession(context).catch((error: Error) => error.message);
		const lines = await readFile(join(folder, "sessions"), "utf8").catch(() => "");
		return { closed, lines };
	} finally {
		if (before === undefined) delete env[RECORD];
		else env[RECORD] = before;
		await rm(folder, { recursive: true });
	}
}

describe("a browser suite's Admin session", () => {
	it("is recorded from its sign-in to its logout", async () => {
		const { closed, lines } = await recorded(() => Promise.resolve({ status: () => 200 }));
		assert.equal(closed, 200);
		assert.match(lines, /^\d+\.\d{3} \d+\.\d{3}\n$/);
	});

	it("is recorded when its logout fails, as it does once the test's time is up, and the failure is still told", async () => {
		const { closed, lines } = await recorded(() =>
			Promise.reject(new Error("Test timeout of 30000ms exceeded.")),
		);
		assert.equal(closed, "Test timeout of 30000ms exceeded.");
		assert.match(lines, /^\d+\.\d{3} \d+\.\d{3}\n$/);
	});
});
