// A Feedback from the Feedback page, /contact/feedback (Feature 018 #513; spec #512 "Implementation
// Decisions" and "Mechanism"; ADR 0010 "The website keeps no Feedback"; GLOSSARY.md "Feedback").
//
// submitFeedback runs one submission: it validates the form, and for a valid one makes a Reference
// number, builds the plain-text email and hands it to the sender. The send comes first: the number
// shows only once the email has gone. A sender that fails, or none at all, answers "failed" with no
// number. A refused or failed submission gives back every value the person typed, so the page
// shows the form as they left it. Nothing is stored, and the log never holds what was typed: a
// failed send logs one line with the Reference number and the error's class, which the Production
// host's watch turns into the Operator's alert (#512 comment 7557355131, item 5).
//
// The module has no runtime import: node:test loads it with plain Node, and the Action
// (src/actions/index.ts) passes it the form, the sender, the clock, the random source, the post's
// Origin with the site's own origins, and the application's hourly cap.
//
// The limits (#514; Product Owner, #514 comment 7574802648) come before validation and store
// nothing about a sender. A post whose `Origin` is not the site's own, or that has none, answers
// "failed" with every value kept, as Astro 7.3.5's own origin check refused a form post
// without the request's origin. Astro 7.4.14's check lets a post with neither `Origin` nor
// `Sec-Fetch-Site` through (astro dist/core/app/origin-check.js `isForbiddenCrossOriginRequest`),
// and EmDash 1.1.0 turns it off (docs/agents/emdash-1.1.0.md, the origin check), so this rule
// stays the site's own (#610). A filled honeypot answers "sent" with a Reference number and sends
// nothing. After validation, a site-wide cap of 20 sent Feedback in any 60 minutes
// (FEEDBACK_HOURLY_CAP) answers "failed" past it, and logs one line on the first Feedback it turns
// away, then at most one an hour while it stays full (#514 comment 7575334985), which the
// Production host's watch takes by its `feedback: ` prefix. EmDash's own limiter does not serve
// here: `checkRateLimit` counts per IP in a database table, sets no limit without the client's IP,
// which this site does not pass, and is not among the package's exports (emdash 1.1.0
// src/auth/rate-limit.ts; docs/agents/emdash-1.1.0.md, the magic-link route's rate limit;
// package.json "exports"). Neither the honeypot nor the origin refusal logs anything, so a flood
// does not become a flood of alerts. Each answers through the outcome, never by throwing: a thrown
// error reaches the page as an Action error, which empties the values (#514 comment 7574188833).
//
// Validation: the type is one of the four; the details are required and hold at most 3,000
// characters, counted as the field's maxlength counts them, a line break as one; the name and the
// telephone are free text; the email is empty or an address. Control characters are dropped before
// anything else reads a value: the details keep their line breaks and tabs, and a one-line field
// takes a space for a line break or a tab. The refusals' words are the Product Owner's (#513
// comment 7557846433, item 2).
//
// The email: the subject `[เว็บไซต์] <type> <Reference number>` holds no typed text, so nothing the
// sender typed reaches a header; the body holds the number, the type, the time received in Thai
// time, the details, and the name, telephone and email only where given. No address of the
// sender's machine and no browser details reach it.
//
// Sending is nodemailer 10.6.1 (spec #512 "Mechanism"), never an EmDash email provider: an active
// provider turns on EmDash's magic-link sign-in, recovery and sign-up emails
// (docs/agents/emdash-1.1.0.md, the magic-link facts; emdash 1.1.0
// src/astro/routes/api/auth/magic-link/send.ts). The runtime settings choose the transport:
// FEEDBACK_TRANSPORT `json` (the development runtime: the JSON transport composes the message and
// hands it back as JSON, sending nothing; nodemailer 10.6.1 dist/esm/json-transport/index.js) or
// `smtp` with the secret connection string FEEDBACK_SMTP_URL (`smtp://` with STARTTLS required, or
// `smtps://`), and FEEDBACK_MAIL_FROM and FEEDBACK_MAIL_TO. Without them there is no sender. TLS
// keeps Node's certificate check: nothing here or in nodemailer 10.6.1's
// dist/esm/smtp-connection/index.js sets `rejectUnauthorized`.

import { z } from "astro/zod";
import nodemailer from "nodemailer";

import { telephoneHref } from "./contact-links.ts";

/** The Feedback page's address, which /contact's route card leads to. */
export const FEEDBACK_PATH = "/contact/feedback";

/**
 * How the office handles a Feedback, as its own complaint manual states it (spec #512: the MOIT 9
 * Evidence's manual, section 10), on the page's field and in the sent card. A no-break space keeps
 * "1 วันทำการ" on one line (Product Owner, #513 comment 7568283528, item 2).
 */
export const FEEDBACK_HANDLING =
	"สำนักงานตรวจสอบเรื่องทุกวันทำการ และรับเรื่องเพื่อประสานแก้ไขภายใน 1\u00a0วันทำการ";

/** The four Feedback types, in the page's order: the form posts `value`, people read `label`. */
export const FEEDBACK_TYPES = [
	{ value: "service", label: "ร้องเรียนการให้บริการ" },
	{ value: "corruption", label: "ร้องเรียนการทุจริต" },
	{ value: "compliment", label: "ชมเชย" },
	{ value: "suggestion", label: "เสนอแนะ" },
] as const;

type FeedbackType = (typeof FEEDBACK_TYPES)[number]["value"];

/** The most characters the details hold (spec #512; the textarea's maxlength). */
export const DETAILS_MAX_LENGTH = 3000;

/** The form's fields as the person typed them, control characters dropped. */
export interface FeedbackValues {
	type: string;
	details: string;
	name: string;
	telephone: string;
	email: string;
}

/** The fields the server can refuse, each with the message the page shows under it. */
export type FeedbackRefusals = Partial<Record<"type" | "details" | "email", string>>;

export type FeedbackOutcome =
	| { state: "sent"; referenceNumber: string }
	| { state: "refused"; values: FeedbackValues; refusals: FeedbackRefusals }
	| { state: "failed"; values: FeedbackValues };

export interface FeedbackMail {
	subject: string;
	text: string;
}

/** Sends one email; it rejects when the email did not go. */
export type FeedbackSender = (mail: FeedbackMail) => Promise<unknown>;

export interface FeedbackSubmission {
	/** None when no transport is set: the submission then answers "failed". */
	send: FeedbackSender | undefined;
	now: () => Date;
	/** A cryptographic source of random bytes, such as node:crypto's randomBytes. */
	randomBytes: (size: number) => Uint8Array;
	log?: (line: string) => void;
	/** The post's `Origin` header, null when it has none. */
	origin: string | null;
	/**
	 * The site's own origins: the request's, and the configured public one (EMDASH_SITE_URL), which
	 * differs behind the TLS-terminating proxy. One left undefined is skipped.
	 */
	ownOrigins: readonly (string | undefined)[];
	/** The application's one hourly cap (feedbackCap). */
	cap: FeedbackCap;
}

/**
 * The site-wide cap on sent Feedback: at most `limit` in any 60 minutes. It keeps two kinds of
 * time and nothing of a sender: when each send went, and when it last logged that it was full. Both
 * live in the application's memory, so a restart empties them.
 */
export interface FeedbackCap {
	readonly limit: number;
	sentAt: number[];
	loggedAt: number | undefined;
}

/** The cap when FEEDBACK_HOURLY_CAP is unset or no positive whole number (spec #512). */
const HOURLY_CAP = 20;
const HOUR = 60 * 60 * 1000;

/**
 * A new, empty cap, at FEEDBACK_HOURLY_CAP or 20 (Product Owner, #514 comment 7574802648, item 2).
 */
export function feedbackCap(settings: FeedbackSettings): FeedbackCap {
	const setting = settings.FEEDBACK_HOURLY_CAP?.trim() ?? "";
	const limit = /^[1-9][0-9]*$/.test(setting) ? Number(setting) : HOURLY_CAP;
	return { limit, sentAt: [], loggedAt: undefined };
}

/**
 * Takes a slot for a send at `time`, or answers false when the last 60 minutes hold `limit` sends
 * already. A send leaves the count 60 minutes after it. The slot is taken before the email goes, so
 * two Feedback at once cannot both pass the last slot; a send that fails gives it back.
 */
function takeSlot(cap: FeedbackCap, time: number): boolean {
	while (cap.sentAt.length > 0 && cap.sentAt[0]! <= time - HOUR) cap.sentAt.shift();
	if (cap.sentAt.length >= cap.limit) return false;
	cap.sentAt.push(time);
	return true;
}

/**
 * Logs that the cap is full: on the first Feedback it turns away, then at most once every 60
 * minutes while it keeps turning them away, so a steady flood gives the Operator one alert an hour
 * (Product Owner, #514 comment 7575334985, item 1). The line holds nothing of the sender.
 */
function logFull(cap: FeedbackCap, time: number, log: (line: string) => void): void {
	if (cap.loggedAt !== undefined && time - cap.loggedAt < HOUR) return;
	cap.loggedAt = time;
	log(`feedback: the hourly cap of ${cap.limit} is reached`);
}

function giveBackSlot(cap: FeedbackCap, time: number): void {
	const index = cap.sentAt.lastIndexOf(time);
	if (index >= 0) cap.sentAt.splice(index, 1);
}

/** Whether a post's Origin is one of the site's own; none, "null" or no URL is not. */
function isOwnOrigin(origin: string | null, ownOrigins: readonly (string | undefined)[]): boolean {
	if (!origin || !URL.canParse(origin)) return false;
	const posted = new URL(origin).origin;
	return ownOrigins.some(
		(own) => own !== undefined && URL.canParse(own) && new URL(own).origin === posted,
	);
}

const FIELDS = ["type", "details", "name", "telephone", "email"] as const;

/**
 * The honeypot's field: no person sees it or reaches it, so any value in it is a robot's, which
 * the submission answers "sent" with a Reference number while sending nothing (#514).
 */
export const HONEYPOT_FIELD = "website";

// C0 controls and DEL and C1 controls; the details keep LF and TAB (CR LF is read as LF first).
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g;
const LINE_BREAK_OR_TAB = /[\t\n]/g;

/** A field's value as text, CR LF read as one line break and control characters dropped. */
function fieldValue(form: FormData, field: (typeof FIELDS)[number]): string {
	const value = form.get(field);
	if (typeof value !== "string") return "";
	const text = value.replace(/\r\n?/g, "\n").replace(CONTROL, "");
	return field === "details" ? text : text.replace(LINE_BREAK_OR_TAB, " ");
}

const TYPE_VALUES = FEEDBACK_TYPES.map(({ value }) => value) as [FeedbackType, ...FeedbackType[]];

const feedbackInput = z.object({
	type: z.enum(TYPE_VALUES, { error: "เลือกประเภทเรื่อง" }),
	details: z
		.string()
		.trim()
		.min(1, { error: "กรอกรายละเอียดของเรื่อง" })
		.max(DETAILS_MAX_LENGTH, { error: "รายละเอียดยาวเกิน 3,000 ตัวอักษร" }),
	name: z.string().trim(),
	telephone: z.string().trim(),
	email: z
		.string()
		.trim()
		.pipe(z.union([z.literal(""), z.email({ error: "อีเมลไม่ถูกต้อง เช่น name@example.com" })])),
});

type Feedback = z.infer<typeof feedbackInput>;

/** The characters a Reference number draws from: 32, without the look-alikes O, 0, I and 1. */
export const REFERENCE_NUMBER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * A Reference number, `SH-XXXX-XXXX`: each character from one random byte. 256 is a multiple of
 * the alphabet's 32, so every character is equally likely.
 */
export function referenceNumber(randomBytes: (size: number) => Uint8Array): string {
	const characters = [...randomBytes(8)].map(
		(byte) => REFERENCE_NUMBER_ALPHABET[byte % REFERENCE_NUMBER_ALPHABET.length],
	);
	return `SH-${characters.slice(0, 4).join("")}-${characters.slice(4, 8).join("")}`;
}

const THAI_DATE = new Intl.DateTimeFormat("th-TH", {
	day: "numeric",
	month: "long",
	year: "numeric",
	timeZone: "Asia/Bangkok",
});
const THAI_TIME = new Intl.DateTimeFormat("th-TH", {
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
	timeZone: "Asia/Bangkok",
});

function typeLabel(type: FeedbackType): string {
	return FEEDBACK_TYPES.find(({ value }) => value === type)?.label ?? type;
}

/** The plain-text email for one Feedback. */
function feedbackMail(feedback: Feedback, number: string, receivedAt: Date): FeedbackMail {
	const label = typeLabel(feedback.type);
	const contact = [
		feedback.name && `ชื่อ–นามสกุล: ${feedback.name}`,
		feedback.telephone && `เบอร์โทรศัพท์: ${feedback.telephone}`,
		feedback.email && `อีเมล: ${feedback.email}`,
	].filter(Boolean);
	return {
		subject: `[เว็บไซต์] ${label} ${number}`,
		text: [
			`เลขอ้างอิง: ${number}`,
			`ประเภท: ${label}`,
			`ได้รับเมื่อ: ${THAI_DATE.format(receivedAt)} เวลา ${THAI_TIME.format(receivedAt)} น.`,
			"",
			"รายละเอียด:",
			feedback.details,
			"",
			...(contact.length > 0
				? ["ข้อมูลติดต่อกลับ:", ...contact]
				: ["ผู้แจ้งไม่ได้ให้ช่องทางติดต่อกลับ"]),
			"",
		].join("\n"),
	};
}

/** The error's class for the log line, with its code where it has one: never its message. */
function errorClass(error: unknown): string {
	if (!(error instanceof Error)) return typeof error;
	const code = (error as { code?: unknown }).code;
	return typeof code === "string" && /^[A-Z_]+$/.test(code) ? `${error.name} ${code}` : error.name;
}

/** Runs one submission of the Feedback form. */
export async function submitFeedback(
	form: FormData,
	{ send, now, randomBytes, log = console.error, origin, ownOrigins, cap }: FeedbackSubmission,
): Promise<FeedbackOutcome> {
	const values = Object.fromEntries(
		FIELDS.map((field) => [field, fieldValue(form, field)]),
	) as unknown as FeedbackValues;
	if (!isOwnOrigin(origin, ownOrigins)) return { state: "failed", values };
	const honeypot = form.get(HONEYPOT_FIELD);
	if (typeof honeypot === "string" && honeypot !== "") {
		return { state: "sent", referenceNumber: referenceNumber(randomBytes) };
	}
	const parsed = feedbackInput.safeParse(values);
	if (!parsed.success) {
		const refusals: FeedbackRefusals = {};
		for (const issue of parsed.error.issues) {
			const field = issue.path[0];
			if (field === "type" || field === "details" || field === "email") {
				refusals[field] ??= issue.message;
			}
		}
		return { state: "refused", values, refusals };
	}
	if (!send) {
		log("feedback: no mail transport is set");
		return { state: "failed", values };
	}
	const receivedAt = now();
	if (!takeSlot(cap, receivedAt.getTime())) {
		logFull(cap, receivedAt.getTime(), log);
		return { state: "failed", values };
	}
	const number = referenceNumber(randomBytes);
	try {
		await send(feedbackMail(parsed.data, number, receivedAt));
	} catch (error) {
		giveBackSlot(cap, receivedAt.getTime());
		log(`feedback: sending failed for ${number} (${errorClass(error)})`);
		return { state: "failed", values };
	}
	return { state: "sent", referenceNumber: number };
}

/** The runtime settings a sender reads (process.env on the server). */
export type FeedbackSettings = Partial<
	Record<
		| "FEEDBACK_TRANSPORT"
		| "FEEDBACK_SMTP_URL"
		| "FEEDBACK_MAIL_FROM"
		| "FEEDBACK_MAIL_TO"
		| "FEEDBACK_HOURLY_CAP",
		string | undefined
	>
>;

// An SMTP server that does not answer gives up within seconds, so the page answers "failed"
// rather than holding the request for nodemailer's minutes.
const SMTP_TIMEOUTS = { connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 };

/** The sender the runtime settings give, or none when they give no transport. */
export function feedbackSender(settings: FeedbackSettings): FeedbackSender | undefined {
	const from = settings.FEEDBACK_MAIL_FROM?.trim();
	const to = settings.FEEDBACK_MAIL_TO?.trim();
	if (!from || !to) return undefined;
	let transport;
	if (settings.FEEDBACK_TRANSPORT === "json") {
		transport = nodemailer.createTransport({ jsonTransport: true });
	} else if (
		settings.FEEDBACK_TRANSPORT === "smtp" &&
		/^smtps?:\/\//.test(settings.FEEDBACK_SMTP_URL ?? "")
	) {
		transport = nodemailer.createTransport({
			url: settings.FEEDBACK_SMTP_URL,
			requireTLS: true,
			...SMTP_TIMEOUTS,
		});
	} else {
		return undefined;
	}
	return (mail) => transport.sendMail({ from, to, subject: mail.subject, text: mail.text });
}

/** The failed alert's sentence, in parts the page renders side by side. */
export type FailedSentence =
	| { before: string; telephone: { text: string; href: string | undefined }; after: string }
	| { before: string };

/**
 * The failed alert's sentence after "ส่งเรื่องไม่สำเร็จ": with Office Contact's telephone, the
 * number between its words, a link while it is one number (spec #512); without one, the office in
 * its place (Product Owner, #513 comment 7557846433, item 3).
 */
export function failedSentence(telephone: string | undefined): FailedSentence {
	const retry = "ข้อความที่กรอกยังอยู่ ลองกดส่งอีกครั้ง";
	if (!telephone) return { before: `${retry} หรือติดต่อสำนักงานในเวลาทำการ` };
	return {
		// The spaces around the number belong to the parts: the page renders them as adjacent
		// expressions, and the production image's failed state at f44375c read "หรือโทร054 000 000ใน
		// เวลาทำการ" with the spaces outside them (#513).
		before: `${retry} หรือโทร `,
		telephone: { text: telephone, href: telephoneHref(telephone) },
		after: " ในเวลาทำการ",
	};
}
