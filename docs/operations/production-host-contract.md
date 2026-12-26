# Production host contract (Feature 016)

What Songhealth needs from the Production host, and what it gives back. Songhealth is one system
on the office's central server (`docs/adr/0009`); the server's own infrastructure is a separate
project in a private repository. This document is the interface both sides build against: the
host's project and, until the host exists, the minimal stand-in on the rehearsal machine (spec
#450, "The rehearsal"). It says what Songhealth relies on and never how the host provides it.

**Authority:** spec #450 "The Production host and the host contract" (Product Owner, 2026-11-25,
round 3) lists the six items below; `10` §3.1, §17 and §18 hold the decisions they serve. Terms
are `GLOSSARY.md`'s: the Operator approves, and the Deployment account is the one account without
sudo that owns Songhealth's runtime.

**What this repository holds of it:** Songhealth's side only. No address of the host, no
private-network configuration, no key, certificate or credential, and nothing about another system
appears here, in Songhealth's units or in its runbooks. Where Songhealth needs one of those, the
host names it in the account's own configuration, outside the repository.
[`scripts/host/preflight.sh`](../../scripts/host/preflight.sh) reads the host against items 1, 2, 5
and 6 and changes nothing: before the root steps, and again as the Deployment account before the
site file is installed (`production-foundation.md` §4.7, #466).

Each item gives:

- **Interface:** what one side calls, reads or places, and where.
- **Permission:** who may do it, and what the Deployment account may not.
- **Status:** what the item reports, and where Songhealth reads it.
- **On failure:** what happens, and who hears of it.
- **Recovery:** how it is put right, and whose step that is.
- **Owner:** which side owns which part. "The host" is the host's project, run by the Operator;
  "Songhealth" is this repository's part, run through the Deployment account under the Operator's
  approval.

## 1. The proxy and the certificate

- **Interface:** Caddy runs at the host's level for every system on it. Its configuration imports
  Songhealth's site configuration, a file this repository provides (#456 placed it; #458 added the
  body limit and the `/_image` rule; #460 adds the notice; #462 the access log), from a path the
  host chooses. That site
  answers `songhealth.moph.go.th` alone, forwards to
  Songhealth's loopback publication (`127.0.0.1:4321`, `production-foundation.md` §2, §10), passes the
  name to the application as a fixed `Host`, limits the request body to 51 MiB, and to 64 KiB at EmDash's API addresses open without sign-in (#607), refuses an address that it and the application would read differently (#607), refuses `/_image`
  except a thumbnail of the site's own media file, which it redirects to that file (#458, `production-foundation.md` §10), and answers with a static HTML
  notice and HTTP 503 while the application is stopped for the night's Recovery Set (§3). Where the
  site must refer to something private, such as which addresses may reach it before the cutover, it
  imports a named snippet the host defines, so no address enters the repository: `songhealth_private`
  closes the connection for every source outside the allowed network, and lets the machine's own
  loopback through, from which Songhealth's watch sends one request to the site's name at each
  check (#462). Caddy reads the
  certificate and key for the site's name from files the Operator places, named in a second
  snippet the host defines, `songhealth_tls`, and writes the site's access log through a third,
  `songhealth_log` (§5, #462; [`deploy/caddy/songhealth.caddy`](../../deploy/caddy/songhealth.caddy)
  imports all three), and requests no ACME certificate for a name they cover. A request for a host name no system serves is closed at the
  host's level, and closing it leaves every other system's site as it is: the connection ends with
  no HTTP answer, whether the name arrives in the TLS handshake or only in `Host` under the site's
  certificate. The rehearsal's stand-in does it with a catch-all `https://` site that aborts
  (`scripts/rehearsal/stand-in.sh`, #458).
- **Permission:** the Deployment account cannot read the certificate's key, change Caddy's
  configuration or reload it. A change to Songhealth's site configuration is reviewed in this
  repository and installed and reloaded by the Operator. Until the go-live of 2026-12-05, only
  Songhealth's site was restricted to the private network (spec #450, "Access before the cutover");
  since then it answers every source (#450 comment 7430064962).
- **Status:** Songhealth reads its side through its access log (§5), its watch's request at each
  check (§4), and its own checks through the
  proxy at the site's real name (`scripts/stack-check.ts`, `production-foundation.md` §10). Caddy's own state and the certificate's expiry are the host's to
  watch.
- **On failure:** if Caddy is down or refuses Songhealth's site, the site is unreachable while the
  application stays healthy behind it; the host's watch alerts. A configuration that does not load
  is refused by the reload, and the running configuration stays.
- **Recovery:** the Operator corrects the configuration or the certificate files and reloads Caddy;
  Songhealth's checks through the proxy confirm the site again.
- **Owner:** the host owns Caddy, its installation, its global configuration, the closing of unknown
  names, the private-network snippet and the certificate files. Songhealth owns its site
  configuration and its 503 notice.

## 2. Rootless Podman's prerequisites

- **Interface:** the host provides what rootless Podman with Quadlet needs for the Deployment
  account:
  - Podman with Quadlet, from the distribution (Ubuntu 26.04's is 5.7.0; the Quadlet keys the
    units use are in its documentation, spec #450 "Confirmed facts", and started as written on the
    rehearsal machine, #456), and the packages Podman and `netavark` only recommend: `uidmap` (not
    on the minimal cloud image), with subordinate UID and GID ranges for the account, `pasta`
    (package `passt`) for rootless networking, and `aardvark-dns` and `nftables` for the private
    network, without which the application cannot resolve the database's name (#456);
  - Podman's init at `/usr/libexec/podman/catatonit`, Podman's default `init_path`, which the
    application unit runs (`RunInit=true`, `production-foundation.md` §3, §7.1). Ubuntu's `podman`
    recommends `catatonit`, which installs that path; a host installed with
    `--no-install-recommends` installs `catatonit` by name;
  - `/usr/bin/stat` with the output the database unit's existing-store guard reads
    (`production-foundation.md` §3, §6.1). On Ubuntu 26.04 that path is the uutils `stat` and GNU's
    is `/usr/bin/gnustat`. On the rehearsal machine the uutils `stat` 0.10.0 printed the guard's
    exact records, and the unit keeps `/usr/bin/stat` (Product Owner, #456 comment 7166769976);
  - `git`, which an update runs in its two checkouts (`production-foundation.md` §7.12). The
    Production host had none until the Operator installed it for #470's update on 2026-12-13
    (`git version 2.53.0` in the Operator's terminal; Product Owner, #470 comment 7671914182, answer 1);
  - lingering for the account (`loginctl enable-linger`, `production-foundation.md` §4.6), so its
    user manager and Songhealth's units run without a login session and start at boot;
  - any change to a host safeguard, such as an AppArmor rule for Podman's `pasta` (Launchpad bug
    2154379), only once the Product Owner has approved it with its effect. On the rehearsal
    machine that bug logs one denial at each stop and the teardown still completes, so no change
    is made (#456 comment 7166769976).
- **Permission:** installing packages, setting subordinate ranges and lingering, and changing a
  safeguard are root steps of the Operator's, through Songhealth's guided script for the root steps
  it needs ([`scripts/host/root-setup.sh`](../../scripts/host/root-setup.sh), which installs these
  packages by name where the host has not). The Deployment account has no sudo. Songhealth installs Node 26.15.1, the version
  `package.json` pins, under the account from the official distribution with its checksum
  verified, for its operational scripts; no dependency and no development toolchain is installed
  on the host.
- **Status:** the account reads `podman --version`, `podman info`, `loginctl show-user` and its own
  units' state; the T016 harness records the host's versions and `stat`'s behaviour in T022.
- **On failure:** a missing prerequisite stops a unit from starting, and the unit's own refusal
  names it (`production-foundation.md` §6, §8). A host update that changes Podman's behaviour shows
  as a failed or restarting unit, which Songhealth's watch reports (§4).
- **Recovery:** the Operator installs or restores the prerequisite; Songhealth starts its units
  again and its checks confirm them. A Podman upgrade on the host is announced to Songhealth before
  it is applied, and the T016 harness runs again where it touches what the harness covers.
- **Owner:** the host owns the packages, the subordinate ranges, lingering and its safeguards.
  Songhealth owns its units, its Node under the account and what they run.

## 3. The central backup

- **Interface:** Songhealth takes a Recovery Set every night at 03:00 Asia/Bangkok with the
  application stopped (`10` §18) and keeps seven on the host (#460, `production-foundation.md`
  §7.9). It writes each set where the backup cannot see it
  (`~/.local/share/songhealth/recovery-staging/`), checks it, and only then moves it by a rename
  into its folder of finished sets, `~/recovery-sets/` under the account's home, the path the host
  is told once; a set there is therefore always complete: its own directory, named by its UTC time
  to the second (`2026-11-27T200000Z`), holding `database.dump`, `media.tar` and `manifest.json`
  and nothing else (`production-foundation.md` §7.6). The central backup takes each complete set
  from that folder, encrypts it and keeps it off the host. How long it keeps them is the central
  backup's own setting, which the host sets and Songhealth does not: 30 daily and 12 monthly (spec
  #450, "Recovery Sets, every night"), kept by the Product Owner with the measured figures (#468
  comment 7589583537). It writes its status to a file the account can
  read, at a path the host names: a JSON object with the time of its last run (`"time"`, UTC), its
  result (`"result"`, `"ok"` or `"failed"`) and the name of the newest set it holds off the host
  (`"newestSet"`). Bringing a set back from off the host places its three files in a folder the
  account can read, from which Songhealth's restore runs.
- **The account's configuration:** the host names its paths for Songhealth in one file the account
  reads, `~/.config/songhealth/host.env`, one `NAME=/absolute/path` a line:
  `SONGHEALTH_BACKUP_STATUS` for this status file, `SONGHEALTH_ALERT_COMMAND` for the alert
  command (§4) and `SONGHEALTH_ACCESS_LOG` for the access log (§5, #462). The Operator writes it;
  it holds no secret.
- **Permission:** the backup reads the folder of finished sets and never writes or deletes there;
  Songhealth removes its own sets beyond seven, and only its nightly run does. The account reads
  the status file and cannot read the backup's credentials or its encryption key. Bringing a set
  back is a root step of the Operator's, and a restore that can lose data waits for the Operator's
  approval each time. **No production set leaves the host before the data-governance approval**
  exists: the office's rules for keeping a set, which holds staff email addresses and passkey
  records, in the off-site store, even encrypted (spec #450, "Open questions"). Until then the
  central backup is not pointed at the Production host's folder. The Product Owner recorded the
  approval on 2026-12-09 (#450 comment 7550347033), and the central backup has taken the folder
  since that day (#468).
- **Status:** the status file. Songhealth's watch reads it and reports a run that failed, and a
  newest set off the host older than the night's (§4).
- **On failure:** a failed upload leaves the sets on the host as they are, and the status says
  `"failed"`; a status that stops changing reads as a failure too. A failed nightly set is
  Songhealth's own failure: no set reaches the folder, and Songhealth reports it.
- **Recovery:** the next night's run takes the sets still in the folder; the Operator can run the
  upload by hand. A restore is rehearsed at least every six months.
- **Owner:** Songhealth owns taking, checking, keeping and pruning its sets on the host, and
  restoring them. The host owns encryption, the copy off the host, its retention there, its
  credentials and bringing a set back.

## 4. The alert command

- **Interface:** one command the account can run, at an absolute path the host names in the
  account's configuration (`SONGHEALTH_ALERT_COMMAND` in `~/.config/songhealth/host.env`, §3), as
  `<alert command> <subject>` with the message's body on standard
  input. It sends the message through the host's own alert channel to the recipients the host has
  set: the host's existing channel, in place of an email (Product Owner, #468 comment 7403308859).
  A message longer than the channel takes in one piece, such as the weekly report (4,377
  characters on the rehearsal machine), arrives whole, split into parts or attached (#468). The
  nightly run calls it for a night that did not keep its set (#460); Songhealth's watch calls it when its
  service fails or restarts in a loop, when its readiness or its container's health fails, when the
  night's Recovery Set or the copy off the host fails (§3), when application errors appear in its
  own journal, when HTTP 5xx answers appear in its access log (§5), and when no run of the e-GP
  importer has finished for 14 days (#686); it also sends the weekly
  health report through it. The
  watch sends one message when a check starts failing or fails in a new way and one when it passes
  again, and nothing while it stays as it was (#462, `production-foundation.md` §7.11).
- **Permission:** the account runs it without sudo, chooses neither the recipients nor the sender,
  and cannot read the channel's credential. A message never carries a secret, an address of the
  host or a visitor's personal data.
- **Status:** exit status 0 when the message is accepted for sending; any other status when it is
  not. That a message really arrives in the host's channel is checked by a drill (spec #450,
  "Monitoring and alerts").
- **On failure:** Songhealth records the refusal in its own journal and tries again at its next
  check. The host watches its own sending.
- **Recovery:** the host's project restores sending; the next check's message, or the weekly
  report, shows it works again.
- **Owner:** the host owns the command, its channel and its recipients, and watches CPU, memory,
  disk and the certificate's expiry itself. Songhealth owns what it watches and when it calls.

## 5. Songhealth's access log

- **Interface:** Caddy writes the access log of Songhealth's site, and of no other system, to a file
  the account can read, one JSON object a request in Caddy's own log format, through the snippet
  `songhealth_log` the host defines and Songhealth's site file imports (§1). The host names its path
  in the account's configuration, `SONGHEALTH_ACCESS_LOG` in `~/.config/songhealth/host.env` (§3),
  and rotates it. The file exists, owned by Caddy's user, before the host's configuration is first
  validated or reloaded: `caddy validate` run as root opens each log it names and creates a missing
  one as root's, which Caddy's own user then cannot open, so the reload fails (#462, on Caddy
  2.11.9).
- **Permission:** the account reads it and never writes it. It holds visitors' addresses, so it
  stays on the host and out of evidence and issues; Songhealth's watch reports counts, never lines.
  How long it is kept is the host's setting, with the same question of a legal minimum as the
  application's journal (ADR 0005).
- **Status:** the file itself: Songhealth's watch counts the HTTP 5xx answers in it since its last
  check, and finds the line of its own request there (#462). It also reads each line's `ts` and
  `duration`, numbers of seconds in Caddy's own log format, to tell a notice of the proxy's that was
  answered while the application ran (#631).
- **On failure:** a log that is missing, unreadable or no longer growing while the site serves, or
  whose line of the watch's own request carries no `ts` or `duration` the watch can read, is
  reported by Songhealth's watch as a failure of the watch itself (§4; Product Owner, #631 comment
  7937714525, decision 6).
- **Recovery:** the Operator restores the log's path or permissions; the watch reads it again at its
  next check.
- **Owner:** the host owns the log's writing, rotation and retention. Songhealth owns reading it.

## 6. Limits and swap

- **Interface:** the host sets the Deployment account's resource limits (memory, CPU) and the
  machine's swap, per host and outside Songhealth's committed units. The limit leaves room for the
  database, the server and the startup build together: the startup build alone peaked at 2,093 to
  2,164 MiB on the workstation (`production-foundation.md` §7.1). On the rehearsal machine, with
  no limit set, the whole machine's peak was 2,978 to 3,031 MiB used at 4 vCPU and 2,784 to 2,788
  MiB at 2, both with 8 GB ([`464-host-sizes.md`](../evidence/464-host-sizes.md), #464; rehearsal
  figures). Swap is never a substitute for memory the system needs (spec #450); the Product Owner
  chose a 2 GB swap file on the Production host (#464 comment 7264677850).
- **Permission:** setting a limit or swap is a root step of the Operator's. The account reads its
  limits and cannot change them.
- **Status:** the account can read its limits where the host applies them, which the host tells
  it, and its own units' use (`systemctl --user status`); the host watches the machine's memory and
  swap.
- **On failure:** a start that runs out of memory is killed; the unit fails or restarts, and
  Songhealth's watch reports it (§4). The host's watch reports pressure on the machine.
- **Recovery:** the Operator raises the limit or the swap, after the figures say why; Songhealth
  starts its units again.
- **Owner:** the host owns limits and swap. Songhealth owns stating what it needs and measuring it.

## What this contract does not fix

How the host installs Caddy and loads the certificate, which network software makes the private
network, how the central backup encrypts, transfers and stores, which service carries the alerts,
and how limits are applied are the host's. Songhealth relies only on what each item's interface
states.

Some details here go beyond what spec #450 decided, so that both sides can be built against them,
and the Product Owner reviews them with this document: the snippet the site imports for the
private-network rule, the one naming the certificate files and the one writing the access log, and
the private-network rule's loopback for the watch (§1, the last two the Product Owner's on #462
comment 7221708960), the rename into the folder of
finished sets and the status file's three keys (§3), the folder's and the configuration file's
paths, a set's name and that its folder holds its three files and nothing else, and that the central
backup is not pointed at the folder before the data-governance approval (§3, #460), the alert
command's arguments (§4), the access log's JSON lines and its key in the account's configuration
(§5), and the announcement of a Podman upgrade
on the host before it is applied (§2). The tickets that build each side (#456, #458, #460, #462)
confirm them against the stand-in, and a change goes into this document first.
