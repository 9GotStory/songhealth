# Running Songhealth: what is done, when, by whom and on whose approval

One person keeps this site: the Product Owner, who is also the Operator (`GLOSSARY.md`). Claude Code
does much of the work. This document says what has to be done and who approves it. The steps and
commands are in the runbooks it names. It comes from spec #506, as the Product Owner cut it down on
2026-12-23 (#506 comment 8000751094).

| What | When | Who does it | Who approves | Steps |
|---|---|---|---|---|
| [Security review](#the-monthly-security-review) | every month | Claude Code | the Product Owner decides on each finding | below |
| [Release](#a-release) | when there is something to release | Claude Code | the Product Owner the version, the Operator every change on Production | [`production-foundation.md`](production-foundation.md) §7.7, §7.12 |
| [Rollback or fix](#when-a-release-goes-wrong) | when a Release goes wrong | Claude Code | the Operator, each time | `production-foundation.md` §7.12 "The rollback" |
| [Hotfix](#a-hotfix) | when a fix cannot wait for `main` | Claude Code | as a Release | below |
| [Incident](#an-incident) | when it happens | the Operator, with Claude Code | the Operator | below |
| [Restore drill](#the-restore-drill) | every six months | the Operator, with Claude Code | the Operator, each time | `production-foundation.md` §7.10 |
| The e-GP importer's switch-on | once, when the redesigned Announcements pages are live | Claude Code, the Administrator | the Operator, each command | [`egp-switch-on.md`](egp-switch-on.md) |

On the Production host an agent reads what its task needs, and changes something only once the
Operator has approved the exact command
([ADR 0012](../adr/0012-agents-act-on-production-with-the-operators-approval.md)).

## The monthly security review

Each review is one GitHub issue, "Security review <year>-<month>", also when it finds nothing. It
names each item below as "nothing new" or as a finding, and each finding with what it reaches on
this site. The repository is public, so a finding is written at class level, and what was read stays
outside: the hosts' versions and waiting updates, the keys' fingerprints and the login's scopes go
into a folder the issue names (`docs/agents/issue-tracker.md` "Record a security finding").

**How fast a finding is acted on:**

- critical, or already exploited, and it reaches the site: at once, before other work;
- high, and it reaches the site: on Production within 7 days of the day it was assessed;
- anything else: the next maintenance Release.

**Between two reviews**, notices come by e-mail to the Product Owner, who brings one to a session:
the [nodejs-sec](https://groups.google.com/group/nodejs-sec) group, PostgreSQL's `pgsql-announce`
list with its security tag, and GitHub's security alerts (Watch, Custom) of `withastro/astro` and
`emdash-cms/emdash`. Each cut reads the same four sources (`production-foundation.md` §7.7): the
fix #661 brought was six days old when a review found it, and Release 1.2.3 had gone out without it.

A fix is a ticket the Product Owner approves. A patch version needs that approval alone. A minor or
major version of Astro, EmDash, Node.js or PostgreSQL is planned as its own work. Never
`npm audit fix --force`.

**The list.** Every item was read once this way on 2026-12-23 and 2026-12-24 (#659).

| Item | How it is read | What to look for |
|---|---|---|
| Packages | `npm audit`, and `npm audit --omit=dev` | an advisory that is new since the last review, and whether the site runs that code |
| Astro, EmDash | the first command below, for `withastro/astro` and for `emdash-cms/emdash` | an advisory whose range holds an installed version of the package it names (`npm ls <package>` shows each: there can be several) |
| Node.js | [nodejs.org/en/blog/vulnerability](https://nodejs.org/en/blog/vulnerability) | a notice later than the pinned version. The `security` flag in `nodejs.org/dist/index.json` is not enough: it read `false` for 26.15.1, which fixed a critical fault (#661) |
| PostgreSQL | the second command below, for each 18.x later than the one `deploy/quadlet/songhealth-db.container` pins ([the releases](https://www.postgresql.org/docs/release/)) | any line, with its rating and whether it needs a database login (`PR:L`, `PR:H`) |
| Base images | `skopeo inspect --raw docker://docker.io/library/<image>:<tag> \| sha256sum`, for the Node image of `deploy/Containerfile` and the PostgreSQL image | a digest other than the pinned one: the tag was built again, usually for the system packages inside it |
| GitHub's alerts | `gh api repos/9GotStory/songhealth/secret-scanning/alerts --jq length` | anything but 0 |
| The history | [README "Secret scanning"](../../README.md#secret-scanning), "The whole history" | a finding: see below |
| `main`'s protection | `gh api repos/9GotStory/songhealth/rulesets/30341003 --jq '{enforcement, bypass_actors, rules: [.rules[].type]}'` | `active`, no bypass, and the rules `deletion`, `non_fast_forward`, `pull_request` and `required_status_checks` |
| Who can write to the repository | `gh api repos/9GotStory/songhealth/collaborators --jq '.[].login'`, and `…/keys --jq length` | the owner alone, and 0 deploy keys |
| The GitHub login agents use | `gh auth status` | its kind, scopes and expiry. Which login it should be is not decided (ADR 0012) |
| Agents' refusals | `jq -r '.permissions.deny[]' /etc/claude-code/managed-settings.json` | the rules ADR 0012 keeps: a push to `main`, a force push, `--no-verify`, an edit of the scanner's exceptions |
| Keys on the Production host | `ssh-keygen -lf ~/.ssh/authorized_keys`, in both of the accounts that act for Songhealth there: the Deployment account and the Operator's administration account | only keys the Operator knows. The deploy key Claude Code uses is the Deployment account's |
| Secrets on the Production host | `podman secret ls` | dates alone, never a value: a secret older than an event that should have changed it |
| The systems | on the Production host and the rehearsal machine: `cat /etc/os-release`, `podman --version`, `apt list --upgradable`, `ls /run/reboot-required` | the two run the same Ubuntu release and Podman version; no security update waits; no restart is pending. The answer is as old as the package lists: `ls -l /var/lib/apt/periodic/update-success-stamp`. The rehearsal machine is mostly off, so its administrator account reads them anew first (`sudo apt-get update`): on 2026-12-24 lists a month old showed no security update, and new ones showed many |

The two commands, as run on 2026-12-24. Each numbers its lines, so the last number is the count. Read
the list whole: a count taken from a shortened one was wrong in #659. An advisory has a line for each
package it names.

```bash
# <repository>: withastro/astro or emdash-cms/emdash; <since>: the last review's date, YYYY-MM-DD
gh api --paginate 'repos/<repository>/security-advisories?per_page=100' --jq '.[] | select(.published_at >= "<since>") | . as $a | .vulnerabilities[] | [$a.published_at[0:10], $a.severity, $a.ghsa_id, .package.name, .vulnerable_version_range, .patched_versions, $a.summary] | @tsv' | sort | nl

# <minor>: 7 for 18.7
curl -fsS https://www.postgresql.org/support/security/18/ | tr -d '\n' | sed 's/<tr/\n<tr/g' | grep '18\.<minor>[^0-9]' | sed 's/<[^>]*>/ /g; s/  */ /g' | nl
```

The login agents use, their refusals and the keys on the Production host replace #616's negative
tests, which described the split ADR 0012 ended. A secret is changed on an event, never by the calendar: a
leak known or suspected, a person or a device that loses access, or the end of the work a temporary
one was made for. Its steps are
[`runtime-secret-recovery.md`](runtime-secret-recovery.md) §9.1, for each secret and for the keys
and tokens beside them.

**A finding in the history.** The report stays outside the repository. The issue names the
finding's rule, its file, its commit and what kind of text it is, such as "a word in a sentence",
and never the text itself (#659 comment 8012736303). To judge it, an agent prints the line with each token that could be a
secret replaced by its length and its kinds of characters, and plain lower-case words kept (#506
comment 7859065548). The Product Owner then decides: an exception, which only they
write in `.gitleaksignore`, or a secret, which is treated as leaked.

## A Release

**The version** follows the largest change against the Release on Production. Claude Code proposes
it with its reason, and the Product Owner approves it before the cut.

- **PATCH:** a fix, a security patch, a dependency update or an internal change, with nothing new
  for people.
- **MINOR:** something new that leaves what exists working.
- **MAJOR:** a change that breaks something, or that asks staff or the Operator for more than the
  normal update.

A version is built once. The archive that was rehearsed is the archive that goes to Production, and
a version that failed its rehearsal or on Production is never used again: the fix takes the next
number. The archive of each Release that reached Production stays on the workstation, and the host
keeps the current one and the one before. Removing an older one from the host is a change the
Operator approves.

**Who checks it:**

- Claude Code rehearses every Release on Staging, the rehearsal machine.
- The Product Owner also checks a Release that changes the public pages, the Admin or stored data.
- The Operator approves every change on Production.

## When a Release goes wrong

Nothing is edited or built on Production. The ways out are a rollback and a new Release.

- **The Release changed no stored data:** roll the image back first, then fix.
- **It changed stored data:** fix forward with a new Release first. A rollback that restores the
  Recovery Set taken before the update loses what was written since, and the Operator approves it
  each time. After an EmDash migration it is the only way back. After a content model update alone,
  the image can go back by itself, where the rehearsal showed that the earlier Release serves on the
  new model.

The Operator may stop the site while deciding.

### A Release that changes stored data

A Release with an EmDash migration or a content model update says so, and names which. For it:

- the update, and the rollback with its restore, are rehearsed on Staging first;
- staff are told of the window beforehand;
- nobody writes during it: every account but the Operator's is disabled in EmDash's Admin, with the
  list of them kept outside the database, and only those accounts are enabled again after it;
- the freeze is confirmed before the Recovery Set is taken, and the set is checked before the data
  changes. The freeze stays through a failed update or a restore;
- a structure is added in one Release and the old one removed in a later one.

The rehearsal ran so for 1.2.0's content model update (2026-12-17, `production-foundation.md` §7.12).
The freeze is untried, and so is a Release with an EmDash migration: the EmDash 1.8.0 upgrade tries
both.

## A hotfix

- **`main` holds only what may go to Production:** fix it on `main` and cut a Release as usual.
- **`main` holds work that must not go up yet:** fix it on `main` first, then cherry-pick the fix to
  `hotfix/<version>`, a temporary branch from the tag of the Release on Production. That path
  carries no change of stored data. The rehearsal, the checks and the approvals are the same.

The second way has not been used, and its tools are changed when the first such branch is needed: CI
runs on a pull request into `hotfix/*` and not on a push to it, `release.ts cut` refuses a commit
that is not on `main`, and `release.ts pinned` one that is on neither `main` nor a feature's
integration branch.

## An incident

- **SEV-1:** the site cannot serve, somebody is known or suspected to have got in, or data is lost or
  leaked. Work starts as soon as it is known.
- **SEV-2:** the site serves, and part of it is wrong. Work starts the same working day.

The order: contain it, tell those it affects, recover, verify, close. What an agent may do on
Production stays as ADR 0012 says, in a SEV-1 too. When what goes wrong is the e-GP importer,
its pause switch contains it (`production-foundation.md` §7.14).

Each incident has one file, `docs/incidents/<date>-<slug>.md`: what happened, when, what was done
and what changes because of it. It holds no secret, no personal data and nothing that helps an
attacker. A SEV-1 is reviewed within a week, looking for causes and never for blame. An incident of
the host itself belongs to the host's own project, and the file here records what it did to
Songhealth.

## The restore drill

Every six months the Operator approves a window, and a Recovery Set brought back from the copy off
the host is restored on the Production host (`production-foundation.md` §7.10). The last one ran on
2026-12-13, so the next is due by 2027-06-13. The same steps run on Staging first, with Staging's own
set, and again whenever the recovery tools change. No production Recovery Set and no production
secret ever goes to Staging. The next run on Staging also tries the steps of
[`runtime-secret-recovery.md`](runtime-secret-recovery.md) §9.1 that are still "untried as written"
and that Staging can try (Product Owner, #660 comment 8036622577), and the one of
`production-foundation.md` §7.12, the restore that fails under the earlier PostgreSQL, as one
sequence (#674 comment 8048987120), and, if the e-GP importer's switch-on has not come first, the
making and the revoking of a token as [`egp-switch-on.md`](egp-switch-on.md) "Before" and step 10
have them.
