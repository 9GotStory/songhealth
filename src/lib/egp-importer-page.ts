// The Admin's page "ประกาศจาก e-GP" (Feature 020 #684, #685; spec #680 "Runs"; `05` §3.3; #685
// comment 8079100629, answer 3, item 7): whether the importer is paused, when its weekly run
// starts next, the state of the last run, what it found and wrote, the last error, and the form
// that asks for a run by hand. The pause switch itself is the plugin's one setting, which EmDash
// shows in its own settings form. The plugin (src/plugins/egp-importer.ts) answers the Admin with
// these blocks, which EmDash draws in its own look (Block Kit, @emdash-cms/blocks 1.1.0
// dist/validation-CX9LT920.d.ts `Block`). The module has no runtime
// import but its neighbours', so node:test reads every state of the page.

import {
	CLOSES_AT,
	MOST_DAYS,
	OPENS_AT,
	feedRequests,
	isFeedClosed,
	type Importer,
	type Run,
} from "./egp-run.ts";
import { formatThaiDate, formatThaiDateTime } from "./thai-date.ts";

/** The path of the page under the plugin's own, and the name its link shows in the sidebar. */
export const IMPORTER_PAGE = { path: "/egp", label: "ประกาศจาก e-GP" } as const;

/** The form's name for its submission, which the plugin's route reads. */
export const FETCH_ACTION = "fetch";

interface DateInput {
	type: "date_input";
	action_id: "from" | "to";
	label: string;
	initial_value?: string;
}

/** The blocks the page is made of, of those `Block` names. */
type Block =
	| { type: "header" | "section"; text: string }
	| { type: "divider" }
	| { type: "fields"; fields: Array<{ label: string; value: string }> }
	| {
			type: "banner";
			variant: "default" | "alert" | "error";
			title: string;
			description: string;
	  }
	| { type: "form"; fields: DateInput[]; submit: { label: string; action_id: string } };

/** A request for a run that was refused: why, and the days it named. */
export interface RefusedRequest {
	refusal: string;
	from?: unknown;
	to?: unknown;
}

/**
 * The importer's one setting, the pause switch, as EmDash's settings form shows it to the
 * Administrator: a switch with its name and this description beside it
 * (@emdash-cms/admin/dist/index.js SettingFieldInput). The form shows the default, on, until it
 * is first saved (emdash 1.1.0 src/api/handlers/plugin-settings.ts buildSettingsResponse), which
 * is what the importer reads of a switch that keeps nothing (./egp-run.ts isPausedBy).
 */
export const IMPORTER_SETTINGS = {
	paused: {
		type: "boolean",
		label: "หยุดดึงจาก e-GP ชั่วคราว",
		description: "เมื่อเปิด รอบประจำสัปดาห์และการดึงเองจะไม่ทำงาน ประกาศที่มีอยู่ยังแสดงตามเดิม",
		default: true,
	},
} as const;

const KIND_WORDS: Record<Run["kind"], string> = { manual: "ดึงเอง", weekly: "ประจำสัปดาห์" };

/** Whether a run waits, at `now`, after a refusal or a failure. */
const isStopped = ({ waitUntil }: Run, now: Date): boolean =>
	waitUntil !== undefined && now < new Date(waitUntil);

function stateOf(run: Run, now: Date): string {
	if (run.finishedAt !== undefined) return "เสร็จแล้ว";
	if (run.droppedAt !== undefined) return "ยกเลิกเมื่อหยุดการดึง";
	if (isStopped(run, now)) return `สะดุด จะดึงต่อเอง ${formatThaiDateTime(run.waitUntil!)}`;
	return isFeedClosed(now) ? `รอเวลา ${OPENS_AT} น.` : "กำลังดึง";
}

/**
 * The account of the importer and its last run: a label and a value each. Paused, the state says
 * so over the run's own, and no weekly run is to come.
 */
function accountOf(
	{ run, paused, nextWeekly }: Importer,
	now: Date,
): Array<{ label: string; value: string }> {
	const state = run === null ? "ยังไม่เคยดึง" : stateOf(run, now);
	const values: Array<[string, string]> = [
		["สถานะ", paused ? "หยุดไว้" : state],
		["รอบประจำสัปดาห์ถัดไป", paused ? "-" : formatThaiDateTime(nextWeekly)],
		...(run === null ? [] : runAccount(run)),
	];
	return values.map(([label, value]) => ({ label, value }));
}

/** What a run was asked and what it did. */
function runAccount(run: Run): Array<[string, string]> {
	const did = Object.values(run.written);
	const first = formatThaiDate(run.from);
	return [
		["รอบล่าสุด", KIND_WORDS[run.kind]],
		["ช่วงวันที่", run.from === run.to ? first : `${first} ถึง ${formatThaiDate(run.to)}`],
		["ความคืบหน้า", `อ่านฟีดแล้ว ${run.next} จาก ${feedRequests(run)} ครั้ง`],
		["เริ่ม", formatThaiDateTime(run.startedAt)],
		["เสร็จ", run.finishedAt === undefined ? "-" : formatThaiDateTime(run.finishedAt)],
		["ประกาศที่พบ", String(run.notices)],
		["ข้ามไป", String(run.skipped)],
		["สร้างใหม่", String(did.filter((what) => what === "created").length)],
		["ปรับปรุง", String(did.filter((what) => what === "rewritten").length)],
	];
}

/** What the page shows of the importer and its last run, or of none. */
function runBlocks(importer: Importer, now: Date): Block[] {
	const { run, paused } = importer;
	const blocks: Block[] = [{ type: "fields", fields: accountOf(importer, now) }];
	if (run === null) return blocks;
	const goesOn = !paused && run.finishedAt === undefined && run.droppedAt === undefined;
	if (goesOn) {
		blocks.push({
			type: "section",
			text: "ระบบดึงต่อเองจนเสร็จ ไม่ต้องเปิดหน้านี้ค้างไว้ โหลดหน้านี้ใหม่เพื่อดูความคืบหน้า",
		});
	}
	if (run.error !== undefined) {
		blocks.push({
			type: "banner",
			variant: goesOn && isStopped(run, now) ? "alert" : "default",
			title: "ข้อผิดพลาดล่าสุด",
			description: `${run.error.message} (${formatThaiDateTime(run.error.at)})`,
		});
	}
	return blocks;
}

/** What the Admin says for a moment once a run is started at `now`. */
export const startedMessage = (now: Date): string =>
	isFeedClosed(now)
		? `รับคำสั่งแล้ว จะเริ่มดึงเวลา ${OPENS_AT} น.`
		: "รับคำสั่งแล้ว จะเริ่มดึงภายใน 1 นาที";

/** A day the form is filled with again, when it is one. */
const picked = (day: unknown): { initial_value?: string } =>
	typeof day === "string" && day !== "" ? { initial_value: day } : {};

/** The page's blocks at `now`, after a request for a run was refused when `refused` is given. */
export function importerPage(importer: Importer, now: Date, refused?: RefusedRequest): Block[] {
	return [
		{ type: "header", text: IMPORTER_PAGE.label },
		{
			type: "section",
			text: "เว็บไซต์อ่านประกาศจัดซื้อจัดจ้างของสำนักงานจากระบบ e-GP แล้วเผยแพร่ในหน้าประกาศ",
		},
		...(importer.paused
			? [
					{
						type: "banner",
						variant: "alert",
						title: "หยุดดึงชั่วคราว",
						description: "ผู้ดูแลระบบปิดการดึงจาก e-GP ไว้ ประกาศที่มีอยู่ยังแสดงตามเดิม",
					} as const,
				]
			: []),
		...runBlocks(importer, now),
		{ type: "divider" },
		{ type: "header", text: "ดึงเองตามช่วงวันที่" },
		{
			type: "section",
			text: `เลือกได้ไม่เกิน ${MOST_DAYS} วันต่อครั้ง ถ้าสั่งในช่วง ${CLOSES_AT}-${OPENS_AT} น. ที่ปิดการดึง ระบบจะเริ่มดึงเวลา ${OPENS_AT} น. ของวันเดียวกัน`,
		},
		...(refused === undefined
			? []
			: [
					{
						type: "banner",
						variant: "error",
						title: "ยังไม่ได้เริ่มดึง",
						description: refused.refusal,
					} as const,
				]),
		{
			type: "form",
			fields: [
				{
					type: "date_input",
					action_id: "from",
					label: "ตั้งแต่วันที่",
					...picked(refused?.from),
				},
				{ type: "date_input", action_id: "to", label: "ถึงวันที่", ...picked(refused?.to) },
			],
			submit: { label: "ดึงจาก e-GP", action_id: FETCH_ACTION },
		},
	];
}
