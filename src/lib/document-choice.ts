// What the Documents pages choose to show (Feature 021 #705; spec #692 "New rules" 4 and 6): the
// Documents at the foot of a Document's page, and the fields of the list's filter form. The module
// imports nothing that needs the runtime, so node:test checks it directly.

/** A `document_type` term, as far as these rules read it. */
export interface DocumentType {
	slug: string;
	label: string;
}

/** A Document with its terms by taxonomy name, as the query functions hydrate them. */
interface Typed {
	data: {
		id: string;
		fiscal_year?: number | null;
		terms?: Record<string, DocumentType[]>;
	};
}

const typesOf = ({ data }: Typed): DocumentType[] => data.terms?.document_type ?? [];

/** The most Documents a Document's page shows at its foot. */
const FOOT_SIZE = 3;

/**
 * The first Document Type a Document carries and its fiscal year, when it has both. A year outside
 * 1 to 9999, which the list's filter does not take, is none: the list could not be narrowed to it.
 */
export function typeAndYear(document: Typed): { type: DocumentType; year: number } | undefined {
	const [type] = typesOf(document);
	const year = document.data.fiscal_year;
	return type && year && year >= 1 && year <= 9999 ? { type, year } : undefined;
}

/**
 * The others at the foot of the page of `own`: the first three of `listed`, published Documents in
 * the list's order, that carry its first type and have its fiscal year. The page's own, by its
 * database id, is left out before they are counted. One without a type or a year has none.
 */
export function othersOfTypeAndYear<E extends Typed>(listed: readonly E[], own: Typed): E[] {
	const shared = typeAndYear(own);
	if (!shared) return [];
	return listed
		.filter(
			(document) =>
				document.data.id !== own.data.id &&
				document.data.fiscal_year === shared.year &&
				typesOf(document).some(({ slug }) => slug === shared.type.slug),
		)
		.slice(0, FOOT_SIZE);
}

/** The fields of a filter form that have a value to offer, in their order. */
export function fieldsWithValues<Field extends { options: readonly unknown[] }>(
	fields: readonly Field[],
): Field[] {
	return fields.filter(({ options }) => options.length > 0);
}
