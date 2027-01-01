// The Contact page and its official channels (#62; spec #51 "Public reads" (Contact),
// "Maps" and "Office Contact plugin", `01` §10, `03` §12).
//
// A citizen reaches the office from /contact: the Office Contact staff saved in the Office Contact
// plugin's settings (telephone, address with an "เปิดแผนที่" link built from the coordinates,
// opening hours, email), the official channels (the native `social` settings and LINE), a card to
// the Feedback page for complaints and feedback (Feature 018 #513; #512 comment 7557355131, item
// 1), and one to the Health Service Directory for facility contacts. No footer shows an official
// channel (#693). An empty value leaves its line out, and /contact still answers with nothing set.
// No map is embedded: the map link opens a new tab with rel="noopener".
//
// The page has Feature 021's look (#714; spec #692 "The pages" (Contact); DESIGN.md §9.10): the
// light hero with the telephone number, large, under the lead and the other details and the
// channels in its white card, centred without a card while no detail and no channel is set, then
// the two routes as Service cards.
//
// The suite drives the single development runtime over public HTTP through the public-page
// harness (third-party request guard, axe with the WCAG 2.2 AA tag set, desktop and 320 px
// widths). It saves synthetic Office Contact values and `social` handles through the native
// settings APIs, the way the Admin saves them, and restores what was there afterwards
// (cms.helpers.ts showOfficeContact says what the native API cannot restore).

import type { Locator, Page } from "@playwright/test";

import {
	devAdminActor,
	SYNTHETIC_FIXTURE_MARK,
	withOfficeContact,
	type CmsActor,
	type OfficeContactValues,
} from "./cms.helpers";
import {
	DESKTOP_VIEWPORT,
	HERO_WIDTHS,
	HOME_CRUMB,
	VIEWPORTS,
	detailOf,
	drawingsPressed,
	drawingsShown,
	edgesUnderForcedColours,
	expect,
	expectBreadcrumb,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	expectTextsWhole,
	expectVisibleFocusOnEveryStop,
	fluid,
	heroFormAsSpecified,
	heroFormOf,
	itemPageKeyboard,
	itemPageMotion,
	itemPageMotionAsSpecified,
	itemsPerRow,
	lightsOf,
	linesOf,
	detailsCardAsSpecified,
	detailsCardLook,
	mapLinkAsSpecified,
	mapLinkLook,
	sectionAround,
	serviceCardAnswers,
	serviceCardTints,
	shownAddress,
	shownBox,
	shownWhole,
	test,
	textStyle,
	tokenColor,
	tokenShadow,
	waveAndNext,
} from "./public.helpers";

const CONTACT_TITLE = "ติดต่อเรา";
const LEAD = "ที่อยู่ เวลาทำการ และช่องทางติดต่อสำนักงานสาธารณสุขอำเภอสอง จังหวัดแพร่";
const CARD_HEADING = "ที่ตั้งและการติดต่อ";
const CHANNELS_TERM = "ช่องทางทางการ";
/** What a channel's chip says after its name, to assistive technology alone. */
const LEAVES_THE_SITE = "(เว็บไซต์ภายนอก) (เปิดในแท็บใหม่)";
/** The drawings of the hero: at its card's corners, or around its centred words. */
const DRAWINGS = ["phone", "heart"];

/** The two routes onward, in order, each a card with its drawing and a tint of its own. */
const ROUTES = [
	{
		title: "ร้องเรียนและเสนอแนะ",
		summary: "ส่งเรื่องร้องเรียน ชมเชย หรือเสนอแนะถึงสำนักงานทางออนไลน์ ได้เลขอ้างอิงไว้ติดตาม",
		href: "/contact/feedback",
		drawing: "complaint",
		tint: "peach",
	},
	{
		title: "ติดต่อหน่วยบริการสุขภาพ",
		summary:
			"ที่อยู่ เวลาทำการ และช่องทางติดต่อของโรงพยาบาลและ รพ.สต. อยู่ในหน่วยบริการสุขภาพที่เกี่ยวข้อง",
		href: "/health-services",
		drawing: "station",
		tint: "sky",
	},
] as const;

/** Every official channel the settings can hold, in the page's order. */
const SEVEN_CHANNELS = [
	"Facebook",
	"LINE",
	"YouTube",
	"X (Twitter)",
	"Instagram",
	"LinkedIn",
	"GitHub",
];

/** A telephone field that holds more than one number. */
const TWO_NUMBERS = "054 000 000 ต่อ 101, 000 000 0000";

let admin: CmsActor;

/** A full synthetic Office Contact and two `social` handles, unique to this run. */
function syntheticContact() {
	const marker = crypto.randomUUID().slice(0, 8);
	return {
		marker,
		values: {
			address: `${SYNTHETIC_FIXTURE_MARK} 123 หมู่ 1 ${marker}\nอำเภอสอง จังหวัดแพร่ 54120`,
			telephone: "054 591 234",
			email: `contact-${marker}@example.invalid`,
			opening_hours: `จันทร์–ศุกร์ 08:30–16:30 น. ${marker}\nเว้นวันหยุดราชการ`,
			coordinates: "18.4686, 100.1834",
			line_url: `https://lin.ee/${marker}`,
		} satisfies OfficeContactValues,
		social: { facebook: `songhealth.${marker}`, youtube: `@songhealth${marker}` },
	};
}

/** The handles that with LINE set all seven channels. */
const sevenHandles = (marker: string) => ({
	facebook: `songhealth.${marker}`,
	youtube: `@songhealth${marker}`,
	twitter: `songhealth${marker}`,
	instagram: `songhealth.${marker}`,
	linkedin: `songhealth-${marker}`,
	github: `songhealth-${marker}`,
});

/** The parts of /contact as the page shows them now. */
function contactParts(page: Page) {
	const main = page.getByRole("main");
	const hero = main.getByTestId("page-hero");
	const card = hero.getByRole("region", { name: CARD_HEADING });
	return {
		main,
		hero,
		breadcrumb: page.getByRole("navigation", { name: "เส้นทางนำทาง" }),
		title: main.getByRole("heading", { level: 1 }),
		lead: hero.getByText(LEAD, { exact: true }),
		/** The number with its label, a link or plain words. */
		telephone: hero.getByTestId("contact-telephone"),
		card,
		email: card.getByRole("link", { name: /@/ }),
		map: card.getByRole("link", { name: /^เปิดแผนที่/ }),
		chips: detailOf(page, CHANNELS_TERM).getByRole("listitem").getByRole("link"),
		/** The list of the two routes, and its cards. */
		list: main.getByRole("list").filter({ has: page.getByRole("article") }),
		routes: main.getByRole("article"),
	};
}

test.use({ viewport: DESKTOP_VIEWPORT });

test.beforeAll(async () => {
	admin = await devAdminActor();
});

test("/contact shows the Office Contact saved in the plugin settings, with a map link built from its coordinates", async ({
	page,
}) => {
	const { values, social } = syntheticContact();
	await withOfficeContact(admin, values, social, async () => {
		const response = await page.goto("/contact");
		expect(response?.status(), "GET /contact").toBe(200);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(CONTACT_TITLE);
		await expectBreadcrumb(page, [HOME_CRUMB], CONTACT_TITLE);
		await expect(page).toHaveTitle(new RegExp(`^${CONTACT_TITLE}`));
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
			"href",
			`${new URL(page.url()).origin}/contact`,
		);
		await expect(page.locator('meta[name="description"]')).toHaveAttribute(
			"content",
			"ที่อยู่ โทรศัพท์ อีเมล เวลาทำการ และช่องทางทางการของสำนักงานสาธารณสุขอำเภอสอง จังหวัดแพร่",
		);

		const location = detailOf(page, "ที่ตั้ง");
		await expect(location).toContainText(values.address.split("\n")[0]);
		await expect(location).toContainText("อำเภอสอง จังหวัดแพร่ 54120");
		const map = location.getByRole("link", { name: "เปิดแผนที่ (เปิดในแท็บใหม่)", exact: true });
		await expect(map).toHaveAttribute(
			"href",
			"https://www.google.com/maps/search/?api=1&query=18.4686%2C100.1834",
		);
		await expect(map).toHaveAttribute("target", "_blank");
		await expect(map).toHaveAttribute("rel", "noopener");
		await expect(page.locator("iframe, embed, object"), "no map is embedded").toHaveCount(0);

		await expect(
			detailOf(page, "อีเมล").getByRole("link", { name: values.email, exact: true }),
		).toHaveAttribute("href", `mailto:${values.email}`);
		expect(
			await detailOf(page, "เวลาทำการ").evaluate((value) => (value as HTMLElement).innerText),
			"the opening hours with their line break",
		).toBe(values.opening_hours);
		await expect(
			page
				.getByRole("main")
				.getByRole("link", { name: `โทรศัพท์ ${values.telephone}`, exact: true }),
		).toHaveAttribute("href", "tel:054591234");
	});
});

/** The names of the district and the province in `lead` that a line breaks inside. */
const brokenNames = (lead: Locator) =>
	lead.evaluate((element) => {
		const text = element.firstChild as Text;
		return ["อำเภอสอง", "จังหวัดแพร่"].filter((name) => {
			const words = document.createRange();
			const start = text.data.indexOf(name);
			words.setStart(text, start);
			words.setEnd(text, start + name.length);
			return new Set([...words.getClientRects()].map(({ top }) => Math.round(top))).size !== 1;
		});
	});

test("the page opens on the light hero: the breadcrumb, the H1, 52 px at most, the lead, whose lines break inside neither the district's name nor the province's, and under โทรศัพท์ the telephone number, with the white card ที่ตั้งและการติดต่อ at their right from 1,024 px and under them below it, its rows ที่ตั้ง, เวลาทำการ, อีเมล, ช่องทางทางการ; the number, the card and each row show only while one is set, and with no card the words stand in the middle with no message in its place; no label ติดต่อ, a phone and a heart that reach no word, and the two routes in every state", async ({
	page,
}) => {
	test.setTimeout(240_000);
	const { values, social } = syntheticContact();
	const { telephone, line_url, ...details } = values;
	const ALL = ["ที่ตั้ง", "เวลาทำการ", "อีเมล", CHANNELS_TERM];
	const cases: Array<
		[name: string, OfficeContactValues, Record<string, string>, number: boolean, terms: string[]]
	> = [
		["every part", values, social, true, ALL],
		["no telephone", { ...details, line_url }, social, false, ALL],
		["no channel", { ...details, telephone }, {}, true, ALL.slice(0, 3)],
		["a channel alone", {}, { facebook: social.facebook }, false, [CHANNELS_TERM]],
		["LINE alone", { line_url }, {}, false, [CHANNELS_TERM]],
		["the address alone", { address: values.address }, {}, false, ["ที่ตั้ง"]],
		["the coordinates alone", { coordinates: values.coordinates }, {}, false, ["ที่ตั้ง"]],
		["the hours alone", { opening_hours: values.opening_hours }, {}, false, ["เวลาทำการ"]],
		["the email alone", { email: values.email }, {}, false, ["อีเมล"]],
		["a telephone and the hours", { telephone, opening_hours: "x" }, {}, true, ["เวลาทำการ"]],
		["the telephone alone", { telephone }, {}, true, []],
		["two numbers alone", { telephone: TWO_NUMBERS }, {}, true, []],
		["one coordinate", { coordinates: "18.4686" }, {}, false, []],
		["nothing", {}, {}, false, []],
	];
	const parts = contactParts(page);
	const { hero, breadcrumb, title, lead, telephone: number, card, routes } = parts;
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [name, contact, handles, withNumber, terms] of cases) {
		await withOfficeContact(admin, contact, handles, async () => {
			const response = await page.goto("/contact");
			const ground = await tokenColor(page, "bg-page");
			seen[name] = {
				status: response?.status(),
				headings: await parts.main.getByRole("heading").allInnerTexts(),
				label: await parts.main.getByText("ติดต่อ", { exact: true }).count(),
				...(terms.length === 0 && {
					words: (await parts.main.innerText()).replace(/\s+/g, " ").trim(),
				}),
				number: (await number.allInnerTexts()).map((words) => words.replace(/\s+/g, " ")),
				terms: await parts.main.getByRole("term").allInnerTexts(),
				maps: await parts.map.count(),
				wave: (await hero.count()) === 1 && (await waveAndNext(hero)),
			};
			expected[name] = {
				status: 200,
				headings: [
					CONTACT_TITLE,
					...(terms.length > 0 ? [CARD_HEADING] : []),
					...ROUTES.map((route) => route.title),
				],
				label: 0,
				// With no card, every word of the page: no message stands in the card's place.
				...(terms.length === 0 && {
					words: [
						"หน้าแรก",
						CONTACT_TITLE,
						CONTACT_TITLE,
						LEAD,
						...(withNumber ? [`โทรศัพท์ ${contact.telephone}`] : []),
						...ROUTES.flatMap(({ title, summary }) => [title, summary]),
					].join(" "),
				}),
				number: withNumber ? [`โทรศัพท์ ${contact.telephone}`] : [],
				terms,
				maps: contact.coordinates === values.coordinates ? 1 : 0,
				wave: { wave: ground, whole: true, next: ground },
			};
			for (const width of HERO_WIDTHS) {
				await page.setViewportSize({ width, height: 900 });
				await expectNoHorizontalScroll(page, `${name} at ${width} px`);
				const last = await shownBox(withNumber ? number : lead);
				const holder = await shownBox(card);
				const withCard = terms.length > 0;
				seen[`${name} at ${width} px`] = {
					form: await heroFormOf(page, {
						hero,
						words: [breadcrumb, title, lead, number],
						title,
						card,
					}),
					size: Math.round((await textStyle(title)).size * 10),
					overCard:
						holder && last && width < 1024
							? Math.round(holder.y - last.y - last.height)
							: undefined,
					routes: await itemsPerRow(routes),
					broken: await brokenNames(lead),
				};
				expected[`${name} at ${width} px`] = {
					form: heroFormAsSpecified(width, {
						words: withNumber ? 4 : 3,
						card: withCard,
						drawings: DRAWINGS,
					}),
					size: Math.round(fluid(width, 30, 0.044, 52) * 10),
					overCard: withCard && width < 1024 ? 36 : undefined,
					routes: width >= 640 ? [2] : [1, 1],
					broken: [],
				};
			}
			await page.setViewportSize(DESKTOP_VIEWPORT);
		});
	}
	expect(seen, "the page in each state").toEqual(expected);
});

test("the telephone number is 34 to 52 px, semibold in Anuphan and brand-dark, 16 to 28 px under the lead, right under its label at 15 px in text-secondary-on-soft; one number is one link, 44 px high and wide at least, whose number alone is underlined under the pointer, and more than one number is plain words at the same size with no underline", async ({
	page,
}) => {
	const { telephone: block, lead } = contactParts(page);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	for (const [name, telephone, href] of [
		["one number", "054-591 234", "tel:054591234"],
		["two numbers", TWO_NUMBERS, null],
	] as const) {
		await withOfficeContact(admin, { telephone }, {}, async () => {
			await page.goto("/contact");
			const [dark, soft] = [
				await tokenColor(page, "brand-dark"),
				await tokenColor(page, "text-secondary-on-soft"),
			];
			const label = block.getByText("โทรศัพท์", { exact: true });
			const number = block.getByText(telephone, { exact: true });
			if ((await block.count()) !== 1) {
				seen[name] = "no telephone";
				expected[name] = "the telephone";
				return;
			}
			for (const width of HERO_WIDTHS) {
				await page.setViewportSize({ width, height: 900 });
				const [over, word, big, whole] = [
					(await shownBox(lead))!,
					(await shownBox(label))!,
					(await shownBox(number))!,
					(await shownBox(block))!,
				];
				const look = await textStyle(number);
				seen[`${name} at ${width} px`] = {
					label: await textStyle(label),
					number: { ...look, size: Math.round(look.size * 10) },
					font: await number.evaluate((one) => getComputedStyle(one).fontFamily.slice(0, 9)),
					gaps: [
						Math.round(word.y - over.y - over.height),
						Math.round(big.y - word.y - word.height),
					],
					target: whole.height >= 44 && whole.width >= 44,
				};
				expected[`${name} at ${width} px`] = {
					label: { size: 15, weight: "400", colour: soft, underline: false },
					number: {
						size: Math.round(fluid(width, 34, 0.046, 52) * 10),
						weight: "600",
						colour: dark,
						underline: false,
					},
					font: expect.stringMatching(/^"?Anuphan/) as unknown,
					gaps: [Math.round(fluid(width, 16, 0.024, 28)), 0],
					target: true,
				};
			}
			await page.setViewportSize(DESKTOP_VIEWPORT);
			await number.hover();
			seen[name] = {
				href: await block.getAttribute("href"),
				links: await block.evaluate(
					(one) => (one.matches("a") ? 1 : 0) + one.querySelectorAll("a").length,
				),
				pointed: [(await textStyle(label)).underline, (await textStyle(number)).underline],
				line: await number.evaluate((one) => {
					const { textDecorationThickness, textUnderlineOffset } = getComputedStyle(one);
					return [textDecorationThickness, textUnderlineOffset];
				}),
			};
			expected[name] = {
				href,
				links: href === null ? 0 : 1,
				pointed: [false, href !== null],
				line: href === null ? ["auto", "auto"] : ["3px", "6px"],
			};
		});
	}
	expect(seen, "the telephone").toEqual(expected);
});

test("the card is white, radius 28, with the lift shadow: its H2 at 22 px, 14 px under it each term at 14 px over its value at 16 px, 20 px between two rows, with no icon tile and no line; the address and the hours keep their line breaks; เปิดแผนที่, 6 px under the address, and the email are underlined semibold words in brand-dark with a 20 px icon before, 44 px high, whose underline thickens under the pointer, when the card stays as it is; the drawings at its corners take no press", async ({
	page,
}) => {
	const { values, social } = syntheticContact();
	const { hero, card, map, email } = contactParts(page);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await withOfficeContact(admin, values, social, async () => {
		await page.goto("/contact");
		const [dark, primary] = [
			await tokenColor(page, "brand-dark"),
			await tokenColor(page, "brand-primary"),
		];
		const address = card.getByRole("definition").first().getByRole("paragraph");
		const hours = card.getByRole("definition").nth(1);
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			const [place, link] = [await shownBox(address), await shownBox(map)];
			seen[width] = (await card.count()) === 1 && {
				parts: await detailsCardLook(card),
				map: (await map.count()) === 1 && (await mapLinkLook(map)),
				mapUnder: place && link && Math.round(link.y - place.y - place.height),
			};
			expected[width] = {
				parts: await detailsCardAsSpecified(page, width, 4, 20),
				map: await mapLinkAsSpecified(page),
				mapUnder: 6,
			};
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
		if ((await email.count()) !== 1) {
			seen.email = "no card";
			expected.email = "the email in the card";
			return;
		}
		seen.words = [await address.innerText(), await hours.innerText()];
		expected.words = [values.address, values.opening_hours];
		const mail = () =>
			email.evaluate((link) => {
				const icon = link.querySelector("svg")!;
				const style = getComputedStyle(link);
				return {
					icon: [
						icon.classList.contains("lucide-mail"),
						icon.getBoundingClientRect().width,
						getComputedStyle(icon).color,
						icon.getAttribute("aria-hidden"),
						link.querySelectorAll("svg").length,
					],
					line: [style.textDecorationLine, style.textDecorationThickness],
					look: [style.color, style.fontWeight, link.getBoundingClientRect().height],
					under: Math.round(
						link.getBoundingClientRect().top -
							link.closest("dl > div")!.querySelector("dt")!.getBoundingClientRect().bottom,
					),
				};
			});
		const mailAs = (thickness: string) => ({
			icon: [true, 20, primary, "true", 1],
			line: ["underline", thickness],
			look: [dark, "600", 44],
			under: 6,
		});
		seen.email = await mail();
		expected.email = mailAs("auto");
		const rest = [await detailsCardLook(card), await shownBox(card)];
		for (const [name, link, look, pointed] of [
			["map", map, () => mapLinkLook(map), await mapLinkAsSpecified(page, true)],
			["email", email, mail, mailAs("2px")],
		] as const) {
			await link.hover();
			await page.waitForTimeout(400);
			seen[`${name} under the pointer`] = [
				await look(),
				await detailsCardLook(card),
				await shownBox(card),
			];
			expected[`${name} under the pointer`] = [pointed, ...rest];
		}
		seen.pressed = new Set(await drawingsPressed(hero));
		expected.pressed = new Set([false]);
	});
	expect(seen, "the details card").toEqual(expected);
});

test("an invalid พิกัด leaves out only เปิดแผนที่: the address and every other row stay as they are; an email that is not one address is plain text", async ({
	page,
}) => {
	// #510: out of range, degrees-minutes-seconds and a space-only separator, each beside a full
	// Office Contact.
	const { values, social } = syntheticContact();
	const seen: Record<string, unknown> = {};
	const expected: Record<string, unknown> = {};
	for (const coordinates of [
		"90.0001, 100.1834",
		`18°28'08.8"N 100°11'00.2"E`,
		"18.4686 100.1834",
	]) {
		await withOfficeContact(admin, { ...values, coordinates }, social, async () => {
			await page.goto("/contact");
			seen[coordinates] = {
				terms: await contactParts(page).card.getByRole("term").allTextContents(),
				address: (await detailOf(page, "ที่ตั้ง").innerText()).trim(),
				map: await page.getByRole("link", { name: /เปิดแผนที่/ }).count(),
			};
		});
		expected[coordinates] = {
			terms: ["ที่ตั้ง", "เวลาทำการ", "อีเมล", CHANNELS_TERM],
			address: values.address,
			map: 0,
		};
	}
	const email = "a@example.invalid, b@example.invalid";
	await withOfficeContact(admin, { email }, {}, async () => {
		await page.goto("/contact");
		const value = detailOf(page, "อีเมล");
		seen.email = [await value.innerText(), await value.locator("a, svg").count()];
		seen.emailUnderlined = (await textStyle(value)).underline;
	});
	expected.email = [email, 0];
	expected.emailUnderlined = false;
	expect(seen, "each invalid พิกัด, and two addresses").toEqual(expected);
});

test("/contact links the official channels that are set, each in a new tab, and no footer shows them", async ({
	page,
}) => {
	const { values, social, marker } = syntheticContact();
	const expected = [
		[`Facebook ${LEAVES_THE_SITE}`, `https://www.facebook.com/songhealth.${marker}`],
		[`LINE ${LEAVES_THE_SITE}`, `https://lin.ee/${marker}`],
		[`YouTube ${LEAVES_THE_SITE}`, `https://www.youtube.com/@songhealth${marker}`],
	];
	await withOfficeContact(admin, values, social, async () => {
		for (const path of ["/contact", "/"]) {
			await page.goto(path);
			await expect(
				page.getByRole("contentinfo").locator('a[target="_blank"]'),
				`the footer of ${path} (#693)`,
			).toHaveCount(0);
		}
		await page.goto("/contact");
		const { chips } = contactParts(page);
		expect(
			{
				links: await chips.evaluateAll((links) =>
					links.map((link) =>
						["href", "target", "rel"].map((attribute) => link.getAttribute(attribute)),
					),
				),
				named: await Promise.all(
					expected.map(([name]) => page.getByRole("link", { name, exact: true }).count()),
				),
			},
			"the channels",
		).toEqual({
			links: expected.map(([, href]) => [href, "_blank", "noopener"]),
			named: [1, 1, 1],
		});
	});
});

test("each channel is a chip with its name and, 6 px after it, the 16 px arrow-up-right alone, no brand mark: a pill of surface-soft with a 1 px border-default edge, brand-primary under the pointer, 15 px medium words in text-primary, 16 px inside its sides, 44 px high; the chips stand 6 px under their term and 8 px apart, and all seven stay inside the card at every width, wrapping where one row has no room", async ({
	page,
}) => {
	const { values, marker } = syntheticContact();
	const { card, chips } = contactParts(page);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await withOfficeContact(admin, values, sevenHandles(marker), async () => {
		await page.goto("/contact");
		const look = () =>
			chips.evaluateAll((all) =>
				all.map((chip) => {
					const style = getComputedStyle(chip);
					const icons = [...chip.querySelectorAll("svg, img")];
					const name = document.createRange();
					name.selectNodeContents(
						[...chip.childNodes].find((node) => node.textContent?.trim()) ?? chip,
					);
					const said = name.getBoundingClientRect();
					const box = chip.getBoundingClientRect();
					const last = icons.at(-1)?.getBoundingClientRect();
					return {
						across: last && [
							Math.round(said.left - box.left),
							Math.round(last.left - said.right),
							Math.round(box.right - last.right),
						],
						words: [...chip.childNodes]
							.filter((node) => node.nodeType === Node.TEXT_NODE)
							.map((node) => node.textContent?.trim())
							.join(""),
						icons: icons.map((icon) => [
							icon.classList.contains("lucide-arrow-up-right"),
							icon.getBoundingClientRect().width,
							icon.getAttribute("aria-hidden"),
						]),
						text: [style.fontSize, style.fontWeight, style.color, style.textDecorationLine],
						pill: [style.backgroundColor, style.borderTopWidth, style.borderTopLeftRadius],
						edge: style.borderTopColor,
					};
				}),
			);
		const edge = await tokenColor(page, "border-default");
		const chipAs = async (words: string) => ({
			words,
			// 16 px of room and the 1 px edge at each side.
			across: [17, 6, 17],
			icons: [[true, 16, "true"]],
			text: ["15px", "500", await tokenColor(page, "text-primary"), "none"],
			pill: [await tokenColor(page, "surface-soft"), "1px", "999px"],
			edge,
		});
		const all = await Promise.all(SEVEN_CHANNELS.map(chipAs));
		seen.look = await look();
		expected.look = all;
		for (const width of HERO_WIDTHS) {
			await page.setViewportSize({ width, height: 900 });
			const holder = await shownBox(card);
			const term = await shownBox(card.getByRole("term").last());
			const boxes = await chips.evaluateAll((links) =>
				links.map((link) => link.getBoundingClientRect().toJSON() as DOMRect),
			);
			const gaps = boxes.slice(1).map((box, index) => {
				const before = boxes[index];
				return Math.round(box.y > before.y + 1 ? box.y - before.bottom : box.x - before.right);
			});
			seen[width] = {
				count: boxes.length,
				gaps: [...new Set(gaps)],
				heights: [...new Set(boxes.map((box) => Math.round(box.height)))],
				under: term && boxes[0] && Math.round(boxes[0].y - term.y - term.height),
				outside: boxes.filter(
					(box) => !holder || box.x < holder.x || box.right > holder.x + holder.width,
				).length,
				wraps: new Set(boxes.map((box) => Math.round(box.y))).size > 1,
			};
			expected[width] = {
				count: 7,
				gaps: [8],
				heights: [44],
				under: 6,
				outside: 0,
				// At 1,023 px the card is as wide as the page, and the seven share a row.
				wraps: width !== 1023,
			};
		}
		await page.setViewportSize(DESKTOP_VIEWPORT);
		if ((await chips.count()) > 0) await chips.first().hover();
		await page.waitForTimeout(400);
		seen.pointed = (await look()).map((chip) => chip.edge);
		expected.pointed = [await tokenColor(page, "brand-primary"), ...Array<string>(6).fill(edge)];
	});
	expect(seen, "the chips").toEqual(expected);
});

test("the two routes are Service cards on the page's tint, ร้องเรียนและเสนอแนะ in peach with a complaint, then ติดต่อหน่วยบริการสุขภาพ in sky with a station: each one link named by its H2 alone over its sentence, with no button words; one to a row below 640 px and two from 640 px, all of a row as high, 12 px apart, 16 px from 768 px and 24 px from 1,100 px, with the same room over and under them", async ({
	page,
}) => {
	await page.goto("/contact");
	const { list, routes: cards } = contactParts(page);
	const seen: Record<string, unknown> = {
		cards: await cards.evaluateAll((all) =>
			all.map((card) => [
				card.querySelector("h2")?.textContent.trim(),
				[...card.querySelectorAll("a")].map((link) => link.getAttribute("href")),
				card.querySelectorAll("svg.lucide-arrow-right").length,
				card.querySelectorAll("svg.lucide").length,
			]),
		),
		named: await Promise.all(
			ROUTES.map(({ title }) => cards.getByRole("link", { name: title, exact: true }).count()),
		),
		drawings: (await list.count()) === 1 && (await drawingsShown(list)),
		tints: await serviceCardTints(cards),
		sameTab: await cards.locator("a[target]").count(),
	};
	const expected: typeof seen = {
		cards: ROUTES.map(({ title, href }) => [title, [href], 1, 1]),
		named: [1, 1],
		drawings: { names: ROUTES.map(({ drawing }) => drawing), hidden: true },
		tints: await Promise.all(ROUTES.map(({ tint }) => tokenColor(page, tint))),
		sameTab: 0,
	};
	const ground = await tokenColor(page, "bg-page");
	for (const width of [320, 375, 639, 640, 767, 768, 1023, 1024, 1099, 1100, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const [first, second] = [await shownBox(cards.nth(0)), await shownBox(cards.nth(1))];
		const wide = width >= 640;
		const room = Math.round(fluid(width, 28, 0.04, 56));
		seen[width] = first &&
			second && {
				lines: [await linesOf(cards.nth(0)), await linesOf(cards.nth(1))],
				rows: await itemsPerRow(cards),
				apart: Math.round(
					wide ? second.x - first.x - first.width : second.y - first.y - first.height,
				),
				alike: !wide || Math.abs(first.height - second.height) < 1,
				section: await sectionAround(list),
			};
		expected[width] = {
			lines: ROUTES.map(({ title, summary }) => [title, summary]),
			rows: wide ? [2] : [1, 1],
			apart: width >= 1100 ? 24 : width >= 768 ? 16 : 12,
			alike: true,
			section: [ground, room, room],
		};
	}
	expect(seen, "the two routes").toEqual(expected);
});

test("each route opens its page from its drawing, its sentence, its lower corner and by Enter: the Feedback page, and the Health Service Directory; under the pointer and on the keyboard's focus it takes the lifted shadow, and with motion allowed it rises 4 px", async ({
	page,
}) => {
	test.setTimeout(60_000);
	const seen: Record<string, unknown> = {};
	const expected: typeof seen = {};
	await page.goto("/contact");
	const lifted = await tokenShadow(page, "lift");
	for (const [index, { title, href, summary }] of ROUTES.entries()) {
		const card = contactParts(page).routes.nth(index);
		seen[title] = await serviceCardAnswers(page, "/contact", card, [
			card.locator('[data-testid^="drawing-"]'),
			card.getByText(summary, { exact: true }),
		]);
		expected[title] = { opened: [href], shadows: ["none", lifted, lifted], risen: href };
	}
	expect(seen).toEqual(expected);
});

test("/contact moves only when motion is allowed: its hero, its number and its card show at once, each drawing there plays one round, and a route below the window waits and shows as it comes in or takes the keyboard's focus; with reduced motion preferred, and on paper, nothing moves; under forced colours the card, each chip and each route keep an edge, and the hero draws no light", async ({
	page,
}) => {
	const { values, social } = syntheticContact();
	const { hero, title, lead, telephone, card, chips, routes } = contactParts(page);
	await withOfficeContact(admin, values, social, async () => {
		const motion = await itemPageMotion(page, "/contact", {
			hero,
			parts: [title, lead, telephone, card],
			last: routes.last(),
		});
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto("/contact");
		const surfaces = routes.getByTestId("service-surface");
		const edges = await edgesUnderForcedColours(page, [
			card,
			...[0, 1, 2].map((index) => chips.nth(index)),
			surfaces.nth(0),
			surfaces.nth(1),
		]);
		await page.emulateMedia({ forcedColors: "active" });
		expect({ ...motion, edges, lights: await lightsOf(hero) }).toEqual({
			...itemPageMotionAsSpecified(DRAWINGS, 4),
			edges: Array(6).fill(true),
			lights: [],
		});
	});
});

test.describe("without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("/contact shows its words, its number, its card and the two routes whole, at 375 and 1440 px, and a route opens its page", async ({
		page,
	}) => {
		const { values, social } = syntheticContact();
		await withOfficeContact(admin, values, social, async () => {
			const { breadcrumb, title, lead, telephone, card, routes } = contactParts(page);
			const seen: Record<string, unknown> = {};
			for (const width of [375, 1440]) {
				await page.setViewportSize({ width, height: 900 });
				await page.goto("/contact");
				const whole: boolean[] = [];
				for (const part of [
					breadcrumb,
					title,
					lead,
					telephone,
					card,
					routes.first(),
					routes.last(),
				]) {
					if ((await part.count()) === 1) await part.scrollIntoViewIfNeeded();
					whole.push(await shownWhole(part));
				}
				seen[width] = whole;
			}
			if ((await routes.count()) > 0) {
				await routes.first().getByRole("link").click();
				await page.waitForURL("/contact/feedback");
			}
			seen.opened = shownAddress(page);
			const whole = Array<boolean>(7).fill(true);
			expect(seen).toEqual({ 375: whole, 1440: whole, opened: "/contact/feedback" });
		});
	});
});

test.describe("accessibility and reflow", () => {
	for (const [width, viewport] of Object.entries(VIEWPORTS)) {
		test(`axe reports no WCAG 2.2 AA violation and focus stays visible on /contact at the ${width} width`, async ({
			page,
		}) => {
			await page.setViewportSize(viewport);
			const check = async (label: string) => {
				const response = await page.goto("/contact");
				expect(response?.status(), `GET /contact ${label}`).toBe(200);
				await expectNoAxeViolations(page, `/contact ${label} at ${width}`);
				await expectVisibleFocusOnEveryStop(page, `/contact ${label} at ${width}`);
			};
			const { values, social } = syntheticContact();
			await withOfficeContact(admin, values, social, () => check("with Office Contact set"));
			await withOfficeContact(admin, { telephone: values.telephone }, {}, () =>
				check("with the telephone number alone"),
			);
			await withOfficeContact(admin, {}, {}, () => check("with nothing set"));
		});
	}

	test("the keyboard goes from the breadcrumb to the number, the map, the email, the channels and the two routes, each ring whole and through no text, and every target is 44 px high and wide at least", async ({
		page,
	}) => {
		const { values, social } = syntheticContact();
		await withOfficeContact(admin, values, social, async () => {
			await page.goto("/contact");
			const { main, hero, breadcrumb, list } = contactParts(page);
			expect(
				await itemPageKeyboard(page, { main, breadcrumb, parts: [hero, list], stops: 8 }),
			).toEqual({
				order: [
					"tel:054591234",
					"https://www.google.com/maps/search/?api=1&query=18.4686%2C100.1834",
					`mailto:${values.email}`,
					`https://www.facebook.com/${social.facebook}`,
					values.line_url,
					`https://www.youtube.com/${social.youtube}`,
					"/contact/feedback",
					"/health-services",
				],
				small: [[], [], [], []],
				crossed: [],
			});
		});
	});

	test("every text of /contact is whole from 320 to 1,440 px, as it is, with SC 1.4.12's spacing and at a text size of 200%, and no drawing reaches a word: with two telephone numbers, a long address, a long email address and all seven channels, with one long number, and with the number alone", async ({
		page,
		playwright,
		baseURL,
	}) => {
		test.setTimeout(240_000);
		const { values, marker } = syntheticContact();
		const long = {
			...values,
			telephone: TWO_NUMBERS,
			address: `${SYNTHETIC_FIXTURE_MARK} อาคารศูนย์ราชการประจำอำเภอ ชั้นที่สอง เลขที่ 999/99 หมู่ที่ 11 ถนนยันตรกิจโกศล ตำบลบ้านกลาง ${marker}\nอำเภอสอง จังหวัดแพร่ 54120`,
			email: `songhealth-district-public-health-office-${crypto.randomUUID()}@example.invalid`,
		};
		const states: Array<[string, OfficeContactValues, Record<string, string>]> = [
			["the longest of every part", long, sevenHandles(marker)],
			["one long number", { ...long, telephone: "(+66) 54 - 591 - 234 - 567" }, {}],
			["the number alone", { telephone: TWO_NUMBERS }, {}],
		];
		const faults: string[] = [];
		for (const [name, contact, social] of states) {
			await withOfficeContact(admin, contact, social, () =>
				expectTextsWhole({ page, playwright, baseURL }, [
					[`/contact, ${name}`, (at) => at.goto("/contact")],
				]).catch((error: Error) => void faults.push(error.message)),
			);
		}
		expect(faults).toEqual([]);
	});
});
