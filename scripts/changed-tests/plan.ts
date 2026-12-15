// The browser cases a change edits or reaches (#418 and #385 retros), for the evidence round's
// `--repeat-each 3`: scripts/changed-tests.ts feeds it `git diff -U0`'s text and the text of the
// browser suites and their helpers (#385 retro). No runtime imports, so
// tests/node/changed-tests.test.ts reads it directly.

/** Lines a hunk holds on the new side; a pure deletion holds the line it follows. */
export interface Hunk {
	path: string;
	from: number;
	to: number;
	/** The hunk takes away a line of code, so a comment on its new side does not make it one. */
	removes?: true;
}

/** A blank or comment line. */
const SILENT = /^\s*(?:$|\/\/|\/\*|\*)/;

/** A browser suite (`*.spec.ts`) or a helper file (`*.helpers.ts`). */
export interface SuiteFile {
	path: string;
	text: string;
}

/** Each hunk of a `git diff -U0` text, on the new side; a deleted file has none. */
export function hunksOf(diff: string): Hunk[] {
	const hunks: Hunk[] = [];
	let path: string | undefined;
	for (const line of diff.split("\n")) {
		if (line.startsWith("+++ ")) {
			path = line.startsWith("+++ b/") ? line.slice("+++ b/".length) : undefined;
			continue;
		}
		if (line.startsWith("-") && !line.startsWith("--- ") && !SILENT.test(line.slice(1))) {
			const hunk = hunks.at(-1);
			if (hunk !== undefined && hunk.path === path) hunk.removes = true;
			continue;
		}
		const header = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);
		if (header === null || path === undefined) continue;
		const from = Number(header[1]);
		const count = header[2] === undefined ? 1 : Number(header[2]);
		hunks.push(count === 0 ? { path, from, to: from } : { path, from, to: from + count - 1 });
	}
	return hunks;
}

/**
 * Each case of a spec file: from its `test(` line (`test.skip(` and the like too, not
 * `test.describe(` or a hook) to the `});` (or a wrapped call's `);`) at that line's indent, both
 * 1-based. A case's first argument is its title, on that line or the next: a `test.skip(` whose
 * first argument is a condition skips at run time, inside a helper, and is no case (#546 retro).
 */
export function testSpans(text: string): { line: number; end: number }[] {
	const lines = text.split("\n");
	const spans: { line: number; end: number }[] = [];
	const TITLE = /^\s*["'`]/;
	lines.forEach((line, index) => {
		const opening = /^(\s*)test(?:\.(?:only|skip|fixme|fail))?\((.*)$/.exec(line);
		if (opening === null) return;
		const rest = opening[2]!;
		if (!(TITLE.test(rest) || (rest.trim() === "" && TITLE.test(lines[index + 1] ?? "")))) return;
		const indent = opening[1]!;
		if (/\}\);?\s*$/.test(line) && !line.trimEnd().endsWith("{")) {
			spans.push({ line: index + 1, end: index + 1 });
			return;
		}
		const close = lines.findIndex(
			(later, at) => at > index && (later === `${indent}});` || later === `${indent});`),
		);
		spans.push({ line: index + 1, end: close === -1 ? lines.length : close + 1 });
	});
	return spans;
}

interface Span {
	line: number;
	end: number;
}

interface Source {
	path: string;
	isSpec: boolean;
	lines: string[];
	cases: Span[];
	/** The top-level functions, constants and classes. */
	declarations: (Span & { name: string })[];
	/** Lines that change no case's behaviour: blank, comment, import and type lines. */
	inert: Set<number>;
}

/**
 * The last line of the top-level statement that starts at `lines[at]`, as Prettier lays it out: the
 * lines under it that are indented, and those that close one of its brackets. Both are indexes.
 */
function statementEnd(lines: string[], at: number): number {
	let end = at;
	for (let index = at + 1; index < lines.length; index++) {
		const line = lines[index]!;
		if (line === "") continue;
		if (!/^[\s)}\]]/.test(line)) break;
		end = index;
	}
	return end;
}

function sourceOf({ path, text }: SuiteFile): Source {
	const lines = text.split("\n");
	const declarations: Source["declarations"] = [];
	const inert = new Set<number>();
	lines.forEach((line, index) => {
		if (SILENT.test(line)) inert.add(index + 1);
		const span = () => ({ line: index + 1, end: statementEnd(lines, index) + 1 });
		if (/^(?:import\b|(?:export\s+)?(?:interface|type)\s)/.test(line)) {
			for (let { line: at, end } = span(); at <= end; at++) inert.add(at);
		}
		const name = /^(?:export\s+)?(?:async\s+)?(?:function|const|let|class)\s+(\w+)/.exec(line)?.[1];
		if (name !== undefined) declarations.push({ ...span(), name });
	});
	const isSpec = path.endsWith(".spec.ts");
	return { path, isSpec, lines, cases: testSpans(text), declarations, inert };
}

const holding = <T extends Span>(spans: T[], line: number): T | undefined =>
	spans.find((span) => span.line <= line && line <= span.end);

/**
 * The cases the hunks reach, once each as `file:line` in file and line order: each case a hunk
 * falls in, and each that names a changed top-level function, constant or class, itself or through
 * others, in its own file or from a helper file. Playwright gives a case that a helper declares the
 * helper's line, so such a case comes with the line of each suite that calls for it, which loads
 * the suite and adds no case of its own. A suite that reaches the change outside every case, such
 * as in a hook, comes whole, as its path.
 *
 * `outside` has, for each hunk, its first line that reaches no case and can change one; `others`
 * each changed file that is neither a suite nor a helper, such as a reporter, which only the full
 * suite reads.
 */
export function changedTests(hunks: Hunk[], files: SuiteFile[]) {
	const sources = files.map(sourceOf);
	const tests = new Set<string>();
	const outside: string[] = [];
	const others = new Set<string>();

	/** Each line that names a top-level declaration, outside the declaration itself. */
	const uses = (source: Source, { name, line: from, end }: Source["declarations"][number]) => {
		const word = new RegExp(`\\b${name}\\b`);
		return sources
			.filter(
				(each) =>
					each === source ||
					(!source.isSpec && !each.declarations.some((declared) => declared.name === name)),
			)
			.flatMap((each) =>
				each.lines.flatMap((text, index) => {
					const line = index + 1;
					const own = each === source && from <= line && line <= end;
					return own || each.inert.has(line) || !word.test(text) ? [] : [{ source: each, line }];
				}),
			);
	};

	/** The cases a line reaches. `seen` holds the declarations already followed. */
	const reach = (source: Source, line: number, seen: Set<string>): string[] => {
		const declaration = holding(source.declarations, line);
		const test = holding(source.cases, line);
		if (test !== undefined) {
			const calls = declaration === undefined ? [] : callsFor(source, declaration, new Set());
			return [`${source.path}:${test.line}`, ...calls];
		}
		if (declaration === undefined) return source.isSpec && seen.size > 0 ? [source.path] : [];
		const key = `${source.path} ${declaration.name}`;
		if (seen.has(key)) return [];
		seen.add(key);
		const declared = source.cases.filter((each) => holding([declaration], each.line));
		if (declared.length > 0) return declared.flatMap((each) => reach(source, each.line, seen));
		return uses(source, declaration).flatMap((use) => reach(use.source, use.line, seen));
	};

	/** The line of each suite that calls, itself or through others, a function declaring cases. */
	const callsFor = (
		source: Source,
		declaration: Source["declarations"][number],
		seen: Set<string>,
	): string[] => {
		const key = `${source.path} ${declaration.name}`;
		if (seen.has(key)) return [];
		seen.add(key);
		return uses(source, declaration).flatMap((use) => {
			const caller = holding(use.source.declarations, use.line);
			if (caller !== undefined) return callsFor(use.source, caller, seen);
			return use.source.isSpec ? [`${use.source.path}:${use.line}`] : [];
		});
	};

	for (const hunk of hunks) {
		const source = sources.find((each) => each.path === hunk.path);
		if (source === undefined) {
			others.add(hunk.path);
			continue;
		}
		let firstOutside: number | undefined;
		for (let line = hunk.from; line <= hunk.to; line++) {
			const inCode =
				holding(source.cases, line) !== undefined ||
				(hunk.removes === true && holding(source.declarations, line) !== undefined);
			if (source.inert.has(line) && !inCode) continue;
			const reached = reach(source, line, new Set());
			if (reached.length === 0) firstOutside ??= line;
			for (const test of reached) tests.add(test);
		}
		if (firstOutside !== undefined) outside.push(`${hunk.path}:${firstOutside}`);
	}

	const place = (test: string) => {
		const [path, line] = test.split(":");
		return { path: path!, line: Number(line ?? 0) };
	};
	const sorted = [...tests].sort((a, b) => {
		const [x, y] = [place(a), place(b)];
		return x.path === y.path ? x.line - y.line : x.path < y.path ? -1 : 1;
	});
	return { tests: sorted, outside, others: [...others] };
}
