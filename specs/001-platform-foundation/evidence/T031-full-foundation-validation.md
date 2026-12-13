# T031 — Full Foundation Validation

**Feature**: `001-platform-foundation`. **Task**: T031, every applicable step of
[`quickstart.md`](../quickstart.md) against the completed foundation, as a pass/fail matrix with
exact versions. Ticket #470 of Feature 016.

**Form.** This file maps each step of the quickstart to today's command and its result, with exact
versions. The quickstart is not rewritten: it stays the record of what Feature 001 planned (spec
#450, Round 2).

**Where the results come from** (Product Owner, #470 comment 7671351632, answer 3):
- the workstation's checks ran again at the hand-off's head;
- the host's steps (quickstart §5 to §7) cite T022's and T028's records on the Production host;
- read-only reads on the Production host, as the Deployment account, were added beside them.

A step whose command no longer exists names the command that replaced it.

**Run**: 2026-12-13 (UTC), by Claude Code. This is a self-run record, not an independent review,
and not the Product Owner's acceptance, which is separate. The quickstart's "clean-checkout setup
transcript from a non-author maintainer" is therefore not met in that form: under the task list's
governance note, Claude Code's run and the Product Owner's evidence-based acceptance stand in for
it.

**Result: PASS on every applicable step run at this head.**
- One step is no longer applicable: the empty seed (1.4).
- For 3.1, 5 and 6, whose npm scripts do not exist, the matrix names the command that replaced
  them.
- The development runtime's two steps were not run at this head (1.2 and 2.3): it served Feature
  018's commit.

**Class level.** The repository is public. This record names no address, account name, provider or
size of the host.

## What was under test

- **The workstation's checks:** the worktree of `feat/016-470-handoff` at `7094a5c`, on
  `016-production-ready`. Its `src`, `seed`, `tests/browser`, `astro.config.mjs`, `package.json`
  and `package-lock.json` are identical to `49823ba`, Release 1.0.0's build commit
  (`git diff --stat 49823ba 7094a5c -- <those paths>` printed nothing).
- **The Production host:** Release 1.0.0, image `localhost/songhealth-app:1.0.0@sha256:6522bfdd…7f5a`,
  serving the real content imported at the go-live of 2026-12-05. The application last started on
  2026-12-13 at 17:35 +07, at the end of T028's drill.
- **The development runtime:** it served `353cd2e`, on Feature 018's integration branch, not this
  head. The browser suite was therefore not run against it for this record (2.3).

## Exact versions

| What | Pinned | Workstation (2026-12-13) | Production host (2026-12-13) |
| --- | --- | --- | --- |
| Node | 26.13.0 (`package.json` `engines`) | v26.13.0 | the image's Node 26.13.0; v26.13.0 under the account's `~/.local/opt` (T022's record, "The host") |
| npm | 12.2.1 (`engines`, `packageManager`; CI installs it) | 12.2.3, the one fnm's Node 26.13.0 carries; kept as it is (Product Owner, #465's retro) | none on the host |
| Astro, EmDash, `pg` | 7.3.5, 1.1.0, 8.23.1 (`package.json`) | installed by `npm ci` from the lockfile | in the image |
| Podman | 5.7.0, Ubuntu 26.04's (spec #450) | 6.2.1 | 5.7.0 |
| systemd | — | 262 (262.1-1.fc45) | 259 (259.9-0ubuntu0.1) |
| PostgreSQL | 18.6, digest-pinned in `songhealth-db.container` | none on the workstation | `postgres`, `pg_dump` and `pg_restore` 18.6 (Debian 18.6-1.pgdg13+2), inside the database container |

## The matrix

| Quickstart step | Today's command | Result |
| --- | --- | --- |
| Prerequisites: a clean checkout of `001-platform-foundation`, Node 24.21.0 and npm 12.2.0 | a worktree of the integration branch; Node 26.13.0 and npm 12.2.1 replaced the Node 24 line (`package.json` `engines`) | PASS: the versions above |
| Prerequisites: `pg_dump` and `pg_restore` client tools | the tools run inside the database container, through `podman exec` (`scripts/recovery-set.ts`, `production-foundation.md` §7.6) | PASS: 18.6 in the container |
| Prerequisites: a browser with passkey support | the Product Owner's Windows computer, Chrome and Edge with Windows Hello (`docs/operations/windows-client-runbook.md`) | PASS: the Administrator's sign-in in T028's drill (T028's record, "The Administrator") |
| Prerequisites: a production-capable verification host | the Production host (spec #450) | PASS: the reads below |
| Record exact tool versions | `node --version`, `npm --version`, `podman --version`, `systemctl --user --version`, `podman exec systemd-songhealth-db pg_dump --version` | PASS: the table above. npm's patch differs on the workstation, as recorded |
| 1.1 `npm ci` | `npm ci` | PASS: in the worktree at `7094a5c`, exit 0; the lockfile unchanged (`git status` after it listed only T030's and T031's new files) |
| 1.2 `cp .env.example .env`, `npm run dev:db:start`, `npm run dev` | the development runtime replaced them: `~/dev/songhealth-quadlet/scripts/dev-runtime-update.sh --sha <commit>` (`docs/operations/development-quadlet.md`); `npm run dev-db:start` remains for a bare `astro dev` | **not run at this head**: `dev-runtime-verify.sh` printed `VERIFY: PASS` with "public SSR marker served" and "native Admin UI reachable" at `353cd2e`, Feature 018's commit, which the runtime served. Production's stack check reads the same expectation (1.3) |
| 1.3 `/` returns the SSR marker; `/_emdash/admin/` reaches setup or sign-in | `node scripts/stack-check.ts --public <the host's public address>` on the Production host (`production-foundation.md` §10) | PASS: S1 the homepage with its marker, S2 the Admin's sign-in page at 200; 28 checks passed, none failed |
| 1.4 The Admin holds no Product collection (the empty seed) | not applicable since Feature 002: `seed/seed.json` holds the content model's 11 collections (`specs/002-cms-content-model/`) | no longer applicable; T029's §3 and T030 read the seed as Feature 001 left it |
| 2.1 `npm run check` | `npm run typecheck` | PASS: exit 0, 0 errors |
| 2.2 `npm test` (required configuration fails, secrets redacted) | `npm run test:node` | PASS: 1,237 passed, 0 failed, 0 skipped. The configuration cases are `tests/node/config.test.ts`'s "fails closed naming …" |
| 2.3 `npm run test:browser` (a smoke of `/` and the Admin) | `scripts/dev-runtime-env.sh npm run test:browser` on the development runtime | **not run for this record**: the runtime served Feature 018's commit. Its expectation, `/` and the Admin's availability, is read on the Production host by stack-check S1 and S2 (1.3) |
| 2.4 `npm run build` | `npm run build:check` | PASS: exit 0, `check-built-styles: PASS` |
| 2.5 `npm run start` through `dist/server/entry.mjs` with external values | the image's start under `songhealth-app.container` on the Production host | PASS: the app is healthy, started through the startup gate (3.2) |
| 3.1 `npm run verify:readiness`, `ready` with valid configuration | `podman exec systemd-songhealth-app node scripts/verify-readiness.mjs` (no npm script of that name exists; the helper is T012's) | PASS: `songhealth readiness: ready`, exit 0 |
| 3.1 the not-ready cases: missing configuration, PostgreSQL unavailable, media absent or unreadable | `npm run test:node`, `tests/node/foundation.test.ts` | PASS: "reports not-ready naming the database dependency when PostgreSQL is unavailable", "… the media dependency when the expected media mount is missing", "… is unreadable", "fails naming PGUSER when the PostgreSQL runtime user input is missing" |
| 3.2 the migration gate: build, `migrate --status`, apply with the target's fingerprint, `--check` | T013's startup gate, at every start of `songhealth-app.service` (`tests/operations/verify-startup.sh`) | PASS: the last start's journal reads `T013 startup acceptance gate: PASS`; S4 `applied=90 pending=0 unknown=0`; S5 `--check` exit 0; "check passed against the exact-build manifest", the migration manifest's identity with the image's build |
| 3.3 the media writeability probe | the same gate's S6 | PASS: "bounded disposable media write/read/remove probe passed … no residue remains" |
| 4 The validation state: the tagline and the picture | the T016 harness's constants and its setup token (`production-foundation.md` §7.8) | PASS on the Production host in T022's run (T022's record, "The validation state"). Removed at the go-live (#450 comment 7430064962) |
| 5 Quadlet smoke: `systemctl --user start`, `npm run verify:production` | the T016 harness's stages P0 and C1 to C4 (T022), and today's reads | PASS: both units active and healthy; the unit's pin equals the running image's digest `sha256:6522bfdd…7f5a`; the application published on `127.0.0.1:4321` only; the database with no published port; both on the `songhealth` network; the volumes `songhealth-media` and `songhealth-db-data` attached; no listener on 5432 and none on 4321 beyond the loopback |
| 6 `npm run verify:lifecycle`, three cycles, a missing volume not-ready | `tests/operations/verify-foundation.sh`, the T016 harness, on the Production host | PASS: T022, every stage, three cycles, C7 and C8, exit 0 after 504.3 s (2026-12-04). Its self-test at this head: 173 demonstrations passed |
| 7.1 Runtime-secret recovery | `docs/operations/runtime-secret-recovery.md` | PASS: T028, the four entries recovered from the Operator's encrypted copy, each checked without its value (T028's record, "The runtime secrets") |
| 7.2 The Recovery Set's creation and restore on recreated volumes | `scripts/recovery-set.ts backup` / `restore production` in `production-foundation.md` §7.10's order | PASS: T028 (2026-12-13), a set brought back from the copy off the host; 82 tables, 5,295 rows, 995 media files, 90 migrations; zero differences; 312 s from "stores gone" to "ready" |
| 7.2 refusals: an incomplete, corrupt, mismatched or other-runtime set | `npm run test:node`, `tests/node/recovery-set.test.ts` | PASS: in the 1,237 above |
| 8 Evidence hand-off | [`README.md`](README.md), T032's evidence index | see there |

## What this record does not cover

- **The development runtime's steps** at this head (1.2 and 2.3), for the reason given above.
- **A non-author maintainer.** The quickstart's clean-checkout run by someone who did not write the
  setup was not made. The governance note puts Claude Code's run and the Product Owner's acceptance
  in its place.
- **The quickstart's text.** It still names Node 24, the removed npm scripts and the empty seed. This
  matrix maps them, and the file stays as Feature 001 approved it.
