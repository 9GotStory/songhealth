# Feature 001 — Evidence Index

**Feature**: `001-platform-foundation`. **Task**: T032. This index links the evidence of T001, T006,
T015, T022, T028, T030 and T031. It confirms that no secret value or confidential data is in them,
and it shows which explicit out-of-scope capabilities are absent. It also lists what is
unresolved. Ticket #470 of Feature 016.

**Assembled**: 2026-12-13 (UTC), by Claude Code. It is a self-assembled index under the task
list's governance note, not an independent review (`tasks.md`; spec #450, Round 2). Feature 001's
acceptance is the Product Owner's, on this index.

## The evidence

| Task | What it shows | Result | Acceptance |
| --- | --- | --- | --- |
| T001 | [The dependency baseline revalidated](T001-dependency-baseline.md) (2026-10-06) | no BLOCKED: the baseline was valid. A Node 26 release and npm 12.2.1 have replaced its Node 24 line since (`package.json` `engines`) | US1 accepted (`tasks.md` "Marker reconciliation") |
| T006 | [EmDash 1.1.0 on PostgreSQL 18.6](T006-emdash-postgresql-compatibility.md), the hard compatibility gate | PASS | US1 accepted (same) |
| T015 | [User Story 1, the canonical platform](T015-us1-canonical-platform.md), from a clean checkout | PASS on every criterion | US1 accepted (same) |
| T022 | [User Story 2, production durability](T022-us2-production-durability.md) ([transcript](T022-us2-production-durability-transcript.txt)): the T016 harness on the Production host, 2026-12-04 (#467) | PASS, every stage, 504.3 s | accepted, #467 comment 7402852229 |
| T028 | [User Story 3, the recovery drill](T028-us3-recovery.md) ([transcript](T028-us3-recovery-transcript.txt)) on the Production host, 2026-12-13 (#469), from a set brought back from the copy off the host | PASS, zero differences, 312 s to ready; one deviation (the Android passkey) | accepted with the deviation, #469 comment 7671212831 |
| T030 | [User Story 4, the review of T029](T030-us4-extension-review.md) against today's authority (#470) | PASS for the four groups; drift recorded; a self-review | this index's acceptance |
| T031 | [The quickstart's steps mapped to today's commands](T031-full-foundation-validation.md), with exact versions (#470) | PASS on every applicable step run; the development runtime's two steps (1.2, 2.3) not run at this head | this index's acceptance |

Beside them: [T029](T029-canonical-extension-seams.md), the evidence T030 reviews, and the
checklists in [`../checklists/`](../checklists/).

## No secret value and no confidential data

Each scan ran over this folder's eleven files, this index among them, at its last commit before
the hand-off's pull request (#470's evidence log has the times).
- **`gitleaks dir specs/001-platform-foundation/evidence --redact=100`** (gitleaks 8.30.1) found 2
  lines. Both are in `T015-us1-canonical-platform.md`, at lines 301 and 309. They are
  `EMDASH_ENCRYPTION_KEY=` and `PGPASSWORD=` set to T015's synthetic `SENTINEL-…` strings. T015
  §8 supplied those on purpose, to show that no output repeats a secret. Neither is a real secret.
- **`scripts/migration.ts leak-check <the newest export> specs/001-platform-foundation/evidence/*`**
  found nothing, exit 0. The check looks for the Legacy site's names and texts that must not enter
  the repository.

The records hold class-level facts only.
- **No addresses or names.** No host address, account name, provider or size of the Production
  host appears: a search of the folder for the host's address, name and accounts, taken from the
  workstation's SSH settings without printing them, found none. The one IPv4 address besides the loopback is `10.89.0.2`, the database
  container's on Podman's private network, as T022's record says. T022's and T028's "Class level" paragraphs name what their transcripts replaced.
- **Only public content.** The CMS and its media hold public-publishable website content only
  (`CLAUDE.md` "Engineering principles").

## The explicit out-of-scope capabilities

`spec.md` "Explicitly Out of Scope", sorted into three groups (Product Owner, #470 comment
7671423977).

**1. Feature 001 delivered none of them.** Its deliverable was the platform foundation, with an
empty seed and one minimum public page (T029 §3; T030 "Confirmation":
`git show c8701ea:seed/seed.json` counts `collections=0 taxonomies=0 relations=0`).

**2. Built later, each under its own authority:**

| Out of scope in Feature 001 | Built by | Authority |
| --- | --- | --- |
| The full Songhealth content model | Feature 002 | `specs/002-cms-content-model/` |
| News, Activities, Announcements, Services, Health Services, Documents, Personnel and Organization | Feature 003, redesigned by Features 006 to 015 | spec #51, then each feature's spec (`README.md` at the repository's root) |
| ITA | Feature 004 | spec #121, ADR 0006 |
| The Homepage beyond the minimum page | Features 003 and 008 | specs #51 and #239 |
| Search | Feature 003; Feature 015's results page | spec #51, ADR 0002; spec #432 |
| The WordPress content and legacy URL migration | Feature 005; run in production at the go-live of 2026-12-05 | spec #174, ADR 0008; #450 comment 7429292308 |
| A custom importer subsystem | none: `scripts/migration.ts` is temporary tooling on EmDash's native APIs, which leaves with WordPress | ADR 0008, `09` §16 |
| Production editorial content | the go-live's import, then staff | #450 comment 7429292308 |
| The reverse proxy for the host | Feature 016: Songhealth's Caddy site file; the proxy itself is the host's | spec #450, ADR 0009, `production-host-contract.md` item 1 |
| Infrastructure beyond the foundation: the nightly Recovery Set, the copy off the host, the watch | Feature 016 | spec #450; #450 comment 7550347033; `10` §17 and §18 |

**3. Absent from the whole repository.** Each command ran in the worktree at `9d9930e` on
2026-12-13; T030 "Confirmation" ran more of them at `7094a5c`.

| Capability | Command | Printed |
| --- | --- | --- |
| A separate backend or API server | `git ls-files \| grep -cE "(^\|/)(server\|backend\|api)/"`; `find src/pages -name "*.ts" -o -name "*.js" \| wc -l`; `find . -name package.json -not -path '*/node_modules/*' -not -path './.tmp/*' \| wc -l` (T030) | `0`; `0`; `1` |
| Domain, Application or Policy layers | `find . … -type d \( -iname domain -o -iname application -o -iname policy -o -iname policies -o -iname repositories \) -print \| wc -l` (node_modules, .tmp, .git and dist pruned) | `0` |
| Custom RBAC, Module Scope or an approval engine | `git grep -nE "defineRole\|customRole\|rolesTable\|permissions?Table\|moduleScope\|module_scope" -- src \| wc -l`; `git grep -niE "approv" -- src \| wc -l` | `0`; `6`, each a code comment citing an approved question or decision |
| A custom publishing workflow | `git grep -niE "publishing ?workflow\|workflowState\|review_state\|reviewState" -- src \| wc -l` | `0`: publishing is EmDash's native draft and publish |
| Redis, a message broker, microservices or Kubernetes | `git ls-files \| grep -ciE "(redis\|rabbitmq\|kafka\|nats\|kubernetes\|k8s\|helm\|docker-compose\|compose\.ya?ml)"`; `grep -ciE "redis\|ioredis\|amqplib\|kafkajs\|bullmq\|prom-client\|grafana" package.json` | `0`; `0` |
| A custom media subsystem | `git grep -nE "storage:\|local\(\{" -- astro.config.mjs` | 1 line: EmDash's native `local()` adapter |
| A custom redirect subsystem | `git grep -nE "Astro\.redirect\|return Response\.redirect" -- src` | 1 line: `src/pages/pages/[slug].astro` sends an About section's slug to its own page (301). Legacy redirects are EmDash's native redirects |
| A monitoring stack | `git grep -liE "prometheus\|grafana\|loki\|alertmanager" -- deploy scripts src \| wc -l` | `0`. Songhealth's watch is a timer and one alert command, with no monitoring stack (`10` §17) |
| The Dashboard or an analytical domain | `ls src/pages \| grep -ciE "dashboard\|analytic"`; `git grep -liE "analytics\|chart\.js\|recharts\|d3-" -- src package.json \| wc -l` | `0`; `0`. The Dashboard is deferred from V1 (`03` §19) |

The commands' output is in #470's evidence log.

## What is unresolved

- **T031's development-runtime steps.** The runtime's verify and the browser suite were not run at
  the hand-off's head: the runtime served Feature 018's commit, so the Production host's stack
  check stood in for their smoke (T031, 1.2 and 2.3).
- **A non-author maintainer.** No such person ran the quickstart. The governance note puts Claude
  Code's run and the Product Owner's acceptance in its place (T031).
- **The quickstart's text.** It still names Node 24, npm scripts that do not exist and the empty
  seed. It stays as approved, and T031 maps it.
- **T029's drift.** It is recorded in T030, and T029 stays as written.
- **T022's open readings:** swap during the run, the CPU's steal, and the cause of the
  application's two start groups (T022's record, "What stays, and what is not covered").
- **T028's deviation.** The Android passkey had left its phone, and a new one replaced it (T028's
  record, "The Administrator"). The Product Owner accepted it with the deviation.
- **The copy off the host after T028.** The hand-run set should take the place of that day's
  nightly set there. This was not read (T028's record, "What it did not touch").
- **The quality baseline:** no ESLint (#471), and the T016 harness is outside `lint:shell` (#476).
