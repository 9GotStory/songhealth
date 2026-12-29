// Whether a posted issue comment's body is the file it was posted from (#421 retro item 3: a
// read-back by hand twice met a trailing empty line, and once the log said the body matched):
// scripts/comment-readback/plan.ts, which scripts/comment-readback.ts feeds the body GitHub holds.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { citation, compareBodies } from "../../scripts/comment-readback/plan.ts";

// #701 retro: four citations gave the day before the comment's.
describe("citation", () => {
	const comment = (created_at: string) => ({
		created_at,
		html_url: "https://github.com/9GotStory/songhealth/issues/701#issuecomment-8169369954",
	});

	it("names the comment's day in Thailand, its issue and its number", () => {
		assert.equal(citation(comment("2026-12-29T00:37:51Z")), "2026-12-29: #701 comment 8169369954");
		assert.equal(citation(comment("2026-12-28T16:59:59Z")), "2026-12-28: #701 comment 8169369954");
		assert.equal(citation(comment("2026-12-28T17:00:00Z")), "2026-12-29: #701 comment 8169369954");
	});

	it("takes a pull request's comment too", () => {
		const html_url = "https://github.com/9GotStory/songhealth/pull/752#issuecomment-1";
		assert.equal(
			citation({ created_at: "2026-12-29T00:00:00Z", html_url }),
			"2026-12-29: #752 comment 1",
		);
	});
});

const file = "## Hand-off\n\nThe evidence set.\n\n- a\n- b\n";

describe("compareBodies", () => {
	it("matches a body that differs from the file only in white space at its end", () => {
		assert.equal(compareBodies("## Hand-off\n\nThe evidence set.\n\n- a\n- b", file), "matches");
		assert.equal(compareBodies(`${file}\n\n`, file), "matches");
	});

	it("matches a body GitHub holds with CRLF line ends", () => {
		assert.equal(compareBodies(file.replaceAll("\n", "\r\n"), file), "matches");
	});

	it("names the first line that differs, with both sides", () => {
		assert.equal(
			compareBodies("## Hand-off\n\nThe evidence sets.\n\n- a\n- b", file),
			'differs at line 3: posted "The evidence sets."  |  file "The evidence set."',
		);
	});

	it("says which side ends first", () => {
		assert.equal(
			compareBodies("## Hand-off\n\nThe evidence set.", file),
			'differs at line 4: posted (ended)  |  file ""',
		);
	});
});
