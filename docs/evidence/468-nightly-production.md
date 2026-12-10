# #468 evidence: the nightly Recovery Set, its copy off the host and the alerts, on the Production host (Feature 016)

**This is the Production host.** The nightly Recovery Set, Songhealth's watch and the host's side
of them run there for real since 2026-12-04, with the workstation off. The copy off the host
followed on 2026-12-09, once the data-governance approval was recorded. Claude Code ran Songhealth's
steps as the Deployment account. The Operator ran every root step. The Product Owner read each
message in the host's alert channel and answered each decision. This is a self-run record, not an
independent review, and not the Product Owner's acceptance. The procedures it followed are
[`production-foundation.md`](../operations/production-foundation.md) §7.9 and §7.11 and
[`production-host-contract.md`](../operations/production-host-contract.md) items 3 and 4.

**Class level.** The repository is public (spec #450). This record names no address, account name
or provider of the host, no detail of the private network, and neither the alert channel's service
nor the off-site store's. Each step's whole output is kept outside the repository, because it holds
those. The comments on #468 cited below give each step at the same level as here.

- **The Release:** 1.0.0, image
  `localhost/songhealth-app:1.0.0@sha256:6522bfdd1428b425f0fa3d033777381579c10a1c1e96b34b82523651fd4b7f5a`,
  `deploymentConfigCommit` `12bbece`. The nightly run, the watch and their units ran from
  `~/songhealth-checkout` at `12bbece`, made by §7.8 step 3's archive route: the host has no git.
  Its 638 files each equal the commit's.
- **The decisions** (#468):
  - 1 to 4, comment 7403308859: the host's existing alert channel in place of an email;
    Claude Code prepares the host's part in the host project's workspace and the Operator runs it;
    two stages around the data-governance approval; Release 1.0.0's folder kept by the workstation
    and one more copy of the Operator's;
  - 5, comment 7403550757: every document that said "email" follows decision 1, and the two code
    texts wait for the next change to the watch (Not covered);
  - stage 1's plan, approved whole: comment 7403756624;
  - AC7's night: comment 7429140766, then comment 7589583537;
  - stage 2's plan, the retention and the recovery targets: comment 7589583537.
- **Who did what:**
  - The Operator installed the host's alert command, its relay and their units; wrote `host.env`;
    installed the central backup's job; ran the backup's drill; and renewed the host project's
    configuration backup twice.
  - Claude Code wrote those files and their tests in the host project's workspace, and ran every
    Songhealth step over SSH as the Deployment account, with its own key from #466.
  - The Product Owner read the messages in the channel and answered each decision.

## The steps

| Step | Done by | Result | #468 comment |
| --- | --- | --- | --- |
| H1–H4 the alert command, its relay, `host.env` | the Operator | installed; the relay failed once in its unit's sandbox and was fixed (Deviations) | 7404552582 |
| S1–S3 the checkout, the units, the first check | Claude Code | 638 files equal `12bbece`'s; both timers enabled; 10 ok, 2 not judged | 7404552582 |
| D1 the application stopped by hand | Claude Code | the notice answered; a failure and an "ok again" sent | 7404552582 |
| D2 `--fail-at check` | Claude Code | the night's own message sent; the watch sent nothing more | 7404552582 |
| D3, D3b the weekly report and a long message | Claude Code | 1 part, then 4 parts; all six messages arrived | 7404552582 |
| N the first night | nobody | kept its set; an administrator session was open (AC7 below) | 7429140766 |
| F Release 1.0.0's second copy | the Operator | 7 of 7 files read back on each copy | 7429140766 |
| G the host's configuration backup, stage 1 | the Operator | passed with the five new files | 7429140766 |
| N3 AC7's night, 2026-12-07 | nobody | kept its set, no session from the workstation | 7589583537 |
| O1–O4 the central backup's job | the Operator | 7 sets taken, 6 kept; status `ok` | 7589583537 |
| S4, D4 the watch reads the copy, and its failure | the Operator, Claude Code | 12 ok; "failing", then "ok again" | 7589583537 |
| R2 the first night with the copy | nobody | the night's set off the host at 04:15 | 7589583537 |
| G2 the host's configuration backup, stage 2 | the Operator | passed with the job's four files | 7589583537 |

## Criterion 1: the timer's own run, the notice, the downtime and the size

The account's journal, read on 2026-12-10, shows every run since 2026-12-04. Each night below was
started by `songhealth-recovery-set.timer` at 03:00:00–03:00:03, ended `ok`, and published its set
complete.

| The night of | Set | Bytes | Application stopped | Run |
| --- | --- | --- | --- | --- |
| 2026-12-05 | `2026-12-04T200004Z` | 339,549 | 52.8 s | 53.2 s |
| 2026-12-06 | `2026-12-05T200001Z` | 677,959,794 | 53.8 s | 54.1 s |
| 2026-12-07 | `2026-12-06T200000Z` | 677,959,805 | 64.6 s | 64.9 s |
| 2026-12-08 | `2026-12-07T200000Z` | 677,959,803 | 80.1 s | 80.4 s |
| 2026-12-09 | `2026-12-08T200002Z` | 685,109,799 | 68.9 s | 69.3 s |
| 2026-12-10 | `2026-12-09T200002Z` | 685,112,451 | 68.2 s | 68.6 s |

- **The size.** The first night held the validation state alone. The WordPress import of 2026-12-05
  (#450) made a set of about 678 MB, nearly all of it `media.tar`; content added since brings it
  to 685 MB.
- **The downtime,** from the stop to the application healthy again: 52.8 s before the import, then
  53.8 to 80.1 s. The rehearsal machine's sets by hand stopped it for 45.8 to 61.6 s with about 1 GB
  of synthetic pictures (#464). As there, the start step takes most of it.
- **The prune.** From the night of 2026-12-09 each run removed the oldest set beyond seven. The
  seven kept on 2026-12-10, two of them the go-live's smaller sets below, hold 3.9 GiB (`du`), and
  the disk is 21% used.
- **Runs by hand.** On 2026-12-05 the same unit ran by hand three times for the go-live (#450): T028's
  set, and the sets before and after the import, 39.9 to 53.4 s. Their sets went into
  `~/recovery-sets` with the nights' (§7.9 "Running it by hand"), and the host's backup took them
  too; the prune removed the first of them on 2026-12-10.
- **The notice.**
  - D1 stopped the application by hand on 2026-12-04. `node scripts/stack-check.ts --stopped`
    ran from the workstation at a commit whose stack-check files equal `12bbece`'s. N1 to N6
    answered 503 with the proxy's notice, I1 403 and R1 302, and P1 got no answer from outside the
    private network: all passed.
  - On the night of 2026-12-10, the timer's own stop answered 11 requests with 503
    between 20:00:05Z and 20:00:55Z, inside its stop from 20:00:02Z. This was read from the access
    log, by status and time only. No request reached the five earlier nights' stops.

## Criterion 2: the approval before any set left the host

- The data-governance approval is #450 comment 7550347033, created 2026-12-09T12:03:01Z: the
  Product Owner's option A, the off-site store encrypted on the host, with the key and the store's
  credentials kept apart.
- Until then `host.env` named no backup status, and the host had no job for the folder of finished
  sets (decision 3). The watch reported the copy off the host as "not judged".
- The central backup's first status for the folder is 2026-12-09T13:21:29Z, after the approval.

## Criterion 3: the backup's status, read by the account and the watch

- The host's job runs daily at 04:15 Asia/Bangkok, after the night's set. Its status file is mode
  644, readable by the Deployment account, and `host.env` names it as `SONGHEALTH_BACKUP_STATUS`.
- After the night of 2026-12-10 it read
  `{"time": "2026-12-09T21:16:05Z", "result": "ok", "newestSet": "2026-12-09T200002Z"}`: the job's
  own run had taken that night's set about 65 s after its timer.
- The watch's first check with it, by hand: `12 ok, 0 failing, 0 not judged`. To 2026-12-10 21:33,
  305 checks ran, and none left the copy off the host not judged.

## Criterion 4: forced failures, their messages, and no credential

Each message went through the host's alert command, and the Product Owner read it in the host's
channel.

- **The alert command** (decision 1) only queues the message, and exits 0 once it is queued. A
  root-side relay sends it through the host's existing notifier, in numbered parts when it is
  longer than one message takes. The account cannot read the channel's credential.
- **D1, the application stopped by hand** for 64 s. The watch sent "the application's readiness
  failing", then "ok again: the application's readiness".
- **D2, a failed nightly run:** `nightly-recovery-set.ts --fail-at check` by hand. The site was
  down 51.2 s. The set was taken, checked and removed. The run sent "the nightly Recovery Set failed
  at check", and its result says `alerted: true`. The watch's next checks sent nothing more for that
  night, and its "ok again" came after the next night kept its set.
- **D3b, a long message:** a synthetic message of 10,735 bytes went out in 4 parts, in 8 s.
- **D4, the copy off the host failing:** the Operator pointed the job at a missing repository with
  a runtime drop-in. The job failed and its status said `failed`. The watch sent "the copy off the
  host failing"; with the drop-in removed and the job run again, "ok again: the copy off the host".
- **Arrival:** the Product Owner read all six messages of stage 1, "ได้รับครบ 6 ข้อความ", and D4's
  messages on 2026-12-09.
- **No credential.** On 2026-12-04 the account could not read the channel's credential. On
  2026-12-10, with the central backup's job installed, it could read none of the channel's
  credential, the repository's password and the store's configuration. A search for lines
  shaped like a credential found none in the account's journal since 2026-12-04, its state and
  configuration files, the status file, the relay's journal (the Operator's read) and the
  workstation's outputs.

## Criterion 5: the weekly report

The watch sent "weekly health report, 2026-12-07" on Monday 2026-12-07 at 08:03:02, at its first
check after 08:00. The Product Owner read it in the channel. D3 had sent one by hand on 2026-12-04.

## Criterion 6: Release 1.0.0's folder off the host

Decision 4: the workstation's folder, `~/.local/share/songhealth/releases/1.0.0/`, is one copy off
the host. The Product Owner chose one of the Operator's other computers for the second, when no
existing backup space came to hand: "เครื่อง Windows (แนะนำ)" (comment 7429140766, Deviations). Its
place is not recorded. Each copy's seven files were read back against one list, 7 of 7 OK on each:

| SHA-256 | File |
| --- | --- |
| `64eb6900092d7f3dc9dca8f1d02dd169cd61ca7312984f7055a5d0aedc2cff8e` | `record.json` |
| `f2aee0cf135029ee3ec906950fb03c2272b7a89f4202adaba6433399ae2296a3` | `recovery/docs/operations/administrator-recovery.md` |
| `0efd1054dd34ac8ee764535ec3969fa7c53ec72e314892f73a491abb2db27bbb` | `recovery/docs/operations/production-foundation.md` |
| `5c17730ba76a36bdd440ebbaef1ba575041b0c2021e605820e9d332adb0cf53b` | `recovery/docs/operations/production-host-contract.md` |
| `3ab1c37c134e39267b53204a2fba5a707066081bc16cec76abd034bf672e5a39` | `recovery/docs/operations/runtime-secret-recovery.md` |
| `cdfbe89c709e119208f41d021d6b0c4faababc586de5d33f36c45feb64effe8c` | `songhealth-app-1.0.0.oci.tar` |
| `908a34567478cdad0095b76908acfc10ae66a63c3f508183375dfd4b20de2b57` | `songhealth-app-1.0.0.oci.tar.sha256` |

The folder holds no secret, certificate or credential (#465).

## Criterion 7: a night with no session from the workstation

- **The night of 2026-12-07** is AC7's night. The timer started it at 03:00:00, and it kept its set.
  The Deployment account's journal shows no login from 02:30 to 04:00, and the Operator made none:
  "ข้อ 1 ไม่ได้เข้า".
- **Two nights before it did not count.** On 2026-12-05 and 2026-12-06 an administrator session of
  the Operator's from the workstation stayed open through the window. Each was closed, and the Product Owner moved AC7's night on (comments 7429140766 and 7589583537).
- The host's own console login, local to the machine and not from the workstation, stayed open
  throughout.

## Criterion 8: the retention and the recovery targets

Put to the Product Owner on 2026-12-10 with the figures of criterion 1 and these:

- off the host, 6 sets after the job's first run, 664.7 MiB of raw data (the Operator's read);
- the recovery point: about 24 h from the sets on the host, and about 25 h from the copy off the
  host, which follows the set by 1 h 15 min.

The answers (comment 7589583537):
- **Retention:** 30 daily and 12 monthly off the host, as contract item 3 started them, and seven
  sets on the host.
- **Recovery targets:** kept. The copy off the host's extra hour is accepted. The recovery times
  stay targets: #469's drill measures the one on the same host against its 1 h. No ticket yet
  drills the 1 working day on a new host; the comment's "the two recovery times … until #469's
  drill" said more than #469 holds (corrected in comment 7589874747).

## The other notes this ticket received

- **From #460** (comment 7216121364): the install order held: `host.env` with the alert command
  before the timer was enabled. Retention off the host is the backup's own setting. The notice was
  read with `stack-check --stopped`, and `--fail-at` ran by hand only.
- **From #462** (comment 7251258845): the watch checks every 5 minutes at minute 3, 8 and so on.
  The copy off the host is judged `ok` in the journal, not "not judged", with `newestSet` a set's
  name. A night whose own message was accepted was not announced again. No `NODE_EXTRA_CA_CERTS`
  was needed: Node's own store trusts the Ministry's certificate.
- **From #464** (comment 7264757654): the downtime and the disk are compared in criterion 1.
- **From #465** (comment 7266291537): the folder of criterion 6.
- **From #466** (comment 7361715952): the contract's seven gaps were closed by decisions 1 to 4 and
  stage 2.

## Deviations

- **The relay's first message failed in its unit's sandbox (H3).** Each `ReadWritePaths=` folder is
  a mount of its own inside the sandbox, so a rename between two failed with `EXDEV`. The synthetic
  tests had run outside it. The queue moved inside the spool, under one `ReadWritePaths=`, and a
  new test runs the relay in the unit's own sandbox: red with the same error first. The waiting
  message went out once the fix was installed.
- **D3b was not in the approved plan.** D3's report was short enough for one part, so a long
  synthetic message tried the split, on Claude Code's judgement: one more message, no stop, no set.
- **D1's outside address was read on the host,** not given by the Operator as the plan said. It
  was passed on the command line and never printed.
- **AC7's night moved twice** (Criterion 7).
- **The Release folder's second copy is on a computer, not in a backup space.** Decision 4 named
  an existing backup space of the Operator's choice; none came to hand, and the Product Owner chose
  the Windows computer (Criterion 6).
- **The first copy of the host's configuration backup failed to start twice** in stage 1: a line
  pasted from the chat broke, and the step's heredoc was lost. Nothing was captured either time,
  and the block passed once it went as a file.
- **`host.env` was written twice,** by decision 3: the status file's line came with stage 2.

## Not covered here

- **A restore from the copy off the host** is #469's (T028 and the recovery times).
- **Two code texts still say "email"**: the head comment of `scripts/watch.ts` and the weekly
  report's line in `scripts/watch/plan.ts`. The host runs them from `12bbece`, and they change with
  the next change to the watch (decision 5).
- **`scripts/deployment.ts` needs git in the checkout** (§7.12), and the Production host has none.
  The next Release's update meets it: git on the host or a change to the tool.
