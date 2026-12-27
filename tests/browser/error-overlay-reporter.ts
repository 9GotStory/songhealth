// A reporter that prints the message of the error overlay a failed test left on its page (#693
// retro).
//
// The development runtime lays Astro's overlay over a page when a request of it throws, and the
// overlay takes every press. The test then fails on a click that timed out, which says nothing of
// the error, and the app's journal had no line of it in #693, where the message was lost with the
// next run's output folder. After the run this prints, for each failed test, what the overlay said.
// It reads the page snapshot Playwright keeps of a failed test, its `error-context` attachment. It
// never changes the run's result.

import { readFileSync } from "node:fs";

import type { Reporter, TestCase, TestResult } from "@playwright/test/reporter";

/** The overlay's title in the snapshot (Astro 7.4.14, dist/core/errors/overlay.js, `#title`). */
const TITLE = /^\s*- heading "An error occurred\." \[level=1\]/;

/**
 * What the overlay in a page snapshot says: its message and its hint, which stand between its title
 * and the next heading, the file's or the stack's. Undefined where the page has no overlay.
 */
export function overlayMessage(snapshot: string): string | undefined {
	const lines = snapshot.split("\n");
	const title = lines.findIndex((line) => TITLE.test(line));
	if (title === -1) return undefined;
	const rest = lines.slice(title + 1);
	const next = rest.findIndex((line) => /^\s*- heading |^```/.test(line));
	const said = rest
		.slice(0, next === -1 ? undefined : next)
		.map((line) => /^\s*- (?:generic|text)[^:]*: (.+)$/.exec(line)?.[1])
		.filter((text) => text !== undefined);
	return said.join(" | ") || "no message";
}

export default class ErrorOverlayReporter implements Reporter {
	/** What the overlay said, by the test's id, so a retry is named once. */
	private readonly found = new Map<string, string>();

	onTestEnd(test: TestCase, result: TestResult): void {
		for (const { name, path, body } of result.attachments) {
			if (name !== "error-context") continue;
			let snapshot: string;
			try {
				snapshot = body?.toString("utf8") ?? readFileSync(path!, "utf8");
			} catch {
				continue;
			}
			const message = overlayMessage(snapshot);
			if (message === undefined) continue;
			this.found.set(test.id, `  ${message}\n      ${test.titlePath().slice(2).join(" › ")}`);
		}
	}

	onEnd(): void {
		if (this.found.size === 0) return;
		console.log(
			"\nerror overlay (the page's request threw; the test's own failure follows from it):",
		);
		for (const entry of this.found.values()) console.log(entry);
	}
}
