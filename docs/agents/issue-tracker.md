# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues. Use the `gh` CLI for all operations.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for multi-line bodies.
- **Read an issue**: a ticket whole, `gh issue view <n> --json title,state,labels,body,comments`; a spec through the [bounded read recipe](#bounded-issue-and-evidence-reads), expanding the needed body/comment from its saved response.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` with appropriate `--label` and `--state` filters.
- **Make an issue a sub-issue of a parent**: `gh issue create --parent <parent> ...`, or `gh issue edit <parent> --add-sub-issue <child>` afterwards (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>` (database id, as in **Blocking** below). Without sub-issues, put `Part of #<parent>` at the top of the child body.
- **Comment on an issue**, in this order:
  1. `node scripts/leak-check.ts <file>`, which passes the file first (`scripts/post-check.ts`, a Claude Code hook, runs it before the post where it is installed, and then it needs no run by hand: README "Private names"), as it passes a pull request's body ("Pull request bodies" below): the pre-commit hook sees no comment (#289 retro: one of two comments was posted before it was checked). It reads the file against the private rules, `~/.config/songhealth/private-rules.toml`, which the Product Owner keeps outside the repository (README "Private names"; #527), and, while `scripts/migration.ts` exists, against the Legacy site's newest export.
  2. `gh issue comment <number> --body-file <file>`, on its own, with the file's whole path, which the hook reads.
  3. `node scripts/comment-readback.ts <comment id> <file>`, which says whether the posted body is the file (#421 retro: a read-back by hand met a trailing empty line twice) and prints the words that cite the comment, with its day, to copy (#701 retro).
- **Write as if anyone could read it**: the repository is public (since 2026-10-29, but for 2026-12-16 to 2026-12-22), and what goes into it, its issues and its pull requests keeps one rule: no address or name of the host, no account name, no personal data, and nothing the leak check refuses (#527 comment 7756660321).
- **Record a security finding** at class level, under that rule: the problem, what it reaches and the fix. The requests and the full results stay outside the repository, in a folder under `~/.local/state/songhealth-qdev/`, and the issue names that folder (#183).
- **Record a Product Owner decision** on the issue it decides, as a comment, when it is made: what was decided, the PO's words quoted, and the date. When the Product Owner picks an offered option, quote its label and its description: the description is the scope they agreed to. The change does that scope, and anything more is a new pending confirmation (#128 retro: the comment listed a step the chosen option did not name, so the review, which checks the change against the comment, could not catch it). A fresh session's `/implement` and `/code-review`'s Spec reviewer read it there with the issue; the PR body repeats it.
- **Link a decision that moves work** to another issue: the receiving issue cites the decision's comment (`#<n> comment <id>`), so code and PRs can cite it without a search.
- **List pending confirmations** (choices a ticket made that the Product Owner has not yet decided) as one checklist comment on its issue, so a later session finds them with the ticket, and ask the Product Owner after `/code-review`'s fixes and before the final evidence run: an answer can change the page, and the code cites the decision's comment. A `/code-review` finding left unfixed is one when it breaks a documented standard, departs from the spec or the ticket (CODING_STANDARDS "Public pages"), or changes what people see (#176 retro: a finding on a spec's test line reached the Product Owner only after the evidence round). A baseline smell left as it is, a judgement call on the code's shape, is not one: the pull request's "Review (self-review)" lists it with its reason (#149 retro: fixing every smell to spare a question doubled the follow-up review, and one smell still reached the Product Owner as a question about where a function lives). Each item names its options, what each one costs and gives, and the recommended one with its reason, weighed against the screenshots, so the Product Owner can decide in one reply (#63 retro: the reasoned pass changed three of six recommendations). Ask in the session with the same options, costs and reasons, in the Product Owner's language: they decide from the chat, and the comment is the record (#64 retro: a one-line-per-item ask in the chat cost a round trip). When a recommendation departs from a document the Product Owner wrote or accepted, such as `docs/design/DESIGN.md`, say what that document's rule rests on and how each option relates to the Product Owner's own sources, such as a decision, the prototype they picked from, or the Figma frame that `docs/design/homepage-concept-v1.md` describes (#105 retro: the icon-size ask left out that the draft's slots were not the frame's, and the Product Owner asked again). A confirmation about what a check or a command answers gives the whole table of its answers and asks the rule (CODING_STANDARDS "Exposure"), so that one reply settles the rows no review has reached yet (#631 retro: two rounds of questions for one rule). Record the answer as a decision, as above, then make the change that cites it, then run the evidence once at the final head. The PR body repeats both. Choices that follow an accepted page's precedent are not pending: the PR body lists them under "Built on precedent" (CODING_STANDARDS "Public pages").
- **Publish a spec written from a prototype** (`/to-spec`), or a ticket that builds a shared piece (`/to-tickets`): once what [publishing-specs.md](publishing-specs.md) lists holds.
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close** an issue on the Product Owner's ask, once its ticket's `/retro` is done (Product Owner, 2026-10-31): `gh issue close <number> --comment "..."`
- **Branches**: a ticket's work goes on `feat/<feature>-<ticket>-<slug>` and its retro on `chore/<feature>-retro-<ticket>`, such as `feat/006-145-thai-keep-together` and `chore/006-retro-145`. Each starts from the feature's integration branch, which its pull request targets: `005-wordpress-migration` for Feature 005, `008-homepage-redesign` for Feature 008, `009-news-post-redesign` for Feature 009, `012-about-contact-pages` for Feature 012, `013-ita-pages` for Feature 013, `014-light-tile-cards` for Feature 014, `015-search-404` for Feature 015, `016-production-ready` for Feature 016, `018-feedback-form` for Feature 018, `020-egp-procurement` for Feature 020, `021-illustration-redesign` for Feature 021. An integration branch is named `<feature number>-<name>`, the pattern CI's push trigger matches (`.github/workflows/checks.yml`). A feature's first ticket creates it from `main` and pushes it (`git push origin main:refs/heads/<feature number>-<name>`), and that ticket's first commit names it here, as #175 did. A standalone ticket, part of no feature, goes on `feat/<ticket>-<slug>` and its retro on `chore/retro-<ticket>`, both from `main`, which their pull requests target, as #164 and #169 did; its pull request body opens with `Builds #<ticket>:`.
- **A feature's merge into `main`** (a Release is a production version, `GLOSSARY.md`): a feature reaches `main` once the Product Owner accepts it on its spec issue. `release/<feature>-to-main` starts from the integration branch and adds the feature's README line, which cites the acceptance comment. Its pull request into `main` merges with `--match-head-commit`. Then the runtime is promoted to the merge, the model-update step runs, verify reports PASS and residue NONE, and the integration branch is deleted (Feature 003: #114).

The repository is `9GotStory/songhealth`; `gh` infers it automatically when run inside this clone.

## Pull request bodies

A ticket's pull request fills `/pr`'s template (Summary, Evidence, Merge Danger) in this order, as PRs #131–#139 do. Leave out a section with nothing to say.

1. `Builds #<spec> (Feature N, <name>) and #<ticket> ([F00N-NN]).`, then one sentence on what the change gives its user. An issue the ticket says its pull request closes, such as a follow-up the change ends, is written "Ends #<n>" with what ends it, never with a closing keyword: it closes on the Product Owner's ask with the ticket, after its `/retro`, and a closing summary's next step names that ask (#343 retro: the ticket said "#334 is closed by the pull request", and the `/implement` summary recommended "Closes #334").
2. `## Summary`: the smallest view that shows the change (a tree, a diff sketch, pseudocode), then:
   - `### Decisions`: a table of each decision and its source (`PO, #<n> comment <id>`, or a spec section).
   - `### Built on precedent`: each choice that follows an accepted page or ticket, with that precedent.
   - `### Beyond the ticket`: what the change does that its ticket did not list, and why.
   - `### Review (self-review)`: the `/code-review` findings per axis and the commits that fix them, each finding left as it is with the decision that keeps it, and each later commit that was not reviewed again.
   - `### Version-specific facts`: each version-specific conclusion a decision rests on, with its version and source path (CLAUDE.md "Current documentation").
   - `### For the next tickets`: what a later ticket of the feature must build or check differently because of this one, with a link to its note on that ticket's issue. A ticket this change leaves alone gets no note, and a process lesson goes in the document it changes (#194 retro, comment 6741439448). `/pr` posts the notes before it opens the pull request, citing the ticket rather than the pull request, so the section links only notes that are there (#147 retro). `/pr` first runs `node scripts/leak-check.ts <file>...` on the pull request's body and each note, which the pre-commit hook cannot see (#180 retro). It reads the private rules and, while `scripts/migration.ts` exists, the newest `~/.local/state/songhealth-migration/WordPress.*.xml`, the export that hook reads (#196 retro). `/to-spec` runs the same check on a spec that gives a page new interface text, before it publishes the spec: the text reaches a commit later, where the hook stops it. A public institution's name that an export text equals joins `PUBLIC_NAMES` in `scripts/migration/leak-check.ts` on the Product Owner's word (#240 retro, comment 6787006436).
3. `## Evidence`: **Before**, the first failure of the red run, verbatim; **After**, the same check passing at the final head, with the commit `dev-runtime-verify.sh` reported. Then the screenshots, as a table of `https://github.com/9GotStory/songhealth/blob/<evidence commit>/<file>?raw=true` images from `scripts/evidence-branch.sh`, which prints one row for each `before-<name>.png` with its `after-<name>.png`; `node scripts/pr-body.ts <template> <its output> <body>` puts them and the heights into the body, then runs the leak check; each seam's cases as pseudocode; and the result of every check at the final head.
4. `## Merge Danger`: the door, then the blast radius, ending with what reaches production.

**Evidence log.** From the red run on, `/implement` appends each run the Evidence will cite to `.tmp/<ticket>/evidence-<ticket>.md` in the workspace clone (`/home/thanakorn/dev/songhealth`), whose `.tmp` git ignores, with the runs' outputs and screenshots beside it (#298 retro: a session's scratchpad goes with the session, and `/pr` can run in a later one): the output file, whose own time is the run's, the command, the commit, and the output's decisive lines (the first failure, the pass and skip counts, the verify and residue lines, a script's own report, the exit status of a check that prints nothing decisive). A hand-off ticket's log also states each run's UTC time, since its record cites them, as `<time> <file>` read from the file (`LC_ALL=C date -u -r <file> +%FT%TZ`; #368 retro item 4), and `node scripts/log-times.ts <log>` holds each against its file before the record cites it (#682 retro: four times in one log were written from memory). Each sub-agent of `/code-review` and of the frontend gate writes its whole report to `.tmp/<ticket>/reviews/` itself, at the path its brief names, `<sha>..<sha>-<axis>.md` for a review's, and the log names the file, for `### Review (self-review)` (#693 retro: the session had kept digests, and a finding on the menu's telephone number reached neither the Product Owner nor the pull request); before the pending confirmations go out the log lists every finding in them with its outcome: the commit that fixed it, the confirmation that asks it, or the decision that settles it (#552 retro: the log kept a digest, and a matter of taste reached the Product Owner only with the pull request). `/pr` writes these sections from that file, which outlives a context compaction (#126 retro: `/pr` searched a 6 MB transcript four times for the red run and the `add` output; #180 retro: a 7.5 MB one for the review reports). A ticket takes the before screenshots of the pages it changes before its first commit, and puts them with the after images on its evidence branch (`scripts/evidence-branch.sh`; Product Owner, 2026-12-27, #693 retro: until then a feature's first ticket took every page's). A ticket whose before images stand on another ticket's branch passes that branch to `scripts/evidence-branch.sh --before-from`, with a folder of its after images alone (#371 retro), and `--after` when the folder holds its captures under the names `scripts/capture-screenshots.mjs` gave them (#395 retro: two tickets renamed them and filtered `captures.txt` by hand). A hand-off ticket's log opens with what its record's first lines state: `node --version`, `git log -1 --format='%h %s'` of the head under test, and `dev-runtime-verify.sh`'s last two lines (#287 retro: a session that stopped for twelve hours gave T021 the suite's time, and the record's Node version and the head's origin had no line in the log). Its record takes its heights from the table `scripts/evidence-branch.sh` prints and its contrast from `scripts/measure-text-contrast.ts --all-text --fold`'s closing lines, whole, in place of cells typed by hand (#318 retro: the per-text lines ran to 109 a page). Which before/after pairs are identical, and where the others differ, comes from the `pairs:` lines that script prints after the heights; a reading "the same" as a ticket's, and the round's lowest, from `scripts/contrast-compare.ts` on the saved outputs (#397 retro: the record said every closing line equal its ticket's where 8 of 13 were, and two widths of a Homepage that differed had no log line). The record quotes whole the blocks the scripts print for a whole round, in place of a count or a list of pages typed from their per-file lines: `pairs by case:` for the pairs; `node scripts/evidence-pairs.ts --against <dir> <earlier tickets' evidence branches, newest first>` for each after image against its ticket's own; `node scripts/contrast-compare.ts --folders <ticket's dir> <round's dir>...` for every reading against its ticket's, its totals for a `DESIGN.md` line that sums them (#421 retro: the review's findings included a page missing from the identical list, "but two" for six readings, and a §13 total that drifted from the record).

**Reading evidence (#192/#193 retros).** For a spec, logs and tracker readback,
follow the [bounded read recipe](#bounded-issue-and-evidence-reads). For a Homepage timeout,
[README's diagnostic run](../../README.md#homepage-diagnostics) records named phases and native
JSON/trace artifacts without changing the normal suite's settings.

## Bounded issue and evidence reads

For a spec read or evidence handoff, project before printing (#193 retro, Product Owner
comment 6722771184; a ticket is read whole, #194 retro, comment 6741439448). Fetch once into a new scratch directory, then consume that completed file in
the same sequential command. A failed fetch exits before the read. This keeps full bodies out of
the initial tool result and preserves the response for a selected excerpt:

```bash
(
  set -e
  mkdir -p .tmp
  issue_read_dir=$(mktemp -d .tmp/issue-read.XXXXXX)
  printf 'Raw issue: %s/issue.json\n' "$issue_read_dir"
  gh issue view 193 --json number,title,state,url,labels,body,comments > "$issue_read_dir/issue.json"
  node --input-type=module - "$issue_read_dir/issue.json" <<'NODE'
import { readFileSync } from "node:fs";
const issue = JSON.parse(readFileSync(process.argv[2], "utf8"));
console.log(JSON.stringify({
  number: issue.number, title: issue.title, state: issue.state, url: issue.url,
  labels: issue.labels.map(({ name }) => name),
  bodyCharacters: issue.body.length, commentCount: issue.comments.length,
  latestComments: issue.comments.slice(-5).map(({ url, body }) => ({
    url, characters: body.length,
  })),
}, null, 2));
NODE
)
```

Replace `193` with the intended issue. Read the full required spec before implementation, using
bounded excerpts from the saved body and the relevant decision comments. Print a selected range
(such as 2,000 characters), its full length and whether more remains; continue until the required
content is accounted for. The five-comment list is a preview, not a completeness check for older
decisions. With a connector response, project its structured fields before returning them; retain
raw HTML/other response fields only in scratch or the tool store.

Parallelize independent fetches. A file consumer, JSON parser, comment readback or PR-body builder
runs after its writer has completed successfully; issue creation/comment publication returns its
receipt before targeted readback begins. Print receipt/body-match metadata on success and a bounded
mismatch excerpt on failure. An empty or partial file is a failed read, not evidence to proceed.

For logs, begin with the evidence index and decisive lines, then read the relevant bounded range.
Size the combined output of a batch, rather than allowing each child read a full output budget.
Read minified source as a bounded snippet around the match. Use the saved response for follow-up
reads so repeated context loads do not repeat the
fetch or dump whole documents.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above.

## Wayfinding operations

`/wayfinder`'s: [wayfinding-and-pr-triage.md](wayfinding-and-pr-triage.md#wayfinding-operations).

## Pull requests as a triage surface

`/triage`'s flag and commands: [wayfinding-and-pr-triage.md](wayfinding-and-pr-triage.md#pull-requests-as-a-triage-surface).
