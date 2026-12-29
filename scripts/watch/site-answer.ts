// One request to the site's real name at the host's own loopback, through the host's Caddy
// (production-host-contract.md item 1): the answer Songhealth's watch (#462,
// production-foundation.md §7.11) and the deployment (#463, §7.12) read. It needs the certificate
// Caddy serves to be trusted: on the rehearsal machine, NODE_EXTRA_CA_CERTS names the Internal Test
// CA (§7.11).

import { request } from "node:https";

import { SITE_NAME } from "../stack-check/plan.ts";
import { isNotice } from "./plan.ts";

/**
 * Asks `https://songhealth.moph.go.th/` at 127.0.0.1:443 with the given User-Agent: its status, and
 * whether it is the proxy's notice (503 with `Retry-After` and no `Via`), or how it failed.
 */
export function siteAnswer(
	agent: string,
): Promise<{ status: number; notice: boolean } | { error: string }> {
	return new Promise((resolve) => {
		const req = request(
			{
				host: "127.0.0.1",
				port: 443,
				servername: SITE_NAME,
				path: "/",
				headers: { host: SITE_NAME, "user-agent": agent },
				timeout: 30_000,
			},
			(res) => {
				const header = (name: string) => {
					const value = res.headers[name];
					return Array.isArray(value) ? value[0] : value;
				};
				const status = res.statusCode ?? 0;
				const notice = isNotice({ status, retryAfter: header("retry-after"), via: header("via") });
				res.resume();
				res.on("end", () => resolve({ status, notice }));
				res.on("error", () => resolve({ error: "the answer was cut" }));
			},
		);
		req.on("timeout", () => req.destroy(Object.assign(new Error("timeout"), { code: "timeout" })));
		req.on("error", (error: NodeJS.ErrnoException) => resolve({ error: error.code ?? "error" }));
		req.end();
	});
}
