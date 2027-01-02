# Songhealth

เว็บไซต์สำนักงานสาธารณสุขอำเภอสอง (Songhealth District Public Health Office website) — clean-rebuild implementation.

**Current implementation**: one server-rendered Astro 7.4.14 application with EmDash 1.1.0 as its
integrated CMS/Admin, backed by PostgreSQL 18.7.
- **Feature 001 `platform-foundation`:** delivered the canonical platform. Its production deployment
  sources (rootless Podman + Quadlet) and recovery sources are committed and reviewed. Its runtime
  gate T022 (production durability) ran on the Production host and passed (#467), and the Product
  Owner accepted it (#467 comment 7402852229). T028 (recovery drill) ran there on 2026-12-13
  (#469), and the Product Owner accepted it with its one deviation (#469 comment 7671212831; see
  §11 of [docs/operations/production-foundation.md](docs/operations/production-foundation.md)).
  T030 to T032 are recorded (#470), and the evidence index is
  [specs/001-platform-foundation/evidence/README.md](specs/001-platform-foundation/evidence/README.md).
  The Product Owner accepted Feature 001 on that index on 2026-12-13 (#470 comment 7673701845).
- **Feature 002 `cms-content-model`:** complete. The Product Owner gave it Final Acceptance on
  2026-10-29, and it was merged into `main`. For T032, the Product Owner waived the staff session
  and accepted the automated Admin journeys as the SC-007 evidence.
- **Feature 003 `public-website`:** complete: the public website and the Homepage (spec #51,
  tickets #52–#67). The Product Owner gave it Final Acceptance on 2026-11-01 (#51 comment
  6559139711), and it was merged into `main`. The development runtime keeps the demo dataset until
  the Product Owner asks for its removal.
- **Feature 004 `ita`:** complete: ITA, with MOIT entries and their Evidence in the CMS, the
  `/ita` pages, search and the staff checklist (spec #121, tickets #122–#128, ADR 0006). The
  Product Owner gave it Final Acceptance on 2026-11-03 (#121 comment 6606337870), and it was merged
  into `main`. The fiscal years before 2570 and 2570's 6-month Round arrive with the WordPress
  migration (Feature 005).
- **Feature 006 `frontend-design`:** complete: the public design settled on real content, with Thai
  titles that keep compound words whole, the Featured picture whole, a shorter phone Homepage, Post
  pages in two columns and an Activity's photos as folding thumbnails (spec #144, tickets
  #145–#151, ADR 0007). `docs/design/DESIGN.md` v1.0 records it with the code. The Product Owner
  gave it Final Acceptance on 2026-11-05 (#144 comment 6660349967), and it was merged into `main`.
- **Feature 005 `wordpress-migration`:** complete: the script that plans, imports and verifies the
  Legacy site's content from a reviewed Classification list, redirects from the old addresses,
  filters that offer only terms with items, and the cutover runbook (spec #174, tickets #175–#185,
  ADR 0008). The Product Owner gave it Final Acceptance on 2026-11-09 (#174 comment 6737259420), and
  it was merged into `main`. The production import and the cutover ran at the go-live of 2026-12-05
  (#450 comment 7429292308); WordPress's retirement stays NOT AUTHORIZED (`09` §18).
- **Feature 007 `frontend-refinement`:** complete: detail refinements of the accepted design: a
  compact header with an icon-only menu below 1024 px, a one-line current breadcrumb on phones,
  cards that open from their whole surface, a compact Homepage Quick Access, ร้องเรียน kept whole
  in Thai titles, a two-row phone pager, an outlined clear action in the filter forms, and News and
  Health Content posts without an empty trailing row (spec #190, tickets #191–#198).
  `docs/design/DESIGN.md` v1.1 records it with the code. The Product Owner gave it Final Acceptance
  on 2026-11-10 (#190 comment 6759434955), and it was merged into `main`.
- **Feature 008 `homepage-redesign`:** complete: the Homepage and the header and footer of every
  page redesigned in the "bold modern" look the Product Owner chose from a prototype, on the
  existing colours and radii, in Noto Sans Thai until Feature 021 (#693): a deep green field with the hero and the Services, a
  Leadership strip, Latest News, the Current Announcements with date tiles, Health Topic chips, the
  Health Service Discovery band, five Activities, the contact card, a Service's icon, and motion
  that stops with the visitor's reduced-motion setting (spec #239, tickets #240–#250).
  `docs/design/DESIGN.md` v1.2 records it with the code, and
  `docs/evidence/250-homepage-redesign-evidence-round.md` its evidence and what that does not
  cover. The Product Owner gave it Final Acceptance on 2026-11-13 (#239 comment 6841960594), and it
  was merged into `main`.
- **Feature 009 `news-post-redesign`:** complete: the News, Health News and Health Content lists
  and the Post page of a News, Activity or Health Content item redesigned after the Homepage as
  built, in the look the Product Owner picked from a prototype: a list's heading on the deep green
  field with its cards over the field's edge and the newest item large, and a post's header on the
  field with its picture in a white frame and its text on the page's colour. Every address, read
  and behaviour stays (spec #280, tickets #281–#287). `docs/design/DESIGN.md` v1.3 records it with
  the code, and `docs/evidence/287-news-post-redesign-evidence-round.md` its evidence and what
  that does not cover. The Product Owner accepted it on 2026-11-15 (#280 comment 6891402807), and
  it was merged into `main`.
- **Feature 010 `activities-announcements-documents`:** complete: the Activities list, the
  Announcements list and an Announcement's page, and the Document repository and a Document's page
  redesigned after the Homepage and Feature 009's pages as built, in the look the Product Owner
  picked from a prototype: each list headed on the deep green field, `/activities` with the News
  lists' cards, `/announcements` with the Homepage's rows, `/documents` with rows that hold their
  file's download, and an Announcement's and a Document's page with the Post page's header and one
  card over the field's edge. Every address, read and behaviour stays (spec #311, tickets
  #312–#318). `docs/design/DESIGN.md` v1.4 records it with the code, and
  `docs/evidence/318-activities-announcements-documents-evidence-round.md` its evidence and what
  that does not cover. The Product Owner accepted it on 2026-11-17 (#311 comment 6936494700), and
  it was merged into `main`.
- **Feature 011 `health-reports-services-health-services`:** complete: the Health Information hub,
  the Health Reports list and a Health Report's page, the Service catalog and a Service's page, and
  the Health Service directory and a Health Service's page redesigned after Feature 010's pages as
  built, in the look the Product Owner picked from a prototype: each list headed on the deep green
  field, `/health` with the Homepage's Quick Access tiles, `/services` with the Homepage's
  Frequently Used Service cards, `/health-services` with rows that open the map, `/health/reports`
  with rows dated by fiscal year, and a Health Report's, a Service's and a Health Service's page
  with the Post page's header and one card over the field's edge that holds first what a citizen
  came for. Every address, read and behaviour stays
  (spec #338, tickets #339–#346). `docs/design/DESIGN.md` v1.5 records it with the code, and
  `docs/evidence/346-health-reports-services-health-services-evidence-round.md` its evidence and
  what that does not cover. The Product Owner accepted it on 2026-11-19 (#338 comment
  6999055380), and it was merged into `main`.
- **Feature 012 `about-contact-pages`:** complete: the About pages, the Contact page and a Basic
  Page redesigned after Feature 011's pages as built, in the look the Product Owner picked from a
  prototype: the About Document pages, `/about/leadership`, `/about/personnel` and `/contact`
  headed on the deep green field, the About Document pages with the Document repository's rows,
  Leadership with a featured first leader and white cards, Personnel with a white panel per unit,
  `/contact` with Office Contact's details in a white card, and a Basic Page on `/pages/{slug}`,
  `/about/organization` and `/about` with the Post page's header, `/about` with its six sub-pages
  as the Homepage's Quick Access tiles. Every address, read and behaviour stays (spec #365, tickets
  #366–#372). `docs/design/DESIGN.md` v1.6 records it with the code, and
  `docs/evidence/372-about-contact-basic-page-evidence-round.md` its evidence and what that does
  not cover. The Product Owner accepted it on 2026-11-21 (#365 comment 7060805067), and it was
  merged into `main`.
- **Feature 013 `ita-pages`:** complete: the ITA pages redesigned after Feature 012's pages as
  built, in the look the Product Owner picked from a prototype: the landing `/ita` and a fiscal
  year's page headed on the deep green field under the label "ITA", the landing with a white card
  per fiscal year, a fiscal year's page with a white row per MOIT and its "MOIT n" tile, and a
  MOIT's page with the Post page's header, its table of contents in a white panel and its
  Requirement cards over the field's edge. Every address, read and behaviour stays (spec #392,
  tickets #393–#397). `docs/design/DESIGN.md` v1.7 records it with the code, and
  `docs/evidence/397-ita-pages-evidence-round.md` its evidence and what that does not cover. The
  Product Owner accepted it on 2026-11-23 (#392 comment 7092932555), and it was merged into
  `main`.
- **Feature 014 `light-tile-cards`:** complete: the light row tile and `/health`'s and `/about`'s
  cards, in the look the Product Owner picked from a prototype. Every row tile turns light and the
  rows share one tile, flat `surface-soft` with its icon, a MOIT's number or an Announcement's day
  in `brand-primary`: a Document's file tile, a MOIT's, a Health Report's, a current
  Announcement's date tile and a Health Service's. A closed Announcement's tile is white with a
  thin edge and grey lines, and `/health` and `/about` show their destinations as the Service
  catalog's cards. Every address, read and order stays (spec #417, tickets #418–#421).
  `docs/design/DESIGN.md` v1.8 records it with the code, and
  `docs/evidence/421-light-tile-cards-evidence-round.md` its evidence and what that does not
  cover. The Product Owner accepted it on 2026-11-24 (#417 comment 7120317286), and it was merged
  into `main`.
- **Feature 015 `search-404`:** complete: Search and the 404 page, the last two public pages in
  the earlier look, redesigned after the Homepage and Features 009 to 014's pages as built, in the
  look the Product Owner picked from a prototype. `/search` opens on a list's deep green field
  under the label "ค้นหา", with the site's white search pill under its heading. With results, the
  groups and the count sit on a white card over the field's edge, and each result is one link over
  its row, its light row tile holding its kind's icon. Each empty state is a white card over the
  field's edge. The 404 page opens on the field under the label "ขออภัย", with the search pill and,
  under it, the links "กลับไปหน้าแรก" and "ติดต่อเรา". While its field has focus, the whole pill
  takes the `accent-warm` ring, on the Homepage too. The matching, the groups and their counts,
  every address and the 404 page's status stay as they were (spec #432, tickets #433–#436).
  `docs/design/DESIGN.md` v1.9 records it with the code, and
  `docs/evidence/436-search-404-evidence-round.md` its evidence and what that does not cover. The
  Product Owner accepted it on 2026-11-25 (#432 comment 7151135270), and it was merged into
  `main`. With it every public page has the new design.
- **Feature 016 `production-ready`:** complete: the Production host made ready, and then live.
  - The workstation's tools and the rehearsal machine came first, then the Production host's
    install.
  - Feature 001's runtime gates T022 and T028 ran on that host.
  - The nightly Recovery Set, its copy off the host and the alerts were seen to work.
  - One update and one rollback ran from the runbook (spec #450, tickets #452–#470).
  - The go-live of 2026-12-05 came before the last tickets: the production import and the
    cutover ran, and Release 1.0.1 served the public until 1.1.0 (Feature 018, #516) replaced it.

  [docs/operations/production-foundation.md](docs/operations/production-foundation.md) and
  [docs/operations/wordpress-cutover.md](docs/operations/wordpress-cutover.md) record what was
  built and run. The hand-off is #450 comment 7673682291, with what it does not cover. The Product
  Owner accepted the feature on 2026-12-13 (#450 comment 7673965226), and it was merged into
  `main`.
- **Feature 018 `feedback-form`:** complete: the Feedback page, `/contact/feedback`. A visitor
  sends a complaint, a compliment or a suggestion, which goes as an email to the complaints
  officer's mailbox; the website keeps no copy (ADR 0010). The page shows a Reference number with
  a button to copy it. A honeypot, an hourly cap and an Origin check guard it, and a failed send
  raises the Operator's alert. `/complaint-compliment` leads to it (spec #512, tickets #513–#516).
  The Production host serves it since 2026-12-13, from Release 1.1.0 on
  ([production-foundation.md](docs/operations/production-foundation.md) §7.12). The Product
  Owner accepted it on 2026-12-14 (#512 comment 7684076345), and it was merged into `main`.
- **Feature 020 `egp-procurement`:** its data and Admin part is complete. The site reads the
  office's procurement notices from e-GP and publishes each as an e-GP Announcement; staff can only
  hide one (ADR 0013). An Admin page fetches a range of days by hand and shows the last run, a
  weekly run does the rest, and the Administrator's pause switch stops both; a new installation
  starts paused (spec #680, tickets #681–#687 and #721).
  [docs/operations/egp-switch-on.md](docs/operations/egp-switch-on.md) is the switch-on on
  Production, and `docs/evidence/687-switch-on-rehearsal.md` its rehearsal. The Product Owner
  accepted this part on 2026-12-26 (#680 comment 8096125429), and it was merged into `main`. It
  goes to Production in one Release with Feature 021's redesign, not before. How an e-GP
  Announcement looks on the redesigned pages, and the switch-on, are tickets still to be opened.

A checked task marker in `specs/` records completion only; acceptance is a separate state,
evidenced per artifact. Runtime testing targets the single development runtime documented below,
at `http://127.0.0.1:4324`.

## Rules and authority

[`CLAUDE.md`](CLAUDE.md) is the repository's only rules file: authority order, workflow, merges,
Context7 documentation checks, engineering principles and runtime rules. The authority order is:
1. Product Owner decisions.
2. `docs/website-modernization-docs/current/`: Product and behavior truth (`00`–`09`) and technical
   architecture ([10-system-blueprint.md](docs/website-modernization-docs/current/10-system-blueprint.md)).
3. `GLOSSARY.md` and `docs/adr/`: the domain language and decisions.
4. Specs and tickets in GitHub Issues.

`specs/001-platform-foundation/` and `specs/002-cms-content-model/` are the accepted records of
Features 001 and 002. They are history: Git history and removed code never define requirements.

## Development workflow (Claude Code + Matt Pocock's skills)

On 2026-10-29 the Product Owner retired Spec Kit, the Constitution and `AGENTS.md`. Development
uses Claude Code with Matt Pocock's skills ([mattpocock/skills](https://github.com/mattpocock/skills))
and their workflow:

```
/grill-with-docs → (/prototype) → /to-spec → /to-tickets → /implement (/tdd + /code-review) → /pr → /retro
```

- **Where things live:**
  - specs and tickets in GitHub Issues of `9GotStory/songhealth`, with the five default triage
    labels;
  - the domain language in `GLOSSARY.md` and decisions in `docs/adr/`;
  - the skills' configuration in `docs/agents/`.
- **Who does what:** Claude Code implements, tests, self-reviews and merges in-scope PRs. The
  Product Owner decides scope, architecture, destructive operations, production deployment and
  feature acceptance, and as the Operator approves every change on Production: an agent may read
  the Production host's state, and runs a change there only once the Operator has approved the
  exact command
  ([ADR 0012](docs/adr/0012-agents-act-on-production-with-the-operators-approval.md)).
- **Commit checks:** `git config core.hooksPath .githooks`, once per clone, makes every commit
  pass `.githooks/pre-commit` (the pinned Node, formatting, Knip, typecheck, ESLint on the staged
  code files, the invisible-character scan, and ShellCheck when a shell script is staged) and
  `.githooks/commit-msg` (a `type(scope): ` subject). Both also keep
  [private names](#private-names) out, and the first keeps [secrets](#secret-scanning) out.
  `node scripts/check-setup.ts` reports a clone whose hooks are not enabled or whose Gitleaks is
  not the pinned version; `scripts/local-checks.sh` runs it. `scripts/check-node.sh` also stops
  `scripts/local-checks.sh`, `scripts/whole-suites.sh`, `scripts/evidence-round.sh` and
  `scripts/dev-runtime-env.sh`, and with it every runtime test, on another Node.
- **`main` is protected on GitHub** (#506 comment 8000751094): a change comes through a pull
  request whose `checks` and `windows-client` passed. No force push and no deletion, for anyone.
- **Workspace and runtime:** source development happens in `/home/thanakorn/dev/songhealth`
  (user `thanakorn`, UID 1000). The single development runtime is the one below
  (`http://127.0.0.1:4324`); no other development runtime, database or media store is created.
- **Sessions side by side:** a session working beside another keeps to its own worktree. Make it
  with `git worktree add .tmp/worktrees/<ticket> <branch>`: its dependencies take about 900 MB,
  so it stays on disk under the ignored `.tmp`, out of the RAM-backed `/tmp` (#194 retro). Install
  its own dependencies as [Prototype workspace](#prototype-workspace) shows, run
  `node scripts/with-build-inputs.mjs astro sync` there once, for typecheck, and
  `git worktree remove` it when the ticket's retro is done. They still share the one runtime:
  `--replace` in [the promotion steps](docs/operations/development-quadlet.md#promote-a-new-commit).
- **Production:** rootless Podman + systemd Quadlet
  ([docs/operations/production-foundation.md](docs/operations/production-foundation.md)). Feature
  001's runtime gates T022 (#467) and T028 (#469) ran on the Production host.
- **Running the site:** [docs/operations/lifecycle.md](docs/operations/lifecycle.md) says what is
  done, when, by whom and on whose approval: the monthly security review, Releases, rollbacks,
  hotfixes, incidents and the restore drill.

### Private names

What goes into the repository, its issues and its pull requests holds no private name: the
production host's address and names, its account names, the off-site store's provider, or another
system's configuration names (`docs/agents/issue-tracker.md` "Write as if anyone could read it").
`scripts/leak-check.ts` checks that with Gitleaks (8.30.1 on the workstation) and the **private
rules**, `~/.config/songhealth/private-rules.toml` (#527).

The Product Owner keeps that file, and it stays outside the repository with mode 0600. It holds one
rule for each name, in this form, where `(?i)` ignores case:

```toml
[[rules]]
id = "1"
regex = '''(?i)<the name, with a backslash before each . in it>'''
```

Each rule has an `id` of its own. The command refuses a file that gives two rules one id or holds no
rule, since Gitleaks would pass over them without a word (#527 comment 7798605921), and one that
others can read.

```bash
node scripts/leak-check.ts <file>...   # a comment's or a pull request's body, before it is posted
node scripts/leak-check.ts --tree      # every tracked file's name and text, such as after a new rule
node scripts/leak-check.ts --staged    # the staged changes: .githooks/pre-commit runs this
```

- **What it prints:** the file and the line of each finding, never the name. A file whose own name
  holds one is given by its number: among the files given, or in a list the message names, such as
  `git ls-files`.
- **A file's commits:** the first one also looks up each commit the text names and stops on one the
  repository lacks, such as a mistyped one (#708 retro). A digest is written after `sha256:`.
- **The commit's message:** `.githooks/commit-msg` runs the first one on it (Product Owner, #527
  comment 7797910399).
- **A post to GitHub:** `scripts/post-check.ts`, a Claude Code hook on this workstation, runs the
  first one on what a `gh` command posts, and stops the command when it does not pass (Product
  Owner, #527 comment 7799633818). The Product Owner installs it in `.claude/settings.local.json`.
- **The Legacy site's export:** the first two also run `scripts/migration.ts leak-check` on the
  newest export, while the repository holds that script.
- **Without the rule file,** as in CI, it passes and says that it read no private rules.
- **What it cannot see:** text in an encoding other than UTF-8, and what a picture shows or a
  compressed file, such as a PDF, holds.

### Secret scanning

Gitleaks scans every commit, with its default rules and `--redact=100` (#617; spec #506 D17).
GitHub's own secret scanning and push protection are on beside it since 2026-12-23 (#506 comment
8000751094). One version runs everywhere: `GITLEAKS` in
`scripts/secret-scan/plan.ts`, Fedora's package on the workstation and the release's own archive in
CI, refused unless its SHA-256 is the pinned one (`scripts/install-gitleaks.ts`).
`scripts/leak-check.ts` and `scripts/secret-scan.ts` refuse any other version.

```bash
node scripts/secret-scan.ts --staged                      # the staged changes: .githooks/pre-commit runs this
node scripts/secret-scan.ts --commits origin/main..HEAD   # each commit of a range, a merge's own lines too
node scripts/secret-scan.ts --ci                          # CI: each commit of the pull request or the push
```

- **What it prints:** the file, the line and the rule of each finding, and its commit in a range,
  never what was found. A finding, or a scan that could not be made, stops the commit or fails CI.
- **A secret found** is treated as leaked, since the repository is public: take it out, and the Product Owner decides its rotation
  ([runtime secret recovery](docs/operations/runtime-secret-recovery.md)). Taking it out of the
  history never replaces that.
- **A finding that is no secret** passes only as an exception in `.gitleaksignore`, Gitleaks' own
  file, which the history scan reads too. Each group of lines between blank lines names its reason
  and the Product Owner's approval, then its findings by fingerprint: `<commit>:<file>:<rule>:<line>`
  for one commit, or `<file>:<rule>:<line>` for any commit and the staged changes, the line counted
  in the new file. The command reads nothing while one lacks its grounds, and an inline
  `gitleaks:allow` excepts nothing.

  ```text
  # Reason: a sentinel value made up to prove non-disclosure.
  # Approved: Product Owner, #617 comment 7844977934.
  tests/node/example.test.ts:generic-api-key:12
  ```

  Agents never edit that file, nor skip the hook with `--no-verify` (ADR 0011, kept by ADR 0012): Claude Code drafts
  an exception and the Product Owner writes it.
- **What it cannot see:** what no diff holds, such as a file's name, a commit's message or a
  branch's name; text in an encoding other than UTF-8; and what a picture shows or a compressed
  file, such as a PDF, holds.
- **The whole history** (#617, 2026-12-18), read again at each
  [monthly security review](docs/operations/lifecycle.md#the-monthly-security-review): a mirror clone outside the repository holds every branch, tag and pull request; then
  `gitleaks git <mirror> --log-opts=--all --redact=100 --ignore-gitleaks-allow --gitleaks-ignore-path <checkout>/.gitleaksignore`,
  with the report kept outside the repository, and the merges' own lines
  (`git log --all --merges --cc -U0 | gitleaks stdin --redact=100 --ignore-gitleaks-allow`). The
  first scan's 26 findings were no secret (#617 comment 7844977934).

### Prototype workspace

Put new throwaway prototype builders and their working output under the ignored
`.tmp/prototypes/<ticket>/` directory. Run them from the repository root, for example
`node .tmp/prototypes/191/header.mjs`, so their paths to the repository's source are explicit.
`scripts/` holds maintained commands and is a Knip entry; a local untracked builder there joins
its dependency scan too (#191 retro).

Keep existing user prototypes in place. An isolated worktree lets implementation checks inspect
only the ticket's source when unrelated working files interfere. Start it at the intended baseline,
verify its branch/HEAD, and run checks and formatting there. Bootstrap a fresh worktree with its
own dependencies, using the Node/npm versions in `package.json` (#193 retro, Product Owner
comment 6722771184). Run this from that worktree; a root `node_modules` symlink can appear as an
untracked file despite `node_modules/` in `.gitignore`, which makes source scans fail with
`EISDIR`. The first check stops before installation touches such a link:

```bash
(
  set -e
  scripts/check-node.sh
  test ! -L node_modules
  npm ci
  test -d node_modules
  test -z "$(git ls-files --others --exclude-standard -- node_modules)"
  npm run build:check
  npm run typecheck
)
```

Success means an ignored dependency directory, followed by a passing build and typecheck. This
follows CI's build-before-typecheck order (`.github/workflows/checks.yml`) to generate Astro types.
Use `npm run format` to fix formatting: it includes the comment wrapper that Prettier alone omits.
`scripts/local-checks.sh <out-dir>` then runs every check of CI's Linux job, each with its time and its
output in a file.
Record the prototype's question, verdict and source context with its ticket; publishing the
prototype follows that ticket's scope.

A prototype is published on a `prototype/<name>` branch outside `main`: its builders under
`docs/prototypes/<name>/` and its record, `docs/prototypes/<name>.md`, in an ordinary commit that
passes the pre-commit hook once the branch adds `docs/prototypes/**` to `knip.jsonc`'s `ignore`.
Only what `scripts/leak-check.ts` passes goes there, as if anyone could read it
(`docs/agents/issue-tracker.md` "Conventions"). Build
a prototype on the demo dataset's content, or run the check on its data the day it is built: a
prototype built on Legacy site content publishes its builders and record alone, and its spec says
so (#250 retro: #239 promised the whole prototype as a primary source, and its data, pages and
screenshots had to stay on the machine).

## The development runtime

The single development runtime (Product Owner decision 2026-10-28; Feature 002 T036). Full
contract, procedures and failure handling:
[docs/operations/development-quadlet.md](docs/operations/development-quadlet.md).

| Resource | Value |
| --- | --- |
| Owner | local user `thanakorn` (UID 1000): rootless Podman + systemd **user** Quadlet units from `deploy/dev-quadlet/` |
| Origin | `http://127.0.0.1:4324/` — loopback only |
| Application | `songhealth-dev-app.service` → container `songhealth-qdev-app`: Astro 7.4.14 + EmDash 1.1.0 dev server on `node:26.15.1-bookworm-slim` pinned by digest (the production build base); npm 12.2.1 dependencies |
| Database | `songhealth-dev-db.service` → container `songhealth-qdev-db`: PostgreSQL 18.7 pinned by digest, database `songhealth_qdev`, least-privilege app role `songhealth_qdev_app`, no host port |
| Volumes | `songhealth-qdev-db-data`, `songhealth-qdev-media` (media at the application's stable `./media` path) |
| Source | `~/dev/songhealth-quadlet` — a full clone at a detached, promoted commit, bind-mounted at `/src` |
| Dev configuration | `deploy/dev-quadlet/astro.dev.config.mjs`: the canonical configuration plus the development-only T021 public-read fixture route (token-guarded, `astro dev` only; T037) |
| Secrets | podman secrets `songhealth-qdev-*`; development PAT `~/.local/state/songhealth-qdev/dev-pat`, role fixture PAT `~/.local/state/songhealth-qdev/role-fixture-pat` (a second native account, Author, for the T019/T020 role cases) and T021 route token copy `~/.local/state/songhealth-qdev/t021-route-access.json` (all 0600) |

```bash
# First install: from any checkout that contains T036. Afterwards: from the runtime's own
# checkout ~/dev/songhealth-quadlet, whose scripts always belong to the promoted commit.
scripts/dev-runtime-install.sh --sha <commit>   # install (converges; safe to re-run)
scripts/dev-runtime-update.sh --sha <commit>    # promote another commit (a Recovery Set first, the app stopped)
scripts/dev-runtime-model-update.sh             # give the database the seed's content model (a Recovery Set first)
scripts/dev-runtime-verify.sh                   # read-only checks, the content model included; ends with VERIFY: PASS|FAIL
scripts/dev-runtime-admin-activity.sh           # read-only: Admin pages opened in the last 10 minutes
node scripts/recovery-set.ts backup dev <dir>   # a Recovery Set of the stopped runtime; restore|check dev <dir>
scripts/dev-runtime-uninstall.sh [--purge]      # remove the units (keep data) | delete everything
```

Tests target the runtime with its own credentials, which are never printed or committed.
`scripts/dev-runtime-env.sh` runs a command with the origin and the credential file paths
(`docs/operations/development-quadlet.md`, Browser and API tests):

```bash
# ordinary suites (the role fixture enables the T019/T020 role cases; the dev Admin session
# enables the Admin UI journeys of cms-lifecycle-ui, cms-editor and cms-menus-ui); without a suite,
# every suite. playwright.config.ts runs them one worker at a time
scripts/dev-runtime-env.sh npm run test:browser -- tests/browser/<suite>.spec.ts
# every suite that reads a Homepage section or opens the Homepage, before the review of a change
# to the Homepage
scripts/dev-runtime-env.sh npm run test:browser:homepage
# the suites that name a page the change touches, or a page importing a changed component or
# library module, with the command that runs them (#339 and #600 retros)
node scripts/suites-for-change.ts <base>
# the cases a change edits or reaches through a changed helper, as file:line, with the
# `--repeat-each 3` command of the evidence round: before the full suite (#418 retro), or in its
# place when tests and documents alone changed (#385 comment 7743247080)
node scripts/changed-tests.ts <base>
# each suite the change edits, run whole, before /code-review: a case can pass by itself and fail on
# what an earlier one of its file left (#696 retro); and public-demo-dataset, which opens every list
# (#698 retro). Each waits for room in the memory
scripts/whole-suites.sh <runs-dir> <base>
# whether a suite's cases fail for the styles they are for: each named case against the page with
# one wrong style in it, before /code-review of a change to a page (#697 retro); each line gives the
# value the case read, and says of a style no check notices whether it changed the page (#707 retro)
# and, given the ticket's tables, first prints the rows no wrong style is for (#716 retro)
scripts/dev-runtime-env.sh node scripts/style-mutants.ts <suite> <list.json> <out-dir> [<table.md>...]
# after a red run saved to a file: each field a failed toEqual already passes on the old runtime,
# kept behaviour or a read that cannot fail (#394 retro)
node scripts/red-run-unchanged.ts <run output>
# T021 public reads, only through the coordinator, from a checkout at the promoted commit
scripts/dev-runtime-env.sh node tests/browser/run-cms-public-reads.mjs
# the evidence round of a promoted ticket, once, after /code-review's fixes: the browser suites,
# T021, verify and residue, each in a file of its own, with its temp folder on disk (#653 retro),
# and each failed case's page, its picture and text, in <out-dir>/<step>-failed (#695 retro); it
# refuses a workstation short of memory, and --wait reads the memory until there is room (#682
# retro). It refuses a ticket with no review report, or with a changed suite that has not passed
# whole and that --suites does not name (#701 retro), unless given --before-review; it refuses a
# runtime that holds what an earlier run left (#702 retro). --suites runs the suites it names with
# those of the shared parts, in place of the full suite (#693 retro), but for those whole-suites.sh
# has passed at the same commit (#697 retro)
scripts/evidence-round.sh <out-dir> [--wait] [--before-review] [--suites <suite>...]
# each time a hand-off ticket's evidence log states for a run file, against the file's own time
# (#682 retro)
node scripts/log-times.ts <evidence log>
```

Public-page suites (Feature 003) take `test` from `tests/browser/public.helpers.ts`. It guards
every page against third-party requests, and it provides the axe (WCAG 2.2 AA and page
structure, with every icon hidden from assistive technology), focus and reflow checks and the
desktop and 320 px viewports. A suite declares those checks with `testAccessibilityAndReflow` and
adds a case only for each further width its ticket names, as
`tests/browser/public-filter-form.spec.ts` does at 375 px. `tokenColor` gives a colour token as
the browser computes it, for a check of an element's colour (#197 retro).

A suite that needs its own published content starts from
`tests/browser/public-pagination.spec.ts`. Its `beforeAll` uses `devAdminActor`,
`createOwnedTerm`, `createSyntheticDraft` and `publishEntryAt` from
`tests/browser/cms.helpers.ts`, and its `afterAll` calls `removeSuiteFixtures` (#196 retro).

For JavaScript-disabled journeys, set `test.use({ javaScriptEnabled: false })` in the public
suite. The harness records this native option for its fixture context, including any additional
pages in that context. `expectNoAxeViolations` reports the JavaScript prerequisite immediately
for that context; run axe in JavaScript-enabled cases and verify no-script navigation separately.
This uses Playwright 1.63.0's native option fixture (`node_modules/playwright/lib/index.js`,
`javaScriptEnabled`), including `test.use` overrides.

### First browser interaction check

For a public interaction change, make the first tracer reach its accessible name, axe, keyboard
focus and real navigation before extending the change across components/contexts (#193 retro,
Product Owner comment 6722771184). Use the existing public HTTP seam and choose a case that reaches
what changed. `tests/browser/public-cards.spec.ts` is the worked example for whole-surface pointer
activation, title-named links, modified-click tabs and hidden controls across breakpoints.

The card example below selects one 320 px Activities interaction case and its native new-tab case.
The existing cases exercise the actual runtime; a passing click alone does not establish their
accessibility. Keep JavaScript-enabled axe and JavaScript-disabled navigation in separate cases.
Run serially through the normal environment wrapper, which honors another session's open
[development window](docs/operations/development-quadlet.md#a-window):

```bash
(
  set -e
  mkdir -p .tmp
  interaction_dir=$(mktemp -d .tmp/interaction-first.XXXXXX)
  printf 'Interaction evidence: %s\n' "$interaction_dir"
  git rev-parse HEAD > "$interaction_dir/test-client-sha.txt"
  git diff HEAD -- src/components tests/browser/public-cards.spec.ts > "$interaction_dir/test-client.patch"
  ~/dev/songhealth-quadlet/scripts/dev-runtime-verify.sh > "$interaction_dir/runtime-verify.log"
  interaction_status=0
  scripts/dev-runtime-env.sh node node_modules/@playwright/test/cli.js test \
    tests/browser/public-cards.spec.ts \
    --grep 'Activities whole-card links.*320px|native modified click' \
    --workers=1 --output="$interaction_dir/artifacts" \
    > "$interaction_dir/test.log" 2>&1 || interaction_status=$?
  printf '%s\n' "$interaction_status" > "$interaction_dir/exit-status.txt"
  tail -n 10 "$interaction_dir/test.log"
  exit "$interaction_status"
)
```

Keep the client SHA/patch and runtime verify result distinct. Adding `--list` to the selected
Playwright command previews the two cases without running fixtures (Playwright 1.63.0,
`node_modules/playwright/lib/program.js`). After the first interaction passes, expand coverage to
all affected kinds/contexts and run the required final suites. This selection changes no test
assertion, timeout, retry, fixture restoration or cleanup behavior.

### Homepage diagnostics

For a timeout in the existing all-sections Homepage case, use this selected diagnostic run
(#192 retro, Product Owner comment 6719407526). Its named steps distinguish native fixture setup,
page rendering, axe, keyboard focus and reflow. The test keeps its existing assertions, timeout,
retries and cleanup. Record the test-client SHA and the runtime's verified source separately:

```bash
mkdir -p .tmp
diagnostic_dir=$(mktemp -d .tmp/homepage-diagnostic.XXXXXX)
printf 'Diagnostics: %s\n' "$diagnostic_dir"
git rev-parse HEAD > "$diagnostic_dir/test-client-sha.txt"
git diff HEAD -- tests/browser/public-homepage.spec.ts > "$diagnostic_dir/test-client.patch"
~/dev/songhealth-quadlet/scripts/dev-runtime-verify.sh > "$diagnostic_dir/runtime-verify.log" &&
  scripts/dev-runtime-env.sh node node_modules/@playwright/test/cli.js test \
    tests/browser/public-homepage.spec.ts --grep 'with every section showing' \
    --workers=1 --reporter=json --trace=on --output="$diagnostic_dir/artifacts" \
    > "$diagnostic_dir/report.json" 2> "$diagnostic_dir/stderr.log"
```

The SHA and scoped patch distinguish committed source from edits to the selected case. The pinned
runner writes JSON directly, keeping npm's console preamble out of the report. Read
its `stats`, the selected result's `status`/`duration`, and the named `steps` first; inspect its
errors, stderr and trace where a phase failed or took unexpected time. Keep each run's directory
and exit status: a later passing run is separate evidence. The trace is available even on a pass
for timing inspection. Playwright 1.63.0's CLI/reporters and `test.step` support these artifacts
(`node_modules/playwright/types/test.d.ts`). Trace recording has a cost even when successful traces
are discarded with `retain-on-failure`; measure this selected run before broadening its use.

### Public-page evidence

Pull-request screenshots of public pages come from
`node scripts/capture-screenshots.mjs <out-dir> <path>...`. The script's header shows how to put
them on an image-only `evidence/` branch, so no image enters the code tree. While the demo dataset
below is installed, it fills every page, so the script alone captures a page with content. A state
the dataset does not hold, such as a Document whose file was deleted, takes its content from
`scripts/dev-runtime-env.sh node scripts/capture-with-fixtures.ts <fixtures-module> <out-dir>`. The
runner makes the module's synthetic content, captures the paths the module returns, and removes
everything it made. `scripts/hold-fixtures.ts <fixtures-module> [<minutes>]`, run the same way,
keeps the module's content up for a look in a browser instead, until it is stopped. A selector as a
third argument of the runner, such as
`'section[aria-labelledby=home-leadership]'`, captures that element alone on each page, to look at
one part of a long page. `--only <name-prefix>` keeps the pages whose capture's name starts with it,
for a selector the module's other pages lack. A module whose capture's name another module already
took into the folder stops before it captures. `scripts/screenshot-fixtures/news.ts` is the
example. The Admin's sidebar, as an Administrator, an Editor or an Author sees it, comes from
`scripts/dev-runtime-env.sh node scripts/capture-admin.ts <out-dir> [<role>]`.

To see which pages a change touched, `scripts/dev-runtime-env.sh node scripts/site-look.ts before
<dir>` takes every page of the demo dataset's site, on a phone with text at 200 % too, while the runtime
serves the base, and `after
<dir> [<address>...]`, once it serves the change, names each page that looks otherwise. It fails
while one of them is not among the addresses given.

Text on a gradient or over a decoration is read with
`node scripts/measure-text-contrast.ts [--fixtures <module>] [--all-text] [--fold] <path> <selector>...`
before the suites run: axe leaves such text unmeasured. It prints the lowest contrast under the
text's own pixels at five widths, then each text's lowest reading; its header says how. With
`--all-text` a selector is a surface, such as `'main .hero-band'`, or `main` for a whole page, and
every text on it is read, which is what a spec's or a hand-off's "every text" asks for; `--fold`
gives one closing line to the texts that differ only in their numbers. A page a fixtures module makes is
named `fixture:<capture's name>`. A focus ring over two surfaces, such as a card over
a hero's edge, or on a card that rises with focus, is read the same way with
`node scripts/measure-focus-contrast.ts [--fixtures <module>] [--style <css>] <path> <selector>...`
(CODING_STANDARDS "Public pages"); each reading names what it measured, and the command
exits 1 when a selector's element showed at no width.

The runtime holds the demo dataset: content marked `[ตัวอย่าง]` that fills every page for the
Product Owner's review. `scripts/dev-runtime-env.sh node scripts/demo-dataset.ts add` installs it
and `… remove` takes it away. It stays installed, the Product Owner's exception to the cleanup rule
below (`docs/operations/development-quadlet.md`, Demo dataset).

Latency evidence for a list that reads more than one page (ADR 0002, ADR 0004) comes from
`scripts/dev-runtime-env.sh node scripts/measure-latency.ts <fixtures-module> [runs]`. It times
the module's paths before and after making its synthetic content, then removes the content, and
prints a table for the pull request. `scripts/latency-fixtures/dated-lists.ts` is the example.

Whether a title fits a column comes from `node scripts/thai-title-widths.ts`. It prints how wide
each Thai word a title keeps whole (`src/lib/thai-title.ts`) is at each title size, in the site's
font. Compare it with the column at the tightest width before a spec or ticket says a title fits.

Admin login uses EmDash's development-only bypass (browsers accept passkeys only on a domain
origin, not `127.0.0.1`):
`http://127.0.0.1:4324/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin`. The services start
with the user session; linger is not enabled, so the runtime stops when the last session ends.

### Runtime rules

- One runtime, one database, one media store, one test target: `http://127.0.0.1:4324`
  (`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4324`). Never start a second Astro/EmDash server or
  stack for verification (`CLAUDE.md`, Runtimes). The one exception is
  `scripts/production-image-check.sh`, which runs the production image briefly against this
  runtime's data and removes it (Product Owner, #67 comment 6558196151;
  `docs/operations/development-quadlet.md`, Production image check).
- Interpret runtime results only against the commit `dev-runtime-verify.sh` reports. Source
  changes reach the runtime only through `dev-runtime-update.sh`: the runtime checkout is never
  edited in place.
- `setup/dev-bypass` (initial setup) runs once, during installation; it is not a test setup step.
- Never run `podman volume prune` / `podman system prune --volumes` while the runtime is stopped:
  that deletes the development database and media.
- Never run `podman image prune -a` / `podman system prune -a` as UID 1000. This account's
  storage also holds the accepted Feature 001 production image
  `localhost/songhealth-app:0.0.1@sha256:4cfccf41…`, and a rebuild cannot reproduce it.

### Deleted UID-1001 runtimes

On 2026-10-29 the Product Owner deleted every Songhealth runtime of account `multica-agent`
(UID 1001), without a backup (Feature 002 T037; evidence in
`specs/002-cms-content-model/evidence/T037-single-runtime-completion.md`). That covered:

- the controller-managed development runtime at `http://127.0.0.1:4322`, with its Runtime
  Controller and stable source;
- the production-foundation Quadlet stack at `127.0.0.1:4321`;
- the superseded `dev-db` container.

The accepted Feature 001 production image was first moved, digest-preserved, to UID 1000. Other
workloads of that account were not touched. The runtimes' operating procedures remain in Git
history.

## Superseded native-host workflow

The earlier canonical workflow — host `npm ci`, sourcing `.env` into the shell, the
`dev-db:start`/`dev-db:status`/`dev-db:stop` helper ([scripts/dev-db.sh](scripts/dev-db.sh)),
host `npm run dev` on port 4321, the one-time `npm run verify:startup` gate, and host-side
`node scripts/verify-readiness.mjs` — is superseded as development instructions by the
development runtime above. Its committed helper scripts, tests, and evidence remain accepted
implementation and history, preserved unchanged: do not use them to create a second development
stack.

## Task-run cleanup

Every task run cleans up only **task-owned temporary resources** before it ends:

- remove ad-hoc containers the task itself created, owned synthetic fixtures and test media,
  and private credential/token scratch files;
- **never** stop or remove the runtime's `songhealth-qdev-app` / `songhealth-qdev-db` containers
  or delete its volumes (`songhealth-qdev-db-data`, `songhealth-qdev-media`), persistent data,
  media, accepted sources, or evidence.

Cleanup is part of task completion, never deferred to a later task. A task run that cannot
clean up a resource it owns reports that fact in its result instead of leaving it silently.
`scripts/dev-runtime-residue.sh` checks the runtime's share of it: synthetic entries, media,
terms, bylines, redirects, menu items, Office Contact values and social handles
(`docs/operations/development-quadlet.md`, Daily use).

Production prerequisites, deployment and recovery live in
[docs/operations/production-foundation.md](docs/operations/production-foundation.md) and are
unchanged by the development-runtime decision; T022 (#467) and T028 (#469) ran on the Production
host. The WordPress migration's
production import and cutover followed
[docs/operations/wordpress-cutover.md](docs/operations/wordpress-cutover.md) at the go-live of
2026-12-05, with the deviations it records (`09` §18).
