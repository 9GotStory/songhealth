// Every short sequence of what staff and the importer do to one e-GP Announcement, with one thing
// going wrong inside it, held against `02` §6 "Hidden" (#721 retro: the cases of
// egp-importer-writes.test.ts were written from the ticket's five, and a search of this kind in
// the review found the state that then went to the Product Owner).
//
// - A sequence is one to three actions on an entry the importer has published.
// - What goes wrong is one call of the importer's that fails, or one save by staff of the tick
//   that lands just before a call, its own step run at once or after the action.
// - The entry is read after the last action, which nothing disturbs: a ticked entry is off the
//   site, one that was Hidden is back on it once its tick is off, and an import leaves no other
//   entry off the site.
//
// One family breaks that and stays as it is, on the Product Owner's word (#721 comments 8069133214
// and 8070938690): where the importer's record never came to say Hidden while the tick was on,
// since the step after the tick-on save failed before it wrote the mark, or the tick was off again
// before that step read the entry. A change that adds to the family, or ends it, fails here and is
// a question for the Product Owner.

import assert from "node:assert/strict";
import { it } from "node:test";

import { followHiddenTick, importNotices } from "../../src/lib/egp-importer-writes.ts";
import { type Operation, type StandIn, standIn } from "./egp-importer.helpers.ts";
import { winnerNotice } from "./egp-notices.helpers.ts";

const RESULT = "egp-99010000001-result";
const LONGEST = 3;

/** The family that stays as it is: what goes wrong, and in which action. */
const LEFT_AS_IT_IS = [
	"tick on: content.getVersioned fails",
	"tick on: content.getVersioned meets a tick-off save, its step after",
	"tick on: content.getVersioned meets a tick-off save, its step at once",
	"tick on: entries.put fails",
	"tick on: entries.query fails",
	"tick on: entries.query meets a tick-off save, its step after",
	"tick on: entries.query meets a tick-off save, its step at once",
];

const step = (world: StandIn) => followHiddenTick(world.access, world.event(RESULT));

/** What staff do in each action, and what the importer then runs, if anything. */
const ACTIONS = {
	"tick on": {
		staff: (world: StandIn) => world.staff.save(RESULT, { hidden: true }),
		importer: step,
	},
	"tick off": {
		staff: (world: StandIn) => world.staff.save(RESULT, { hidden: false }),
		importer: step,
	},
	save: {
		staff: (world: StandIn) => world.staff.save(RESULT, { title: "ชื่อที่เจ้าหน้าที่แก้เอง" }),
		importer: step,
	},
	publish: { staff: (world: StandIn) => world.staff.publish(RESULT), importer: step },
	unpublish: { staff: (world: StandIn) => world.staff.unpublish(RESULT), importer: undefined },
	import: {
		staff: () => undefined,
		importer: (world: StandIn) => importNotices(world.access, [winnerNotice()]),
	},
};
type Action = keyof typeof ACTIONS;
const NAMES = Object.keys(ACTIONS) as Action[];

/** What can go wrong at one call of an action. */
const WRONGS = [
	{ name: "fails" },
	{ name: "meets a tick-on save, its step at once", hidden: true, atOnce: true },
	{ name: "meets a tick-on save, its step after", hidden: true, atOnce: false },
	{ name: "meets a tick-off save, its step at once", hidden: false, atOnce: true },
	{ name: "meets a tick-off save, its step after", hidden: false, atOnce: false },
] as const;

interface Disturbance {
	/** The action's place in the sequence, and the call's among the action's calls. */
	at: number;
	operation: Operation;
	nth: number;
	wrong: (typeof WRONGS)[number];
}

/** An entry's standing towards the tick, followed through a sequence. */
interface Standing {
	/** The tick was on since the entry was last on the site with its tick off. */
	wasHidden: boolean;
	/** The importer's record said Hidden at some time since then. */
	marked: boolean;
}

/** Run `sequence` from a published entry, and say what the last action leaves against `02` §6. */
async function run(sequence: Action[], disturbance?: Disturbance) {
	const world = standIn();
	await importNotices(world.access, [winnerNotice()]);
	const standing: Standing = { wasHidden: false, marked: false };
	const calls: Operation[][] = [];
	const shown = () => world.site(RESULT) !== undefined;
	const ticked = () => world.entry(RESULT).draft.hidden === true;
	const follow = (): void => {
		if (ticked()) standing.wasHidden = true;
		else if (shown()) Object.assign(standing, { wasHidden: false, marked: false });
		if (standing.wasHidden && world.record(RESULT)?.hidden) standing.marked = true;
	};

	for (const [index, name] of sequence.entries()) {
		const { staff, importer } = ACTIONS[name];
		staff(world);
		follow();
		const start = world.calls.length;
		if (importer && disturbance?.at === index) {
			const { operation, nth, wrong } = disturbance;
			if ("hidden" in wrong) {
				world.before(operation, nth, async () => {
					world.staff.save(RESULT, { hidden: wrong.hidden });
					follow();
					// EmDash may refuse the save's step or the action it met: the next action asks again.
					if (wrong.atOnce) await step(world).catch(() => undefined);
					follow();
				});
			} else {
				world.fail(operation, nth);
			}
			await importer(world).catch(() => undefined);
			follow();
			if ("hidden" in wrong && !wrong.atOnce) await step(world).catch(() => undefined);
		} else {
			await importer?.(world);
		}
		calls.push(world.calls.slice(start));
		if (index < sequence.length - 1) follow();
	}

	const broken = ticked()
		? shown()
		: !shown() && (standing.wasHidden || sequence.at(-1) === "import");
	return { calls, broken, marked: standing.marked };
}

/** Every sequence of `length` actions. */
const sequencesOf = (length: number): Action[][] =>
	length === 0
		? [[]]
		: sequencesOf(length - 1).flatMap((start) => NAMES.map((name) => [...start, name]));

it("leaves an e-GP Announcement as its tick says after every sequence of three actions with one failed call or one save landing inside it, but where its record never said Hidden", async () => {
	const wrong: string[] = [];
	const neverMarked = new Set<string>();
	let runs = 0;

	for (let length = 1; length <= LONGEST; length += 1) {
		for (const sequence of sequencesOf(length)) {
			if (sequence.at(-1) === "unpublish") continue;
			const plain = await run(sequence);
			runs += 1;
			if (plain.broken) wrong.push(sequence.join(", "));

			for (const [at, calls] of plain.calls.slice(0, -1).entries()) {
				for (const [index, operation] of calls.entries()) {
					const nth = calls.slice(0, index + 1).filter((call) => call === operation).length;
					for (const kind of WRONGS) {
						const { broken, marked } = await run(sequence, { at, operation, nth, wrong: kind });
						runs += 1;
						if (!broken) continue;
						if (marked) wrong.push(`${sequence.join(", ")}: ${at + 1}'s ${operation} ${kind.name}`);
						else neverMarked.add(`${sequence[at]}: ${operation} ${kind.name}`);
					}
				}
			}
		}
	}

	assert.ok(runs > 1000, `${runs} runs`);
	assert.deepEqual(wrong, []);
	assert.deepEqual([...neverMarked].sort(), LEFT_AS_IT_IS);
});
