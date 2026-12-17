#!/usr/bin/env bash
# The rehearsal machine's stand-in for the host's side of the contract
# (docs/operations/production-host-contract.md; spec #450 "The rehearsal"; #456). It is thrown
# away with the machine and is not the central infrastructure: the Production host's project
# builds its own. Run as root on the rehearsal machine by its administrator account (Product
# Owner, #456 comment 7164993353); Songhealth's own root steps are not here but in
# scripts/host/root-setup.sh, which the Operator runs.
#
#   sudo bash stand-in.sh caddy        Caddy from its official repository, the host's Caddyfile
#   sudo bash stand-in.sh tailscale    Tailscale from its official repository (the Product Owner
#                                      then adds the node with `tailscale up`)
#   sudo bash stand-in.sh test-ca      the Internal Test CA and its certificates, made here
#   sudo bash stand-in.sh name-check on|off
#                                      serve, or stop serving, the certificate issued for a name
#                                      outside the constraint, for the browsers' refusal check
#   sudo bash stand-in.sh caddyfile    write the host's Caddyfile again and reload Caddy (#458)
#   sudo bash stand-in.sh site <file>  place Songhealth's site file and reload Caddy, as the
#                                      Operator's scripts/host/root-setup.sh step 6 does: on the
#                                      rehearsal machine only, Claude Code installs it (Product
#                                      Owner, #458 comment 7209607314); it prints the file's SHA-256
#   sudo bash stand-in.sh alert        the contract's alert command (§4), songhealth-alert in
#                                      /usr/local/bin, and a mail sink in place of the email:
#                                      Postfix relays each message, with a login only root can
#                                      read, to a sink on the machine's loopback (#460, #462)
#   sudo bash stand-in.sh mail-list    the messages the sink kept, one line each
#   sudo bash stand-in.sh mail-show <file>
#                                      one message whole
#   sudo bash stand-in.sh backup       the central backup's stand-in (§3, #460): Restic from Ubuntu
#                                      into a throwaway repository on this machine, a root timer at
#                                      04:00 Asia/Bangkok, and its status file
#   sudo bash stand-in.sh backup-run   one run of that backup now (what its timer runs)
#   sudo bash stand-in.sh host-env     write the account's ~/.config/songhealth/host.env, naming the
#                                      alert command, the status file and the access log, as the
#                                      host would (§3, §4, §5), and give the watch the test CA
#                                      (#462)
#
# The Internal Test CA (spec #450, Product Owner, Windows client, 2026-11-25): short-lived,
# constrained to songhealth.moph.go.th, made on this machine, and its private key never leaves
# it. A second certificate it issues for a name outside the constraint is kept for the check
# that Windows, Chrome and Edge refuse it. The Ministry's key is never used here.
set -euo pipefail

SITE_NAME=songhealth.moph.go.th
OUTSIDE_NAME='name-check.invalid'
OTHER_SITE='other-system.invalid'
CA_DAYS=30
CA_DIR=/root/songhealth-test-ca
CERT_DIR=/etc/caddy/certs
SITES_DIR=/etc/caddy/sites
ACCOUNT=songhealth
SETS=/home/$ACCOUNT/recovery-sets
ALERT_COMMAND=/usr/local/bin/songhealth-alert
SINK_USER=songhealth-mail-sink
SINK_DIR=/var/lib/songhealth-mail-sink
SINK_PORT=2525
RECIPIENT=operator@rehearsal.invalid
ACCESS_LOG_DIR=/var/log/caddy/songhealth
OTHER_LOG=/var/log/caddy/other-system.log
BACKUP_DIR=/root/songhealth-backup-stand-in
STATUS_DIR=/var/lib/songhealth-backup-stand-in
STATUS=$STATUS_DIR/status.json

[[ $(id -u) == 0 ]] || { echo "stand-in: run as root" >&2; exit 1; }

caddy_install() {
  apt-get install -y -qq debian-keyring debian-archive-keyring apt-transport-https curl gpg >/dev/null
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key |
    gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt \
    >/etc/apt/sources.list.d/caddy-stable.list
  apt-get update -qq && apt-get install -y -qq caddy >/dev/null
  install -d -m 0755 "$SITES_DIR"
  install -d -m 0750 -o root -g caddy "$CERT_DIR"
  write_caddyfile
  caddy version
}

write_caddyfile() {
  # The host's Caddyfile. Songhealth's site imports three snippets the host defines, so that no
  # address and no path of the host's enters Songhealth's repository (contract §1):
  # songhealth_private (who may reach the site before the cutover: here the tailnet's address
  # range and the machine's own loopback, which the watch's request comes from, #462),
  # songhealth_tls (the certificate files) and songhealth_log (the access log, #462). The host
  # closes every name no system serves, and a second site stands in for another system on a shared
  # host, which that rule must leave answering (#458); its own access log is the host's, which the
  # account cannot read (#462).
  # The access log's folder takes the account's group from its set-group-ID bit, so each file Caddy
  # creates there, a rolled one too, is readable by the account and by no other (contract §5).
  # Both logs exist, Caddy's user's, before the first `caddy validate`: run as root, it opens each
  # log's file and creates a missing one owned by root, which Caddy's user then cannot open, and
  # the reload fails (#462, on this machine).
  install -d -m 2750 -o caddy -g "$ACCOUNT" "$ACCESS_LOG_DIR"
  [[ -e $ACCESS_LOG_DIR/access.log ]] ||
    install -m 0640 -o caddy -g "$ACCOUNT" /dev/null "$ACCESS_LOG_DIR/access.log"
  [[ -e $OTHER_LOG ]] || install -m 0600 -o caddy -g caddy /dev/null "$OTHER_LOG"
  cat >/etc/caddy/Caddyfile <<EOF
# Rehearsal stand-in (Songhealth #456, #458). Thrown away with the machine.
{
	auto_https disable_redirects
	skip_install_trust
}

(songhealth_private) {
	@songhealth_outside not remote_ip 100.64.0.0/10 fd7a:115c:a1e0::/48 127.0.0.0/8 ::1
	abort @songhealth_outside
}

(songhealth_tls) {
	tls $CERT_DIR/$SITE_NAME.crt $CERT_DIR/$SITE_NAME.key
}

(songhealth_log) {
	log {
		output file $ACCESS_LOG_DIR/access.log {
			mode 0640
		}
		format json
	}
}

# Another system's site on the shared host, under Caddy's own internal authority.
$OTHER_SITE {
	tls internal
	log {
		output file $OTHER_LOG
		format json
	}
	respond "Rehearsal stand-in: another system's site." 200
}

# The host's rule for a name no system serves: its requests are closed. A name with no certificate
# here fails at the TLS handshake; another name sent under a site's certificate reaches this block.
https:// {
	abort
}

import $SITES_DIR/*.caddy
import /etc/caddy/name-check*.caddy
EOF
}

reload() {
  caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null
  systemctl reload caddy
}

site() { # site <file>: Songhealth's site file, validated in place before the reload
  local file=${1:-} target=$SITES_DIR/songhealth.caddy previous=''
  [[ -f $file ]] || { echo "stand-in: site <songhealth.caddy>" >&2; exit 2; }
  [[ -f $target ]] && previous=$(mktemp) && cp -p "$target" "$previous"
  install -m 0644 "$file" "$target"
  if ! caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null; then
    if [[ -n $previous ]]; then mv "$previous" "$target"; else rm -f "$target"; fi
    echo "stand-in: Caddy refuses the site file; the previous one is back and Caddy not reloaded" >&2
    exit 1
  fi
  [[ -n $previous ]] && rm -f "$previous"
  systemctl reload caddy
  sha256sum "$target"
}

tailscale_install() {
  curl -fsSL https://pkgs.tailscale.com/stable/ubuntu/resolute.noarmor.gpg \
    -o /usr/share/keyrings/tailscale-archive-keyring.gpg
  curl -fsSL https://pkgs.tailscale.com/stable/ubuntu/resolute.tailscale-keyring.list \
    -o /etc/apt/sources.list.d/tailscale.list
  apt-get update -qq && apt-get install -y -qq tailscale >/dev/null
  tailscale version | head -1
}

issue() { # issue <name> <out-base>: a leaf certificate for <name>, signed by the test CA
  local name=$1 out=$2
  openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -keyout "$out.key" \
    -subj "/CN=$name" -out "$out.csr" 2>/dev/null
  openssl x509 -req -in "$out.csr" -CA "$CA_DIR/ca.crt" -CAkey "$CA_DIR/ca.key" -CAcreateserial \
    -days "$CA_DAYS" -sha256 -out "$out.crt" -extfile <(printf '%s\n' \
      "basicConstraints=critical,CA:FALSE" "keyUsage=critical,digitalSignature" \
      "extendedKeyUsage=serverAuth" "subjectAltName=DNS:$name") 2>/dev/null
  rm -f "$out.csr"
}

test_ca() {
  [[ -f $CA_DIR/ca.key ]] && { echo "stand-in: $CA_DIR exists; remove it to make a new CA" >&2; exit 1; }
  install -d -m 0700 "$CA_DIR"
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days "$CA_DAYS" -sha256 \
    -keyout "$CA_DIR/ca.key" -out "$CA_DIR/ca.crt" \
    -subj "/CN=Songhealth Rehearsal Internal Test CA (not for production)" \
    -addext "basicConstraints=critical,CA:TRUE,pathlen:0" \
    -addext "keyUsage=critical,keyCertSign,cRLSign" \
    -addext "nameConstraints=critical,permitted;DNS:$SITE_NAME" 2>/dev/null
  issue "$SITE_NAME" "$CA_DIR/$SITE_NAME"
  issue "$OUTSIDE_NAME" "$CA_DIR/$OUTSIDE_NAME"
  install -m 0644 -o root -g caddy "$CA_DIR/$SITE_NAME.crt" "$CERT_DIR/$SITE_NAME.crt"
  install -m 0640 -o root -g caddy "$CA_DIR/$SITE_NAME.key" "$CERT_DIR/$SITE_NAME.key"
  # Only the authority's certificate is handed out (to the workstation's test browser and the
  # Windows computer); it carries no secret.
  install -m 0644 "$CA_DIR/ca.crt" /usr/local/share/songhealth-test-ca.crt
  openssl x509 -in "$CA_DIR/ca.crt" -noout -subject -startdate -enddate -fingerprint -sha256 \
    -ext nameConstraints
}

name_check() {
  local file=/etc/caddy/name-check.caddy
  case ${1:-} in
    on)
      install -m 0644 -o root -g caddy "$CA_DIR/$OUTSIDE_NAME.crt" "$CERT_DIR/$OUTSIDE_NAME.crt"
      install -m 0640 -o root -g caddy "$CA_DIR/$OUTSIDE_NAME.key" "$CERT_DIR/$OUTSIDE_NAME.key"
      cat >"$file" <<SITE
# Rehearsal stand-in (Songhealth #456): a certificate the test CA issued outside its constraint.
$OUTSIDE_NAME {
	tls $CERT_DIR/$OUTSIDE_NAME.crt $CERT_DIR/$OUTSIDE_NAME.key
	import songhealth_private
	respond "If you can read this, the name constraint was NOT enforced." 200
}
SITE
      ;;
    off) rm -f "$file" "$CERT_DIR/$OUTSIDE_NAME.crt" "$CERT_DIR/$OUTSIDE_NAME.key" ;;
    *) echo "stand-in: name-check on|off" >&2; exit 2 ;;
  esac
  reload
  echo "name-check $1"
}

# The contract's alert command (§4) and a mail sink in place of the host's email (#462; Product
# Owner, #462 comment 7221708960, item 1). songhealth-alert hands each message to Postfix's
# sendmail, which the account runs without sudo and without any password; Postfix relays it, with
# a login only root can read, to a sink on this machine's loopback that refuses a message without
# that login and keeps each one it accepts as a file only root and the sink can read. The sink is
# a few lines of Python on aiosmtpd, both from Ubuntu's archive. The login is made here and never
# printed; nothing leaves the machine.
alert_install() {
  echo "postfix postfix/main_mailer_type select No configuration" | debconf-set-selections
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq postfix libsasl2-modules python3-aiosmtpd >/dev/null
  id "$SINK_USER" >/dev/null 2>&1 ||
    useradd --system --home-dir "$SINK_DIR" --no-create-home --shell /usr/sbin/nologin "$SINK_USER"
  install -d -m 0700 -o "$SINK_USER" -g "$SINK_USER" "$SINK_DIR" "$SINK_DIR/mail"
  if [[ ! -f /etc/postfix/sasl_passwd ]]; then
    local login
    login=$(head -c 24 /dev/urandom | base64 | tr -d '/+=')
    (umask 077 && printf '[127.0.0.1]:%s alerts:%s\n' "$SINK_PORT" "$login" >/etc/postfix/sasl_passwd)
    (umask 077 && printf 'alerts:%s\n' "$login" >"$SINK_DIR/login")
    unset login
  fi
  chown root:root /etc/postfix/sasl_passwd
  chmod 0600 /etc/postfix/sasl_passwd
  chown "$SINK_USER:$SINK_USER" "$SINK_DIR/login"
  chmod 0600 "$SINK_DIR/login"
  cat >/etc/postfix/main.cf <<CONF
# Rehearsal stand-in (Songhealth #462): every message relays to the mail sink on this machine.
myhostname = songhealth-rehearsal.invalid
myorigin = \$myhostname
mydestination =
inet_interfaces = loopback-only
inet_protocols = ipv4
relayhost = [127.0.0.1]:$SINK_PORT
smtp_sasl_auth_enable = yes
smtp_sasl_password_maps = hash:/etc/postfix/sasl_passwd
smtp_sasl_security_options = noanonymous
smtp_tls_security_level = none
compatibility_level = 3.6
CONF
  postmap /etc/postfix/sasl_passwd
  chmod 0600 /etc/postfix/sasl_passwd.db
  cat >/usr/local/sbin/songhealth-mail-sink <<'SINK'
#!/usr/bin/python3
# Rehearsal stand-in (Songhealth #462): an SMTP sink on 127.0.0.1 that accepts a message only after
# the login in its own file, and keeps each as one file. Thrown away with the machine.
import os, sys, threading, time
from aiosmtpd.controller import Controller
from aiosmtpd.smtp import AuthResult, LoginPassword

home = sys.argv[1]
port = int(sys.argv[2])
user, _, secret = open(os.path.join(home, "login")).read().strip().partition(":")

def authenticator(server, session, envelope, mechanism, auth_data):
    ok = isinstance(auth_data, LoginPassword) and auth_data.login.decode() == user and auth_data.password.decode() == secret
    return AuthResult(success=ok)

class Keep:
    async def handle_DATA(self, server, session, envelope):
        name = time.strftime("%Y%m%dT%H%M%SZ", time.gmtime()) + f"-{time.monotonic_ns()}.eml"
        fd = os.open(os.path.join(home, "mail", name), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "wb") as out:
            out.write(envelope.original_content)
        print(f"kept {name}: {len(envelope.original_content)} bytes", flush=True)
        return "250 OK"

controller = Controller(Keep(), hostname="127.0.0.1", port=port, authenticator=authenticator,
                        auth_required=True, auth_require_tls=False)
controller.start()
threading.Event().wait()
SINK
  chmod 0755 /usr/local/sbin/songhealth-mail-sink
  cat >/etc/systemd/system/songhealth-mail-sink.service <<UNIT
[Unit]
Description=Rehearsal stand-in mail sink (Songhealth #462)

[Service]
User=$SINK_USER
ExecStart=/usr/local/sbin/songhealth-mail-sink $SINK_DIR $SINK_PORT
Restart=on-failure

[Install]
WantedBy=multi-user.target
UNIT
  cat >"$ALERT_COMMAND" <<ALERT
#!/usr/bin/env bash
# Rehearsal stand-in for the host contract's alert command (production-host-contract.md §4;
# Songhealth #460, #462): \`songhealth-alert <subject>\`, the message's body on standard input, run
# without sudo. It hands the message to Postfix's sendmail, which relays it to the mail sink; it
# exits 0 once Postfix has accepted it.
set -euo pipefail
[[ \$# == 1 && -n \$1 && \$1 != *\$'\n'* ]] || { echo "usage: songhealth-alert <subject>  (the body on standard input)" >&2; exit 2; }
{ printf 'To: %s\nSubject: %s\nContent-Type: text/plain; charset=utf-8\n\n' "$RECIPIENT" "\$1"; cat; } |
  /usr/sbin/sendmail -t -oi
ALERT
  chmod 0755 "$ALERT_COMMAND"
  systemctl daemon-reload
  systemctl enable --now songhealth-mail-sink.service
  systemctl restart postfix
  echo "alert command $ALERT_COMMAND; Postfix relays to the sink on 127.0.0.1:$SINK_PORT; mail in $SINK_DIR/mail"
}

# One line a message the sink kept: its file, its subject and its size (#462). `mail-show <file>`
# prints one whole.
mail_list() {
  local file
  shopt -s nullglob
  for file in "$SINK_DIR"/mail/*.eml; do
    printf '%s  %s  %s bytes\n' "${file##*/}" "$(grep -m1 '^Subject:' "$file")" "$(stat -c %s "$file")"
  done
}

mail_show() {
  local name=${1:-}
  [[ $name =~ ^[0-9]{8}T[0-9]{6}Z-[0-9]+\.eml$ && -f $SINK_DIR/mail/$name ]] ||
    { echo "stand-in: mail-show <file from mail-list>" >&2; exit 2; }
  cat "$SINK_DIR/mail/$name"
}

# Standard input into a file of the account's, with the given mode. uutils' `install` 0.10.0 (Ubuntu
# 26.04) cannot read a pipe through /dev/stdin, so it copies a temporary file (#462).
install_stdin() {
  local tmp
  tmp=$(mktemp)
  cat >"$tmp"
  install -m "$1" -o "$ACCOUNT" -g "$ACCOUNT" "$tmp" "$2"
  rm -f "$tmp"
}

host_env() {
  local dropin=/home/$ACCOUNT/.config/systemd/user/songhealth-watch.service.d
  install -d -m 0700 -o "$ACCOUNT" -g "$ACCOUNT" "/home/$ACCOUNT/.config/songhealth"
  printf '%s\n' "# The host's names for Songhealth's side of the contract (rehearsal stand-in, #460, #462)." \
    "SONGHEALTH_ALERT_COMMAND=$ALERT_COMMAND" "SONGHEALTH_BACKUP_STATUS=$STATUS" \
    "SONGHEALTH_ACCESS_LOG=$ACCESS_LOG_DIR/access.log" |
    install_stdin 0600 "/home/$ACCOUNT/.config/songhealth/host.env"
  cat "/home/$ACCOUNT/.config/songhealth/host.env"
  # The watch's request through the proxy trusts the site's certificate as a browser would: here
  # that needs the Internal Test CA, which the Production host's Ministry certificate does not.
  install -d -m 0700 -o "$ACCOUNT" -g "$ACCOUNT" "/home/$ACCOUNT/.config/systemd" \
    "/home/$ACCOUNT/.config/systemd/user" "$dropin"
  printf '%s\n' "# Rehearsal stand-in (Songhealth #462): the watch trusts the Internal Test CA." "[Service]" \
    "Environment=NODE_EXTRA_CA_CERTS=/usr/local/share/songhealth-test-ca.crt" |
    install_stdin 0644 "$dropin/rehearsal-ca.conf"
  echo "$dropin/rehearsal-ca.conf"
  # The account's user manager, which lingers, reads the drop-in again.
  local uid
  uid=$(id -u "$ACCOUNT")
  if [[ -d /run/user/$uid ]]; then
    runuser -u "$ACCOUNT" -- env XDG_RUNTIME_DIR="/run/user/$uid" systemctl --user daemon-reload
  fi
}

# The central backup's stand-in (contract §3): it only reads Songhealth's folder of finished sets,
# takes each complete set it does not hold yet into a Restic repository on this machine, keeps 30
# daily and 12 monthly by each set's own time, and writes its status where the account can read it.
# The repository's password is made here and never leaves /root; the repository is thrown away with
# the machine. No production data and no store off the host are involved (#460).
backup_install() {
  apt-get install -y -qq restic >/dev/null
  install -d -m 0700 "$BACKUP_DIR"
  install -d -m 0755 "$STATUS_DIR"
  if [[ ! -f $BACKUP_DIR/password ]]; then
    (umask 077 && head -c 32 /dev/urandom | base64 >"$BACKUP_DIR/password")
    RESTIC_REPOSITORY=$BACKUP_DIR/repo RESTIC_PASSWORD_FILE=$BACKUP_DIR/password restic init --quiet
  fi
  install -m 0755 "$0" /usr/local/sbin/songhealth-stand-in.sh
  cat >/etc/systemd/system/songhealth-backup-stand-in.service <<UNIT
[Unit]
Description=Rehearsal stand-in for the central backup (Songhealth #460)

[Service]
Type=oneshot
ExecStart=/usr/bin/bash /usr/local/sbin/songhealth-stand-in.sh backup-run
UNIT
  cat >/etc/systemd/system/songhealth-backup-stand-in.timer <<UNIT
[Unit]
Description=Rehearsal stand-in for the central backup, at 04:00 Asia/Bangkok

[Timer]
OnCalendar=*-*-* 04:00:00 Asia/Bangkok

[Install]
WantedBy=timers.target
UNIT
  systemctl daemon-reload
  systemctl enable --now songhealth-backup-stand-in.timer
  restic version
  systemctl list-timers songhealth-backup-stand-in.timer --no-pager
}

backup_run() {
  export RESTIC_REPOSITORY=$BACKUP_DIR/repo RESTIC_PASSWORD_FILE=$BACKUP_DIR/password \
    RESTIC_CACHE_DIR=$BACKUP_DIR/cache
  local result=ok dir name files held newest partial
  held=$(restic snapshots --json --tag songhealth-set | jq -r '.[].tags[]' | sed -n 's/^set=//p') ||
    result=failed
  shopt -s nullglob
  for dir in "$SETS"/*; do
    name=${dir##*/}
    if [[ ! $name =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{6}Z$ || -L $dir || ! -d $dir ]]; then
      echo "backup-run: skipped $name: not one of Songhealth's sets"
      continue
    fi
    files=$(find "$dir" -mindepth 1 -maxdepth 1 -type f -printf '%f\n' | sort | paste -sd' ')
    if [[ $files != 'database.dump manifest.json media.tar' || $(find "$dir" -mindepth 1 | wc -l) != 3 ]]; then
      echo "backup-run: skipped $name: not a complete set ($files)"
      continue
    fi
    grep -qx "$name" <<<"$held" && continue
    # The snapshot carries the set's own time, read in this machine's zone as Restic reads --time.
    if (cd "$SETS" && restic backup --quiet --host songhealth --tag songhealth-set --tag "set=$name" \
      --time "$(date -d "${name:0:13}:${name:13:2}:${name:15:2}Z" '+%Y-%m-%d %H:%M:%S')" "$name"); then
      echo "backup-run: took $name"
    else
      result=failed
    fi
  done
  restic forget --quiet --host songhealth --tag songhealth-set --group-by host \
    --keep-daily 30 --keep-monthly 12 --prune || result=failed
  newest=$(restic snapshots --json --tag songhealth-set |
    jq -r '[.[].tags[] | select(startswith("set=")) | ltrimstr("set=")] | sort | last // ""') ||
    result=failed
  partial=$STATUS.partial
  jq -n --arg time "$(date -u +%Y-%m-%dT%H:%M:%SZ)" --arg result "$result" --arg newest "$newest" \
    '{time: $time, result: $result, newestSet: (if $newest == "" then null else $newest end)}' >"$partial"
  chmod 0644 "$partial"
  mv "$partial" "$STATUS"
  cat "$STATUS"
  [[ $result == ok ]]
}

case ${1:-} in
  caddy) caddy_install ;;
  tailscale) tailscale_install ;;
  test-ca) test_ca ;;
  name-check) name_check "${2:-}" ;;
  caddyfile) write_caddyfile && reload && echo "Caddyfile written, Caddy reloaded" ;;
  site) site "${2:-}" ;;
  alert) alert_install ;;
  mail-list) mail_list ;;
  mail-show) mail_show "${2:-}" ;;
  backup) backup_install ;;
  backup-run) backup_run ;;
  host-env) host_env ;;
  *) sed -n '2,/^set -euo/p' "$0" | sed '$d'; exit 2 ;;
esac
