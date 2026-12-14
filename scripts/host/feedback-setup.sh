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
#   bash feedback-setup.sh --self-test   # the connection string's rules on fixed values (#540)
#
# It asks for the three values (the connection string without echo) and refuses a connection
# string whose user holds more than one @, before anything is written (#540). It writes the
# recovery copy's entry 5 to a root-only folder first, then creates the secret and adds the two
# settings; the addresses are not secret and stay with the Operator. Run again, it says what is
# in place and changes nothing; a partial set stops it (runtime-secret-recovery.md §3, entry 5).
set -euo pipefail

# The prompt's example, of dummy values: the user is the whole address, its @ written as %40.
EXAMPLE='smtp://someone%40example.com:app-password@smtp.example.com:587'

# Why a connection string is refused, or nothing when it is admitted. It never names the value.
# The user is the userinfo (between :// and the authority's last @) up to its first ":", with %40
# read as @, as nodemailer 10.6.1 reads it (dist/cjs/shared/url.js parse: WHATWG new URL, then
# its username percent-decoded). More than one @ there names the domain twice, which
# the provider refuses at sign-in (#516 comment 7682318234, #540).
url_refusal() {
  [[ $1 =~ ^smtps?://[^[:space:]]+$ ]] ||
    { echo "the connection string must begin smtps:// or smtp:// and hold no space"; return; }
  local authority=${1#*://} user at_signs
  authority=${authority%%[/?#]*}
  [[ $authority == *@* ]] || return 0 # no userinfo, no user
  user=${authority%@*}
  user=${user%%:*}
  at_signs=${user//%40/@}
  at_signs=${at_signs//[^@]/}
  ((${#at_signs} <= 1)) ||
    echo "the connection string's user holds more than one @:" \
      "type the whole address once, as in $EXAMPLE"
}

# The rules on fixed values, without root, a host or Podman (#540): each refused value must be
# refused by a message that does not name it, and each admitted value admitted.
self_test() {
  local failed=0 value want reason got
  while read -r want value; do
    reason=$(url_refusal "$value")
    got=$([[ -n $reason ]] && echo refused || echo admitted)
    if [[ $got != "$want" ]]; then
      echo "FAIL $value: $got, expected $want"; failed=1
    elif [[ -n $reason && ($reason == *"$value"* || $reason == *b.example* || $reason == *@h:*) ]]
    then
      echo "FAIL $value: the message names the value"; failed=1
    else
      echo "ok   $value: $got"
    fi
  done <<'CASES'
refused http://a%40b.example:p@h:587
admitted smtp://h%40i%40j:587
admitted smtp://a%40b.example:p@h:587
admitted smtp://a@b.example:p@h:587
admitted smtps://apikey:p@h:465
admitted smtp://h/?x=a@b@c@d
refused smtp://a%40b.example%40b.example:p@h:587
refused smtp://a@b.example@b.example:p@h:587
CASES
  if ((failed)); then echo "feedback-setup self-test: FAIL"; return 1; fi
  echo "feedback-setup self-test: PASS"
}

usage() { sed -n '2,/^set -euo/p' "$0" | sed '$d'; exit 2; }
if [[ ${1-} == --self-test ]]; then
  (($# == 1)) || usage
  self_test
  exit
fi
account=''
while (($#)); do
  case $1 in
    --account) account=$2; shift 2 ;;
    *) usage ;;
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
echo "SMTP connection string: smtps://…:465, or smtp://…:587 with STARTTLS. Its user is the whole"
echo "address, its @ as %40, as in $EXAMPLE"
read -r -s -p "SMTP connection string: " url
echo
reason=$(url_refusal "$url")
[[ -z $reason ]] || fail "$reason"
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
