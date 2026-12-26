# The switch-on of e-GP Announcements (Feature 020)

How the office's procurement history goes in, the 20 procurement Announcements staff posted leave
the site with their Documents, and the e-GP importer starts (spec #680 "The history, and the
switch-on"; #687). It is done once on Production, in one sitting, with one step left for a later
day.

**Status: rehearsed on the rehearsal machine on 2026-12-26**, twice (#687,
[`docs/evidence/687-switch-on-rehearsal.md`](../evidence/687-switch-on-rehearsal.md)); **not run on
Production.** It waits for the redesigned Announcements pages to be live there (spec #680) and for
the Product Owner's word.

**Approvals (ADR 0012).** Every step marked **change** alters Production. Whoever runs it states the
exact command, its target and its way back, and runs it only once the Operator has approved that
command; one approval covers one command. A restore and step 9 are destructive: each needs a
separate approval, with its recovery plan. An unexpected output stops the work and goes to the
Operator. A step without the mark only reads.

| Step | What | | Its way back |
| --- | --- | --- | --- |
| 1 | a Recovery Set | **change**: the site stops for about a minute | none needed; the oldest of the seven sets goes |
| 2 | the history import | **change** | restore step 1's set, for as long as it is kept (below) |
| 3 | the 20 old Announcements and their Documents go to the trash | **change** | `put-back` |
| 4 | the redirects | **change** | `undo-redirects` |
| 5 | the check | | |
| 6 | the pause switch off | **change** | turn it on again (`production-foundation.md` §7.14) |
| 7 | a fetch by hand for the days since the files | **change** | pause, which drops a run under way; the Announcements it made stay, and each can be Hidden |
| 8 | the watch | | |
| 9 | on a later day, the 20 files are deleted for good | **change, destructive** | only a Recovery Set that still holds them |
| 10 | the token is revoked | **change** | make a new one |

## Before

- **The Release** on Production carries Feature 020, and its content model update has run
  (`production-foundation.md` §7.12 "A Release that changes the content model"; the update prints
  `applied: announcements: field hidden`). The importer is paused there, as it is on every new
  installation (§7.14).
- **When.** Not from 02:30 Asia/Bangkok until the night's Recovery Set is kept (§7.12 "When"). e-GP's
  feed is closed from 08:30 to 17:00, so step 7's fetch waits for 17:05 when it is asked for by day.
  Steps 2 to 5 took under three minutes on the rehearsal machine, each time.
- **Nobody writes** in the Admin from step 1 until step 5 has passed: a restore of step 1's set loses
  what was written since.
- **On the workstation:** a checkout at the Release's commit with `npm ci`, the Node `package.json`
  pins, and the folder of the pulled notices, which stays outside the repository until step 5 has
  passed on Production.
- **The token (Administrator).** Admin → ตั้งค่า → API Tokens, with the `admin` scope. Making it is a
  change of its own on Production, approved as such. The Operator types it into a 0600 file; it goes
  into no chat, issue or command line.

The commands run on the workstation and reach the application through one SSH session that forwards
only the host's `127.0.0.1:4321`, as the go-live's import did (`wordpress-cutover.md`). Setup, in the
checkout:

```bash
HISTORY=~/.local/state/songhealth-egp/2026-12-22    # on the Operator's workstation: raw/, pages/ and details.jsonl
TOKEN=<a file outside the repository, in a folder of mode 0700>
ORIGIN=http://127.0.0.1:14321
(umask 077; IFS= read -rs token && printf '%s\n' "$token" > "$TOKEN")
```

and in a second terminal, open until step 5 has passed. The first line must print the Production
host's own name, as its private record gives it, and any other name stops the work:

```bash
ssh <the Deployment account>@<the Production host> hostname
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:14321:127.0.0.1:4321 <the Deployment account>@<the Production host>
```

`scripts/rehearsal/vm.sh tunnel`, the rehearsal machine's forward, takes the same port: while it is
open, the second line ends with an error, and nothing below may run. Step 9 and an undo on a later
day need both blocks again, with a new token once step 10 has revoked the first. The two `ssh` lines
are untried as written, and the switch-on tries them; the token's page, here and in step 10, is
tried at the next restore rehearsal on Staging (`lifecycle.md` "The restore drill"), if the
switch-on has not come first.

A command that stopped part-way is run again: `import` sends the whole history again, and each other
one reads the site and does what is left. Each exits 0 when it did all of it, 1 on a refusal, a
failure or an address that does not answer as it should, 2 on a wrong command line. Whatever ends
with 1 goes to the Operator, with what it printed; where that begins with `stopped before changing
anything:`, nothing was changed.

## The steps

**1. A Recovery Set.** The night's run by hand (§7.9), as the Deployment account on the host:

```bash
systemctl --user start songhealth-recovery-set.service
cat ~/.local/state/songhealth/nightly-recovery-set.json    # "result": "ok", "complete": true, and the set's name: write it down
```

**2. The history import.** First the counts, which reach no site, then the import:

```bash
node scripts/egp-switch-on.ts import "$HISTORY" --dry-run
node scripts/egp-switch-on.ts import "$HISTORY" --origin "$ORIGIN" --token-file "$TOKEN"
```

```text
the pulled files: 176 notices, listed 178 times
e-GP Announcements: 151 (138 end on a winner notice, 8 on a cancellation, 5 plans, 0 on another notice), 4 without text
imported: 151 created, 0 rewritten
```

The first two lines come from both commands. Run again, the import prints `0 created, 151 rewritten`.
From here until step 3 the 17 procurements show twice.

**3. The old Announcements and their Documents** go to the trash, and their addresses answer as
missing until step 4:

```bash
node scripts/egp-switch-on.ts take-out --origin "$ORIGIN" --token-file "$TOKEN"    # in the trash: 40 now, 0 already
```

**4. The redirects,** the table the Product Owner checked (#687 comment 8084935689; `REDIRECT_TABLE`
in `scripts/egp-switch-on/plan.ts`): the Legacy address, the Announcement's and the Document's of
each old notice go to the e-GP Announcement of the same project, or to `/announcements` for the three
auction sales. The 20 Legacy redirects are changed, so that no address passes through two. A file's
own address gets none. It refuses while an e-GP Announcement of the table is not on the site. A line
`was sent elsewhere before: …` names a redirect somebody had changed since the migration, which an
undo does not bring back: write it down.

```bash
node scripts/egp-switch-on.ts redirect --origin "$ORIGIN" --token-file "$TOKEN"    # redirects: 40 made, 20 changed, 0 removed, 0 already as wanted
```

**5. The check,** which changes nothing:

```bash
node scripts/egp-switch-on.ts verify --origin "$ORIGIN" --token-file "$TOKEN"
```

```text
redirects: 60 of 60 answer a 301 to their target
targets: 17 of 17 answer 200
old entries still on the site: 0
e-GP Announcements: 151 published, 0 not published
other published procurement Announcements: 0
```

It exits 1, and names what is wrong, for the first three lines alone. The last two are read by eye,
since the command does not know how many there should be: 151 published, and none of another kind. An Announcement the last line names was posted by staff after
the 20 and goes to the Product Owner. The writing may start again.

**6. The pause switch off (Administrator).** §7.14 "Turning it off". The page "ประกาศจาก e-GP" must
then name the next weekly run on its line "รอบประจำสัปดาห์ถัดไป": opening the page is what puts that
run in the schedule. From here the importer runs each Sunday at 19:00 until it is paused.

**7. A fetch by hand (an Editor or the Administrator),** on the same page: from 22 ธ.ค. 2569, the
files' last day, which may not have been whole, to today, 31 days at a time and one fetch after the
other. By day the page says "รอเวลา 17:05 น."; it is done at "เสร็จแล้ว", with no "ข้อผิดพลาดล่าสุด".
"ประกาศที่พบ" may be 0: the rehearsal's fetch of 22 to 26 December read every feed and found none. If
more than 180 days have passed since that day, every one of them is still asked for by hand, since
the weekly run reads the last 180 only.

**8. The watch,** as the Deployment account, once the fetch has finished and the next check has run
(at most five minutes):

```bash
grep egpSwitchedOnAt ~/.local/state/songhealth/watch.json    # the time of the first check after step 6
```

Monday's weekly report names the time the last run finished, which is the page's "เสร็จ" in UTC
(§7.11). No message about the importer is due.

**9. The 20 files, on a later day.** The Product Owner chose to delete them for good (#687 comment
8084935689, answer 3). Wait until a night's Recovery Set taken after step 5 is kept and copied off the
host (§7.9 "Reading a night's result"), so that a set holds both the new content and the files.
The Operator approves this step on its own, with that set's name as the recovery plan:

```bash
node scripts/egp-switch-on.ts delete-files --origin "$ORIGIN" --token-file "$TOKEN"    # files: 20 deleted, 0 already gone
```

It refuses while an old entry is out of the trash, or another entry uses one of the files: as it is
published, in a change nobody published, or in the trash. It does not read the menus, the sections and
the site's settings, nor an entry's older revisions. It exits 1 and names each file whose
address still answers once it is deleted: EmDash keeps what its storage did not give up for a later
cleanup, so run it again the next day, and until it exits 0 the file is public. Afterwards
`put-back` refuses (`20 files are deleted: only a Recovery Set brings them back`). The sets kept from before this step,
on the host and in its backup, hold the files until they are removed in their turn.

**10. The token (Administrator)** is revoked on the API Tokens page, and `rm -- "$TOKEN"` removes its
file.

## Undoing it

In the reverse order of the steps, each on the Operator's approval, and only as far back as needed:

1. **The importer:** turn the pause switch on (§7.14). This alone is enough when what goes wrong is
   what e-GP sends.
2. **The redirects,** before the old entries, which they would hide:

   ```bash
   node scripts/egp-switch-on.ts undo-redirects --origin "$ORIGIN" --token-file "$TOKEN"    # redirects: 0 made, 20 changed, 40 removed, 0 already as wanted
   ```

   A redirect somebody has sent elsewhere since is left, and named.
3. **The old Announcements and Documents,** published again under the date each had:

   ```bash
   node scripts/egp-switch-on.ts put-back --origin "$ORIGIN" --token-file "$TOKEN"
   ```

   ```text
   back on the site: 40 now, 0 already
   old addresses: 60 of 60 answer as before the switch-on
   ```

   It refuses while the redirects still hide them, and exits 1 when an address does not answer as it
   did: a page, or for a Legacy address the 301 to its Announcement.

4. **The import,** or a deleted file: restore the Recovery Set of step 1, or for a file one that still
   holds it, as §7.6 says. It takes the whole site back to that moment: what was written since is
   lost, the importer is paused again when the set is step 1's, and a token the set held works again,
   so revoke it again. The set is gone from the host seven nights later, and one night sooner for
   each set taken by hand since; the copy off the host keeps it longer, and §7.12 "When `--restore`
   is refused because the set has gone" says how it comes back. The restore takes only a set of the
   image the site runs then, so after a later Release the unit goes back to the set's image first
   (§7.6). The watch keeps the time of the switch-on, and sends its message about the importer once
   14 days have passed since then (§7.11). It is a restore over live data: a separate approval, and the Operator's
   decision against leaving the e-GP Announcements and hiding the wrong ones. This restore was not
   part of the rehearsal; §7.6's restore itself has run on the rehearsal machine (#674) and on
   Production (§7.10).

## Afterwards

`scripts/egp-switch-on.ts`, its folder and its tests are temporary: they leave the repository, with
the pulled files, once the Product Owner has accepted the switch-on on Production. This file then
says what was run and when.
