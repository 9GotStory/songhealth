// An optional prop no tag passes (#715 retro).
//
// The typecheck makes each tag pass a component's required props, and nothing asks whether an
// optional one is still passed: the layout's `crumbs` outlived its last page by several tickets,
// with the branch of the breadcrumb it fed, until #715's review read it. So each optional prop of a
// component under src/ is passed by at least one tag under src/. A component held as a value, such
// as a drawing in ChosenDrawing's table, is passed what its holder's tag of a local name passes. A
// spread says nothing about what it holds, so a prop that only a spread can pass is listed in
// BY_SPREAD with its source. A way of writing props this test cannot read fails it.

import assert from "node:assert/strict";
import { posix } from "node:path";
import { it } from "node:test";

import ts from "typescript";

import { blank, publicSources } from "./public-sources.helpers.ts";

type Sources = ReadonlyArray<{ file: string; source: string }>;

/** The props only a spread passes: each with the file under src/ whose tag spreads them. */
const BY_SPREAD: Record<string, string> = {
	"Chip.count": "components/ChipRow.astro",
	"Chip.chosen": "components/ChipRow.astro",
	"OfficeCall.telephone": "layouts/SiteLayout.astro",
	"OfficeCall.openingHours": "layouts/SiteLayout.astro",
	"ServiceCard.category": "components/ServiceCardGrid.astro",
	"ServiceCard.numeral": "components/ServiceCardGrid.astro",
	"ServiceCard.level": "components/ServiceCardGrid.astro",
};

/** A component's file in its two parts, with the components it imports by their local names. */
function component({ file, source }: Sources[number]) {
	const [, script = "", template = source] =
		/^\s*---\n([\s\S]*?)\n---([\s\S]*)$/.exec(source) ?? [];
	const imports = new Map<string, string>();
	for (const [, name = "", path = ""] of script.matchAll(
		/^import (?:type )?(\w+) from "(\.[^"]+\.astro)";/gm,
	))
		imports.set(name, posix.join(posix.dirname(file), path));
	return { file, script, template, imports };
}

type Component = ReturnType<typeof component>;

/** Each prop `of` declares, with whether it is optional. */
function propsOf(of: Component, all: ReadonlyMap<string, Component>): Map<string, boolean> {
	const code = ts.createSourceFile(of.file, of.script, ts.ScriptTarget.Latest, true);
	const declared = new Map<string, ts.InterfaceDeclaration | ts.TypeAliasDeclaration>();
	for (const statement of code.statements)
		if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement))
			declared.set(statement.name.text, statement);

	const unreadable = (node: ts.Node): never =>
		assert.fail(`${of.file}: props this test cannot read: ${node.getText(code)}`);
	const members = (list: ts.NodeArray<ts.TypeElement>) =>
		list.map((member): [string, boolean] =>
			member.name && (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))
				? [member.name.text, member.questionToken !== undefined]
				: unreadable(member),
		);
	const keys = (node: ts.TypeNode): string[] => {
		if (ts.isUnionTypeNode(node)) return node.types.flatMap(keys);
		if (ts.isLiteralTypeNode(node) && ts.isStringLiteral(node.literal)) return [node.literal.text];
		return unreadable(node);
	};
	const named = (name: string, args: readonly ts.TypeNode[], node: ts.Node) => {
		const [first, second] = args;
		const local = declared.get(name);
		if (local) return read(local);
		if (name === "ComponentProps" && first && ts.isTypeQueryNode(first)) {
			const from = all.get(of.imports.get(first.exprName.getText(code)) ?? "");
			return from ? [...propsOf(from, all)] : unreadable(node);
		}
		if (name === "Partial" && first)
			return read(first).map(([prop]): [string, boolean] => [prop, true]);
		if ((name === "Pick" || name === "Omit") && first && second) {
			const listed = new Set(keys(second));
			return read(first).filter(([prop]) => listed.has(prop) === (name === "Pick"));
		}
		return unreadable(node);
	};
	const read = (node: ts.Node): [string, boolean][] => {
		if (ts.isTypeAliasDeclaration(node)) return read(node.type);
		if (ts.isInterfaceDeclaration(node))
			return [
				...(node.heritageClauses ?? []).flatMap((clause) => clause.types.flatMap(read)),
				...members(node.members),
			];
		if (ts.isTypeLiteralNode(node)) return members(node.members);
		if (ts.isIntersectionTypeNode(node)) return node.types.flatMap(read);
		if (ts.isUnionTypeNode(node)) return node.types.flatMap(read);
		if (ts.isParenthesizedTypeNode(node)) return read(node.type);
		if (ts.isExpressionWithTypeArguments(node))
			return named(node.expression.getText(code), node.typeArguments ?? [], node);
		if (ts.isTypeReferenceNode(node))
			return named(node.typeName.getText(code), node.typeArguments ?? [], node);
		return unreadable(node);
	};
	const props = declared.get("Props");
	return new Map(props ? read(props) : []);
}

/** The index after the value that starts at `at`: a quoted string or a balanced pair of braces. */
function valueEnd(text: string, at: number): number {
	const open = text[at];
	if (open === '"' || open === "'" || open === "`") return text.indexOf(open, at + 1) + 1;
	let depth = 0;
	for (let index = at; index < text.length; index++) {
		if (text[index] === "{") depth++;
		else if (text[index] === "}" && --depth === 0) return index + 1;
	}
	return text.length;
}

/** Each tag of a component in `template`: its name and the props it passes by name. */
function tagsIn(template: string): { name: string; passed: string[] }[] {
	return [...template.matchAll(/<([A-Z]\w*)(?=[\s/>])/g)].map(
		({ 0: start, 1: name = "", index }) => {
			const passed: string[] = [];
			let at = index + start.length;
			while (at < template.length && template[at] !== ">") {
				const attribute = /^[\w-]+/.exec(template.slice(at))?.[0];
				if (attribute !== undefined) {
					// `class:list` passes `class`.
					passed.push(attribute);
					at += attribute.length;
					at += /^:[\w-]+/.exec(template.slice(at))?.[0].length ?? 0;
					if (template[at] === "=") at = valueEnd(template, at + 1);
				} else if (template[at] === "{") {
					const end = valueEnd(template, at);
					const shorthand = /^\{\s*(\w+)\s*\}$/.exec(template.slice(at, end))?.[1];
					if (shorthand !== undefined) passed.push(shorthand);
					at = end;
				} else at++;
			}
			return { name, passed };
		},
	);
}

/** The optional props no tag of `sources` passes by name, each as "Component.prop". */
function unusedProps(sources: Sources): string[] {
	const all = new Map(
		sources.filter(({ file }) => file.endsWith(".astro")).map((one) => [one.file, component(one)]),
	);
	const passed = new Map<string, Set<string>>();
	const pass = (file: string, props: readonly string[]) =>
		passed.set(file, new Set([...(passed.get(file) ?? []), ...props]));
	for (const { script, template, imports } of all.values()) {
		const code = blank(script, /^import [^;]*;/gm);
		const values = [...imports].filter(([name]) =>
			new RegExp(`(?<!typeof )\\b${name}\\b`).test(code),
		);
		for (const tag of tagsIn(template)) {
			const file = imports.get(tag.name);
			if (file !== undefined) pass(file, tag.passed);
			else for (const [, held] of values) pass(held, tag.passed);
		}
	}
	return [...all.values()].flatMap((of) =>
		[...propsOf(of, all)]
			.filter(([prop, optional]) => optional && !passed.get(of.file)?.has(prop))
			.map(([prop]) => `${posix.basename(of.file, ".astro")}.${prop}`),
	);
}

/** A page with `template` that imports the component Card, whose script declares `props`. */
const pageWithCard = (props: string, template: string, script = ""): Sources => [
	{ file: "components/Card.astro", source: `---\n${props}\n---\n<p />` },
	{
		file: "pages/index.astro",
		source: `---\nimport Card from "../components/Card.astro";\n${script}\n---\n${template}`,
	},
];

it("finds an optional prop no tag passes, and reads each way a tag passes one", () => {
	const props = "interface Props {\n\ttitle: string;\n\twide?: boolean;\n\tclass?: string;\n}";
	const unused = (template: string, script?: string) =>
		unusedProps(pageWithCard(props, template, script));
	assert.deepEqual(unused('<Card title="a" />'), ["Card.wide", "Card.class"]);
	assert.deepEqual(unused('<Card title="a" wide class:list={["a", { b: 1 > 0 }]} />'), []);
	assert.deepEqual(unused("<Card {wide} class={`a`}>wide</Card>"), []);
	// A word of a value or of the tag's content passes nothing, and a spread does not say what it
	// does.
	assert.deepEqual(unused('<Card title={"wide"} class="wide">wide</Card>'), ["Card.wide"]);
	assert.deepEqual(unused("<Card {...card} class='a' />"), ["Card.wide"]);
	// A component held in a table is shown by a tag of a local name.
	const table = "const CARDS = { a: Card };\nconst Chosen = CARDS.a;";
	assert.deepEqual(unused('<Chosen wide class="a" />', table), []);
	assert.deepEqual(unused("<Chosen wide />", table), ["Card.class"]);
	assert.deepEqual(unused('<Other wide class="a" />', "type Card2 = typeof Card;"), [
		"Card.wide",
		"Card.class",
	]);
});

it("reads the props a component takes over from another, and fails on what it cannot read", () => {
	const unused = (props: string) => unusedProps(pageWithCard(props, "<Card />"));
	assert.deepEqual(unused("type Base = { a?: 1; b?: 2; c: 3 };\ntype Props = Omit<Base, 'a'>;"), [
		"Card.b",
	]);
	assert.deepEqual(
		unused('type Base = { a: 1; b?: 2 };\ninterface Props extends Partial<Pick<Base, "a">> {}'),
		["Card.a"],
	);
	assert.throws(() => unused("type Props = Elsewhere;"), /cannot read: Elsewhere/);
});

it("each optional prop of a component is passed by a tag under src/", async () => {
	const sources = await publicSources();
	for (const [prop, holder] of Object.entries(BY_SPREAD))
		assert.ok(
			sources.some(
				({ file, source }) => file === holder && source.includes(`<${prop.split(".")[0]} {...`),
			),
			`${holder} spreads the props of ${prop}`,
		);
	assert.deepEqual(
		unusedProps(sources).sort(),
		Object.keys(BY_SPREAD).sort(),
		"remove the prop and what it feeds; one that only a spread passes goes into BY_SPREAD",
	);
});
