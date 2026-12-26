import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	copies,
	limitAfter,
	outputFile,
	parseMutants,
	UNCHANGED,
	verdict,
} from "../../scripts/mutants/plan.ts";

const MODULE = {
	path: "scripts/sum/plan.ts",
	text: "export const add = (a: number, b: number) => a + b;\nexport const twice = (a: number) => a + a;\n",
};
const TEST = {
	path: "tests/node/sum.test.ts",
	text: 'import { add } from "../../scripts/sum/plan.ts";\nimport { other } from "../../scripts/sum/other.ts";\n',
};

describe("the mutants of a module (#631 retro)", () => {
	it("reads a list of names, each with the text to find and the text to put", () => {
		assert.deepEqual(parseMutants('{"add-takes-away": ["a + b", "a - b"]}'), [
			{ name: "add-takes-away", from: "a + b", to: "a - b" },
		]);
	});

	it("refuses a list that is not an object of pairs, a name that would not make a file name, and a pair that changes nothing", () => {
		for (const [json, error] of [
			["{", "the list is not JSON"],
			['[["a", "b"]]', "the list is not an object of names"],
			['{"../up": ["a", "b"]}', '"../up" is not a name of small letters, digits and hyphens'],
			['{"none": ["a", "b"]}', '"none" is not a name of small letters, digits and hyphens'],
			['{"one": ["a"]}', '"one" is not a pair of texts'],
			['{"one": ["a", 2]}', '"one" is not a pair of texts'],
			['{"same": ["a", "a"]}', '"same" changes nothing'],
			['{"empty": ["", "a"]}', '"empty" changes nothing'],
		] as const) {
			assert.deepEqual(parseMutants(json), { error }, json);
		}
	});

	it("makes the unchanged copy first, then a copy a mutant, each beside its original with the test's import pointed at it", () => {
		const made = copies(MODULE, TEST, [{ name: "add-takes-away", from: "a + b", to: "a - b" }]);
		assert.ok(!("error" in made));
		assert.deepEqual(
			made.map(({ name, module, test }) => [name, module.path, test.path]),
			[
				[UNCHANGED, "scripts/sum/mut-none.ts", "tests/node/mut-none.test.ts"],
				[
					"add-takes-away",
					"scripts/sum/mut-add-takes-away.ts",
					"tests/node/mut-add-takes-away.test.ts",
				],
			],
		);
		assert.equal(made[0]?.module.text, MODULE.text);
		assert.equal(
			made[1]?.module.text,
			"export const add = (a: number, b: number) => a - b;\nexport const twice = (a: number) => a + a;\n",
		);
		// The module's import moves to the copy; another file's import stays.
		assert.equal(
			made[1]?.test.text,
			'import { add } from "../../scripts/sum/mut-add-takes-away.ts";\nimport { other } from "../../scripts/sum/other.ts";\n',
		);
	});

	it("puts the replacement as written, its dollar signs too", () => {
		const made = copies(MODULE, TEST, [{ name: "dollars", from: "a + b", to: "`$&${a}$1`" }]);
		assert.ok(!("error" in made));
		assert.ok(made[1]?.module.text.includes("=> `$&${a}$1`;"));
	});

	it("refuses a text the module holds twice or not at all, and a test that does not import the module", () => {
		assert.deepEqual(
			copies(MODULE, TEST, [{ name: "twice", from: "a: number", to: "a: string" }]),
			{
				error: '"twice": scripts/sum/plan.ts holds its text 2 times, not once',
			},
		);
		assert.deepEqual(copies(MODULE, TEST, [{ name: "gone", from: "a * b", to: "a - b" }]), {
			error: '"gone": scripts/sum/plan.ts holds its text 0 times, not once',
		});
		assert.deepEqual(copies(MODULE, { path: "tests/node/sum.test.ts", text: "" }, []), {
			error: 'tests/node/sum.test.ts does not import "../../scripts/sum/plan.ts"',
		});
	});

	it("names a module beside its test with ./", () => {
		const beside = copies(
			{ path: "tests/node/sum.ts", text: "a + b" },
			{ path: "tests/node/sum.test.ts", text: 'import "./sum.ts";' },
			[],
		);
		assert.ok(!("error" in beside));
		assert.equal(beside[0]?.test.text, 'import "./mut-none.ts";');
	});

	it("reaches a module through the file the test names, with a copy of that file for each mutant (#687 retro)", () => {
		const command = {
			path: "scripts/sum.ts",
			text: 'import { add } from "./sum/plan.ts";\nimport { other } from "./sum/other.ts";\n',
		};
		const test = {
			path: "tests/node/sum-command.test.ts",
			text: 'import { twice } from "../../scripts/sum/plan.ts";\nnew URL("../../scripts/sum.ts", import.meta.url);\n',
		};
		const made = copies(
			MODULE,
			test,
			[{ name: "add-takes-away", from: "a + b", to: "a - b" }],
			command,
		);
		assert.ok(!("error" in made));
		assert.deepEqual(
			made.map(({ through }) => through),
			["none", "add-takes-away"].map((name) => ({
				path: `scripts/mut-${name}.through.ts`,
				text: `import { add } from "./sum/mut-${name}.ts";\nimport { other } from "./sum/other.ts";\n`,
			})),
		);
		// The test starts the copy of the command, and what it imports of the module itself stays.
		assert.equal(
			made[1]?.test.text,
			'import { twice } from "../../scripts/sum/plan.ts";\nnew URL("../../scripts/mut-add-takes-away.through.ts", import.meta.url);\n',
		);
		// Without that file no copy of one is made.
		const direct = copies(MODULE, TEST, []);
		assert.ok(!("error" in direct));
		assert.equal(direct[0]?.through, undefined);
	});

	it("refuses a file between them that does not import the module, and a test that does not name that file", () => {
		const command = { path: "scripts/sum.ts", text: 'import "./sum/plan.ts";' };
		assert.deepEqual(copies(MODULE, TEST, [], { ...command, text: "" }), {
			error: 'scripts/sum.ts does not import "./sum/plan.ts"',
		});
		assert.deepEqual(copies(MODULE, TEST, [], command), {
			error: 'tests/node/sum.test.ts does not import "../../scripts/sum.ts"',
		});
	});

	it("gives a mutant's run a minute more than four times the unchanged copy's", () => {
		assert.equal(limitAfter(0), 60_000);
		assert.equal(limitAfter(40_000), 220_000);
	});

	it("wants the unchanged copy to pass and each mutant's run to fail, and names the first case that failed", () => {
		const failing =
			"▶ sums\n  ✖ adds two numbers (0.5ms)\n  ✖ adds two numbers (0.5ms)\n  ✖ adds three (1ms)\n✖ sums (2ms)\n";
		assert.deepEqual(verdict(UNCHANGED, { status: 0, output: "" }), {
			line: "none: passes",
			wanted: true,
		});
		assert.deepEqual(verdict(UNCHANGED, { status: 1, output: failing }), {
			line: "none: FAILS, before any mutant",
			wanted: false,
		});
		assert.deepEqual(verdict("add-takes-away", { status: 1, output: failing }), {
			line: "add-takes-away: caught, 2 failed: adds two numbers",
			wanted: true,
		});
		assert.deepEqual(verdict("add-takes-away", { status: 0, output: "" }), {
			line: "add-takes-away: PASSES",
			wanted: false,
		});
		// A run ended at its time limit says so: a mutant that hangs its test is caught, and the
		// unchanged copy has shown nothing.
		assert.deepEqual(verdict("loops", { status: null, output: "", limitMs: 60_000 }), {
			line: "loops: caught, ended at its limit of 60 s, 0 failed: no case named",
			wanted: true,
		});
		assert.deepEqual(verdict(UNCHANGED, { status: null, output: "", limitMs: 300_000 }), {
			line: "none: ended at its limit of 300 s, before any mutant",
			wanted: false,
		});
		// One that could not start has no status either.
		assert.deepEqual(verdict(UNCHANGED, { status: null, output: "spawn node ENOENT\n" }), {
			line: "none: FAILS, before any mutant",
			wanted: false,
		});
	});

	it("names each copy's output file by the mutant", () => {
		assert.equal(
			outputFile(".tmp/631/runs", "add-takes-away"),
			".tmp/631/runs/mutant-add-takes-away.txt",
		);
	});
});
