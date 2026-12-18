// The site's Astro Actions (Astro 7.4.14, native).
//
// `feedback` is the Feedback page's form, /contact/feedback (Feature 018 #513; spec #512
// "Mechanism"). The form posts its data to the page itself (`action={actions.feedback}`), so it
// works without JavaScript: Astro runs the Action before the page renders and hands it the result
// (astro 7.4.14 dist/actions/handler.js: a form's result is set for the page, with no redirect and
// no session). The Action is thin: src/lib/feedback.ts validates the form with zod, makes the
// Reference number, builds the email and sends it through the sender the runtime settings give. It
// always answers with an outcome, so a refusal or a failed send renders as the page's own state.
//
// The limits (#514) live in src/lib/feedback.ts too. The Action hands it the post's `Origin` and
// the site's own origins, the request's and the configured EMDASH_SITE_URL's (site-identity's
// `configuredOrigin`): EmDash 1.1.0 turns Astro's origin check off (emdash
// src/astro/integration/index.ts, `checkOrigin: false`). Its own check (src/api/csrf.ts
// `checkPublicCsrf`) takes the request's origin and the public one, which src/api/public-url.ts
// `getPublicOrigin` resolves from the integration's `siteUrl`, then EMDASH_SITE_URL or SITE_URL;
// this site sets neither `siteUrl` nor SITE_URL, so the two sets agree here. The hourly cap is this
// module's one object, made when the server starts, so a restart empties it.

import { randomBytes } from "node:crypto";

import { defineAction } from "astro:actions";

import { feedbackCap, feedbackSender, submitFeedback } from "../lib/feedback";
import { configuredOrigin } from "../lib/site-identity";

const cap = feedbackCap(process.env);

export const server = {
	feedback: defineAction({
		accept: "form",
		handler: (form, { request, url }) =>
			submitFeedback(form, {
				send: feedbackSender(process.env),
				now: () => new Date(),
				randomBytes,
				origin: request.headers.get("origin"),
				ownOrigins: [url.origin, configuredOrigin()],
				cap,
			}),
	}),
};
