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

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";

import nodemailer from "nodemailer";

import {
	DETAILS_MAX_LENGTH,
	FEEDBACK_TYPES,
	type FeedbackMail,
	type FeedbackOutcome,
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

/** A submission with a sender that records each email, at a fixed time, from a fixed source. */
async function submit(
	fields: Record<string, string> = {},
	send: ((mail: FeedbackMail) => Promise<unknown>) | null = async () => undefined,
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
		now: () => RECEIVED_AT,
		randomBytes: (size) => new Uint8Array(size).map((_, index) => index * 37),
		log: (line) => logged.push(line),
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
			send: async () => undefined,
			now: () => RECEIVED_AT,
			randomBytes,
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
				message = JSON.parse(info.message);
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
			subject: message.subject as string,
			text: message.text as string,
		});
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
		const { outcome, mails, logged } = await submit(typed, async () => {
			throw Object.assign(new TypeError("connect refused to synthetic.invalid"), {
				code: "ECONNECTION",
			});
		});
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
