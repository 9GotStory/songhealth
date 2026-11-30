# #463 evidence: an update and a rollback, rehearsed (Feature 016)

**This is a rehearsal on the rehearsal machine, not a production deployment.** Feature 016's update
and rollback (spec #450 "Releases") ran here: 1.0.0-rc.2 over rc.1, rc.3 over rc.2, a rollback of
the image alone and one with data, and five drills. Run on 2026-11-29 by Claude Code, on the
Product Owner's approval (#463 comment 7253621697), and again for AC7 on the Product Owner's word
"ดำเนินการแทนด้วย" (comment 7254757095). This is a self-run record, not an independent review,
and not the Product Owner's acceptance. The procedure it followed is
[`production-foundation.md`](../operations/production-foundation.md) §7.12 at `1d7ffbc`. The
section changed afterwards where the run showed otherwise ("What the run changed").

- **The machine:** the rehearsal machine of #456, Ubuntu 26.04, Podman 5.7.0. The Deployment
  account `songhealth` ran every step through `scripts/rehearsal/vm.sh account`. The machine's
  administrator account read the mail sink (`stand-in.sh mail-list`).
- **Before:** 1.0.0-rc.1 served, image
  `localhost/songhealth-app:1.0.0-rc.1@sha256:316d4f748127ad1314d48190b7e2baaac3063a3eaecdad6678b9076138eca1c7`
  (build commit `38bc570`), the checkout at `9408599`. There was no record of a deployment, and
  seven Recovery Sets were kept (part `vm-state-before`).
- **The Releases:** both were cut from `99680bd`, which descends from rc.1's `38bc570`
  (`git merge-base --is-ancestor`). Each was pinned by its own commit, merged in PR #497:

  | Release | Image digest | Archive SHA-256, bytes | `deploymentConfigCommit` |
  | --- | --- | --- | --- |
  | 1.0.0-rc.2 | `sha256:7137fd8d77d9e2f669d40460588450e9ea00a479ed3a0468d207c7a5a2d3b109` | `5988fa3d…5c79`, 861,606,912 | `cc52b64f018ac6ff3ab3c6a5534e63ffa39298d6` |
  | 1.0.0-rc.3 | `sha256:0cbe0a6ecb4e523098444c4025abc4a50e2e7d36a76e72e33373e888a94dc6d6` | `d82014e8…abdd`, 861,606,400 | `cf2957c3a3542ff68d1b68a3ae30aa6aa48a695c` |

  `38bc570..99680bd` changes nothing under `src`, `seed` or the package files, so neither Release
  applies a migration rc.1 lacks.
- **The commands:** copied from §7.12's code blocks, with each placeholder filled in. The answer to
  each question was typed only after the question showed, through a fifo, since a terminal was not
  attached.
- **The transcript:**
  [`463-update-rollback-rehearsal-transcript.txt`](463-update-rollback-rehearsal-transcript.txt)
  holds each command's whole output as it ran, in 38 parts (SHA-256 `82f7d5c9…690f`). The mail
  sink's lists keep only the messages from 09:15Z on. The parts `downtime` and `stop-to-start` are
  computed from the runs' own lines. It holds no secret value, token or key, and no address but the machine's loopback.

## The updates and the rollbacks (AC1, AC3, AC4)

Times are UTC, from the transcript. "Stopped" runs from the deployment's stop to its readiness. The
site was also down for the set's own stop, which the night's run by hand makes (§7.9).

| # | Run (part) | Result | Stopped |
| --- | --- | --- | --- |
| 1 | update rc.2 over rc.1 (`update-1-rc2`) | asked 09:17:37Z, then `yes`; checksum OK; the load reads `sha256:7137fd8d…`; set `2026-11-29T091824Z`; the gate passed, 0 migrations; ready; site 200; exit 0 | 58.6 s |
| 2 | update rc.3 over rc.2 (`update-2-rc3`) | the same order; set `2026-11-29T092235Z`; rc.1 removed by its digest; exit 0 | 57.7 s |
| 3 | rollback, the image alone (`rollback-1-image`) | rc.3 → rc.2, the checkout back to `cc52b64`, the gate passed; site 200; "done: 1.0.0-rc.2 runs again", exit 0. The record then names no Release to go back to | 47.3 s |
| 4 | update rc.3 over rc.2 (`update-3-rc3`) | set `2026-11-29T092713Z`; exit 0 | 55.2 s |
| 5 | rollback with data (`rollback-2-restore`) | the plan named the set and "what was written after it was taken is lost"; `yes`; the set was admitted, "taken 2026-11-29T09:27:15Z while it served localhost/songhealth-app:1.0.0-rc.2@sha256:7137fd8d…"; the restore's own two questions were answered after each showed; "PASS: restored the production runtime from /home/songhealth/recovery-sets/2026-11-29T092713Z, and the integrity check passed: 82 tables, 886 rows, 246 media files, 90 migrations"; then the start, ready, site 200; exit 0 | 89.7 s |
| 6 | update rc.3 over rc.2 (`update-4-rc3`) | set `2026-11-29T093217Z`; exit 0 | 47.4 s |
| 7 | AC7: rollback, the image alone (`ac7-rollback`) | rc.3 → rc.2; exit 0 | 23.8 s |
| 8 | AC7: update rc.3 over rc.2 (`ac7-update`) | set `2026-11-29T105700Z`; exit 0 | 34.4 s |

Every update ran in the order of a Release. First the Release's folder and a bundle moved to the
machine, and `sha256sum -c` read OK there (parts `copy-rc2`, `copy-rc3`, `ac7-copy-rc3`). Then the
bundle went into the two checkouts (`checkouts-rc2`, `record-after-update-1-and-checkouts-rc3`,
`ac7-checkouts-rc3`). Then the command ran: the approval, the archive's checksum, the image's
digest, the Recovery Set, the stop, the checkout, the units, the start with its gate, readiness,
the site through the proxy, and the images. Each step printed its time (parts `update-*`).

After the last run (part `state-after-ac7`, 10:58:30Z):
- the record: `update`, `done`, current rc.3, previous rc.2, set `2026-11-29T105700Z`, 0
  migrations;
- the unit pins rc.3, and the checkout is at `cf2957c`;
- the application and the database are active, and the night's unit is inactive;
- seven sets are kept.

## The refusals (AC2)

Each drill exited 1. After each one, the unit, the checkout and the record were as before, and the
application was active (parts `state-after-drill-1`, `drill-*`).

| Drill | What it changed | Where it stopped |
| --- | --- | --- |
| 1 | `no` typed at the rollback's question | "approve FAILED: not approved: nothing was changed" |
| 2 | a copy of rc.2's archive with one byte added | after `yes`, at the checksum: "the archive's SHA-256 is 53d6b7d9…294a, not the record's 5988fa3d…5c79: the copy differs; the archive holds 861606913 bytes, not the record's 861606912" |
| 3 | rc.2's record with rc.3's digest | before asking: "REFUSED: the unit at cc52b64 pins …rc.2@sha256:7137fd8d…, not the record's …rc.2@sha256:0cbe0a6e…" |
| 4 | the application stopped | after `yes`, at the set: "set FAILED: no pre-update Recovery Set: the night's run by hand was refused (the application is not running (inactive) …)". The night's unit was left `failed`, then reset by hand (`systemctl --user reset-failed`), and the refusal mailed "no Recovery Set tonight". Since then the update refuses before asking ("What the run changed") |
| 5 | the night's lock held by a live process after the plan showed | after `yes`: "approve FAILED: the nightly Recovery Set is running: an update never overlaps it" |

Drill 3 stopped at the pin check, which comes before the load. So the load's own check of the digest
did not run on the machine; node:test holds it ("admits a loaded image whose digest is the record's,
and refuses another digest and no image").

## The images and their space (AC5)

Update 2 removed rc.1 by its digest:
- `podman rmi localhost/songhealth-app@sha256:316d4f74…c1c7` printed `Untagged:` and `Deleted:`;
- `podman image exists` on that digest then exited 1 (part `state-after-update-2`).

No prune ran: no command in `scripts/deployment.ts` prunes. Each update then printed the space:

| After | Kept | `podman system df` images |
| --- | --- | --- |
| update 1 | rc.1 861,599,524 bytes; rc.2 861,600,549 bytes | 1,935,997,018 bytes |
| updates 2, 4, 6 and 8 | rc.2 861,600,549 bytes; rc.3 861,600,031 bytes | 1,935,997,525 bytes |

A rollback removes no image, so both stayed through runs 3, 5 and 7.

## The watch during the runs

From 09:15Z to the end of the drills, the mail sink held one message: drill 4's "Songhealth: no
Recovery Set tonight" (part `mail-list`). The watch announces the application's readiness failing
only from a check between the stop and the start. During the set it leaves readiness unjudged, and
during the start it counts the application as starting (§7.11). That gap lasted 0.7 to 1.7 s, and
41.6 s for the rollback with data (part `stop-to-start`). No check fell in one:
- three checks fell in the night's run by hand, and each read "10 ok, 0 failing, 2 not judged
  (app-ready, night)" (part `watch-journal`);
- the check at 10:58:02Z fell in AC7's update's start (10:57:49Z to 10:58:22Z). It read "12 ok, 0
  failing", and it sent "Songhealth: ok again: the night's Recovery Set" after the set the update
  had taken at 10:57:00Z (parts `state-after-ac7`, `mail-list-2`).

No automatic-restart message came. §7.12 now says when the watch announces a stop.

## When the harness runs again (AC6)

§7.12 "When the lifecycle harness must run again" holds the rule the Product Owner set (#463
comments 7252463337 and 7252743546): every Release runs the T016 harness again on the rehearsal
machine, except one that changes only what the site shows. It is the runbook's sentence, and this
run did not exercise it.

## AC7: from the runbook

AC7 says "A person follows the update and the rollback from the runbook alone". The Product Owner
first chose to run it themself, then asked Claude Code to run it in their place. **This run does
not show AC7's "a person"**: Claude Code wrote §7.12 and knows `scripts/deployment.ts`. Whether it
answers AC7 is the Product Owner's to judge at acceptance (#463 comment 7254757095).

What it shows instead (runs 7 and 8):
- the commands were copied from §7.12's code blocks, including "Before an update" steps 3 and 4;
- they ran as the account, in §7.12's order;
- both exited 0, and the machine ends on rc.3.

Three places where the text alone would not have carried a reader. §7.12 now covers each:
1. On the rehearsal machine, `<account>@<host>` is the loopback forward of `vm.sh`, with its key,
   port and known hosts. §7.12 did not name them.
2. "The rollback, from the same checkout" gave only the `node` lines. Its `export XDG_RUNTIME_DIR`
   and `cd` were in the update's block, and `NODE_EXTRA_CA_CERTS` in the update's sentence for the
   rehearsal machine.
3. `<deploymentConfigCommit>` is read from the Release's `record.json`, and §7.12 did not say so.

## What the run changed

The fixes are self-review, built test-first: `tests/node/deployment.test.ts`, on
`scripts/deployment/plan.ts`, went from 56 pass and 3 fail (red) to 59 pass. The code fixes are
untried on a host until the next update.
- **The plan omitted a unit (update 1).** The install also copied `songhealth-db.container`, and the
  plan had not named it (part `db-unit-after-update-1`). The installed copy was `879d0a0`'s, and
  `db7b5c7` changed three comment lines after it. The plan compared the two commits, while the
  install compares the installed copies with the checkout. It had no effect, since only comments
  differed. The plan now names each unit the install will copy, read from the target commit.
- **A stopped application (drill 4).** The update asked, then failed at its set after the checksum
  and the load. It now refuses before asking (Product Owner, #463 comment 7254662611 item 2).
- **The ending's state.** With the application stopped, the ending read "the application is
  unknown". `systemctl --user is-active` exits non-zero for a unit that is not active, and its
  output is now read whatever the exit.
- **§7.12:** when the watch announces a stop; the rehearsal machine's way in; the rollback's block;
  where `<deploymentConfigCommit>` comes from.

Notes left as they are, all cosmetic:
- the first `git clone` of a bundle prints git's hint on the default branch (§7.12 now says it is
  moot);
- `recovery-set.ts`'s "start the app" line prints inside the rollback with data, whose own start
  follows;
- the night's refusal message reads "no Recovery Set tonight" for a run by hand.

## What it does not cover

- AC7's "a person": see "AC7: from the runbook".
- The fixes above on a host.
- A Release that applies a migration: rc.2 and rc.3 apply none. So the image-only rollback's
  refusal after a migration is node:test only.
- A changed timer's unit or site file: rc.2 and rc.3 change neither, so the install of a
  `deploy/systemd/` unit and the plan's site-file line are node:test only.
- A failed start, exits 3 and 4, and a record that cannot be written: none happened.
- The Production host: production deployment is not approved.
