#!/usr/bin/env bash
# The Feedback form's sign-in check (#540): nodemailer's verify() inside the running application
# container, with the container's own FEEDBACK_SMTP_URL, requireTLS and SMTP_TIMEOUTS as
# src/lib/feedback.ts builds its transport. It connects, signs in and quits: it sends no mail.
# It prints OK, or the error's code, responseCode and command alone, which nodemailer 10.6.1 sets
# from fixed words (dist/cjs/smtp-connection/index.js, _formatError and its callers); never the
# value, nor the server's answer, which can quote the address. Run by the Deployment account
# after an update and after the value is entered again or rotated (production-foundation.md
# §7.12, runtime-secret-recovery.md §9.1), from the first Release whose pin carries it (#540):
#
#   bash ~/songhealth-deployment/scripts/host/feedback-signin-check.sh
#
# Exit 0 on OK, 1 when the sign-in fails, 2 when it cannot run (no running container, no value).
set -euo pipefail
(($# == 0)) || { sed -n '2,/^set -euo/p' "$0" | sed '$d'; exit 2; }
export XDG_RUNTIME_DIR=${XDG_RUNTIME_DIR:-/run/user/$(id -u)}

container=systemd-songhealth-app
[[ $(podman inspect --format '{{.State.Running}}' "$container" 2>/dev/null) == true ]] ||
  { echo "feedback-signin-check: the application container $container is not running" >&2; exit 2; }

# /app is the image's WORKDIR, so `require("nodemailer")` takes the application's own copy.
exec podman exec -i "$container" node - <<'JS'
const url = process.env.FEEDBACK_SMTP_URL ?? "";
if (!/^smtps?:\/\//.test(url)) {
  console.error("feedback-signin-check: the container has no smtp(s):// FEEDBACK_SMTP_URL");
  process.exit(2);
}
// Only words nodemailer sets itself pass; anything else prints as "?", so no value can.
const fixedWord = (value, pattern) => (pattern.test(String(value)) ? String(value) : "?");
const report = (error) => {
  const code = fixedWord(error?.code, /^[A-Z][A-Z0-9_]{0,31}$/);
  const responseCode = fixedWord(error?.responseCode, /^[0-9]{3}$/);
  const command = fixedWord(error?.command, /^[A-Z][A-Z0-9 -]{0,31}$/);
  console.log(`code=${code} responseCode=${responseCode} command=${command}`);
  process.exitCode = 1;
};
let transport;
try {
  // SMTP_TIMEOUTS of src/lib/feedback.ts, which the container's code holds bundled.
  transport = require("nodemailer").createTransport({
    url,
    requireTLS: true,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
} catch (error) {
  report(error);
}
transport
  ?.verify()
  .then(() => console.log("OK"), report)
  .finally(() => transport.close());
JS
