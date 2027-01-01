// The demo dataset's commands (#66; spec #51 "Demo dataset", approved Q4): install the dataset that
// scripts/demo-dataset/content.ts defines on the development runtime, or take it away.
//
//   scripts/dev-runtime-env.sh node scripts/demo-dataset.ts add
//   scripts/dev-runtime-env.sh node scripts/demo-dataset.ts remove
//   scripts/dev-runtime-env.sh node scripts/demo-dataset.ts links
//
// `links` changes nothing: it prints a line for each entry of the dataset that has lost a link, and
// nothing when none has. scripts/dev-runtime-residue.sh counts them, and `add` gives them back.
//
// Each command reads the runtime through the native API, plans with scripts/demo-dataset/plan.ts,
// applies the plan, then reads the runtime again and plans once more: anything still planned fails
// the command (exit 1). A second `add` therefore finds nothing to do. The commands act as the
// development Administrator dev@emdash.local, whose PAT file SONGHEALTH_DEV_ACCESS names
// (cms.helpers.ts devAdminActor). Only the development-only setup/dev-bypass makes that account, so
// the commands cannot run against production. The PAT is never printed. The origin is
// PLAYWRIGHT_BASE_URL, else http://127.0.0.1:4324.
//
// On the rehearsal machine (#458; Product Owner, #458 comment 7209607314), the PAT file
// SONGHEALTH_REHEARSAL_ACCESS names acts instead: one of the machine's own Administrators, under
// songhealth.invalid (plan.ts rehearsalActorRefusal), reached through the tunnel to its
// application (scripts/rehearsal/vm.sh tunnel; scripts/rehearsal-pictures.ts token makes the PAT):
//
//   SONGHEALTH_REHEARSAL_ACCESS=<PAT file> PLAYWRIGHT_BASE_URL=http://127.0.0.1:14321 \
//     node scripts/demo-dataset.ts add

import { readFile } from "node:fs/promises";

import { chromium, type Page } from "@playwright/test";

import { escapeHtml } from "../src/lib/search-matcher.ts";
import { ANUPHAN, MITR, type FontFace } from "../src/lib/typefaces.ts";
import * as helpers from "../tests/browser/cms.helpers.ts";
import { demoDataset } from "./demo-dataset/content.ts";
import {
	DEMO_MENU_CLASS,
	DEMO_PREFIX,
	addSteps,
	entryName,
	lostLinks,
	menuItemFields,
	planAdd,
	planRemove,
	rehearsalActorRefusal,
	removeSteps,
	type DemoMedia,
	type OnePageContent,
	type PdfText,
	type LiveEntry,
	type LiveMedia,
	type LiveMenuItem,
	type LiveState,
	type LiveTerm,
	type MediaRef,
} from "./demo-dataset/plan.ts";

const ORIGIN = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4324";
const USAGE = "usage: node scripts/demo-dataset.ts add|remove|links";

/**
 * A media item as the native media API lists or uploads it (emdash 1.1.0
 * src/database/repositories/media.ts MediaItem).
 */
interface MediaItem extends LiveMedia {
	mimeType: string;
	size: number | null;
	storageKey: string;
}

/** The runtime's state, with each demo media item in full. */
interface RuntimeState extends LiveState {
	media: MediaItem[];
}

/** One native request. A refusal throws, saying what was being done. */
async function call(
	admin: helpers.CmsActor,
	what: string,
	path: string,
	options: helpers.CmsRequestOptions = {},
): Promise<helpers.NativeResult> {
	const result = await helpers.cmsRequest(admin, path, options);
	if (!result.ok) throw new Error(`${what}: ${helpers.nativeRefusalOf(result)}`);
	return result;
}

/** An entry read alone, for its publication instant and the entries it links to by field. */
async function readLinked(
	admin: helpers.CmsActor,
	{ collection, id }: { collection: string; id: string },
) {
	const read = await helpers.readEntry(admin, collection, id);
	if (!read.ok) throw new Error(`reading ${collection}/${id}: ${helpers.nativeRefusalOf(read)}`);
	return helpers.nativeItemOf(read) as unknown as {
		publishedAt: string;
		references: Record<string, { children: { id: string; slug: string }[] }>;
	};
}

/** Every entry on the runtime, with the links of the dataset's own. */
async function readEntries(admin: helpers.CmsActor): Promise<LiveEntry[]> {
	const linked = new Set(
		demoDataset(new Date())
			.entries.filter(({ references }) => references)
			.map(entryName),
	);
	const schema = await call(admin, "listing the collections", "/_emdash/api/schema/collections");
	const entries: LiveEntry[] = [];
	for (const { slug: collection } of helpers.nativeItemsOf(schema) as { slug: string }[]) {
		for (const trashed of [false, true]) {
			const path = `/_emdash/api/content/${collection}${trashed ? "/trash" : ""}`;
			for (const item of await helpers.listNativeItems(admin, path)) {
				const { title } = helpers.dataOfItem(item);
				entries.push({
					collection,
					id: String(item.id),
					slug: typeof item.slug === "string" ? item.slug : null,
					title: typeof title === "string" ? title : "",
					status: String(item.status),
					trashed,
				});
			}
		}
	}
	// The native list gives no links; an entry read alone holds them by field (emdash 1.1.0
	// src/api/handlers/content.ts).
	for (const entry of entries) {
		if (entry.trashed || !linked.has(entryName(entry))) continue;
		entry.links = Object.fromEntries(
			Object.entries((await readLinked(admin, entry)).references).map(([field, { children }]) => [
				field,
				children.map(({ slug }) => slug),
			]),
		);
	}
	return entries;
}

/** The runtime's state, as the planner reads it, with each demo media item in full. */
async function readRuntime(admin: helpers.CmsActor): Promise<RuntimeState> {
	const entries = await readEntries(admin);
	const taxonomies = await call(admin, "listing the taxonomies", "/_emdash/api/taxonomies");
	const terms: LiveTerm[] = [];
	for (const { name } of helpers.nativeDataOf(taxonomies)!.taxonomies as { name: string }[]) {
		const listed = await call(
			admin,
			`listing the ${name} terms`,
			`/_emdash/api/taxonomies/${name}/terms`,
			{
				searchParams: { includeCounts: "false" },
			},
		);
		// A hierarchical taxonomy lists its terms as a tree (emdash 1.1.0
		// src/api/handlers/taxonomies.ts).
		type TermNode = { slug: string; children?: TermNode[] };
		const walk = (nodes: TermNode[]): void => {
			for (const node of nodes) {
				terms.push({ taxonomy: name, slug: node.slug });
				walk(node.children ?? []);
			}
		};
		walk(helpers.nativeDataOf(listed)!.terms as TermNode[]);
	}
	// `q` matches part of a filename (emdash 1.1.0 src/database/repositories/media.ts
	// applyListFilters).
	const media = (await helpers.listNativeItems(admin, "/_emdash/api/media", {
		q: DEMO_PREFIX,
	})) as unknown as MediaItem[];
	const menus: Record<string, LiveMenuItem[]> = {};
	for (const { name } of helpers.nativeItemsOf(
		await call(admin, "listing the menus", "/_emdash/api/menus"),
	) as { name: string }[]) {
		const read = await call(admin, `reading the menu ${name}`, `/_emdash/api/menus/${name}`);
		menus[name] = helpers.nativeDataOf(read)!.items as LiveMenuItem[];
	}
	const contact = await call(
		admin,
		"reading Office Contact",
		`/_emdash/api/admin/plugins/${helpers.OFFICE_CONTACT_PLUGIN_ID}/settings`,
	);
	const settings = await call(admin, "reading the site settings", "/_emdash/api/settings");
	return {
		entries,
		terms,
		media,
		menus,
		officeContact: helpers.nativeDataOf(contact)!.values as LiveState["officeContact"],
		social: (helpers.nativeDataOf(settings)!.social ?? {}) as Record<string, string>,
	};
}

/** An A4 sheet in CSS pixels: 210 × 297 mm at 96 pixels to the inch. */
const A4_SHEET = { width: 794, height: 1123 };

/**
 * A date as a One Page writes it, such as "3 พฤศจิกายน 2569": on the Bangkok calendar day, with the
 * Buddhist Era year of the `th-TH` locale's default calendar (src/lib/thai-date.ts says why).
 */
const ONE_PAGE_DATE = new Intl.DateTimeFormat("th-TH", {
	dateStyle: "long",
	timeZone: "Asia/Bangkok",
});

/**
 * A One Page's sheet (#149; spec #144 "Demo dataset"). Its colours are the site's tokens
 * (src/styles/global.css), and its text keeps at least 4.5:1 against what is behind it, as WCAG
 * 2.2 SC 1.4.3 asks of an image of text. The photos fill the middle of the sheet, from 305 to 818
 * px, as the office's own One Pages show theirs (spec #144 "Problem Statement"). The sheet is
 * portrait, so a card shows it whole (src/components/CardPicture.astro).
 */
function onePageSheet({ title, heldAt, place, summary, photos }: OnePageContent): string {
	return `<style>
* { box-sizing: border-box; margin: 0; }
body { display: flex; flex-direction: column; height: 100vh; font-family: "Anuphan";
  color: #16211d; background: #ffffff; }
header { display: flex; flex-direction: column; gap: 12px; height: 305px; padding: 36px 56px;
  color: #ffffff; background: #0b6b57; }
.mark { align-self: start; border: 2px solid #f3c95f; border-radius: 999px; padding: 2px 16px;
  font-size: 15px; }
.office { font-size: 18px; font-weight: 600; }
h1 { font: 600 32px/1.4 "Mitr", "Anuphan"; }
.when { margin-top: auto; font-size: 18px; }
.photos { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; height: 513px;
  padding: 32px 56px; }
.photos div { border-radius: 16px; }
.story { flex: 1; margin: 0 56px 32px; padding: 28px 32px; border-left: 8px solid #f3c95f;
  border-radius: 16px; background: #eaf5f0; font-size: 22px; line-height: 1.7; }
footer { padding: 20px 56px; color: #ffffff; background: #0b6b57; font-size: 15px; }
</style><header><p class="mark">One Page ตัวอย่าง — ไม่ใช่ภาพประชาสัมพันธ์จริง</p>
<p class="office">สำนักงานสาธารณสุขอำเภอสอง จังหวัดแพร่</p><h1>${escapeHtml(title)}</h1>
<p class="when">${ONE_PAGE_DATE.format(new Date(heldAt))} ณ ${escapeHtml(place)}</p></header>
<div class="photos">${photos
		.map(
			([from, to]) =>
				`<div style="background: linear-gradient(to bottom right, ${from}, ${to})"></div>`,
		)
		.join("")}</div>
<p class="story">${escapeHtml(summary)}</p><footer>สำนักงานสาธารณสุขอำเภอสอง จังหวัดแพร่</footer>`;
}

/**
 * A printer of the demo PDFs and One Pages, in the site's own Mitr and Anuphan
 * (src/lib/typefaces.ts) through Playwright's Chromium.
 *
 * - A PDF is a one-page A4 document (Product Owner, 2026-10-31: #66 comment 6541144669): a
 *   standard PDF font has no Thai glyphs. `page.pdf()` prints through Chromium's Page.printToPDF
 *   (@playwright/test 1.63.0, playwright-core lib/coreBundle.js), which embeds the fonts the page
 *   uses, so any PDF viewer shows the Thai.
 * - A One Page is a JPEG of an A4 sheet at twice its CSS size, 1588 × 2246, near the 1808 × 2560
 *   of the office's own (tests/browser/cms.helpers.ts ONE_PAGE_SIZE), so its small print reads
 *   when it opens at full size (spec #144 user story 17). Its page has twice the device pixels,
 *   which a screenshot takes by default (@playwright/test 1.63.0, playwright-core
 *   types/types.d.ts, the screenshot option `scale`).
 */
async function sheetPrinter() {
	const face = async (family: string, { weight, file, unicodeRange }: FontFace) =>
		`@font-face { font-family: "${family}"; font-weight: ${weight}; src: url(data:font/woff2;base64,${(
			await readFile(new URL(`../src/assets/fonts/${file}`, import.meta.url))
		).toString("base64")}) format("woff2"); unicode-range: ${unicodeRange.join(", ")}; }`;
	const fonts = (
		await Promise.all([
			...ANUPHAN.map((file) => face("Anuphan", file)),
			...MITR.map((file) => face("Mitr", file)),
		])
	).join("");
	const browser = await chromium.launch();
	const [page, sheetPage] = await Promise.all([
		browser.newPage(),
		browser.newPage({ viewport: A4_SHEET, deviceScaleFactor: 2 }),
	]).catch(async (error: unknown) => {
		await browser.close();
		throw error;
	});
	/**
	 * Show `html` on `target` in the site's fonts, once the fonts the page uses are ready. A PDF
	 * would otherwise print without them: `page.pdf()` prints at once, where a screenshot first waits
	 * for `document.fonts.ready` (@playwright/test 1.63.0, playwright-core lib/coreBundle.js, the
	 * PDF `generate` and `_preparePageForScreenshot`).
	 */
	const show = async (target: Page, html: string) => {
		await target.setContent(
			`<!doctype html><html lang="th"><meta charset="utf-8"><style>${fonts}</style>${html}`,
			{ waitUntil: "load" },
		);
		await target.evaluate(() => document.fonts.ready.then(() => undefined));
	};
	return {
		async pdf({ title, summary }: PdfText) {
			// The colours are the site's brand-dark, brand-primary and text-secondary
			// (src/styles/global.css).
			await show(
				page,
				`<style>
body { font-family: "Anuphan"; margin: 0; padding: 64px; color: #123c33; }
.mark { display: inline-block; border: 2px solid #0b6b57; border-radius: 8px; padding: 4px 12px;
  color: #0b6b57; }
h1 { font: 600 22pt/1.4 "Mitr", "Anuphan"; } p { font-size: 14pt; line-height: 1.6; } .office { color: #65736d; }
</style><p class="mark">เอกสารตัวอย่าง — ไม่ใช่เอกสารราชการจริง</p><h1>${escapeHtml(title)}</h1>
<p class="office">สำนักงานสาธารณสุขอำเภอสอง จังหวัดแพร่</p>${summary ? `<p>${escapeHtml(summary)}</p>` : ""}`,
			);
			return new Uint8Array(await page.pdf({ format: "A4", printBackground: true }));
		},
		async onePage(content: OnePageContent) {
			await show(sheetPage, onePageSheet(content));
			return new Uint8Array(await sheetPage.screenshot({ type: "jpeg", quality: 85 }));
		},
		close: () => browser.close(),
	};
}

async function add(admin: helpers.CmsActor): Promise<boolean> {
	const dataset = demoDataset(new Date());
	const live = await readRuntime(admin);
	const plan = planAdd(dataset, live);
	for (const { taxonomy, slug, label } of plan.terms) {
		await call(
			admin,
			`creating the ${taxonomy} term ${slug}`,
			`/_emdash/api/taxonomies/${taxonomy}/terms`,
			{
				method: "POST",
				body: { slug, label },
			},
		);
		console.log(`created the ${taxonomy} term ${slug}`);
	}
	const media = new Map(live.media.map((item) => [item.filename, item]));
	/** The printer, launched for the first PDF or One Page to upload. */
	let printer: Awaited<ReturnType<typeof sheetPrinter>> | undefined;
	/** What to upload for `item`: a blended picture, or a printed PDF or One Page. */
	const fileOf = async (item: DemoMedia) => {
		if ("colours" in item) {
			return { bytes: helpers.gradientPng(...item.colours), type: "image/png" };
		}
		printer ??= await sheetPrinter();
		return "pdf" in item
			? { bytes: await printer.pdf(item.pdf), type: "application/pdf" }
			: { bytes: await printer.onePage(item.onePage), type: "image/jpeg" };
	};
	try {
		for (const item of plan.upload) {
			const uploaded = await helpers.uploadMediaItem(
				admin,
				item.filename,
				await fileOf(item),
				"alt" in item ? item.alt : undefined,
			);
			media.set(item.filename, uploaded as unknown as MediaItem);
			console.log(`uploaded ${item.filename}`);
		}
	} finally {
		await printer?.close();
	}
	/**
	 * `value` with each MediaRef replaced by its media item: `{ id }` for a picture, which takes its
	 * alt text from the library (emdash 1.1.0 src/media/normalize.ts mergeProviderData), and for a
	 * PDF the file value the Admin's file picker saves (cms.helpers.ts fileFieldValue).
	 */
	const withMedia = (value: unknown): unknown => {
		if (Array.isArray(value)) return value.map(withMedia);
		if (value === null || typeof value !== "object") return value;
		if ("demoMedia" in value) {
			const item = media.get((value as MediaRef).demoMedia)!;
			return item.mimeType === "application/pdf" ? helpers.fileFieldValue(item) : { id: item.id };
		}
		return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, withMedia(inner)]));
	};
	/** Each entry's id by `collection/slug`: the live ones, those restored, then those created. */
	const ids = new Map(
		live.entries.filter((entry) => !entry.trashed).map((entry) => [entryName(entry), entry.id]),
	);
	for (const entry of plan.restore) {
		const name = entryName(entry);
		const restored = await helpers.restoreEntry(admin, entry.collection, entry.id);
		if (!restored.ok) throw new Error(`restoring ${name}: ${helpers.nativeRefusalOf(restored)}`);
		ids.set(name, entry.id);
		console.log(`restored ${name}`);
	}
	/** The dataset's entry `slug`, with its id on the runtime. */
	const placed = (slug: string) => {
		const entry = dataset.entries.find((candidate) => candidate.slug === slug)!;
		return { collection: entry.collection, id: ids.get(entryName(entry))! };
	};
	for (const entry of plan.create) {
		const name = entryName(entry);
		const created = await call(
			admin,
			`creating ${name}`,
			`/_emdash/api/content/${entry.collection}`,
			{
				method: "POST",
				body: {
					slug: entry.slug,
					data: withMedia(entry.data),
					taxonomies: entry.taxonomies ?? {},
					// The dataset's slugs are its own, so a slug names one entry of any collection.
					references: Object.fromEntries(
						Object.entries(entry.references ?? {}).map(([field, slugs]) => [
							field,
							slugs.map((slug) => placed(slug).id),
						]),
					),
				},
			},
		);
		ids.set(name, String(helpers.nativeItemOf(created)!.id));
		console.log(`created ${name}`);
	}
	for (const entry of plan.publish) {
		const name = entryName(entry);
		const published = await helpers.publishEntry(admin, entry.collection, ids.get(name)!, {
			publishedAt: entry.publishedAt,
		});
		if (!published.ok) throw new Error(`publishing ${name}: ${helpers.nativeRefusalOf(published)}`);
		console.log(`published ${name}`);
	}
	// Saved while the entry is published, so the links come out as written
	// (docs/agents/emdash-1.1.0.md, "A draft's links"). It keeps its own date and what staff added.
	for (const entry of plan.relink) {
		const name = entryName(entry);
		const { collection, id } = placed(entry.slug);
		const { publishedAt, references } = await readLinked(admin, { collection, id });
		const saved = await helpers.updateEntry(admin, collection, id, {
			references: Object.fromEntries(
				Object.entries(entry.references!).map(([field, slugs]) => {
					const own = slugs.map((slug) => placed(slug).id);
					const added = (references[field]?.children ?? []).map((child) => child.id);
					return [field, [...own, ...added.filter((child) => !own.includes(child))]];
				}),
			),
		});
		if (!saved.ok) throw new Error(`linking ${name}: ${helpers.nativeRefusalOf(saved)}`);
		await helpers.publishEntryAt(admin, collection, id, publishedAt);
		console.log(`linked ${name} again`);
	}
	// Deleting a media item leaves the entries that hold it as they are (emdash 1.1.0
	// src/api/handlers/media.ts handleMediaDelete), and their pages find the file gone and show it
	// as unavailable (src/lib/media.ts downloadableFile).
	for (const filename of plan.discard) {
		const { id } = media.get(filename)!;
		await call(admin, `deleting ${filename}`, `/_emdash/api/media/${id}`, { method: "DELETE" });
		console.log(`deleted ${filename} from the library, as the dataset removes it`);
	}
	for (const { name, items } of plan.menus) {
		// A menu the planner writes holds only the dataset's items, which this replaces.
		await helpers.setMenuItems(
			admin,
			name,
			items.map((item, sortOrder) => ({
				...menuItemFields(item, "entry" in item ? placed(item.entry) : undefined),
				parentId: null,
				sortOrder,
				target: null,
				titleAttr: null,
				cssClasses: DEMO_MENU_CLASS,
			})),
		);
		console.log(`filled the menu ${name} with the dataset's items`);
	}
	if (Object.keys(plan.officeContact).length > 0) {
		const written = await helpers.writeOfficeContactSettings(admin, plan.officeContact);
		if (!written.ok) throw new Error(`setting Office Contact: ${helpers.nativeRefusalOf(written)}`);
		console.log(`set Office Contact: ${Object.keys(plan.officeContact).join(", ")}`);
	}
	if (Object.keys(plan.social).length > 0) {
		const written = await helpers.writeSiteSettings(admin, { social: plan.social });
		if (!written.ok) throw new Error(`setting the handles: ${helpers.nativeRefusalOf(written)}`);
		console.log(`set the social handles: ${Object.keys(plan.social).join(", ")}`);
	}
	for (const what of plan.kept) {
		console.log(`left ${what} as it is: it holds what the dataset did not make`);
	}
	const pending = addSteps(planAdd(dataset, await readRuntime(admin)));
	if (pending.length > 0) {
		console.log(`FAIL: still to do: ${pending.join("; ")}`);
		return false;
	}
	const inLibrary = dataset.media.filter(({ removed }) => !removed);
	console.log(
		`the demo dataset is installed: ${dataset.entries.length} entries, ${dataset.terms.length} terms, ${inLibrary.length} pictures and files`,
	);
	return true;
}

async function remove(admin: helpers.CmsActor): Promise<boolean> {
	const dataset = demoDataset(new Date());
	const plan = planRemove(dataset, await readRuntime(admin));
	for (const { menu, item } of plan.menuItems) {
		const path = `/_emdash/api/menus/${menu}/items/${item.id}`;
		const deleted = await helpers.cmsRequest(admin, path, { method: "DELETE" });
		// An item whose parent went first went with it.
		if (!deleted.ok && deleted.status !== 404) {
			throw new Error(`taking ${item.label} out of ${menu}: ${helpers.nativeRefusalOf(deleted)}`);
		}
		console.log(`took ${item.label} out of the menu ${menu}`);
	}
	for (const entry of plan.entries) {
		const name = entryName(entry);
		if (!entry.trashed) {
			const trashed = await helpers.trashEntry(admin, entry.collection, entry.id);
			if (!trashed.ok) throw new Error(`trashing ${name}: ${helpers.nativeRefusalOf(trashed)}`);
		}
		const purged = await helpers.permanentlyDeleteEntry(admin, entry.collection, entry.id);
		if (!purged.ok) throw new Error(`purging ${name}: ${helpers.nativeRefusalOf(purged)}`);
		console.log(`deleted ${name}`);
	}
	const failures = await helpers.deleteSyntheticTerms(admin, plan.terms);
	if (failures.length > 0) throw new Error(`deleting terms: ${failures.join("; ")}`);
	for (const { taxonomy, slug } of plan.terms) console.log(`deleted the ${taxonomy} term ${slug}`);
	for (const { id, filename } of plan.media) {
		await call(admin, `deleting ${filename}`, `/_emdash/api/media/${id}`, { method: "DELETE" });
		console.log(`deleted ${filename}`);
	}
	if (plan.officeContact.length > 0) {
		const written = await helpers.writeOfficeContactSettings(
			admin,
			Object.fromEntries(plan.officeContact.map((key) => [key, null])),
		);
		if (!written.ok)
			throw new Error(`unsetting Office Contact: ${helpers.nativeRefusalOf(written)}`);
		console.log(`unset Office Contact: ${plan.officeContact.join(", ")}`);
	}
	if (plan.social.length > 0) {
		// The settings API can empty a handle but not delete it (emdash 1.1.0
		// src/api/schemas/settings.ts); the site shows an empty handle as unset.
		const written = await helpers.writeSiteSettings(admin, {
			social: Object.fromEntries(plan.social.map((network) => [network, ""])),
		});
		if (!written.ok) throw new Error(`emptying the handles: ${helpers.nativeRefusalOf(written)}`);
		console.log(`emptied the social handles: ${plan.social.join(", ")}`);
	}
	const remaining = removeSteps(planRemove(dataset, await readRuntime(admin)));
	if (remaining.length > 0) {
		console.log(`FAIL: still to do: ${remaining.join("; ")}`);
		return false;
	}
	console.log("the demo dataset is removed");
	return true;
}

async function links(admin: helpers.CmsActor): Promise<boolean> {
	const lost = lostLinks(demoDataset(new Date()), { entries: await readEntries(admin) });
	for (const { entry, lost: slugs } of lost) {
		console.log(`${entryName(entry)}: ${slugs.join(", ")}`);
	}
	return true;
}

const COMMANDS: Record<string, (admin: helpers.CmsActor) => Promise<boolean>> = {
	add,
	remove,
	links,
};

/** The environment variable naming a rehearsal Administrator's PAT file. */
const REHEARSAL_ACCESS_ENV = "SONGHEALTH_REHEARSAL_ACCESS";

/** The development Administrator, or on the rehearsal machine one of its own Administrators. */
async function actor(): Promise<helpers.CmsActor> {
	const rehearsal = process.env[REHEARSAL_ACCESS_ENV]?.trim();
	if (!rehearsal) return helpers.devAdminActor(ORIGIN);
	const admin = await helpers.createPatActor({
		baseUrl: ORIGIN,
		token: await helpers.loadDevAccessToken(rehearsal),
		expected: { role: helpers.NATIVE_ROLES.administrator },
	});
	const refusal = rehearsalActorRefusal(admin.email);
	if (refusal !== null) throw new Error(refusal);
	return admin;
}

async function main(args: string[]): Promise<number> {
	const command =
		args.length === 1 && Object.hasOwn(COMMANDS, args[0]) ? COMMANDS[args[0]] : undefined;
	if (command === undefined) {
		console.error(USAGE);
		return 2;
	}
	try {
		const admin = await actor();
		return (await command(admin)) ? 0 : 1;
	} catch (error) {
		console.log(
			`FAIL: ${helpers.scrubEmbeddedSecrets(error instanceof Error ? error.message : String(error))}`,
		);
		return 1;
	}
}

if (import.meta.main) {
	process.exitCode = await main(process.argv.slice(2));
}
