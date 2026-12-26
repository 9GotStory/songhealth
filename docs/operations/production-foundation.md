# Production Foundation Operations (Feature 001)

Operator documentation for the Songhealth production foundation: the rootless Podman + systemd
Quadlet deployment defined by `deploy/` (Feature 001, tasks T017–T020) and its accepted
verification contracts. This document describes the accepted deployment **as built**; it adds no
policy, unit, or mechanism.

**Authority** (in the repository's authority order): the repository rules in
[`CLAUDE.md`](../../CLAUDE.md);
[`docs/website-modernization-docs/current/10-system-blueprint.md`](../website-modernization-docs/current/10-system-blueprint.md)
§§2–3.1 and 17–20.1; the approved Feature 001 artifacts in
[`specs/001-platform-foundation/`](../../specs/001-platform-foundation/); and, as the as-built
evidence for every behavior claimed below, the committed deployment definitions themselves:

| Artifact | Task | Role |
|---|---|---|
| [`deploy/Containerfile`](../../deploy/Containerfile) | T017 | single pinned production OCI image |
| [`deploy/quadlet/songhealth.network`](../../deploy/quadlet/songhealth.network) | T018 | private application network |
| [`deploy/quadlet/songhealth-db-data.volume`](../../deploy/quadlet/songhealth-db-data.volume) | T018 | persistent PostgreSQL data volume |
| [`deploy/quadlet/songhealth-media.volume`](../../deploy/quadlet/songhealth-media.volume) | T018 | persistent media volume |
| [`deploy/quadlet/songhealth-db.container`](../../deploy/quadlet/songhealth-db.container) | T019 | private-only PostgreSQL 18.7 unit |
| [`deploy/quadlet/songhealth-app.container`](../../deploy/quadlet/songhealth-app.container) | T020 | application unit (startup gates) |
| [`tests/operations/verify-startup.sh`](../../tests/operations/verify-startup.sh) | T013 | startup-acceptance gate (S1–S6) |
| [`scripts/verify-readiness.mjs`](../../scripts/verify-readiness.mjs) | T012 | recurring readiness helper |
| [`tests/operations/verify-foundation.sh`](../../tests/operations/verify-foundation.sh) | T016 | production lifecycle verification harness |

**Verification status**: this document is a documentation-only deliverable (T021). T015 (US1) is
accepted with runtime evidence; T019 and T020 have independent static review PASS at this
baseline. Production runtime/durability evidence (executing the T016 harness on a
production-capable verification host) is the T022 task. It ran on the Production host on
2026-12-04 and passed (#467,
[`T022-us2-production-durability.md`](../../specs/001-platform-foundation/evidence/T022-us2-production-durability.md)),
and the Product Owner accepted it (#467 comment 7402852229). The Recovery Set's backup and restore are §7.6 (#221,
which replaced T024–T027). Their drill, T028, ran on the Production host on 2026-12-13 (#469,
[`T028-us3-recovery.md`](../../specs/001-platform-foundation/evidence/T028-us3-recovery.md)): the
integrity check passed, and the Product Owner accepted it with its one deviation (#469 comment
7671212831). T030 to T032 are recorded for Feature 001's acceptance by the Product Owner (#470,
[`evidence/README.md`](../../specs/001-platform-foundation/evidence/README.md)). See §11.

## 1. Scope, authority, and verification status

In scope here: installation, one-time provisioning, startup, start/stop/restart/recreation,
the Recovery Set's backup and restore (§7.6), cutting a Release (§7.7, Feature 016), the nightly
Recovery Set (§7.9, Feature 016), Songhealth's watch (§7.11, Feature 016), an update and its
rollback (§7.12, Feature 016), the unit that an update, a rollback and a restore run in (§7.13),
readiness interpretation, the private database boundary, and the external HTTPS/reverse-proxy
boundary of the Feature 001 production baseline.

Out of scope of Feature 001's baseline: selecting a reverse-proxy or monitoring product (Feature 001 explicitly
excludes both; §10 states the required boundary only), scheduled backups and keeping several
Recovery Sets (#221), any second production stack (Docker/Compose and Kubernetes are not
baselines), and any boot-time or scheduling policy the committed units do not define (§4.6).

Feature 016 (spec #450) settles three of these for the Production host, which Songhealth shares
with the office's other systems (`docs/adr/0009`): the proxy is Caddy at the host's level, a
Recovery Set is taken every night and kept off the host, and monitoring is split between
Songhealth's watch and the host's (`10` §3.1, §17, §18).
[`production-host-contract.md`](production-host-contract.md) states what Songhealth needs from the
host for each. §2 and §10 already name the proxy's place and the split watch; §7.6 describes the
Recovery Set's commands and §7.9 the nightly run that takes one every night (#460), §7.11 the
watch (#462), and each
Feature 016 ticket brings this document to what it builds.

## 2. Production topology

```text
Internet
  -> external HTTPS/reverse-proxy boundary (the host's proxy, Feature 016; §10)
  -> host loopback 127.0.0.1:4321  (the ONLY publication — application port)
  -> systemd-songhealth-app  (Astro SSR + EmDash, non-root `node` user)
       -> private Podman network "songhealth"  (songhealth-network.service)
            -> systemd-songhealth-db  (PostgreSQL 18.7; NO published host port)

Named persistent volumes (survive all container replacement):
  songhealth-db-data -> /var/lib/postgresql   (PostgreSQL 18 PGDATA parent)
  songhealth-media   -> /app/media            (stable application media path)
```

Two containers, one private network, two named volumes, five Quadlet units under user systemd.
There is no separate backend, migration container, or orchestration layer: the application unit's
own startup sequence performs every gate before the server process starts (§6.2).

## 3. Prerequisites

- **Linux host with rootless Podman and user systemd/Quadlet.** Podman 6.1.3 is the researched
  reference release; the host must use a vendor-supported package whose Quadlet provides the
  `.container`/`.network`/`.volume`, health, and secret behaviors this deployment uses
  (verified against the v6.1.3 release-tag documentation in the T001 evidence). Record the exact
  host versions in runtime evidence — they are not pinned by this document.
- **Podman's init binary** at its default path `/usr/libexec/podman/catatonit`: the application
  unit runs it first in the container (`RunInit=true`, §7.1). Ubuntu 26.04's `podman` 5.7.0
  recommends the `catatonit` package, which installs that path (packages.ubuntu.com, read on
  2026-11-25 for #453); a host installed without recommends needs it installed by name.
- **A `/usr/bin/stat` that prints GNU coreutils' records** at that absolute path: the database
  unit's existing-store guard relies on that exact output contract (§6.1). Its availability, version, and behavior on
  the target host are **mandatory pre-adoption runtime evidence** — verify and record them
  before adopting a host (T022 records them; they are unverified until then). On Ubuntu 26.04
  that path is the uutils `stat` 0.10.0, which printed the guard's exact records on the rehearsal
  machine; the unit keeps `/usr/bin/stat` (§4.7).
- A non-root user account that will own the deployment, with the Quadlet units, environment
  files, and Podman objects created under that account (§4).
- The **accepted application image artifact** available in that user's rootless Podman storage
  (§4.5).
- External store-provisioning decisions already made: a target database name, a least-privilege
  application role and its separately protected credential, and provisioned persistent stores
  (§5).
- PostgreSQL client knowledge is not required on the host for ordinary lifecycle operation; all
  database verification in this deployment runs inside the containers with their own pinned
  tools.

## 4. Installation (rootless user systemd + Quadlet)

### 4.1 Place the Quadlet units

User systemd reads Quadlet files from the rootless search path; the conventional location is
`~/.config/containers/systemd/` (`$XDG_CONFIG_HOME/containers/systemd/`). Install the five
committed units and reload the user manager:

```bash
mkdir -p ~/.config/containers/systemd
cp deploy/quadlet/songhealth.network \
   deploy/quadlet/songhealth-db-data.volume \
   deploy/quadlet/songhealth-media.volume \
   deploy/quadlet/songhealth-db.container \
   deploy/quadlet/songhealth-app.container \
   ~/.config/containers/systemd/
systemctl --user daemon-reload
```

`daemon-reload` is required after installing **or changing** any Quadlet file: it re-runs the
generator that turns each file into a service. Inspect what the manager actually executes with
`systemctl --user cat songhealth-app.service` (the generated unit), not the source file alone.

Never edit the committed units on the deployment host to work around a refusal: each unit's
refusals name their prerequisite (§6, §8), and the T016 harness additionally verifies the
application unit's startup payload byte-for-byte against the accepted source. Install them
verbatim; deployment-specific values live in the external inputs (§4.3, §4.4), not in the units.

### 4.2 Generated unit, container, volume, and network names

Quadlet derives names mechanically; this deployment relies on the defaults:

| Quadlet file | Generated service | Runtime object |
|---|---|---|
| `songhealth-app.container` | `songhealth-app.service` | container `systemd-songhealth-app` |
| `songhealth-db.container` | `songhealth-db.service` | container `systemd-songhealth-db` |
| `songhealth.network` | `songhealth-network.service` | network `songhealth` (set by `NetworkName=`) |
| `songhealth-db-data.volume` | `songhealth-db-data-volume.service` | volume `songhealth-db-data` (set by `VolumeName=`) |
| `songhealth-media.volume` | `songhealth-media-volume.service` | volume `songhealth-media` (set by `VolumeName=`) |

The containers deliberately keep the Quadlet default container name (`systemd-<unit-base>`); the
volumes and network explicitly pin their names. The `Network=`/`Volume=` references in the
container units also generate systemd dependencies on the network/volume services, so starting
`songhealth-app.service` transitively prepares both volumes and the network and starts the
database unit first (`Requires=songhealth-db.service` + `After=`, with the database unit's
`Notify=healthy` making its "started" mean "healthy").

That dependency edge is ordering convenience, not proof of usability: if the database unit is
*skipped* by its input/store guards (§8.3), its start job completes without propagating an error
through the edge, and the application unit still fails closed at its own database-connectivity
prerequisites and startup gate. Each unit verifies its own boundary.

### 4.3 External environment files

Two operator-managed files supply the non-secret (and one secret-bearing) runtime inputs at the
systemd level. Both are loaded by `EnvironmentFile=` with the `%h` home specifier — no
host-specific absolute path is committed:

**`~/.config/containers/systemd/songhealth-db.env`** — the non-secret database bootstrap
identity, exactly two keys:

```ini
POSTGRES_USER=<bootstrap administrator name — an administrative identity, NOT the application's PGUSER>
POSTGRES_DB=<target application database>
```

The official PostgreSQL image initializes `POSTGRES_USER` as the cluster bootstrap administrator
*with superuser privileges* and creates `POSTGRES_DB` owned by it. That administrator is never
the application identity (§5.2). Only these two named variables are forwarded into the database
container — no other key in the file reaches it.

**`~/.config/containers/systemd/songhealth-app.env`** — the application runtime inputs, exactly
ten keys:

```ini
# PGPASSWORD is SECRET-BEARING (see the notes below): the application role credential.
HOST=127.0.0.1
PORT=4321
PGHOST=systemd-songhealth-db
PGPORT=5432
PGDATABASE=<target application database>
PGUSER=<least-privilege application role — enforced by the unit's startup prerequisites>
PGPASSWORD=<application role credential>
EMDASH_SITE_URL=<absolute production HTTPS origin>
FEEDBACK_MAIL_FROM=<the Feedback form's sending account's address>
FEEDBACK_MAIL_TO=<the complaints officer's mailbox>
```

Only these ten named variables are forwarded into the application container (bare-name
`Environment=` forwarding); no other key in the file reaches it. The unit itself sets
`FEEDBACK_TRANSPORT=smtp` and leaves `FEEDBACK_HOURLY_CAP` unset, 20 an hour (`.env.example`). The
two Feedback addresses (Feature 018, #516) are not secret but stay out of the repository;
[`scripts/host/feedback-setup.sh`](../../scripts/host/feedback-setup.sh) adds them, and the unit
tests them in the shell's own environment, as it tests `PGPASSWORD`, so no status line prints
them. `systemd` does not expose
`EnvironmentFile` values in unit definitions, `systemctl show`, or the journal.

**EnvironmentFile comment/quoting rules — the credential must survive parsing exactly.**
`systemd` parses an `EnvironmentFile` with its own line parser, not shell semantics
(`systemd.exec(5)`; the v259 `parse_env_file` implementation). The bytes on the line are **not**
the value verbatim: comments, whitespace, quotes, and backslashes are all processed.

- A line whose first non-whitespace character is `#` or `;` is a comment and is ignored — this is
  the **only** comment form. There are **no inline comments**: in `KEY=VALUE`, everything after
  the `=` belongs to the assignment. An annotation placed after the value — even separated by
  spaces and a `#` — is preserved as part of the value, silently changing the credential and
  failing authentication. Keep annotations on their own comment line, as above.
- **Unquoted value:** leading whitespace is skipped and trailing whitespace trimmed; a value
  beginning with `"` or `'` is parsed as quoted instead. **Every backslash escapes the character
  that follows it and is itself dropped** — `PGPASSWORD=demo\value` parses as `demovalue`, not
  `demo\value`. Write a literal backslash doubled (`demo\\value` → `demo\value`), and never end
  the line with an odd trailing backslash (a backslash before the newline continues the line).
- **Double-quoted value (`"…"`):** the quotes are removed; whitespace inside — leading, trailing,
  interior — is preserved exactly; an unescaped `"` ends the value. A backslash escapes only
  `\`, `"`, `` ` ``, and `$` (backslash removed); before any other character the backslash stays
  literally, as in the shell.
- **Single-quoted value (`'…'`):** the quotes are removed and the content between them is
  **fully literal** — no escape processing at all, whitespace and `#` included. This is the
  exact representation for a credential containing backslashes, double quotes, `$`, spaces, or
  other parser-significant bytes, provided the credential itself contains no single quote (a
  single quote inside a value is carried bare in unquoted or double-quoted form instead).

The practical rule: keep nothing else on the line, and choose the representation that
round-trips the credential's **actual intended bytes** — unquoted when it contains no backslash,
no quote character, and no leading/trailing whitespace; single-quoted when it contains any of
those except a single quote; double-quoted (with `\`, `"`, `` ` ``, `$` escaped) otherwise. Do
not reshape the credential to suit the file: if authentication fails while the role and its
credential are otherwise confirmed, suspect the file's encoding first — fix the representation,
not the deployment, and never the value. The units never print values.

`PGHOST` must be `systemd-songhealth-db` — the database container's resolvable name on the
private `songhealth` network. `PGPASSWORD` is secret-bearing: protect the file (mode `0600`,
operator-owned). It lives in this host-protected file rather than a Podman file-secret because
the accepted recurring readiness contract (`scripts/verify-readiness.mjs`, run through
`podman exec` and as the container healthcheck) reads it from the container's configured
environment, which a file-mounted secret cannot satisfy. Consequently **`PGPASSWORD` is present
in the container's configured environment: raw `podman inspect` output, `--format` dumps of the
container `Env`, or any environment listing inside the container can disclose it** — treat such
output as secret-bearing and never paste it into evidence, tickets, or logs. The readiness
helper and all gate output are redacted and safe to share (§8.2).

Port and bind behavior is fixed by the deployment; do not vary it:

- `PORT` **must equal `4321`**. The committed publication is `127.0.0.1:4321:4321`, and an
  `ExecCondition` rejects any disagreeing `PORT` before any container exists, so the listener,
  the readiness probe, the healthcheck, and the publication cannot silently diverge.
- `HOST` stays `127.0.0.1`, the loopback application address of the accepted readiness contract
  (the helper probes `http://127.0.0.1:$PORT/` inside the container). The unit itself starts the
  server process with an in-container `0.0.0.0` bind as explicit deployment configuration —
  rootless port forwarding delivers published traffic to the container's network address, not to
  the container's own loopback — while the *external* boundary remains loopback-only: the host
  side of the publication binds `127.0.0.1` only, and the container's other interface is the
  private network shared only with PostgreSQL. No unintended interface is exposed.

A missing environment file fails the unit load before any container exists; a missing/empty
required key (or a disagreeing `PORT`) *skips* the unit (§8.3) — in every gated case no container
is created, no secret is read, and the healthy notification cannot fire.

### 4.4 Protected secret inputs

Four Podman secrets, created once by the operator and never committed. Create each from a
protected file (mode `0600`, outside Git), never from a value on the command line:

```bash
podman secret create songhealth-db-password <path-to-protected-file>
podman secret create songhealth-migration-database-url <path-to-protected-file>
podman secret create songhealth-encryption-key <path-to-protected-file>
podman secret create songhealth-feedback-smtp-url <path-to-protected-file>
```

On a host, `root-setup.sh` creates the first three and calls `feedback-setup.sh`, which asks for
the fourth (§4.7).

| Secret name | Consumed by | Purpose |
|---|---|---|
| `songhealth-db-password` | `songhealth-db.container` via the image's native `POSTGRES_PASSWORD_FILE=/run/secrets/songhealth-db-password` | bootstrap administrator credential (initialization only) |
| `songhealth-migration-database-url` | `songhealth-app.container` startup command (read from `/run/secrets/`, exported only into the application process environment) | `EMDASH_MIGRATION_DATABASE_URL` — the migration connection URL, whose embedded password is part of the secret |
| `songhealth-encryption-key` | `songhealth-app.container` startup command (same mechanism) | `EMDASH_ENCRYPTION_KEY` — required at runtime, exists only in the runtime environment, with an independently protected recovery copy |
| `songhealth-feedback-smtp-url` | `songhealth-app.container`, `Secret=…,type=env,target=FEEDBACK_SMTP_URL` | `FEEDBACK_SMTP_URL` — the Feedback form's SMTP connection string (`smtps://`, or `smtp://` with STARTTLS), whose user and password are the sending account's (Feature 018, #516) |

The two application secrets are mounted read-only as files and are **not** part of the
container's configured environment, so `podman inspect` cannot leak them; anything that dumps
the *application process* environment can. The Feedback form's secret is given as an environment
variable, which leaves the accepted startup payload unchanged (Product Owner, #516 comment
7584670357, item 2): `podman inspect` shows its name only, while an environment listing inside the
container shows its value, so treat such output as secret-bearing, as `PGPASSWORD`'s (§4.3).
Missing secrets fail container creation. Keep an
independently protected recovery copy of every required runtime secret
(`runtime-secret-recovery.md`).

**Identity matching.** The migration URL inside `songhealth-migration-database-url` must
identify the **same intended database** as the `PG*` inputs — same host (`systemd-songhealth-db`),
port (`5432`), database (`PGDATABASE`), and user (`PGUSER`). Agreement is enforced by the
startup gate (S1) by comparing the non-secret identity components only, and re-proved in S3
against the native inspected target label; the password and full URL are never printed. A
disagreement skips/blocks startup naming the mismatching field only.

### 4.5 Application image identity and availability

Every production image is pinned by explicit version **and** immutable digest:

- Application: `localhost/songhealth-app:1.2.5@sha256:3a82df90020be63d6c3a09aebf102d04df9fa97ec6643e81bd2bbdc409eb1819`,
  Release 1.2.5, whose commit carries the database's unit on PostgreSQL 18.7 (#665; the database
  moves by §7.12 "A Release that moves the database's image"), built from `2a21417` on `main` and
  tagged `v1.2.5` (PR #670; its record and archive: §7.7). Before it, Release 1.2.4,
  `localhost/songhealth-app:1.2.4@sha256:3bb3323f16d164dfc387ac7d31ac8faa42f2555d2e2ff2110cbbcb73a4d45cc9`,
  on Node 26.15.1 for CVE-2026-143945 (#661), built from `0c29e5a` on `main` and tagged `v1.2.4`
  (PR #662). Before that, Release 1.2.3,
  `localhost/songhealth-app:1.2.3@sha256:c3b39ee7a4ccf007422b4b076d71673e8ddca61bc173439434536b3e9e5f346b`,
  with #653's lockfile update for the advisories npm fixes in range, built from `6a3d57f` on `main`
  and tagged `v1.2.3` (PR #656). Earlier, Release 1.2.2,
  `localhost/songhealth-app:1.2.2@sha256:7ba3cc63f5751d186a3c1aaeea5ad9a0d6f0e2d892ba6457472f7932e5d87cbc`,
  whose commit carries #609's site file (installed on its own, §10) and #631's watch, built from
  `570f262` on `main` and tagged `v1.2.2` (PR #650). Earlier, Release 1.2.1,
  `localhost/songhealth-app:1.2.1@sha256:2fd007ca24efcc831d759442f7c99d76694252902ac489977f96080c609be151`,
  astro 7.4.14 for three advisories (#610), built from `9ac92fe` on `main` and tagged `v1.2.1`
  (PR #613). Earlier, Release 1.2.0,
  `localhost/songhealth-app:1.2.0@sha256:431dde8e26f91d5ffed7cc168536f0468de8dd47bdfc683339b398843f7da5d1`,
  the first that needs the content model update of §7.4 on a host that serves, built from
  `4facf88` on `main` and tagged `v1.2.0` (PR #604). Earlier, Release 1.1.0,
  `localhost/songhealth-app:1.1.0@sha256:12177fcc8a900b0de46815f07ad5416283f35285a957399697ef88262394abbf`,
  the first that carries Feature 018's Feedback page, built from `e5e1a7b` on `main` and tagged
  `v1.1.0` (#516), for #516's update on the Production host (§7.12). Earlier, Release 1.0.1,
  `localhost/songhealth-app:1.0.1@sha256:21476df28b1d760767669dc9840824d37af70b6f202a82ee44d2df0f04005905`,
  built from `0f02bbf` on `main` and tagged `v1.0.1` (#470), for #470's update and rollback on the
  Production host (§7.12). Earlier still, Release 1.0.0,
  `localhost/songhealth-app:1.0.0@sha256:6522bfdd1428b425f0fa3d033777381579c10a1c1e96b34b82523651fd4b7f5a`,
  the first production Release, built from `49823ba` on `main` and tagged `v1.0.0` (#465), was
  pinned. The rehearsal's release candidates came earlier: 1.0.0-rc.3,
  `localhost/songhealth-app:1.0.0-rc.3@sha256:0cbe0a6ecb4e523098444c4025abc4a50e2e7d36a76e72e33373e888a94dc6d6`,
  which #463's second update deployed over 1.0.0-rc.2, both built from `99680bd`; 1.0.0-rc.2,
  `localhost/songhealth-app:1.0.0-rc.2@sha256:7137fd8d77d9e2f669d40460588450e9ea00a479ed3a0468d207c7a5a2d3b109`;
  and 1.0.0-rc.1,
  `localhost/songhealth-app:1.0.0-rc.1@sha256:316d4f748127ad1314d48190b7e2baaac3063a3eaecdad6678b9076138eca1c7`,
  built from `38bc570` (#455). Feature 001's accepted artifact,
  `localhost/songhealth-app:0.0.1@sha256:4cfccf41d4e10fc32f1f9dc76d5b7a69bed049b7b03556eb82059f5278de7407`,
  was pinned before 1.0.0-rc.1 and stays on the workstation as a record.
- PostgreSQL: `docker.io/library/postgres:18.7@sha256:5bf055c7e002b432aea71501b03b09c53097f68e4456a87529efb48637fae579`,
  since Release 1.2.5 (#665); before it,
  `docker.io/library/postgres:18.6@sha256:fc973eb97c9fd04bfa1840e0f510719a584ccb3be8debfe6a4144637a9dfe8cf`.
  How a host moves from one to the other, and back: §7.12 "A Release that moves the database's
  image".
- The application image's build base is itself digest-pinned inside the Containerfile
  (official Node 26.15.1 image since #661, for CVE-2026-143945). The release candidates and every
  Release from 1.0.0 to 1.2.3 were built on Node 26.13.0 (#101), and Feature 001's 0.0.1 on Node 24.21.0.

Podman resolves the digest against local image storage, so any other or rebuilt image fails
container creation closed. Two consequences for operators:

1. **The pinned application image must be present** in the deployment user's rootless Podman
   storage (inspectable as `localhost/songhealth-app@<the digest the unit pins>`). A fresh
   `podman build -f deploy/Containerfile …` does **not** satisfy the pinned identity: default
   image builds are not bit-reproducible across build times, so a rebuilt image has a different
   digest by construction. A Release's image is built on the workstation only and moved to the
   host as an archive (`10` §3.1, "Two builds"): never build an image on the Production host.
   That is not the startup build, the application's own build that the startup gate runs inside
   the container at every start (§6.2), which stays.
   - **Where Feature 001's artifact is.** As of 2026-10-29 (Feature 002 T037) it is held in the rootless Podman storage of `thanakorn` (UID 1000). Its build account, UID 1001,
     was retired.
   - **Moving it.** Move it between accounts or hosts with
     `podman save --format oci-archive --uncompressed` and `podman load`, which keep the
     manifest digest of an image whose manifest lists uncompressed layers, as Feature 001's
     0.0.1 does. Podman 6.2.0's `podman build` compresses the layers its manifest lists unless
     given `--disable-compression=true`, and such an image saved `--uncompressed` loads with
     another digest (#455, measured on the workstation, 2026-11-25); `docker-archive` changes
     the digest of either. A Release's image is therefore built uncompressed, and its cut loads
     the archive into an empty store to read the digest back (§7.7).
2. **Changing the accepted build is a review-gated change to the pinned identity** in the
   committed unit — never an automatic re-pin, and never a fallback to a bare mutable tag or
   `latest`. (The PostgreSQL image is an upstream registry reference and is pulled by digest if
   absent.)

### 4.6 User-session lifetime and boot persistence

User units run under the per-user service manager (`user@.service`). By default that manager
exists only while the account has at least one login session open, and it — with every unit
under it, including this deployment — terminates when the last session closes. Two independent,
operator-owned decisions control lifetime; the committed units deliberately define **no
boot-time enablement policy** of their own:

- **Keep the manager running across logout/boot (enables unattended operation):** enable
  lingering for the deployment account, once, with administrator assistance:

  ```bash
  sudo loginctl enable-linger <deployment-user>
  ```

  With lingering enabled, the user manager starts at boot even with no login session and is not
  terminated on logout. Without it, plan for an active login session whenever the platform must
  run, or accept that it stops with the last session.

- **Start the units automatically when the manager starts (boot enablement):** the services the
  Quadlet generator emits are transient from systemd's perspective — `systemctl --user enable
  songhealth-app.service` is not the mechanism. Instead, the generator applies an `[Install]`
  section from the Quadlet source (or a drop-in) at generation time, the same way `systemctl
  enable` would. To enable the application unit without modifying the committed file, add a
  drop-in next to it and regenerate:

  ```bash
  mkdir -p ~/.config/containers/systemd/songhealth-app.container.d
  printf '[Install]\nWantedBy=default.target\n' \
    > ~/.config/containers/systemd/songhealth-app.container.d/10-enable.conf
  systemctl --user daemon-reload
  systemctl --user is-enabled songhealth-app.service
  ```

  (Repeat for `songhealth-db.container` if the database should also start on its own; the
  application unit already pulls the database unit in via its dependency edge.) Enabling a unit
  does not start it now — combine with §7.1, and note both decisions are deployment choices this
  baseline documents but does not prescribe.

### 4.7 An Ubuntu Server 26.04 host (Feature 016)

What an Ubuntu Server 26.04 host needs, as it was done on the rehearsal machine (#456: Ubuntu
26.04.1 LTS from the official cloud image, kernel 7.0.0-43, Podman 5.7.0, 4 vCPU and 6 GB;
rehearsal evidence only, spec #450 "The rehearsal"). The host's own part (Caddy, the private
network, the certificate files and the three snippets Songhealth's site imports) is the host's
project ([`production-host-contract.md`](production-host-contract.md)); the rehearsal used a
throwaway stand-in, `scripts/rehearsal/stand-in.sh`.

**The preflight, which changes nothing** (#466; Product Owner, #466 comment 7266817519).
[`scripts/host/preflight.sh`](../../scripts/host/preflight.sh) reads the host against
[`production-host-contract.md`](production-host-contract.md) items 1, 2, 5 and 6, without sudo and
writing nothing:

- the system, its CPU and memory; Podman and the packages below (a Podman other than 5.7 passes
  with a note: where it comes from is not read, and contract §2 has an upgrade announced and the
  T016 harness run again);
- Caddy, and whether the host's Caddyfile imports the sites directory: an import in that directory
  whose last part matches `songhealth.caddy`, since an import's wildcard never crosses a `/` (a
  wildcard in one of the pattern's folders fails the line, though Caddy reads it);
- the three snippets, each defined before that import, in the Caddyfile or in a file imported
  earlier, a file the same import reads before `songhealth.caddy` included. Caddy reads a snippet
  only once it is defined ("File to import not found" otherwise), and the files one import matches
  in byte order (Caddy 2.11.9 `caddyconfig/caddyfile/parse.go`, and `caddy adapt` on the rehearsal
  machine, #466);
- the file `songhealth_log` names: there, and owned by Caddy's user;
- `stat`'s records against the database unit's guard, on a directory, a file, an empty file, a
  symbolic link and a missing path, and the same as `/usr/bin/gnustat`'s where the host has it;
- the 2 GB swap file (read as 10 % either side of 2 GiB), and `vm.nr_hugepages` 0, with
  `vm.overcommit_memory` and `vm.swappiness` beside it, which no decision fixes.

It prints one PASS or FAIL line an item, and no address, no path of the host's and no snippet's
contents. It exits 1 when any item fails and 2 on a wrong argument or as root, and its output goes into the
Production host's record. A FAIL is put right before the step it comes before: the host's items by
the host's project, the account's by `root-setup.sh`. It runs twice:

```bash
bash preflight.sh --caddy-sites-dir <directory the host's Caddyfile imports> \
  [--caddyfile <the host's Caddyfile, when not /etc/caddy/Caddyfile>]
bash preflight.sh --caddy-sites-dir <the same directory> [--caddyfile <...>] --account
```

- **Before step 1,** by the Operator, from any account but root. A package that step 1 installs may
  still be missing. A log folder closed to that account fails the `log` line with that reason, and
  the second run reads it.
- **As the Deployment account,** with `--account`, once step 4 has authorized the Operator's key
  (§4.8; #466 authorized Claude Code's, before ADR 0011) and
  before step 6 installs the site file. It reads the same items, with every package installed, and
  what only the account shows:
  - no sudo group, and `sudo -n true` refused (sudo logs the refused attempt);
  - its subordinate ranges, and lingering with its user manager running;
  - the limits of `user.slice`, its own slice and its user manager, none under the floor of the
    startup build's own peak (contract §6), which leaves the database and the server unmeasured.
    A limit the host sets elsewhere is read where the host says it applies;
  - the access log readable by it.

  So the Operator answers no at step 6's question the first time, and the script stops there. Once
  this run passes, the Operator runs the script again: steps 2 to 5 find their work done, and step 1
  lets apt confirm the packages again. A log missing at step 6 is what #462 met: `caddy validate`,
  run as root, creates it as root's, and the reload then fails.

1. **Root steps, by the Operator.** From a checkout at the Release record's
   `deploymentConfigCommit` (§7.7), with Songhealth's site file and the Operator's public key
   (§4.8)
   copied to the host (the Operator's own copy, by their own means):

   ```bash
   sudo bash root-setup.sh --account <deployment account> --authorized-key <public key file> \
     --site-config songhealth.caddy --caddy-sites-dir <directory the host's Caddyfile imports> \
     [--caddyfile <the host's Caddyfile, when not /etc/caddy/Caddyfile>]
   ```

   [`scripts/host/root-setup.sh`](../../scripts/host/root-setup.sh) explains each step and waits
   for a yes: the packages below, the account without sudo and its subordinate ranges, lingering
   (§4.6), the account's SSH key, the secrets and both environment files (§4.3, §4.4) with a
   root-only recovery copy the Operator moves to their protected store
   ([`runtime-secret-recovery.md`](runtime-secret-recovery.md) §5), then the Feedback form's
   connection string and addresses, which
   [`scripts/host/feedback-setup.sh`](../../scripts/host/feedback-setup.sh) asks for (the
   connection string not echoed) from the mail provider's account (§4.4), and the site file placed
   and Caddy reloaded; a site file Caddy refuses is taken out again before any reload. It prints no
   secret and replaces none that exists.
   From here on the work is done as the account over SSH, by the Operator or by an agent under
   ADR 0012: `install-node.sh`, `provision-stores.sh`, the Release's folder and the units from the
   same checkout are copied to the account's home with `scp`.
2. **Node, as the account.** `bash install-node.sh <version>` with the version `package.json`
   pins (`engines.node`): [`scripts/host/install-node.sh`](../../scripts/host/install-node.sh)
   downloads the official Linux x64 archive, checks it against the release's `SHASUMS256.txt`
   and unpacks it under `~/.local/opt`, then removes the `npm`, `npx`, `corepack` and C headers
   the archive carries, so `node` alone stays. Nothing else is installed: no package, dependency
   or toolchain.
3. **The Release's image, as the account.** Copy the Release's folder (§7.7) to the host, then
   `sha256sum -c songhealth-app-<version>.oci.tar.sha256`,
   `podman load --input songhealth-app-<version>.oci.tar`, and compare
   `podman image inspect localhost/songhealth-app:<version> --format '{{.Digest}}'` with the
   record's `digest`. Nothing is built on the host; the startup build runs inside the
   application's container at every start (§6.2).
4. **The units.** Copy the five files of `deploy/quadlet/` at `deploymentConfigCommit` into
   `~/.config/containers/systemd/` (§4.1), add the boot drop-in for the application unit (§4.6) and
   run `systemctl --user daemon-reload`.
5. **The stores, once.** `bash provision-stores.sh`
   ([`scripts/host/provision-stores.sh`](../../scripts/host/provision-stores.sh)): Phase A (§5.1),
   the application role (§5.2) and the media store with its marker (§5.3). It refuses a store
   that is not empty.
6. **Start.** `systemctl --user start songhealth-app.service` returns once the container is
   healthy (§6.2); `podman exec systemd-songhealth-app node scripts/verify-readiness.mjs` reports
   `ready`. Then run the deployed-stack check through the proxy (§10, `scripts/stack-check.ts`),
   which asks the site from an allowed device and from a source outside the allowed network, which
   gets no page. Once the site answers every source, as the Production host's has since the
   go-live, the check names the public name alone (§10, `--public`).

**Where Ubuntu differs** (each seen on the rehearsal machine; Product Owner, #456 comments
7164993353 and 7166769976):

| Difference | Seen | Done |
|---|---|---|
| Podman 5.7.0, where the units were written on Fedora's 6.x | The generator produced the five services; every key the units use started as written, `Notify=healthy`, `HealthCmd`, `Secret` and `PublishPort` included | Nothing changed |
| Packages Podman only recommends | The cloud image has no `uidmap`; without recommends there is no `catatonit`, and `netavark` lacks `aardvark-dns`, so the application's gate failed with `EAI_AGAIN` resolving the database's name | `root-setup.sh` installs `podman uidmap passt catatonit dbus-user-session aardvark-dns nftables` by name, without recommends. A database started before `aardvark-dns` existed must be restarted once |
| `/usr/bin/stat` is uutils 0.10.0 (GNU's is `/usr/bin/gnustat`) | The guard's command under `podman unshare` printed the same records as GNU's on the real store, and matched on an empty file, a symbolic link and a missing path; only standard error differs | The unit keeps `/usr/bin/stat`; the preflight reads it before the root steps (#466), and T022 records it again |
| The uutils `install` 0.10.0 reads no pipe through `/dev/stdin` (#462 retro) | #460's line that wrote `host.env` through `install` from `/dev/stdin` failed on the rehearsal machine | The host scripts copy a temporary file instead, as `install_stdin` in `scripts/rehearsal/stand-in.sh` does, and `npm run lint:shell` refuses `install` with `/dev/stdin` |
| AppArmor and `pasta` (Launchpad 2154379) | Each stop logs one denial: profile `pasta` refuses `SIGTERM` from `podman`. The rootless network's teardown still completed in three stop/start cycles | No safeguard changed; the denial is recorded as known |
| The same denial, on the database unit (#459) | When the database, the last container on the rootless network, stops, its `ExecStop` (`podman rm`) exits 125 on `rootless netns: kill network process: permission denied`, so `songhealth-db.service` ends a planned stop `failed`, result `exit-code`: nine stops of nine in the T016 run. No `pasta` is left running, and the next start leaves the unit `active`, result `success`. A Recovery Set's commands (§7.6) stop the application alone, and the nightly run (§7.9) left `songhealth-db.service` `active` through each of its runs on the rehearsal machine (#460) | No safeguard and no unit changed (Product Owner, #459 comment 7213181563). The watch is to raise no alert for it after a planned stop, which #462 builds and tries; the Production host is read again in #466 and #467 |
| PostgreSQL under Linux 7.0 (release notes, known issues) | `huge_pages` is `try`, its status `off`: the host reserves no huge pages. #464 measured both ways, 75 pages of 2 MiB reserved and none, with pgbench at four clients and the site's pages at 4 and 2 vCPU: no difference its rounds could separate from the workstation's other work ([`464-host-sizes.md`](../evidence/464-host-sizes.md)) | Nothing changed; the Product Owner keeps it so (#464 comment 7264677850) |
| `sudo` is sudo-rs | The Deployment account is refused | Nothing changed |

**Measured on the rehearsal machine** (4 vCPU, 6 GB, no swap used): the first start, with 90
migrations applied, 35.7 s from `systemctl --user start` to healthy; later starts 34 to 42 s; the
application healthy 68 s after boot with nobody logged in. The application service's peak memory
2,469 MiB and the whole machine's 2,549 MiB used during the first start.

**The two host sizes** (#464, 2026-11-29, 1.0.0-rc.3; record
[`docs/evidence/464-host-sizes.md`](../evidence/464-host-sizes.md); rehearsal figures, not a
benchmark of any provider's host, and no size approved): 4 vCPU and 2 vCPU, both with 8 GB, two
rounds each. With no huge pages reserved, the whole machine's peak was 2,978 to 3,031 MiB used at
4 vCPU and 2,784 to 2,788 MiB at 2, with no swap and no memory pressure; the application unit's
start 22.6 to 35.6 s at either size; the machine's boot to the application healthy 56.1 and 65.4 s
at 4 vCPU, 76.1 and 89.1 s at 2. The request set, one request at a time and then four at once,
used about half of 4 vCPU and four fifths of 2. The record keeps the measured results, the
calculated estimates (12 GB among them), the assumptions and the limitations apart.

**Measured over the T016 harness's run** (#459, 2026-11-27, 1.0.0-rc.1, the same machine; record
[`docs/evidence/459-t022-rehearsal.md`](../evidence/459-t022-rehearsal.md)), from the user
journal's `Starting`/`Started` and `Stopping`/`Stopped` lines: the whole run 323.3 s; the
application unit's start, with the database already healthy, 22.5 to 24.2 s (ten starts); the
database's start 6.0 to 6.5 s (nine); the application's stop 0.36 to 0.53 s, ending `inactive`
(ten); the database's stop 0.51 to 0.63 s (nine, each ending `failed`, above). The application
service's peak memory, read from its cgroup's `memory.peak` every second, 2,526 MiB (2.4G for each
invocation by systemd's own count); the database service's, 87 to 89 MiB for each invocation by
systemd's count; and the whole machine's, at most 3,023 MiB used of 5,919 MiB.

### 4.8 The Operator's account on the workstation (#616)

> **Replaced on 2026-12-23 (ADR 0012, #648).** The daily account holds a production key and sudo
> again, and agents may act on Production with the Operator's approval. The Operator's account
> still exists as a spare way in. The steps below are the record of how #616 made the split, and
> the way back to it.

An AI agent has no way to act on Production (ADR 0011). The agents run as the workstation's daily
account, which holds no production key, no owner login on GitHub and no sudo. The Operator works
from an account of their own, which holds all three. Its password, its key's passphrase and every
sudo are typed only in that account's own login: the workstation's login screen (GNOME's Switch
User, or a text console such as Ctrl+Alt+F3), never `su`, `sudo -iu` or `machinectl shell` from
the daily account's terminal, whose processes could read what is typed there
(`kernel.yama.ptrace_scope` is 0 on the workstation, and the account's shell start-up files are
its agents' to write). Clipboards do not cross accounts: a step's output for the daily account
goes into a file under `/tmp` the Operator's account owns, mode 0644, and holds no secret.

Made on 2026-12-18 (#616; the steps' output is in `docs/evidence/616-agent-access.md`), in this
order. `<operator>` is the Operator's account, `<daily>` the daily account, `<old key>` the
production key the daily account held. Each script names the account it must run as and stops in
any other: #616's first run of steps 3 and 4 went to the daily account, which then held a key
nobody may use; it was deleted, and the steps ran again in the Operator's login.

1. **The account**, in the daily account's terminal, the last sudo typed there:

   ```bash
   sudo useradd --create-home --comment 'Songhealth Operator' <operator>
   sudo passwd <operator>     # a temporary password: step 3 replaces it in the account's own login
   sudo usermod -aG wheel <operator>
   stat -c '%a %U:%G %n' /home/<operator>     # 700 <operator>:<operator>
   ```
2. **Read access to the Release folders**, from the daily account, which owns them: traverse
   alone on the folders above, read on `releases` (§7.7). Access runs one way:

   ```bash
   setfacl -m u:<operator>:x ~ ~/.local ~/.local/share ~/.local/share/songhealth
   setfacl -R -m u:<operator>:rX ~/.local/share/songhealth/releases
   ```

   `release.ts cut` makes each new version's folder with mode 0700, so after a cut the same
   `setfacl -R` line runs again before §7.12's step 3 (a default ACL would be masked by that
   mode).
3. **Sudo moves**, in the Operator's login: first `passwd`, since step 1 typed the password in the
   daily account's terminal (#616 kept the password step 1 set, an accepted risk: Product Owner,
   #616 comment 7843619791); then `sudo -v` and
   `sudo gpasswd -d <daily> wheel`;
   `id -nG <daily>` prints no `wheel`. Processes started before it keep the group until the daily
   account's next login, so the workstation restarts once after this step (step 8).
4. **The production key**, in the Operator's login: `ssh-keygen -t ed25519 -f
   ~/.ssh/songhealth-production_ed25519`, with a passphrase, and a `Host songhealth-production`
   block in `~/.ssh/config` (mode 0600) naming the host's address, the Deployment account, that
   key and `IdentitiesOnly yes`. The public key's line goes into a file under `/tmp` the account
   owns, mode 0644 (#616: `/tmp/songhealth-616-p2.txt`), for step 5.
5. **The host authorizes it**, the old key's last use, from the daily account's terminal: the
   public key line is read from step 4's output file and appended with
   `ssh <host> 'cat >> ~/.ssh/authorized_keys && ssh-keygen -lf ~/.ssh/authorized_keys'`, after
   checking that the file is the Operator's account's (`stat -c %U`) and holds one key line. Then,
   in the Operator's login, the first connection asks to trust the host's key: its fingerprint is
   compared with the one the daily account knows (`ssh-keygen -l -F <address>` there; #616's
   hand-off gave it, and the output kept no line of the comparison), and the old key's line is
   taken out:

   ```bash
   ssh songhealth-production 'set -e; cd ~/.ssh; cp authorized_keys ak.before-616
     grep -vF "<old key>" ak.before-616 > ak.new
     chmod 600 ak.new; mv ak.new authorized_keys; rm ak.before-616
     ssh-keygen -lf authorized_keys'
   ```

   It lists one key, the Operator's. The daily account's key, its `.pub` and its SSH `Host` block
   are then deleted there.
6. **The agents' refusals**, in the Operator's login: the reviewed file goes to
   `/etc/claude-code/managed-settings.json`, `root:root`, mode 0644 (ADR 0011):

   ```bash
   sudo install -d -o root -g root -m 0755 /etc/claude-code
   sudo install -o root -g root -m 0644 <reviewed file> /etc/claude-code/managed-settings.json
   ```

   Claude Code reads it at its start, above every other settings level.
7. **GitHub.** In the Operator's login, `gh auth login --hostname github.com --git-protocol https
   --web` signs the owner in there. In the daily account, a fine-grained token is made on GitHub
   (only this repository; Actions read; Contents, Issues, Pull requests and Workflows read and
   write; nothing else; 90 days, expiring 2027-03-18), then:

   ```bash
   gh auth logout --hostname github.com --user <owner>
   read -rsp 'Fine-grained token: ' t; echo
   printf '%s' "$t" | gh auth login --hostname github.com --git-protocol https --with-token
   unset t
   ```

   #616 made the token in the daily account's browser, the owner still signed in there, since
   clipboards do not cross accounts. A later one is made in the Operator's login and reaches the
   daily account through a file under `/tmp` the Operator owns, mode 0600 with
   `setfacl -m u:<daily>:r`, read by `gh auth login ... --with-token < <file>` there and then
   deleted by the Operator: untried as written.

   Every browser of the daily account then signs out of GitHub and of the Production host's Admin,
   its github.com cookies removed: #616's first count after the sign-out still found GitHub's
   session in two browsers.
8. **The restart**, so that no process of the daily account keeps `wheel`, and Claude Code starts
   again under the managed settings. Then the negative tests (`docs/evidence/616-agent-access.md`)
   run from an agent's session; a failed one means the agents' access is not switched on.

While the split stood, the token's date and kind were to be read, and the negative tests run, at
each monthly security review. `gh auth token | cut -c1-4` prints `gith` for the fine-grained token
and `gho_` for an owner's login, which ADR 0011 ruled out in the daily account and step 7 replaces
(#471 retro: the daily account held one, and a scope it lacked was added to it by
`gh auth refresh`).

ADR 0012 ended both on 2026-12-23: which GitHub login the daily account holds is not decided, and
the negative tests describe a split that is over. What the review reads in their place is in
[`lifecycle.md`](lifecycle.md#the-monthly-security-review) (#659).

## 5. One-time store provisioning

Initialization is always an explicit, operator-executed act. Neither unit contains an
initialization, fallback, or repair path: the database unit only ever *starts an
already-initialized store* (§6.1), and the application unit only ever *attaches to an
already-provisioned media store* (§5.3). A missing `PG_VERSION` never authorizes automatic
initialization or reset.

### 5.1 Database store — explicit initial provisioning (Phase A)

Phase A is a one-shot operator procedure, executed once per store; the authorization is the act
of running it, and nothing persists as an armed state. The authoritative fail-closed procedure —
including the exact store-emptiness verification and the strict configuration parser — is
embedded in the
[`songhealth-db.container`](../../deploy/quadlet/songhealth-db.container) header; the steps:

1. **Create the volume and confirm the secret.** `podman volume create songhealth-db-data`
   (idempotent; only if absent), and ensure the Podman secret `songhealth-db-password` exists.
2. **Verify the store is GENUINELY EMPTY.** Resolve the volume mountpoint
   (`podman volume inspect --format '{{.Mountpoint}}' songhealth-db-data`) and prove emptiness
   under `podman unshare` with an exact sentinel comparison of `/bin/ls -A` output — a failed
   query or listing is never treated as success, and any content at all (even a single entry)
   fails the check. A store without `PG_VERSION` but *with* any other content is a partial
   state: provisioning refuses it (§6.1, states S1–S5).
3. **Load and validate the provisioning configuration with the strict parser** — never by
   shell-sourcing `songhealth-db.env`. The grammar is a byte grammar over the raw file: exactly
   the two records `POSTGRES_USER=<value>` and `POSTGRES_DB=<value>`, each value one or more
   characters of `[A-Za-z0-9_]`; no whitespace, quotes, escapes, comments, blank lines, other
   keys, duplicates, NUL, control, or non-ASCII bytes anywhere (a final record may end at EOF
   without a trailing newline). Validation runs on the raw bytes before any shell extraction,
   every command's exit status is checked independently, and both identities are re-validated
   after extraction. Any out-of-grammar input refuses provisioning outright.
4. **One-shot initialization** with the exact approved digest, explicit validated values only
   (never `--env-file`; `PGDATA` is never delivered, so the image default —
   `/var/lib/postgresql/18/docker`, under the mounted persistent parent — is the only one in
   effect):

   ```bash
   podman run -d --name songhealth-db-provision \
     --network none \
     --volume songhealth-db-data:/var/lib/postgresql \
     --secret songhealth-db-password \
     -e POSTGRES_USER="$POSTGRES_USER" \
     -e POSTGRES_DB="$POSTGRES_DB" \
     -e POSTGRES_PASSWORD_FILE=/run/secrets/songhealth-db-password \
     docker.io/library/postgres:18.7@sha256:5bf055c7e002b432aea71501b03b09c53097f68e4456a87529efb48637fae579
   ```

   No credential appears on the command line: the two `-e` values are the validated non-secret
   identities, and the password arrives only through the secret file. The container runs with
   `--network none` — it needs no network.
5. **Accept on FINAL-SERVER identity, not on initialization having run.** The image's entrypoint
   initializes with a temporary server, stops it, and only then execs the final server. All
   three checks must pass against that final server:
   - the final `ready to accept connections` record in `podman logs songhealth-db-provision`;
   - `podman exec songhealth-db-provision pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"`
     exits 0 (availability only — `pg_isready` does not verify identity);
   - SQL identity matches the strictly parsed values:
     `podman exec songhealth-db-provision psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc
     "select current_database()"` equals `POSTGRES_DB`, and the same with
     `"select current_user"` equals `POSTGRES_USER`.
6. **Clean up and hand over to normal startup:** `podman rm -f songhealth-db-provision`; then,
   if the unit file changed since the last reload, `systemctl --user daemon-reload`, and
   `systemctl --user start songhealth-db.service` (normal startup, §6.1, passes on the
   now-initialized store).

Interrupted provisioning is classified into five states; **none is ever resolved automatically**
(no deletion, reset, cleanup, repair, or `initdb` retry over an unverified store — a missing
`PG_VERSION` is never treated as proof of an empty store):

| State | Condition | What happens |
|---|---|---|
| S1 | verified-empty store | eligible for Phase A |
| S2 | partial store without `PG_VERSION` (files/directories present) | normal startup refuses; Phase A refuses (not verifiably empty); recovery requires explicit operator investigation and a deliberate, humanly-authorized reset decision |
| S3 | `PG_VERSION` present but provisioning incomplete (intended database/user missing) | startup may classify the structure and the container may run healthy — completed provisioning is NOT presumed; application acceptance is independently blocked by the application unit's prerequisites; recovery is an explicit operator decision |
| S4 | final server ran but identity verification incomplete | not accepted as provisioned; verify or recover explicitly |
| S5 | fully provisioned and verified | eligible for normal startup |

In every state, PostgreSQL health, completed provisioning, and application acceptance remain
three distinct facts (§8.1).

### 5.2 Least-privilege application role

Before application use, provision — from external deployment configuration, against the running
database — the one stable, least-privilege application role matching `PGUSER`, with its own
separately protected credential (never `songhealth-db-password`, never the bootstrap
administrator). Required end state, exactly:

- the role exists and is **not** `SUPERUSER` and holds neither `CREATEDB` nor `CREATEROLE`
  (which also structurally rejects the bootstrap administrator);
- `CONNECT` on the target database; `USAGE` and `CREATE` on schema `public`;
- DML privileges (tables: `SELECT`/`INSERT`/`UPDATE`/`DELETE`; sequences:
  `SELECT`/`USAGE`/`UPDATE`), and ownership or inherited ownership of the EmDash objects it
  creates.

The commands are [`scripts/host/provision-stores.sh`](../../scripts/host/provision-stores.sh), run
once as the Deployment account with §5.1 and §5.3 (Feature 016, #456; Product Owner, #456 comment
7166769976); their evidence stays out of the repository. The application unit enforces this end state itself **before every start**, before
any migration mutation, by connecting exactly as the configured `PG*` identity through the
application's pinned `pg` client and verifying every condition above, plus the **public-only
schema contract on both connection paths** (the `PG*` application connection and the migration
URL connection, independently): `current_schema()` must be `public`, the effective lookup path
`current_schemas(false)` minus the documented `pg_catalog` system lookup must be exactly
`[public]`, and `pg_my_temp_schema()` must be `0`. A database with no EmDash objects yet is the
legitimate pre-first-migration state and passes; after the first native apply the role owns the
objects it created. Any violation names the failed prerequisite or object only (identity
components are non-secret; credentials never print) and blocks the start.

### 5.3 Media store and `.songhealth-media-store`

The persistent media store must already exist as an explicitly provisioned store before the
application unit can start:

1. **Create the named volume** (`podman volume create songhealth-media`) or attach the intended
   existing store — the unit mounts it at `/app/media`, the stable application media path (no
   `MEDIA_DIRECTORY` input exists).
2. **Create the operator-managed existing-store marker exactly once, when provisioning the
   store**: a small non-secret provisioning record named `.songhealth-media-store` at the root of
   the media volume (for example an ISO-8601 timestamp and host identifier), readable by the
   application's non-root runtime user. Host-side access to the volume's contents follows the
   same `podman unshare` pattern Phase A uses for the database store.

Why the marker exists: Podman creates a missing named volume as an empty replacement
automatically, which a mount-only check cannot distinguish from the operator's existing store.
The application unit therefore proves two things in order at startup: `/app/media` is a real
mount point (the image ships an empty placeholder directory that an omitted attachment would
otherwise silently present as a writable replacement store), and the marker is present and
readable. A deleted-and-recreated volume, a wiped store, or an unprovisioned deployment has no
marker and the unit refuses to start — it never creates, initializes, or repairs the store.

**The marker is a provisioning record, not a repair tool.** Creating it is legitimate only while
deliberately provisioning a new store. It must never be created to legitimize a missing or
replaced existing store: if the store disappeared or was replaced unexpectedly, that is an
incident to investigate (was the volume deleted? is this the right host?), not a condition to
paper over — a store re-marked after replacement presents empty media as if it were the
operator's existing content. Ordinary lifecycle and container recreation (§7.2) never touches
the marker or the volume.

## 6. Startup

### 6.1 Normal startup (Phase B) — the existing-database-store guard

Normal startup contains **no initialization path of any kind**: no provisioning marker, no
fallback, and no inspection outcome — including a failed, ambiguous, or errored inspection —
ever authorizes initialization. Before the database container is created, an `ExecCondition`
guard validates the existing store:

1. `podman volume inspect` resolves the named volume's data directory; a failed query, nonzero
   exit, or unusable path refuses the start (named-volume *existence* is never treated as store
   validity).
2. Four positive, non-following metadata classifications run under `podman unshare` (the
   rootless user namespace — `initdb` creates `PGDATA` mode 0700 owned by a subordinate UID the
   runtime user cannot traverse outside the namespace), bottom-up, each through only
   previously classified plain-directory parents, using
   `LC_ALL=C /usr/bin/stat -c "%F %s" -- <component>`: the data directory, `<data-dir>/18`, and
   `<data-dir>/18/docker` must each classify exactly as `directory <digits>`, and
   `<data-dir>/18/docker/PG_VERSION` as `regular file <digits>` with strictly positive size.
   Each result requires `stat` exit 0 (checked independently) AND a single record exact within
   the trusted output representation: type prefix proven present, digits-only size by character
   class, sentinel-preserved terminator, no extra records. Any nonzero exit (an error is never
   interpreted as absence), symlink (never followed), unknown type, bare numeric result,
   signed/spaced/malformed size, zero-size `PG_VERSION`, or extra output refuses the component
   and the unit — before any container exists, so the entrypoint and `initdb` never run against
   a refused store.
3. Only successful classification of every component proceeds to native PostgreSQL startup,
   where the image entrypoint makes its own independent `PG_VERSION` skip-initialization
   decision on the same path. A non-empty `PG_VERSION` is initialization *evidence*, never a
   guarantee of integrity — a corrupt cluster passes this gate and is then refused by PostgreSQL
   itself (native startup failure, never healthy; the restart policy with systemd's start-rate
   limiting bounds the retry; nothing is repaired).

**Trusted GNU stat output contract.** The record validation is exact within the supported output
representation of an authentic GNU `/usr/bin/stat` invoked with the fixed format string,
`LC_ALL=C`, non-following classification, and the `--` argument boundary. Its explicit
assumptions — that `/usr/bin/stat` under `podman unshare` is the authentic GNU coreutils `stat`
at its absolute path, with the format string fixed by the unit — make the target host's `stat`
availability, version, and behavior **mandatory pre-adoption runtime evidence** (§3): verify and
record them before adopting a host. A known, documented limitation remains: shell command
substitution discards NUL bytes, so a hypothetical emitter *other* than authentic GNU stat could
produce a byte stream that normalizes into an accepted record; acceptance is restricted to the
verified GNU stat contract, and the text-level validation rejects every deviation representable
in that output.

**Non-mutating inspection.** The validation's syscall set is one non-following `lstat` per
component plus Podman's own metadata-database read: no file content is read, no directory is
enumerated, no symlink is followed, no container is created, nothing is mounted. (Kernel-level
non-mutation claims are source-derived; runtime proof is deferred to authorized runtime
verification — §11.)

**Coordination window (approved Option A).** From the first store-inspection `ExecCondition`
until the instant the native PostgreSQL entrypoint completes its skip-initialization decision,
no external host process, tool, automation, or administrator may modify database file contents,
directory entries or contents, symlinks or targets, ownership/permissions/metadata, mounts or
storage mappings, named-volume identity or lifecycle, or any other persistent-store state capable
of changing the validation result. Non-following classification protects each inspection's final
component; a previously classified parent replaced (for example by a symlink) between inspections
could redirect a deeper component's resolution — the guard is not independent protection against
a violating actor. This **residual race risk is explicitly accepted by the Product Owner**,
documented rather than eliminated; no locking architecture is added. The honest three-claim
boundary: the unit does not prevent Podman from creating a missing named volume as an empty
replacement; it does prevent PostgreSQL from ever initializing it; and it does prevent the unit
from ever reporting active or healthy on it.

### 6.2 Application unit startup sequence

One container, one startup payload, in order — every failure exits nonzero before the
application starts, the unit follows its restart policy, and each verdict plus the gate's full
`[S1..S6]` PASS markers land in the unit journal (`journalctl --user -u songhealth-app.service`):

1. **Media attachment proof** — `/app/media` must be a real mount point; refusal names the
   missing attachment (§5.3, §8.4).
2. **Existing-store marker proof** — `.songhealth-media-store` present and readable (§5.3).
3. **Secret reads** — the two Podman secrets are read into the process environment; missing
   secret files surface as named missing inputs in the gate's S1.
4. **Least-privilege application-role and public-only schema prerequisites** (§5.2), on both
   connections, strictly before any migration mutation, printing one secret-safe verification
   line on success.
5. **The accepted T013 startup-acceptance gate**, as-is, through the committed
   `verify:startup` mapping — S1 input/identity validation (`PG*` vs migration URL by non-secret
   components) → S2 the exact application rebuild in place and its native
   `.emdash/migrations.json` manifest checks (identity, secret-freeness, checksum) → S3
   `emdash migrate --status --json` target inspection and fingerprint derivation → S4 apply with
   the inspected-target fingerprint guard (`--expected-target-fingerprint`), then re-inspection
   requiring zero pending and zero unknown → S5 `emdash migrate --check` (applies nothing) →
   S6 one bounded disposable media write/read/remove probe (exclusively claimed, no residue).
   Migration state or media-writeability failure blocks startup acceptance — a failed gate can
   only retry or stay down, never escalate to healthy.
6. **Only then** the native standalone server emitted by that exact build is exec'd
   (`node dist/server/entry.mjs`) with the in-container `0.0.0.0` bind (§4.3).

The migration/write probes are **startup-only**: recurring readiness never migrates and never
writes persistent media (§8.2). No migration container, migration service, or orchestration
layer exists anywhere in this sequence.

### 6.3 Startup time ceiling

`TimeoutStartSec=3600s` on the application unit is the Product Owner-accepted operational policy
ceiling **per start attempt**: 3450 s of bounded command allowance (the in-place rebuild at
900 s + 30 s kill-after; four sequential bounded native CLI calls at 600 s + 30 s each) plus a
150 s overhead reserve for everything else — prerequisite connections, container start and
npm/npx startup overhead, the S6 media operations, server boot, and the first healthcheck pass
that releases the startup notification. The reserve is **unverified**: the S6 filesystem
operations and standalone server startup have no independently proven wall-clock limits, so
**no overall worst-case duration is claimed**. A start attempt whose legitimate progress exceeds
the ceiling is terminated by systemd; that possibility is accepted by the Product Owner decision
rather than eliminated by the unit, and actual startup durations remain subject to separately
authorized runtime validation (§11).

## 7. Lifecycle operations

### 7.1 Start, stop, restart

```bash
systemctl --user start songhealth-app.service      # also starts the database unit first
systemctl --user status songhealth-db.service songhealth-app.service
systemctl --user restart songhealth-app.service
systemctl --user stop songhealth-app.service songhealth-db.service
journalctl --user -u songhealth-app.service -e     # startup-gate verdicts and gate markers
```

Starting the application unit orders the database unit first (§4.2). "Started" for the database
unit means *healthy* (`Notify=healthy` over `pg_isready`); "started" for the application unit
means the startup gates passed **and** the aggregate readiness helper passed at least once
(§8.1). Stopping the database unit also stops the application unit through the dependency edge —
stop both explicitly (as above) for a full platform stop. Both units restart after unplanned
container exits (`Restart=always`, `RestartSec=5s`); an explicit `systemctl --user stop` is never
restarted, and systemd's built-in start-rate limiting bounds any retry loop, so a persistently
failing startup gate can only retry within those bounds or stay down — it never escalates to
healthy.

**How the application stops** (#453; Product Owner, #453 comment 7158951848). Podman's init runs
first in the application container (`RunInit=true`) and passes the stop signal to the server, which
ends at once: as the container's first process it would ignore SIGTERM and be killed when Podman's
10 s stop timeout ran out (#67). The server exits 143 (128 + SIGTERM), which the unit counts a
success (`SuccessExitStatus=143`), so after `systemctl --user stop` the unit is `inactive`, not
`failed`. A request in flight when the stop arrives is cut, and the client keeps the part of the
response it has received. The startup gate does not change.

Workstation figures (#453, 2026-11-25; 8 CPUs, 15 GiB, Podman 6.2.0, shared with other work): three
runs of `scripts/production-image-check.sh`, on the images built at `2906e45`, `d0c04e5` and
`8658970`, give each range. They are no sizing for a host: the rehearsal and the Production host record their own (spec
#450).

| What | Figure |
|---|---|
| The startup gate's build (S2), as the runtime user, no network | 12.4 to 19.4 s; peak memory 2,093 to 2,164 MiB |
| The server, from the container's start to serving `/` (no startup gate) | 2.48 to 3.82 s |
| The server's peak memory while serving the check's requests | 123 to 150 MiB |
| `podman stop`, with Podman's init | 0.35 to 1.41 s, exit 143, no kill |
| `systemctl --user stop` of a throwaway Quadlet unit with `RunInit=true` and `SuccessExitStatus=143` on the `d0c04e5` image | 1.43 s, `inactive`, result `success` |
| `podman stop` with Feature 001's unit (no init), on this Containerfile's image | 10.41 s, exit 137 after SIGKILL |
| `systemctl --user stop` of the same throwaway unit without either key | 11.21 s, `failed`, status 137 |

The whole start also holds the role prerequisite and the gate's migration steps and media probe,
which need the production stack and are measured on the rehearsal machine.

### 7.2 Container recreation retaining both named volumes

Recreation is native to the generated units' stop/start lifecycle — **no manual `podman rm` step
exists or is needed**. The Quadlet-generated service for each `.container` unit starts its
container with `podman run … --name systemd-<unit> --replace --rm` and stops it with
`podman rm -v -f -i <container>` (plus an ignored-failure repeat in `ExecStopPost` that covers a
killed-conmon stop), per the reference v6.1.3 generator. Consequences:

- an ordinary successful `systemctl --user stop` **already removes the container** — there is no
  stopped container left to remove, and a manual `podman rm` would merely report that no such
  container exists;
- the next `systemctl --user start` **creates a fresh container** (the `--replace` flag also
  clears any same-name leftover from an abnormal shutdown);
- both named volumes — `songhealth-db-data` and `songhealth-media`, with their identities and
  contents — are never deleted or recreated by any lifecycle operation: stop/start/recreate
  touches only the ephemeral container. The recovery drill (§7.10) is no lifecycle operation: on
  the Operator's approval it removes both volumes and recreates them before a restore.

**Application-only recreation** (the database unit is never stopped and stays active/healthy):

```bash
systemctl --user stop songhealth-app.service
systemctl --user start songhealth-app.service
```

This reruns the application unit's own startup sequence only (§6.2: media attachment and
existing-store-marker guards, secret reads, least-privilege role and public-only-schema
prerequisites, the T013 gate S1–S6, server exec). The database unit's existing-store guard does
**not** rerun — the database unit was not reactivated.

**Full-platform or database-container recreation**, which also moves the database to the image a
newly installed unit pins (§7.12 "A Release that moves the database's image"). Stopping the
database unit propagates the stop to the application unit through the dependency edge, and starting
the database alone does **not** start its dependent application — restore the application
explicitly:

```bash
systemctl --user stop songhealth-app.service songhealth-db.service
systemctl --user start songhealth-db.service    # store guard reruns; refusals skip (§8.3)
systemctl --user start songhealth-app.service   # full application startup sequence reruns
```

(The last two commands may be collapsed into a single
`systemctl --user start songhealth-app.service`: its dependency edge orders the database unit
first and, **when the database unit activates successfully**, its `Notify=healthy` holds the
application's own prerequisites until PostgreSQL is healthy. That guarantee is conditional: if
the database unit is instead **skipped** by its `ExecCondition` guards (§8.3) — refused inputs or
a refused store — its start job completes without failing the application's start job through
the dependency edge, and the application's own database prerequisites then execute and refuse
connectivity. The ordering edge is convenience; the application's independent gate is the
fail-closed boundary, exactly as in §4.2.)

Which guards rerun per sequence: reactivating the **database unit** reruns its `ExecCondition`
guards — the identity-input presence checks and the existing-store guard of §6.1, which validates
the existing store and never initializes it; reactivating the **application unit** reruns its
full startup sequence of §6.2. The migration status/apply/check sequence is idempotent —
against an already-migrated database the apply is a verified no-op — and the media probe removes
its own file. Verify afterwards with the readiness checks of §8. The three-cycle version of this
exercise (start, stop, restart, recreate, with integrity comparison after every operation) is
exactly what the T016 harness verifies at T022 — ordinary operation needs only the sequences
above and a readiness check.

### 7.3 Operations this baseline does not provide

Deliberately absent, and not to be improvised as "maintenance":

- **No reset, recreate, or delete tooling for persistent state.** No `podman volume rm`, no
  `podman volume prune`, no `podman system prune`, no manual `initdb`, no store wipe. A refused
  start names its prerequisite; resolving it is investigation (§5, §6, §8), never deletion.
  Reinitializing persistent stores is exclusively the explicit, humanly-authorized decision
  described for interrupted-provisioning states (§5.1, S2–S4). The one tool that replaces the
  stores' content is the Recovery Set's restore (§7.6): it runs only while the application is
  stopped, only from a set of this runtime taken while it served the same image, and only after
  the Operator types `yes` for the database and again for the media. It keeps the volumes, the
  cluster, the roles and the media store's marker. The one `podman volume rm` is the recovery
  drill's (§7.10): on the Operator's approval it removes both volumes, recreates them with
  `provision-stores.sh` and restores a set brought back from off the host; a drill, never
  maintenance.
- **No automatic repair.** Neither unit repairs, grants, initializes, or provisions anything.
- **No broad cleanup procedures.** This document intentionally documents none; ordinary
  lifecycle creates no residue to clean (the media probe removes its own file with a no-residue
  proof).
- **No editing of committed units on the host** (§4.1) and **no marker creation to legitimize a
  missing/replaced store** (§5.3).
- **No second production stack** — no Docker/Compose or Kubernetes variant is maintained.

### 7.4 Content model updates

EmDash applies `seed/seed.json` only when it sets up a fresh database. A database set up from an
earlier seed gets a later content model from the model-update step, `scripts/model-update.mjs`
(`10` §4). A fresh database needs it too, before any content: setup leaves the seed's taxonomy
terms out unless it installs sample content, and keeps the core Categories and Tags. On the
rehearsal machine the check found 10 changes pending, and the first entry written was refused with
`400 VALIDATION_ERROR` until the step ran (#458). The step uses only EmDash's native schema,
taxonomy and menu APIs:

1. Take a Recovery Set of the database and its media (`10` §18; §7.6): stop the application,
   back up, and start it again before step 2, which needs it serving. A fresh database with no
   content has nothing to back up, and starts at step 2.
2. Use a checkout at the deployed commit, the Node its `package.json` engines pins, and an API
   token of an Administrator with the `schema:read`, `schema:write`, `content:read`,
   `taxonomies:manage` and `menus:manage` scopes (emdash 1.1.0 `src/astro/middleware/auth.ts`).
   Check what is pending, then apply it:

   ```bash
   node scripts/model-update.mjs --origin <public origin> --check < <token file>  # 0: nothing pending, 3: changes pending
   node scripts/model-update.mjs --origin <public origin> < <token file>
   ```

   The token goes in on standard input and is never printed. A problem, such as a URL pattern
   that differs from the seed's, changes nothing and needs a Product Owner decision.
3. Verify the public and Admin paths.

A change the check prints as "delete, with its stored values" takes those values with it. Where the
new model needs them in another form, read and keep them before step 2, and enter them after it: the
pages lack them in between. Only a Recovery Set brings them back. On a host that serves, the step
belongs to a Release's update, and §7.12 "A Release that changes the content model" gives its order
and what a rollback then does.

The development runtime runs the same step through `scripts/dev-runtime-model-update.sh`
(`development-quadlet.md`).

### 7.5 Admin change log

The application writes one JSON line to standard output for each state-changing request that an
EmDash API route answers: publishing, schema, menu and settings changes, user access and sign-ins
(#115, ADR 0005). Routine editing writes none, because EmDash records it itself or it changes
nothing: entry saves, the edit lock, new media uploads and the toolbar's token renewal, which a
public page sends every four minutes while a signed-in staff member keeps it open (#164). A
request to an API path that no route answers changes nothing and writes none either. A line looks
like this:

```json
{"log":"songhealth-admin-change","time":"2026-11-01T03:04:05.678Z","userId":"01J…","role":"EDITOR","method":"POST","path":"/_emdash/api/content/news/01J…/publish","status":200}
```

- `time` is UTC. `userId` and `role` are EmDash's, or `null` when no one was signed in; Admin →
  Users shows who a user id is. `role` is EmDash's role name, such as `ADMIN` or `EDITOR`.
- `status` shows whether the request succeeded or was refused, such as 401, 403 or 409.
- A line never holds a request body, query string, header, cookie, token or password. It says who
  made a change and when; the entry, field, menu or user named in `path` holds the new state.
- A scheduled publish goes live inside the application with no request: the line shows who
  scheduled it, and the entry shows when it went live.

The application unit sets no `LogDriver=`, so Podman sends the container's output to journald,
its default (Podman 5.8.4 `podman info` on the development host reports `journald`, and the
development runtime's application container uses it, 2026-11-01). Read the lines from the unit's
journal by their marker:

```bash
journalctl --user -u songhealth-app.service -o cat --grep songhealth-admin-change --since today
journalctl --user -u songhealth-app.service -o cat --grep 'songhealth-admin-change.*/admin/users/'
```

How long journald keeps them is set with the production host (Feature 001 T022/T028), where the
Product Owner confirms whether a legal minimum applies (ADR 0005).

### 7.6 Backup and restore: the Recovery Set

A Recovery Set (`GLOSSARY.md`) is the whole database and every media file, taken while the
application is stopped, with a manifest of what both held; it holds no runtime secret, which
`runtime-secret-recovery.md` recovers on its own path. `10` §18 asks for one before a risky schema
change, a bulk import or a major upgrade: the content-model update (§7.4) and the WordPress import
(`wordpress-cutover.md` "Before cutover" step 10) are both. Run the command from a checkout at the
deployed commit, on the Node `package.json` pins (26.15.1), as the deployment's user (#221):

```bash
SET=<an empty directory outside both volumes, mode 0700, such as ~/recovery-sets/<UTC time>>
systemctl --user stop songhealth-app.service       # the database stays up; nobody writes now
node scripts/recovery-set.ts backup production "$SET"
systemctl --user start songhealth-app.service
```

The backup refuses while `songhealth-app.service` runs and prints these two `systemctl` commands.
It writes three owner-only files and never overwrites one: `database.dump`, a complete
custom-format `pg_dump` made inside `systemd-songhealth-db` as the bootstrap administrator over its
local socket; `media.tar`, a ustar archive of the `songhealth-media` volume made under
`podman unshare`, without the `.songhealth-media-store` marker; and `manifest.json`, written last.
The manifest records the runtime, the image `songhealth-app.container` pins, the UTC time, the
`pg_dump`, server and EmDash versions, both archives' sizes and SHA-256, every table's row count
and the SHA-256 of its rows in primary-key order, EmDash's applied migrations, and every media
file's path, size and SHA-256. It prints the totals and the three files' SHA-256 for the
Operator's record. A set on the host dies with the host. Besides such a set, the nightly run takes
one every night, keeps seven on the host and leaves them to the host's backup, which takes them off
it since the data-governance approval (§7.9 "Off the host"; `production-host-contract.md` item 3);
a set taken with the commands above stays outside that folder, and so on the host only.

The database's name and its administrator's come from the database container's own
`POSTGRES_DB` and `POSTGRES_USER` (`songhealth-db.env`), and the application role from the
`PGUSER=` line of `songhealth-app.env`, read by `grep` so that the command never holds
`PGPASSWORD`. No credential is asked for, printed or stored.

The restore, as the unit §7.13 describes, which a closed terminal does not end:

```bash
export XDG_RUNTIME_DIR=/run/user/$(id -u)
cd <that checkout, such as ~/songhealth-checkout (§7.9)>
SET=<the set's folder: the backup above printed it, and ls -d ~/recovery-sets/* lists the nights'>
systemctl --user stop songhealth-app.service
systemd-run --user --pipe --wait --collect --same-dir --unit=songhealth-operator-run \
  ~/.local/bin/node scripts/recovery-set.ts restore production "$SET"   # asks for "yes" twice
systemctl --user start songhealth-app.service   # only once the restore has passed
```

The restore admits the whole set before it changes anything: its three files and no other, the
manifest's grammar, a set of `production`'s taken while it served the image it serves now (point
the unit back at the set's image first, §4.5), both archives' sizes and SHA-256, a dump
`pg_restore --list` reads, and a media archive holding plain files and directories only, exactly
the manifest's. It refuses while the application runs, and asks for a typed `yes` for the database
and again for the media. Then it drops and recreates the `public` schema owned by the application
role, restores the dump as that role (`pg_restore --no-owner --no-privileges --exit-on-error
--single-transaction`), empties the media volume but for its marker, extracts the archive, and
runs the integrity check: every table's row count and digest, the migrations and every media file
against the manifest. A difference names its table or file path, never a row's content. A refusal
exits 1 with nothing changed; a failure after the reset began exits 3, says the runtime is
partial, and names the set to restore from again: keep the application stopped until a restore
passes. The exit status holds when the command's own output is lost (a full disk, a closed pipe):
before the reset that stops the restore with 1 and nothing changed, and after it the restore runs to
its end and exits 0 when it and its integrity check passed, 3 when it failed. `backup` and `check`
run to their end too, and exit 0 for a complete set or a runtime that matches, 1 otherwise (#566).
A terminal session that closes is another case. A restore run as above, in its unit, goes on to its
end, and §7.13 says how to read its result. Run outside the unit, the hang-up ends the command at
once, and a restore whose reset had begun leaves the runtime partial. The restore works the same on
a database that Quadlet has just created and §5 has just provisioned, with the marker in place,
which is how T028 drills a recreated runtime.

When a tool the command runs fails, such as `pg_dump`, `pg_restore`, `psql`, `tar` or `podman`, it
prints the tool, how it ended and a file's path, and none of the tool's text (no path when the tool
never started, or when the file could not be written). The file holds the tool's whole standard
error, which can quote a row's content: read it on the host, and keep it out of issues, pull
requests and messages. It is owner-only (mode 0600), in a new private folder (mode 0700)
`songhealth-recovery-set-*` under the temporary directory (`/tmp`), outside the sets' folder that
the nightly run's prune and the host's backup read, and it stays until the system clears that
directory (#448; a forced `pg_restore` failure on the development runtime showed the line and the
file).

`node scripts/recovery-set.ts check production "$SET"` runs the integrity check on its own; while
the application runs, the tables it writes differ.

### 7.7 Cutting a Release

A Release (`GLOSSARY.md`) is an image built on the workstation from a commit, identified by its
version, that commit and its digest, and moved to the host as an archive (spec #450 "Releases").
Versions follow SemVer: `1.0.0` is a Release, and a version with a pre-release part, such as
`1.0.0-rc.1`, is a release candidate for the rehearsal. The Product Owner approves a Release's version
before the cut ([`lifecycle.md`](lifecycle.md#a-release)). **Cutting a Release deploys nothing.** The
Operator's approval sits before a deployment, after the pin below has been
reviewed, and every deployment needs its own; a version is not that approval, and it is not
go-live.

**A Release's version** is its own commit, on `main` before the cut: it sets `version` in
`package.json` and the two root `version` fields of `package-lock.json`, edited by hand as #465's
`bfc71c2` was, and reaches `main` by a pull request. #465 cut 1.0.0 from that pull request's merge
commit, `49823ba` (Product Owner, #465 comment 7265750015). A release candidate keeps the version
`package.json` reads.

**Before a cut**, the build commit passes the repository's checks as they exist:

| Check | How | Where it runs |
|---|---|---|
| Types and `astro check` | `npm run typecheck` | CI and the workstation |
| ESLint (#471) | `npm run lint` | CI and the workstation |
| The build check | `npm run build:check` | CI and the workstation |
| The node tests | `npm run test:node` | CI and the workstation |
| The lifecycle harness's self-test | `tests/operations/verify-foundation.sh --self-test` | CI |
| The Feedback form's connection-string rules (#540) | `bash scripts/host/feedback-setup.sh --self-test` | CI and the workstation |
| Formatting | `npm run format:check` | CI and the workstation |
| Knip | `npm run knip` | CI and the workstation |
| jscpd | `npm run jscpd` | CI and the workstation |
| The shell lint | `npm run lint:shell` | CI and the workstation |
| The browser suites the change calls for | `node scripts/suites-for-change.ts <base>` lists them, `<base>` being the previous Release's tag (`v1.2.5` for the next one, `v1.2.4` for 1.2.5, `v1.2.3` for 1.2.4, `v1.2.2` for 1.2.3, `v1.2.1` for 1.2.2, `v1.2.0` for 1.2.1, `v1.1.0` for 1.2.0, `v1.0.1` for 1.1.0, `v1.0.0` for 1.0.1; for 1.0.0, `2ca082b`, the `main` its work merged over, #465); they run against the development runtime serving the build commit (`README.md`) | the workstation |
| Advisories with a fix in range (#653) | the command below prints nothing | the workstation |
| Notices of Node.js, PostgreSQL, Astro and EmDash (#661) | their three rows in [`lifecycle.md`](lifecycle.md#the-monthly-security-review) "The list", read since the previous Release's cut; the Release's log names each as "nothing new" or as a finding | the workstation |
| CI | `.github/workflows/checks.yml`, on every push to `main` and to an integration branch | GitHub |

```bash
npm audit --json | jq -r '.vulnerabilities[] | select(.fixAvailable == true) | .name'
```

A package it prints gets a ticket like #653, and the Product Owner decides whether the Release waits
for it. It leaves out an advisory whose fix lies outside the pinned ranges, such as one that needs
another EmDash version.

**The cut.** From a clean checkout, on the Node `package.json` pins (26.15.1), with `gh` signed in
and the development runtime running (the image check uses its network and database):

```bash
node scripts/release.ts cut 1.0.0-rc.1 --sha <commit>     # or no --sha: the checkout's HEAD
```

It refuses a checkout with uncommitted changes, a commit whose GitHub Actions workflow runs have not
all passed (it reads workflow runs, which the agents' fine-grained token can read and the Checks
API is closed to, #616), and a version that already has a record, a tag or an image. A Release (no
pre-release part)
also needs `package.json` to read its version at the commit, and the commit to be on `origin/main`
(Product Owner, #455 comment 7163433918). A question that `git`, `podman` or a closed folder leaves
without an answer refuses the cut too, before it builds, and the refusal names what failed (#586).
Then, in order, each step stopping the cut on a failure:

1. builds `deploy/Containerfile` from a `git archive` of the commit as
   `localhost/songhealth-app:<version>`, with `--disable-compression=true` (§4.5) and the OCI
   labels `org.opencontainers.image.version` and `org.opencontainers.image.revision`;
2. runs the image check on that image,
   `scripts/production-image-check.sh --sha <commit> --image localhost/songhealth-app:<version>`
   (#453: the native pieces, the startup gate's build as the image's user, a run against the
   development database and a stop as the commit's unit stops it), which leaves the image in place;
3. checks that the image's `/app/package.json` and `/app/tests/operations/verify-startup.sh` equal
   the commit's byte for byte, which the lifecycle harness requires of the deployed checkout;
4. saves the image with `podman save --format oci-archive --uncompressed` as
   `songhealth-app-<version>.oci.tar`, beside its SHA-256 in `songhealth-app-<version>.oci.tar.sha256`
   (`sha256sum -c` reads it on the host);
5. loads the archive into an empty, temporary Podman store and checks that the image reads the same
   digest there, then removes that store;
6. checks that no image left the workstation's storage and that Feature 001's
   `localhost/songhealth-app:0.0.1@sha256:4cfccf41…` is still there;
7. writes `record.json`: the version, the build commit, the image, its digest, the archive's name,
   SHA-256 and size, the tag, the UTC time, and `deploymentConfigCommit`, null until the pin.

A Release's record names its tag, `v<version>`, and the cut makes that annotated tag on the build
commit before it writes the record, its message naming the record, the image and digest and the archive's checksum; push it
with `git push origin v<version>`. A release candidate gets a record and no tag. The files go to
`<releases>/<version>/`, where `<releases>` is `--releases`, or `$SONGHEALTH_RELEASES`, or
`~/.local/share/songhealth/releases`; keep that folder, with a Release's recovery instructions
(below), off the host as well (spec #450 "Recovery Sets, every night").

The command removes no image. A cut that fails removes its folder and leaves its image, and names
it: remove that image by its name (`podman rmi localhost/songhealth-app:<version>`) before cutting
the version again, or cut the next version.

**The pin**, a second commit reviewed on its own, so that the image is never rebuilt because only
the pin changed:

```bash
node scripts/release.ts pin 1.0.0-rc.1      # rewrites songhealth-app.container's Image= line
# commit that line, with §4.5 naming the new image, alone; review and merge it
node scripts/release.ts pinned 1.0.0-rc.1 <the merged pin commit>
```

`pinned` checks that the commit is not the build commit, descends from it and is on `origin/main`
or an integration branch (its review merged it), that its unit pins the record's image and digest, and that its `package.json` and
startup script are the build commit's; then it adds the commit to the record as
`deploymentConfigCommit`. The build commit and the pin commit stay apart in the record. `pin` and
`pinned` name a record they cannot read by the error's code, and `pinned` a `git` that gave no
answer, apart from a record, a file or a descent that is not there (#586). The update to the
Release, and its rollback, are §7.12.

**The recovery instructions**, for a Release, once `pinned` has added its commit (Product Owner,
#465 comment 7265750015): four documents, as that commit holds them, go into the Release's folder
beside the archive and the record, from the workstation's clone. The folder alone is then what is
kept off the host (spec #450 "Recovery Sets, every night"), and it can be read without GitHub or
the workstation. `<deploymentConfigCommit>` is the commit `pinned` added
(`grep deploymentConfigCommit <releases>/<version>/record.json`):

```bash
mkdir -p <releases>/<version>/recovery
git archive <deploymentConfigCommit> docs/operations/production-foundation.md \
  docs/operations/production-host-contract.md docs/operations/runtime-secret-recovery.md \
  docs/operations/administrator-recovery.md | tar -xf - -C <releases>/<version>/recovery
find <releases>/<version> -printf '%M %10s %P\n' | sort -k3
```

The listing shows the archive, its `.sha256`, `record.json` and the four documents under
`recovery/docs/operations/`. The folder holds no secret, certificate or credential: the Product
Owner keeps those apart. It holds the instructions, not what they run: following them still needs
a checkout of the record's `deploymentConfigCommit`, from GitHub or from §7.12's bundle. A release
candidate needs no copy. #465 ran this block at its pin commit into a scratch folder; 1.0.0's own
copy is made by the same block once its `pinned` has run.

Release 1.2.5's folder is an exception the Product Owner approved (#665 comment 8033264038, item
2): its four documents are `main`'s at `6f246e8`, where only `production-foundation.md` differs
from the pinned commit `7241730`. That commit's §7.12 sends the database back to 18.6 without the
count PR #672 added. On 2026-12-24 the block's `git archive` line ran with `6f246e8` into the
workstation's folder, and on the Operator's approval that one document was copied over the
Production host's `~/releases/1.2.5/recovery/docs/operations/` copy. The workstation's four read
back equal to that commit's, and the host's one by its checksum. A copy of the folder kept
anywhere else still holds the pinned commit's text.

### 7.8 Running the lifecycle harness on a host (T022)

T022 is the T016 harness,
[`tests/operations/verify-foundation.sh`](../../tests/operations/verify-foundation.sh), run on the
Production host on the validation state, before any real content (spec #450 "T022,
T028 and the validation fixture"); its evidence goes to
`specs/001-platform-foundation/evidence/T022-us2-production-durability.md` (#467). The same run on
the rehearsal machine is a rehearsal and writes no T022 evidence: its record is
[`docs/evidence/459-t022-rehearsal.md`](../evidence/459-t022-rehearsal.md) (#459), and the steps
below are the ones run there.

**What the Operator prepares.**

1. **Two API tokens**, made by an Administrator on the Admin's API Tokens page
   (`/_emdash/admin/settings/api-tokens`), each with the shortest expiry the page offers, "7
   days", and revoked there after the run:
   - *the validation setup token*: "Settings Manage" (`settings:manage`) and "Media Write"
     (`media:write`), to set the tagline and upload the picture;
   - *the harness token*: "Settings Read" (`settings:read`) alone. The harness reads the tagline
     with it; it cannot write (a `POST` with it answers 403).

   The page's scopes and expiries were read in EmDash's Admin (`docs/agents/emdash-1.1.0.md`,
   "Native API for tests"); the page itself was not used, since the rehearsal made the same two
   tokens through the API with an Administrator's token.

   The Operator writes each value into its own file on the host, as the Deployment account, with
   `umask 077` (for example `~/.config/songhealth-t016/setup-token` and `harness-token`, mode
   0600), never into a chat, a command line or evidence, and removes both files after the run.

   On the Production host the Operator, or an agent with the Operator's approval (ADR 0012), does
   this step from the workstation (§4.8; #467 used Claude Code's key, Product Owner, #467 comment
   7400240325). The Operator writes each value into a 0600 file in that account,
   pasting it at a prompt there, and the session writes it on the host from standard input:

   ```bash
   # on the workstation, the Operator (and the same for the harness token). Untried as written:
   # #467 gave the Operator this line, and the run read only the files' mode and size (600, 50 bytes)
   ( umask 077; read -rsp 'setup token: ' t; printf '%s' "$t" > <setup token file>; unset t; echo )
   # then the account's session, for each file
   stat -c %a <setup token file>   # must print 600; stop otherwise
   ssh <account>@<host> \
     'umask 077; mkdir -p -m 0700 ~/.config/songhealth-t016 && cat > ~/.config/songhealth-t016/setup-token' \
     < <setup token file>
   # the read-back: 700 for the folder, 600 and the token's size for each file
   ssh <account>@<host> 'stat -c "%a %s %n" ~/.config/songhealth-t016 ~/.config/songhealth-t016/*-token'
   ```

   After the run, the session removes the host's files. The Operator revokes both tokens and then
   deletes the workstation's files. Before that deletion, each file's value can still show that
   its token is revoked: sent on standard input as a header, a revoked token's `GET
   /_emdash/api/settings` answers 401.

   ```bash
   { printf 'Authorization: Bearer '; cat <setup token file>; printf '\n'; } |
     ssh <account>@<host> \
       'curl -sS -o /dev/null -w "%{http_code}" -H @- http://127.0.0.1:4321/_emdash/api/settings'
   ```
2. **The window.** Both units are stopped, started, restarted and recreated three times, and the
   application is refused once on purpose without its media volume, so the site does not answer
   for most of the run: on the rehearsal machine the application served no request for
   301.0 s of the 323.3 s run, at most 31.8 s at a time, and on the Production host for 480.2 s
   of the 504.3 s run, at most 53.5 s at a time (#467). Nobody may rely on
   the site during the run; while the application is down the proxy answers the nightly set's
   notice with 503 (§10, #460).
3. **The checkout**: a git checkout at the Release record's `buildCommit` (§7.7) in the account's
   home, made from a bundle copied over SSH from the workstation, so that the
   host needs no access to
   GitHub (`git bundle create <file> <branch>` on the workstation; on the host
   `git clone --no-checkout <file> <dir>` and `git -C <dir> checkout --detach <buildCommit>`).
   The transcript's last lines name its commit by `git rev-parse HEAD`; a tree without `.git`
   reads "unknown". The harness binds that checkout to the running image by
   `tests/operations/verify-startup.sh` and `package.json`, which must be byte-equal to the
   image's (§7.7, step 3).

   A host without `git`, as the Production host was for T022, takes a `git archive` of the build
   commit instead (Product Owner, #467 comment 7400240325; an update needs `git`, #470 comment
   7671914182, answer 1). Beside it goes a list of every file's
   SHA-256. The list is made from git's objects, not from the archive, so that the host's check
   binds the tree to the commit:

   ```bash
   # on the workstation
   git archive --format=tar <buildCommit> > <tree>.tar
   git get-tar-commit-id < <tree>.tar   # prints <buildCommit>
   git ls-tree -r -z --name-only <buildCommit> | while IFS= read -r -d '' p; do
     printf '%s  %s\n' "$(git cat-file blob "<buildCommit>:$p" | sha256sum | cut -c1-64)" "$p"
   done > <tree>.files.sha256
   sha256sum <tree>.tar <tree>.files.sha256
   # both files copied into the account's home (scp), then on the host
   sha256sum ~/<tree>.tar ~/<tree>.files.sha256   # the workstation's two values
   test ! -e <dir> && mkdir -m 0700 <dir> && tar -x -C <dir> -f ~/<tree>.tar
   cd <dir> && sha256sum -c --quiet ~/<tree>.files.sha256 && echo "every file matches the list"
   echo "$(find . -type f | wc -l) files; list $(wc -l < ~/<tree>.files.sha256)"   # equal
   ```

   The transcript's last line then reads `tested tree: unknown (git unavailable)`. The record
   names the tree by the archive's commit id and the list's check instead.

**The validation state**, set through the setup token, as the account on the host (the token
reaches `curl` through a file descriptor, never its command line):

```bash
auth() { printf 'Authorization: Bearer %s\n' "$(cat ~/.config/songhealth-t016/"$1")"; }
curl -sS -H @<(auth setup-token) -H 'Content-Type: application/json' -X POST \
  --data '{"tagline":"Songhealth Feature 001 foundation validation"}' \
  http://127.0.0.1:4321/_emdash/api/settings
curl -sS -H @<(auth setup-token) \
  -F 'file=@<checkout>/tests/operations/fixtures/validation-picture.png;type=image/png' \
  http://127.0.0.1:4321/_emdash/api/media      # its data.item.url is the picture's path
```

The picture is the committed fixture, unchanged (SHA-256 `2c7b5116…f396`, #454); its
`/_emdash/api/media/file/<key>` is the harness's media path: the upload answers
`{ data: { item } }`, the item with its `url` (EmDash's `src/api/handlers/media.ts` and
`src/astro/routes/api/media.ts`). Before the run, read the tagline back with the harness token and
the picture without one, and compare each with its value and SHA-256:

```bash
curl -sS -H @<(auth harness-token) http://127.0.0.1:4321/_emdash/api/settings |
  node -e 'let s = ""; process.stdin.on("data", (c) => (s += c)).on("end", () => {
    const t = JSON.parse(s).data.tagline;
    console.log(JSON.stringify(t), require("crypto").createHash("sha256").update(t).digest("hex"));
  })'   # "Songhealth Feature 001 foundation validation" 84753035…4415
curl -sS http://127.0.0.1:4321/_emdash/api/media/file/<key> | sha256sum   # 2c7b5116…f396
```

**The inputs**, each exported (`export`) in the shell that runs the harness:

| Input | Value |
|---|---|
| `PATH` | Node first, `~/.local/opt/node-v<version>-linux-x64/bin` (§4.7 step 2): the harness needs `node`, `podman`, `systemctl`, `journalctl`, `sha256sum`, `timeout` and `mktemp` |
| `XDG_RUNTIME_DIR` | `/run/user/<the account's UID>`, for `systemctl --user` over SSH |
| `SONGHEALTH_APP_ORIGIN` | `http://127.0.0.1:4321`, the application's loopback publication |
| `SONGHEALTH_VALIDATION_TOKEN` | the harness token, read from its file inside the shell, `SONGHEALTH_VALIDATION_TOKEN=$(cat …)` then `export SONGHEALTH_VALIDATION_TOKEN`, never typed on a command line |
| `SONGHEALTH_VALIDATION_MEDIA_PATH` | `/_emdash/api/media/file/<key>` of the uploaded picture |
| `SONGHEALTH_APP_IMAGE` | `localhost/songhealth-app:<version>`, without the digest: the harness reads the pin from the unit's `Image=` line and requires the running image to carry this tag |

Both units are active before the run. The run takes some minutes and must outlive the SSH
session, so it runs as a transient user unit, its output kept in a file:

```bash
systemd-run --user --unit=t016-run --collect bash <script that sets the inputs above, then runs>
#   cd <checkout> && bash tests/operations/verify-foundation.sh > <transcript> 2>&1
```

It passes with exit 0 and every stage's `PASS` (P0, R1, C1–C4, the baseline, three cycles, C7 and
C8). Its `--self-test` does not run on the host: the host has `node` alone (§4.7 step 2), and the
self-test's npm case needs an npm. It runs on the workstation and in CI at the build commit
(Product Owner, #459 comment 7213181563).

**Seen on the rehearsal machine** (#459), and again on the Production host (#467, at nine stops of
nine and three restarts of three):

- `songhealth-db.service` ends each stop `failed`, result `exit-code`: the database is the last
  container on the rootless network, and its `ExecStop`'s `podman rm` exits 125 on
  `rootless netns: kill network process: permission denied`, AppArmor's `pasta` denial (§4.7,
  "Where Ubuntu differs"). The next start leaves it `active`, result `success`.
- At each cycle's restart step the application unit logs `Failed with result 'signal'` once: the
  database's restart restarts the application through its dependency, and the harness's own
  restart of the application then replaces that start job, which systemd ends with SIGTERM. The
  restart that follows completes.
- In the missing-volume case the application's start fails on purpose (`Failed to start …`),
  which is the case's STARTUP REFUSAL evidence (§8.4).

**After the run**: revoke both tokens on the API Tokens page and remove their files. The validation
tagline and picture stay for T028 (§7.6; #461 on the rehearsal machine) and are removed after it.
On the Production host the go-live's run of T028 preceded their removal on 2026-12-05 (#450
comment 7430064962).

### 7.9 The nightly Recovery Set (Feature 016)

Every night at 03:00 Asia/Bangkok the Deployment account's user manager, which lingers (§4.6),
starts `songhealth-recovery-set.service` from `songhealth-recovery-set.timer`
([`deploy/systemd/`](../../deploy/systemd/)), with nobody logged in. A night the machine or the
user manager missed is not caught up, so the site is never stopped in office hours by a late run
(Product Owner, #460 comment 7214747287). The service runs
[`scripts/nightly-recovery-set.ts`](../../scripts/nightly-recovery-set.ts), whose rules are in its
planning module, in this order:

1. **Before it stops anything**, it refuses when another run holds its lock, when the host's
   `~/.config/songhealth/host.env` names no alert command (`production-host-contract.md` items 3
   and 4), when the application is not running (someone stopped it, for a restore perhaps, or it
   failed), or when its state could not be read (#586). That night has no set, the application is
   left as it was, and the refusal is reported (a lock held by another run is only written to the
   journal).
2. **stop:** `systemctl --user stop songhealth-app.service`. The database stays up; from here the
   proxy answers every address that reaches the application with its notice (§10).
3. **take:** `recovery-set.ts backup production` (§7.6) into
   `~/.local/share/songhealth/recovery-staging/<UTC time>`, where the host's backup cannot see it.
4. **check:** `recovery-set.ts check production` of that set against the stopped runtime.
5. **start:** `systemctl --user start songhealth-app.service`, as soon as the check passes; it
   returns once the application is healthy (§6.2). The run waits for no copy off the host.
6. **prune:** the oldest complete sets in `~/recovery-sets` beyond the newest six are removed. Only
   a plain directory with a set's name and exactly its three files counts or goes; anything else in
   the folder is left as it is and named in the journal.
7. **publish:** the night's set is renamed into `~/recovery-sets/<UTC time>`, which makes seven.

A failure at stop, take or check still leads to the start, which is tried once. A failure at any
step keeps nothing of the night: its set is removed and never reaches `~/recovery-sets`, so the
host's backup never sees it, and the earlier sets stay; a failure at the publication comes after the
prune has made room, so at most six then remain. Every night that does not keep its set, but for
one that could not take its lock or read `host.env`, sends one message through the host's alert
command, `<command> "<subject>"` with the body on standard input
(contract item 4), which says which step failed, how it ended, and whether the application is
running, or that its state could not be read (#586); a failed command's own errors are only in the
journal, since the message leaves the host.
The text of a tool that `recovery-set.ts` ran is not in the journal either: that command's line
names the file that holds it (§7.6). An error Node itself gave, such as a program that could not run
or a folder that could not be written, is in the message by its name and code alone, as
`Error [EACCES]`; for the folders, the prune and the publication the journal also says where in the
command it was thrown (#568). A hung run is stopped by the unit after 30 minutes; the stop's signal ends
the step it is in, which counts as a failure, so the run still starts the application and reports (on
the rehearsal machine a `systemctl --user stop` of the unit during the take did so, #460). The run
copies nothing off the host: taking the sets off it is the host's backup's (contract item 3).

The run exits 0 when the night's set is kept, 1 otherwise, and 2 on a wrong command line. That holds
when its own output cannot be written (a full disk, a closed pipe): the run always goes on, also
when the output is lost before the stop, since stopping would cost the night's set. Its result file
still reports, and so does its message: one the alert command did not accept, the watch sends again
(§7.11; Product Owner, #568). An alert command that prints after it sent the message can fail on
the lost output, and the watch then sends that message again (Product Owner, #575 comment
7760871834, decision 4).

It holds too when the run meets an error on the way (#575), which the journal gives by its code and
where it was thrown:

| What fails | Exit | The night |
|---|---|---|
| taking the lock | 1 | nothing is stopped, no result is written and no message sent; the watch reports the 03:00 night from 04:00 |
| reading `host.env` | 1 | `refused`, nothing is stopped; no message can go out, since the alert command is not known |
| removing the staged set of a failed night | 1 | `failed` at its step, the message sent; the next run removes what is left in staging, or is refused when it cannot either |
| writing the result of a night without its set | 1 | the message is sent where a command is named; the watch also reports the 03:00 night, whose result is missing or unreadable |
| writing the result of a kept night | 0 | the set is kept and no message sent; the watch reports the 03:00 night, whose result is missing or unreadable, and an update refuses (§7.12 step 3) |
| reading the kept set's size | 0 | `ok`, without `setBytes` |
| releasing the lock | 0 for a kept set, 1 otherwise | as it ended; the next run takes over the lock of a run that has gone, or is refused when it cannot remove it either |

**Installing it**, once, as the account, after §4.7:

1. The checkout the unit runs, at `~/songhealth-checkout`, at the Release record's
   `deploymentConfigCommit` (§7.7), from a bundle copied over SSH as §7.8 step 3 does
   (`git bundle create <file> <branch>` on the workstation), and moved to the new record's commit
   by each update and back by a rollback (§7.12). Node is `~/.local/bin/node` (§4.7 step 2).

   ```bash
   git clone --no-checkout <bundle> ~/songhealth-checkout          # the first time
   git -C ~/songhealth-checkout fetch <bundle> <branch>              # before an update (§7.12)
   git -C ~/songhealth-checkout checkout --detach <deploymentConfigCommit>   # the first time
   git -C ~/songhealth-checkout rev-parse HEAD                       # names that commit
   ```
2. The host's `~/.config/songhealth/host.env`, which the Operator writes (contract item 3): the
   alert command, the backup's status file and the access log (§7.11), one `NAME=/absolute/path`
   a line.
3. The units, then the timer:

   ```bash
   install -d -m 0700 ~/.config/systemd/user
   cp ~/songhealth-checkout/deploy/systemd/songhealth-recovery-set.{service,timer} ~/.config/systemd/user/
   systemctl --user daemon-reload
   systemctl --user enable --now songhealth-recovery-set.timer
   systemctl --user list-timers songhealth-recovery-set.timer    # NEXT names the coming 03:00
   ```

**Reading a night's result**, as the account:

- `cat ~/.local/state/songhealth/nightly-recovery-set.json`: the night's `time` (UTC), its `set`,
  `result` (`ok`, `failed` or `refused`), `complete` (whether the set reached `~/recovery-sets`),
  `failedStep` and `reason` when it did not, `appRunning` at the end (`true`, `false`, or `null`
  when `systemctl` could not say; Product Owner, #586 "Decisions", 3; this and the other lines of
  this section that name #586 hold from the first Release whose `deploymentConfigCommit` carries
  it), on a kept night
  `downtimeSeconds` (from the stop to the application healthy again) and `setBytes` (absent when
  the set's size could not be read), and on a night that did not keep its set `alerted`: whether
  the host's command accepted its message, written once it was tried and `false` as well when the
  host names no command, so the watch announces that night again only when it was not accepted
  (§7.11; Product Owner, #462 comment 7221708960, item 2).
- `journalctl --user -u songhealth-recovery-set.service -t node -o short-iso`: the run's own
  lines, one a step with its time, then `ok: the set <name> is kept …` or `failed: …` with the
  message sent; the unit is `failed` after a night that did not keep its set
  (`systemctl --user status songhealth-recovery-set.service`).
- `ls ~/recovery-sets`: up to seven sets, newest last.
- The host's backup's status, at the path `SONGHEALTH_BACKUP_STATUS` names: its last run's `time`,
  `result` and `newestSet`, which the night's set reaches after the backup's own next run.

**Running it by hand**: `systemctl --user start songhealth-recovery-set.service` runs the same
night, with the same lock, and returns when it ends; it stops the site for its length, so it is
announced first. Its set is one of the seven, so it pushes the oldest night's set out. A drill of
a failure runs the command itself from the checkout,
`cd ~/songhealth-checkout && ~/.local/bin/node scripts/nightly-recovery-set.ts --fail-at <step>`,
where `<step>` is `stop`, `take`, `check`, `start`, `prune` or `publish`: the step does its work and
then counts as failed, so the night's set is not kept and the alert is sent. The publication fails
before its rename, so the drill's set never enters `~/recovery-sets`, where the host's backup could
take a set the run then removed (contract item 3): the Product Owner's exception to their answer
that each step does its work first (#460 comments 7214747287 and 7216031111). The timer's unit
never passes it.

**Off the host.** No production set leaves the host before the data-governance approval exists:
the office's rules for keeping a set, which holds staff email addresses and passkey records, off
the host, even encrypted (spec #450, contract item 3). The Product Owner recorded it on 2026-12-09
(#450 comment 7550347033), and the host's backup has taken the folder of finished sets since that
day (#468). Its own timer runs at 04:15 Asia/Bangkok, after the night's set, so a set is off the
host about 1 h 15 min after it is taken. It keeps 30 daily and 12 monthly sets off the host, which
the Product Owner kept with the measured figures (#468 comment 7589583537). The approval is also a
dependency of T028 on the Production host, which restores from the off-site copy.

**On the rehearsal machine** (#460), the host's side is the stand-in's
(`scripts/rehearsal/stand-in.sh`): `alert` relays each message to a mail sink on the machine
instead of the host's alert channel (§7.11, #462), `backup` keeps a throwaway Restic repository on the
machine and writes the status file, `host-env` writes the account's `host.env`. No production data and no off-site
store are involved.

**Measured on the rehearsal machine** (#460; rehearsal figures, not the Production host's): the demo
dataset with 201 synthetic pictures of about 5 MB each, a media volume of 1,005,087,179 bytes. Three
whole runs: by hand 53.7 s, by the unit 44.0 s, and started by the timer with nobody logged in
42.7 s, from the stop to the application healthy again. The stop took under a second, the take
about 15 s, the check about 4 s, and the start about 23–34 s, most of the downtime. Each set held
about 1,005,672,750 bytes: a `database.dump` of 389,568 bytes and a `media.tar` of 1,005,230,080.
Seven such sets keep about 7 GB in `~/recovery-sets`.

### 7.10 The recovery drill (T028) and the restore rehearsal every six months

T028 is Feature 001's recovery drill (`specs/001-platform-foundation/tasks.md` T028), on the
Production host after T022, with its evidence in
`specs/001-platform-foundation/evidence/T028-us3-recovery.md`. It was planned on the validation
state, before any real content. The go-live came first (#450 comment 7429292308): it ran once in
the go-live's form, on the validation state from the workstation's copy (#450 comment 7430064962),
and #469 then ran it on the real content from the copy off the host, on 2026-12-13 (Product Owner,
#469 comment 7608828337). The same procedure, on
the real content, is the restore rehearsal the Production host repeats at least every six months
(spec #450 "Recovery Sets, every night"; `production-host-contract.md` item 3), in an announced
window and each time on the Operator's approval (Product Owner, #461 comment 7217954182 item 3).
It takes a fresh set first, so nothing written before the window is lost, and that set stays on
the host as the way back if the drill fails. It restores the set brought back from the off-site
copy, so that copy is proven, not assumed (spec #450, user story 21). The rehearsal machine ran it
first (#461); its record is [`docs/evidence/461-t028-rehearsal.md`](../evidence/461-t028-rehearsal.md),
which writes no T028 evidence.

**Before the window.**

1. The Operator's approval for this drill: it removes both of the host's volumes.
2. The window is announced: the site does not answer from the first step to the last (on the
   rehearsal machine, see "Measured" below). It ends well before 03:00 Asia/Bangkok: the nightly
   run refuses while the application is stopped and reports the night as refused (§7.9).
3. The runtime-secret recovery copy is available (`runtime-secret-recovery.md` §8.1, stage A), and
   the host's backup can take a set off the host on demand and bring it back (contract item 3). On
   the Production host both rest on the data-governance approval, recorded on 2026-12-09 (§7.9
   "Off the host").
4. The checkout of §7.9 step 1 is at the Release record's `deploymentConfigCommit`: the drill runs
   its `scripts/recovery-set.ts` and `scripts/host/provision-stores.sh`.
5. Within the day before the window is announced, so that a fault is mended before the site stops:
   - the Operator decrypts the runtime-secret recovery copy (stage A alone, nothing staged on the
     host);
   - each Administrator signs in with each of their passkeys, each on its own device.

   In #469 the first passphrase entry failed at the staging step, and the Android passkey was
   found missing from its phone only at step 10, after the stores were gone (Product Owner, #469 comment 7671154341 item 1).

**The drill**, as the Deployment account from `~/songhealth-checkout` unless a step names root, each
step noting its UTC time (`date -u +%FT%TZ`):

1. **What the set must hold.** On the validation state (the rehearsal machine, the go-live's
   run), the validation tagline and picture, read back as §7.8 reads them; on the real content
   (#469, a six-monthly rehearsal), nothing beyond the set's own manifest.
2. **A Recovery Set, the application stopped.** The nightly run by hand, which stops the
   application, takes the set, checks it, starts the application and publishes the set where the
   host's backup takes it (§7.9; a set taken by §7.6 alone stays outside that folder). Then stop
   the application at once. The run starts it again after the set, so what is written between
   that start and this stop is not in the set: the announced window (item 2 above) already holds,
   and on the rehearsal machine the gap was 23 s at most (the run's start at 12:36:58, the stop at
   12:37:21, #461):

   ```bash
   systemctl --user start songhealth-recovery-set.service
   cat ~/.local/state/songhealth/nightly-recovery-set.json   # result "ok", complete true, its set
   systemctl --user stop songhealth-app.service
   ```
3. **Off the host.** The Operator runs the host's backup by hand (contract item 3, "Recovery"); its
   status file names the set as `newestSet`. On the Production host, the host's backup unit
   started by hand, which logs `took <set>` (#469; 1 min 18 s). On the rehearsal machine:
   `sudo bash /usr/local/sbin/songhealth-stand-in.sh backup-run`, which prints `took <set>`.
4. **The stores gone.** Both units stopped, both volumes removed; the time of `podman volume ls`
   without them is when the stores are gone:

   ```bash
   systemctl --user stop songhealth-app.service songhealth-db.service
   podman volume rm songhealth-db-data songhealth-media
   podman volume ls; date -u +%FT%TZ
   ```
5. **The set brought back** from the off-site copy into a folder the account owns, mode 0700,
   outside both volumes: a root step of the Operator's (contract item 3). On the rehearsal
   machine, from the stand-in's Restic repository, whose snapshot of the set is tagged
   `set=<set>`. The rehearsal ran these lines as root, as one script under `set -euo pipefail`
   (`sudo bash -s <set>`), which also refused when no single snapshot carried the tag, when the
   restored folder lacked the set and when the set was already fetched:

   ```bash
   export RESTIC_REPOSITORY=/root/songhealth-backup-stand-in/repo
   export RESTIC_PASSWORD_FILE=/root/songhealth-backup-stand-in/password
   export RESTIC_CACHE_DIR=/root/songhealth-backup-stand-in/cache
   name=<set>
   snap=$(restic snapshots --json --tag "set=$name" | jq -r 'if length == 1 then .[0].short_id else empty end')
   target=$(mktemp -d /root/t028-fetch.XXXXXX)
   restic restore "$snap" --target "$target"
   install -d -m 0700 -o songhealth -g songhealth /home/songhealth/recovery-fetched
   mv "$target/$name" "/home/songhealth/recovery-fetched/$name"
   rmdir "$target"
   chown -R songhealth:songhealth "/home/songhealth/recovery-fetched/$name"
   chmod 0700 "/home/songhealth/recovery-fetched/$name"
   chmod 0600 "/home/songhealth/recovery-fetched/$name"/*
   ```

   On the Production host the Operator ran the same steps with the host's own repository (#469):
   Restic ran as the backup's account with its unit's own environment, so that the store's
   configuration stays that account's own (the reason for the design, not a run's reading); it
   restored into a temporary folder of that account's, and root then moved the set into the
   Deployment account's folder. The commands stay with the host's private operations repository,
   which holds the store's configuration (`production-host-contract.md` item 3).

   Then the account compares each file's SHA-256 with the set's on the host (`sha256sum` of both
   folders' three files; the record's transcript part `run-4-fetch`, and `run-5-compare` in
   T028's).
6. **The stores recreated and provisioned**: `bash scripts/host/provision-stores.sh`, which creates
   both volumes, runs Phase A, makes the application role and marks the media store (§5.1–§5.3),
   and leaves the database running. T028's "let Quadlet recreate them" is done through it: it
   refuses a media volume that already exists, so a store is never marked twice, and Quadlet's
   `.volume` units carry no option beyond `VolumeName=`, so the volumes are the ones Quadlet would
   make (Product Owner, #461 comment 7218322292 item 6).
7. **The runtime secrets recovered** by `runtime-secret-recovery.md`: stage A (§8.1), then §6.2
   steps 1 to 4 (staged, K1 and K2 and the bootstrap credential's single line checked before
   anything is replaced, the Podman secrets replaced, `PGPASSWORD` written back). Step 5
   runs in T028's order: the database is still empty here, and an application started on it would
   run its migrations there and open EmDash's setup to whoever reaches the site, so the database
   starts alone, its new container mounting the replaced secret, and the bootstrap credential's
   probe (§8.3.4) runs against it (Product Owner, #461 comment 7218322292 item 5):

   ```bash
   systemctl --user stop songhealth-app.service songhealth-db.service
   systemctl --user start songhealth-db.service
   ```
8. **The restore** of the set brought back, which asks for "yes" twice (§7.6), run in the unit that
   a closed terminal does not end (§7.13); it prints
   `PASS: restored the production runtime from <folder>, and the integrity check passed: …`, and a
   difference would name its table or file:

   ```bash
   export XDG_RUNTIME_DIR=/run/user/$(id -u)
   cd ~/songhealth-checkout
   systemd-run --user --pipe --wait --collect --same-dir --unit=songhealth-operator-run \
     ~/.local/bin/node scripts/recovery-set.ts restore production ~/recovery-fetched/<set>
   ```
9. **The application started and ready.** `systemctl --user start songhealth-app.service`
   returns once the application is healthy (§6.2); the time of the readiness answer below is
   "ready". The rest of stage C (`runtime-secret-recovery.md` §8.3) reads the restored state: the
   gates' S1–S6 in the unit's journal, K3 for the encryption key, readiness, then §6.2 step 7
   removes the staging files.

   ```bash
   podman exec systemd-songhealth-app node scripts/verify-readiness.mjs; date -u +%FT%TZ
   ```
10. **The Administrators sign in** with the passkeys they had, each in their own browser.
11. **The record**: the set's totals and the three files' SHA-256, the pg_dump, server and EmDash
    versions, the admission, the restore's result and zero differences, the secrets' result per
    entry with no value (`runtime-secret-recovery.md` §10), and the time from "stores gone" to
    "ready" against the target of one hour on the same host (spec #450). Then remove
    `~/recovery-fetched/<set>`: the set stays on the host and off it.

**After T028 only**, the validation content goes. On the Production host it went at the go-live,
right after the go-live's run (#450 comment 7430064962), not in #469 as #461 comment 7219369742
had planned. The tagline takes a value without the validation
state: on the Production host the site's real tagline (spec #450: "…T028; the real tagline set and
the validation picture removed"), on the rehearsal machine `""`, its value before #459 (Product
Owner, #461 comment 7217954182 item 4). EmDash's settings take a string, so the API can empty the
tagline but not unset it (`src/api/schemas/settings.ts`). The picture is deleted by its media id,
which the T022 record names from its upload (#459's: `01M8DZSZFGZ5AJA48G71QDRD9A`), once a read of
that item shows the picture's key as its `storageKey`; the delete answers
`{"deleted":true,"storageDeleted":true}`, and the item and its file then answer 404. One token does
it, made and revoked as §7.8's tokens are, with "Settings Read", "Settings Manage", "Media Read"
and "Media Write"; once revoked, its read answers 401. The rehearsal sent these requests from the
workstation through `scripts/rehearsal/vm.sh tunnel`, with a script kept outside the repository
whose output is the record's transcript part `run-10-remove`. The `curl` form below follows §7.8's
and is untried for these requests: the go-live sent them through the import's tunnel instead.

```bash
auth() { printf 'Authorization: Bearer %s\n' "$(cat ~/.config/songhealth-t028/removal-token)"; }
curl -sS -H @<(auth) http://127.0.0.1:4321/_emdash/api/media/<id>   # its storageKey is <key>
curl -sS -H @<(auth) -H 'Content-Type: application/json' -X POST \
  --data '{"tagline":"<the real tagline>"}' http://127.0.0.1:4321/_emdash/api/settings
curl -sS -H @<(auth) -X DELETE http://127.0.0.1:4321/_emdash/api/media/<id>
```

The next Recovery Set is then checked: on the Production host the night's, with no extra stop
(#461 comment 7219369742; the set of 2026-12-06, #469 comment 7590058168); on the rehearsal machine
a run of the nightly set by hand (#461 comment 7217954182 item 4):

```bash
node scripts/validation-content.ts ~/recovery-sets/<that set> /_emdash/api/media/file/<key>
```

It searches every row of the set's database for the validation tagline and the picture's key,
and its media files for the picture's SHA-256 and key, naming each finding's table or file and
never a row's content; it exits 0 with `PASS: no validation content and no validation media
remain …`, 1 when some remains, and 2 when it refused: the set cannot be read or does not match its
manifest, pg_restore failed, or the command met an error it did not expect, so nothing is said about
the content. When pg_restore fails, it prints how pg_restore ended and the path of a new owner-only
file under the temporary folder that holds pg_restore's own text, never the text (CODING_STANDARDS
"Exposure") (Product Owner, #461 comment 7217954182 item 4).

**Measured on the Production host** (#469, 2026-12-13, the real content: a set of 685,120,899
bytes, 995 media files): **312 s from "stores gone" to "ready"**, against the target of one hour on
the same host. The set came back from the copy off the host in 55 s (Restic's restore of 653 MiB, 32 s),
after 144 s of hand-off to the Operator; the compare took 12 s, provisioning 6 s, the secrets 8 s,
the restore with its check 14 s, and the start to ready 37 s. The site did not answer for about
10 min 10 s, from the nightly run's stop to "ready". The integrity check found zero differences.
The Windows Hello passkey signed in; the Android one had been removed from its phone before the
drill and was replaced (the record's "The Administrator"). The go-live's run on the validation
state took 77 s (#450 comment 7430064962).

**Measured on the rehearsal machine** (#461; a rehearsal measurement, not the Production host's):
the demo dataset and 247 media files of about 1 GB. **108 s from "stores gone" to "ready"**,
against the target of one hour on the same host: the set brought back 23 s, provisioning 14 s, the
secrets 8 s, the restore with its check 15 s, the start to ready 23 s, and the pauses between
commands sent over SSH. The site did not answer for 10 min 10 s from the stop after the set to
"ready", 8 min 22 s of it before the stores were removed (the stand-in's upload and the wait for
the approval), after the nightly run's own stop of 48.9 s. The integrity check found zero
differences, and both Administrators signed in with the passkeys they had: the virtual one, and
the Product Owner's Windows Hello passkey from their Windows computer.

### 7.11 Songhealth's watch (Feature 016)

Every 5 minutes the Deployment account's user manager, which lingers (§4.6), starts
`songhealth-watch.service` from `songhealth-watch.timer` ([`deploy/systemd/`](../../deploy/systemd/)),
with nobody logged in and the workstation off. The service runs
[`scripts/watch.ts`](../../scripts/watch.ts) from the checkout of §7.9, whose rules are in its
planning module, `scripts/watch/plan.ts` (#462). It watches only what is Songhealth's own and sends
each message through the host's alert command (`production-host-contract.md` items 4 and 5). No
monitoring stack is added: one Node script, a timer and the host's command (`10` §17). The timer
fires at minute 3, 8, 13 and so on, so no check starts with the nightly run at 03:00.

**What it checks** at each check, and when each fails, with the Product Owner's figures (#462
comment 7221708960, item 3). A message names each check as the first column does.

| Check | Fails when | Read from |
|---|---|---|
| the application's service, the database's service | the unit is `failed`. The database's planned stop, which ends `failed` on Ubuntu (§4.7, #459), is not a failure: the user manager's journal shows that result came during a stop job | `systemctl --user show`; `journalctl --user USER_UNIT=…` when a unit is `failed` |
| the application's restarts, the database's restarts | the user manager scheduled 3 or more restarts of the unit within the last 30 minutes; fewer go into the weekly report | the user manager's "Scheduled restart job" lines in `journalctl --user USER_UNIT=…` (systemd's catalog `MESSAGE_ID=5eb03494b6584870a536b337290809b3`), from 30 minutes back or the last check, whichever is earlier |
| the application's readiness | it is running and its container is not `healthy` (the health check reads the database and the media store, §8); its start is still going 10 minutes after it began; or it is not running. Not judged while the nightly run has it stopped | the unit; `podman container inspect` |
| the database container's health | it is running and its container is not `healthy` | the same |
| the site through the proxy | one request to `https://songhealth.moph.go.th/` at the machine's own loopback, through the host's Caddy, gets no answer, an answer other than 200, or the proxy's 503 notice while the application reports ready. The notice while the application is down is expected (§10) | the request, with User-Agent `songhealth-watch` |
| Songhealth's access log | the host names no `SONGHEALTH_ACCESS_LOG`, the file is missing or unreadable, it holds no line of the watch's own request after the site answered it, or that line carries no time or duration the watch can read (its `ts` and `duration`, numbers of seconds in Caddy's own format; a time later than the check's own reading is not one, as a log set to milliseconds gives), when no notice could be placed either (#631; Product Owner, #631 comment 7937714525, decision 5) | the file, from where the last check stopped |
| HTTP 5xx answers | 5 or more answers 5xx since the last check. The proxy's notice (503 with `Retry-After: 300` and no `Via`) is not counted; EmDash's own 503 is | the access log's JSON lines |
| the proxy's notice while the application runs | 1 or more of the proxy's notices since the last check that were answered while the application ran (Product Owner, #631 comment 7936470939, decision 1): the whole request, from its arrival (the line's `ts` less its `duration`, which Caddy measures before it writes the notice, so a moment after the arrival) to its answer (`ts`), lies inside the time systemd records the application's unit as active, from the second after it last became active to when it last left active, or with no end while it is still active. The night's run, a Release's update and a restart take the unit out of active, so their notices are not counted here. Nor is a notice from before a stop that has since ended in a new start, since systemd keeps the last run's times only (each night, the two minutes or so between the check before 03:00 and the stop; decision 2), and a run showed a stopped unit keep them while `default.target` wants it, as the boot enablement of §4.6 makes it, and print none when nothing refers to the unit, any other reference being untried (#631 comment 7937557363), a notice whose line carries no time or duration the watch can read, or any notice while systemd does not report the unit. A state: the "ok again" at the next check that finds none says the count is back to 0, not that a fault is mended, and an alert the command refused is not sent again once a check finds none, its count staying in the weekly report (decision 3). It fails at the notices it counted, whatever else the watch could not see (#631 comment 7938509183, decision 7). Counting none, it is not judged while the watch cannot see: the access log was not read, systemd does not report the application's unit at that reading, or "Songhealth's access log" fails at the same check; what was said of the check then stands, and no "ok again" goes out (#631 comment 7937714525, decision 4, and 7938509183, decision 8) | the access log's JSON lines; `systemctl --user show`, read again once the lines are |
| the application's errors | 5 or more lines of priority `err` from the application's container since the last check, once its start has ended: the start's own lines (npm's notices, the startup gate's verdicts) are not counted | `journalctl --user -u songhealth-app.service`, from the last check's cursor |
| the Feedback form | one or more lines from the application's container since the last check that begin `feedback: `: each is a Feedback that did not reach the office (a send that failed, no mail transport set, the Action's refusal, or the hourly cap reached, #516). An event, not a state: each check that finds such lines sends a message, and a check that finds none sends nothing, no "ok again", since a quiet check does not show that mail works again (Product Owner, #516 comment 7586818832). Not judged when the journal cannot be read, which the application's errors report | the same journal |
| the e-GP importer's runs | 14 days (14 × 24 hours) have passed since a run of the e-GP importer (§7.14) last finished, whether the importer is paused or not; or, when none ever finished, since the check that first read its pause switch off, or paused with a run of its own, a time the watch keeps in its own state. An importer whose switch was never turned off fails nothing, and neither does one whose rows are not in the database, which the watch cannot tell from it; where it keeps that time, as after a restore from a set taken before the switch-on, it goes on counting (#686 comment 8083787576). Also when the rows cannot be read from a database that runs, or hold a time that is not one, each with a message of its own. Not judged while the database's unit does not run or systemd does not report it (Product Owner, #686 comment 8083243856). Run on the rehearsal machine before the switch-on, at the check after it and after two finished runs (#687); neither of its messages was due there, so only the node tests have shown them | two rows of the database's `options` table, `plugin:songhealth-egp-importer:settings:paused` and `plugin:songhealth-egp-importer:state:run`, where EmDash 1.1.0 keeps them, through `podman exec systemd-songhealth-db` and psql on the container's own socket: the switch and the times a run finished, no notice |
| the night's Recovery Set | the night's result says it failed or was refused and its own message was refused or could not be sent; its result file is there and cannot be read, or is not one the night's run writes, each with a message of its own; or at 04:00 Asia/Bangkok there is no result of the 03:00 run, or no result file | `~/.local/state/songhealth/nightly-recovery-set.json` (§7.9) |
| the copy off the host | the backup's status file is missing, cannot be read, or does not hold the contract's three keys, each with a message of its own (Product Owner, #582 comment 7768893469, decision 1); it says `"failed"`, is older than 26 hours, or its `newestSet` is older than the newest set in `~/recovery-sets` that was published more than 30 minutes before the status's time; or the status is fresh and `"ok"` and `~/recovery-sets` is there and cannot be read, since nothing then shows that the copy is not behind (Product Owner, #580 comment 7761686553, decision 3). A folder that is not there holds no sets. Not judged where the host names no `SONGHEALTH_BACKUP_STATUS` | the status file (contract item 3); `~/recovery-sets` |

**When a message goes out.** One failure, one message: a check that starts failing, or fails in a
new way, is announced once, and nothing more is sent while it stays as it was; when it passes again
one "ok again" message goes out. A check not judged at a check keeps what was said of it. A night
whose own message the command accepted is not announced again (the night's result records
`alerted`, §7.9). A message the command refuses, or one that cannot go out because the host names no
command, is written to the journal and tried again at the next check. The Feedback form's lines,
which no later line repeats, stay in the watch's state, with the first as logged, until a message
that carries them is accepted: the next message counts them from the check before the refused one,
after which they were logged. A message names each check,
its state and why, and points at this section; it carries counts and states only, never a line of
a log, an address or a tool's own error text, which stay in the journal. One exception: the
message that announces the Feedback form failing adds the first `feedback: ` line as logged, a
Reference number and an error's class or the cap, which holds nothing the sender typed (Product
Owner, #516 comment 7584670357, item 3); the weekly report keeps to its count, and the watch's
state holds that line only while a refused message waits to go out again. Planned work has no pause:
T022, a restore or a Release's update sends its alerts and its "ok again" like any other failure.

**The weekly health report** goes out through the same command on Monday at 08:00 Asia/Bangkok, or
at the first check after it when the machine was off. It lists every check and its state at that
check, the time the e-GP importer's last run finished among them, then the week's counts: checks, messages sent and refused, failures announced and passed
again, restarts by systemd, the application's error lines, requests through the proxy (the
watch's own among them), 5xx answers, the proxy's notices in two counts, and the Recovery Sets kept
that week, or that `~/recovery-sets` cannot be read. The first count of notices is of those
answered while the application ran, each of which fails the check of that name above; the
second is of all the others, answered while the application was stopped or starting or that the
watch could not place. A week that began before the watch told the two apart (#631) shows its
earlier notices in the second count. No other message in a week means no check failed; the
report shows that the watch and the alert command still work.

**What the host watches instead:** CPU, memory, disk, the certificate's expiry, Caddy itself and
its alert channel's sending (contract item 4). The weekly report says so, and names that channel
"the email" until the next change to the watch (Product Owner, #468 comment 7403550757).

**`10` §17's minimum list, and what watches each item** (#462, AC9):

| `10` §17 item | What watches it |
|---|---|
| application/container health, restart and start failures | the application's service, restarts and readiness (a container not `healthy`, a start beyond 10 minutes); the database's service, restarts and container health |
| Quadlet/systemd unit failures | each service `failed`, the database's planned stop excepted, and restart loops; an application that is not running at all fails its readiness, and a database that is not running fails the application's readiness, whose health check reads it (the database container's health is judged only while it runs) |
| database/storage failures | the database's service, restarts and container health; the application's readiness, whose health check reads the database and the media store; the night's Recovery Set and the copy off the host. The disk is the host's |
| scheduled publishing problems | the application's errors: on Node, EmDash's scheduler sweeps at least once a minute and writes an error line for each failed sweep (`docs/agents/emdash-1.1.0.md` "Scheduled publishing"), so a sweep that keeps failing reaches 5 in one check |
| migration failures | at a start, the startup gate fails (§6.2), so the application's service fails, restarts or never becomes ready; at a request, EmDash answers its own 503 with an error line, counted in HTTP 5xx answers and the application's errors |
| public rendering/search errors | HTTP 5xx answers in the access log, the application's errors, and the site through the proxy |

**Installing it**, once, as the account, after §7.9's checkout and host configuration:

1. The host's `~/.config/songhealth/host.env` names the access log as well,
   `SONGHEALTH_ACCESS_LOG=/absolute/path` (contract items 3 and 5).
2. The units, then the timer:

   ```bash
   cp ~/songhealth-checkout/deploy/systemd/songhealth-watch.{service,timer} ~/.config/systemd/user/
   systemctl --user daemon-reload
   systemctl --user enable --now songhealth-watch.timer
   systemctl --user list-timers songhealth-watch.timer    # NEXT within 5 minutes
   ```

**Reading it**, as the account:

- `journalctl --user -u songhealth-watch.service -t node -o short-iso`: one line a check,
  `watch: checked: <n> ok, <n> failing (…), <n> not judged (…); message …`, each message sent or
  refused with its subject, and what a tool that failed said. A `host.env`, `watch.json`,
  `~/recovery-sets`, night's result, backup's status file or access log that is there and cannot be
  read is named with the error's code, such as `(EACCES)`; without a `host.env` it can read, no
  message can go out.
- `~/.local/state/songhealth/watch.json`: what stands announced and since when, the week's counts so
  far, where the next check reads the journal and the access log from, and when a check first read
  that the e-GP importer had been switched on. Removing it starts the
  watch again from its next check, which announces again whatever is failing then; the 14 days of an
  importer that was switched on and never finished a run start again too, except for one paused before
  it started any, which then reads as never switched on. One that is
  there and cannot be read starts it again from that check in the same way: the week's counts and
  any Feedback lines waiting to be sent again are lost, and where the state can be written a new
  file takes its place (Product Owner, #580 comment 7761686553, decision 2).
- `systemctl --user start songhealth-watch.service` runs one check now and returns when it ends.
  The weekly report by hand, as a drill, runs the command itself from the checkout between two of
  the timer's checks: `cd ~/songhealth-checkout && ~/.local/bin/node scripts/watch.ts --report`.
- The script exits 0 when every message due went out, 1 when one was refused or could not be sent
  (the command did not start, failed, or broke its input pipe), 2 on a wrong
  command line, and 3 when the check could not write its state or could not finish, when the next
  check announces again what this one sent; the unit is `failed` after a check that exited 1 or 3.
  That holds when its own output cannot be written: the check always goes on, sends what is due and
  keeps its state. An alert command that prints after it sent can then fail on the lost output,
  which counts as a refusal, so the next check sends that message again (Product Owner, #575
  comment 7760871834, decision 4).

**On the rehearsal machine** (#462), the host's side is the stand-in's
(`scripts/rehearsal/stand-in.sh`): `alert` installs `songhealth-alert`, which hands each message to
Postfix's `sendmail`, which relays it with a login only root can read to a mail sink on the
machine's loopback that requires that login and keeps each message (`mail-list`, `mail-show`);
`host-env` names the access log and gives the watch's unit the Internal Test CA, which the
Production host's certificate does not need (a run of `scripts/watch.ts` by hand there sets
`NODE_EXTRA_CA_CERTS=/usr/local/share/songhealth-test-ca.crt` itself); the Caddyfile defines
`songhealth_log`. Nothing leaves the machine.

**When "the e-GP importer's runs" fails** (#686). The message's line says which of these it is, with
the times in UTC:

- `no run has finished in the last 14 days: the last one finished at <time>`, or `no run has
  finished since the watch first knew the importer had been switched on, at <time>`. The site
  goes on showing what it has; notices e-GP put up since may be missing. As an Editor or an Administrator, open the Admin page
  "ประกาศจาก e-GP" and read "สถานะ":
  - "หยุดไว้": the importer is paused, and no run finishes until an Administrator turns the switch
    off (§7.14 "Turning it off"). When the pause is meant to last, nothing is to be done: no other
    message comes while the check fails for the same reason, and the weekly report goes on listing it.
  - "กำลังดึง", "รอเวลา 17:05 น." or "สะดุด จะดึงต่อเอง …": a run is on and goes on by itself. Read
    "ความคืบหน้า" and "ข้อผิดพลาดล่าสุด" there, and look again the next day: progress that stands
    still over a night is a fault to report, with that error.
  - any other state: no run is on. "รอบประจำสัปดาห์ถัดไป" gives the next weekly run, which the
    page's opening puts in the schedule when it was not there. To have a run finish before it, ask
    for one by hand on the same page.

  One "ok again" comes at the first check after a run finishes, one by hand too. The weekly run
  reads the last 180 days, so a gap no longer than that closes by itself; an older day is asked for
  by hand.
- `the importer's rows cannot be read from the database`: the watch's journal names how podman or
  psql ended, on a line that begins `watch: the e-GP importer's rows:`, with the tool's own words
  before it, or says `the database's answer is not whole` when psql ended well without one. A
  restore, or an update in progress, can cause one such message and its "ok again". When it comes
  while the 14 days stand announced, their message comes once more after it, unless a run has
  finished by then. While it stands, the 14 days are not watched: the Admin page is where the last run is
  read.
- `the importer's record of its last run is not one the importer writes`: a fault of the
  application or of a change by hand in the database. Report it. The Admin page may
  fail to open on the same record, and no run may start until it is put right.

### 7.12 Updating to a Release, and rolling it back (Feature 016)

An update replaces the Release that runs on the host with a later one, in the order of a Release
(spec #450 "Releases"). A rollback goes back once, to the Release the update replaced: with its
image alone, or with the Recovery Set the update took first restored as well. Both run on the host
as the Deployment account through [`scripts/deployment.ts`](../../scripts/deployment.ts), whose
rules are in its planning module, `scripts/deployment/plan.ts` (#463). Both are run from the
workstation, by the Operator or by an agent under ADR 0012's rules (§4.8): an agent shows the
Operator what the command printed and types `yes` only on the Operator's word. **Each update and each rollback needs
the Operator's approval**, given for that version before its archive moves (spec #450, step 5) and
typed as `yes` once the command has shown what it will do. A version, a cut or a pin is not that
approval (§7.7).

**Run on the rehearsal machine** (#463, 2026-11-29): five updates (1.0.0-rc.2 over rc.1, then
rc.3 over rc.2 four times), three rollbacks (one of them with data), and five drills. Each drill
ended with exit 1, and the unit, the checkout and the record as before. The record is
[`docs/evidence/463-update-rollback-rehearsal.md`](../evidence/463-update-rollback-rehearsal.md).
Two rules below are newer than that run: the plan's list of the units the install will copy, and
the refusal while the application is not running. node:test holds them, and the refusal is
untried on a host.

**Run on the Production host** (#470, 2026-12-13), in a window the Product Owner announced to
staff, each `yes` typed after the Product Owner approved the plan it showed: 1.0.1 over 1.0.0, the image-only rollback to
1.0.0, and 1.0.1 over 1.0.0 again. Each ended "done" with the startup gate passed, 0 migrations
and the site through the proxy at 200. From the stop to readiness took 34.4 s, 35.8 s and 35.6 s. Each
update also stopped the application for its Recovery Set first, within the 55.7 s and 55.3 s from
the set's step to the stop. The checkout was adopted first ("Before an update",
step 4). `stack-check --public` then passed its 28 checks. The same three steps ran on the
rehearsal machine before, with the T016 harness passing there on `0f02bbf`, 1.0.1's build commit
(exit 0, 42 stage verdicts PASS; #470 comment 7673394818). Its first update failed at the site's
step with `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, the application left active: it ran without the
machine's test CA that "The update" names, and its rollback ended the update well.

**1.1.0 on both machines** (#516, 2026-12-13), the first Release that carries Feature 018. Step 6
below ran first on each, by the Operator: on the rehearsal machine with a connection string that
cannot be reached, so that a Feedback sent there raised the watch's alert (§7.11). The update of
1.1.0 over 1.0.1 then ended "done" on each, with the startup gate passed, 0 migrations and the site
at 200. On the Production host it took 35.3 s from the stop to readiness, and 55.4 s from the set's
step to the stop. Each `yes` there followed the Product Owner's approval of the plan it showed. The
T016 harness passed on the rehearsal machine between the two (exit 0, 42 stage verdicts PASS) on a
`git archive` of `e5e1a7b`, 1.1.0's build commit. Its "tested tree" line therefore reads "unknown",
and the tree was compared with that commit file by file instead. `stack-check --public` then passed
its 28 checks. The first two real Feedbacks failed at sign-in (`EAUTH`): the connection string's
user named the domain twice. Each time the secret and its two lines were removed, step 6 ran again
and the application was restarted (§7.1); the third was sent (#516 comments 7682318234 and
7682373348).

**1.2.0 on both machines** (2026-12-17, PRs #604 and #605), the first Release whose content model
differs from its predecessor's on a host that serves. The Product Owner approved the plan the
command showed before the `yes` on the Production host. The update of 1.2.0 over 1.1.0 ended "done"
on each machine, with the startup gate passed, 0 migrations and the site at 200. On the Production
host it took 46.2 s from the stop to readiness, and 73.3 s from the set's step to the stop. The
content model update followed there ("A Release that changes the content model" below), and
`stack-check --public` passed its 28 checks. The rehearsal machine ran the update and the model
update first, then the rollback with data, both updates again, the rollback of the image alone after
the model update, and the T016 harness on `4facf88`, 1.2.0's build commit (exit 0, 42 stage verdicts PASS).

**1.2.1 on both machines** (2026-12-18, PRs #613 and #614), astro 7.4.14 for three advisories
(#610), with no migration and no content model update. The update of 1.2.1 over 1.2.0 ended "done"
on each machine, with the startup gate passed, 0 migrations and the site at 200. On the Production
host it took 36.6 s from the stop to readiness, and 70.5 s from the set's step to the stop, after
the Product Owner approved the plan it showed. `stack-check --public` passed its 33 checks. The
rehearsal machine ran the update, the rollback of the image alone, and the update again. The T016
harness did not run, on the Product Owner's word: for a Release that changes the framework alone,
the update, the rollback and `stack-check` (39 PASS there) stood in for it. The update's plan named the site file's change
since 1.2.0: #607's file, which the Operator had installed on each machine before.

**1.2.2 on both machines** (2026-12-23, PRs #650 and #651), the first Release whose commit
changes the site file (#609's), with #631's watch and the `stack-check` cases of #630 and #633;
no migration and no content model update. The update of 1.2.2 over 1.2.1 ended "done" on each
machine, with the startup gate passed, 0 migrations and the site at 200. On the Production host
it took 36.2 s from the stop to readiness, and 59.6 s from the set's step to the stop. An agent
ran it there under ADR 0012 (§4.8), after the Product Owner approved the plan it had shown; the
sign-in check printed `OK`, and the watch's next check passed all 14 of its checks. The update's
plan named the site file's change and installed nothing of it. The file was installed after the
update by §10's block, on a second approval, with the application running: `caddy validate`
accepted it and the reload ended well. `stack-check --public 127.0.0.1` then passed its 36
checks on the host, its first run there, B5 to B7 with no notice in 20, 20 and 5 tries, and
`stack-check --public` from the workstation its 33. The rehearsal machine, at 3072 MB
(`REHEARSAL_MEMORY_MB`), ran the update first with 1.2.1's site file put back: the check on the
machine failed B5 (10 of 20 tries answered the notice) and B7 (5 of 5), and passed its 36 checks
once §10's block had installed 1.2.2's file. The watch there announced "the proxy's notice while
the application runs" for those notices, and "ok again" at its next check. Then came the
rollback of the image alone, under which the new site file served 1.2.1 with 36 checks passed,
and the update again. The T016 harness did not run, on the Product Owner's word, as for 1.2.1.

**1.2.3 on both machines** (2026-12-23, PRs #656 and #657), #653's lockfile update for the
advisories npm fixes in range, with no change to `src`, `seed` or the site file, no migration and
no content model update. The update of 1.2.3 over 1.2.2 ended "done" on each machine, with the
startup gate passed, 0 migrations and the site at 200. On the Production host it took 35.1 s from
the stop to readiness, and 63.5 s from the set's step to the stop. An agent ran it there under
ADR 0012 (§4.8), after the Product Owner approved its commands; the plan it showed first equalled
the rehearsal machine's line for line, times apart. The sign-in check printed `OK`,
`stack-check --public 127.0.0.1` passed its 36 checks on the host and `stack-check --public` its
33 from the workstation. The rehearsal machine, at 3072 MB, ran the update, the rollback of the
image alone and the update again, with 36 checks passed after each. Its first update took 213 s
from the stop to readiness and its second 41 s: other programs held the workstation's processors
during the first. The T016 harness did not run, following 1.2.1 and 1.2.2.

**1.2.4 on both machines** (2026-12-24, Asia/Bangkok, PRs #662 and #663), #661's Node 26.15.1 for
CVE-2026-143945, with no change to `seed` or the site file, no migration and no content model
update. On each machine the account's own Node moved first, from 26.13.0 (step 7 above), and the
update of 1.2.4 over 1.2.3 ended "done", with the startup gate passed, 0 migrations and the site
at 200; the application's container then printed `v26.15.1`. On the Production host it took 35.6 s
from the stop to readiness, and 57.2 s from the set's step to the stop. An agent ran it there
under ADR 0012 (§4.8), after the Product Owner approved its commands; the plan it showed first
equalled the rehearsal machine's line for line, times apart. The sign-in check printed `OK`,
`stack-check --public 127.0.0.1` passed its 36 checks on the host and `stack-check --public` its
33 from the workstation, and the watch's next check passed all 14 of its checks. The rehearsal
machine, at 3072 MB, ran the update, the rollback of the image alone and the update again, with
36 checks passed after each, and then the T016 harness, whose 42 stages passed.

**1.2.5 on both machines** (2026-12-24, Asia/Bangkok, PRs #670 and #671), #665's PostgreSQL 18.7 in
place of 18.6, with no change to `seed` or the site file, no migration and no content model
update. It is the first Release that moves the database's image, by its own part below. On each
machine the update of 1.2.5 over 1.2.4 ended "done", with the startup gate passed, 0 migrations
and the site at 200; it installed both units' files, and the database stayed on 18.6 until that
part's step 2. On the Production host it took 35.9 s from the stop to readiness, and 60.6 s from
the set's step to the stop. An agent ran it there under ADR 0012 (§4.8), after the Product Owner
approved its commands; the plan it showed first equalled the rehearsal machine's line for line,
times apart. The sign-in check printed `OK`, `stack-check --public 127.0.0.1` passed its 36
checks on the host and `stack-check --public` its 33 from the workstation, after the update and
again after the database's move. The rehearsal machine's runs and the database's move on both
machines are in that part.

**When.** Never while the nightly run runs, and not from 02:30 Asia/Bangkok (19:30 UTC) until its
start at 03:00. The update and the rollback refuse both, and ask again once the `yes` is typed, so
neither overlaps the night's set (§7.9). The site stops twice during an update: for the set the
update takes by hand (about a minute on the rehearsal machine, §7.9), and from the update's stop
until its start ends (§4.7 measures the start). The proxy shows its notice meanwhile (§10), and
the watch announces the application's readiness failing and then "ok again" only when one of its
five-minute checks falls between the stop and the start. Its readiness is not judged during the
set, and it counts as starting during the start (§7.11). On the rehearsal machine, that gap lasted
0.7 to 1.7 s for an update or a rollback of the image alone. For the rollback with data, whose
restore runs in it, it lasted 41.6 s. No check fell in one (#463's record, parts `stop-to-start`
and `watch-journal`). Announce the window first.

**Before an update.**

1. The Release is cut and pinned, and its `record.json` names its `deploymentConfigCommit` (§7.7).
2. The Operator approves the deployment of that version.
3. The Release's folder (`record.json`, the archive and its `.sha256`, with a Release's
   `recovery/` from §7.7) goes to the host's `~/releases/<version>/`. A bundle of the branch that
   holds the pin commit goes with it, into the account's home. Both are
   copied from the workstation's daily account with the block below, by the Operator or by an agent
   under ADR 0012, as 1.2.2, 1.2.3 and 1.2.4 were.
   `<releases>` is where the cut wrote the folder (§7.7; by default
   `~/.local/share/songhealth/releases`):

   ```bash
   git bundle create songhealth-<version>.bundle <branch>
   ssh <account>@<host> 'mkdir -p -m 0700 ~/releases'
   scp -r <releases>/<version> <account>@<host>:releases/
   scp songhealth-<version>.bundle <account>@<host>:
   ```

   On the rehearsal machine, `<account>@<host>` is `songhealth@127.0.0.1` through the forward of
   `scripts/rehearsal/vm.sh`, with its key and its known hosts. Add
   `-i ~/.local/state/songhealth-rehearsal/deploy-key -o UserKnownHostsFile=~/.local/share/songhealth/rehearsal-vm/known_hosts`
   to each command, with `-p 2222` for `ssh` and `-P 2222` for `scp` (#463).
4. **Once, on a host whose `~/songhealth-checkout` is a `git archive` tree** (the Production
   host's, from #466; §7.8), the account adopts it as a git checkout of the commit it was taken
   from, the installed Release's `deploymentConfigCommit`, without changing a file (Product
   Owner, #470 comment 7671914182, answer 1). The host needs `git` (`production-host-contract.md` §2). First
   check the tree against that commit's file list, made as §7.8 makes it, then:

   ```bash
   cd ~/songhealth-checkout
   git init --quiet
   git fetch --quiet ~/songhealth-<version>.bundle <branch>
   git reset --quiet <installed>   # moves the index, not the files
   git status --porcelain          # prints nothing, or stop
   ```

   `<installed>` is the running Release's commit
   (`grep deploymentConfigCommit ~/releases/<the running version>/record.json`), and `<branch>` is
   step 3's, which descends from it. Any line from `git status`, or its failure, stops the update:
   the tree is not the commit. #470 adopted the
   Production host's tree at `12bbece`, 1.0.0's commit, whose 638 files the host's tree matched
   one for one on 2026-12-13; `git status` then printed nothing.
5. On the host, as the account, the bundle goes into the two checkouts. `~/songhealth-checkout` is
   the one the units run from (§7.9), which the update moves. `~/songhealth-deployment` is the one
   the command runs from, moved to the record's commit. It is a checkout of its own because a
   rollback can take `~/songhealth-checkout` back to a commit that has no `scripts/deployment.ts`,
   as the rehearsal machine's first checkout had none (#463).

   ```bash
   bundle=~/songhealth-<version>.bundle
   git -C ~/songhealth-checkout fetch "$bundle" <branch>        # the command moves it
   git clone --no-checkout "$bundle" ~/songhealth-deployment    # the first time
   git -C ~/songhealth-deployment fetch "$bundle" <branch>      # later
   git -C ~/songhealth-deployment checkout --detach <deploymentConfigCommit>
   ```

   `<deploymentConfigCommit>` is the record's
   (`grep deploymentConfigCommit ~/releases/<version>/record.json`). The first clone prints git's
   hint on the default branch's name, which the detached checkout makes moot.
6. Once, before the update to the first Release that carries Feature 018: the Feedback form's
   secret and addresses, which its unit does not start without (§4.3, §4.4). The Operator runs, as
   root, the script from the checkout step 5 moved, and types the three values it asks for:

   ```bash
   sudo bash /home/<account>/songhealth-deployment/scripts/host/feedback-setup.sh --account <account>
   ```

   It writes the recovery copy's entry 5 first (`runtime-secret-recovery.md` §3), and says so when
   they are already in place. Without them, the update's start fails, and the way back is the
   rollback below. A user that is an email address is typed whole, its `@` as it is or as `%40`,
   with nothing after it but `:` and the password, as the script's prompt shows with dummy values:
   `smtp://someone%40example.com:app-password@smtp.example.com:587`. `<address>%40<domain>` names
   the domain twice, and the provider refuses the sign-in (#516 comment 7682318234), so the script
   refuses a user that holds more than one `@`, before it writes anything (#540; in the checkout
   from the first Release whose `deploymentConfigCommit` carries #540, as the sign-in check below
   is). The script
   replaces nothing: for a value entered wrongly, the secret `songhealth-feedback-smtp-url` and the
   two `FEEDBACK_MAIL_` lines of `songhealth-app.env` are removed, the script runs again and the
   application is restarted (§7.1), as #516 did. After that restart, the account runs the sign-in
   check ("After the update" below), which must print `OK`.
7. When the Release moves the Node that `package.json` pins (`engines.node`), as 1.2.4 does (#661),
   the account's own Node moves too, before the update. As the account, from the checkout step 5
   moved:

   ```bash
   bash ~/songhealth-deployment/scripts/host/install-node.sh <engines.node>
   ```

   `<engines.node>` is what `grep '"node"' ~/songhealth-deployment/package.json` prints. The last
   line the script prints is the new version. The watch and the nightly run take it from their next
   start (`~/.local/bin/node`), and nothing is restarted. A rollback of the Release leaves this Node
   in place. The earlier one stays under `~/.local/opt`, and
   `ln -sfn ~/.local/opt/node-v<earlier>-linux-x64/bin/node ~/.local/bin/node` goes back to it.
   Run so for 1.2.4 on both machines (2026-12-24): the watch, and on the Production host the set
   the update takes by hand, then ran on 26.15.1. The way back ran on the rehearsal machine alone,
   where the watch ran on 26.13.0, and on 26.15.1 again after the script had moved it forward.

**The update**, as the account (`XDG_RUNTIME_DIR` for `systemctl --user` over SSH; Node is
`~/.local/bin/node`, §4.7 step 2), in the unit that a closed terminal does not end (§7.13):

```bash
export XDG_RUNTIME_DIR=/run/user/$(id -u)
cd ~/songhealth-deployment
systemd-run --user --pipe --wait --collect --same-dir --unit=songhealth-operator-run \
  ~/.local/bin/node scripts/deployment.ts update ~/releases/<version>
```

On the rehearsal machine, put
`--setenv=NODE_EXTRA_CA_CERTS=/usr/local/share/songhealth-test-ca.crt` before `~/.local/bin/node`:
the unit takes no variable from the shell (§7.13). The request through the proxy then trusts the
Internal Test CA, as the watch's does there (§7.11).

**Before it asks**, it refuses, with exit 1 and nothing changed:
- a record that fails its own checks (`release.ts`'s), or one that names no
  `deploymentConfigCommit`;
- a folder without the archive or its `.sha256`;
- an installed unit that already pins the version, or whose pin cannot be read;
- an installed unit that is there and cannot be read: the application's, another Quadlet unit or a
  timer's unit, each on a line of its own with its file and the error's code. Give the account its
  read permission back first. A timer's unit that is not installed refuses nothing, and stays so
  (Product Owner, #585; in the checkout from the first Release whose `deploymentConfigCommit`
  carries #585, as the other lines of this section that name #585 are);
- units of that commit that git cannot list or read in `~/songhealth-checkout`, since no installed
  unit can then be compared with them (#585);
- a `songhealth-app.env` that is there and does not open, which the application's start reads. The
  command opens it and does not read it (#585);
- a machine that has the Internal Test CA's file, as the rehearsal machine has, while
  `NODE_EXTRA_CA_CERTS` is unset or names any other path: the **site** step would fail after the
  stop (#470). The refusal gives the whole line to run, with the `--setenv=` above. A file that is
  there and cannot be read is refused too. The Production host has no such file, and nothing changes
  there (#534; in the checkout from the first Release whose `deploymentConfigCommit` carries #534);
- a commit whose application unit does not pin the record's image;
- a `~/songhealth-checkout` with uncommitted changes, or without the commit;
- a `~/songhealth-checkout` that git cannot read: its changes, the commit it is at, whether it holds
  the record's commit, or what changes between the two. The refusal names the git command that
  failed, and the update waits until the checkout is repaired (Product Owner, #586 "Decisions", 2;
  in the checkout from the first Release whose `deploymentConfigCommit` carries #586, as the other
  lines of this section that name #586 are);
- the night's run running, or less than 30 minutes away (asked again once the `yes` is typed);
- a `systemctl` that cannot say whether the night's run or the application runs. It does not mean
  that either is stopped: `systemctl --user is-active <unit>`, as the account, shows what fails
  (#586);
- the host's images that podman cannot list, since the plan names those the update removes (#586);
- the application not running: the update's first step that changes anything is a Recovery Set,
  which the night's run takes of a running application only (§7.9). Start it, or roll back when
  its start fails ("When a start fails" below);
- a last update or rollback that did not end well (finish it with a rollback first), or a record of
  the deployment it cannot read.

Then it shows:
- what runs now and what will run, each by its image and the checkout's commit;
- each unit the install will copy, whose installed copy differs from the target commit's, and each
  timer's unit that stays uninstalled;
- the site file, when it changes between the two commits;
- each image it will remove afterwards;
- the stop.

Then it asks `deploy <version> over <version>? [type yes]`. Any other answer stops it, with
nothing changed.

**Its steps.** Each one prints `deployment: <step>: <UTC time>`, and a failed one ends the run:

1. **checksum:** compares the archive's SHA-256 and size with the record, and its `.sha256` file
   (in `sha256sum -c` form) with the record. A copy that differs is refused.
2. **load:** `podman load --input <archive>`, then compares the image's digest with the record's.
   An image whose digest is not the record's is refused, and one podman cannot read, which is not an
   archive without the image (#586). The loaded image is left for the Operator to look at, and its
   removal is named.
3. **set:** asks the night again, since the checksum and the load take minutes. Then it runs the
   night's run by hand (`systemctl --user start songhealth-recovery-set.service`, §7.9), which
   takes the Recovery Set before the update. It refuses when that run is refused or
   fails, leaves no result newer than the update's start, leaves a set without its three files,
   or took its set while the unit pinned another image, and when its result, the set's folder or the
   set's manifest is there and cannot be read (#585). The update's record is written here, and
   from here the rollback is the way back.
4. **stop:** `systemctl --user stop songhealth-app.service`.
5. **checkout:** moves `~/songhealth-checkout` to the record's `deploymentConfigCommit`.
6. **install:** copies each Quadlet unit that differs from the checkout's (§4.1). It does the same
   for the timers' units already installed (§7.9, §7.11). An installed copy that can no longer be
   read since the approval fails the step before it copies any (#585). When it copied any, it runs
   `systemctl --user daemon-reload`. Then it checks that the installed application unit pins the
   record's image. A timer's unit that is not installed stays so, since installing it is its own
   section's step. The boot drop-in (§4.6) and the environment files are not touched. The site
   file is root's: a change to it is named in the plan, and the Operator installs it as root
   (§10 "Installing a changed site file"). 1.2.2 was the first Release whose commit changed the
   site file: its plan named the change, the update installed nothing of it, and §10's block
   installed #609's file after the update had ended. #607 had installed one on its own, which
   1.2.1's plan named.
7. **start:** `systemctl --user start songhealth-app.service`, which returns once the application
   is healthy (§6.2). The unit's journal since that start must hold the startup gate's
   `T013 startup acceptance gate: PASS`. Its S3 line,
   `migration state before apply: applied=… pending=… unknown=…`, gives the migrations the start
   applied (its `pending` count), and the update records them for a rollback. A journal that cannot
   be read, or that holds no line of the start, fails the step by that cause, and the count stays
   unread (#586; Product Owner, comment 7790951100).
8. **ready:** `podman exec systemd-songhealth-app node scripts/verify-readiness.mjs` reports
   `ready`.
9. **site:** sends one request to `https://songhealth.moph.go.th/` at the host's loopback, through
   the proxy, as the watch's (§7.11), with User-Agent `songhealth-deployment`. It must answer 200,
   and not the proxy's notice.
10. **images:** removes every application image but the new one and the one it replaced, each by
    its digest (`podman rmi localhost/songhealth-app@sha256:…`) and never by a prune. A removal
    that fails is named, and the others go on. Then it prints the size of each image kept, and of
    all images as `podman system df` counts them. It
    lists the images by the application's name, which holds tagged images only. An image that
    lost its tag to another is not listed, and stays (#463 probe 4, Podman 5.7.0).
    `podman images --format json` lists it, with its `Digest`, and it is removed by that digest
    by hand.

An error that a step throws fails that step, and it is named by its code and frames.

It exits:
- 0 when done;
- 1 when it was refused, not approved, or failed before the stop, so nothing that runs changed;
- 2 on a wrong command line;
- 3 when it failed after the stop, so the runtime may be partial, and the way back is the rollback
  its last lines name (below); and 3 as well when its record could not be written at the end, which
  then still says `started`; the lines above it say how the run ended;
- 4 when the new Release runs and answers, but the images step failed. The record says `done`,
  and an older image that stays is removed by its digest by hand.

The exit status holds when the command's own output is lost (a full disk, a closed pipe). The
command asks whether a write has failed at two points: once the `yes` is typed, and just before an
update takes its Recovery Set, the first time the site stops. Output found lost there ends it with
1, and nothing that runs has changed: the units, the checkout and the record are as they were, and
an update stopped at the second point leaves the loaded image. After that a lost output stops
nothing: the run goes on as it does with its output whole, closes its record, and its exit status has
the meaning above, so read that status and the record below. A loss is known only once a write has
failed, so one just before a point can be found at the next, or not at all, and the run then goes on.
A rollback with data whose output is lost after the `yes`, and before the restore's reset, ends with
3 and its record says `failed`, the application stopped: the restore refuses by itself (§7.6). That
restore is the previous Release's, and 1.1.0's and earlier ones' do not yet: there a lost output
ends the restore with 1 even when it had finished, and the rollback ends with 3 all the same (#568).
After a closed terminal session, §7.13 says how to read the result.

**After the update**, once it ends `done`, the account runs the Feedback form's sign-in check
(Product Owner, #540 comment 7684434676): Feature 018 runs from 1.1.0 on, and its first two real
Feedbacks were the credential's first test (#516). The check is in `~/songhealth-deployment` from
the first Release whose `deploymentConfigCommit` carries #540, 1.2.0 (`f5a35f1`). It runs nodemailer's
`verify()` inside the running application container, with the container's own
`FEEDBACK_SMTP_URL` as the application builds its transport. It signs in and quits, and sends no
mail:

```bash
bash ~/songhealth-deployment/scripts/host/feedback-signin-check.sh
```

It prints `OK` (exit 0), or the error's `code`, `responseCode` and `command` alone (exit 1), such
as `code=EAUTH responseCode=535 command=AUTH PLAIN` for a refused user or password, or
`code=EDNS responseCode=? command=CONN` for a host that does not resolve. It prints no part of the
value. Exit 2 means it could not run: no running application container, or no `smtp(s)://` value
in it. A refused sign-in is fixed as step 6 says for a value entered wrongly, and the check runs
again after the restart. On the rehearsal machine, fed to `bash -s` as the account from the
workstation's tree, it printed `OK` for the sending account's value and the two lines above for
dummy values, and nothing that `gitleaks --redact=100` flags (#540). As written, from
`~/songhealth-deployment`, it ran after 1.2.0's update on each machine (2026-12-17): `OK` on the
Production host, and the `EDNS` line for the rehearsal machine's dummy host. Its exit 2 ran on the
workstation without the container; the one for a missing value ran only outside a container.

**A Release that moves the database's image** to a later release of the same major version, as
1.2.5 moves PostgreSQL from 18.6 to 18.7 (#665), needs two steps of its own, in the same window.
PostgreSQL calls such a release a minor one, and `lifecycle.md` a patch version: "Minor releases
never change the internal storage format" (PostgreSQL 18 documentation, `upgrading.html`).
`deployment.ts` installs the changed `songhealth-db.container`, which its plan names among the units
the install will copy, and it stops and starts the application alone. PostgreSQL therefore keeps
running on the earlier image until its own unit starts again (Product Owner, #665 comment
8015907698, decision 1: steps here, and no change to the command). A new major version, such as
19, is not this procedure: its storage format can differ, so the data moves by a dump and restore
or `pg_upgrade` (the same page), and it is planned as its own work
([`lifecycle.md`](lifecycle.md)).

Before the Release is cut, the notes of every version the move passes are read: whether one asks for
a dump and restore, and each entry that mentions `REINDEX`, against the database's own indexes
(Product Owner, #665 comment 8017162835, item 4). For 18.7 no index needed a rebuild on the
development or the Production database (#665 comment 8015907698).

The rehearsal of such a Release proves the way back by its round trip (Product Owner, #665 comment
8033264038, item 3): over data that a restore under the later image has written, the database goes
back to the earlier image, a Recovery Set is taken there, and that set is restored there. A stack
check that passes on the earlier image is not that proof. In #665's trial 18.6 served the data 18.7
had restored and passed the stack check. The sets taken from then on held the option, and the
Release's rehearsal, which ran this order, met one that would not restore under 18.6 ("The way
back has a condition" below).

1. **Before the update**, once step 5 of "Before an update" has moved `~/songhealth-deployment`, the
   account pulls the image that the Release's unit pins. The start would otherwise pull it while the
   site is stopped:

   ```bash
   image=$(sed -n 's/^Image=//p' ~/songhealth-deployment/deploy/quadlet/songhealth-db.container)
   podman pull "$image"
   podman image inspect "$image" --format '{{.Digest}}'   # the digest after the @ in $image
   ```

2. **After the update** has ended `done` and the sign-in check has run, the account stops both
   units and starts them again, which is §7.2's recreation of the database's container. Not while
   the night's run runs, and not from 02:30 Asia/Bangkok until it has ended ("When" above):

   ```bash
   export XDG_RUNTIME_DIR=/run/user/$(id -u)
   systemctl --user is-active songhealth-recovery-set.service    # inactive, or wait
   systemctl --user stop songhealth-app.service songhealth-db.service
   systemctl --user start songhealth-db.service
   systemctl --user start songhealth-app.service
   podman exec systemd-songhealth-db postgres --version            # the new version
   podman inspect systemd-songhealth-db --format '{{.ImageName}}'  # the digest the unit pins
   ```

   The application's start returns once it is healthy (§7.1). The site stops a third time, from the
   stop until that start has ended. A check of the watch that falls between the stop and the
   beginning of the application's start finds the application not running and announces its
   readiness failing, then "ok again"; one that falls inside the start counts it as starting
   (§7.11). After the stop the database's unit
   reads `failed` on Ubuntu, and its next start leaves it `active` (§4.7, #459). The stack check
   (§10) and the lifecycle harness ("When the lifecycle harness must run again" below) follow.

**When it goes wrong.** `systemctl --user is-active songhealth-db.service songhealth-app.service`
says where it stopped:
- **A connection that dropped between two lines** leaves the units as the last line left them: run
  the lines that are left.
- **The database does not start, or the application does not start on it:** `journalctl --user -u
  songhealth-db.service -e` and the application's journal say why. Where the database runs, count
  the columns 18.7 made first ("The way back has a condition" below). A database that never
  started under the later image made none. One that ran under it and cannot be counted now goes
  back the same way and is counted there, since the count reads under the earlier image too.
  Read the name of the update's set before that rollback, which clears it ("Any other count"
  below, with the way to find it afterwards): at any other count §7.6's restore of that set
  follows, under the earlier PostgreSQL (#674). At `0 of` them, the way back is the rollback, with
  the database stopped first:

  ```bash
  export XDG_RUNTIME_DIR=/run/user/$(id -u)
  systemctl --user stop songhealth-app.service songhealth-db.service
  ```

  Then run "The rollback" below, of the image alone. Its install puts the earlier unit back, and
  its start of the application starts the stopped database on that unit. Without the stop, a
  database that still runs the later image would stay, the rollback would start the application on
  it again, and where the later image is the cause it would end `failed` each time.
- **The same, where the image alone is refused** (the update's start applied a migration, or its
  count was not read), **or where the columns' count is not 0 and the later image cannot serve**
  (the last way back, below): after the same stop,
  `rollback --restore` installs the earlier units and then fails at its restore, which needs a
  running database (`start songhealth-db.service first`), with exit 3. Run
  `systemctl --user start songhealth-db.service`, which now starts the earlier image, and
  `rollback --restore` again. It restores the update's set, taken under the earlier PostgreSQL
  before the database moved, and what was written after that set is lost. 1.2.5 applies no
  migration.

**The way back has a condition** (Product Owner, #665 comment 8022911913, item 6). PostgreSQL 18.7
sets a column option, `pg_attver`, on each column it creates: a new table, an added column, and so
every table of a restore that runs under it. Its notes do not name it. PostgreSQL 18.6 still runs on
such data, but a dump it takes there writes the option, and 18.6 refuses to set it
(`ERROR:  unrecognized parameter "pg_attver"`): a Recovery Set taken under 18.6 from then on
restores under 18.7 alone. On PostgreSQL's pgsql-docs list a report of the same error, on 17.11
after 17.12, was answered "downgrade isn't supported" (2026-12-10, "Lost backward compatibility
for pg_dump"). So before the database goes back, the account counts those columns, while the
database runs:

```bash
podman exec -i systemd-songhealth-db sh -c 'psql -X -qtA -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
select count(*) filter (where a.attoptions::text like '%pg_attver%') || ' of ' || count(*)
from pg_attribute a join pg_class c on c.oid = a.attrelid
where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0
SQL
```

A schema that a failed restore emptied reads `0 of 0`: that is no count, and the last case below
is its way out. Run the count once before the update as well: the update's set restores under
18.6 only where it read `0 of` then.

- **`0 of` the columns: the database can go back.**
  - _With the image alone:_ the rollback, which installs the earlier Release's units, the
    database's among them, and like the update starts the application alone. Once it has ended
    `done`, run step 2's block again: PostgreSQL then starts on the earlier image, which the host
    still holds, since no step removes a database's image. Run so with both units running at
    its start (#674).
  - _With data:_ the restore has to run under the earlier PostgreSQL, so both units are stopped
    first, as in "When it goes wrong": `rollback --restore` ends at its restore with exit 3,
    `systemctl --user start songhealth-db.service` starts the earlier image, and
    `rollback --restore` again restores the update's set there. A `rollback --restore` while the
    later PostgreSQL runs restores under it, between the rollback's install and its start, and
    marks every column: not when the database is to go back.
- **Any other count: the image alone does not go back.** 18.6 would run, and each Recovery Set
  taken under it would fail to restore there. A restore, a migration or a content model update
  that ran under 18.7 leaves such columns. The database stays on the later image, and the fault is
  fixed forward, by a later Release. The earlier application can still come back by a rollback,
  and 1.2.4 ran on 18.7 in the rehearsal; but the rollback installs the earlier database unit,
  which the next start of `songhealth-db.service` would use. Before that rollback, read the name
  of the update's set, `preUpdateSet` in `~/.local/state/songhealth/deployment.json`: a rollback
  that ends `done` clears it, and the last way back below restores that set. After the rollback,
  put the later unit back, from the commit the later Release's record,
  `~/releases/<version>/record.json`, names as `deploymentConfigCommit` (§7.7):

  ```bash
  export XDG_RUNTIME_DIR=/run/user/$(id -u)
  git -C ~/songhealth-deployment show <commit>:deploy/quadlet/songhealth-db.container \
    > ~/.config/containers/systemd/songhealth-db.container
  systemctl --user daemon-reload
  grep '^Image=' ~/.config/containers/systemd/songhealth-db.container    # the later image
  ```

  The block ran so after a rollback, and its last line printed the later image (#674). A
  `<commit>` that git does not hold leaves the unit's file empty: git prints `fatal:`, the last
  line prints nothing, and `songhealth-db.service` reads `not-found` while the database goes on
  running. Run the block again with the Release's commit (#674).

  The last way back, where the later image cannot serve at all, is the rollback with data in
  "_With data_"'s order, both units stopped first (Product Owner, #665 comment 8023583053,
  item 8). The update's set was taken under 18.6 before the database moved, from data that read
  `0 of`, so it restores under 18.6 whatever the data holds now; what was written after it is
  lost. Run so over data that read `904 of 904` (#674).

  A Release goes back once ("The rollback" below): after the earlier application's rollback has
  ended `done`, `rollback --restore` is refused, and the last way back is by hand. With the
  earlier unit installed (the block above with the earlier Release's commit, where the later unit
  was put back), run step 2's block, which starts the database on the earlier image, and restore
  the update's set there by §7.6's command. The record no longer names that set, and the journal
  of the unit the update ran in holds no line that names it (#674). Where its name was not read
  before the rollback, it is the newest set taken while the earlier application's image was
  served, as long as no set has been taken since the rollback:

  ```bash
  image=$(sed -n 's/^Image=//p' ~/.config/containers/systemd/songhealth-app.container)
  grep -l "\"serves\": \"$image\"" ~/recovery-sets/*/manifest.json | tail -1
  ```

  A set taken since the rollback serves that image too. Without `| tail -1` the second line lists
  them all, and the update's set is the newest one named before the `time` the record gives the
  rollback. No run had a set taken since its rollback.
- **A restore that fails with that error** is of a set taken under 18.6 from data that holds such
  columns, and `rollback --restore` under 18.6 fails so each time. It leaves the application stopped
  and the database partial. Put the later unit back by the block above,
  `systemctl --user stop songhealth-db.service`, `systemctl --user start songhealth-db.service`,
  and run `rollback --restore` again: its restore then runs under 18.7. Its install puts the earlier
  unit back once more and every column then holds the option, so the count is not 0: put the
  later unit back again by the same block.

**Run on the rehearsal machine** (#665, 2026-12-24) with Release 1.2.4 running, Podman 5.7.0, and
the database's unit copied by hand from `49a3b14` in place of an update's install: a trial before
the Release, whose own rehearsal is below. What ran:
- the pull took 21 s and read back the pinned digest;
- with the new unit installed and nothing restarted, the container stayed on 18.6;
- step 2's block took the database to 18.7 twice, with 70.2 s and 56.5 s from the stop to the end
  of the application's start, and back to 18.6 once on the same data, with 35.2 s. The
  application's port answered other than 200 for 64.8 s, 45.6 s and 31.3 s of those;
- after each both units read `active`, the site answered 200, PostgreSQL's log read
  "database system was shut down" with no recovery, and no database's collation version differed
  from the image's. `stack-check --public 127.0.0.1` passed its 36 checks after the first move to
  18.7, after the move back, and after the last step below;
- the watch's checks at 01:43:05Z and 01:48:02Z, the second inside the application's start, found
  the application's readiness and the database's checks ok. None fell between a stop and the
  beginning of the application's start, which lasted 7.4 s, 9.8 s and 10.6 s, against 0.7 to
  1.7 s for an update ("When" above), so this trial did not show the watch's message for that
  gap;
- a Recovery Set taken under 18.6 was restored under 18.7 (§7.6), and its integrity check passed.
  That restore marked every column of the machine's data, which the trial did not look for;
- with both units stopped and the earlier unit put back, `systemctl --user start
  songhealth-app.service` alone started the database on 18.6 and then the application.

**Release 1.2.5 on the rehearsal machine** (#665, 2026-12-24; the machine at 3,072 MB, Podman
5.7.0), by this part as written:
- step 1's block pulled the image in 24.4 s while 18.6 ran;
- the update ended `done` with both units' files installed, and the database still reported 18.6.
  Step 2's block ran seven times, five to 18.7 and two back to 18.6: 7.9 to 14.8 s from the stop to
  the beginning of the application's start and 32.4 to 112.2 s to its end, the two over 100 s
  while other work loaded the workstation. Each time PostgreSQL's log read "database system was
  shut down", no collation version differed, and `stack-check --public 127.0.0.1` passed its 36
  checks;
- "When it goes wrong", first case: with both units stopped, the rollback of the image alone ended
  `done`, and its start of the application brought the database up on 18.6;
- second case, which is the way back with data: `rollback --restore` with the database down ended
  with exit 3 and "start songhealth-db.service first"; after the database's start, on 18.6,
  `rollback --restore` again restored the update's set. On data with no such column its integrity
  check passed, the count read `0 of 904`, and a dump taken there wrote no line naming the option;
- on the data the trial's restore had marked, that second run failed: `pg_restore` ended with
  `unrecognized parameter "pg_attver"`, the application stopped and the database partial. The
  18.7 unit put back by hand, the database started on it and `rollback --restore` run again
  passed; the count then read `904 of 904`, and 1.2.4 on 18.7 passed the stack check. Before
  it, on the emptied schema, the count read `0 of 0`;
- over that data, with the database back on 18.6, a set taken before the trial was restored by
  §7.6's command: its integrity check passed and the count read `0 of 904`;
- a `rollback --restore` while 18.7 ran restored the update's set, taken under 18.6, and passed;
- the lifecycle harness passed there on 18.7, with exit 0 and its 42 stages (§7.8);
- the watch: no check fell between a block's stop and the beginning of its application's start,
  so this run did not show its message for that gap. One fell inside the application's start and read
  ok, which is how a starting application counts (§7.11). While the application stood stopped
  for a rollback with data it announced "the application's readiness failing", then "ok again".

**Release 1.2.5 on the Production host** (#665, 2026-12-24; an agent under ADR 0012, after the
Operator approved each call), by this part as written:
- the count read `0 of 906` under 18.6 before the update, whose set was taken there;
- step 1's block pulled the image in 17.3 s while 18.6 ran, and read back the pinned digest;
- step 2's block ran once: 7.6 s from the stop to the beginning of the application's start and
  43.8 s to its end. PostgreSQL then reported 18.7 on the pinned digest, its log read "database
  system was shut down", no collation version differed, no index was invalid, and the count
  read `0 of 906`;
- the watch's check at 07:03:01Z, the first after it, passed all 14 of its checks. None fell in a
  stop, so this run did not show its message for that gap.

**The ways back on the rehearsal machine** (#674, 2026-12-24; the machine at 3,072 MB, Podman
5.7.0, Release 1.2.5 over 1.2.4;
[`674-database-ways-back-rehearsal.md`](../evidence/674-database-ways-back-rehearsal.md)), each as
this part writes it, with `<commit>` read from the Release's `record.json`. #665's rehearsal had
run each of them in another order, with another input or by another command. The data read
`904 of 904` at the start, after #660's restore under 18.7. After each way back the database
reported the version the installed unit pins, on its digest, the count was read, and
`stack-check --public 127.0.0.1` passed its 36 checks:
- "Any other count", the earlier application by a rollback: over data that read `904 of 904`,
  with both units running, the rollback of the image alone ended `done`. The database still
  reported 18.7 while the installed unit pinned 18.6, and the record named no set any more. The
  block that puts the later unit back printed the 18.7 image as its last line. The count read
  `904 of 904`, and step 2's block after it started the database on 18.7 again;
- that block with a commit git does not hold: git's `fatal:` line, an empty unit's file, nothing
  from the last line, `LoadState=not-found`, both units still `active` and the database still
  answering. The block again with the Release's commit left the file equal to a copy taken
  before, and the unit `loaded`;
- the last way back by hand, after that rollback: `rollback --restore` was refused with exit 1,
  "the deployment records no Release before 1.2.4", and nothing changed. The block with 1.2.4's
  commit printed the 18.6 image, and step 2's block started the database on 18.6, where the count
  still read `904 of 904`. The newest set taken while 1.2.4 was served was the one the record had
  named before the rollback. §7.6's restore of it passed its integrity check, 75.5 s from the
  application's stop to the end of its start, and the count read `0 of 904`;
- "With the image alone": over data that read `0 of 904`, with both units running, the rollback
  ended `done` and the database still reported 18.7. Step 2's block then started it on 18.6, and
  the count read `0 of 904`. The next update took its set there, under 18.6, and the rollback
  with data below restored that set there: the round trip;
- the rollback with data where the count is not 0: over data that §7.6's restore under 18.7 had
  marked (`904 of 904`), with both units stopped, `rollback --restore` ended with exit 3 and
  "start songhealth-db.service first", and its restore changed nothing. The database's start
  brought 18.6 up, and `rollback --restore` again restored the update's set there and ended
  `done`. The count read `0 of 904`;
- a database that could not be counted: over data that read `904 of 904`, with both units
  stopped, the count's block failed with podman's `no such container`. The rollback of the image
  alone ended `done`, and its start of the application brought the database up on 18.6, where
  the count read `904 of 904`. §7.6's restore of the update's set, found as above, passed, and
  the count read `0 of 904`;
- step 2's block ran seven times, five to 18.7 and two to 18.6: 8.1 to 9.8 s from the stop to the
  beginning of the application's start and 43.8 to 118.5 s to its end, one of them over 100 s;
  the workstation's load average read 15 four minutes before that one. Each time PostgreSQL's log read "database system was shut down" and no
  collation version differed;
- the watch: its check at 16:33:02Z fell between a block's stop and the beginning of the
  application's start. It read the application's readiness failing and did not judge the
  database's health, sent "the application's readiness failing", and five minutes later "ok
  again";
- a set taken under 18.7, from data that read `904 of 904`: its dump names the option on no
  line, where the dumps of the three sets taken under 18.6 from such data name it on 904. With
  1.2.5 installed and the database not yet moved, §7.6's restore of it under 18.6 passed its
  integrity check, and the count then read `0 of 904`. This part gives no way back that rests on
  it: that run is the only one;
- the machine ended on Release 1.2.5 and PostgreSQL 18.7 with `0 of 904`. The four updates of the
  run pushed out the three sets that restored under 18.7 only, and none of the seven it holds
  names the option in its dump.

**Untried as written:**
- "A restore that fails with that error", as one sequence: #665's rehearsal ran its restart of
  the database and its `rollback --restore` under 18.7 with the block's commit typed, and #674
  ran the block as written after a rollback of the image alone, not after that `rollback
  --restore`. The next restore rehearsal on Staging tries it
  ([`lifecycle.md`](lifecycle.md#the-restore-drill); Product Owner, #674 comment 8048987120).

**A Release that changes the content model** needs the step of §7.4 as well, in the same window.
`deployment.ts` does not know of it: its plan names no model change, and its record keeps none.
Before the window, the workstation runs §7.4's `--check` from a checkout at the Release's commit
against the site. It names the changes to the seed's model and changes nothing. A plugin's settings
are no part of that model, so a Release that changes them, as 1.2.0 did Office Contact's, names
that itself. The Operator's approval covers them, with any stored value they
delete. Nobody writes from before the update's `yes` until the step and its checks are done: the
write freeze of [`lifecycle.md`](lifecycle.md#a-release-that-changes-stored-data), untried so far. Once
the update has ended `done` and the sign-in check has run:

1. Take a Recovery Set under the new Release, with the night's run by hand (§7.9). The update's own
   set is the earlier Release's, for `rollback --restore`; this one is for a model update that goes
   wrong. The site stops a third time for it.
2. Read and keep each stored value the change deletes and the new model needs.
3. Run §7.4 steps 2 and 3, and enter those values again.
4. Revoke the token and remove its file. A set restored later brings back the tokens it held, so
   revoke it again after a restore of a set taken while it was valid.

1.2.0 replaced the Health Services' `latitude` and `longitude` with one field, `coordinates`, and
Office Contact's two settings with one. Until the values were entered again, the pages showed no
"เปิดแผนที่" link. On the Production host the set took 72 s, and the model update with the 16
Health Services' coordinates 11 s, by a script that wrote and published each entry through the
content API, for which the token also needs `content:write`. Office Contact's value was typed in
the Admin, since plugin settings take an `admin` token.

**A rollback after the model update**, tried on the rehearsal machine from 1.2.0 to 1.1.0:
- **The image alone** is accepted, since no migration was applied, and the content model stays the
  new one. Whether the earlier Release serves on it depends on the change, so it is tried on the
  rehearsal machine before each such Release. 1.1.0 answered 200 on the five pages read, without
  the map links, and kept the new values. The update back to 1.2.0 showed them again with no model
  step.
- **With data**, the update's set brings back the earlier model and its values, and what was
  written since the set is lost. 1.1.0 showed its map links again. An update after it needs the
  model step again, and a token made after the set is gone with the restored database, so that step
  needs a new one.

**Its record**, `~/.local/state/songhealth/deployment.json`, holds:
- the last action, `update` or `rollback`, its UTC time and its status (`started`, `done` or
  `failed`);
- the Release that is current and the previous one, each by version, image and checkout commit;
- the set taken before the update;
- `migrationsApplied`, the migrations the update's start applied, which a restore that passed sets to
  0: the set was taken before the update and holds none of them (Product Owner, #592 comment
  7794924851);
- `restoreUnfinished`, from the first Release after 1.1.0 (#592): `true` from just before a
  rollback's restore begins until it has passed, when the database may be empty or partial, and
  `false` otherwise. Where it cannot be written before the restore, the restore does not start.
  Every other end of the restore leaves it `true`: one of its questions not answered `yes`, or an
  exit status of 1, which 1.1.0's and earlier ones' restore can give after it had finished (#568).
  A later rollback that fails before
  its own restore leaves it as it was, and a rollback that ends well clears it. Where it cannot be
  written once the restore has passed, the run says so, goes on to the start, and it stays `true`.

**The rollback**, as the account, from the same checkout, in the same unit (§7.13), with the
`--setenv=` before `~/.local/bin/node` on the rehearsal machine as above:

```bash
export XDG_RUNTIME_DIR=/run/user/$(id -u)
cd ~/songhealth-deployment
# the previous image alone
systemd-run --user --pipe --wait --collect --same-dir --unit=songhealth-operator-run \
  ~/.local/bin/node scripts/deployment.ts rollback
# or: the previous image, and the update's set restored
systemd-run --user --pipe --wait --collect --same-dir --unit=songhealth-operator-run \
  ~/.local/bin/node scripts/deployment.ts rollback --restore
```

- **The image alone** when the update's start applied no migration. The data stays as it is, with
  everything written since the update. A content model update since then stays too ("A rollback
  after the model update" above).
- **With data** when the start applied a migration, or its count was not read. The previous
  image's startup gate refuses a database that holds a migration its build does not know (§6.2,
  S3), so the image alone is refused, and the refusal names `--restore` (Product Owner, #463
  comment 7252236864, decision 2; a count that was not read, comment 7253262881). The restore
  loses everything written since the set was taken, just before
  the update. That is a restore that can lose data, and it needs the Operator's approval each
  time (spec #450).
- **With data too while `restoreUnfinished` is `true`**, whatever the count: the image alone would
  start the application on an empty or partial database. It is refused, and the refusal names
  `--restore` (Product Owner, #592 comment 7794371515, decision 1). Once the restore has passed and
  the record says so (`false`, with `migrationsApplied` 0), the image alone is accepted where a later
  step fails or the record cannot be closed, whatever the update had applied: the site may be in use,
  and a second restore would lose what was written. A rollback that did not end well and
  whose record lacks the fact, as 1.1.0's and earlier ones' do, is refused the same way; an update's
  record without it is read as `false` (decision 2).

Before it asks, it refuses, with exit 1 and nothing changed:
- no record of a deployment, or one it cannot read;
- a record with no Release to go back to (a rollback goes back once);
- an installed unit that pins neither image the record names, which means it was changed by hand;
- an installed unit that is there and cannot be read, units of the previous commit that git cannot
  list or read, or a `songhealth-app.env` that does not open, as before an update (#585);
- a machine that has the Internal Test CA's file while `NODE_EXTRA_CA_CERTS` does not name it, or
  that file there and not readable, as before an update (#534);
- a previous image that is no longer in the host's storage (load its archive first, §4.7 step 3), or
  a podman that cannot say whether it is, which loading the archive does not mend (#586);
- a checkout with uncommitted changes, or without the previous commit;
- a checkout that git cannot read, as before an update: the rollback waits until it is repaired
  (#586);
- a record whose previous commit is empty, which an update before #586 could write when git failed:
  it names no commit to go back to (#586);
- the night's run running, or less than 30 minutes away, or a `systemctl` that cannot say whether it
  runs (#586);
- the image alone after a migration, or while the last rollback's restore has not passed or the
  record does not say (#592);
- with data: the record names no set, or the set is no longer whole in `~/recovery-sets` (seven
  are kept, so the update's set is gone seven nights later, and one night sooner for each set taken
  by hand since), or the set was taken under another
  image, or its folder or one of its three files is there and cannot be read, which is not a set
  that has gone (#585).

Before it asks, it shows:
- what runs now and what will run;
- the set it restores, when it is given `--restore`;
- each unit the install will copy, whose installed copy differs from the target commit's, and each
  timer's unit that stays uninstalled;
- the site file, when it changes between the two commits;
- the stop.

Its steps are approve, stop, checkout (back to the commit the update moved it from), install,
start, ready and site. With data, the restore comes between the install and the start:
`recovery-set.ts restore production ~/recovery-sets/<set>` (§7.6), run from that checkout. It
admits the set only while the installed unit pins the image the set was taken with. It asks its own
two `yes`, and it ends with the integrity check. It runs inside the rollback's unit and needs none
of its own.

The rollback records its start as `started` once the `yes` is typed, before anything changes. One
that ends well makes the previous Release current, and leaves none to go back to. One that fails is
recorded `failed`, and it can be tried again, with data, or alone where the record allows it (above). A command that fails after the stop
names its way back, `node scripts/deployment.ts rollback`, with `--restore` wherever its record has
the image alone refused, and so does an update refused after a run that did not end well (#592,
comment 7794371515, decision 3): run it in the form above.

**The commands of 1.1.0 and earlier ones** do not know `restoreUnfinished`: one already in the record
stays as it was, whatever their restore did, and they always name the plain `rollback`. After a
rollback with data of theirs that did not end well, run **only `rollback --restore` again**, never
`rollback` alone, whichever Release's command runs next: they accept it when the record counts no
migration, and start the application on an empty or half restored database (#569, with stand-ins).

**When `--restore` is refused because the set has gone** from `~/recovery-sets`, bring that set back
from the copy off the host, which keeps 30 daily and 12 monthly sets (§7.9 "Off the host"), then run
`rollback --restore` again (untried):

1. Read the set's name: `preUpdateSet` in `~/.local/state/songhealth/deployment.json`.
2. The Operator brings it back as §7.10 step 5 does, into `~/recovery-fetched/<set>`. That step's
   last comparison, with the set on the host, has nothing to compare with here: the restore checks
   each archive against the set's manifest before its reset (§7.6). Where the copy no longer holds
   the set either, this command cannot go back with data.
3. As the account, move it among the finished sets. A folder of that name that is still there is not
   whole, and goes aside first (`mv ~/recovery-sets/<set> ~/recovery-fetched/<set>-not-whole`).

   ```bash
   test ! -e ~/recovery-sets/<set> &&
     mv ~/recovery-fetched/<set> ~/recovery-sets/<set>
   ls -l ~/recovery-sets/<set>      # database.dump, manifest.json and media.tar
   ```
4. Run `rollback --restore` in the form above before 02:30 Asia/Bangkok. The set is the oldest there,
   so the next night that keeps its own set removes it again (§7.9 step 6); a night refuses, and
   removes none, while the application is stopped.

**What a rollback leaves.** After one that did not end well, an update is refused until one ends
well. The rollback removes no image: the next update removes the older one. A unit that the later Release added and the
earlier one lacks stays installed. Untried: rc.2, rc.3, 1.0.1, 1.1.0, 1.2.0, 1.2.1, 1.2.2, 1.2.3, 1.2.4 and 1.2.5 add no unit (#463, #470, #516), and no ticket
yet tries it.

**When a start fails**, the way back is the rollback. A start that fails part-way can leave the
rootless network's leftovers behind: a reference count on its namespace, and a `pasta` process
still running (#456). The next start may meet them, and a reboot of the host clears them.

**When the lifecycle harness must run again.** "The T016 harness runs again whenever a change
touches what its lifecycle, persistence or recovery criteria cover, whatever the changed files are
called" (spec #450 "Releases"). What it covers are the stages of
[`tests/operations/verify-foundation.sh`](../../tests/operations/verify-foundation.sh):
- the Quadlet units, and the containers, network and volumes they resolve to;
- the application unit's startup gate and readiness;
- the private network, and the database port left unpublished;
- the volumes' mounts;
- the start, stop, restart and recreation of both units, with the data kept;
- the refusal when the media volume is missing.

The image's own code can change what these stages cover, as a graceful stop (#67) or an
upgrade of EmDash does. So **every Release runs it again**, except a Release that changes only
what the site shows (Product Owner, #463 comment 7252743546):
- the pages, components, layouts and styles (`src/pages`, `src/components`, `src/layouts`,
  `src/styles`);
- their static files (`src/assets`);
- the seed content (`seed/`).

Any other change runs it again, whatever its file is called. Examples:
- the dependencies (EmDash, Astro, the PostgreSQL driver);
- `deploy/Containerfile`;
- the startup gate (`tests/operations/verify-startup.sh`) and readiness
  (`scripts/verify-readiness.mjs`);
- the stop path;
- `deploy/quadlet/`;
- the database image's pin;
- the media store's guard (§5.3, §6.1);
- the host's Podman, systemd or kernel, which is no Release, but the same rule holds.

It runs on the rehearsal machine before production (Product Owner, #463 comment 7252463337). The
Release is first deployed there by this section. Then the harness runs there on its validation
state (§7.8) and passes. Only then is the Release deployed on the Production host. A run there is
a rehearsal, and writes no T022 evidence. The rehearsal machine is kept after Feature 016, shut
down when not in use (Product Owner, #464 comment 7264314652).

### 7.13 The unit an update, a rollback and a restore run in

A terminal session that closes (a dropped SSH connection, a closed window) ends the command it runs
at once, with the tools that command started. An update or a rollback ended so after its stop, or a
restore after its reset, leaves the runtime partial. So the Operator runs each of them on the
Production host as a transient user unit, which belongs to the account's user manager and not to the
terminal (Product Owner, #569, "Agent Brief", decision 1). §7.6, §7.10 step 8, §7.12 and
`wordpress-cutover.md` "Rollback" give their commands in this form, and so does the refusal of
`scripts/deployment/plan.ts` `testCaRefusals`. This section owns the form, so a change to it is made
in each of them:

```bash
export XDG_RUNTIME_DIR=/run/user/$(id -u)
cd <the checkout the command runs from>
systemd-run --user --pipe --wait --collect --same-dir --unit=songhealth-operator-run \
  ~/.local/bin/node scripts/<the command and its arguments>
```

- `--pipe` gives the unit the terminal's input and output: each `yes` is typed as before, and the
  command's lines appear as before.
- `--wait` keeps the prompt until the command ends, then prints how it ended. The command's exit
  status is `systemd-run`'s own (`echo $?`).
- `--same-dir` starts it in the folder the `cd` chose. Of the shell's variables the unit has none:
  one that the command needs is given as `--setenv=<name>=<value>` before `~/.local/bin/node`.
- `--unit=` is one name for all three, so a second run is refused while one still runs:
  `Failed to start transient service unit: Unit songhealth-operator-run.service was already loaded or has a fragment file.`
  With `--collect` a run that failed frees the name for the next.

**Ctrl-C does not stop the run.** It ends `systemd-run` alone: the prompt comes back, and the
command goes on and still writes to the terminal. To stop the command itself:

```bash
systemctl --user stop songhealth-operator-run.service
```

To refuse at a question, type `no`. After Ctrl-C there, the command still waits, and it and the
shell each take some of what is typed next: stop the unit from another connection.

What stopping the unit leaves:

- **Before a command's first `yes`:** nothing that runs has changed. A restore stopped before its end
  leaves its copy of the dump in the database's container. This removes it (untried):

  ```bash
  podman exec systemd-songhealth-db sh -c 'rm -f /tmp/songhealth-restore-*.dump'
  ```

- **After an update's or a rollback's stop, or after a restore's reset:** a partial runtime, as a
  closed terminal does outside the unit. Step 3 below says what to do.
- **Between an update's `yes` and its stop:** perhaps the loaded image. The night's run that the
  update starts by hand is a service of its own and is expected to go on (untried). The record tells
  the rest, as in step 3.

A stopped run is not a finished one, though `systemd-run`, where it still waits, prints
`Finished with result: success` for it and exits 0.

**After a lost connection**, connect again as the account, start nothing, and go in this order:

1. **Does it still run?**

   ```bash
   export XDG_RUNTIME_DIR=/run/user/$(id -u)
   systemctl --user is-active songhealth-operator-run.service
   systemctl --user status songhealth-operator-run.service --no-pager -n0
   ```

   `active`: it runs; wait, and ask again until it says `inactive`. A connection lost at a question
   ends the command there, as an answer that is not `yes`. While the host has not noticed the loss,
   though, the command still waits for that answer, and nobody can give it: `status` then lists Node
   alone, with no tool such as `podman` beside it, and the same a minute later. Stop the unit, as
   above.
2. **How did it end?**

   ```bash
   journalctl --user -u songhealth-operator-run.service -t systemd -n 10 --no-pager
   ```

   Read the lines after the last `Started`, which names the command:

   - `code=exited, status=<n>`: the command's exit status, as §7.6 or §7.12 gives it (systemd adds a
     name of its own to the number, such as `3/NOTIMPLEMENTED`);
   - `code=killed`, or `Stopped`: the command did not finish;
   - none of these: an exit status of 0, which leaves no line that says so, unless the host has
     restarted since `Started` (`uptime -s`). Then the run may have been cut short: run
     `systemctl --user stop songhealth-app.service` first, since the application may start at boot
     (§4.6), then go on (untried).

   The command's own lines went to the lost terminal and are not in the journal. Without
   `-t systemd`, Podman's events fill the answer.
3. **What to do**, by what the runtime shows and not by the journal alone.

   **A restore:** the application stays stopped until the integrity check has passed. The new shell
   has no `$SET`; the `Started` line names the set's folder:

   ```bash
   cd <the checkout the restore ran from, such as ~/songhealth-checkout>
   ~/.local/bin/node scripts/recovery-set.ts check production <the set's folder>
   ```

   `PASS`: the restore is complete; `systemctl --user start songhealth-app.service`. Anything else:
   keep the application stopped and run the restore again, which replaces the same data from the same
   set.

   **An update or a rollback:** read the record (§7.12 "Its record"),
   `cat ~/.local/state/songhealth/deployment.json`. Its `action` and `time` (UTC, the run's start)
   say whether it is this run's:

   | The record | What to do |
   |---|---|
   | an earlier run's, or no file | the run ended before its stop, and nothing that runs changed: run it again |
   | this run's, `done` | it ended well; after an update's exit status 4, an older image is left to remove (§7.12) |
   | this run's, `failed` | `rollback` (§7.12): where it must be with data, the command refuses and names `--restore`. With the commands of 1.1.0 or an earlier Release, when the `Started` line ends in `rollback --restore`: `rollback --restore`, never `rollback` alone |
   | this run's, `started`, the unit `inactive` | the run did not close its record. Make the three checks below. When all three hold, the Release runs: leave it, and roll back only before the next update, which refuses until then; where its `restoreUnfinished` is `true`, or missing after a rollback, or its `migrationsApplied` is not 0, that rollback is with data (§7.12) and loses everything written since the set was taken, so the sooner it runs the less it loses. Otherwise do as for `failed` |

   The three checks, when the host has not restarted since: the installed unit pins the image the run
   was to start, readiness reports `ready`, and the site opens in a browser.

   ```bash
   grep ^Image= ~/.config/containers/systemd/songhealth-app.container
   podman exec systemd-songhealth-app node scripts/verify-readiness.mjs
   ```

**A Release up to 1.1.0.** Its commands do not yet hold their exit status when their output is lost
(#566, #568), and a closed terminal loses it. In the unit they go on, but end with 1, which then does
not mean that nothing changed. A restore that finished is told by its `check` alone. An update or a
rollback of the image alone does its work and leaves its record `started`, and an update leaves the
older images: the table's last row. A rollback with data ends `failed` with the application stopped,
even when its restore had finished, also from a later Release back to one of these, whose restore it
runs (§7.12).

**Seen on the rehearsal machine** (#569, 2026-12-17; Ubuntu 26.04.1 LTS, systemd 259, Podman 5.7.0,
Node 26.13.0, 1.1.0 installed, the commands of `b95d9b5` from a checkout of their own): §7.6's
restore of a fresh set (82 tables, 246 media files, about 1 GB), typed into an SSH session with both
`yes`. The SSH client was killed as the restore said that it was resetting the schema. The unit was
`active` over a new connection, a second run was refused, and the restore ended about 9 s after the
cut. The steps above then showed `inactive`, no failure in the journal, and a `check` that passed
with the application still stopped; started, it reported ready. The three exit statuses 0, 1 and 3,
a stopped unit and `--setenv=` were read there with a command that did nothing else.

**Seen on the workstation alone** (systemd 262, the real commands with stand-ins for `podman` and
`systemctl`, on a pseudo-terminal):

| Command | Terminal closed at | Unit stopped at | Ctrl-C |
|---|---|---|---|
| update | its question, set, stop, start (1.1.0's: set, stop, start) | its start | its set, its question |
| rollback | its stop (1.1.0's too) | its stop | not tried |
| rollback with data | its stop (1.1.0's too) | not tried | not tried |
| restore | its question, after its reset (1.1.0's too) | its question, after its reset | after its reset |

On a host, 1.2.0's updates and rollbacks ran whole in the unit with their output kept (§7.12).
**Untried:** on a host past the question, one whose output is lost; a connection that goes silent without closing; a host
that restarts during a run; a unit stopped on a host while a tool works inside the database's
container, which may go on there for a while.

### 7.14 Pausing the e-GP importer (Feature 020)

The e-GP importer (`10` §22) asks e-GP for the office's procurement notices by itself. Each
Sunday at 19:00 Asia/Bangkok it starts a run over the 180 days that end that day, and staff
ask for a run by hand on the Admin page "ประกาศจาก e-GP" (`05` §3.3). One switch stops both
(#685; spec #680 "Runs"; #685 comment 8079100629). It is a setting in the Admin, so on
Production it is the Administrator's step, and an agent turns it there only as ADR 0012 says.

**Where.** The importer's settings form in the Admin,
`/_emdash/admin/plugins-manager/songhealth-egp-importer/settings`: the switch "หยุดดึงจาก e-GP
ชั่วคราว", then Save Settings ("บันทึกการตั้งค่า"). Only an Administrator opens or saves that form. The page
"ประกาศจาก e-GP" then says which state the importer is in: paused, it shows the notice
"หยุดดึงชั่วคราว" and the state "หยุดไว้".

**A new installation starts paused.** The switch reads on until an Administrator first turns
it off and saves, so a Release that brings the importer to a machine asks e-GP nothing. The
switch is site data, in the database: a restore brings it back as the Recovery Set held it.

**What pausing does**, within a minute of the save (ten minutes, when the application stopped
in the middle of one of the importer's calls: EmDash takes such a call up again only then, and
nothing is asked of e-GP meanwhile):

- no weekly run starts, and a Sunday that passed while paused is not made up later;
- a fetch by hand is refused, with a message that says the importer is paused;
- a run that is under way, or one that waits (for 17:05, or after a failure), is dropped once
  the request it has sent has ended. A dropped run does not go on when the switch is turned
  off: the page keeps it as the last run, in the state "ยกเลิกเมื่อหยุดการดึง", with what it had
  done. Pausing is the one way to end a run before it finishes. A switch turned on and off
  again inside one minute may drop nothing.

**What pausing leaves:**

- every e-GP Announcement stays on the site as it is, published or Hidden, with what a
  dropped run had already written;
- the Hidden switch of an Announcement works (`05` §3.2);
- the import path takes the notices an Administrator hands it and publishes them, as the
  history is before the switch-on (spec #680 "The history, and the switch-on"): pausing stops
  only what asks e-GP;
- the notices the importer has read, and the account of its last run.

**Turning it off.** Save the form with the switch off, then open the page "ประกาศจาก e-GP". The
weekly run is in the site's schedule only once that page has been opened on the machine, and
its line "รอบประจำสัปดาห์ถัดไป", with the day and time of the next weekly run, is the sign that it
is. The page takes a fetch by hand again. Nothing
starts by itself before that Sunday: the days of a dropped run are asked for by hand, 31 at
a time, or left to the next weekly run when they are among its 180.

**The first time,** on Production, turning it off is one step of a larger procedure,
[`egp-switch-on.md`](egp-switch-on.md): the history goes in and the 20 old procurement
Announcements leave the site before it.

**The alert.** Songhealth's watch sends one message when 14 days have passed without a finished
run, paused or not, and one when a run finishes again; before the switch is first turned off it
sends none (§7.11 "the e-GP importer's runs", which says what to do on it). A run that a pause
dropped is not a finished one. Pausing for longer than that therefore raises the message, once.

**The weekly run.** The site sets its schedule itself, the first time someone opens the
page after the importer reached the machine, and the page shows the next time whenever the
importer is not paused. It is not started while another run is unfinished: that week's run
is left out. When the application was down at Sunday 19:00, the run starts within a minute
of its return, and makes its first request at 17:05 when that is in the hours the feed is
closed. A weekly run makes 1,620 requests for the feed, and one more for each notice
it finds. At the pace of #684's fetch by hand on the development runtime, 27 requests and 3
pages in about 3 minutes, that is about three hours (spec #680 "Runs" counted two and a half
at the prototype's pace): from 19:00 it ends the same night when nothing goes wrong, and a run that did not goes on at 17:05 the next day. It
rewrites every e-GP Announcement of its 180 days, and EmDash prunes each to its 50 newest
revisions, some entries at a time.

## 8. Readiness interpretation

### 8.1 What each observable signal proves — and does not

| Observable | Proves | Does **not** prove |
|---|---|---|
| Public SSR page at the proxy origin (`GET /` serves the marker `<meta name="songhealth-foundation" content="public-runtime">`) | the application serves its minimum public verification behavior | any operational readiness — the SSR page can render while the database or media dependency is broken |
| `songhealth-db.service` active (`pg_isready` health + `Notify=healthy`) | the final PostgreSQL server accepts connections | completed provisioning (the intended database/user identity), nor application readiness |
| Completed Phase A with final-server identity verification (§5.1) | the intended database and bootstrap identity exist | that the application role is provisioned, or that the platform is ready |
| Application-role/schema prerequisites + T013 gate passed (journal `[S1..S6] PASS`) | database/migration compatibility and media writeability for this exact build | that the platform is *still* ready later — these gates run at startup |
| `songhealth-app.service` active (`Notify=healthy`) | the startup gates passed and the aggregate readiness helper passed when the startup notification fired | continued readiness — dependencies can fail later |
| Container health status / on-demand readiness helper (§8.2) | the current aggregate ready/not-ready state across runtime, database, and media-mount dependencies | migration state (startup-only evidence) — and it deliberately never mutates anything |
| Skipped unit (`ExecCondition`, §8.3) | a required input or store prerequisite failed; no container was created | a crash or failed exit — the start job completed normally |
| STARTUP REFUSAL naming media (§8.4) | the current start attempt refused because the persistent media attachment is absent | a readiness-helper result; restoration and full re-verification remain mandatory |

### 8.2 Recurring readiness is private and non-mutating

The recurring readiness mechanism is the accepted T012 helper
([`scripts/verify-readiness.mjs`](../../scripts/verify-readiness.mjs)), wired verbatim as the
application container's health command (`HealthCmd`, 10 s interval, 15 s timeout, 3 retries,
300 s start period; the helper self-terminates within its own 8 s bound) and callable on demand:

```bash
podman exec systemd-songhealth-app node scripts/verify-readiness.mjs
podman healthcheck run systemd-songhealth-app
podman inspect --format '{{.State.Health.Status}}' systemd-songhealth-app   # last status only
```

It runs inside the container — a private boundary with **no public endpoint** — consumes only
the container's configured environment, and checks, each within its own bound: the loopback `/`
SSR marker, bounded PostgreSQL connectivity through the `PG*` inputs, and `./media`
presence/readability. It prints only a `ready`/`not-ready` token, an ISO-8601 timestamp, and at
most a safe field or dependency name, exiting 0 only when ready. It **never mutates anything**:
no migration status/apply/check and no media write — those are the startup-only gates of §6.2 —
and it never creates a missing media mount. A `not-ready` result names the failed dependency
(database, media, runtime) or missing field; fix the cause, never the output. (The `--format`
inspection above is safe; unformatted `podman inspect` includes the container `Env` and can
disclose `PGPASSWORD` — §4.3.)

### 8.3 Skipped units — `ExecCondition` refusal semantics

When a required input is missing/empty, `PORT` disagrees with the committed publication, or the
existing-store guard refuses the persistent store, the unit's `ExecCondition` exits in the
1–254 range: systemd treats the unit as **skipped, not failed** — the start job completes
normally (`JOB_DONE`), the unit stays inactive with `Result=exec-condition`, and it is not
restarted. No container is created, the native image entrypoint never runs, no secret is read,
and the healthy notification cannot fire. The observables are the inactive state, the result
property, and the journal diagnostic:

```bash
systemctl --user status songhealth-db.service
systemctl --user show songhealth-db.service -p Result
journalctl --user -u songhealth-db.service -e
```

Diagnostics name the field, condition, or failed store classification only — never values or
credentials. A skipped database unit does not by itself reject the application unit's start job
(§4.2); the application-side prerequisites and gate are the fail-closed boundary there. Unit
inactivity, application startup refusal, and healthy/ready acceptance are three distinct
notions — do not collapse them when reading a partially-started deployment.

### 8.4 STARTUP REFUSAL (missing media attachment)

When the application container cannot start because the required persistent media attachment is
absent — so the readiness helper cannot execute at all — the invocation-scoped,
media-specific **startup refusal** emitted by the application unit's first startup step
(`… required persistent media volume songhealth-media is not attached at /app/media … refusing
to start`) is the accepted operational **not-ready** evidence class for that scenario. It is a
refusal record in the journal of the current attempted start, **never** reported as a
readiness-helper result. Its limits are part of the contract: it is valid only for the current
start attempt with the attachment omission verified from the generated unit's actual execution
definition; generic failures, stale logs, and simple unreachability do not qualify; the
application never reached healthy/ready; the original media volume must remain intact; and
restoring the attachment plus subsequent startup/readiness/data/media integrity verification all
remain mandatory. (A genuine helper `not-ready` result naming media from a running container
remains the other accepted evidence class.)

## 9. Private database boundary

PostgreSQL publishes **no host port in any form** — no `PublishPort`, `ExposeHostPort`, or other
host binding exists in the database unit, not even on loopback. It is reachable only as
`systemd-songhealth-db` on the private `songhealth` network, by the application (and by
operator `podman exec` into the containers). The application port is the sole publication in the
whole deployment, and its host side binds `127.0.0.1` only. Confirm the boundary when auditing:

```bash
podman port systemd-songhealth-db                 # expected: no output (nothing published)
podman container inspect --format '{{.HostConfig.PortBindings}}' systemd-songhealth-db   # expected: empty map
```

(Again: prefer `--format` extraction — unformatted `podman inspect` of the application container
carries `PGPASSWORD` in its `Env`.) The T016 harness additionally proves the boundary from the
host side by an actual refused TCP connect to the database container's private address — runtime
evidence that belongs to T022 (§11). There is no public health/readiness endpoint anywhere in
this deployment: readiness is private (§8.2) by Product decision.

## 10. External HTTPS / reverse-proxy boundary

The deployment publishes the application on `127.0.0.1:4321` and nothing else; everything beyond
that is the **external HTTPS/reverse-proxy boundary**, which Feature 001 explicitly does not
select a product for. Feature 016 places Caddy there, at the host's level, with Songhealth's own
site configuration (`10` §3.1 item 8; [`production-host-contract.md`](production-host-contract.md)
item 1). The proxy's responsibilities at this boundary:

- terminate **HTTPS** on the public origin and forward to the application's loopback publication
  (`127.0.0.1:4321`) on the same host;
- preserve/set the forwarding headers the platform relies on, apply its request limits, and
  maintain the security boundary (the proxy is the only intended public entry point; the
  database and all operational surfaces are private);
- serve the public origin that `EMDASH_SITE_URL` must exactly equal (absolute HTTPS origin,
  matching the proxy boundary).

Songhealth's site configuration, [`deploy/caddy/songhealth.caddy`](../../deploy/caddy/songhealth.caddy),
closes #218's two findings (#458; rehearsal evidence on #218, and the Production host's record is
#466's):

- **The name.** The site answers `songhealth.moph.go.th` alone and passes that name to the
  application as a fixed `Host`, so a server-side request is never built from a name a client sent.
  The host closes every other name (`production-host-contract.md` item 1).
- **`/_image`.** Production pages never ask for a rendition (ADR 0003), and the endpoint would make
  one at any size a request names, or fetch what the request points at. The proxy refuses it with
  403, in every spelling Astro routes to it. The one exception is a thumbnail the Admin asks for,
  whose `href` is one of the site's own media files: it is redirected to that original file, so no
  rendition is made and every Admin thumbnail shows the original (Product Owner, #458 comment
  7209607314). The gallery picker's selection tray has no fallback of its own, and showed broken
  thumbnails under a plain refusal.
- **The request body.** At most 51 MiB: the Admin's largest upload, 50 MiB (EmDash 1.1.0's default
  `maxUploadSize`, which `astro.config.mjs` keeps), with 1 MiB for a multipart form's framing. A
  larger body is refused with 413 and EmDash's own error shape, code `REQUEST_BODY_TOO_LARGE`,
  before it reaches the application. Under the limit, EmDash's own limits answer.
- **The body at an open address.** At most 64 KiB at EmDash's API addresses that answer without
  sign-in and take a body: `/_emdash/api/auth/`, `setup`, `oauth/` and `comments/`, and the OAuth
  consent page. They parse a body before they check who sent it, and one of 10 MiB could take all
  the application's memory (GHSA-mrhx-c7xc-m3w5, which neither zod 4.6.7 nor EmDash 1.8.0 closes;
  #607). The refusal is the same 413, and names 64 KiB.
- **An address read two ways.** Refused with 400 where one decoding leaves a letter, a digit or one
  of `-._~%` still encoded, such as `/_%2569mage`, or a dot segment, such as `/a/..%2Fb`. Caddy
  decodes an address once and cleans it; Astro decodes it until nothing changes and keeps `%2F`. So
  such an address passed the proxy's rules and then reached `/_image` or an open address (#607). A
  Thai address encoded twice still reaches the site.
- **One connection a request.** Each request reaches the application on a new loopback connection,
  which is not kept for another (`keepalive_idle_conns_per_host -1`), and the file sets no retry. On
  a connection kept for reuse, the application could answer a request before it had read the whole
  body, never read the next request there, and close the connection about 6 s later; a POST sent
  there answered the notice below (#609 comment 7901072390). `keepalive off` is no substitute: a
  refused upload of 5 MiB or more could then answer the notice (#609 comment 7904285566, with the
  rehearsal machine's counts for both).
- **The order.** The private-network snippet runs first, so a source outside the allowed network
  gets no answer of any kind, a redirect or a 413 included.
- **The notice.** While the application is stopped for the night's Recovery Set (§7.9),
  `reverse_proxy` cannot connect and raises a 502 error; the site answers it with one static Thai
  notice (`handle_errors 502`), HTTP 503, `Retry-After: 300` and `Cache-Control: no-store`, at
  every address that reaches the application. The notice needs nothing the stopped application
  serves. A response the application writes, a 502 included, never reaches the error routes
  (Caddy's `handle_errors` documentation; the rehearsal machine's `stack-check --stopped` read the
  notice on Caddy 2.11.9, #460);
  `/_image` keeps its 403 and its redirect, and a source outside still gets no answer (Product
  Owner, #460 comment 7214747287). No maintenance mode or switch is added: the notice answers
  whenever the application does not, a failed start included.

**Installing a changed site file.** The file is root's, so the Operator installs it; no Release's
update does (§7.12 "Its steps", step 6). The application keeps running. On the
rehearsal machine, where #607 ran both blocks below and a file Caddy refuses, an upload under way
through the reload ended well. With the new `songhealth.caddy` copied to the host, as the Operator,
from the folder that holds it:

```bash
sudo cmp -s songhealth.caddy <sites directory>/songhealth.caddy ||
  sudo cp -p <sites directory>/songhealth.caddy /root/songhealth.caddy.previous
sudo install -m 0644 songhealth.caddy <sites directory>/songhealth.caddy
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile && sudo systemctl reload caddy
```

`<sites directory>` is the one the host's Caddyfile imports (§4.7 step 1). Where `caddy validate`
refuses the file, nothing is reloaded and Caddy serves on with the configuration it has, as it does
where the reload itself fails (Caddy's documentation; untried). Then, or where the check below
fails, put the previous file back at once, so that no later reload or start of
Caddy reads the refused one:

```bash
sudo install -m 0644 /root/songhealth.caddy.previous <sites directory>/songhealth.caddy
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile && sudo systemctl reload caddy
```

Then, with the application running, the Deployment account runs the deployed-stack check on the host
itself, which alone sends bodies whole through the new file (B5 to B7 below; Product Owner, #630
comment 7905539232):

```bash
cd ~/songhealth-deployment
~/.local/bin/node scripts/stack-check.ts --public 127.0.0.1
```

Its last line reads `stack-check: all passed`. Where a line of the check fails, put the previous file
back as above and keep the output for the ticket that changed the file. A previous file from before
#609 fails B5 and B7 itself, and at times B6, when the check runs again: the site then serves as it did before the
installation. The checkout (§7.12 step 5) holds these cases from the first Release whose
`deploymentConfigCommit` carries #630, 1.2.2 (`415237a`). Where the run prints no line B5, move the checkout to such a
Release by that step first, and run the check again. Run so on the rehearsal machine, with `--ca /usr/local/share/songhealth-test-ca.crt` added
(#630), and on the Production host as written, after 1.2.2's update (2026-12-23, §7.12).

The next Release's update still names the file as changed, when it changed between the two Releases'
commits: compare the installed copy with that Release's before installing it again.

The deployed-stack check reads all of it through the proxy at the site's real name, on the rehearsal
machine and on the Production host alike:

```bash
node scripts/stack-check.ts --inside <address on the private network> \
  --outside <address a source outside it reaches> [--ca <the authority's certificate, when not public>] \
  [--other-site <another system's site on the same proxy>] [--stopped]
```

Since the go-live of 2026-12-05 the Production host lets every source reach the site (#450 comment
7430064962), so its check names the site's public name alone and sends no outside check
(Product Owner, #470 comment 7671351632). #470 ran it with the site's name as public DNS resolves
it, with no other option: 28 checks passed. With `--other-site` or `--stopped` it is untried on a
host; node:test holds the plan each prints.

```bash
node scripts/stack-check.ts --public <the site's public name> \
  [--other-site <another system's site on the same proxy>] [--stopped]
```

It prints one PASS or FAIL line a check and no address, and exits 1 when any check fails.

Three of its cases send request bodies whole, and only where the address it is given is the machine's
own loopback, as in the step above (#630). Each is an upload with no token, which the application
refuses with its own 403 before it has read it, so nothing is written. The proxy stops taking such a
body once the answer is out, so less than the lengths below may be sent:

- **B5:** 20 uploads of 5 MiB, and **B6:** 20 just under the 51 MiB limit. With `keepalive off` in the
  site file some of them answered the notice.
- **B7:** five times, an upload of 1 MiB and then one of 1 KiB. With the site file before #609 the
  second answered the notice.

One notice fails the case, and its line says how many tries answered it. A try whose answer was lost
because the connection was cut is counted there too, and fails the case only when fewer than half the
tries were answered. A run to any other address, a forwarded port included, sends no body and prints a
line that names the cases it left out: over a network the faults show in fewer tries, and with 10 ms
of delay added on the rehearsal machine no try showed either (#630 comment 7905539232, with the
counts). With
`--stopped` they are not sent anywhere, since every address then answers the notice.

The outside checks (P1–P6, P4 to P6 the first Administrator's setup routes,
`windows-client-runbook.md` §6 step 4a) read the access before the cutover (spec #450): once
the host lets every source reach the site, they no longer apply, and `--public` leaves them out.
Each passes on one of two signs.
The first is the site's own refusal after a TLS handshake, where the outside source reaches the
proxy, as on the rehearsal machine. The second is no answer before any handshake: the connection
timed out, was refused, was reset or was unreachable. That is the Production host's case. There
the proxy listens on no public address and the host's firewall admits the site's port only on
the private network (#466). The second proves nothing alone, since a wrong `--outside` address
gives it too, so its line names the host's own sign, which the Deployment account then reads on
the host (CODING_STANDARDS "Tests"; the Product Owner, #466 comment 7382609343):

```bash
ss -ltnH '( sport = :443 or sport = :80 )'
```

That read passes when no line shows the host's public address or a wildcard (`0.0.0.0`, `*`,
`[::]`): only the loopback and the private network's addresses. Any HTTP answer, TLS alert or
certificate from the outside address fails the check, since something answered there.

The `Host` the application
receives cannot be read from outside, since no page repeats it; the check reads that every other
name is closed (H1, H2) and that the site's name in another spelling still reaches the site (H3),
and the rehearsal machine's loopback showed the fixed name on every request that reached the
application (#458). On the rehearsal machine `--outside` is the workstation's loopback forward
(`scripts/rehearsal/vm.sh`), `--ca` the Internal Test CA's certificate and `--other-site` the
stand-in's `other-system.invalid`; `scripts/rehearsal/vm.sh stack-check [option...]` passes the
first two with the machine's tailnet address as `--inside`, read there and never printed. With `--stopped`, run while the application is stopped, it
reads the notice instead (N1–N6: the homepage, a public list, the Admin's sign-in page, an API
address, a media file and an upload) with `/_image`'s refusal and redirect (I1, R1) and the
outside's refusal (P1). The pictures themselves, in the Admin and on the public pages
at phone and desktop widths, are read by `scripts/rehearsal-pictures.ts` on the rehearsal machine
only.

Native Admin and passkey availability: the CMS administration capability is the native EmDash
Admin at `/_emdash/admin/` on the same application — no separate admin surface is deployed. The
one-time first-admin setup uses native passkey authentication, and passkeys are origin-bound
(WebAuthn ceremonies bind to the site origin), so production Admin setup and sign-in require the
external HTTPS origin to be live and correct in `EMDASH_SITE_URL`. Routine operational checking
never automates passkey login; the native sign-in/setup response is the accepted availability
signal.

No monitoring product is selected or required by this baseline: the observable operational
surface is user systemd and the containers themselves — unit state and results, the journal
(startup-gate verdicts, refusal diagnostics), container health, and the on-demand readiness
helper (§8). Feature 016 adds no monitoring stack: Songhealth's own watch reads these and
reports through the host's alert command, and the host watches the machine (`10` §17;
[`production-host-contract.md`](production-host-contract.md) items 4 and 5).

## 11. Runtime evidence status and deferred work

What is accepted **now** is the source-level deployment: T015 (US1) with full runtime evidence
on the development path, and independent static review PASS for T019 and T020 at this baseline.
T022 ran on the Production host on 2026-12-04 (#467): the T016 harness on Release 1.0.0 and the
validation state. Its stages passed: startup gates, private-network access, no published PostgreSQL
port, expected volume attachments, three lifecycle cycles, missing-attachment not-ready behavior,
and exact `tagline`/media persistence-integrity comparison. Its evidence, with the host's exact
versions, `stat`, startup and stop times and peak memory, is
[`T022-us2-production-durability.md`](../../specs/001-platform-foundation/evidence/T022-us2-production-durability.md).
It is a self-run record, which the Product Owner accepted (#467 comment 7402852229). The harness had run on the
Ubuntu rehearsal machine before (#459, §7.8): a rehearsal, which writes no T022 evidence. The T022
record shows three of this document's runtime-shaped claims on the production host: host `stat`
behavior (the database store guard's nine starts under uutils `stat`), actual startup durations
against the §6.3 ceiling (at most 45.86 s), and the isolation probes (C2, C3). Of rootless
port forwarding it shows that the loopback publication answered at every checkpoint (the
harness's reads through `127.0.0.1:4321`). Why the in-container bind must be `0.0.0.0` (§4.3)
stays as-built design recorded in the units.
Runtime-secret recovery is
`runtime-secret-recovery.md` (T023), and the Recovery Set's backup and restore are §7.6 (#221,
which replaced T024–T027). The recovery drill, T028, ran them on the Production host on
2026-12-13 (#469): its record, with the set, the integrity check's zero differences, the
runtime secrets' result per entry and 312 s from "stores gone" to "ready", is
[`T028-us3-recovery.md`](../../specs/001-platform-foundation/evidence/T028-us3-recovery.md). It
is a self-run record with one deviation (the Android passkey), which the Product Owner accepted
(#469 comment 7671212831). The drill had run on the
rehearsal machine (#461, §7.10) and in the go-live's form (#450 comment 7430064962), which wrote no
T028 evidence.

**What Feature 016 built** (spec #450). The Production host runs the Release that §4.5 names (§4.7):
1.0.0 from #466, 1.0.1 from #470, 1.1.0, Feature 018's, from #516, 1.2.0 from 2026-12-17, 1.2.1 from 2026-12-18, 1.2.2 and then 1.2.3 from 2026-12-23, 1.2.4 and then 1.2.5 from 2026-12-24 (§7.12). Since the go-live of
2026-12-05 it serves the imported content to the public under the site's
name (#450 comments 7429292308 and 7430064962; `wordpress-cutover.md`). A Recovery Set is taken every
night and kept on the host and off it (§7.9, #468), the watch sends its alerts through the host's
alert command (§7.11, #468), and updates and rollbacks follow §7.12, which #470 ran on the Production host. The deployed-stack check
names the public address alone since the go-live (§10, `--public`, #470). T030's review of T029,
T031's validation matrix and T032's evidence index are in
[`specs/001-platform-foundation/evidence/`](../../specs/001-platform-foundation/evidence/README.md)
(#470). This document claims no runtime acceptance of its own: each acceptance is the Product
Owner's, on the comment each record cites.

## Appendix A. T021 element traceability

| `tasks.md` T021 element | Section |
|---|---|
| rootless user-systemd installation | §4.1–§4.2, §4.6 |
| start/stop/restart/recreation | §7.1–§7.2 |
| private database boundary | §2, §9 |
| persistent volume handling | §4.5, §5, §6.1, §7.2 |
| readiness interpretation | §6.3, §8 |
| external HTTPS/reverse-proxy boundary without selecting a proxy product | §10 |

## Appendix B. Verified external documentation sources

Version-sensitive facts in this document were verified against current upstream documentation
(first via Context7, per the repository rules, now in
[`CLAUDE.md`](../../CLAUDE.md)), on 2026-10-11:

- **Podman / Quadlet** (docs.podman.io; the T001 evidence additionally verified the same
  capabilities against the versioned v6.1.3 release-tag man pages): rootless user-unit search
  paths including `~/.config/containers/systemd/` and the `daemon-reload` requirement after
  installing or changing Quadlet files (`podman-systemd.unit(5)`); generated service naming —
  `<name>.service` for `.container`, `<name>-network.service` for `.network`,
  `<name>-volume.service` for `.volume`, with the default `systemd-` prefixed container and
  volume names overridable by `ContainerName=`/`VolumeName=` (`podman-systemd.unit(5)`,
  `podman-volume.unit(5)`); `Notify=healthy` postponing the startup notification until the
  health check passes; generated services being transient with the generator applying the
  source `[Install]` section at generation time, and Quadlet drop-in files in
  `<name>.container.d/*.conf` (`podman-systemd.unit(5)`); the generated container service
  running `podman run … --replace --rm` and stopping with `podman rm -v -f -i <container>`
  plus an ignored-failure `ExecStopPost` repeat (v6.1.3 generator source,
  `pkg/systemd/quadlet/quadlet.go` — the basis of §7.2's native stop/start recreation).
- **systemd** (project documentation and source, via Context7): per-user manager lifetime —
  `user@.service` runs while a login session is open and terminates after the last logout
  unless lingering is enabled, in which case it starts at boot and survives logout
  (`systemd-run(1)`, logind); `systemd-run`'s `--pipe`, `--wait`, `--collect` and `--same-dir`
  (`systemd-run(1)` of systemd 262, #569, the basis of §7.13); `ExecCondition` exit status 1–254
  producing skip semantics — skipped, not failed, not restarted (`systemd.service(5)`;
  `src/core/service.c` `SERVICE_SKIP_CONDITION`); `EnvironmentFile` parsing — comments only as full lines starting
  with `#`/`;`, no inline comments; unquoted values run to end of line with surrounding
  whitespace trimmed and **every backslash escaping (and being consumed by) the following
  character**; double quotes preserve whitespace and escape only `\`, `"`, `` ` ``, `$`; single
  quotes are fully literal (`systemd.exec(5)`; the `parse_env_file` implementation and its
  parser tests, checked at v259 — the basis of §4.3's environment-file rules).

Upstream documentation explains what the technology does; the Product authorities and the
committed deployment units above remain the authority for what this deployment does.
