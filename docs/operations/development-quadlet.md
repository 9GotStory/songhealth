# Development runtime — UID-1000 rootless Podman + systemd Quadlet (Feature 002 T036, T037)

The **single development runtime** for Songhealth (Product Owner decision 2026-10-28): one
application server, one PostgreSQL database, one media store and one test target, owned
end-to-end by the local workspace user (`thanakorn`, UID 1000). It reuses the accepted
production pattern (rootless Podman + systemd Quadlet, digest-pinned images, podman secrets,
private network, marker-guarded persistent stores) with development simplifications: the
Astro dev server instead of the built image, and loopback publication only.

It replaced the earlier UID-1001 (`multica-agent`) runtime at `127.0.0.1:4322`, which was
deleted on 2026-10-29 together with that account's production-foundation stack (T037). No data,
media or credentials were taken from it: this runtime started from a fresh database.

## Topology

| Resource | Value |
| --- | --- |
| Origin | `http://127.0.0.1:4324/` — loopback only; the same port inside the container keeps the origin, the Vite HMR socket and `EMDASH_SITE_URL` equal |
| Units (`~/.config/containers/systemd/`) | `songhealth-dev.network`, `songhealth-dev-db-data.volume`, `songhealth-dev-media.volume`, `songhealth-dev-db.container`, `songhealth-dev-app.container` (sources in `deploy/dev-quadlet/`) |
| Services | `songhealth-dev-db.service`, `songhealth-dev-app.service` (user manager; started with the user session) |
| Application | container `songhealth-qdev-app`: `node:26.15.1-bookworm-slim@sha256:91800df0…` (the production build base), Astro 7.4.14 + EmDash 1.1.0 dev server, dependencies installed with npm 12.2.1 |
| Database | container `songhealth-qdev-db`: `postgres:18.7@sha256:5bf055c7…` (same as production), database `songhealth_qdev`, bootstrap superuser `songhealth_qdev_admin`, least-privilege app role `songhealth_qdev_app` (owns the database and schema `public`), no host port |
| Network | `songhealth-qdev` (private) |
| Volumes | `songhealth-qdev-db-data` (PostgreSQL 18 parent path `/var/lib/postgresql`), `songhealth-qdev-media` (the application's stable `./media` path, marker `.songhealth-qdev-media-store`) |
| Source | `~/dev/songhealth-quadlet` — a full clone of the workspace repository at a **detached, promoted commit**, bind-mounted at `/src`; the promoted commit is recorded in `.songhealth-qdev-source-identity` |
| Dev configuration | `deploy/dev-quadlet/astro.dev.config.mjs`: the canonical `astro.config.mjs` plus the development-only T021 public-read fixture route `/__feature002/public-reads`, which exists in `astro dev` only and answers only requests carrying the route token |
| Secrets | podman secrets `songhealth-qdev-db-password`, `-app-password`, `-migration-database-url`, `-encryption-key` (EmDash format `emdash_enc_v1_<43 base64url>`), and the T021 fixture route token `songhealth-qdev-t021-route-token` |
| Local state | `~/.local/state/songhealth-qdev/` (0700): development PAT `dev-pat` (0600), role fixture PAT `role-fixture-pat` (0600), T021 route token client copy `t021-route-access.json` (0600), `backups/`; `~/.local/share/songhealth-qdev/initdb/` (app-role init script) |

## Install

```bash
cd ~/dev/songhealth                          # any checkout that contains T036
scripts/dev-runtime-install.sh --sha <commit>
```

After the first install, run every runtime script from the runtime's own checkout,
`~/dev/songhealth-quadlet/scripts/`: those scripts always belong to the promoted commit. A
checkout that predates T036 (such as a branch at the Phase 1 commits) still has the Phase 1
scripts, which do not operate this runtime.

The installer converges the host to this runtime and is **safe to re-run**. Each step checks
the real state first and only adds what is missing:

1. **Preflight.** UID 1000; the required tools; the user manager is running; port 4324 is
   free; at least 4 GiB of available memory (6 GiB recommended).
2. **Source.** Clones the workspace repository into `~/dev/songhealth-quadlet` at the commit,
   then continues with **that commit's** installer, so the runtime is defined by exactly one
   commit.
3. **Images and dependencies.**
   - Pulls the two digest-pinned images.
   - Runs `npm ci` with npm 12.2.1 in a temporary container from the app image. It re-runs
     only when `package-lock.json`, the image or the npm version changes.
4. **Secrets.**
   - Generates the four runtime secrets once.
   - Generates the T021 route token pair: a podman secret plus a 0600 client copy. It replaces
     the pair whole if half of it is missing.
   - Values pass only through stdin pipes, so they never reach argv, the environment or any
     output.
5. **Volumes.**
   - Creates the two labeled volumes and the media store marker.
   - Never adopts an unlabeled volume or a media volume without its marker.
6. **Units.** Copies the units and the init script, checks the Quadlet generation, then runs
   `daemon-reload`.
7. **Database.**
   - On the first start, the official image initializes the cluster and runs
     `initdb/10-songhealth-app-role.sh`. That script creates the app role, reading its
     password through psql from the mounted secret, with statement logging disabled.
   - The installer then verifies the role vector.
8. **Application.**
   - Starts the app. On its first request in development EmDash applies its core migrations
     itself (`astro.config.mjs` sets `migrations.dev: "auto"`), so no separate migration
     step exists.
   - Then runs EmDash's native `setup/dev-bypass` **once**. That call applies the Feature 002
     seed, creates the development admin `dev@emdash.local` and mints the development PAT
     into `dev-pat` (0600, never printed).
   - Then creates the role fixture once: a second native account `role-fixture@songhealth.test`
     (Author) with its own PAT in `role-fixture-pat` (0600) for the T019/T020 role cases.
     EmDash has no native way to create it here: an invite completes only with a passkey, and
     browsers reject the rpId `127.0.0.1`. So the installer writes the same user row as
     EmDash's dev-bypass and a token row in EmDash's own format (SHA-256 hash only). It
     re-mints only the PAT when the file is missing, and stops if the account was left with
     another role or disabled.
9. **Verify.** Runs `scripts/dev-runtime-verify.sh`.

## Daily use

- **Admin login.** Use EmDash's development-only bypass:
  `http://127.0.0.1:4324/_emdash/api/auth/dev-bypass?redirect=/_emdash/admin`. Passkeys
  need a domain origin: browsers reject the IP literal `127.0.0.1` as a WebAuthn rpId. To
  use passkeys later, change the origin to `http://localhost:4324` in the app unit; that is
  a reviewed change.
- **Logs.** `journalctl --user -u songhealth-dev-app.service -f` (and `…-db.service`).
- **Start/stop.**
  - `systemctl --user start|stop|restart songhealth-dev-app.service`. Stopping the database
    also stops the app.
  - Both services start with the user session. Linger is **not** enabled, so the runtime
    stops when the last session ends. Enabling linger (`loginctl enable-linger`) is a
    separate decision.
- **Browser and API tests.** Target `http://127.0.0.1:4324`.
  - **Credentials.** Never print, commit or copy the PAT or the route token into evidence.
    Do not re-run `setup/dev-bypass` as test setup.
  - **Variables.** `scripts/dev-runtime-env.sh <command>` runs a command with
    `PLAYWRIGHT_BASE_URL`, the credential file paths (`SONGHEALTH_DEV_ACCESS`,
    `SONGHEALTH_ROLE_FIXTURE_ACCESS`, `SONGHEALTH_T021_ROUTE_ACCESS`) and
    `SONGHEALTH_ADMIN_SESSION=dev-bypass`. A variable set beforehand, even to empty, wins.
  - **Frames.** The wrapper first looks whether headless Chromium draws a frame on the
    workstation (`scripts/browser-frames.ts`, about a second, three when none comes). A graphics
    card that hangs its driver leaves a page without frames: a read and a `goto` pass, and a
    click or a screenshot waits out the case's time limit. On no frame the command gets
    Chromium's own software driver (`VK_DRIVER_FILES`, `VK_ICD_FILENAMES`,
    `LIBGL_ALWAYS_SOFTWARE=1`) and the wrapper says so in one line on standard error, which a
    run's evidence keeps. A browser started without the wrapper, the Playwright MCP's too, is not
    covered (#683 retro).
  - **One run at a time, and a quiet host.** The runtime is one application and one database, and
    a suite's cases have 30 seconds each: start no second suite, and run no build, typecheck or
    formatter on the host while one runs (#247 retro: four cases timed out beside
    `npm run format` and `npm run typecheck`). After a run, the list ends with the tests that
    passed close to their timeout or ran past it, each with its two slowest steps
    (`tests/browser/near-timeout-reporter.ts`), then the host's load during the run against its
    cores, and with the failed tests that left assertions unrun, "stopped short"
    (`tests/browser/stopped-short-reporter.ts`; CODING_STANDARDS "Tests"). Its first line and its
    last name the commit the runtime serves and each source file the workspace has otherwise
    (`tests/browser/served-commit-reporter.ts`; #552 retro).
  - **Ordinary suites:**

    ```bash
    scripts/dev-runtime-env.sh npm run test:browser -- tests/browser/<suite>.spec.ts
    ```

    Without `SONGHEALTH_ROLE_FIXTURE_ACCESS` the T019/T020 role cases skip. The role cases
    change the fixture's role and restore it to Author at the end.
  - **Admin UI suites** (`cms-lifecycle-ui.spec.ts`, `cms-editor.spec.ts`).
    `SONGHEALTH_ADMIN_SESSION=dev-bypass` signs the test browser in through EmDash's
    development-only `auth/dev-bypass` session route (Product Owner decision 2026-10-29). For
    the existing dev admin it only sets the session cookie; each test logs out afterwards.
    Without it the authenticated journeys skip with that prerequisite.
  - **T021 public-read suite.** It runs only through its coordinator, from a checkout at the
    promoted commit:

    ```bash
    scripts/dev-runtime-env.sh node tests/browser/run-cms-public-reads.mjs
    ```

    It holds (exit 3, nothing run) unless verify passes and the runtime source equals that
    checkout's HEAD.
  - **Residue.** At the end of a task run, `scripts/dev-runtime-residue.sh` counts what the tests
    left behind: synthetic entries (live or in trash), media, terms, bylines, redirects and menu
    items. It exits 1 while any remain. It also counts the demo dataset's entries and lists any
    that is not published, with exit 1: a suite that returns the runtime's content to draft can
    fail to give it back, and `demo-dataset.ts add` publishes it again. A demo entry that has lost
    a link to another entry counts the same, and `add` links it again (#712 retro). After a suite
    was stopped part-way, `scripts/dev-runtime-env.sh node scripts/remove-synthetic.ts` lists the
    entries, terms and media it left, and `--apply` removes them (#694 retro). What the e-GP importer
    keeps counts as residue whatever its marks: its notices, the records of their addresses and
    its last run. After the Announcements are permanently deleted, the plugin's `forget` route
    takes the notices with their records; the run is the row
    `plugin:songhealth-egp-importer:state:run` of `options`, which no route deletes (#684 retro).
    The importer's pause switch left off counts too: on this runtime the importer stays paused,
    and whoever turns the switch off for a fetch by hand turns it on again, in the plugin's
    settings form (`production-foundation.md` §7.14; #685).
  - **The database during a run.** Residue's last line counts the database connection errors in
    the app's journal over the last hour, with the first one's time. A suite's timeout or a 500
    from the native API at that time is the host's: run that suite again alone before reading
    the change for a cause (#246 retro). The line never changes the exit status.
  - **The 404 log.** EmDash logs every miss, including the tests' deliberate requests for
    missing pages. That log can be cleared only as a whole or pruned by age, not entry by entry,
    so its synthetic misses stay until one clear just before the Product Owner's review (Feature
    003 handoff, #67). Residue reports them and does not fail on them. It counts the misses
    without the synthetic marks, 0 included, and lists each by its path and time, such as one a
    person met while browsing.
    `scripts/dev-runtime-residue.sh --clear-404-log` makes that clear through the native API and
    then reports, but only while every miss is synthetic: otherwise it lists the others, clears
    nothing and exits 3. Once someone has looked at them, `--clear-404-log-including-others`
    clears them too (#123 retro).
- **A walkthrough "on a phone".** The origin is loopback only, so a phone cannot reach it, and
  the Product Owner's walkthrough uses the browser's device mode at 375 px. That shows the phone
  layout, but no real phone and no real touch. The walkthrough's question names that gap, so the
  Product Owner accepts it with the result (#151 comment 6659258529, item 1). A ticket that needs
  real touch runs "A phone trial of a feature" below.
- **Source edits.** Make them in the workspace and promote them. The runtime checkout is never
  edited in place: the app refuses to start when its HEAD is not the promoted commit, and
  verify fails on a dirty tree.

## Promote a new commit

```bash
~/dev/songhealth-quadlet/scripts/dev-runtime-update.sh --sha <commit>   # [--no-backup] [--replace] [--force | --wait]
```

The runtime checkout fetches from the workspace repository. A commit made on GitHub, such as a
pull request's merge, reaches it once a workspace branch holds it:
`git fetch origin <branch>:<branch>` (#122 retro).

The update runs these steps:

1. Refuses while a window holds the runtime ("A window" below). Refuses a commit that does not
   contain the one the runtime serves, and names that commit. Such
   a promotion takes the runtime away from another line of work, such as another feature's branch
   that a session is still testing (#177 retro). Pass `--replace` once that work no longer needs
   the runtime. The check runs again after a `--wait`, since another promotion can land during it.
2. Refuses when an Admin page was opened in the last 10 minutes, and lists those page loads. The
   stop in step 3 and the restart in step 5 would cut off someone editing in the Admin, and the
   Product Owner uses this Admin. Verify's own probe of the Admin does not count, and neither do
   the browser suites' own Admin sessions: `tests/browser/cms.helpers.ts` records each one's start and end in
   `~/.local/state/songhealth-qdev/admin-test-sessions` when the suite runs through
   `scripts/dev-runtime-env.sh`.
   - Pass `--force` only for Admin loads you know are your own and the guard still lists, such as
     a test that failed before it logged out.
   - Pass `--wait` to wait for the Admin instead: the update lists the loads, waits until no Admin
     page has been opened for 10 minutes, and goes on. The wait can be long, so run it in the
     background.
   - Before a restart the update does not make (`systemctl --user restart …`), run
     `scripts/dev-runtime-admin-activity.sh`. It lists recent Admin loads with this same filter, so
     verify's probe never reads as a person.
   - The guard sees page loads only. The Admin routes its screens in the browser
     (`@tanstack/react-router`), so an editor who opened it earlier and kept working passes
     unseen.
3. Stops the app, then takes a Recovery Set of the database and media into
   `~/.local/state/songhealth-qdev/backups/<UTC>/` ("Backup and restore" below), which needs the
   app stopped. When the backup fails, it starts the app again and stops, with nothing changed.
4. Moves the checkout to the commit and records it.
5. Hands over to that commit's installer. The installer runs `npm ci` only if the lockfile
   changed, refreshes changed units, starts the app and runs verify.

Keep the backup whenever the commit can change data: a new `package-lock.json` (an EmDash upgrade
runs its migrations on the first request), the seed, the content model, or a model-update step.
A commit that changes only code, tests or docs can skip it with `--no-backup`. That suits the
repeated promotions of a test-first loop, where the last backup taken already holds the data.

A promotion never changes the content model of the existing database. When the commit's
`seed/seed.json` changes the model, verify reports the content-model check as FAIL at the end of
the promotion until the model-update step below has run.

If that commit upgrades EmDash, its new core migrations run on the first request. Going
**back** afterwards means restoring the pre-update Recovery Set. The restore admits a set only
when the commit it records equals the runtime's promoted commit, so first point the checkout
back at the set's commit while the app is stopped, then restore with that commit's own restore:

```bash
cd ~/dev/songhealth-quadlet
systemctl --user stop songhealth-dev-app.service
git -C ~/dev/songhealth-quadlet checkout --detach <old-commit>
printf '%s\n' <old-commit> > ~/dev/songhealth-quadlet/.songhealth-qdev-source-identity
node scripts/recovery-set.ts restore dev <dir>       # type yes for the database, then for the media
scripts/dev-runtime-install.sh --sha <old-commit>    # reinstalls deps/units if needed, starts, verifies
```

A commit from before #221 restores its own sets, of four `qdev-*` files, with the restore its
own `development-quadlet.md` "Backup and restore" names.

## Update the content model

EmDash applies the seed only when it sets up a fresh database. An existing database gets a later
content model from the model-update step:

```bash
~/dev/songhealth-quadlet/scripts/dev-runtime-model-update.sh
```

- **What it does.**
  - It runs `scripts/model-update.mjs` in the app container. The script compares the promoted
    commit's seed with the database through EmDash's native schema API, with the development PAT
    on standard input.
  - When changes are pending, the step refuses while an Admin page was opened in the last 10
    minutes, as a promotion does, since it stops the app. Otherwise it stops the app, takes a
    Recovery Set into `~/.local/state/songhealth-qdev/backups/<UTC>/` ("Backup and restore"),
    starts the app again (its unit's start waits until it is healthy), applies the changes, reads
    the model again to confirm it, and runs verify. When the backup fails, it starts the app again
    and stops, with nothing changed.
  - With nothing pending, it changes nothing and takes no backup, so it is safe to run again.
- **What it manages.** First the seed's block types, such as the ITA block types `ita_requirement`,
  `ita_file` and `ita_link` that MOIT's Evidence is made of (#122):
  - it creates the block types the database lacks;
  - it updates a changed one in place, by the fingerprint of its active version. EmDash refuses a
    change that would break the blocks already stored, and the step asks for no new version;
  - it deletes none, since EmDash 1.1.0 has no route for that: a block type the seed drops stays,
    left out of the blocks fields' allowed types.

  A collection the seed has and the database lacks, such as MOIT, is created with the seed's
  settings and fields. For each collection the database has:
  - its URL pattern;
  - its `supports` values: it adds the missing ones and removes none, and SEO also sets the flag
    that puts the collection in the native sitemap;
  - whether it is routable;
  - its Admin sidebar folder, position and icon (#169): set to the seed's, and one the seed does
    not give is removed, so a folder or an icon set in the Admin's content-type editor, or an order
    dragged in its content-type list, is put back. The hidden flag and the Dashboard quick action
    stay as they are;
  - its title and date fields, which the Admin's list shows and sorts by: set when the database
    has none, after the fields they name, so a run cut short after creating a collection still
    gives it them;
  - its fields: it creates the seed's fields that the collection lacks, such as Personnel's
    `leadership_order`, Service's `icon` and a Health Service's `coordinates` (พิกัด), and removes
    none but a retired field: a Health Service's `latitude` and `longitude`, which พิกัด replaced
    (#546). It deletes those through EmDash's native field delete, which drops their column with
    the values stored in it, while the database has them and the seed does not declare them, after
    every other change and before the taxonomies. A blocks field gets the seed's
    allowed block types, in the order the Admin's picker offers them, and its item limit. A choice
    field (`select`), such as Service's `icon`, gets the seed's values in the seed's order, the
    order the editor lists them in (#248); an entry that holds a value the seed no longer has keeps
    it until staff choose again. A new seed field also joins the approved field list of the
    Feature 002 suite that allow-lists that collection (`tests/browser/cms-personnel.spec.ts`,
    `cms-facilities.spec.ts`), or that suite fails on the unexpected field.

  For each taxonomy the seed gives reference terms, such as the Document Types `policy`, `plan` and
  `result` that the About pages list by, it adds the terms whose slug the taxonomy lacks. A term
  staff relabelled keeps its label, and no term is removed.

  It deletes EmDash's core taxonomies Categories and Tags (`category`, `tag`), with their terms,
  through the native taxonomy delete, while the database has them and the seed does not declare
  them (#175). EmDash's migrations create both on every database for a `posts` collection that
  Songhealth does not have. It deletes no other taxonomy, and it deletes these last, so a refused
  change stops it before it deletes anything.

  For each menu the seed declares, such as the three Homepage menus staff curate, it creates the
  menu, empty, when the database has no menu of that name. A menu staff relabelled keeps its label,
  and no menu or item is removed.

  A URL pattern that the database already has with another value, a field or a block type's field
  that it has with another type, a block type whose active version is not the seed's, or a taxonomy
  the database lacks, stops the step before it changes anything. Replacing a pattern would move
  every public address of the collection, and changing a field's type or a block type's version
  would change what stored content means, so each is a Product Owner decision, not a step. When
  EmDash refuses a breaking block-type change, the step stops before it changes any collection,
  field, term or menu.
- **Types.** Nothing needs regenerating. The repository does not use EmDash's generated types, and
  the dev server rewrites its untracked `emdash-env.d.ts` after each schema change.
- **Production.** The same script updates a production database:
  `production-foundation.md` §7.4.

## Demo dataset

The demo dataset is realistic content that fills every page and every Homepage section, so the
Product Owner can review the site before real content exists (#66; spec #51 "Demo dataset",
approved Q4). It is development-only: it never enters the seed, a production database or a
production image. It stays installed on this runtime until the Product Owner asks for its removal.
That is the Product Owner's exception to the task-run cleanup rule (2026-10-29).

```bash
scripts/dev-runtime-env.sh node scripts/demo-dataset.ts add      # install it, or complete it
scripts/dev-runtime-env.sh node scripts/demo-dataset.ts remove   # take all of it away
scripts/dev-runtime-env.sh node scripts/demo-dataset.ts links    # list the links it has lost
```

- **What it holds.** `scripts/demo-dataset/content.ts` defines it: News (some of it Health News),
  Activities with and without pictures, Announcements (current, upcoming and closed), Services
  with an icon each (#248), Health Services in three demo Areas, Health Content, Health Reports
  with their Documents,
  Documents of the types policy, plan and result (one superseded by its successor), Personnel
  with two Leadership, the reserved Basic Pages, Office Contact values with the Facebook and
  YouTube handles, items in the three Homepage menus, and MOIT 1 and MOIT 2 of fiscal year 2570
  after the prototype's (#126): MOIT 1 is short, and MOIT 2 has 63 blocks with sub-Requirements,
  both Rounds, site pages marked current and external links. A district health fair is told by
  a News item without a body and by an Activity, both with a Summary, whose picture is one demo
  One Page; the Activity has twelve photos with alt text and captions, so its photos fold after
  the eighth (#149; spec #144 "Demo dataset"). The Featured item keeps its landscape picture.
  Each Document's file and each Evidence file is a one-page Thai PDF that `add` prints with
  Playwright's Chromium, the one the browser suites use, in the site's own Mitr and Anuphan
  (#66 comment 6541144669; #693). The One Page is a JPEG of a portrait A4 sheet, 1588 × 2246, that `add`
  renders with the same Chromium and fonts. A runtime that holds a PDF or the One Page under the
  same name keeps it until `remove` and `add` print it again.
- **How it is marked.**
  - Every title starts with `[ตัวอย่าง]`. The Personnel prefix stays empty, so each name starts
    with the mark (#61 comment 6514145827).
  - Entry slugs, term slugs and media filenames start with `demo-`. The reserved Basic Pages
    (`about`, `organization`, `privacy`, `accessibility`) keep their reserved slugs, so the
    commands recognise them by the title mark.
  - Each menu item it adds has the CSS class `demo-dataset`, which the Homepage never renders.
  - Its dates count from the day `add` runs: an Announcement it shows as current closes 30 to 45
    days later, and one has no closing date.
- **`add`** reads the runtime through the native API and installs what is missing:
  - it creates the missing terms, pictures, PDFs and entries, and takes the dataset's entries out
    of the trash;
  - it publishes each dataset entry that is not published;
  - it deletes `demo-ita-removed.pdf` from the library once MOIT 1, which uses it, exists, so its
    Evidence 2.3 shows the unavailable state. It uploads that file only for a MOIT 1 it creates,
    so a later `add` leaves the state as it is;
  - it fills each Homepage menu that is empty or holds only the dataset's items, and each Office
    Contact value and handle that is unset.

  An entry it finds keeps its fields: to bring back the dataset as defined, or to move its dates
  to today, run `remove` and then `add`. When the dataset only gains a field's value, such as a
  Service's icon (#248), save that value on each of its entries through the native API and publish
  the entry again: the dataset stays installed and its dates stay. What holds content the dataset did not make stays as it
  is, and `add` names it on a `left … as it is` line: a Basic Page at a reserved slug whose title
  lacks the mark, a menu with an item the dataset did not add, an Office Contact value or a handle
  with another value.
- **`remove`**:
  - it takes the dataset's items out of the menus;
  - it moves each demo entry to the trash and purges it, including one in the trash already or
    one the dataset no longer lists;
  - it deletes the demo terms, pictures and PDFs, so an entry of the office's own that used one
    loses it;
  - it unsets each Office Contact value and empties each handle that still holds the dataset's
    value. The settings API can empty a handle but not delete it, and the site shows an empty
    handle as unset.
- **Each command confirms its work.** After it changes the runtime, it reads the runtime again and
  plans once more. It exits 0 when nothing is left to do, 1 when something is (it names what), and
  2 for a wrong argument. A second `add` therefore changes nothing.
- **Credentials.** The commands act as `dev@emdash.local` with the development PAT that
  `SONGHEALTH_DEV_ACCESS` names, and never print it. Only the development-only `setup/dev-bypass`
  creates that account, so the commands cannot run against production.
- **Tests.** The browser suites tolerate the dataset. They assert on their own uniquely titled
  fixtures, and a test of an empty section returns the runtime's own entries to draft and
  publishes them again at their own dates (`tests/browser/public.helpers.ts` `BorrowedEntries`).
  `tests/browser/public-demo-dataset.spec.ts` checks that the installed dataset fills every page
  and every Homepage section, and sweeps every public template it fills with the axe, focus and
  reflow checks (#67). It skips while the dataset is not installed, so evidence that rests on the
  sweep shows its tests as passed, not skipped. The residue scan
  counts only synthetic fixtures as residue, so the dataset never counts as residue; it reports
  separately a dataset entry that is not published.

## Verify

`scripts/dev-runtime-verify.sh` is read-only and prints one PASS/FAIL line per check, then
`VERIFY: PASS` or `VERIFY: FAIL`. It checks:

- both services are active and both containers healthy;
- publication is loopback 4324 only, and the database has no host port;
- the public SSR marker is served and the native Admin UI is reachable;
- EmDash setup is complete;
- `emdash migrate --check` reports no pending or unknown migrations (run inside the app container);
- the least-privilege app role owns `songhealth_qdev`;
- the runtime source is the promoted commit, with a clean tree;
- EmDash accepted `EMDASH_ENCRYPTION_KEY`;
- the development PAT authenticates as `dev@emdash.local` (Administrator);
- the role fixture PAT authenticates as `role-fixture@songhealth.test`, enabled, with role Author;
- the dev-only T021 fixture route answers its 0600 route token and refuses requests without it;
- the database has the promoted seed's content model, block types, fields, reference terms and
  menus, without EmDash's Categories and Tags or a Health Service's retired `latitude` and
  `longitude`: the model-update step's read-only check, run in
  the app container. Feature 003's share is, for example, each public collection's URL pattern
  and SEO support, Personnel kept non-routable with its `leadership_order` field, the Document
  Types `policy`, `plan` and `result`, and the three Homepage menus. Feature 004's is the MOIT
  collection with its fields, its Evidence field's allowed block types and limit, and the three
  ITA block types. #169's is each collection's Admin sidebar folder, position and icon. Feature
  005's is the terms the migrated content uses (#175): the Announcement types `procurement`,
  `recruitment` and `general`, the Document Type `order` and the Topic `pm25`. Feature 008's is
  Service's `icon` field with its 18 names, in order (#248);
- the Office Contact plugin is registered and enabled, with its settings form;
- the e-GP importer plugin is registered and enabled (#681).

Runtime results are interpreted only against the commit verify reports.

## Production image check

```bash
scripts/production-image-check.sh --sha <commit> [--image <ref>] [<news-path>] [-- <command> [<arg>...]]
```

It builds `deploy/Containerfile` at the commit and shows what production serves, which `astro dev`
cannot. Run it when `deploy/Containerfile`, `deploy/quadlet/songhealth-app.container` or a
dependency with a native binary changes, and for the ADR 0003 revisit of production images. A
Release's cut runs it as its image check (spec #450 "Releases", step 3; `production-foundation.md`
§7.7) with `--image`: then it checks the Release's own image, built from the commit, in place of a
build of its own, and leaves that image in place (Product Owner, #455 comment 7163433918).

- **Build.** It builds from a `git archive` of the commit, so untracked files never enter, with
  `--layers=false`, which commits the final image alone. A build took 88 to 111 s on this host
  (#276, three runs).
- **Native pieces.** It checks that Tailwind's oxide binary and `sharp` load in the image, in a
  container with no network. `sharp` is optional (spec #51), so it is reported, not failed.
- **The startup build** (#453). Each time the production container starts, its startup gate
  removes the migration manifest and runs `npm run build` in it (S2 of
  `tests/operations/verify-startup.sh`). The check runs that build as the image's own user, in a
  container with no network and the placeholder inputs of the Containerfile's build stage. It
  fails when the build exits non-zero, when it does not write the server entry and the manifest
  anew, when the user is root, or when a path under `/app` is world-writable. It prints the
  build's time and its peak memory. The image built from `main` at `a7e287d` fails here with
  `EACCES` on `/app/.astro`. The gate's checks of the manifest's content (its schema and EmDash
  version, the migration set and its fingerprint) are not repeated: S2 runs them at each start.
- **One run.** It runs the image once against this runtime's data: the Product Owner's exception
  to one application server (#67 comment 6558196151).
  - It runs the image as the commit's application unit would: with Podman's init when the unit
    sets `RunInit=`, and with the unit's stop timeout (`StopTimeout=`, Podman's 10 s without one).
    It prints how long the server took to serve `/` and its peak memory.
  - The container joins the runtime's private network and connects to the database as the
    least-privilege app role, with the runtime's podman secrets as environment variables.
  - It mounts the media volume read-only and publishes `127.0.0.1:4325` only.
  - Production's migration mode is `check`, so the run changes no schema. A page it does not find
    lands in EmDash's 404 log, as on this runtime.
- **Output.** It prints how the first picture on a News page is served by the image and by this
  runtime: its declared size, whether `src` is the original or a rendition, and the bytes it
  downloads. The default page is the demo dataset's Featured News.
- **A command of its own.** After `--`, a command runs while the image serves, with `CHECK_ORIGIN`,
  `CHECK_IMAGE` and `CHECK_NETWORK` in its environment, and its failure fails the check. ADR 0003's
  revisit runs `node scripts/measure-page-weight.ts <path>...` this way (#183).
  `node scripts/check-built-reveal.ts [<screenshot-dir>]` reads the Homepage's reveal on the built
  page in Playwright's Chromium: one part below the window waits with motion allowed, shows once
  it is scrolled to, and shows from the start with reduced motion preferred. It fails when the
  built page has lost the reveal, and writes a screenshot of each state into `<screenshot-dir>`
  (#276). Run it after a change to the reveal's styles in `src/styles/global.css` or to a
  dependency that builds the stylesheet (Product Owner, 2026-11-13: #276 comment 6842672237).
  `node scripts/database-down.ts` takes the development database away for about ten seconds and
  fails unless every page answers 500 with the whole 500 page, then 200 once it is back (#716
  retro). It prints how long each server gave no answer after the database's return (#785). Run it at an upgrade of `@astrojs/node`, and after a change to the adapter's settings,
  the 500 page or what the shell reads.
- **The stop** (#453). It stops the run with `podman stop` and fails when the container is killed
  at the stop timeout, or exits with a status other than 0 and those the unit's
  `SuccessExitStatus=` counts a success, on which systemd would mark the unit failed. It prints
  the stop's time and exit status. The verdicts of the startup build and the stop are
  `scripts/production-image-check/plan.ts`'s, under node:test.
- **Cleanup.** It removes the container and the image it built on every exit, pass or fail, and
  lists any image the run added that is still there; an image given with `--image` stays. Other
  projects share this image storage, so it never removes an image by its age or by a difference in
  the image list. The image it builds is never deployed or tagged as a Release.
- **Credentials.** It prints log lines only on a failed start, with anything shaped like a
  credential masked.

## Backup and restore

The runtime's Recovery Set (`GLOSSARY.md`) comes from the command production uses
(`production-foundation.md` §7.6), given `dev`. Run it from the runtime's checkout, whose scripts
belong to the promoted commit, with the app stopped and the database up:

```bash
cd ~/dev/songhealth-quadlet
SET=~/.local/state/songhealth-qdev/backups/<UTC time, such as 20261125T1200Z>
install -d -m 0700 "$SET"
systemctl --user stop songhealth-dev-app.service
node scripts/recovery-set.ts backup dev "$SET"
systemctl --user start songhealth-dev-app.service

systemctl --user stop songhealth-dev-app.service
node scripts/recovery-set.ts restore dev "$SET"     # type yes for the database, then for the media
systemctl --user start songhealth-dev-app.service
scripts/dev-runtime-verify.sh

node scripts/recovery-set.ts check dev "$SET"       # the integrity check on its own
```

- **Backup.** It refuses while `songhealth-dev-app.service` runs, and prints the stop and start
  commands. It writes `database.dump` (a `pg_dump` of `songhealth_qdev`), `media.tar` (the
  `songhealth-qdev-media` volume without its `.songhealth-qdev-media-store` marker) and
  `manifest.json`, owner-only, and prints the totals. A promotion and the model-update step take
  one themselves.
- **Restore.** It admits only a set of `dev`'s taken while the runtime served the commit it serves
  now (see the rollback steps above), whose files all match the manifest. After a `yes` for each,
  it recreates the `public` schema owned by `songhealth_qdev_app`, restores the dump as that role,
  empties the media volume but for its marker, extracts the archive, and checks every table, the
  migrations and every media file against the manifest. Exit 1 changed nothing; exit 3 left the
  runtime partial: keep the app stopped and restore again.
- **The media store's marker.** A set leaves out `.songhealth-qdev-media-store`, and the restore
  keeps the volume's own and refuses a volume without one. The marker is a provisioning record, as
  on production (`production-foundation.md` §5.3): a volume that lost it is an incident to
  investigate, and nobody creates it by hand (#221 comment 7153300185). On the Product Owner's
  word, stop the app, remove `songhealth-qdev-media`, run `scripts/dev-runtime-install.sh`, which
  creates the volume with its marker and starts the app, stop the app again, and restore a set into
  it.
- **`check`.** A difference prints `FAIL` with each table or path and exits 1, with nothing
  changed. While the app runs, the tables it writes differ.
- **A failed tool.** When a tool the command runs fails, such as `pg_dump`, `pg_restore`, `psql`,
  `tar` or `podman`, it prints the tool, how it ended and a file's path, and none of the tool's text
  (no path when the tool never started, or when the file could not be written). The file holds the
  tool's whole standard error, which can quote a row's content, so read it on this host and do not
  paste it into an issue or a pull request. It is owner-only, in a new private folder
  `songhealth-recovery-set-*` under the temporary directory (`/tmp`), and stays until the system
  clears that directory (#448).
- **A lost output.** The exit status holds when the command's own output cannot be written (a full
  disk, a closed pipe), as `production-foundation.md` §7.6 says: 3 still means a partial runtime,
  and 1 that nothing was changed (#566).
- **Sets from before #221.** The `backups/` folders of four files (`qdev-db-*.dump`,
  `qdev-media-*.tar`, `qdev-checksums-*.sha256`, `qdev-meta-*.txt`) are restored by their own
  commit's restore (the rollback steps above).
- **A window:** backing up, changing the data and restoring as one held stretch is "A window" below.
- **What a backup covers.** Database and media only. The secrets (including
  `EMDASH_ENCRYPTION_KEY`, needed to read encrypted plugin settings) live in the podman secret
  store and are not part of any backup.

## A window

A window takes the runtime's data away for a while and brings it back: a backup, the change, such
as removing the demo dataset and importing the migration's trial, then a restore (#178 retro).
Every session shares this runtime, and a promotion during a window leaves a backup the restore
refuses, so a window holds the runtime. A script the window runs for the first time runs once on
the demo dataset and goes through review before the window opens, since a wrong number found after
the restore costs another window (#183 retro):

1. Agree with the Product Owner when the window closes, then
   `scripts/dev-runtime-window.sh open "<why, with the ticket>" <until, UTC, such as 2026-11-11T12:00Z>`
   writes the lock. It refuses while a Songhealth browser suite runs, which the lock cannot stop,
   and names each one's process and directory: a Playwright process that runs from the workspace,
   one of its worktrees or the runtime checkout. The Playwright MCP servers and another project's
   suites are left out (#221 retro). A window held while a person reviews its data closes at that time too: one held
   for a review with no end stayed open 19 hours while another session's suite waited (#238 retro).
   `scripts/dev-runtime-update.sh` and `scripts/dev-runtime-env.sh` refuse from now on, naming the
   window and its close time, for every session. Its holder runs
   `scripts/dev-runtime-env.sh --in-window <command>`.
2. `scripts/dev-runtime-verify.sh`, `scripts/dev-runtime-residue.sh`, then a Recovery Set into a
   new folder under `~/.local/state/songhealth-qdev/backups/`, with the app stopped and started
   again ("Backup and restore").
3. The work. When a person walks through the result, read what they opened before step 4, while
   it can still be walked again (#184 retro):

   ```bash
   node scripts/dev-runtime-opened.ts <UTC time, such as 2026-11-13T01:42:00Z> \
     --expect <each address the steps gave>
   ```

   It prints each page a request named and each stretch where `/` was asked for more often than
   the container's health check asks, every 15 seconds (#250 retro), then each expected address
   the log does not show answered: the steps to ask about again (#287 retro). The log starts at the app's
   last start, drops query strings, so a filter's address reads as its list's, and holds no window
   width. A walkthrough outside a window is read the same way, before the next promotion.
4. Put it back: `systemctl --user stop songhealth-dev-app.service`, then the restore above (it asks
   twice, so type `yes` twice), `systemctl --user start songhealth-dev-app.service`, and verify.
5. `scripts/dev-runtime-window.sh close`. `scripts/dev-runtime-window.sh status` says whether one is
   open, prints why it opened, when, the directory it was opened from and its close time, warns
   once that time has passed, and prints the newest line of
   `~/.local/state/songhealth-qdev/runtime-events.log`. Each window's open and close, and each UAT
   node's start and stop, adds a line there with its time and script, so a session reads what
   another one did to the runtime.

**A window another session left open** is closed on the Product Owner's word, by steps 4 and 5 (#240
retro; #238 comment 6787146310 is the worked record). Its backup is the folder under
`~/.local/state/songhealth-qdev/backups/` whose `manifest.json` has the first `createdUtc` after the
window opened (before #221, whose `qdev-meta-*.txt` has the first `created-utc`). Before the
restore, stop what the window started (its issue and the directory `status` prints name it, such as
`scripts/dev-runtime-uat.sh stop`), and back up the runtime as the window leaves it, so the restore
can be undone. Record what was done on the window's issue.
`scripts/capture-screenshots.mjs` stops while a window is open, since its pages then show the
window's content.

## Thai search UAT through a Tailscale Funnel

Staff test Thai search on the migrated content from their own devices, before the production track
(ADR 0002's trigger; #238). For that window only, the runtime is public through a Tailscale Funnel
(the Product Owner's decisions, #238 comment 6762442208). `scripts/dev-runtime-uat.sh`, run from a
checkout that holds it, starts and stops two containers on the host network, labeled
`io.songhealth.runtime=uat`:

- **`songhealth-uat-proxy`**: `scripts/uat-proxy.ts` on the app unit's Node image, listening on
  `127.0.0.1:4325` only. It answers GET and HEAD alone. It refuses every `/_emdash` path but a
  media file, every `/_image` whose `href` is not a media file, a path with a percent-encoded ASCII
  character or a dot segment, and the paths only the dev server answers: `/media` and the
  `/@fs/` paths, which serve the media store outside EmDash's media route, every other `/@` path
  but `/@vite/client`, and every `/__` path, `/__open-in-editor` among them. It sends `Host: 127.0.0.1:4324` with
  no cookie, credential or forwarding header (`scripts/uat-proxy/policy.ts`), and logs one line
  per request: its time, status, method, target and browser.
- **`songhealth-uat-tailscale`**: `tailscale/tailscale:v1.104.4` pinned by digest, an ephemeral node
  named `songhealth-uat` that funnels `https://songhealth-uat.<tailnet>.ts.net` on 443 to the proxy.
  Its state lives in memory, so it never outlives the container. This host's own Serve and Funnel
  configuration, which holds 443, 8443 and 10000, stays untouched.

**Joining the tailnet.** The node takes no auth key. It prints a login link, and the Product Owner
opens it in a browser signed in to the tailnet's Tailscale account and approves the node (#238
comment 6763361252, item 1). The tailnet's Funnel attribute must cover that account. Every start
makes a new node, so every start needs the approval again.

**Commands:**

- `scripts/dev-runtime-uat.sh start` saves `tailscale serve status --json`, starts the proxy, and
  runs `check` against it on loopback. Only when that passes does it start the node. It prints
  "approve the node in Tailscale: <link>", waits up to ten minutes for the approval, then prints
  the URL. Any failure, or no approval, removes what it started.
- `scripts/dev-runtime-uat.sh check <URL>` asks the URL for `/`, `/search?q=วัคซีน`, a topic filter
  of `/news/health`, a picture's `/_image` and its media file. Each must answer 200 with the body that
  loopback gives, random ids aside. It also asks for `/_emdash/admin`, both dev-bypass routes,
  `/_image` of `setup/dev-bypass`, the picture's file under `/media` and under `/@fs/src/media`,
  and `/__open-in-editor`, each refused with 403, `/_%65mdash/api/setup/dev-bypass`, refused with 400, and `POST /`, refused
  with 405. Then it checks that the page's own picture addresses name `127.0.0.1:4324`. It ends
  `UAT CHECK: PASS` or `FAIL`. A new Funnel name can take some minutes to resolve.
- `scripts/dev-runtime-uat.sh stop` logs the node out, which deletes an ephemeral node from the
  tailnet at once. It saves the proxy's log under `~/.local/state/songhealth-qdev/uat/` and prints
  its path, removes both containers, and compares this host's Serve status with the
  one `start` saved.
- `scripts/dev-runtime-uat.sh status` lists the containers, the URL and the newest runtime event.

**On the UAT date** (`09` §13, inside "A window" above):

1. Open the window and back up (its steps 1–2).
2. Remove the demo dataset and import the trial, then verify it:

   ```bash
   M=~/.local/state/songhealth-migration
   scripts/dev-runtime-env.sh --in-window node scripts/demo-dataset.ts remove
   node scripts/migration.ts import "$M/WordPress.2026-11-06.xml" "$M/wp-content.zip" \
     --origin http://127.0.0.1:4324 --token-file ~/.local/state/songhealth-qdev/dev-pat
   node scripts/migration.ts verify "$M/WordPress.2026-11-06.xml" "$M/wp-content.zip" \
     --origin http://127.0.0.1:4324 --token-file ~/.local/state/songhealth-qdev/dev-pat
   ```

   ADR 0002's search latency at this volume is already measured on the same import
   (`docs/evidence/184-trial-import.md`), so the UAT adds how fast the search feels to the staff.

3. Note the UTC time as epoch seconds (`date -u +%s`), then `start` and `check <URL>`. Give the
   staff the URL and `docs/operations/thai-search-uat-checklist.md`.
4. After the staff finish, `stop`. Then confirm that no Admin change came in while the node was up:
   the first command prints nothing when none did. The second, on the log `stop` printed, prints
   nothing when every request the proxy passed on was a GET or a HEAD; it answered every other
   method itself, with 405:

   ```bash
   journalctl --user -u songhealth-dev-app.service -o cat --grep songhealth-admin-change --since @<epoch>
   awk '/^[0-9]{4}-/ && $3 != "GET" && $3 != "HEAD" && $2 !~ /^4/' <the proxy's log>
   ```

5. Put it back and close the window (its steps 4–5). The restore brings the demo dataset back:
   `scripts/dev-runtime-env.sh node scripts/demo-dataset.ts add` then writes nothing and prints
   "the demo dataset is installed: …". Then verify reads `VERIFY: PASS` and residue
   `RESIDUE: NONE`.
6. Record the staff's results on #238 with the commit verify printed.

## A phone trial of a feature

The Product Owner tries a ticket's touch behaviour on a real phone, on the demo content, through the
same proxy and node (#552 is the worked record). The runtime serves the commit under trial, and no
window opens, since the content does not change.

1. Check the feature through the proxy on loopback alone: `node scripts/uat-proxy.ts 4326`, the
   ticket's own check against `http://127.0.0.1:4326`, then stop the proxy. What the proxy refuses
   goes to the Product Owner, and its rules stay as they are.
2. On the Product Owner's word at that time, `scripts/dev-runtime-uat.sh start`, and hand over the
   approval link it prints. Once the node is up, `check <URL>` and the ticket's check against the
   URL.
3. Give the Product Owner one page's address, the gestures to try, every choice still open on the
   ticket, and the question of which phone it is: a browser seldom names the model.
4. `stop` as soon as they have finished. Then read the proxy's log: the awk command of the UAT's
   step 4 prints nothing, no answer of 200 names a file outside the site, and the lines of the
   trial's page name the browser for the record:

   ```bash
   awk -v page='"<path of the page>' 'index($4, page) == 1' <the proxy's log>
   ```

5. Record the result on the ticket with the commit, the phone and its browser.

Scanners find a Funnel name within a minute (#552: 30 requests answered 404). Residue then lists
their misses as not synthetic, and `--clear-404-log` refuses until the Product Owner has them
cleared with `--clear-404-log-including-others`.

## Uninstall

- `scripts/dev-runtime-uninstall.sh` stops the runtime and removes its units. It keeps the
  data, secrets, PAT, backups and checkout, so the installer brings the runtime back as it was.
- `scripts/dev-runtime-uninstall.sh --purge` additionally deletes the two volumes, the four
  runtime secrets, the T021 route token pair, the network and both PATs, after a typed
  confirmation. It never deletes the checkout
  or backups.

## Guards and failure handling

| Symptom | Cause and response |
| --- | --- |
| The app exits with `refusing` (exit 78; not restarted) | The message names the cause: dependencies are missing (re-run the installer), the checkout is not the promoted commit (use `update`), the media store marker is missing (an incident: "Backup and restore"), or a secret is malformed. |
| The database refuses: "no database cluster and no first-initialization authorization" | The data volume was recreated or emptied. Restore a Recovery Set; never let it re-initialize silently. |
| Install stops: "app role missing or wrong" | The first initialization failed partway. The database holds no application data yet, so run `uninstall --purge` and install again. |
| Install refuses an unlabeled volume, a media volume without its marker, or partial secrets | A foreign or half-made resource. Inspect it; purge only what this runtime created. A media volume of this runtime that lost its marker is an incident: on the Product Owner's word, remove it with the app stopped, run the installer, stop the app again and restore a Recovery Set ("Backup and restore"). |
| Port 4324 is in use | Something else listens there. There is no fallback port: resolve the conflict at its cause. |
| The PAT check fails | `dev-pat` is missing, has the wrong mode or was revoked. Minting a new one means running `setup/dev-bypass?token=1`, which rotates the token; do that only deliberately. It also applies the seed again, which empties the seed's menus, the Homepage menus included (emdash 1.1.0 `src/seed/apply.ts`): note their items first and put them back in the Admin. |
| The role fixture check fails | `role-fixture-pat` is missing, or a role test was interrupted and left the account with another role or disabled. Restore it in the Admin (Users: Author, enabled), or delete the file; then re-run the installer, which re-mints the PAT. |
| The content-model check fails | The database lacks part of the promoted seed's model, or still has EmDash's Categories and Tags or a Health Service's retired `latitude` and `longitude`: run `scripts/dev-runtime-model-update.sh`. If the step reports a problem instead, a URL pattern, a field type, a block type's field type or a block type's version differs from the seed's, or a taxonomy is missing. Bring that to the Product Owner before changing any of them. |
| The T021 coordinator holds | The message names the prerequisite. Verify fails: fix the runtime first. The runtime is at another commit: promote the tested commit. The route is missing (404): the commit predates the dev configuration. The token is unprovisioned (503) or does not match (403): delete `t021-route-access.json` and re-run the installer. |

**Never run `podman volume prune` or `podman system prune --volumes` while the runtime is
stopped.** Stopped containers do not hold the volumes, so prune deletes the development database
and media. **Never run `podman image prune -a` or `podman system prune -a` either.** This
account's storage also holds the accepted Feature 001 production image
`localhost/songhealth-app:0.0.1@sha256:4cfccf41…`, which no rebuild can reproduce
(`docs/operations/production-foundation.md` §4.5).

## Boundaries

- Production definitions (`deploy/quadlet/`, `deploy/Containerfile`,
  `docs/operations/production-foundation.md`) are unchanged.
- This runtime must not grow into a parallel production stack. T022 and T028 run on the Production
  host, not here (T022: #467).
- The runtime publishes on loopback only. The one exception is the Thai search UAT's Funnel
  above, through its read-only proxy, and only while the UAT lasts.
- The T021 fixture route exists only in this runtime's `astro dev`. `astro build` and
  `deploy/Containerfile` never load the dev configuration or `tests/browser/`.
