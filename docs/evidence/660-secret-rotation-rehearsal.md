# #660 evidence: a secret's rotation, tried on the rehearsal machine (Feature 017)

**A self-run record of a rehearsal: not an independent review, not the Product Owner's
acceptance, and no rotation on the Production host.** On 2026-12-24 Claude Code ran the steps of
[`runtime-secret-recovery.md`](../operations/runtime-secret-recovery.md) §9.1 that say "tried" on
the rehearsal machine, from scripts kept outside the repository, and the runbook's blocks are
copied from those scripts. Every time below is UTC on that day. No value, address or token is
written here, and no run printed one: the outputs hold names, modes, sizes, exit statuses and the
servers' own refusals.

- **The machine:** the rehearsal machine of #456, started at 13:13 with 6144 MB, serving Release
  1.2.5 on PostgreSQL 18.7, with Podman 5.7.0 and OpenSSH 10.2p1; its checkout at `7241730`. The
  Deployment account ran every Songhealth step, and the machine's administrator account the root
  steps through `sudo`: the recovery copy, the set brought back, sshd's journal.
- **The recovery copy:** root's folder on the machine, which stands in for the Operator's
  protected store ([`461-t028-rehearsal.md`](461-t028-rehearsal.md) "The runtime secrets"). Before
  the runs it held two versions: one with entries 1 to 4, one with entry 5.
- **The Product Owner's decisions:** #660 comment 8034624243 (the full recovery after the rotation;
  one paragraph on the two secrets the database holds; entry 5's three parts stay untried).
- **The Production host** was read once and changed in nothing (below, "What the encryption key
  encrypts").

## The database credentials (criterion 2)

The staging folder and the recovery copy's new version carry one name, a UTC time of 13:15.
"Previous" is the set of values in use before the runs, "new" the set made in run 1.

| Run | At | What it showed |
| --- | --- | --- |
| 1, the new values staged | 13:15:25 | new and previous values in a 0700 folder, each file 0600 and one line; the new migration URL's identity (user, host, port, database) equal to the one in use |
| 2, the probes before | 13:15 | over the private network, previous: both roles sign in (exit 0); new: both refused, `FATAL:  password authentication failed`, exit 2 |
| 3, the recovery copy first | 13:15 | the three values in use equal the copy's earlier version; the new version holds entries 1, 2 and 4, root-only, identical to the staged files |
| 4, the change with the new values | stop 13:16:15, ready 13:17:21 (66 s) | both `ALTER ROLE` in one transaction, exit 0; the environment file 0600; the two secrets replaced; readiness `ready`; the least-privilege prerequisite verified; S1 to S6 `PASS`; the startup gate `PASS` |
| 4, the notice meanwhile | 13:16:05 to 13:17:26 | `stack-check.ts --stopped` from the workstation, in a loop: the seven rounds inside the stop passed 9 of 9 (N1 to N6 at HTTP 503); the three rounds inside the application's start passed 8 and failed N6, an upload, with no answer (a timeout after the TLS handshake) |
| 5, the probes after | 13:17 | new: both roles sign in; previous: both refused, exit 2; §8.3.4's probe of the mounted bootstrap secret printed the administrator's name; the database unit's journal held 0 lines of a password statement |
| 5b, the journal read | 13:17 | the same journal held the probes' 4 refusals and 0 `alter role` lines: the count of run 5 reads the server's log |
| 6, the way back | stop 13:18:00, ready 13:18:44 (44 s) | the same block with the previous values: gate `PASS`, readiness `ready` |
| 7, the probes after it | 13:18 | previous: both sign in; new: both refused |
| 8, a rotation stopped part-way | 13:19:05 | the roles altered, the environment file and the secrets left at the previous values, the application started: `systemctl start` exit 1, the journal's `least-privilege application-role and public-only schema prerequisite failed: 28P01`, the unit at `auto-restart`, 1 refusal in the database unit's journal |
| 9, the whole block again | stop 13:19:13, ready 13:19:46 (33 s) | with the new values: gate `PASS`, readiness `ready` |
| 10, the probes at the end | 13:19:47 | new: both roles sign in; previous: both refused; 0 lines of a password statement |

**A Recovery Set taken afterwards, restored with the new recovery copy**
([`production-foundation.md`](../operations/production-foundation.md) §7.10's order):

| Step | At | What it showed |
| --- | --- | --- |
| The night's run by hand | 13:22:11 to 13:25 | set `2026-12-24T132211Z`, result `ok`, the application stopped 180.5 s |
| The stand-in's backup | 13:26:33 | it took that set; status `ok`, `newestSet` that set |
| Both units stopped, both volumes removed | 13:30:30 | `podman volume ls` listed none |
| The set brought back from the stand-in's repository | 13:31 | 959 MiB; the three files' SHA-256 equal the set's on the machine |
| The stores provisioned again | 13:31:07 to 13:31:27 | `provision-stores.sh` ended `done`: Phase A, the application role, the media store's marker |
| The secrets from the recovery copy | 13:31:35 to 13:31:44 | entries 1, 2 and 4 staged from the rotation's version, entry 3 and entry 5 from the earlier ones; each staged file identical to the copy's (K2); K1 exit 0; `songhealth-app.env` byte-identical with the recovered `PGPASSWORD`; §8.3.4's probe printed the administrator's name. Entry 5's staged file was not the secret in use, byte for byte, and that secret was left as it was |
| The restore | 13:31:45 to 13:32:07 | `PASS: restored the production runtime …, and the integrity check passed: 82 tables, 894 rows, 246 media files, 90 migrations` |
| The application started | start 13:32:15, ready 13:32:51 | readiness `ready`; S1 to S6 `PASS`; the startup gate `PASS`; K3 exit 0; no key diagnostic in the start's journal |
| The probes | 13:32:52 | new: both roles sign in; previous: both refused, exit 2; 0 lines of a password statement |
| The stack check, from the workstation | 13:33 | `stack-check: all passed` (B5 to B7 are not sent from there) |

From the stores gone to ready: 141 s.

## A revoked SSH key and a revoked API token (criterion 3)

**The key** (13:21): a throwaway key pair made on the workstation for this run and deleted after it.

| Step | What it showed |
| --- | --- |
| Not yet authorized | `Permission denied (publickey).`, exit 255 |
| Its line appended to the Deployment account's `authorized_keys` | two keys listed; it signs in, and one connection of it is kept open |
| Its line taken out | one key listed |
| A new sign-in with it | `Permission denied (publickey).`, exit 255 |
| The connection opened before | still answered a command, exit 0 |
| Root, sshd's journal by the key's fingerprint | two `Accepted publickey` lines; one of their two `sshd-session` processes still ran, and was ended |
| That connection afterwards | its control socket gone, exit 255 |
| The account's own key | still signs in; the file lists one key |

**The token**: a throwaway one, scope `settings:read`, expiring after 24 hours, made and revoked
through EmDash's API on the application's loopback publication, with the rehearsal's own
Administrator token.

| Step | At | What it showed |
| --- | --- | --- |
| Made | 13:21:58 | HTTP 201; its `GET /_emdash/api/settings`: HTTP 200 |
| Revoked, `DELETE /_emdash/api/admin/api-tokens/<id>` | 13:26:40 | HTTP 200; its `GET`: HTTP 401 `{"code":"INVALID_TOKEN","message":"Invalid or expired token"}` |
| After the restore of the set of 13:22 | 13:32:55 | its `GET`: HTTP 200 again. The set was taken while it was valid |
| Revoked again | 13:33:06 | HTTP 200; its `GET`: HTTP 401 `INVALID_TOKEN`; its file deleted |

## What the encryption key encrypts (criterion 4)

Nothing today. The source is EmDash 1.1.0's `node_modules/emdash/src/plugins/settings.ts`: only a
plugin setting whose schema type is `secret` is encrypted, into an envelope marked `$emdash`, and
Songhealth's one plugin declares none (`src/lib/office-contact-settings.ts`). The count of
`options` rows holding an envelope:

| Where | At | Envelopes | Plugin settings rows | The two secrets the database holds |
| --- | --- | --- | --- | --- |
| The rehearsal machine | 13:14 | 0 | 7 | 2 |
| The Production host, read only (ADR 0012), in a read-only transaction | 13:27 | 0 | 7 | 2 |
| The development runtime, the runbook's block as written | 13:40 | 0 | not read then | not read then |

The Production read also listed its Release (1.2.5), the server's version (18.7), 0 API tokens,
the four secrets by name and date, and how many key lines the Deployment account's
`authorized_keys` holds (1).

## What it does not cover

- **The Production host:** no step ran there.
- **The Operator's own store** for the recovery copy: root's folder stood in for it.
- **The watch:** what it announces for a check inside the stop was not read.
- **The way back after the staging folder is removed**, from the recovery copy's previous version.
- **The other part-way states**: the environment file rewritten with a secret not yet replaced, and
  the database's unit not started again.
- **A set taken before the rotation**, restored after it.
- **A rotation of entry 3**, and EmDash's own key-list mechanism.
- **Entry 5:** nothing of it ran. The recovery showed only that the rehearsal machine's copy of it
  is not the secret in use.
- **The GitHub login**, **the credentials of the copy off the host**, and **the two secrets the
  database holds**: no run.
- **The Operator's administration account's keys**, and the Admin's API Tokens page itself: the
  token's request was sent by a script.

## What stays on the rehearsal machine

The new database credentials, with the recovery copy's new version beside the two earlier ones;
the set `2026-12-24T132211Z`, on the machine and in the stand-in's repository, whose token table
holds the throwaway token's row. The staging folders, the set brought back and the throwaway key
were removed, the Deployment account's `authorized_keys` lists its one key again, and the machine
was stopped at 13:33.
