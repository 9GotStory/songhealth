# #687 evidence: the switch-on of e-GP Announcements, rehearsed on the rehearsal machine

**A self-run record of a rehearsal: not an independent review, not the Product Owner's
acceptance, and nothing ran on the Production host.** On 2026-12-26 Claude Code ran the steps of
[`egp-switch-on.md`](../operations/egp-switch-on.md) on the rehearsal machine, from scripts kept
outside the repository. Every time below is UTC on that day, except one read from a page, which is
Asia/Bangkok. No notice, name, address or token is written here.

- **The machine:** the rehearsal machine of #456, with 3,072 MB (its default is 6,144 MB), on Release
  1.2.5 and PostgreSQL 18.7. It ran from 05:39 to 05:50, was stopped to free the workstation's memory
  while e-GP's feed was closed, and ran again from 10:02 to 10:19. Its disk was copied while it was
  stopped, before the first step.
- **The application:** an image built from commit `ba7f4d3`, which also holds the commands the
  steps ran. It is no Release.
- **The old content:** the 20 procurement Announcements and their 20 Documents, imported from the
  WordPress export with `scripts/migration.ts` under 1.2.5. No production Recovery Set went to the
  machine (Product Owner, #687 comment 8084935689).
- **The scripts** were read by one reviewer sub-agent before their first run (self-review), and its
  findings fixed. After that review three things changed: the browser's software driver, a new test
  certificate authority (both below), and the second fetch, whose script the same reviewer read
  before it ran. Its checks were made stricter as that reading asked, and not read again.

## Before the steps (05:39 to 05:43)

| Read | What it showed |
| --- | --- |
| The state | both units `active`, 0 failed; seven Recovery Sets |
| The 20 old notices | `VERIFY: PASS`; their 40 pages answer 200 |
| The content model update | `--check` exit 3, "pending: announcements: field hidden"; the update "applied", exit 0; `--check` again exit 0 |
| The watch | `egpSwitchedOnAt: null`; no message about the importer |

## The steps

| Step | At | What it showed |
| --- | --- | --- |
| 1. A Recovery Set | 05:43 to 05:44 | the set `2026-12-26T054325Z`, `ok`, complete, the application stopped for 64.6 s; the oldest of the seven sets removed |
| 2. The import | 05:44 to 05:45 | 176 notices, 151 Announcements (138 winner, 8 cancellation, 5 plans), 4 without text; `151 created, 0 rewritten`; run again: `0 created, 151 rewritten` |
| 3. The old entries to the trash | 05:45 to 05:46 | `40 now, 0 already` |
| 4. The redirects | 05:46 | `40 made, 20 changed, 0 removed, 0 already as wanted` |
| 5. The check | 05:46 | 60 of 60 addresses answer a 301 to their target; 17 of 17 targets answer 200; 0 old entries on the site; 151 published, 0 not; 0 other procurement Announcements |
| Back: `undo-redirects`, then `put-back` | 05:46 | `20 changed, 40 removed`; `40 now, 0 already`; the 40 old pages answer 200 |
| Steps 3 to 5 again | 05:46 | the same three outputs |
| 6. The pause switch off | 05:48 to 05:49 | the page read "หยุดไว้" before; after it, the next weekly run "27 ธ.ค. 2569 19:00 น."; the watch's next check wrote `egpSwitchedOnAt` |
| 7. A fetch by hand | 05:49 to 10:08 | an Editor's, for 22 to 26 December: "รอเวลา 17:05 น." when asked for; "เสร็จแล้ว" at 17:08 Asia/Bangkok, 45 of 45 feed reads, no error, 0 notices found |
| A second one | 10:14 to 10:16 | for 2 and 3 September, days with one notice each in the pulled files: 18 of 18, 2 found, 0 skipped, 0 created, 1 rewritten, no error |
| 8. The watch | 10:13 and 10:18 | `egpSwitchedOnAt` as before; the weekly report by hand: "the last run finished at 2026-12-26T10:08:16.232Z", then "10:16:19.714Z", each the page's "เสร็จ" of the run before it; no message about the importer |
| Step 5 again | 10:18 | the same five lines |
| 9. The files deleted | 10:18 | `20 deleted, 0 already gone`; step 5's five lines again; run again: `0 deleted, 20 already gone` |
| `put-back` after it | 10:19 | refused, exit 1, "stopped before changing anything"; step 5's five lines again |

The dates: before the files were deleted, the 40 old entries, taken out, put back and taken out
again, each held the publication date the import had given it.

## The roles

| Account | Import path | Pause switch, read and turned | Page | Fetch |
| --- | --- | --- | --- | --- |
| Author | 403 | 403, 403 | 403 | 403 |
| Editor | 403 | 403, 403 | opens | starts |

**Hidden**, by the Editor on one e-GP Announcement: with the tick on its address answers 404; the
entry opened again shows the tick on; with it off the address answers 200.

## What the run found

- **The machine's test certificate authority had expired** the day before, so the watch's first
  check failed on the site through the proxy, beside the night's set and the copy off the host, both
  old on a machine that had been stopped. A new authority was made and step 1 made a set; the watch
  then failed only on the copy off the host, which this machine had not made since 2026-12-24.
- **The first browser run ended in a timeout** at the sign-in button, before it changed anything:
  the workstation's graphics card drew no frames. The software driver of
  `scripts/browser-frames.ts` let the second run pass.
- **The first fetch found nothing,** which shows that the container reaches the feed and no more. The
  second was added for that reason.

## What it does not cover

- **The Production host:** nothing ran there.
- **The restore of step 1's set,** the import's only way back: not run.
- **The `ssh` forward and the token's `read` line** as `egp-switch-on.md` writes them: the machine's
  own `vm.sh tunnel` and an existing token stood in for them. Step 10 was not run.
- **The wait of step 9:** the files were deleted on the day of the import, with no copy off the host.
- **A weekly run:** both fetches were asked for by hand.
- **A notice new to the site:** the fetches created no Announcement. The second one's was among the
  151, and a page that answers without its text leaves the text already held, with no error
  (`src/lib/egp-source.ts` `readPage`). So it shows both pages answered and the Announcement written,
  not that new text was read.
- **The watch's messages about the importer:** none was due.
- **The application's error lines from 10:02:** the watch, which leaves out those of the start,
  counted 0 at its checks up to 10:18. The unit's journal held 8 lines of error priority at 10:19,
  and the disk was put back before they were read.

## What stays on the rehearsal machine

Nothing of this run: the copy of the disk took the disk's place at 10:24. Started from it, the machine
served Release 1.2.5 on PostgreSQL 18.7, both units `active`, 0 failed, with the seven sets it had
before, and was stopped at 10:25. The expired test certificate authority came back with it, so the
next rehearsal that goes through its proxy first runs `scripts/rehearsal/stand-in.sh test-ca`.
