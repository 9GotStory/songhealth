// The Feedback page's behaviour (Feature 018 #513; spec #512 "Implementation Decisions",
// "Mechanism" and "Testing Decisions"; ADR 0010).
//
// - A submission is validated: the type is one of the four, the details are required and hold at
//   most 3,000 characters, the email is empty or an address. A refused submission names each
//   refused field with its message (Product Owner, #513 comment 7557846433, item 2) and keeps
//   every value the person typed.
// - A valid submission gets a Reference number `SH-XXXX-XXXX` from a cryptographic source, with no
//   O, 0, I or 1; its plain-text email goes out first, and the number shows only once the email
//   has gone. A sender that fails, or none at all, answers "failed": no number, every value kept.
// - The email's subject is `[เว็บไซต์] <type> <Reference number>`; its body holds the number, the
//   type, the time received in Thai time, the details, and the name, telephone and email only
//   where given. Nothing the sender typed reaches a header, and the log never holds it.
// - The limits (#514; Product Owner, #514 comment 7574802648): a filled honeypot answers "sent"
//   with a Reference number and sends nothing; a post whose Origin is not the site's own (the
//   request's or the configured public one), or that has none, answers "failed"; past the hourly
//   cap (20, or FEEDBACK_HOURLY_CAP) of the last 60 minutes the form answers "failed", and a full
//   cap logs one line while it stays full. The limits keep send times alone.

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";

import { parseObject } from "./json.helpers.ts";
import { inspect } from "node:util";

import nodemailer from "nodemailer";

import {
	DETAILS_MAX_LENGTH,
	FEEDBACK_TYPES,
	type FeedbackMail,
	type FeedbackCap,
	type FeedbackOutcome,
	feedbackCap,
	feedbackSender,
	failedSentence,
	REFERENCE_NUMBER_ALPHABET,
	referenceNumber,
	submitFeedback,
} from "../../src/lib/feedback.ts";

/** A form as the page posts it: every field present, the optional ones empty. */
function form(fields: Record<string, string> = {}): FormData {
	const data = new FormData();
	for (const [key, value] of Object.entries({
		type: "service",
		details: "รายละเอียดสังเคราะห์ของเรื่อง",
		name: "",
		telephone: "",
		email: "",
		...fields,
	})) {
		data.set(key, value);
	}
	return data;
}

const RECEIVED_AT = new Date("2026-12-09T07:05:00Z"); // 14:05 in Bangkok

/** The site's public origin and the application's own behind the proxy (#514). */
const PUBLIC_ORIGIN = "https://songhealth.example";
const INTERNAL_ORIGIN = "http://127.0.0.1:4321";

interface Limits {
	/** The post's Origin header; the public origin unless given, null for none. */
	origin?: string | null;
	ownOrigins?: readonly (string | undefined)[];
	/** The cap the submission counts against; a new one, as after a restart, unless given. */
	cap?: FeedbackCap;
	at?: Date;
}

/**
 * A submission with a sender that records each email, at a fixed time unless given, from a fixed
 * source, posted from the site's public origin.
 */
async function submit(
	fields: Record<string, string> = {},
	send: ((mail: FeedbackMail) => Promise<unknown>) | null = () => Promise.resolve(undefined),
	limits: Limits = {},
) {
	const mails: FeedbackMail[] = [];
	const logged: string[] = [];
	const outcome = await submitFeedback(form(fields), {
		send:
			send === null
				? undefined
				: async (mail) => {
						mails.push(mail);
						return send(mail);
					},
		now: () => limits.at ?? RECEIVED_AT,
		randomBytes: (size) => new Uint8Array(size).map((_, index) => index * 37),
		log: (line) => logged.push(line),
		origin: limits.origin === undefined ? PUBLIC_ORIGIN : limits.origin,
		ownOrigins: limits.ownOrigins ?? [INTERNAL_ORIGIN, PUBLIC_ORIGIN],
		cap: limits.cap ?? feedbackCap({}),
	});
	return { outcome, mails, logged };
}

const refusalsOf = (outcome: FeedbackOutcome) =>
	outcome.state === "refused" ? outcome.refusals : undefined;

describe("validating a Feedback", () => {
	it("offers the four types in the page's order", () => {
		assert.deepEqual(
			FEEDBACK_TYPES.map(({ value, label }) => [value, label]),
			[
				["service", "ร้องเรียนการให้บริการ"],
				["corruption", "ร้องเรียนการทุจริต"],
				["compliment", "ชมเชย"],
				["suggestion", "เสนอแนะ"],
			],
		);
	});

	it("accepts each type, details of exactly 3,000 characters and no contact at all", async () => {
		for (const { value } of FEEDBACK_TYPES) {
			assert.equal((await submit({ type: value })).outcome.state, "sent", value);
		}
		assert.equal(DETAILS_MAX_LENGTH, 3000);
		assert.equal((await submit({ details: "ก".repeat(3000) })).outcome.state, "sent");
	});

	it("counts a line break the browser posts as CR LF as one character, as the field's maxlength does", async () => {
		const details = `${"ก".repeat(1499)}\r\n${"ข".repeat(1500)}`;
		const { outcome, mails } = await submit({ details });
		assert.equal(outcome.state, "sent");
		assert.match(mails[0]?.text ?? "", /ก\nข/);
	});

	it("refuses a missing or unknown type with เลือกประเภทเรื่อง", async () => {
		for (const fields of [{ type: "" }, { type: "complaint" }]) {
			assert.deepEqual(refusalsOf((await submit(fields)).outcome), {
				type: "เลือกประเภทเรื่อง",
			});
		}
		const data = form();
		data.delete("type");
		const { state } = await submitFeedback(data, {
			send: () => Promise.resolve(undefined),
			now: () => RECEIVED_AT,
			randomBytes,
			origin: PUBLIC_ORIGIN,
			ownOrigins: [PUBLIC_ORIGIN],
			cap: feedbackCap({}),
		});
		assert.equal(state, "refused");
	});

	it("refuses empty or whitespace-only details, and details of 3,001 characters", async () => {
		for (const details of ["", "  \r\n\t  "]) {
			assert.deepEqual(refusalsOf((await submit({ details })).outcome), {
				details: "กรอกรายละเอียดของเรื่อง",
			});
		}
		assert.deepEqual(refusalsOf((await submit({ details: "ก".repeat(3001) })).outcome), {
			details: "รายละเอียดยาวเกิน 3,000 ตัวอักษร",
		});
	});

	it("refuses an email that is no address, and accepts one that is", async () => {
		for (const email of ["name", "name@", "@example.com", "name example.com"]) {
			assert.deepEqual(refusalsOf((await submit({ email })).outcome), {
				email: "อีเมลไม่ถูกต้อง เช่น name@example.com",
			});
		}
		assert.equal((await submit({ email: "  name@example.com " })).outcome.state, "sent");
	});

	it("names every refused field at once, sends nothing and keeps every value as typed", async () => {
		const typed = {
			type: "",
			details: " ",
			name: "ชื่อสังเคราะห์",
			telephone: "000 000 0000",
			email: "no-address",
		};
		const { outcome, mails } = await submit(typed);
		assert.deepEqual(outcome, {
			state: "refused",
			values: typed,
			refusals: {
				type: "เลือกประเภทเรื่อง",
				details: "กรอกรายละเอียดของเรื่อง",
				email: "อีเมลไม่ถูกต้อง เช่น name@example.com",
			},
		});
		assert.equal(mails.length, 0);
	});

	it("drops control characters: a line break stays in the details alone, and a one-line field takes a space for it", async () => {
		const { outcome, mails } = await submit({
			details: "บรรทัดแรก\u0000\u001b\r\nบรรทัดสอง\u007f\u0085",
			name: "ชื่อ\r\nBcc: x@example.com\u0007",
			telephone: "000\t000",
		});
		assert.equal(outcome.state, "sent");
		assert.match(mails[0]?.text ?? "", /^บรรทัดแรก\nบรรทัดสอง$/m);
		assert.match(mails[0]?.text ?? "", /^ชื่อ–นามสกุล: ชื่อ Bcc: x@example\.com$/m);
		assert.match(mails[0]?.text ?? "", /^เบอร์โทรศัพท์: 000 000$/m);
		const refused = await submit({ type: "", details: "ก\u0000ข", name: "ค\u0007" });
		assert.equal(refused.outcome.state === "refused" && refused.outcome.values.details, "กข");
		assert.equal(refused.outcome.state === "refused" && refused.outcome.values.name, "ค");
	});
});

describe("the Reference number", () => {
	it("reads SH-XXXX-XXXX over many draws from a cryptographic source, from 32 characters without O, 0, I or 1", () => {
		assert.equal(REFERENCE_NUMBER_ALPHABET, "ABCDEFGHJKLMNPQRSTUVWXYZ23456789");
		const seen = new Set<string>();
		for (let draw = 0; draw < 5000; draw += 1) {
			const number = referenceNumber(randomBytes);
			assert.match(number, /^SH-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
			for (const character of number.replaceAll("-", "").slice(2)) seen.add(character);
		}
		assert.deepEqual([...seen].sort().join(""), [...REFERENCE_NUMBER_ALPHABET].sort().join(""));
	});

	it("takes each character from one byte of the source", () => {
		const bytes = Uint8Array.from([0, 31, 32, 255, 8, 23, 24, 30]);
		assert.equal(
			referenceNumber(() => bytes),
			"SH-A9A9-JZ28",
		);
	});
});

describe("the email", () => {
	it("goes to the sender first, then the page shows the Reference number it carried", async () => {
		const { outcome, mails } = await submit({ type: "corruption" });
		assert.equal(mails.length, 1);
		assert.equal(outcome.state, "sent");
		const number = outcome.state === "sent" ? outcome.referenceNumber : "";
		assert.match(number, /^SH-/);
		assert.equal(mails[0]?.subject, `[เว็บไซต์] ร้องเรียนการทุจริต ${number}`);
		assert.match(mails[0]?.text ?? "", new RegExp(`^เลขอ้างอิง: ${number}$`, "m"));
	});

	it("holds the number, the type, the Thai time and the details, and no contact line when none is given", async () => {
		const { outcome, mails } = await submit({ type: "compliment", details: "ขอบคุณ\nเจ้าหน้าที่" });
		const number = outcome.state === "sent" ? outcome.referenceNumber : "";
		assert.equal(
			mails[0]?.text,
			[
				`เลขอ้างอิง: ${number}`,
				"ประเภท: ชมเชย",
				"ได้รับเมื่อ: 9 ธันวาคม 2569 เวลา 14:05 น.",
				"",
				"รายละเอียด:",
				"ขอบคุณ",
				"เจ้าหน้าที่",
				"",
				"ผู้แจ้งไม่ได้ให้ช่องทางติดต่อกลับ",
				"",
			].join("\n"),
		);
	});

	it("adds the name, telephone and email only where given, each trimmed", async () => {
		const all = await submit({
			name: " ชื่อสังเคราะห์ ",
			telephone: "000 000 0000",
			email: "name@example.com",
		});
		assert.match(
			all.mails[0]?.text ?? "",
			/\nข้อมูลติดต่อกลับ:\nชื่อ–นามสกุล: ชื่อสังเคราะห์\nเบอร์โทรศัพท์: 000 000 0000\nอีเมล: name@example\.com\n$/,
		);
		const one = await submit({ telephone: "000 000 0000" });
		assert.match(one.mails[0]?.text ?? "", /\nข้อมูลติดต่อกลับ:\nเบอร์โทรศัพท์: 000 000 0000\n$/);
		assert.doesNotMatch(one.mails[0]?.text ?? "", /ชื่อ–นามสกุล|อีเมล:/);
	});

	it("reaches the JSON transport with the settings' addresses, the subject and the text alone: no visitor address, no browser, no header the sender typed", async () => {
		const send = feedbackSender({
			FEEDBACK_TRANSPORT: "json",
			FEEDBACK_MAIL_FROM: "website@example.invalid",
			FEEDBACK_MAIL_TO: "complaints@example.invalid",
		});
		assert.ok(send);
		let message: Record<string, unknown> = {};
		const { outcome } = await submit(
			{
				name: "ชื่อ\r\nBcc: injected@example.com",
				details: "Subject: injected\r\n\r\nX-Injected: yes",
				email: "name@example.com",
			},
			async (mail) => {
				const info = (await send(mail)) as { message: string };
				message = parseObject(info.message);
			},
		);
		const number = outcome.state === "sent" ? outcome.referenceNumber : "";
		assert.deepEqual(Object.keys(message).sort(), [
			"from",
			"headers",
			"messageId",
			"subject",
			"text",
			"to",
		]);
		assert.deepEqual(message.headers, {});
		assert.equal(message.subject, `[เว็บไซต์] ร้องเรียนการให้บริการ ${number}`);
		assert.deepEqual(message.from, { address: "website@example.invalid", name: "" });
		assert.deepEqual(message.to, [{ address: "complaints@example.invalid", name: "" }]);

		const raw = await nodemailer.createTransport({ streamTransport: true, buffer: true }).sendMail({
			from: "website@example.invalid",
			to: "complaints@example.invalid",
			subject: message.subject,
			text: message.text as string,
		});
		// With buffer: true the transport gives the whole message as a Buffer (nodemailer 10.6.1
		// dist/esm/stream-transport/index.js).
		assert.ok(Buffer.isBuffer(raw.message));
		const headers = raw.message.toString("utf8").split("\r\n\r\n")[0] ?? "";
		const names = headers
			.split("\r\n")
			.filter((line) => /^\S/.test(line))
			.map((line) => line.slice(0, line.indexOf(":")))
			.sort();
		assert.deepEqual(names, [
			"Content-Transfer-Encoding",
			"Content-Type",
			"Date",
			"From",
			"MIME-Version",
			"Message-ID",
			"Subject",
			"To",
		]);
	});
});

describe("sending", () => {
	it("answers failed with every value kept and no Reference number when the sender fails, and logs one line with the number and the error's class alone", async () => {
		const typed = {
			type: "suggestion",
			details: "รายละเอียดสังเคราะห์",
			name: "ชื่อสังเคราะห์",
			telephone: "000 000 0000",
			email: "name@example.com",
		};
		const { outcome, mails, logged } = await submit(typed, () =>
			Promise.reject(
				Object.assign(new TypeError("connect refused to synthetic.invalid"), {
					code: "ECONNECTION",
				}),
			),
		);
		assert.deepEqual(outcome, { state: "failed", values: typed });
		assert.equal(mails.length, 1);
		assert.equal(logged.length, 1);
		assert.match(
			logged[0] ?? "",
			/^feedback: sending failed for SH-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4} \(TypeError ECONNECTION\)$/,
		);
	});

	it("answers failed and logs that no transport is set when there is no sender", async () => {
		const { outcome, logged } = await submit({}, null);
		assert.equal(outcome.state, "failed");
		assert.deepEqual(logged, ["feedback: no mail transport is set"]);
	});

	it("logs nothing when a Feedback is sent or refused", async () => {
		assert.deepEqual((await submit()).logged, []);
		assert.deepEqual((await submit({ type: "" })).logged, []);
	});

	it("has no sender without the settings, or with a transport it does not know", () => {
		const addresses = {
			FEEDBACK_MAIL_FROM: "website@example.invalid",
			FEEDBACK_MAIL_TO: "complaints@example.invalid",
		};
		assert.equal(feedbackSender({}), undefined);
		assert.equal(feedbackSender({ FEEDBACK_TRANSPORT: "json" }), undefined);
		assert.equal(
			feedbackSender({
				FEEDBACK_TRANSPORT: "json",
				FEEDBACK_MAIL_FROM: addresses.FEEDBACK_MAIL_FROM,
			}),
			undefined,
		);
		assert.equal(feedbackSender({ ...addresses, FEEDBACK_TRANSPORT: "sendmail" }), undefined);
		assert.equal(feedbackSender({ ...addresses, FEEDBACK_TRANSPORT: "smtp" }), undefined);
		assert.equal(
			feedbackSender({
				...addresses,
				FEEDBACK_TRANSPORT: "smtp",
				FEEDBACK_SMTP_URL: "http://example.invalid",
			}),
			undefined,
		);
		assert.ok(feedbackSender({ ...addresses, FEEDBACK_TRANSPORT: "json" }));
	});

	it("sends over SMTP from the connection string, and a server it cannot reach answers failed", async () => {
		const send = feedbackSender({
			FEEDBACK_TRANSPORT: "smtp",
			FEEDBACK_SMTP_URL: "smtp://127.0.0.1:1",
			FEEDBACK_MAIL_FROM: "website@example.invalid",
			FEEDBACK_MAIL_TO: "complaints@example.invalid",
		});
		assert.ok(send);
		const { outcome, logged } = await submit({}, send);
		assert.equal(outcome.state, "failed");
		assert.match(logged[0] ?? "", /^feedback: sending failed for SH-\S+ \(Error ESOCKET\)$/);
	});
});

describe("the failed alert", () => {
	it("reads as one sentence with the telephone between spaces: the page renders the parts side by side", () => {
		// Astro drops the line breaks between the alert's expressions (#513: the failed state read
		// "หรือโทร054 000 000ในเวลาทำการ"), so the spaces belong to the parts.
		const sentence = failedSentence("054 591 234");
		assert.ok("telephone" in sentence);
		assert.equal(
			`${sentence.before}${sentence.telephone.text}${sentence.after}`,
			"ข้อความที่กรอกยังอยู่ ลองกดส่งอีกครั้ง หรือโทร 054 591 234 ในเวลาทำการ",
		);
	});

	it("gives Office Contact's telephone, a link while it is one number, and the office without one", () => {
		assert.deepEqual(failedSentence("054 591 234"), {
			before: "ข้อความที่กรอกยังอยู่ ลองกดส่งอีกครั้ง หรือโทร ",
			telephone: { text: "054 591 234", href: "tel:054591234" },
			after: " ในเวลาทำการ",
		});
		assert.deepEqual(failedSentence("054 591 234 ต่อ 12"), {
			before: "ข้อความที่กรอกยังอยู่ ลองกดส่งอีกครั้ง หรือโทร ",
			telephone: { text: "054 591 234 ต่อ 12", href: undefined },
			after: " ในเวลาทำการ",
		});
		assert.deepEqual(failedSentence(undefined), {
			before: "ข้อความที่กรอกยังอยู่ ลองกดส่งอีกครั้ง หรือติดต่อสำนักงานในเวลาทำการ",
		});
	});
});

const REFERENCE = /^SH-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
const MINUTE = 60_000;
const at = (minutes: number) => new Date(RECEIVED_AT.getTime() + minutes * MINUTE);

/** Sends `count` valid Feedback against `cap`, at `minutes` past RECEIVED_AT; their states. */
async function sendMany(cap: FeedbackCap, count: number, minutes = 0) {
	const states: string[] = [];
	for (let index = 0; index < count; index += 1) {
		states.push((await submit({}, undefined, { cap, at: at(minutes) })).outcome.state);
	}
	return states;
}

describe("the honeypot", () => {
	it("answers sent with a Reference number for any value in the honeypot, sends nothing and logs nothing, even when the other fields would be refused", async () => {
		for (const value of ["https://spam.example", " "]) {
			for (const fields of [{}, { type: "", details: "" }] as Record<string, string>[]) {
				const { outcome, mails, logged } = await submit({ ...fields, website: value });
				assert.equal(outcome.state, "sent", `honeypot ${JSON.stringify(value)}`);
				assert.match(outcome.state === "sent" ? outcome.referenceNumber : "", REFERENCE);
				assert.equal(mails.length, 0);
				assert.deepEqual(logged, []);
			}
		}
	});

	it("lets a Feedback with the honeypot empty through to the sender", async () => {
		const { outcome, mails } = await submit({ website: "" });
		assert.equal(outcome.state, "sent");
		assert.equal(mails.length, 1);
	});
});

describe("the origin check", () => {
	it("answers failed with every value kept, sends nothing and logs nothing for another site's Origin, another scheme or port, the Origin null or no URL, or none at all", async () => {
		const typed = {
			type: "compliment",
			details: "รายละเอียดสังเคราะห์",
			name: "ชื่อสังเคราะห์",
			telephone: "000 000 0000",
			email: "name@example.com",
		};
		for (const origin of [
			"https://other-site.example",
			"http://songhealth.example",
			"https://songhealth.example:8443",
			"https://songhealth.example.other-site.example",
			"null",
			"no url",
			"",
			null,
		]) {
			const { outcome, mails, logged } = await submit(typed, undefined, { origin });
			assert.deepEqual(outcome, { state: "failed", values: typed }, `Origin ${origin}`);
			assert.equal(mails.length, 0, `Origin ${origin}`);
			assert.deepEqual(logged, [], `Origin ${origin}`);
		}
	});

	it("refuses before the honeypot: a filled honeypot from another site answers failed", async () => {
		const { outcome } = await submit({ website: "x" }, undefined, {
			origin: "https://other-site.example",
		});
		assert.equal(outcome.state, "failed");
	});

	it("accepts the request's own origin and the configured public origin, given with or without a path, and skips one not configured", async () => {
		for (const [origin, ownOrigins] of [
			[INTERNAL_ORIGIN, [INTERNAL_ORIGIN, PUBLIC_ORIGIN]],
			[PUBLIC_ORIGIN, [INTERNAL_ORIGIN, PUBLIC_ORIGIN]],
			[PUBLIC_ORIGIN, [INTERNAL_ORIGIN, `${PUBLIC_ORIGIN}/`]],
			[INTERNAL_ORIGIN, [INTERNAL_ORIGIN, undefined]],
		] as const) {
			const { outcome, mails } = await submit({}, undefined, { origin, ownOrigins });
			assert.equal(outcome.state, "sent", `${origin} against ${ownOrigins.join(", ")}`);
			assert.equal(mails.length, 1);
		}
		const { outcome } = await submit({}, undefined, {
			origin: PUBLIC_ORIGIN,
			ownOrigins: [INTERNAL_ORIGIN, undefined],
		});
		assert.equal(outcome.state, "failed");
	});
});

describe("the hourly cap", () => {
	it("sends the 20th Feedback in an hour, answers the 21st failed with every value kept without calling the sender, and sends again once the first is 60 minutes old", async () => {
		const cap = feedbackCap({});
		const states = await sendMany(cap, 20);
		const typed = {
			type: "service",
			details: "รายละเอียดสังเคราะห์",
			name: "",
			telephone: "",
			email: "",
		};
		const past = await submit(typed, undefined, { cap, at: at(30) });
		const before = await submit({}, undefined, { cap, at: new Date(at(60).getTime() - 1) });
		const after = await submit({}, undefined, { cap, at: at(60) });
		const seen = {
			first20: states.filter((state) => state === "sent").length,
			past: [past.outcome, past.mails.length],
			before: [before.outcome.state, before.mails.length],
			after: [after.outcome.state, after.mails.length],
		};
		assert.deepEqual(seen, {
			first20: 20,
			past: [{ state: "failed", values: typed }, 0],
			before: ["failed", 0],
			after: ["sent", 1],
		});
	});

	it("does not count a refused input, a failed send, a honeypot or another site's post", async () => {
		const cap = feedbackCap({ FEEDBACK_HOURLY_CAP: "2" });
		await submit({ type: "" }, undefined, { cap });
		await submit({}, async () => Promise.reject(new Error("synthetic")), { cap });
		await submit({}, null, { cap });
		await submit({ website: "x" }, undefined, { cap });
		await submit({}, undefined, { cap, origin: "https://other-site.example" });
		assert.deepEqual(await sendMany(cap, 3), ["sent", "sent", "failed"]);
	});

	it("answers refused, not failed, for an invalid Feedback past the cap", async () => {
		const cap = feedbackCap({ FEEDBACK_HOURLY_CAP: "1" });
		await sendMany(cap, 1);
		assert.equal((await submit({ details: " " }, undefined, { cap })).outcome.state, "refused");
	});

	it("holds a slot while its email is on its way: two Feedback at once under a cap of one send one", async () => {
		const cap = feedbackCap({ FEEDBACK_HOURLY_CAP: "1" });
		let release = () => {};
		const slow = new Promise<void>((resolve) => {
			release = resolve;
		});
		const first = submit({}, () => slow, { cap });
		const second = await submit({}, undefined, { cap });
		release();
		assert.deepEqual([(await first).outcome.state, second.outcome.state], ["sent", "failed"]);
	});

	it("takes FEEDBACK_HOURLY_CAP as the cap, and 20 when it is unset or no positive whole number", async () => {
		const seen: Record<string, string[]> = {};
		for (const value of [undefined, "3", " 3 ", "0", "-1", "2.5", "abc", "", "3abc"]) {
			const cap = feedbackCap({ FEEDBACK_HOURLY_CAP: value });
			const states = await sendMany(cap, 21);
			seen[String(value)] = [`${states.lastIndexOf("sent") + 1} sent`, states[states.length - 1]];
		}
		const twenty = ["20 sent", "failed"];
		assert.deepEqual(seen, {
			undefined: twenty,
			"3": ["3 sent", "failed"],
			" 3 ": ["3 sent", "failed"],
			"0": twenty,
			"-1": twenty,
			"2.5": twenty,
			abc: twenty,
			"": twenty,
			"3abc": twenty,
		});
	});

	it("starts empty, as after a restart: a new cap sends while the old one is full", async () => {
		const full = feedbackCap({ FEEDBACK_HOURLY_CAP: "1" });
		await sendMany(full, 1);
		assert.deepEqual(await sendMany(full, 1), ["failed"]);
		assert.deepEqual(await sendMany(feedbackCap({ FEEDBACK_HOURLY_CAP: "1" }), 1), ["sent"]);
	});

	it("logs one line, with no sender data, the first time a full cap turns a Feedback away, then at most one more every 60 minutes while a steady flood keeps it full", async () => {
		// Product Owner, #514 comment 7575334985, item 1: a slot that frees and fills again within
		// the hour logs nothing more, so a flood gives one alert an hour, not one per refill.
		const cap = feedbackCap({ FEEDBACK_HOURLY_CAP: "2" });
		const run = async (time: Date) => {
			const result = await submit(
				{ name: "ชื่อสังเคราะห์", details: "รายละเอียดสังเคราะห์" },
				undefined,
				{ cap, at: time },
			);
			return [result.outcome.state, ...result.logged];
		};
		const seen: Record<string, unknown[]> = {};
		for (const [label, time] of [
			["0", at(0)],
			["1", at(1)],
			["2 full", at(2)],
			["3", at(3)],
			["60 refill", at(60)],
			["60.5", at(60.5)],
			["61 refill", at(61)],
			["61.5", at(61.5)],
			["62 less 1 ms", new Date(at(62).getTime() - 1)],
			["62", at(62)],
			["63", at(63)],
			["200 quiet", at(200)],
			["201", at(201)],
			["202 full again", at(202)],
		] as const) {
			seen[label] = await run(time);
		}
		const line = "feedback: the hourly cap of 2 is reached";
		assert.deepEqual(seen, {
			"0": ["sent"],
			"1": ["sent"],
			"2 full": ["failed", line],
			"3": ["failed"],
			"60 refill": ["sent"],
			"60.5": ["failed"],
			"61 refill": ["sent"],
			"61.5": ["failed"],
			"62 less 1 ms": ["failed"],
			"62": ["failed", line],
			"63": ["failed"],
			"200 quiet": ["sent"],
			"201": ["sent"],
			"202 full again": ["failed", line],
		});
	});

	it("keeps nothing of a sender: after Feedback from two origins, the cap holds no typed value and no origin", async () => {
		const cap = feedbackCap({ FEEDBACK_HOURLY_CAP: "1" });
		const typed = {
			details: "รายละเอียดสังเคราะห์-ไม่ควรเก็บ",
			name: "ชื่อสังเคราะห์-ไม่ควรเก็บ",
			telephone: "099 999 9999",
			email: "kept-nowhere@example.com",
		};
		await submit(typed, undefined, { cap });
		await submit(typed, undefined, { cap, origin: INTERNAL_ORIGIN });
		await submit(typed, undefined, { cap, origin: "https://other-site.example" });
		const held = inspect(cap, { depth: Infinity, showHidden: true });
		for (const value of [
			...Object.values(typed),
			"songhealth.example",
			"127.0.0.1",
			"other-site",
		]) {
			assert.ok(!held.includes(value), `the cap holds ${value}: ${held}`);
		}
	});
});
