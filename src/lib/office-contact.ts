// Office Contact and the official channels, read through EmDash (Feature 003 #62; spec #51 "Office
// Contact plugin" and "Public reads" (Contact)). /contact and
// the Homepage's Contact Summary (#697) show both, and the menu's panel, on every page but the
// Homepage, the telephone number and the opening hours (#693).
//
// Office Contact is the Office Contact plugin's stored settings. `getPluginSettings` returns only
// stored values, without the schema's defaults (emdash 1.1.0 src/settings/index.ts), and the
// Admin deletes a value saved empty, so an unset value is simply absent. The channels are the
// native `social` site settings and the plugin's LINE address. src/lib/office-contact-settings.ts
// and src/lib/contact-links.ts shape them.

import { getPluginSettings, getSiteSettings } from "emdash";
import { officialChannels, type OfficialChannel } from "./contact-links";
import {
	OFFICE_CONTACT_PLUGIN,
	officeContactFrom,
	type OfficeContact,
} from "./office-contact-settings";

export async function readOfficeContact(): Promise<{
	contact: OfficeContact;
	channels: OfficialChannel[];
}> {
	const [settings, site] = await Promise.all([
		getPluginSettings(OFFICE_CONTACT_PLUGIN.id),
		getSiteSettings(),
	]);
	const contact = officeContactFrom(settings);
	return { contact, channels: officialChannels(site.social, contact.lineUrl) };
}
