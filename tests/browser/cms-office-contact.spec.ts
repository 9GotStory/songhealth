// The Office Contact plugin in the CMS (#62; spec #51 "Office Contact plugin", approved Q10).
//
// Staff maintain Office Contact on one settings form, which EmDash's Admin generates from the
// Songhealth Office Contact plugin's settings schema. The suite checks, on the single development
// runtime, that:
// - the plugin is registered and enabled, with a settings form for every Office Contact value;
// - editing Office Contact is an Administrator task: the settings API needs the native
//   `plugins:manage` permission, which only the Administrator role holds (@emdash-cms/auth 1.1.0
//   src/rbac.ts), so an Editor is refused both reading and saving;
// - the Admin shows the form with its Thai labels;
// - the Admin's form saves พิกัด as Google Maps copies it, with every decimal place, and /contact
//   builds its map link from it (#510: a number setting's input has no `step`, so the browser
//   refuses a decimal).
//
// The Admin journey signs in through EmDash's development-only GET /_emdash/api/auth/dev-bypass,
// opted in with SONGHEALTH_ADMIN_SESSION=dev-bypass (scripts/dev-runtime-env.sh sets it), and logs
// out afterwards; without the opt-in it skips. The Editor phase switches the role fixture account
// with withNativeRole and restores it. The Editor's refused save carries the values already
// stored, and the Admin form's save is followed by writing back every value read before it.

import { expect, test } from "@playwright/test";

import {
	ADMIN_SESSION_ENV,
	closeDevAdminSession,
	cmsRequest,
	devAdminActor,
	devAdminSessionRequested,
	nativeDataOf,
	nativeItemsOf,
	NATIVE_ROLES,
	OFFICE_CONTACT_PLUGIN_ID,
	openDevAdminSession,
	readOfficeContactSettings,
	ROLE_FIXTURE_CREDENTIAL_ENV,
	roleFixtureActor,
	withNativeRole,
	writeOfficeContactSettings,
	type CmsActor,
	type OfficeContactValues,
} from "./cms.helpers";

/** The Office Contact settings form's fields and their Thai labels, in form order. */
const FORM_FIELDS = [
	["address", "ที่อยู่สำนักงาน"],
	["telephone", "โทรศัพท์"],
	["email", "อีเมล"],
	["opening_hours", "เวลาทำการ"],
	["coordinates", "พิกัด"],
	["line_url", "ลิงก์ LINE"],
] as const;

let admin: CmsActor;
let roleFixture: CmsActor | undefined;

test.beforeAll(async () => {
	admin = await devAdminActor();
	roleFixture = await roleFixtureActor(admin);
});

test("the Office Contact plugin is registered and enabled, with a settings field for every Office Contact value", async () => {
	const list = await cmsRequest(admin, "/_emdash/api/admin/plugins");
	expect(list.ok, `the native plugin list must answer (status ${list.status})`).toBe(true);
	const plugin = nativeItemsOf(list).find(
		(item) => (item as { id?: unknown }).id === OFFICE_CONTACT_PLUGIN_ID,
	);
	expect(plugin, `${OFFICE_CONTACT_PLUGIN_ID} must be registered`).toMatchObject({
		enabled: true,
		hasSettings: true,
	});

	const settings = await readOfficeContactSettings(admin);
	expect(settings.ok, `the settings must read (status ${settings.status})`).toBe(true);
	const schema = (nativeDataOf(settings)?.schema ?? {}) as Record<string, { label?: string }>;
	expect(Object.entries(schema).map(([key, field]) => [key, field.label])).toEqual(
		FORM_FIELDS.map(([key, label]) => [key, label]),
	);
});

test("only an Administrator can read or save Office Contact: an Editor is refused", async () => {
	test.skip(
		roleFixture === undefined,
		`set ${ROLE_FIXTURE_CREDENTIAL_ENV} to the role fixture PAT`,
	);
	const stored = await readOfficeContactSettings(admin);
	expect(stored.ok, "the Administrator reads Office Contact").toBe(true);
	const values = (nativeDataOf(stored)?.values ?? {}) as OfficeContactValues;

	await withNativeRole(admin, roleFixture!, NATIVE_ROLES.editor, async (editor) => {
		expect((await readOfficeContactSettings(editor)).status, "an Editor reading").toBe(403);
		expect((await writeOfficeContactSettings(editor, values)).status, "an Editor saving").toBe(403);
	});
});

test("the Admin shows the Office Contact settings form with its Thai labels", async ({
	page,
	context,
}) => {
	test.skip(
		!(await devAdminSessionRequested()),
		`set ${ADMIN_SESSION_ENV}=dev-bypass to open the native Admin with the development Admin session`,
	);
	await openDevAdminSession(context);
	try {
		await page.goto(`/_emdash/admin/plugins-manager/${OFFICE_CONTACT_PLUGIN_ID}/settings`);
		await page.locator("#emdash-boot-loader").waitFor({ state: "detached", timeout: 20_000 });
		for (const [, label] of FORM_FIELDS) {
			await expect(page.getByLabel(label, { exact: true }), `the ${label} field`).toBeVisible();
		}
	} finally {
		expect(await closeDevAdminSession(context), "the native logout").toBe(200);
	}
});

/** พิกัด as Google Maps copies it, the value the Product Owner could not save (#510). */
const COPIED = "18.469100402345575, 100.18339753602258";

/** The settings form's save button, in the Admin's Thai or English. */
const SAVE_SETTINGS = /^(บันทึกการตั้งค่า|Save Settings)$/;

test("the Admin's form saves พิกัด with every decimal place Google Maps copies, with the other values as they were, and /contact links the map to it", async ({
	page,
	context,
}) => {
	test.skip(
		!(await devAdminSessionRequested()),
		`set ${ADMIN_SESSION_ENV}=dev-bypass to open the native Admin with the development Admin session`,
	);
	const stored = await readOfficeContactSettings(admin);
	expect(stored.ok, "the Administrator reads Office Contact").toBe(true);
	const before = (nativeDataOf(stored)?.values ?? {}) as OfficeContactValues;
	const { coordinates: _, ...others } = before;
	await openDevAdminSession(context);
	try {
		const form = `/_emdash/admin/plugins-manager/${OFFICE_CONTACT_PLUGIN_ID}/settings`;
		await page.goto(form);
		await page.locator("#emdash-boot-loader").waitFor({ state: "detached", timeout: 20_000 });
		// The old form has no พิกัด: give up quietly, so the run reaches the last assertion.
		await page
			.getByLabel("พิกัด", { exact: true })
			.fill(COPIED, { timeout: 5_000 })
			.catch(() => undefined);
		const saved = page
			.waitForResponse(
				(response) =>
					response.request().method() === "PUT" &&
					new URL(response.url()).pathname.endsWith(
						`/plugins/${OFFICE_CONTACT_PLUGIN_ID}/settings`,
					),
				{ timeout: 5_000 },
			)
			.catch(() => undefined);
		// The header and the form's end each have the save button.
		await page.getByRole("button", { name: SAVE_SETTINGS }).first().click();
		const response = await saved;
		const sent = response?.status();
		// The form saves every field in one request, พิกัด among them.
		const savedKeys = Object.keys(
			(response?.request().postDataJSON() as { values?: object } | undefined)?.values ?? {},
		);

		const after = (nativeDataOf(await readOfficeContactSettings(admin))?.values ??
			{}) as OfficeContactValues;
		const { coordinates: storedCoordinates, ...othersAfter } = after;
		await page.goto(form);
		await page.locator("#emdash-boot-loader").waitFor({ state: "detached", timeout: 20_000 });
		const shown = await page
			.getByLabel("พิกัด", { exact: true })
			.inputValue({ timeout: 5_000 })
			.catch(() => undefined);
		await page.goto("/contact");
		const map = await page
			.getByRole("main")
			.getByRole("link", { name: "เปิดแผนที่ (เปิดในแท็บใหม่)" })
			.getAttribute("href", { timeout: 5_000 })
			.catch(() => undefined);

		expect({ sent, savedKeys, stored: storedCoordinates, others: othersAfter, shown, map }).toEqual(
			{
				sent: 200,
				savedKeys: FORM_FIELDS.map(([key]) => key),
				stored: COPIED,
				others,
				shown: COPIED,
				map: "https://www.google.com/maps/search/?api=1&query=18.469100402345575%2C100.18339753602258",
			},
		);
	} finally {
		const restored = await writeOfficeContactSettings(admin, before);
		expect(restored.ok, `Office Contact written back (status ${restored.status})`).toBe(true);
		expect(await closeDevAdminSession(context), "the native logout").toBe(200);
	}
});
