// The access log's lines that the watch's tests read (#462, #631), and the changes their cases
// make to them, and the database's answer about the e-GP importer's run (#686): shared by the
// planning module's test (tests/node/watch.test.ts) and the command's
// (tests/node/watch-command.test.ts).

import assert from "node:assert/strict";

// Three lines of Songhealth's access log as Caddy 2.11.9 wrote them on the rehearsal machine
// (#462 probe 5, 2026-11-27): the Homepage through the proxy (200, with the application's `Via`),
// the proxy's own /_image refusal (403), and the night's notice while the application was stopped
// (503, the proxy's own, `Retry-After: 300`). The request's address is the machine's loopback.
export const OK_200 =
	'{"level":"info","ts":1795792604.1348276,"logger":"http.log.access.log1","msg":"handled request","request":{"remote_ip":"127.0.0.1","remote_port":"44780","client_ip":"127.0.0.1","proto":"HTTP/1.1","method":"GET","host":"songhealth.moph.go.th","uri":"/","headers":{"User-Agent":["songhealth-watch/462-probe"],"Connection":["keep-alive"]},"tls":{"resumed":false,"version":772,"cipher_suite":4865,"proto":"","server_name":"songhealth.moph.go.th","ech":false}},"bytes_read":0,"user_id":"","duration":0.06083393,"size":117843,"status":200,"resp_headers":{"Via":["1.1 Caddy"],"Alt-Svc":["h3=\\":443\\"; ma=2592000"],"Content-Type":["text/html"],"Permissions-Policy":["camera=(), microphone=(), geolocation=(), payment=()"],"Referrer-Policy":["strict-origin-when-cross-origin"],"Server-Timing":["rt;dur=0;desc=\\"Runtime init\\", render;dur=38;desc=\\"Page render\\", mw;dur=38;desc=\\"Total middleware\\", db.total;dur=213;desc=\\"DB total\\", db.count;dur=34;desc=\\"Query count\\", db.first;dur=1;desc=\\"First query at\\", db.last;dur=37;desc=\\"Last query at\\", cache.hit;dur=3;desc=\\"Cache hits\\", cache.miss;dur=22;desc=\\"Cache misses\\""],"Date":["Fri, 27 Nov 2026 15:16:44 GMT"],"X-Content-Type-Options":["nosniff"],"X-Frame-Options":["SAMEORIGIN"]}}';
export const PROXY_403 =
	'{"level":"info","ts":1795792604.1978827,"logger":"http.log.access.log1","msg":"handled request","request":{"remote_ip":"127.0.0.1","remote_port":"44788","client_ip":"127.0.0.1","proto":"HTTP/1.1","method":"GET","host":"songhealth.moph.go.th","uri":"/_image?href=https://example.invalid/x.png&w=10","headers":{"User-Agent":["songhealth-watch/462-probe"],"Connection":["keep-alive"]},"tls":{"resumed":false,"version":772,"cipher_suite":4865,"proto":"","server_name":"songhealth.moph.go.th","ech":false}},"bytes_read":0,"user_id":"","duration":0.000072475,"size":51,"status":403,"resp_headers":{"Server":["Caddy"],"Alt-Svc":["h3=\\":443\\"; ma=2592000"],"Content-Type":["text/plain; charset=utf-8"]}}';
export const NOTICE_503 =
	'{"level":"error","ts":1795792604.716408,"logger":"http.log.access.log1","msg":"handled request","request":{"remote_ip":"127.0.0.1","remote_port":"44800","client_ip":"127.0.0.1","proto":"HTTP/1.1","method":"GET","host":"songhealth.moph.go.th","uri":"/","headers":{"User-Agent":["songhealth-watch/462-probe"],"Connection":["keep-alive"]},"tls":{"resumed":false,"version":772,"cipher_suite":4865,"proto":"","server_name":"songhealth.moph.go.th","ech":false}},"bytes_read":0,"user_id":"","duration":0.000529563,"size":1125,"status":503,"resp_headers":{"Server":["Caddy"],"Alt-Svc":["h3=\\":443\\"; ma=2592000"],"Content-Type":["text/html; charset=utf-8"],"Retry-After":["300"],"Cache-Control":["no-store"]}}';
/**
 * The two times of the e-GP importer's run in the answer to the watch's query, null for one the run
 * does not hold, in the form PostgreSQL 18.7 printed them (#686 comment 8083277782).
 */
export const egpTimes = (finishedAt: string | null, lastFinishedAt: string | null): string =>
	`{"finishedAt" : ${JSON.stringify(finishedAt)}, "lastFinishedAt" : ${JSON.stringify(lastFinishedAt)}}`;
/** The User-Agent of the probe's own requests, which a case changes for another. */
export const WATCH_AGENT_IN_PROBE = "songhealth-watch/462-probe";
/** The Homepage's line as a visitor's. */
export const VISITOR_200 = OK_200.replace(WATCH_AGENT_IN_PROBE, "Mozilla/5.0");

/**
 * A kept line with its `ts` and `duration` given as JSON text, or taken out: no run has shown a
 * line of Caddy's without them, or with them in another form (untried).
 */
export const retimed = (
	line: string,
	ts: string | undefined,
	duration: string | undefined,
): string => {
	const changed = line
		.replace(/"ts":[\d.]+,/, ts === undefined ? "" : `"ts":${ts},`)
		.replace(/"duration":[\d.]+,/, duration === undefined ? "" : `"duration":${duration},`);
	assert.notEqual(changed, line);
	return changed;
};
/** A visitor's notice answered at `answered`, in Unix seconds, `duration` seconds after it came. */
export const noticeAt = (answered: number, duration = 0.0005): string =>
	retimed(NOTICE_503.replace(WATCH_AGENT_IN_PROBE, "Mozilla/5.0"), `${answered}`, `${duration}`);
