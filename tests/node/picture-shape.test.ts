// When a picture is portrait (Feature 021 #696; spec #692 "Shared pieces", Titles): when it is
// higher than it is wide, so a card shows it whole in place of filling its frame.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isPortrait } from "../../src/lib/picture-shape.ts";

describe("a portrait picture", () => {
	it("is higher than it is wide, by one pixel too", () => {
		assert.equal(isPortrait({ width: 600, height: 848 }), true);
		assert.equal(isPortrait({ width: 1000, height: 1001 }), true);
	});

	it("is not a square one, nor one wider than it is high, by one pixel too", () => {
		assert.equal(isPortrait({ width: 1000, height: 1000 }), false);
		assert.equal(isPortrait({ width: 1001, height: 1000 }), false);
		assert.equal(isPortrait({ width: 1200, height: 750 }), false);
	});

	it("is not one whose size is not known, in whole or in part", () => {
		assert.equal(isPortrait({}), false);
		assert.equal(isPortrait({ height: 848 }), false);
		assert.equal(isPortrait({ width: 600 }), false);
		assert.equal(isPortrait({ width: 0, height: 848 }), false);
	});
});
