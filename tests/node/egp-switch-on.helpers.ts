// A site for the switch-on command's test (egp-switch-on-command.test.ts, #687): a server on the
// loopback that answers the EmDash requests the command makes, from entries, redirects and files
// held in memory. The answers' shapes and rules are EmDash 1.1.0's, as docs/agents/emdash-1.1.0.md
// and tests/browser/cms.helpers.ts give them; the site's own are said beside them. Every notice and
// every number but those of the redirect table is made up.

import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

import {
	OLD_NOTICES,
	REDIRECT_TABLE,
	type Entry,
	type HeldRedirect,
} from "../../scripts/egp-switch-on/plan.ts";

export const TOKEN = `ec_pat_${"t".repeat(32)}`;

/** The content model's collections: a request for another is refused. */
const { collections } = JSON.parse(
	readFileSync(new URL("../../seed/seed.json", import.meta.url), "utf8"),
) as { collections: { slug: string }[] };
const MODELLED = new Set(collections.map(({ slug }) => slug));

interface StoredEntry extends Entry {
	trashed: boolean;
	/** A saved change nobody published: only the entry's list of revisions gives it. */
	draftData?: Record<string, unknown>;
	type?: string;
	/** Raised by each change: the request that publishes names the one it read. */
	rev: number;
}

type Collection = "announcements" | "documents" | "pages";

const refusal = (status: number, code: string) => ({
	status,
	body: { success: false, error: { code, message: `made-up words for ${code}` } },
});
const success = (data: unknown, status = 200) => ({ status, body: { success: true, data } });
type Reply = ReturnType<typeof success> | ReturnType<typeof refusal>;

/** An old entry as it stood before the switch-on: its own day, and a Document's file. */
function oldEntry(collection: Collection, slug: string, day: number): StoredEntry {
	return {
		id: `${collection}-${slug}`,
		slug,
		status: "published",
		publishedAt: `2031-01-${String(day).padStart(2, "0")}T03:00:00.000Z`,
		liveRevisionId: `live-${slug}`,
		draftRevisionId: null,
		trashed: false,
		rev: 1,
		data:
			collection === "documents"
				? { file: { id: `media-${slug}`, meta: { storageKey: `KEY-${slug}.pdf` } } }
				: {},
		...(collection === "announcements" ? { type: "procurement" } : {}),
	};
}

/** The site before the switch-on: the 20 old notices, their files and the migration's redirects. */
export class SwitchOnSite {
	entries: Record<Collection, StoredEntry[]> = {
		announcements: OLD_NOTICES.map(({ slug }, i) => oldEntry("announcements", slug, i + 1)),
		documents: OLD_NOTICES.map(({ slug }, i) => oldEntry("documents", slug, i + 1)),
		pages: [],
	};
	redirects: HeldRedirect[] = REDIRECT_TABLE.filter(({ before }) => before !== undefined).map(
		({ source, before }, i) => ({
			id: `legacy-${i + 1}`,
			source,
			destination: before!,
			type: 301,
			enabled: true,
		}),
	);
	files = new Set(OLD_NOTICES.map(({ slug }) => slug));
	/** The files whose storage keeps them once their Media Library item is deleted. */
	stuck = new Set<string>();
	/** The lists the import path was given: how many notices each held. */
	imported: number[] = [];
	/** What the import path answers each list with. */
	importAnswer: Record<string, unknown> = { notices: 3, created: 2, rewritten: 1 };
	/** Each request that changed something, or tried to. */
	writes: string[] = [];
	/** Refuses the write whose number, counted from 1, this is. */
	failAt: number | undefined;
	role = 50;

	entry(collection: Collection, slug: string): StoredEntry {
		return this.entries[collection].find((held) => held.slug === slug)!;
	}

	/** An entry of the site's own, published, such as an e-GP Announcement. */
	add(collection: Collection, slug: string, changes: Partial<StoredEntry> = {}): void {
		this.entries[collection].push({ ...oldEntry(collection, slug, 1), data: {}, ...changes });
	}

	/** Publishes the 16 e-GP Announcements the redirect table names. */
	addSuccessors(): this {
		for (const { successor } of OLD_NOTICES) if (successor) this.add("announcements", successor);
		return this;
	}

	/** Starts answering; the origin, and what ends it. */
	async listen(): Promise<{ origin: string; close: () => void }> {
		const server = createServer((request, response) => void this.answer(request, response));
		await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
		const { port } = server.address() as AddressInfo;
		return {
			origin: `http://127.0.0.1:${port}`,
			close: () => {
				server.closeAllConnections();
				server.close();
			},
		};
	}

	private async answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
		let text = "";
		for await (const chunk of request.setEncoding("utf8")) text += chunk;
		const url = new URL(request.url!, "http://site.invalid");
		const method = request.method!;
		if (!url.pathname.startsWith("/_emdash/api/") || url.pathname.includes("/media/file/")) {
			this.show(url.pathname, response);
			return;
		}
		const path = url.pathname.slice("/_emdash/api/".length);
		let reply: Reply;
		if (request.headers.authorization !== `Bearer ${TOKEN}`) {
			reply = refusal(401, "NOT_AUTHENTICATED");
		} else if (method === "GET") {
			reply = this.read(path, url.searchParams);
		} else {
			this.writes.push(`${method} ${path}`);
			reply =
				this.writes.length === this.failAt
					? refusal(503, "MADE_UP_FAILURE")
					: this.write(method, path, JSON.parse(text || "{}") as Record<string, unknown>);
		}
		response.writeHead(reply.status, { "content-type": "application/json" });
		response.end(JSON.stringify(reply.body));
	}

	/** What a visitor meets: a redirect first, with or without the last slash, then the page. */
	private show(path: string, response: ServerResponse): void {
		const plain = (source: string) => source.replace(/(?<=.)\/$/, "");
		const rule = this.redirects.find((held) => held.enabled && plain(held.source) === plain(path));
		if (rule) {
			response.writeHead(rule.type, { location: rule.destination }).end();
			return;
		}
		const [, collection = "", slug] = path.split("/");
		const entries = this.entries[collection as Collection] as StoredEntry[] | undefined;
		const there =
			path === "/announcements" ||
			[...this.files, ...this.stuck].some((file) => path.endsWith(`/KEY-${file}.pdf`)) ||
			entries?.some((held) => held.slug === slug && !held.trashed && held.status === "published");
		response.writeHead(there ? 200 : 404).end();
	}

	/** A page of a list: 100 items at most, and where the next page starts. */
	private list(items: readonly unknown[], query: URLSearchParams): Reply {
		const start = Number(query.get("cursor") ?? 0);
		const end = start + Number(query.get("limit") ?? 50);
		return success({
			items: items.slice(start, end),
			...(end < items.length ? { nextCursor: String(end) } : {}),
		});
	}

	private read(path: string, query: URLSearchParams): Reply {
		if (path === "auth/me") {
			return success({ id: "a", email: "a@example.invalid", name: "A", role: this.role });
		}
		if (path === "redirects") return this.list(this.redirects, query);
		const [area, name = "", id, part] = path.split("/");
		if (area === "media") {
			const there = this.files.has(name.replace("media-", ""));
			return there ? success({ item: { id: name } }) : refusal(404, "NOT_FOUND");
		}
		if (area !== "content" || !MODELLED.has(name)) return refusal(404, "NOT_FOUND");
		const entries = this.entries[name as Collection] ?? [];
		if (id === undefined) {
			const live = entries
				.filter(({ trashed }) => !trashed)
				.map(({ draftData: _draft, ...entry }) => entry);
			return this.list(live, query);
		}
		if (id === "trash") {
			// The trash's list names no revision (src/api/handlers/content.ts handleContentListTrashed).
			const trashed = entries
				.filter((entry) => entry.trashed)
				.map(
					({ liveRevisionId: _live, draftRevisionId: _id, draftData: _draft, ...entry }) => entry,
				);
			return this.list(trashed, query);
		}
		if (part === "revisions") {
			// It answers for an entry in the trash too (src/api/handlers/revision.ts handleRevisionList).
			const { draftRevisionId, draftData } = entries.find((held) => held.id === id) ?? {};
			return success({
				items: draftData === undefined ? [] : [{ id: draftRevisionId, data: draftData }],
			});
		}
		const entry = entries.find((held) => held.id === id && !held.trashed);
		if (!entry) return refusal(404, "NOT_FOUND");
		return part === "terms"
			? success({ terms: entry.type === undefined ? [] : [{ slug: entry.type }] })
			: success({ item: entry, _rev: String(entry.rev) });
	}

	private write(method: string, path: string, body: Record<string, unknown>): Reply {
		const [area, name = "", id, act] = path.split("/");
		if (area === "redirects") return this.writeRedirect(method, name, body);
		if (area === "media") {
			return this.files.delete(name.replace("media-", ""))
				? success({ deleted: true })
				: refusal(404, "NOT_FOUND");
		}
		if (area === "plugins") {
			const { length } = body.notices as unknown[];
			this.imported.push(length);
			return success(this.importAnswer);
		}
		const entry =
			area === "content"
				? this.entries[name as Collection].find((held) => held.id === id)
				: undefined;
		if (!entry) return refusal(404, "NOT_FOUND");
		entry.rev += 1;
		if (method === "DELETE" && act === undefined && !entry.trashed) {
			entry.trashed = true;
			return success({ deleted: true });
		}
		if (act === "restore" && entry.trashed) {
			Object.assign(entry, { trashed: false, status: "draft", liveRevisionId: null });
			return success({ item: entry });
		}
		if (act === "publish" && !entry.trashed) {
			if (body._rev !== String(entry.rev - 1)) return refusal(409, "CONFLICT");
			Object.assign(entry, {
				status: "published",
				// Without a date EmDash keeps the one the entry has; here it shows that none was given.
				publishedAt: body.publishedAt ?? "no date was given",
			});
			return success({ item: entry });
		}
		return refusal(400, "MADE_UP_REFUSAL");
	}

	private writeRedirect(method: string, id: string, body: Record<string, unknown>): Reply {
		const held = this.redirects.find((redirect) => redirect.id === id);
		if (method === "POST") {
			if (this.redirects.some(({ source }) => source === body.source)) {
				return refusal(409, "CONFLICT");
			}
			const made = { id: `made-${this.writes.length}`, enabled: true, ...body } as HeldRedirect;
			this.redirects.push(made);
			return success(made, 201);
		}
		if (!held) return refusal(404, "NOT_FOUND");
		if (method === "PUT") Object.assign(held, body);
		else this.redirects = this.redirects.filter((redirect) => redirect !== held);
		return success(held);
	}
}
