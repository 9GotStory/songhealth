# #674 evidence: the database's ways back from PostgreSQL 18.7, tried on the rehearsal machine

**A self-run record of a rehearsal: not an independent review, not the Product Owner's
acceptance, and nothing ran on the Production host.** On 2026-12-24 Claude Code ran the ways back
of [`production-foundation.md`](../operations/production-foundation.md) §7.12 on the rehearsal
machine, each as that part writes it, from scripts kept outside the repository that hold the
runbook's blocks line for line. Every time below is UTC on that day. No value, address or token
is written here, and no run printed one.

- **The machine:** the rehearsal machine of #456, started at 16:00 with 3,072 MB (its default is
  6,144 MB; other work held the workstation's memory, and its load average read 15 before the
  first way back) and stopped at 17:03, with Podman 5.7.0. It began on Release 1.2.5 over 1.2.4
  and PostgreSQL 18.7, as #665 and #660 left it: the database credentials of #660's second pass
  in use, and the data of the set `2026-12-24T132211Z`, restored under 18.7.
- **The Releases' records:** `~/releases/1.2.5/record.json` names `7241730` as
  `deploymentConfigCommit`, whose database unit pins 18.7, and `~/releases/1.2.4/record.json`
  names `20f6671`, whose unit pins 18.6. Each `<commit>` below was read from them.
- **The count** is §7.12's block: the columns that hold the `pg_attver` option, of all. **The
  stack check** is `stack-check --public 127.0.0.1` on the machine: 36 checks.
- **The scripts** were read by one reviewer sub-agent before their first run (self-review), and
  its findings fixed. One part was added after that review and not reviewed: the restore under
  18.6 of the set taken under 18.7 (below, "Beside the ticket").

## Before the first way back (16:00 to 16:21)

| Read | What it showed |
| --- | --- |
| The state | Release 1.2.5, the record `update`, `done`; PostgreSQL 18.7 on the digest the installed unit pins; both units `active`, 0 failed |
| The count, not read since #660's restore | `904 of 904` |
| The seven sets, each dump listed as SQL by `pg_restore` (exit 0 each) | `042459Z`, `043220Z`, `043627Z` (pg_dump and server 18.6): 904 lines that name the option; `014014Z`, `044942Z`, `045644Z` (18.6): 0; `132211Z` (pg_dump and server 18.7, taken from data that read `904 of 904`): 0 |
| The two roles, over the private network | both sign in, exit 0; readiness `ready` |
| The stack check | 36 PASS, 0 FAIL |

## The five steps of the ticket, and the note's sixth

| Step | At | What ran | What it showed |
| --- | --- | --- | --- |
| 1. The block that puts the later unit back, after a rollback | 16:22 to 16:25 | `rollback` with both units running, over `904 of 904`; then the block with 1.2.5's commit | the rollback `done`, exit 0; the record then names no earlier Release and no set; the database still 18.7 while the installed unit pinned 18.6; the block: `git show` exit 0, `daemon-reload` exit 0, its last line the 18.7 image; 18.7 on the installed unit's digest; `904 of 904`; stack check 36 PASS |
| 4. The last way back by hand, after that rollback | 16:28 to 16:30 | `rollback --restore`; the block with 1.2.4's commit; step 2's block; the update's set found; §7.6's restore | `REFUSED: the deployment records no Release before 1.2.4`, exit 1, no question asked; the block's last line the 18.6 image; step 2's block: 18.6 on the unit's digest, 8.1 s to the beginning of the application's start, 44.4 s to its end, stack check 36 PASS; the count under 18.6 `904 of 904`; the newest set of the installed image `045644Z`, the one the record named before the rollback; its restore: integrity check PASS (82 tables, 893 rows, 246 media files, 90 migrations), 75.5 s from the stop to the end of the application's start; 18.6; `0 of 904`; stack check 36 PASS |
| 6. A set taken before the rotation, under the credentials in use | 16:29 to 16:30 | step 4's restore: `045644Z` was taken at 04:56, and #660's first rotation ran at 13:16 | after it the application role signs in with the password `songhealth-app.env` holds and the administrator by `runtime-secret-recovery.md` §8.3.4's probe of the mounted secret, exit 0 each; readiness `ready`, exit 0 |
| 2. The rollback of the image alone, then step 2's block, both units running | 16:33 to 16:35 | after an update and the move to 18.7 (`0 of 904`): `rollback`; step 2's block | both units `active` at its start; the rollback `done`, exit 0; the database still 18.7; step 2's block: 18.6 on the unit's digest, 8.4 s and 46.0 s; `0 of 904`; stack check 36 PASS. The round trip: the next update took its set `163606Z` there under 18.6, and step 3 restored it |
| 3. The rollback with data where the count is not 0 | 16:41 to 16:43 | after an update, the move to 18.7 and §7.6's restore of `132211Z` there (`904 of 904`): both units stopped; `rollback --restore`; the database's start; `rollback --restore` | the stop exit 0, the units `failed` and `inactive`; the first asked its question, stopped the application and installed the earlier Release's two units, and its restore then ended `REFUSED: the database container systemd-songhealth-db does not exist: start songhealth-db.service first`, "nothing was changed", exit 3; the start: 18.6; the second: the set `163606Z` restored, integrity check PASS (893 rows), `done`, exit 0; 18.6; `0 of 904`; stack check 36 PASS |
| 5. The count after a rollback of a database that could not be counted | 16:54 to 16:57 | over `904 of 904` on 18.7: both units stopped; the count; `rollback`; the count; the update's set found and restored by §7.6 | the count's block: podman's `no such container`, exit 125; the rollback `done`, exit 0, and its start of the application brought the database up on 18.6; the count there `904 of 904`; the newest set of the installed image `164446Z`, the record's before the rollback; its restore PASS (893 rows), 88.2 s; 18.6; `0 of 904`; stack check 36 PASS |

Between the steps the machine went forward again four times: an update to 1.2.5 (exit 0 each,
its set taken under 18.6) and step 2's block to 18.7. Step 2's block ran seven times in all,
five to 18.7 and two to 18.6: 8.1 to 9.8 s from the stop to the beginning of the application's
start, 43.8 to 118.5 s to its end; each time PostgreSQL's log read "database system was shut
down", no collation version differed and the stack check passed its 36 checks.

## Beside the ticket

| Run | At | What it showed |
| --- | --- | --- |
| The block with a commit git does not hold | 16:25 | git's `fatal:` line, `git show` exit 128, `daemon-reload` exit 0, nothing from the last line (exit 1); the unit's file 0 bytes, `LoadState=not-found`, both units still `active`, the database still answering 18.7. The block again with the Release's commit: the file equal to a copy taken before, `LoadState=loaded` |
| Step 2's block after the unit was put back | 16:25 to 16:28 | the database started on 18.7 again; stack check 36 PASS; `904 of 904` |
| Where an update's set is named after a rollback | 16:25, 16:29, 16:56 | the record: `preUpdateSet` null; the journal of the unit the update ran in: 0 lines that name a set; the newest manifest whose `serves` is the installed application image: the update's set, each of the three times |
| The set taken under 18.7, restored under 18.6 | 16:50 to 16:52 | with 1.2.5 installed and the database not yet moved: §7.6's restore of `132211Z` passed its integrity check (894 rows), exit 0; the count then `0 of 904`; stack check 36 PASS. One run, added after the scripts' review |
| The watch | 16:33:02 | a check between a block's stop (ended 16:33:00.4) and the database's start (ended 16:33:07.9): `12 ok, 1 failing (app-ready), 1 not judged (db-health)`, "the application's readiness failing" sent; at 16:38:12 "ok again" |
| The watch during an update's set | 16:58:11 | the watch's run began at 16:58:00.9, the update's set at 16:58:04.6, and the watch read the application at 16:58:08, stopped for the set: `13 ok, 1 failing (app-ready), 0 not judged`, "the application's readiness failing" sent |

## At the end (17:01 to 17:03)

- Release 1.2.5 over 1.2.4, the record `update`, `done`, its set `2026-12-24T165804Z`; PostgreSQL
  18.7 on the digest the installed unit pins; `0 of 904`; both roles sign in; readiness `ready`;
  both units `active`, 0 failed units, 0 application lines at error priority.
- The stack check on the machine: 36 PASS, 0 FAIL. From the workstation: 39 PASS, "all passed".
- **The sets:** `044942Z`, `045644Z`, `163050Z`, `163606Z`, `164446Z`, `165804Z` (each taken
  under 18.6 while 1.2.4 was served) and `132211Z` (under 18.7, 1.2.5). Listed as SQL, no dump
  names the option, which is what kept a set from 18.6. **The sets known to restore under one
  version only are gone:** the four updates pushed out `014014Z` and the three whose dumps named
  the option, `042459Z`, `043220Z` and `043627Z`, which restored under 18.7 only (#665). Of the
  seven left, this run restored `045644Z`, `163606Z` and `164446Z` under 18.6 and `132211Z`
  under both; `044942Z`, `163050Z` and `165804Z` were not restored.

## What it does not cover

- **The Production host:** nothing ran there.
- **"A restore that fails with that error" as one sequence:** no set whose restore fails under
  18.6 was restored there, and the later unit was not put back after a failed `rollback
  --restore`. Its commands each ran, in #665's rehearsal or in step 1 above. The next restore
  rehearsal on Staging tries it (Product Owner, #674 comment 8048987120).
- **The set taken under 18.7 as a way back:** one restore under 18.6, of one set. Why its dump
  names no option was not looked into, and §7.12 rests no step on it: it stays a fact of this
  run, with no ticket (Product Owner, the same comment).
- **The sign-ins after each restore:** read before the first way back, after step 4's restore and
  at the end.
- **The lifecycle harness:** not run; no Release was built and no stage of it changed.
- **The watch's "ok again"** after its message of 16:58: the machine was stopped before the next
  check.
- **A change to a command:** none; `scripts/` is as on `main`.

## What stays on the rehearsal machine

Release 1.2.5 on PostgreSQL 18.7 with the seven sets above, and the credentials #660 left. Its
data is the line of the set `045644Z` (893 rows), no longer #660's `132211Z` (894 rows, with the
throwaway token's row). The watch announced a failure at 16:58 and has not sent "ok again" for
it. The copy of the unit's file and the uploaded scripts
were removed, and the machine was stopped at 17:03.
