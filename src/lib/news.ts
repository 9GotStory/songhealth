// News on the public site (Feature 003 #54; spec #51 "Public reads", `03` §15).
//
// Every read is a `getEmDashCollection` read, which returns published entries only, even with a
// preview token or in edit mode, so pages pass no status (docs/agents/emdash-1.1.0.md "Public
// reads"). Health News is News with any `topic` term (`01` §11 treats Topic and Health Topic as one
// classification).

import {
	getEmDashCollection,
	type ContentEntry,
	type PortableTextBlock,
	type TaxonomyTerm,
} from "emdash";
import { TOPIC_PARAM } from "./terms";

/**
 * How the News list is named: the label, as the menu, its breadcrumb and the head's title name it,
 * and the heading, its H1 (spec #280 "Decisions", 3), which heads the Homepage's News too.
 */
export const NEWS_HEADING = { label: "ข่าวสาร", title: "ข่าวประชาสัมพันธ์" };

/** The title of Health News, /news/health, and of its chip on both News lists. */
export const HEALTH_NEWS_TITLE = "ข่าวสุขภาพ";

/** The fixed number of News a list page shows. */
const NEWS_PAGE_SIZE = 12;

/** An image field value, as EmDash's Image component takes it. */
export interface ImageFieldValue {
	id: string;
	alt?: string;
	width?: number;
	height?: number;
}

/** A News entry's fields (seed/seed.json) and the system fields public pages read. */
export interface NewsData {
	/** The database id; the entry's own `id` is its slug. */
	id: string;
	title: string;
	summary?: string;
	body?: PortableTextBlock[];
	featured_image?: ImageFieldValue;
	source_text?: string;
	publishedAt?: Date | string | null;
	/** Taxonomy terms hydrated by the query functions, by taxonomy name. */
	terms?: Record<string, TaxonomyTerm[]>;
	/** The entry's SEO panel, on a single-entry read. */
	seo?: { title?: string | null; description?: string | null };
}

export type NewsEntry = ContentEntry<NewsData>;

/** A News item's canonical address, `/news/{slug}` (`03` §15), encoded as EmDash encodes it. */
export function newsPath(slug: string): string {
	return `/news/${encodeURIComponent(slug)}`;
}

/** The Health News address, narrowed to one Health Topic by its `topic` term slug when given. */
export function healthNewsPath(topic?: string): string {
	return topic ? `/news/health?${new URLSearchParams({ [TOPIC_PARAM]: topic })}` : "/news/health";
}

export interface NewsPage {
	entries: NewsEntry[];
	hasMore: boolean;
}

/**
 * One page of published News, newest publication first. `topics` narrows the list to News with
 * any of these `topic` term slugs; an empty list matches nothing.
 */
export async function listNews(page: number, topics?: string[]): Promise<NewsPage> {
	const { entries, hasMore, error } = await getEmDashCollection<"news", NewsData>("news", {
		limit: NEWS_PAGE_SIZE,
		offset: (page - 1) * NEWS_PAGE_SIZE,
		orderBy: { published_at: "desc" },
		...(topics === undefined ? {} : { where: { topic: topics } }),
	});
	if (error) throw error;
	return { entries, hasMore: hasMore === true };
}

/**
 * The newest `count` published News, newest first. The Homepage's News shows the first five
 * that are not the Featured item (#64, #65; Feature 021 #696), and a News page's foot the first
 * four that are not its own (#699; src/lib/page-foot.ts).
 */
export async function latestNews(count: number): Promise<NewsEntry[]> {
	const { entries, error } = await getEmDashCollection<"news", NewsData>("news", {
		limit: count,
		orderBy: { published_at: "desc" },
	});
	if (error) throw error;
	return entries;
}
