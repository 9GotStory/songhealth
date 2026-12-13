# T030 — User Story 4 Canonical-Extension Review

**Feature**: `001-platform-foundation`. **Task**: T030, the review of T029's canonical-extension
evidence ([`T029-canonical-extension-seams.md`](T029-canonical-extension-seams.md)) against the
owning authority, with PASS/REWORK traceability per capability group (`tasks.md` T030). Ticket
#470 of Feature 016.

**Review date**: 2026-12-13 (UTC). **Reviewer**: Claude Code. **Baseline**: `7094a5c`, the head
of `feat/016-470-handoff`. **Scope**: this one file. T029 is provenance and stays as written; the
drift found here is recorded here.

**This is a self-review, not an independent review.** `tasks.md`'s governance note (Constitution
5.0.0) says an independent-review requirement of open Feature 001 work is satisfied by Claude
Code execution and self-review with evidence-based Product Owner acceptance. Spec #450 (Product
Owner, Round 2) says T030 is a self-review, reported as one. A Claude Code PASS is not acceptance
(`CLAUDE.md` "Acceptance"); the Product Owner's acceptance is separate.

**Result: PASS for all four groups.** No claim of T029 is wrong against today's authority without a
recorded amendment. Two of its candidate seams (search, WordPress import) did not hold on EmDash
1.1.0, and each was replaced through an ADR and an amended current document, the path T029 §8
describes. Drift is listed in "Drift recorded".

## Gate and method

- T030 joins T028 PASS and accepted T029 sources (`tasks.md` "Dependencies & Execution Order").
  T028 is checked in `tasks.md` and ran on the Production host on 2026-12-13 (#469;
  [`T028-us3-recovery.md`](T028-us3-recovery.md)). T029 is checked under the marker
  reconciliation of 2026-10-29 (`tasks.md` line 22).
- The authority read is the one `CLAUDE.md` "Authority" ranks today: `current/00`–`09`,
  `current/10-system-blueprint.md`, `GLOSSARY.md` and `docs/adr/0001`–`0009`, at the baseline.
- The repository read is what Features 002–016 built on the foundation: `seed/seed.json`,
  `src/live.config.ts`, `astro.config.mjs`, `src/pages/`, `src/lib/`, `src/plugins/`,
  `src/middleware/`, `scripts/migration.ts` with `scripts/migration/`, `scripts/recovery-set.ts`
  and `package.json`.
- The review is source-only. It ran no application, test or runtime check; each command it ran is
  quoted in "Confirmation" with its output.

## Governance sources since T029

- T029 §1, §2 and §8 cite `.specify/memory/constitution.md` (v2.0.0) and `AGENTS.md` §Authority.
  Neither file exists at the baseline (`ls .specify AGENTS.md`: "No such file or directory" for
  both). The Product Owner retired Spec Kit, the Constitution and `AGENTS.md` on 2026-10-29
  (`README.md` "Development workflow"). `CLAUDE.md` is the repository's only rules file.
- The rule T029 drew from them still holds under `CLAUDE.md`. "Authority" keeps the current
  documents above code and evidence, and "Engineering principles" keeps platform-native first,
  with Domain, Application or Policy layers, custom RBAC, approval engines and search, media,
  redirect or importer subsystems ruled out without a demonstrated native gap.
- T029's governed evolution path (§8: a genuine gap plus an amended owning authority) is what the
  later features used: each replacement below has an accepted ADR and a decision banner in the
  amended current document (`CODING_STANDARDS.md` "Documents", "Amendments").

## Group 1 — Content Models: PASS

- **T029's claim** (§4): Product collections are native EmDash collections, fields, taxonomies
  and relations declared in the seed; no ORM or domain-entity mirror; the seed was empty at the
  baseline.
- **Authority today**: `02-content-model.md` v2.6, §1, §2, §20–§24; `10-system-blueprint.md`
  v2.10 §4 ("Map Content Types → EmDash collections/fields/relations/taxonomies"; "ไม่สร้าง
  ORM/domain entity layer"). Both still say what T029 cites.
- **Repository today**: `seed/seed.json` holds 11 collections (`documents`, `pages`, `news`,
  `activities`, `announcements`, `health_content`, `services`, `health_reports`, `personnel`,
  `health_services`, `moit`), 3 block types, 6 relations, 9 taxonomies and 3 menus. They are
  `02` §24's list without Organization, which §24 makes conditional on structured reuse.
  `src/live.config.ts` still registers the one `_emdash` live collection.
- **Changed since T029**: Feature 002 defined the collections under its own spec
  (`specs/002-cms-content-model/`; first collection in commit `63d0591`, "Feature 002 T005 native
  documents model"). ITA's `moit` collection with blocks came from ADR 0006 (Feature 004, which
  amended `02` §18 and `10` §15). Categories and Tags were removed from the model (ADR 0008,
  Consequences; `05` Feature 005 banner).
- **Verdict**: PASS. The model sits in the named seam, and no Songhealth entity layer exists (see
  "Confirmation").

## Group 2 — Public Pages: PASS

- **T029's claim** (§5): Astro file-based routes in the one SSR application read EmDash content
  through the live collection and EmDash's query functions, published content by default; one
  slug-first public identity.
- **Authority today**: `03-sitemap.md` v2.7, §3, §15–§17, §19, §21; `04-homepage.md` v2.7, §13,
  §14, §19; `10-system-blueprint.md` §8, §9, §14. They still say what T029 cites; `/dashboard` is
  deferred from V1 (`03` Feature 003 banner, §19).
- **Repository today**: 32 `.astro` files under `src/pages/` cover each route group of `03` §19
  (`/about/*`, `/news/*`, `/activities/*`, `/announcements/*`, `/services/*`,
  `/health-services/*`, `/health/*`, `/documents/*`, `/pages/{slug}`, `/ita/*`, `/search`,
  `/contact`) and `404.astro`. 24 files under `src/` call `getEmDashCollection` or
  `getEmDashEntry` (`git grep -lE "getEmDashCollection|getEmDashEntry" -- src | wc -l`: `24`).
  `src/pages/` holds no `.ts` or `.js` endpoint. Helpers in `src/lib/` are
  feature-local presentation and calculation (`10` §9), such as `thai-date.ts` and
  `dated-lists.ts`.
- **Changed since T029**: T029's query-function seam was a [C7] candidate. It now holds as a
  verified fact of the pinned release (`src/lib/search.ts` header: the status defaults to
  "published", emdash 1.1.0 `src/loader.ts`; `docs/agents/emdash-1.1.0.md`). Lists whose order
  falls back from an optional date sort every published entry in code (ADR 0004), a recorded native
  gap. Presentation uses Tailwind CSS v4 with the design's source in the code and
  `docs/design/DESIGN.md` (ADR 0001, ADR 0007).
- **Verdict**: PASS.

## Group 3 — Publishing Behavior: PASS

- **T029's claim** (§6): the native EmDash lifecycle, roles and Admin carry every publishing
  need; no approval engine, custom scheduler, revision or lock system, or custom RBAC.
- **Authority today**: `07-publishing-workflow.md` v2.5, §1–§6, §8–§11, §14;
  `06-roles-permissions.md` v2.4, §1–§3, §9, §11; `10-system-blueprint.md` §6, §7.
- **Repository today**: no publish hook exists (`rtk grep -rnE
  "content:before|content:after|beforePublish|beforeSchedule|hooks:" src astro.config.mjs`: no
  match, exit 1). The one plugin declares no hooks (`src/plugins/office-contact.ts` header).
  Collections publish through EmDash's Admin under its native roles.
- **Changed since T029**: T029 §6 cites `07` §7 as "publish hooks only for mandatory
  cross-resource invariants". The Product Owner's V1 simplification of 2026-10-14, one day after
  T029, made §7 "Native Validation Only": no Songhealth `content:beforePublish` or
  `content:beforeSchedule` hook (`07` banner and §7; `10` §7). This narrows T029's seam further
  toward native and contradicts no claim of T029.
- **Verdict**: PASS.

## Group 4 — Other bounded Product features

| Capability | T029's claim (§7) | Authority today | Repository today | Changed since T029, and the decision | Verdict |
| --- | --- | --- | --- | --- | --- |
| Media Library | Native media library on `local()` at `./media`, served at `/_emdash/api/media/file`; no DAM | `02` §14, `05` §5, `10` §11 | `astro.config.mjs` `storage: local({ directory: "./media", baseUrl: "/_emdash/api/media/file" })`; `src/lib/media.ts` | Production serves original images, because the build knows no site URL (ADR 0003); no image or media subsystem was added | PASS |
| Global Search | Native EmDash search, a [C7] candidate to confirm against 1.1.0 | `08` v2.5 §1, §10, §14 and its Feature 003 banner; `10` §10 | `src/pages/search.astro`; `src/lib/search.ts` and `src/lib/search-matcher.ts` read published entries through the query functions | The candidate failed: EmDash 1.1.0's search is SQLite FTS5 only, and `enableSearch` refuses PostgreSQL (ADR 0002, Product Owner 2026-10-29). `08` §10 and `10` §10 now name request-time reads of published content, with no projection, index, extension or engine | PASS (amended) |
| Admin CMS | Native Admin at `/_emdash/`; custom parts only through `05` §13 | `05` v2.10 §1, §10, §13, §14; `10` §5, §17, §22 | Native Admin; `src/plugins/office-contact.ts` (a settings form only); `src/middleware/admin-change-log.ts`; `mcp: false` in `astro.config.mjs` | Office Contact is a plugin settings schema, the platform's own form, justified in its header under `10` §22. The admin change log closes a recorded traceability gap (ADR 0005, `05` §10, `10` §17). Neither is a custom Admin page or SPA | PASS |
| Relations and reuse | Native relation and reference fields; no relationship service | `02` §13, §19; `10` §12 | `seed/seed.json` 6 relations; `src/lib/references.ts` reads them | `10` §12 now records that native primitives give no published-target guarantee and defers it (D-REF), with no custom service | PASS |
| SEO, redirects, 404 | Native redirect and 404 facilities; no redirect manager | `03` §16–§18; `10` §13 | `src/pages/404.astro`; `seed/seed.json` `redirects: []`; the migration writes native redirects through EmDash's API (`09` §4) | Direct `/wp-content/uploads/` file addresses are not redirected, since EmDash 1.1.0's redirects skip a path with a file extension (ADR 0008, Consequences) | PASS |
| ITA | Native collections and relations; none built; no compliance or workflow engine | `02` §18; `03` §11; `05` §7; `10` §15 | `moit` collection with block types `ita_requirement`, `ita_file`, `ita_link`; `src/pages/ita/`; `src/lib/ita.ts`, `src/lib/moits.ts` | ITA entered V1 as one entry per MOIT per fiscal year, Evidence as blocks, no historical-evidence guard (ADR 0006, Feature 004) | PASS (amended) |
| WordPress migration | EmDash's native WXR import, a [C7] candidate; all gates NOT AUTHORIZED | `09` v2.6 §1, §4, §16–§18; `10` §16 | `scripts/migration.ts` and `scripts/migration/` (plan, import, verify, leak-check); `@emdash-cms/gutenberg-to-portable-text` 1.1.0 in `devDependencies` | The candidate was not used: EmDash's import writes fixed fields Songhealth's collections lack and maps one post type to one collection (ADR 0008, Product Owner 2026-11-06). `09` §4, §16 and `10` §16 name a temporary Songhealth script on EmDash's native APIs that leaves with WordPress | PASS (amended) |

**`09` §18 and the go-live.** At the baseline, `09` §18 reads Trial import AUTHORIZED (spec #174)
and Production import, Final cutover and WordPress retirement NOT AUTHORIZED. The production
import and cutover ran at the go-live of 2026-12-05 under spec #450 comment 7429292308
(`tasks.md` T028 note; `production-foundation.md` §7.10). #470 amends §18's import and cutover
lines to DONE, with `09`'s Feature 016 banner and version 2.6, in a commit after this baseline and
in the same pull request as this file. This review reads §18 as #470 amends it. WordPress
retirement stays NOT AUTHORIZED, so `scripts/migration.ts` and its tests stay in the repository
(`09` §16, §18).

The adjacent boundaries T029 named still hold: the Dashboard is outside the CMS (`00` §1.3,
`02` §17) and deferred from V1 (`03` §19); single-source reuse is `00` §3.6 and `04` §13.

## One foundation today

- **Extensions since T029.** T029 §6 and §8 name the T012 readiness helper as the only accepted
  Songhealth extension at its baseline. That held then. Each extension added since has a recorded
  gap and authority:
  - `src/plugins/office-contact.ts` (Feature 003 #62; `10` §22, in its header);
  - `src/middleware/admin-change-log.ts` (#115; ADR 0005; `10` §17);
  - `scripts/migration.ts` (Feature 005; ADR 0008; temporary under `09` §16);
  - `scripts/recovery-set.ts` (#221), which replaced T024–T027's sources (`tasks.md` note under
    T027). Its header names the native gap: EmDash 1.1.0's backup exports JSON without users,
    sessions, secrets or media, which `10` §18 rules out as the only backup.
- **Production.** ADR 0009 (Feature 016) amended `10` §3 and §3.1: Songhealth is one system on a
  shared Production host, with one application container and one PostgreSQL container on a
  private network. The proxy, central backup copy and host monitoring are the host's, in a
  separate private project (`10` §3.1, §17, §18). This repository holds Songhealth's side
  (`deploy/quadlet/`, `deploy/caddy/songhealth.caddy`, `deploy/systemd/`). That is no second
  application foundation.

## Confirmation

Each command ran in the worktree at `7094a5c` on 2026-12-13. Counts are as the commands printed
them.

**No Product collection in Feature 001's deliverable.** T029 §3 records an empty seed.

- `git show c8701ea:seed/seed.json` (T029's baseline), counted with `node`: `collections=0
  taxonomies=0 relations=0`.
- `git log --reverse --format='%h %ad %s' --date=short -- seed/seed.json`: the first commit is
  `d783f89` (2026-10-07, Feature 001 T004), and `git show d783f89:seed/seed.json` counts
  `collections=0`. The next commits are Feature 002's: `93efe88` (T004 taxonomies, 0 collections)
  and `63d0591` (T005, `collections=1 [ 'documents' ]`).
- `src/live.config.ts` header: "Feature 001 adds no Product collections."
- Today's 11 collections exist because Features 002 and later built them under their own specs
  (`specs/002-cms-content-model/`, then specs #51, #121, #174 and the later features). T030's
  confirmation is about Feature 001's deliverable, not the repository today.

**No competing foundation.**

- `find . -name package.json -not -path '*/node_modules/*' -not -path './.tmp/*' | wc -l`: `1`,
  the root `package.json`.
- `rtk grep -rnw -e express -e fastify -e koa -e hono package.json src`: 1 line,
  `src/lib/health-services.ts:6`, the English verb "express" in a comment. `rtk grep -rnE
  "from ['\"](express|fastify|koa|hono)" src scripts`: no match, exit 1.
- `git ls-files | rtk grep -cE "(^|/)(server|backend|api)/"`: `0`, exit 1.
- `find src/pages -name '*.ts' -o -name '*.js' | wc -l`: `0` (no Astro API endpoint).
- `package.json` `dependencies` hold Astro 7.3.5, `@astrojs/node` 11.1.6, `@astrojs/react`
  6.0.5, EmDash 1.1.0 with `@emdash-cms/auth` 1.1.0, `pg` 8.23.1, React 19.2.4, Tailwind CSS
  4.3.3 and `@lucide/astro` 1.59.0: no second server framework, database client or search engine.
- `astro.config.mjs` holds one `defineConfig` with `output: "server"`, the Node standalone adapter
  and one `emdash()` integration on `postgres()` and `local()`.

**No speculative abstraction.**

- `find src -maxdepth 2 -type d`: 20 directories: `src`, `assets`, `assets/fonts`, `components`,
  `layouts`, `lib`, `middleware`, `pages` with its 10 route folders, `plugins`, `styles`.
- `find . -path ./node_modules -prune -o -path ./.tmp -prune -o -path ./.git -prune -o -type d
  \( -iname domain -o -iname application -o -iname policy -o -iname policies -o -iname services
  -o -iname repositories \) -print`: 1 path, `./src/pages/services`, the public `/services` route
  of `03` §7, not a layer.
- `rtk grep -rn "Repository" src`: no match, exit 1.
- `rtk grep -rln "Repository\|Service" src`: 44 files. The hits are the domain names Service and
  Health Service (`GLOSSARY.md` "Services and facilities"), such as `HealthServiceStatus` and
  `isOutOfService`. `rtk grep -rnE "^\s*(export )?(abstract )?class " src`: no match, exit 1, so
  no file defines a service or repository class.
- `rtk grep -rn "definePlugin" src`: 2 lines, both in `src/plugins/office-contact.ts`.

## Drift recorded

- T029's governance sources (`.specify/memory/constitution.md`, `AGENTS.md`) are retired;
  `CLAUDE.md` holds the rules (`README.md` "Development workflow").
- T029's [C7] search seam is unavailable on PostgreSQL; ADR 0002, `08` §10 and `10` §10 replace it.
- T029's [C7] WordPress import seam was not used; ADR 0008, `09` §4, §16 and `10` §16 replace it.
- T029's `09` §18 statuses are out of date: Trial import is AUTHORIZED, production import and
  cutover ran at the go-live of 2026-12-05, and #470 amends §18; retirement stays NOT AUTHORIZED.
- T029 §6's reading of `07` §7 (publish hooks for invariants) was superseded on 2026-10-14 by
  "Native Validation Only".
- T029's "only extension is T012" is out of date: four extensions followed, each with its gap.
- T029 §3's recovery sources (T024–T027) were replaced by `scripts/recovery-set.ts` (#221).
- ITA moved from a planned Product feature to V1 (ADR 0006); production moved to a shared host
  (ADR 0009); images are served as originals in production (ADR 0003).

## What this review does not establish

- It is no runtime check: the pages, search and migration are covered by their own features'
  suites and evidence, not by this file.
- It does not complete US4 or accept Feature 001. T031 and T032 follow (`tasks.md` Phase 7), and
  the Product Owner's acceptance is separate.
- It reads `09` §18's amended text from #470's later commit in the same pull request, not from
  the baseline tree.
