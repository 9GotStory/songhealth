# T022 — User Story 2 Production Durability Evidence

**Feature**: `001-platform-foundation`. **Task**: T022, the T016 lifecycle harness executed on the
production-capable verification host, which is the Production host (spec #450 "T022, T028 and the
validation fixture"). Ticket #467 of Feature 016.

**Run**: 2026-12-04 (UTC), on the Production host, as the Deployment account, against Release
1.0.0 and the validation state. Run and recorded by Claude Code. This is a self-run record, not an
independent review, and not the Product Owner's acceptance, which is separate. The procedure is
[`production-foundation.md`](../../../docs/operations/production-foundation.md) §7.8. The same
harness ran on the Ubuntu rehearsal machine before: #459 (a rehearsal,
[`docs/evidence/459-t022-rehearsal.md`](../../../docs/evidence/459-t022-rehearsal.md)) and #466's
S1. Those runs wrote no T022 evidence.

**Result: PASS.** The harness ran every stage and passed each one: P0, R1, C1 to C4, the baseline,
three cycles, C7 and C8. It exited 0 after 504.3 s.

**Class level.** The repository is public. This record names no address, account name, provider or
size of the host. The transcript beside it is whole, with one change: the account's name, in the
two lines that print the application's Quadlet path, reads `<account>`.

## The host

| What | Read on the host (2026-12-04) |
| --- | --- |
| System | Ubuntu 26.04.1 LTS, kernel 7.0.0-44-generic |
| Podman | 5.7.0 (`podman 5.7.0+ds2-3build1`) |
| systemd | 259 (`259.9-0ubuntu0.1`) |
| conmon, crun | 2.1.13 (`2.1.13+ds1-2`); 1.21 (`1.21-1ubuntu3`) |
| netavark, aardvark-dns | 1.16.1 (`1.16.1-3.1`); 1.16.0 (`1.16.0-3`) |
| passt (pasta), catatonit | `0.0~git20260120.386b5f5-1`; 0.2.1 (`0.2.1-2build1`) |
| `stat` | `/usr/bin/stat`, uutils coreutils 0.10.0 (`rust-coreutils 0.10.0-1ubuntu2~26.04.1`); GNU's `coreutils 9.5-1ubuntu2+0.0.0~ubuntu25` is installed beside it |
| `sha256sum`, `timeout`, `mktemp` | uutils coreutils 0.10.0 |
| Node | v26.13.0 under the account's `~/.local/opt` (`install-node.sh`, no npm) |
| curl | 8.18.0 (`8.18.0-1ubuntu2.8`) |
| git | not installed |
| PostgreSQL image | `docker.io/library/postgres@sha256:fc973eb97c9fd04bfa1840e0f510719a584ccb3be8debfe6a4144637a9dfe8cf` (18.6) |

The transcript's own line reads `node v26.13.0, podman 5.7.0, systemd 259 (259.9-0ubuntu0.1)`.
The account's timers, read before the run, were Podman's two health checks and
`launchpadlib-cache-clean`. The nightly run and the watch are not installed yet (#468).

## The Release, the units and the tree

- **The Release:** 1.0.0. Build commit `49823ba7a413b8b3e4eed57d54da108afc83e722`, image
  `localhost/songhealth-app:1.0.0@sha256:6522bfdd1428b425f0fa3d033777381579c10a1c1e96b34b82523651fd4b7f5a`,
  deployment configuration `12bbece4c618f8154e9c653c1e6dbad393633455`, as the host's
  `~/releases/1.0.0/record.json` gives them.
- **The redacted unit.** The five Quadlet units on the host are byte-equal to `12bbece`'s
  `deploy/quadlet/`, so the application's unit text is
  [`deploy/quadlet/songhealth-app.container` at `12bbece`](https://github.com/9GotStory/songhealth/blob/12bbece4c618f8154e9c653c1e6dbad393633455/deploy/quadlet/songhealth-app.container).
  It names its variables and secrets and holds none of their values, so its redaction removes
  nothing. The units were read before the run and again after it, and were the same both times:

  | Unit | SHA-256 |
  | --- | --- |
  | `songhealth-app.container` | `cd8f87ceda0f19bb293df4a6e4301459dfa63b8aa236639be061cfc441d0b4e3` |
  | `songhealth-db.container` | `9283a73cef4d69531cd0c701d1c3548ba5b709c979fe07a5559f9423e4550bd0` |
  | `songhealth-db-data.volume` | `40fe6dd6e206f81547b58a3b9aabe61f44f70433c846ed3bface02c08541c341` |
  | `songhealth-media.volume` | `8ef18b8d14a7439051fb8e23cf4232963d80e8f5db40e023bcf06a58e4499a14` |
  | `songhealth.network` | `9572bc01e499b693e8630056e3af8abc658fe78770994dfd9215e8f43e924e46` |

  The application's one drop-in is §4.6's `10-enable.conf` (`[Install] WantedBy=default.target`,
  `f08358b7…dcfc2`). The generated `songhealth-app.service` (`systemctl --user cat`) holds no
  secret value:
  - it orders itself after `songhealth-db.service`, `songhealth-network.service` and
    `songhealth-media-volume.service`;
  - it reads its environment file by path, `%h/.config/containers/systemd/songhealth-app.env`. The
    file's values were not read;
  - it runs `podman run … --network songhealth --sdnotify=healthy -d -v songhealth-media:/app/media
    --publish 127.0.0.1:4321:4321 --env EMDASH_SITE_URL --env HOST --env PGDATABASE --env PGHOST
    --env PGPASSWORD --env PGPORT --env PGUSER --env PORT --secret songhealth-migration-database-url
    --secret songhealth-encryption-key --health-cmd "node scripts/verify-readiness.mjs" …
    localhost/songhealth-app:1.0.0@sha256:6522bfdd…7f5a`.

  It passes variables and secrets by name only. Its one path that names the account,
  `SourcePath=`, reads `/home/<account>/.config/containers/systemd/songhealth-app.container` here.
- **The tree.** The host has no `git`, so the harness ran from a `git archive` of `49823ba`
  (Product Owner, #467 comment 7400240325, answer 1):
  - the archive: `f715e4ecf97eddc01d77f00b898dac6cbc67bb4eb4d31c2657a887387e9dd26e`, 10,065,920
    bytes; `git get-tar-commit-id` reads `49823ba7a413b8b3e4eed57d54da108afc83e722`;
  - the list of its 638 files' SHA-256 was made from git's objects of `49823ba`, not from the
    archive (`91a5680b…c7fa`);
  - on the host, every extracted file matched the list, and the tree held 638 files.

  For this reason the transcript's last line reads `tested tree: unknown (git unavailable)`. The
  harness binds the tree to the running image by two files. In the tree they equal the image's:
  `package.json` `a595f2c2…9bec` and `tests/operations/verify-startup.sh` `907d8516…fcc2b`. The
  harness itself is `763ffea9be3526458d86caff2e95e904242234f055ebb57852ad7647b1ed636f`, which
  equals the integration branch's at the time of the run.
- **The self-test** does not run on the host (Product Owner, #459 comment 7213181563, item 2). It
  ran from an archive of `49823ba` on the workstation (Node v26.13.0, npm 12.2.3) and printed "all
  173 demonstration(s) passed", exit 0. That includes the committed picture and a fresh make of it,
  each against its digest (#454).

## The validation state

The Administrator made two tokens on the Admin's API Tokens page, as the plan's T1 asked (#467
comment 7400185257): the names, scopes and 7-day expiry below. The run showed each token's scopes
by what it was allowed to do. The expiry was not read.

| Token | Scopes asked | What the run showed |
| --- | --- | --- |
| "T022 validation setup (#467)" | Settings Manage, Media Write | settings write 200, media upload 201; settings read 403 (03:56:00Z) |
| "T022 harness read (#467)" | Settings Read | settings read 200 (the read-back and every harness checkpoint); settings write 403 |

The tokens reached the host as the Product Owner chose (#467 comment 7400240325, answer 2):

1. Each value went into a 0600 file on the workstation.
2. Each went to the host over SSH's standard input, into a 0600 file in a 0700 folder.
3. No value was printed or put on a command line. curl took each through a file descriptor.

Set as the Deployment account against `http://127.0.0.1:4321` at 2026-12-04T03:44:10Z:

| Step | Result |
| --- | --- |
| Tagline before | `"กระทรวงสาธารณสุข"` (48 bytes) — set before this ticket, and replaced by the next step (below) |
| The harness token's `POST /_emdash/api/settings` | HTTP 403 |
| The setup token's `POST /_emdash/api/settings`, `{"tagline": "Songhealth Feature 001 foundation validation"}` | HTTP 200 |
| The setup token's `POST /_emdash/api/media`, `tests/operations/fixtures/validation-picture.png` unchanged (SHA-256 `2c7b5116…f396`, 9,316 bytes) | HTTP 201: media id `01M8ZJE098DRM1VR073VW964W8`, key `01M8ZJE07GVCVE28H9MK32DHVB.png`, path `/_emdash/api/media/file/01M8ZJE07GVCVE28H9MK32DHVB.png`, `image/png`, 9,316 bytes |
| The tagline read back with the harness token | `"Songhealth Feature 001 foundation validation"`, 44 bytes, SHA-256 `84753035c0ee9863ab9cd4fa18bf797e6776fbf3280e606a579d827a938a4415` |
| The picture's path, without a token | HTTP 200, `image/png`, 9,316 bytes, SHA-256 `2c7b5116a8498892ccabd13a03e253fd4d55b9c0714cce51509196f0df0ef396` |

The media id is kept for T028's removal of the picture (#461's note, §7.10). The tagline the site
had before, `"กระทรวงสาธารณสุข"`, is not restored here. The real tagline is set after T028 (spec
#450's order), by #469: "The validation tagline and picture are removed, and the check reports
that no validation content and no validation media remain" (Product Owner, #461 comment
7219369742: "#469 does both").

## The run

The harness ran as the transient user unit `t016-run-467`, with §7.8's inputs:
`SONGHEALTH_APP_ORIGIN=http://127.0.0.1:4321`, the picture's path above,
`SONGHEALTH_APP_IMAGE=localhost/songhealth-app:1.0.0`, and the harness token read from its file into
`SONGHEALTH_VALIDATION_TOKEN`.

- **Times.** From 2026-12-04T03:44:28.752Z to 03:52:53.013Z: **504.3 s, exit 0**. The times are the
  run script's epoch readings (`date +%s.%N`). Its text lines came from a second reading of the
  clock and are not used. systemd counted "8min 27.361s wall clock time" for the unit, which
  includes the script's sampler and its last 3 s.
- **The transcript:**
  [`T022-us2-production-durability-transcript.txt`](T022-us2-production-durability-transcript.txt),
  96 lines (SHA-256 `26cfdb0d…c4d4`; the host's file before the mask `789a926a…b547`).
  - It holds the banner `T016 production foundation verification: PASS` and 42 stage verdicts
    `PASS` (`grep -c '^t016: \[[^]]*\] PASS'`), and no `FAIL`.
  - Its `PASS` lines name the same stages in the same order as #459's transcript.
  - Its two other lines are C7's `Job for songhealth-app.service failed …`, the refusal C7 asks
    for.
  - It holds no token or secret, and no address of the host. Its one address, `10.89.0.2`, is the
    database container's on Podman's private network.

| What T022 lists | Evidence (transcript, unless named) |
| --- | --- |
| The redacted unit | "The Release, the units and the tree" above |
| The image identity | C1: "container-form identity bound: deployed image `localhost/songhealth-app:1.0.0@sha256:6522bfdd…7f5a`; in-container gate script and package mapping byte-identical to the accepted sources". After the run, `podman ps`: `localhost/songhealth-app@sha256:6522bfdd…7f5a` |
| The build-manifest identity | the startup gate's S2 in the journal, the same in all ten gate runs: `manifest: emdash 1.1.0, 90 migrations, migration-set fingerprint 319ab15f96c2b36351ff1c748631e0c9c586914737650062d7cf69152046b69b`, `manifest sha256: 0cb53f901de78669c06c67f5ba568636e56a51a19f5eabd88f5fca1c11b22495`, "native .emdash/migrations.json emitted by the exact build; identity, checksum, and secret safety verified" |
| The migration status, apply and check | the gate in the journal, in all ten: S3 `--status` "applied=90 pending=0 unknown=0"; S4 apply with the inspected target's fingerprint, then "applied=90 pending=0 unknown=0"; S5 `emdash migrate --check` "no pending and no unknown migrations (exit 0; applies nothing)"; S6 the media probe; the banner `T013 startup acceptance gate: PASS` ten times (nine cycle starts and C7's restore). C1: the gate's six stage markers and banner in the current invocation's journal |
| Health | C1: "readiness (private, through the container boundary): songhealth readiness: ready"; readiness probed at every cycle step ("unreachable" while stopped); after the run, both containers `healthy` |
| Network | C2: both containers on the private network `songhealth`; the application reaches the database through it |
| Port | C3: no published database port; "host-boundary probe 10.89.0.2:5432 -> refused(ENETUNREACH)". After the run, `podman port`: the application `4321/tcp -> 127.0.0.1:4321`, the database none |
| Volumes | C4: `songhealth-db-data` at `/var/lib/postgresql`, `songhealth-media` at `/app/media`, named volumes. Each recreate: "named volumes retained". After the run, the same two volumes, created 2026-12-03 20:34:35 and 20:34:58 (+07), and no other |
| The three cycles | C6: in each, restart, stop, start and recreate, with readiness probed and both integrity checks at the restart, start and recreate checkpoints; "exactly three consecutive lifecycle cycles completed with 100% retention of the canonical validation state" |
| The missing attachment | C7: the media volume left out of the application's Quadlet source; the start refused (journal: "required persistent media volume songhealth-media is not attached at /app/media - refusing to start", then `Failed to start songhealth-app.service`); "evidence class: STARTUP REFUSAL (invocation-scoped, media-specific, no gate completion …)"; the source restored byte-exact (`cd8f87ce…b4e3`) and the platform ready with both integrity checks |
| The persistence comparison | the tagline's value, then its SHA-256 `84753035…4415`, at C1; then the tagline and the picture's bytes (SHA-256 `2c7b5116…f396`) at the baseline, at nine cycle checkpoints, at C7's restore and at the end: 25 lines, each `PASS`; C8 "ready, both persistent volumes retained, canonical tagline and media intact" |

After the run both units were `active`, result `success`, with no restart. The Quadlet units and
the drop-in had the SHA-256 they had before it, and one `pasta` process ran.

## The figures

Times come from the run's user journal: `Starting` to `Started`, and `Stopping` to `Stopped`
(#459's script, `lifecycle-times.mjs`, on this run's journal). The memory figures come from the
services' cgroup `memory.peak`, the machine's `MemTotal - MemAvailable` and systemd's per-invocation
`memory peak`. A sampler read them every second or so, 452 samples (#464's note on #467, comment
7264755732).

| What | On the Production host |
| --- | --- |
| The whole run | 504.3 s |
| The application's start, the database already healthy (to `Started`, which is healthy) | 34.53 to 45.86 s, ten starts: three of 34.5 to 35.3 s, seven of 45.3 to 45.9 s |
| The database's start | 1.01 to 6.60 s, nine starts: three of 1.0 to 1.1 s, six of 6.3 to 6.6 s |
| The application's stop | 0.48 to 0.56 s, ten stops |
| The database's stop | 0.48 to 0.56 s, nine stops, each ending `failed` (below) |
| The application not serving | 480.2 s of the run, in ten stretches, the longest 53.5 s |
| The application service's peak memory | 2,340.1 MiB at most (`memory.peak`); 2.1G to 2.2G for each invocation that stopped, by systemd's count; `MemoryPeak` 2,372,116,480 bytes for the invocation left running |
| The database service's peak memory | 83.2M to 87M for each invocation of the run that stopped, by systemd's count; `MemoryPeak` 94,261,248 bytes for the invocation left running |
| The whole machine, used | 2,871.5 MiB at most; 650.9 MiB at the least |
| Swap | 0 used before the run and after it; not sampled during it |

The first sample's readings belong to the invocations the run found running: the application
service's 2,297,049,088 bytes, from its start on 2026-12-03, and the database service's 144 MiB.
systemd's first figure for each unit, at the run's first stop, is the same invocation's.

**Beside the rehearsal's figures.** These come from other machines: #464's are the rehearsal
machine with 8 GB at 4 and at 2 vCPU (#464's note, `docs/evidence/464-host-sizes.md`), and #459's
the rehearsal machine as #459 ran it. They are no benchmark of the Production host.

| What | Production host (this run) | #464, 4 vCPU | #464, 2 vCPU | #459's T016 run |
| --- | --- | --- | --- | --- |
| The application's start | 34.53 to 45.86 s | 22.8 to 35.6 s | 22.6 to 35.5 s | 22.5 to 24.2 s |
| The database's start | 1.01 to 6.60 s | 5.9 to 7.0 s | 6.0 to 6.5 s | 6.0 to 6.5 s |
| The application's stop | 0.48 to 0.56 s | 0.39 to 2.32 s | 0.45 to 0.68 s | 0.36 to 0.53 s |
| The database's stop | 0.48 to 0.56 s | 0.52 to 6.42 s | 0.53 to 1.53 s | 0.51 to 0.63 s |
| The whole machine, peak used | 2,871.5 MiB | 2,978 to 3,031 MiB | 2,784 to 2,788 MiB | 3,023 MiB |
| The whole run | 504.3 s | — | — | 323.3 s |

From these cells:

- The application's starts. The host's longest, 45.86 s, is longer than any rehearsal column's
  longest (35.6 s at most). Its shortest, 34.53 s, is longer than #459's longest (24.2 s) and inside
  both of #464's ranges. Every start stayed far inside §6.3's ceiling of 3,600 s. No reading taken
  explains the two groups, about 35 s and about 45 s.
- The whole machine's peak, 2,871.5 MiB, lies between #464's 2 vCPU column (2,788 MiB at most) and
  its 4 vCPU column (2,978 MiB at the least), and below #459's 3,023 MiB.

## What the run showed

These were read on the Production host for #459's note and #466's (#467 comment 7398278357). The
Product Owner's answer stands: record it, and change no unit or safeguard (#459 comment 7213181563,
item 3).

- **The database unit ends each stop `failed`, as on the rehearsal machine.** The journal shows the
  same three lines at nine stops of nine (10:44:35, 10:45:24, 10:46:14, 10:47:08, 10:48:04,
  10:48:49, 10:49:44, 10:50:33 and 10:51:18, +07):
  - `rootless netns: kill network process: permission denied` from its `ExecStop`'s `podman rm`;
  - `Control process exited, code=exited, status=125/n/a`;
  - `Failed with result 'exit-code'`.

  The harness makes the stops itself, so the read after each stop was the sampler the approved plan
  named (#467 comment 7400185257, T5). It read `systemctl --user show songhealth-db.service -p
  ActiveState,Result` every second or so:
  - during the first stop, `deactivating/exit-code`;
  - after four others, `failed/exit-code`;
  - the remaining four were followed by the next start before a sample fell between them.

  Every next start reached `active/success`, and the unit ended the run `active`, result
  `success`. The message is the one #456 traced to AppArmor's `pasta` denial (Launchpad 2154379;
  `production-foundation.md` §4.7, "Where Ubuntu differs"); this run read the journal, not the
  kernel's audit log. No unit and no safeguard was changed.
- **At each cycle's restart step the application logs `Failed with result 'signal'` once,** as
  on the rehearsal machine: at 10:44:36, 10:47:15 and 10:49:45 (+07). The database's restart
  restarts the application through its dependency, and the harness's own restart replaces that
  start job.
- **C7's refusal:** `Main process exited, code=exited, status=1/FAILURE`, then `Failed to start
  songhealth-app.service`, the case's STARTUP REFUSAL (§8.4).
- **The database store guard** runs `/usr/bin/stat` (uutils) under `podman unshare`. It passed at
  each of the nine starts: each reached `Started`, and the journal holds no `songhealth-db:
  refusing to start` and no skipped condition.
- **C3 read `refused(ENETUNREACH)` here, where #459's run read `refused(timeout)`.** The host's
  connect to the database's private address had no route rather than no answer. The harness counts
  both as refused.

## No secret, nothing private

- No token value was printed, written in a command or put in an output. Both token files were
  removed from the host after the run, and the folder with them (03:54:21Z).
- The Product Owner revoked both tokens on the API Tokens page. The first check of the two token
  files, at 03:56:00Z, still found them accepted: the setup token answered 403, the harness token
  200. A minute later both answered 401 (03:57:02Z), and the page no longer listed them. When
  exactly the revocation reached the site, between the two checks, is not known.
- The Product Owner then deleted the two workstation files. At 04:04:59Z neither existed.
- This record and the transcript name no address, account name, provider or size of the host. The
  transcript's mask is the one stated above; nothing else in it differs from the host's file.
- The tree, its archive and list, the scripts and the run's outputs were removed from the host.
  The account's home lists the same entries as before the ticket.

## What stays, and what is not covered

- **What stays.** The validation tagline and the validation picture stay for T028 (§7.8 "After
  the run"; #469). After T028 #469 removes them, and a check shows that none remains (#461
  comment 7219369742).
- **Not covered:**
  - swap during the run;
  - the CPU's steal during the run;
  - the cause of the application's two start groups.
