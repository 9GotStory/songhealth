// The plan of scripts/capture-screenshots.mjs, without a browser: each target as the screenshots it
// takes, and the files another source already took into the folder (#346 retro: two fixture
// modules named a capture health-service-inactive, and the second overwrote the first in one
// folder). tests/node/capture-plan.test.ts reads it. `sendForm` alone works on a page: the capture
// and the contrast scripts send a named form with it (#711).

import type { Page } from "@playwright/test";

const WIDTHS = [
	{ name: "desktop", viewport: { width: 1440, height: 900 } },
	{ name: "375", viewport: { width: 375, height: 812 } },
	{ name: "320", viewport: { width: 320, height: 640 } },
];

/**
 * A form to fill and send before a capture: each field's selector and value, the radio to check by
 * its name, and the submit button's name. A state only a POST reaches is captured this way, on the
 * runtime's origin, so the page loads its web font, which a saved page opened from file:// does
 * not (#513 retro).
 */
export type FormFilling = {
	radio?: string;
	fields: [selector: string, value: string][];
	submit: string;
};

/**
 * The fillings a target names after its path with "~name". The Feedback page's complete form
 * answers the sent state on the development runtime and the failed one on a server with no
 * Feedback transport, such as scripts/production-image-check.sh's.
 */
export const FORM_FILLINGS: Record<string, FormFilling> = {
	"feedback-refused": {
		fields: [
			["#feedback-details", "   "],
			["#feedback-email", "ไม่ใช่อีเมล"],
		],
		submit: "ส่งเรื่อง",
	},
	"feedback-complete": {
		radio: "เสนอแนะ",
		fields: [
			["#feedback-details", "[ตัวอย่าง] ข้อความทดสอบสำหรับภาพหลักฐาน"],
			["#feedback-name", "ผู้ทดสอบ ตัวอย่าง"],
			["#feedback-telephone", "080-000-0000"],
			["#feedback-email", "tester@example.invalid"],
		],
		submit: "ส่งเรื่อง",
	},
};

/** The filling of a "~name", refused with the names there are when there is none of it. */
export function formFilling(name: string): FormFilling {
	const form = FORM_FILLINGS[name];
	if (form === undefined) {
		throw new Error(
			`capture-plan: no form filling named ${name}; there are ${Object.keys(FORM_FILLINGS).join(", ")}`,
		);
	}
	return form;
}

/** Fill `form` on the page as it is, send it and wait for the answer. */
export async function sendForm(page: Page, form: FormFilling): Promise<void> {
	if (form.radio !== undefined) {
		await page.getByRole("radio", { name: form.radio, exact: true }).check();
	}
	for (const [selector, value] of form.fields) await page.locator(selector).fill(value);
	await page.getByRole("button", { name: form.submit, exact: true }).click();
	await page.waitForLoadState("load");
}

/** A file-name stem for a path: "/" is "home", "/news/x" is "news-x". Thai letters stay. */
export function stem(path: string): string {
	const trimmed = path.replace(/^\/+|\/+$/g, "").replace(/[^\p{L}\p{M}\p{N}]+/gu, "-");
	return trimmed === "" ? "home" : trimmed;
}

/**
 * A target as its file-name base, its path, the one width and element it names, if any, and the
 * text of what to click first, if any: "name=/path" names it, a bare "/path" names itself,
 * "~filling" follows the path, then "@width>selector", with ":200%" after the width for a text size
 * of 200 %, and "!text" ends the target.
 */
function parseTarget(target: string) {
	const split = target.startsWith("/") ? -1 : target.indexOf("=");
	const name = split === -1 ? undefined : target.slice(0, split);
	const unnamed = split === -1 ? target : target.slice(split + 1);
	const bang = unnamed.indexOf("!");
	const rest = bang === -1 ? unnamed : unnamed.slice(0, bang);
	const one = /^(?<path>.*?)@(?<width>\d+)(?<large>:200%)?(?:>(?<selector>.+))?$/.exec(
		rest,
	)?.groups;
	const large = one?.large !== undefined;
	const [path = "", filling] = (one?.path ?? rest).split("~", 2);
	const form = filling === undefined ? undefined : formFilling(filling);
	return {
		filled: filling === undefined ? "" : `~${filling}`,
		form,
		base: name ?? (one ? `${stem(path)}-${large ? "large-" : ""}${one.width}` : stem(path)),
		path,
		width: one === undefined ? undefined : Number(one.width),
		large,
		selector: one?.selector,
		click: bang === -1 ? undefined : unnamed.slice(bang + 1),
	};
}

/** A file a shot writes, with its target as captures.txt records it. */
type Written = { file: string; target: string };

/** A screenshot to take: the page to open and how, and the file it writes. */
export type Shot = Written & {
	path: string;
	viewport: { width: number; height: number };
	/** Whether the visitor's text size is 200 %. */
	large: boolean;
	selector?: string | undefined;
	click?: string | undefined;
	/** The form to fill and send before the capture. */
	form?: FormFilling | undefined;
	/** The same page with the menu open, at the first target's mobile widths. */
	menu?: Written | undefined;
};

/**
 * Each screenshot the targets take, in order: its file name, its target as captures.txt records
 * it, the page to open and how. A target at one width is one screenshot, full-page or a close-up of
 * its selector's element; any other is one at each of the three widths, and the first target, at
 * the mobile widths, also takes `menu`, the same page with the menu open.
 */
export function planShots(targets: string[]): Shot[] {
	return targets
		.map(parseTarget)
		.flatMap(({ base, path, width, large, selector, click, filled, form }, index) => {
			const clicked = click === undefined ? "" : `!${click}`;
			if (width !== undefined) {
				const closeUp = selector === undefined ? "" : `>${selector}`;
				return [
					{
						file: `${base}.png`,
						target: `${path}${filled}@${width}${large ? ":200%" : ""}${closeUp}${clicked}`,
						path,
						viewport: { width, height: 900 },
						large,
						selector,
						click,
						form,
					},
				];
			}
			return WIDTHS.map(({ name, viewport }): Shot => {
				const target = `${path}${filled}@${viewport.width}${clicked}`;
				const menu =
					index === 0 && name !== "desktop"
						? { file: `${base}-${name}-menu.png`, target: `${target} menu open` }
						: undefined;
				return { file: `${base}-${name}.png`, target, path, viewport, large, click, form, menu };
			});
		});
}

/**
 * Each file the shots would write that `takenBy` (captured-by.txt's lines, file to source) gives to
 * another source than `source`, with that source. The source, not the path, tells the runs apart:
 * a synthetic page's slug is new on each run, so the same fixtures taken again have new paths, and
 * two modules' pages of the same kind have paths alike. A file no source took, such as a before
 * image copied in, is free.
 */
export function clashes(
	shots: Shot[],
	takenBy: Map<string, string>,
	source: string,
): { file: string; takenBy: string }[] {
	return shots
		.flatMap((shot): Written[] => (shot.menu ? [shot, shot.menu] : [shot]))
		.flatMap(({ file }) => {
			const other = takenBy.get(file);
			return other === undefined || other === source ? [] : [{ file, takenBy: other }];
		});
}

/**
 * scripts/capture-with-fixtures.ts's captures under `--only <prefix>`: those whose name starts with
 * it, such as one fixture page of a module that makes a whole list, for a close-up its other pages
 * do not hold (#346 retro: a selector the list pages lack failed the run). Every capture without a
 * prefix; a prefix no name starts with stops the run, naming the names there are.
 */
export function onlyNamed<Capture extends string | { name: string }>(
	captures: Capture[],
	prefix: string | undefined,
): Capture[] {
	if (prefix === undefined) return captures;
	const named = captures.filter(
		(page): page is Exclude<Capture, string> => typeof page !== "string",
	);
	const kept = named.filter(({ name }) => name.startsWith(prefix));
	if (kept.length === 0) {
		const names = named.map(({ name }) => name).join(", ");
		throw new Error(`no capture's name starts with ${prefix}: ${names}`);
	}
	return kept;
}
