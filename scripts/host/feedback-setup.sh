#!/usr/bin/env bash
# The Feedback form's settings on the Production host (#516): the SMTP connection string as the
# Podman secret songhealth-feedback-smtp-url, and the sender's and the recipient's addresses in the
# account's songhealth-app.env, which deploy/quadlet/songhealth-app.container reads. Run by the
# Operator as root, never by Claude Code: on a new host root-setup.sh step 5 calls it; on an
# installed host the Operator runs it before the update to the first Release that carries Feature
# 018, whose unit does not start without them (production-foundation.md §4.4). It prints no
# secret and no address.
#
#   sudo bash feedback-setup.sh --account <the Deployment account>
#
# It asks for the three values (the connection string without echo), writes the recovery copy's
# entry 5 to a root-only folder first, then creates the secret and adds the two settings; the
# addresses are not secret and stay with the Operator. Run again, it says what is in place and
# changes nothing; a partial set stops it (runtime-secret-recovery.md §3, entry 5).
set -euo pipefail

account=''
while (($#)); do
  case $1 in
    --account) account=$2; shift 2 ;;
    *) sed -n '2,/^set -euo/p' "$0" | sed '$d'; exit 2 ;;
  esac
done

fail() { echo "feedback-setup: $*" >&2; exit 1; }
[[ $(id -u) == 0 ]] || fail "run as root (sudo)"
[[ $account =~ ^[a-z][a-z0-9-]{1,30}$ ]] || fail "--account needs a lower-case account name"
id "$account" >/dev/null 2>&1 || fail "no account $account"

as_account() { # run a command as the account inside its user manager's environment
  local uid
  uid=$(id -u "$account")
  (cd "$(getent passwd "$account" | cut -d: -f6)" && runuser -u "$account" -- env \
    XDG_RUNTIME_DIR="/run/user/$uid" DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/$uid/bus" "$@")
}

SECRET=songhealth-feedback-smtp-url
env_file="$(getent passwd "$account" | cut -d: -f6)/.config/containers/systemd/songhealth-app.env"
[[ -f $env_file ]] || fail "$env_file is missing: root-setup.sh step 5 makes it first"

have=0
as_account podman secret exists "$SECRET" && have=$((have + 1))
for key in FEEDBACK_MAIL_FROM FEEDBACK_MAIL_TO; do
  grep -q "^$key=." "$env_file" && have=$((have + 1))
done
if ((have == 3)); then
  echo "the Feedback form's secret and both addresses are in place; not replaced"
  exit 0
elif ((have > 0)); then
  fail "only $have of the secret and the two addresses are in place; a partial set is the Operator's to investigate (runtime-secret-recovery.md §3, entry 5)"
fi

echo "The Feedback form's settings (runtime-secret-recovery.md §3, entry 5). Nothing is printed."
read -r -s -p "SMTP connection string (smtps://user:password@host:465, or smtp://… with STARTTLS): " url
echo
[[ $url =~ ^smtps?://[^[:space:]]+$ ]] || fail "the connection string must begin smtps:// or smtp:// and hold no space"
# An address, with no quote or backslash, which systemd's EnvironmentFile parser reads as quoting
# or an escape (production-foundation.md §4.3).
address='^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
is_address() { [[ $1 =~ $address && $1 != *[\"\'\\]* ]]; }
read -r -p "Sender's address (the sending account): " from
is_address "$from" || fail "the sender's address is not an address"
read -r -p "Recipient's address (the complaints officer's mailbox): " to
is_address "$to" || fail "the recipient's address is not an address"

# The recovery copy first, so that no secret can exist without one if a later command fails.
umask 077
recovery="/root/songhealth-recovery-copy/$(date -u +%Y%m%dT%H%M%SZ)"
install -d -m 0700 "$recovery"
# No newline: a type=env secret keeps one in the variable (Podman 6.2.1, #516 comment 7586703790
# probe 2; runtime-secret-recovery.md §6.2 step 3).
printf '%s' "$url" >"$recovery/5-songhealth-feedback-smtp-url"
echo "Recovery copy: $recovery (root only). Move it to your protected store, then delete it here."
printf '%s' "$url" | as_account podman secret create "$SECRET" - >/dev/null
[[ -z $(tail -c 1 "$env_file") ]] || echo >>"$env_file" # the file's last line ended first
printf 'FEEDBACK_MAIL_FROM=%s\nFEEDBACK_MAIL_TO=%s\n' "$from" "$to" >>"$env_file"
unset url from to
echo "created the secret $SECRET and added FEEDBACK_MAIL_FROM and FEEDBACK_MAIL_TO to $env_file"
