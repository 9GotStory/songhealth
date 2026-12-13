# T028 — User Story 3 Recovery Evidence

**Feature**: `001-platform-foundation`. **Task**: T028, the complete recovery drill against
recreated persistence on the production host, which is the Production host (spec #450 "T022, T028
and the validation fixture"). Ticket #469 of Feature 016.

**Run**: 2026-12-13 (UTC), on the Production host, as the Deployment account, with the Operator's
two root steps. The host was serving the real content imported at the go-live of 2026-12-05. The
drill ran in a window the Product Owner chose. The window was set for about 21:00 Asia/Bangkok
(#469 comments 7608828337 and 7665704039). The Product Owner then started it at 17:15 ("พร้อม
เริ่มได้เลย"). The site was down from about 17:25 to 17:35, and the last step ended at 17:47. Run and
recorded by Claude Code. This is a self-run record, not an independent review, and not the Product
Owner's acceptance, which is separate. The procedure is
[`production-foundation.md`](../../../docs/operations/production-foundation.md) §7.10.

**Result: PASS, with one deviation for the Product Owner** (AC3, the Android passkey: "The
Administrator" below). The Recovery Set that was restored came back from the copy off the host.
The restore's integrity check found **zero differences**, the application started and was ready,
and the time from "stores gone" to "ready" was **312 s** against the target of one hour on the
same host.

**Class level.** The repository is public. This record names no address, account name, provider,
repository or size of the host. The transcript beside it,
[`T028-us3-recovery-transcript.txt`](T028-us3-recovery-transcript.txt), is whole, with these
replacements:
- the account names read `<account>` and `<backup-account>`;
- the snapshot's host reads `<host>`;
- the off-site repository's id reads `<id>`;
- the root's temporary folder reads `<tmp>`;
- the Administrator's user id reads `<user>`;
- a passkey's credential id reads `<credential id>`.

## The scope, restated (#469)

The ticket was written for the validation state, before any real content. The go-live came first
(#450 comments 7429292308 and 7429490055), and the ticket was restated before it started
(#469 comment 7608828337, the Product Owner's answers):

- **The drill runs on the Production host as it serves now,** in an announced window. Its set is
  brought back from the copy off the host, approved on 2026-12-09 (#450 comment 7550347033). This run is also the first six-monthly restore rehearsal on real content
  (`production-host-contract.md` item 3).
- **The validation content** was removed at the go-live: the tagline set to "กระทรวงสาธารณสุข", and
  the picture's `DELETE` answered `{"deleted":true,"storageDeleted":true}` (#450 comment
  7430064962). The set of 2026-12-06 checked clean (#469 comment 7590058168). The criterion counts
  as met on that evidence, and this drill neither read nor removed it again.
- **This file records #469's run.** The go-live's run below is an earlier run in its own form.

## The earlier run: the go-live's form (2026-12-05)

T028 first ran on the Production host on 2026-12-05, in T028's order, on the validation state
(#450 comment 7430064962). The set was brought back from the workstation's copy, not from the copy
off the host, which did not exist yet. That deviation was the Product Owner's answer 4 in #450
comment 7429490055.
- **The restore:** `PASS`, 82 tables, 260 rows, 1 media file and 90 migrations.
- **The time:** 77 s from "stores gone" to "ready".
- **The sign-in:** the Product Owner signed in with their Windows Hello passkey.

Its outputs stay in the go-live's private log; this file does not repeat them.

## The Release, the checkout and the copy off the host

- **The Release:** 1.0.0. The image is
  `localhost/songhealth-app:1.0.0@sha256:6522bfdd1428b425f0fa3d033777381579c10a1c1e96b34b82523651fd4b7f5a`,
  and the database is
  `docker.io/library/postgres@sha256:fc973eb97c9fd04bfa1840e0f510719a584ccb3be8debfe6a4144637a9dfe8cf`.
- **The checkout:** `~/songhealth-checkout` on the host.
  - Its `scripts/recovery-set.ts` (SHA-256 `0c23e4a5593b718580c86ea5346b5468239a2612727692bcd28f0aa00024093e`)
    and `scripts/host/provision-stores.sh` (`60993892561c6e7f77101cbc780f3cdf9a29582a91aa637f4a12cdcf622ca577`)
    equal the files at the Release's `deploymentConfigCommit` `12bbece` and at `016-production-ready`'s
    `41e5f9f`. Read on 2026-12-11.
- **The copy off the host:** the host's backup job (`production-host-contract.md` item 3; #468).
  - It holds each set as a Restic snapshot tagged with the set's name, in the store off the host,
    encrypted on the host.
  - Its status before the drill was `ok`, with newestSet `2026-12-12T200005Z`.

## The drill (AC1, AC2)

In T028's order. Times are UTC, from the transcript; each step names its part.

| # | Step | Result |
| --- | --- | --- |
| 0 | Before the window: the runtime secrets staged by the Operator (`runtime-secret-recovery.md` §8.1 stage A, §6.2 step 1, K2) | the recovery copy's one version, `20261203T122842Z`, from the Operator's encrypted store on the workstation: stage A passed, with 4 entries, their forms and their agreement checked; staged 0700/0600; K2 identical ×4 (the Operator's output, read in the session; no value shown) |
| 1 | The stack before the window (`run-1-before`) | both containers healthy, on the image and the database above; the Homepage 200; readiness `ready` (10:24:59) |
| 2 | A Recovery Set, the application stopped: the nightly run by hand, then the application stopped at once (`run-1-before`) | set `2026-12-13T102459Z`, `result` ok, `complete` true, 685,120,899 bytes; the run stopped the application for 53.5 s; then `inactive` from 10:25:53 |
| 3 | Off the host: the host's backup by hand, by the Operator (`run-3-offsite`) | `took 2026-12-13T102459Z`; status `ok`, newestSet `2026-12-13T102459Z` (10:29:07); 1 min 18 s |
| 4 | Both units stopped, both volumes removed (`run-4-gone`) | `podman volume rm songhealth-db-data songhealth-media`, exit 0; no volume left: **stores gone 10:29:58Z**. The database unit read `failed` after its stop, as at the go-live and on the rehearsal machine (#461) |
| 5 | The set brought back from the copy off the host, by the Operator (`run-5-fetch`, `run-5-compare`) | the one snapshot tagged with the set (`3750627b`) restored 653.382 MiB in 32 s (10:32:22 to 10:33:17); moved to `~/recovery-fetched/2026-12-13T102459Z`, the account's, 0700 with files 0600; the three files' SHA-256 equal the set's on the host (10:34:03) |
| 6 | The stores recreated and provisioned: `scripts/host/provision-stores.sh` (`run-6-provision`) | both volumes created; Phase A on the empty store, the final server ready, identity `songhealth` / `songhealth_admin`; the role `songhealth_app` without superuser, CREATEDB or CREATEROLE; the media store marked; exit 0 (10:34:04 to 10:34:10) |
| 7 | The runtime secrets recovered (`run-7-secrets`) | see "The runtime secrets" below: every entry passed (10:34:11 to 10:34:19) |
| 8 | The restore of the set brought back (`run-8-restore`) | admitted as production's, taken 2026-12-13T10:25:00Z while it served the same image; "yes" twice; `PASS: restored the production runtime from /home/<account>/recovery-fetched/2026-12-13T102459Z, and the integrity check passed: 82 tables, 5295 rows, 995 media files, 90 migrations` (10:34:33): **zero differences** |
| 9 | The application started and ready (`run-9-ready`) | `systemctl --user start` returned at 10:35:09; `songhealth readiness: ready`: **ready 10:35:10Z**; T013 S1 to S6 PASS and the gate PASS, with the least-privilege line; no key diagnostic; K3 exit 0; the staging files removed |
| 10 | The Administrator signs in (`run-10-passkeys`) | see "The Administrator" below |
| 11 | `~/recovery-fetched/<set>` removed (`run-11-cleanup`) | the folder empty; the set stays on the host and off it; both units active, the Homepage 200 (10:44:41) |

The restore read the copy brought back, `~/recovery-fetched/2026-12-13T102459Z`, which the
snapshot made, not the folder of sets. The set in `~/recovery-sets` was left untouched as the way
back. That is the contract's recovery step: "Bringing a set back from off the host places its three
files in a folder the account can read, from which Songhealth's restore runs"
(`production-host-contract.md` item 3).

T028 says "let Quadlet recreate them". `provision-stores.sh` made the volumes. It refuses a media
volume that already exists, and Quadlet's `.volume` units carry no option beyond `VolumeName=`, so
these are the volumes Quadlet would make (Product Owner, #461 comment 7218322292 item 6).

## The set (AC4)

| What | Value |
| --- | --- |
| Name, taken | `2026-12-13T102459Z`, `createdUtc` 2026-12-13T10:25:00Z |
| Serves | `localhost/songhealth-app:1.0.0@sha256:6522bfdd…7f5a` |
| Versions (the manifest) | pg_dump `18.6 (Debian 18.6-1.pgdg13+2)`, server `18.6 (Debian 18.6-1.pgdg13+2)`, EmDash `1.1.0` |
| The tool | `scripts/recovery-set.ts` `0c23e4a5…093e`, format `songhealth-recovery-set/1` |
| `database.dump` | 1,012,810 bytes, SHA-256 `962cb257219dc1a156dc9dd37d3f1e55c520e31816d7a92c7f5be6362e6f3daa` |
| `media.tar` | 683,939,840 bytes, SHA-256 `8ce22f3b4abdbedaa0e05dd4626b8ae140b6d34171ba4bd93e2a61a03934958f` |
| `manifest.json` | 168,249 bytes, SHA-256 `41e65d97ee209dce4891b199ba3d3e0adcdd6e4b3bb6320a767dc873e156c62b` |
| Totals (the restore's check against the manifest) | 82 tables, 5,295 rows, 995 media files, 90 migrations |
| Admission | the archive: the three files' SHA-256 after the fetch equal the set's on the host; the checksums: the restore admitted the set against its manifest (production's, the same image) before it asked "yes" |
| The restore | `PASS`, zero differences |

## The runtime secrets (AC4)

`runtime-secret-recovery.md` §8, per entry, with no value read out. The recovery copy is the
encrypted archive made at #466's installation. It is in the Operator's custody on the workstation,
off the host (`runtime-secret-recovery.md` §5.1; #466 comment 7379643740).

| Entry | A: availability | B: staged, checked, installed | C: usability |
| --- | --- | --- | --- |
| 1 `PGPASSWORD` | the copy's one version `20261203T122842Z`, decrypted in memory by the Operator | K2 identical; one line; `songhealth-app.env` byte-identical with the recovered value (the live value was the copy's) | the application role's prerequisite passed and S1 passed, at the start after the restore |
| 2 the migration URL's password | same | K2 identical; one line; secret replaced | S3 and S4 passed (`emdash migrate --status` and the apply, through the recovered URL) |
| 3 `EMDASH_ENCRYPTION_KEY` | same | K1 exit 0; K2 identical; secret replaced | K3: the running container's mounted key matched the staged file under `cmp`, exit 0; no key diagnostic in the start's journal |
| 4 `songhealth-db-password` | same | K2 identical; one line; secret replaced | the §8.3.4 probe over the private network: `songhealth_admin`, exit 0 |

Step 5 ran in T028's order. Both units stopped, the database started alone with its new container
mounting the replaced secrets, and the probe ran against it. The application started once, after
the restore (Product Owner, #461 comment 7218322292 item 5). The staging files were removed after
stage C (§6.2 step 7).

The Operator's first try at the stage stopped at the passphrase: `STOP: GPG decryption or integrity
check failed`, with nothing staged. The second try passed. Both were before the window.

## The Administrator (AC3)

The Production host has one Administrator, the Product Owner. Their account holds a Windows Hello
passkey and an Android passkey (#466 comment 7377830281, P6).

| Passkey | Result |
| --- | --- |
| Windows Hello ("Setup passkey", made 2026-12-03) | **PASS.** The Product Owner signed in from their Windows computer in Edge after the restore: `passkey/options` at 10:37:42Z, then `passkey/verify` 200 at 10:37:54Z. The passkey's last use reads 10:37:54Z |
| Android ("S26 Ultra", made 2026-12-03) | **Not run: the phone no longer held it.** Its row came back with the restore, made 2026-12-03T14:20:16Z and last used 2026-12-03T14:21:30Z. The Product Owner's tries with it, from Chrome, failed: the log shows two `passkey/options` requests (10:38:09Z, 10:41:54Z) and no `verify`. The Product Owner then checked the phone and found the passkey no longer on it ("passkey น่าจะลบไปละ ต้องเพิ่มใหม่"). A restore replaces the server's rows only, so it cannot remove a key held on a device |

**A recorded deviation, for the Product Owner's acceptance.** The criterion reads "with the
passkeys they had". The Android passkey could not sign in, because its private half no longer
existed. The server's row, which a restore controls, was restored intact. The Product Owner then
signed in with Windows Hello again (10:45:49Z) and replaced the Android passkey from the Admin's
Security Settings:
- the old row removed, `DELETE` 200 at 10:46:14Z;
- a new "S26 Ultra" passkey registered at 10:46:43Z (transports `hybrid`, `internal`);
- a sign-in with it, `passkey/verify` 200 at 10:47:18Z.

The account again holds two passkeys, as P6 decided.

## The time (AC5)

**312 s from "stores gone" (10:29:58Z) to "ready" (10:35:10Z),** against spec #450's target of
recovery within one hour on the same host.

| Part | Time |
| --- | --- |
| The hand-off to the Operator's fetch | 144 s (10:29:58 to 10:32:22) |
| The set brought back from the copy off the host, and moved | 55 s, 32 s of it Restic's restore of 653 MiB |
| The three files compared | 12 s |
| Provisioning | 6 s |
| The secrets, the database alone and the probe | 8 s |
| The restore and its check | 14 s |
| The start to ready | 37 s |
| The pauses between commands sent over SSH | the rest |

Beside the earlier runs, and on different data:
- the go-live's run, 77 s, on the validation state, from the workstation's copy;
- the rehearsal machine, 108 s, from a stand-in on the machine (#461).

This proves recovery on the same host only. No ticket drills the target of one working day on a new
host (#468 comment 7589874747, item 1).

**The window.** The site did not answer from the nightly run's stop (about 10:25:00) to "ready"
(10:35:10), about 10 min 10 s. Within it were the run's own 53.5 s, the upload of 1 min 18 s, the
hand-offs to the Operator, and the 312 s above.

## What it did not touch

- **The sets on the host.** The run by hand of step 2 pruned the oldest set beyond seven,
  `2026-12-06T200000Z`, as each night's run does.
- **The sets off the host.** The upload of step 3 reported that the copy off the host holds 10
  sets. Its retention keeps one set for each day (30 daily, 12 monthly), so the hand-run set is
  expected to take the day's place of the night's set `2026-12-12T200005Z` (03:00 the same day,
  Asia/Bangkok), which then leaves the copy off the host. That was not read; the night's set stays
  on the host for seven nights.
- **The development runtime** was not involved. Every volume command ran on the Production host as
  its Deployment account.
