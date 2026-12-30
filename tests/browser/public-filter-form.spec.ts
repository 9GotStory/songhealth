// The filter form in the hero's card (HeroFilterForm.astro) and its clear action (Feature 007 #197;
// spec #190, the clear action, Seam A; Product Owner, #190 comment 6707205912, the form's variant
// B), in the two lists with a form: Documents (Feature 021 #705) and the Health Service Directory
// (#706; spec #692 "Documents", "Health Services"). Health News, Health Content and Services have
// chips in its place (#698, #700, #707). The suite's own terms and entries make each list's real
// filtered results.

import type { Locator, Page } from "@playwright/test";

import {
	createOwnedTerm,
	createSyntheticDocument,
	createSyntheticHealthService,
	devAdminActor,
	publishEntryAt,
	removeSuiteFixtures,
	syntheticSlug,
	uploadSyntheticPdf,
	type CmsActor,
	type DraftFixture,
	type SyntheticTerm,
} from "./cms.helpers";
import {
	HOME_CRUMB,
	MOBILE_VIEWPORT,
	PHONE_VIEWPORT,
	SECTION_CRUMBS,
	expect,
	expectBreadcrumb,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	fluid,
	expectVisibleFocusOnEveryStop,
	listedTitles,
	test,
	testAccessibilityAndReflow,
	thaiWord,
	tokenColor,
	tokenShadow,
} from "./public.helpers";

const CLEAR = "ล้างตัวกรอง";
const FISCAL_YEAR = 2569;
/** One list the form serves. */
interface ListForm {
	/** Names the list in the test titles. */
	name: string;
	path: string;
	/** The form's accessible name. */
	form: string;
	/** The words of the form's button. */
	submit: string;
	heading: string;
	crumbs: ReadonlyArray<readonly [label: string, href: string]>;
	/** Queries with a value the list's parser sets aside, so they apply no filter. */
	unapplied?: string[];
}

const DOCUMENTS: ListForm = {
	name: "Documents",
	path: "/documents",
	form: "กรองเอกสาร",
	submit: "แสดงผล",
	heading: "เอกสารเผยแพร่",
	crumbs: [HOME_CRUMB],
	unapplied: ["year=not-a-year"],
};
const DIRECTORY: ListForm = {
	name: "Health Service Directory",
	path: "/health-services",
	form: "ค้นหาหน่วยบริการ",
	submit: "ค้นหา",
	heading: "หน่วยบริการสุขภาพที่เกี่ยวข้อง",
	crumbs: [HOME_CRUMB, SECTION_CRUMBS.services],
};
const LIST_FORMS = [DOCUMENTS, DIRECTORY];

/** One filter as a person sets it. A select's filter names the option; a text field has none. */
interface AppliedFilter {
	label: string;
	param: string;
	value: string;
	option?: string;
}

/** What the suite made for one list: every filter its form has, and the one entry they all keep. */
interface ListFixtures {
	filters: AppliedFilter[];
	matching: DraftFixture;
}

let admin: CmsActor;
const ownedTerms: SyntheticTerm[] = [];
const fixtures = new Map<ListForm, ListFixtures>();

const fixturesOf = (list: ListForm) => fixtures.get(list)!;
const formOf = (page: Page, { form }: ListForm) => page.getByRole("form", { name: form });
const submitOf = (form: Locator) => form.getByRole("button");
const clearOf = (form: Locator) => form.getByRole("link", { name: CLEAR, exact: true });
/** The list's address with its filters applied, in the order the form submits them. */
const filteredPath = (list: ListForm) =>
	`${list.path}?${new URLSearchParams(fixturesOf(list).filters.map(({ param, value }) => [param, value]))}`;

/** Set every field, as a draft the form has not submitted. */
async function chooseFilters(form: Locator, filters: AppliedFilter[]): Promise<void> {
	for (const { label, value, option } of filters) {
		const field = form.getByLabel(label);
		if (option === undefined) await field.fill(value);
		else await field.selectOption({ label: option });
	}
}

/** The list's own heading and breadcrumb, whatever its filters. */
async function expectListIdentity(page: Page, list: ListForm): Promise<void> {
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(list.heading);
	await expectBreadcrumb(page, list.crumbs, list.heading);
}

/** What a control looks like now. */
const lookOf = (part: Locator) =>
	part.evaluate((element) => {
		const style = getComputedStyle(element);
		return {
			background: style.backgroundColor,
			color: style.color,
			borderColor: style.borderTopColor,
			borderWidth: style.borderTopWidth,
			radius: style.borderTopLeftRadius,
			underline: style.textDecorationLine,
		};
	});

/**
 * Press Enter on each action in turn: the primary applies the filters, the clear link undoes them.
 */
async function applyThenClearWithEnter(page: Page, list: ListForm): Promise<void> {
	const { filters, matching } = fixturesOf(list);
	const form = formOf(page, list);
	await page.goto(list.path);
	await chooseFilters(form, filters);
	await submitOf(form).press("Enter");
	await expect(page).toHaveURL(filteredPath(list));
	expect(await listedTitles(page), `${list.name}: the filtered results`).toEqual([matching.title]);

	await clearOf(form).press("Enter");
	await expect(page).toHaveURL(list.path);
	await expect(clearOf(form), `${list.name}: nothing left to clear`).toHaveCount(0);
}

test.use({ viewport: MOBILE_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
	const term = (taxonomy: string, label: string) =>
		createOwnedTerm(admin, taxonomy, label, ownedTerms);
	const published = async <T extends DraftFixture>(collection: string, draft: Promise<T>) => {
		const fixture = await draft;
		await publishEntryAt(admin, collection, fixture.id);
		return fixture;
	};
	const topic = await term("topic", "ประเด็นที่กรอง");
	const otherTopic = await term("topic", "ประเด็นอื่น");
	const topicFilter: AppliedFilter = {
		label: "ประเด็นสุขภาพ",
		param: "topic",
		value: topic.slug,
		option: topic.label,
	};

	const type = await term("document_type", "ประเภทที่กรอง");
	const otherType = await term("document_type", "ประเภทอื่น");
	const file = await uploadSyntheticPdf(admin);
	const document = (label: string, fields: { type: string; topic: string; year: number }) =>
		published(
			"documents",
			createSyntheticDocument(admin, label, {
				file,
				data: { fiscal_year: fields.year },
				taxonomies: { document_type: [fields.type], topic: [fields.topic] },
			}),
		);
	const matchingFields = { type: type.slug, topic: topic.slug, year: FISCAL_YEAR };
	fixtures.set(DOCUMENTS, {
		filters: [
			{ label: "ประเภทเอกสาร", param: "type", value: type.slug, option: type.label },
			topicFilter,
			{
				label: "ปีงบประมาณ",
				param: "year",
				value: String(FISCAL_YEAR),
				option: String(FISCAL_YEAR),
			},
		],
		matching: await document("clear-matching", matchingFields),
	});
	await document("clear-other-type", { ...matchingFields, type: otherType.slug });
	await document("clear-other-topic", { ...matchingFields, topic: otherTopic.slug });
	await document("clear-other-year", { ...matchingFields, year: FISCAL_YEAR - 1 });

	const area = await term("area", "ตำบลที่กรอง");
	const otherArea = await term("area", "ตำบลอื่น");
	const nameWord = thaiWord();
	const healthService = (label: string, displayName: string, slug: string) =>
		published(
			"health_services",
			createSyntheticHealthService(admin, label, { displayName, taxonomies: { area: [slug] } }),
		);
	fixtures.set(DIRECTORY, {
		filters: [
			{ label: "พื้นที่รับผิดชอบ", param: "area", value: area.slug, option: area.label },
			{ label: "ชื่อหน่วยบริการ", param: "name", value: nameWord },
		],
		matching: await healthService("clear-matching", `รพ.สต.${nameWord}`, area.slug),
	});
	await healthService("clear-other-name", "โรงพยาบาลอื่น", area.slug);
	await healthService("clear-other-area", `รพ.สต.${nameWord}ใต้`, otherArea.slug);
});

test.afterAll(() => removeSuiteFixtures(admin, { terms: ownedTerms }));

for (const list of LIST_FORMS) {
	test(`${list.name}: a submitted filter narrows the list in its address, and the clear link opens the whole list`, async ({
		page,
		browser,
	}) => {
		const { filters, matching } = fixturesOf(list);
		const form = formOf(page, list);
		await page.goto(list.path);
		const whole = await listedTitles(page);
		await expect(clearOf(form), "no filter is applied yet").toHaveCount(0);

		await chooseFilters(form, filters);
		await expect(clearOf(form), "a draft change is not an applied filter").toHaveCount(0);
		await expect(page, "a draft change stays out of the address").toHaveURL(list.path);

		await submitOf(form).click();
		await expect(page).toHaveURL(filteredPath(list));
		expect(await listedTitles(page), "only what every filter keeps").toEqual([matching.title]);
		for (const { label, value } of filters) {
			await expect(form.getByLabel(label), `${label} shows what is applied`).toHaveValue(value);
		}
		await expect(clearOf(form), "the clear link opens the list's own address").toHaveAttribute(
			"href",
			list.path,
		);
		await expectListIdentity(page, list);

		const context = await browser.newContext();
		try {
			const other = await context.newPage();
			await other.goto(page.url());
			expect(await listedTitles(other), "the shared address reproduces the results").toEqual([
				matching.title,
			]);
		} finally {
			await context.close();
		}

		// A draft back to "any" in the first field, a select in every list.
		await form.getByLabel(filters[0].label).selectOption("");
		await expect(
			clearOf(form),
			"a draft change does not take away an applied filter's clear link",
		).toHaveAttribute("href", list.path);

		await clearOf(form).click();
		await expect(page).toHaveURL(list.path);
		expect(await listedTitles(page), "the whole list again").toEqual(whole);
		for (const { label } of filters) {
			await expect(form.getByLabel(label), `${label} is empty again`).toHaveValue("");
		}
		await expect(clearOf(form), "nothing left to clear").toHaveCount(0);
		await expectListIdentity(page, list);
		await expect(submitOf(form), "the button's words").toHaveAccessibleName(list.submit);
	});

	test(`${list.name}: the clear link shows only for a filter the server applied`, async ({
		page,
	}) => {
		const { filters } = fixturesOf(list);
		const form = formOf(page, list);
		const matchesNothing = syntheticSlug("no-such-value");
		for (const query of [
			"page=2",
			"utm_source=synthetic",
			...filters.flatMap(({ param }) => [`${param}=`, `${param}=%20`]),
			...(list.unapplied ?? []),
		]) {
			await page.goto(`${list.path}?${query}`);
			await expect(clearOf(form), `${query} applies no filter`).toHaveCount(0);
		}
		for (const query of [
			...filters.map(({ param, value }) => `${param}=${encodeURIComponent(value)}`),
			`${filters[0].param}=${matchesNothing}`,
		]) {
			await page.goto(`${list.path}?${query}`);
			await expect(clearOf(form), `${query} is applied`).toHaveAttribute("href", list.path);
		}
	});

	// The form carries no page number, so a page past the end of a short list shows the restart.
	test(`${list.name}: submitting from a later page starts the list again, and clearing drops the page too`, async ({
		page,
	}) => {
		const { matching } = fixturesOf(list);
		const form = formOf(page, list);
		const laterPage = `${filteredPath(list)}&page=2`;
		await page.goto(laterPage);
		expect(await listedTitles(page), "the short list has no second page").toEqual([]);

		await submitOf(form).click();
		await expect(page).toHaveURL(filteredPath(list));
		expect(await listedTitles(page), "the filter's first page").toEqual([matching.title]);

		await page.goto(laterPage);
		await clearOf(form).click();
		await expect(page).toHaveURL(list.path);
	});

	test(`${list.name}: Tab goes from the last field to the primary and the clear link, and Enter follows each`, async ({
		page,
	}) => {
		const { filters } = fixturesOf(list);
		const form = formOf(page, list);
		await page.goto(filteredPath(list));
		await form.getByLabel(filters.at(-1)!.label).focus();
		await page.keyboard.press("Tab");
		await expect(submitOf(form)).toBeFocused();
		await page.keyboard.press("Tab");
		await expect(clearOf(form)).toBeFocused();

		await applyThenClearWithEnter(page, list);
	});
}

/** A hero's form and its parts as the page lays them out now (HeroFilterForm.astro). */
const cardForm = (form: Locator) =>
	form.evaluate((form) => {
		const px = (length: number) => Math.round(length);
		const [labels, fields] = [
			[...form.querySelectorAll("label")],
			[...form.querySelectorAll("select, input")],
		];
		const [button, clear] = [form.querySelector("button")!, form.querySelector("a")!];
		if (labels.length !== fields.length || !button || !clear) return "a part is missing";
		const box = (part: Element) => part.getBoundingClientRect();
		const [holder, get, link] = [box(form), box(button), box(clear)];
		const type = (part: Element) => {
			const { fontSize, fontWeight, color } = getComputedStyle(part);
			return [fontSize, fontWeight, color];
		};
		const [look, pill] = [form, button].map((part) => getComputedStyle(part));
		const inside = box(labels[0]).left - holder.left;
		return {
			card: [look.borderTopLeftRadius, look.backgroundColor, look.boxShadow],
			inside: [px(inside), px(box(labels[0]).top - holder.top)],
			after: px(holder.bottom - link.bottom),
			labels: labels.map((label, index) => [
				px(box(fields[index]).top - box(label).bottom),
				...type(label),
			]),
			across: [...fields, button].map((part) => [
				px(box(part).left - holder.left - inside),
				px(holder.right - box(part).right - inside),
				px(box(part).height),
			]),
			fields: fields.map((part) => {
				const field = getComputedStyle(part);
				return [
					field.borderTopWidth,
					field.borderTopColor,
					field.borderTopLeftRadius,
					field.backgroundColor,
					...type(part),
				];
			}),
			apart: [
				...labels.slice(1).map((label, index) => px(box(label).top - box(fields[index]).bottom)),
				px(get.top - box(fields.at(-1)!).bottom),
				px(link.top - get.bottom),
			],
			button: [pill.backgroundColor, pill.borderTopLeftRadius, ...type(button)],
			clear: [
				Math.abs((link.left + link.right) / 2 - (holder.left + holder.right) / 2) <= 1,
				px(link.height),
				...type(clear),
				clear.querySelector("svg") === null,
			],
		};
	});

for (const list of LIST_FORMS) {
	test(`${list.name}: the form is the hero's card at every width: white, radius 28, the lift shadow, each label 6 px over its field, the fields and ${list.submit} as wide as the card and 48 px high, 14 px apart, and ล้างตัวกรอง centred under the button, 44 px high, without an arrow; under the pointer the button turns brand-primary and the link's underline fills, and nothing moves`, async ({
		page,
	}) => {
		const form = formOf(page, list);
		const fields = fixturesOf(list).filters.length;
		await page.goto(filteredPath(list));
		const [white, dark, primary, ink, edge] = [
			await tokenColor(page, "surface-base"),
			await tokenColor(page, "brand-dark"),
			await tokenColor(page, "brand-primary"),
			await tokenColor(page, "text-primary"),
			await tokenColor(page, "border-input"),
		];
		const lift = await tokenShadow(page, "lift");
		const read = async () => ((await form.count()) === 1 ? cardForm(form) : "no form");
		const seen: Record<string, unknown> = {};
		const expected: typeof seen = {};
		for (const width of [320, 375, 639, 640, 768, 1023, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			await expectNoHorizontalScroll(page, `${list.name} at ${width} px`);
			const inside = Math.round(fluid(width, 20, 0.03, 32));
			seen[width] = await read();
			expected[width] = {
				card: ["28px", white, lift],
				inside: [inside, inside],
				after: Math.round(fluid(width, 32, 0.036, 48)),
				labels: Array(fields).fill([6, "16px", "500", ink]),
				across: Array(fields + 1).fill([0, 0, 48]),
				fields: Array(fields).fill(["1px", edge, "14px", white, "16px", "400", ink]),
				apart: Array(fields + 1).fill(14),
				button: [dark, "999px", "16px", "600", white],
				clear: [true, 44, "16px", "600", dark, true],
			};
		}
		// The viewport is the widest here, where a pointer can hover.
		const underline = () =>
			clearOf(form)
				.locator("span")
				.first()
				.evaluate((words) => getComputedStyle(words).borderBottomColor, undefined, {
					timeout: 2_000,
				})
				.catch(() => "no underline");
		const [places, rest] = [await read(), await underline()];
		for (const [name, part] of [
			["the button", submitOf(form)],
			["the link", clearOf(form)],
		] as const) {
			await part.hover();
			await page.waitForTimeout(400);
			const now = await read();
			seen[name] = [
				(await lookOf(part)).background,
				(await underline()) === rest,
				typeof now === "string" || typeof places === "string"
					? now
					: { ...now, button: places.button },
			];
		}
		expected["the button"] = [primary, true, places];
		expected["the link"] = ["rgba(0, 0, 0, 0)", false, places];
		seen.filled = await underline();
		expected.filled = dark;
		expect(seen).toEqual(expected);
	});
}

testAccessibilityAndReflow("the two filtered lists", () => LIST_FORMS.map(filteredPath));

test("the two filtered lists stay accessible and keep visible focus at 375 px", async ({
	page,
}) => {
	await page.setViewportSize(PHONE_VIEWPORT);
	for (const list of LIST_FORMS) {
		await page.goto(filteredPath(list));
		await expectNoAxeViolations(page, `${list.name} at 375 px`);
		await expectVisibleFocusOnEveryStop(page, `${list.name} at 375 px`);
	}
});

test.describe("without client JavaScript", () => {
	test.use({ javaScriptEnabled: false });
	for (const width of [320, 1440]) {
		for (const list of LIST_FORMS) {
			test(`${list.name}: at ${width} px the form applies and the link clears, as a plain form and link`, async ({
				page,
			}) => {
				await page.setViewportSize({ width, height: 900 });
				await applyThenClearWithEnter(page, list);
			});
		}
	}
});
