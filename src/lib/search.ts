// Search on the public site (Feature 003 #63, Feature 004 #125, #600; spec #51 "Search", spec #121
// "Public routes", ADR 0002, `08`).
//
// EmDash's own search needs SQLite (emdash 1.1.0 src/search/fts-manager.ts), so a search reads the
// published entries of the ten searchable collections through EmDash's query functions when it
// is made, and src/lib/search-matcher.ts matches, ranks, builds the snippets and decides the
// outcome, a failed read included. A collection read
// without a `limit` returns every published entry, and stays published-only whatever a preview
// token or the editor's edit mode asks for (emdash 1.1.0 src/loader.ts: the status defaults to
// "published", `fetchLimit`). Songhealth configures no EmDash object cache, so each search reads
// the database (emdash 1.1.0 src/object-cache/index.ts), and nothing caches the results (spec #51
// "Search": no cache).
//
// Each collection's fields by tier follow spec #51 "Search" (Searchable collections), and a MOIT's
// spec #121 "Public routes": its title, its summary and the labels of its Evidence. A MOIT is found
// by its "MOIT n" too (Product Owner, 2026-12-17: #600 comment 7801213066). Personnel is
// not searched, because it has no page of its own. Rich text is read as plain text through
// EmDash's `extractPlainText` (emdash 1.1.0 src/search/text-extraction.ts), which needs no search
// index. A result shows the date and status the list of its kind shows (Product Owner,
// 2026-10-30: #63 comment 6518347225); a MOIT's names its number and fiscal year instead of its
// kind and shows no date, as spec #121 words its row (Product Owner, 2026-11-03: #125 comment
// 6591248342).

import { extractPlainText, getEmDashCollection, type ContentEntry } from "emdash";
import { activityDate, activityPath, type ActivityData } from "./activities";
import {
	announcementDate,
	announcementPath,
	statusOf,
	type AnnouncementData,
	type AnnouncementStatus,
} from "./announcements";
import { basicPagePath, type BasicPageData } from "./basic-pages";
import { listDate, type Instant } from "./dated-lists";
import {
	documentPath,
	listedDomainStatus,
	type DocumentData,
	type DomainStatus,
} from "./documents";
import { healthContentPath, type HealthContentData } from "./health-content";
import { healthReportDate, healthReportPath, type HealthReportData } from "./health-reports";
import {
	healthServicePath,
	isOutOfService,
	shownName,
	type OperationalStatus,
} from "./health-service-directory";
import type { HealthServiceData } from "./health-services";
import {
	evidenceLabels,
	inItaOrder,
	itaYearLabel,
	moitLabel,
	moitPath,
	type MoitData,
} from "./ita";
import { newsPath, type NewsData } from "./news";
import {
	parseSearchRequest,
	searchOutcome,
	type CollectionRead,
	type Searchable,
	type SearchOutcome,
} from "./search-matcher";
import { servicePath } from "./service-catalog";
import type { ServiceData } from "./services";

/** The status a result states, by its kind, whose list states it. */
type ResultStatus =
	| { kind: "announcement"; value: AnnouncementStatus }
	| { kind: "document"; value: DomainStatus }
	| { kind: "health_service"; value: OperationalStatus };

/** A published entry as a result shows it, with the text the search reads. */
export interface SearchEntry extends Searchable {
	/** The entry's canonical address. */
	href: string;
	/** The title the entry is shown by. */
	title: string;
	/**
	 * What the result names the entry by before its date, instead of its kind in Thai (KIND_LABELS):
	 * a MOIT's number and fiscal year.
	 */
	facts?: string[];
	/**
	 * The date the result shows: the one its kind's list shows, none for a kind listed undated, and a
	 * Document's own though its list shows none (Product Owner, 2027-01-01: #715 comment 8276153583,
	 * items 3 and 4).
	 */
	shownDate?: Instant;
	status?: ResultStatus;
}

/** The texts of these fields: a string as it is, rich text as plain text, anything else empty. */
function texts(...values: unknown[]): string[] {
	return values.map((value) =>
		typeof value === "string" ? value : Array.isArray(value) ? extractPlainText(value) : "",
	);
}

/** One searchable collection's published entries as results at `now`, or its read's error. */
type Source = (now: Date) => Promise<CollectionRead<SearchEntry>>;

/**
 * A searchable collection, and how each of its published entries reads as a result. The entries
 * come newest published first, unless `order` orders them otherwise; two results that tie without
 * a list date keep that order (src/lib/search-matcher.ts searchPage).
 */
function source<D>(
	collection: string,
	toEntry: (entry: ContentEntry<D>, now: Date) => SearchEntry,
	order: (entries: ContentEntry<D>[]) => ContentEntry<D>[] = (entries) => entries,
): Source {
	return async (now) => {
		const { entries, error } = await getEmDashCollection<string, D>(collection, {
			orderBy: { published_at: "desc" },
		});
		return { entries: order(entries).map((entry) => toEntry(entry, now)), error };
	};
}

/** The searchable collections (spec #51 "Search"). */
const SOURCES: Source[] = [
	source<NewsData>("news", ({ id, data }) => ({
		kind: "news",
		href: newsPath(id),
		title: data.title,
		text: { title: texts(data.title), summary: texts(data.summary), body: texts(data.body) },
		listDate: data.publishedAt,
		shownDate: data.publishedAt,
	})),
	source<ActivityData>("activities", ({ id, data }) => ({
		kind: "activity",
		href: activityPath(id),
		title: data.title,
		text: {
			title: texts(data.title),
			summary: texts(data.summary),
			body: texts(data.location_text, data.participants_text),
		},
		listDate: activityDate(data),
		shownDate: activityDate(data),
	})),
	source<AnnouncementData>("announcements", ({ id, data }, now) => {
		const status = statusOf(data, now);
		return {
			kind: "announcement",
			href: announcementPath(id),
			title: data.title,
			text: { title: texts(data.title), summary: [], body: texts(data.details) },
			listDate: announcementDate(data),
			shownDate: announcementDate(data),
			status: status && { kind: "announcement", value: status },
		};
	}),
	source<ServiceData>("services", ({ id, data }) => ({
		kind: "service",
		href: servicePath(id),
		title: data.title,
		text: {
			title: texts(data.title),
			summary: texts(data.summary),
			body: texts(data.eligibility, data.steps),
		},
		listDate: data.publishedAt,
	})),
	source<HealthServiceData>("health_services", ({ id, data }) => {
		const status = data.operational_status;
		return {
			kind: "health_service",
			href: healthServicePath(id),
			title: shownName(data),
			text: {
				title: texts(data.title, data.display_name),
				summary: texts(data.address),
				body: texts(data.affiliation_text),
			},
			listDate: data.publishedAt,
			status: isOutOfService(status) ? { kind: "health_service", value: status } : undefined,
		};
	}),
	source<HealthContentData>("health_content", ({ id, data }) => ({
		kind: "health_content",
		href: healthContentPath(id),
		title: data.title,
		text: { title: texts(data.title), summary: texts(data.summary), body: texts(data.body) },
		listDate: data.publishedAt,
		shownDate: data.publishedAt,
	})),
	source<HealthReportData>("health_reports", ({ id, data }) => ({
		kind: "health_report",
		href: healthReportPath(id),
		title: data.title,
		text: {
			title: texts(data.title),
			summary: texts(data.summary),
			body: texts(data.reporting_period),
		},
		listDate: healthReportDate(data),
		// As in its list, a report without a report date shows none (Product Owner, 2027-01-01: #715
		// comment 8276153583, item 3).
		shownDate: data.report_at,
	})),
	source<DocumentData>("documents", ({ id, data }) => {
		const status = listedDomainStatus(data.domain_status);
		return {
			kind: "document",
			href: documentPath(id),
			title: data.title,
			text: {
				title: texts(data.title),
				summary: texts(data.summary),
				body: texts(data.owner_source),
			},
			listDate: listDate(data.document_at, data.publishedAt),
			shownDate: data.document_at,
			status: status && { kind: "document", value: status },
		};
	}),
	source<BasicPageData>("pages", ({ id, data }) => ({
		kind: "page",
		href: basicPagePath(id),
		title: data.title,
		text: { title: texts(data.title), summary: texts(data.summary), body: texts(data.body) },
		listDate: data.publishedAt,
	})),
	// A MOIT has no list date, because a year's page lists its MOITs by number. So MOITs that tie
	// keep the ITA pages' order, the newest fiscal year first, then by number, and come after any
	// dated result they tie with (Product Owner, 2026-11-03: #125 comment 6591248342, choosing
	// item 2's option A of comment 6580283949).
	source<MoitData>(
		"moit",
		({ id, data }) => ({
			kind: "moit",
			href: moitPath(id),
			title: data.title,
			facts: [moitLabel(data.number), itaYearLabel(data.fiscal_year)],
			name: moitLabel(data.number),
			text: {
				title: texts(data.title),
				summary: texts(data.summary),
				body: texts(...evidenceLabels(data.evidence)),
			},
		}),
		inItaOrder,
	),
];

/**
 * The search an address asks for (`?q=`, `?group=`, `?page=`) at `now`, over the published entries
 * of the searchable collections (src/lib/search-matcher.ts searchOutcome). A failure is logged and
 * shows no detail.
 */
export function search(params: URLSearchParams, now: Date): Promise<SearchOutcome<SearchEntry>> {
	return searchOutcome(parseSearchRequest(params), () =>
		Promise.all(SOURCES.map((read) => read(now))),
	);
}
