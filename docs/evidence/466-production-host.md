# #466 evidence: Songhealth on the Production host (Feature 016)

**This is the Production host, before the DNS switch.** Release 1.0.0 is installed on the Production
host and its first Administrator is made. The site is still private: only devices of the private
network reach it, and the public name still leads to the current site. Claude Code ran it on
2026-12-03 and 2026-12-04 as the Deployment account. The Operator did the root steps, and the
Product Owner gave each Windows Hello approval. This is a self-run record, not an independent review,
and not the Product Owner's acceptance. The procedures it followed are
[`production-foundation.md`](../operations/production-foundation.md) §4.7, §7.4 and §10 and
[`windows-client-runbook.md`](../operations/windows-client-runbook.md) §6.

**Class level.** The repository is public (spec #450). This record names no address, account name
or provider of the host, no size the host contract does not already state, and no detail of the
private network. Each step's whole
output is kept outside the repository, because it holds those. The comments on #466 cited below give
each step at the same level as here.

- **The Release:** 1.0.0, image
  `localhost/songhealth-app:1.0.0@sha256:6522bfdd1428b425f0fa3d033777381579c10a1c1e96b34b82523651fd4b7f5a`.
  Its archive's SHA-256 is `cdfbe89c709e119208f41d021d6b0c4faababc586de5d33f36c45feb64effe8c`
  (861,606,400 bytes), its build commit `49823ba`, its `deploymentConfigCommit` `12bbece` (#465).
- **The decisions:**
  - the plan, with the host's prerequisites first (#466 comment 7361714118);
  - one Administrator with two passkeys, its limitation accepted (P6, comment 7377830281);
  - the deployment approved once P6 was confirmed (P8, comment 7378107714);
  - the outside checks (comments 7380477125 and 7382609343);
  - the model-update step and #459's planned stop (below);
  - the checklist certified PASS, with criterion 5's order accepted as a deviation (comment 7398282737).
- **Who did what:**
  - The Operator ran the root steps, kept the secrets' recovery copy and renewed the host project's
    configuration backup.
  - Claude Code ran every other host step through the Deployment account, over SSH on the private
    network, with a key of its own made for this host. It pinned the host's key after the Operator
    read it on the host. The Operator's key, agent and sessions were never used.
  - The Product Owner did the setup's values, every Windows Hello and phone approval, and each
    administrator step on the Windows computer.

## The steps

| Step                                               | Done by                       | Result                                                                                                     | #466 comment         |
| -------------------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------- |
| S2 first preflight                                 | the Operator                  | 9 passed, 1 waiting for S6 (exit 1, as §4.7 expects)                                                       | 7377513581           |
| S4 Claude Code's key                               | Claude Code                   | made on the workstation, private                                                                           | 7378107714           |
| S5 root steps                                      | the Operator                  | done; step 6 answered early (Deviations)                                                                   | 7378428309           |
| The recovery copy's custody                        | the Operator                  | encrypted, verified, in the Operator's store; no plaintext left on the host                                | 7379643740           |
| S6 second preflight, `--account`                   | Claude Code                   | 14 passed, 0 failed                                                                                        | 7379699031           |
| The host's configuration backup, with the site file | the Operator                 | passed                                                                                                     | 7379918317           |
| S8 the install                                     | Claude Code                   | started in 47.1 s, gate passed, `ready`                                                                    | 7380088449           |
| S9 the deployed-stack check                        | Claude Code                   | 27 of 31 at first; the outside checks' verdict put to the Product Owner                                    | 7380477125           |
| S10 the Windows computer                           | the Product Owner, Claude Code | W3, W4, W6–W9, step 4a and step 8 passed; W1's script wrong on the wildcard                                                              | 7381539890           |
| S11 the model update and the final check           | Claude Code                   | 10 changes applied; all 34 checks passed                                                                   | 7398282737 |

## Criterion 1: the preflight

`scripts/host/preflight.sh` from `016-production-ready` `d2a014c` ran twice. Its SHA-256,
`9d9707873cd91ee4dce150cb5ebcff14aa3b2020d3c549a84128e0b8dbd0ab51`, was checked on the host over the
bytes it ran. It wrote nothing on the host.

- **First run (S2, 2026-12-03 18:59 ICT):** the Operator, from the administrator's account, without
  sudo. It printed `preflight: 9 passed, 1 failed`, exit 1:
  - PASS: system (Ubuntu 26.04.1, x86_64), podman 5.7.0, packages (all seven), caddy 2.11.9
    active, include, snippets, stat, swap (the 2 GB file), memory (no huge pages reserved);
  - `log` waiting: "its folder is closed to it; the run with --account reads it". §4.7 lets this
    line wait for the second run.
- **Second run (S6):** Claude Code, as the Deployment account, with `--account`: **14 passed, 0
  failed**. It added the access log, readable by the account; sudo refused; the subordinate ranges;
  lingering; and the limits, none under the contract's floor.
- The installed site file's SHA-256 is
  `77a5b0facd2d2e5a7a97c6c9f12841dc58c7d0f9b7d66b5f6194ec801d137c64`, equal to
  `deploy/caddy/songhealth.caddy` at `12bbece`. It was read at S6 and again on 2026-12-04.

## Criterion 2: the root steps

The Operator ran `scripts/host/root-setup.sh` from `12bbece` (S5, 2026-12-03 12:28Z). Its files'
SHA-256 were checked on the host first.

- Step 1: the seven packages were already installed, so apt changed nothing.
- Steps 2 and 3: the account and lingering were already in place, as the host project built them.
- Step 4: the key of Claude Code's own was authorized, and its fingerprint equals S4's.
- Step 5: the three secrets were created on the host and listed by name only. **None was printed.**
  The root-only recovery copy then went into the Operator's custody: encrypted, verified on the
  workstation, then removed from the host (`runtime-secret-recovery.md` §5).
- Step 6: Caddy validated and reloaded the site file (Deviations: answered before S6).
- **No sudo:** S6's `sudo -n true` as the Deployment account was refused.

## Criterion 3: the Release

Claude Code followed §4.7 steps 2 to 6 as the Deployment account (S8, 2026-12-03).

- **Node:** 26.13.0 from the official archive, checked against `SHASUMS256.txt`; `node` alone was
  kept.
- **The image:** the archive's `sha256sum -c` read OK. After `podman load`, the digest equals the
  record's: `sha256:6522bfdd…7f5a`. Nothing was built on the host.
- **The units and stores:** the five units and the application's boot drop-in were installed.
  `provision-stores.sh` initialized the empty database store with PostgreSQL 18.6 by its pinned
  digest, made the application role (no superuser, CREATEDB or CREATEROLE) and made the media store.
- **The start:** `songhealth-app.service` became healthy **47.1 s** after `systemctl --user start`.
  The startup gate T013 passed S1 to S5: it applied 90 migrations to the empty database, with
  nothing pending or unknown after. `verify-readiness.mjs` reported `ready`, with no restart.

**Peak memory during the start.** Each service's is its unit's `MemoryPeak`. The machine's and the
swap's are the highest of one-second samples.

| What                       | Peak      |
| -------------------------- | --------- |
| The application service    | 2,191 MiB |
| The database service       | 114 MiB   |
| The whole machine, used    | 2,753 MiB |
| Swap                       | none used |

**Read for #464's notes:**

- PostgreSQL's `huge_pages` is `try` and its `huge_pages_status` `off`, so no huge pages are
  reserved (#464 comment 7264677850).
- Swap was still unused at 2026-12-03 22:14 ICT, 1 h 40 min after the start (`swapon --show`).
- The CPU's steal since the host's boot is 0.013 % of its time. The steal during the first start
  was not sampled (Deviations).
- The CPU and its count are in the private log, as the host's size stays out of public text.

**The content model (§7.4, 2026-12-04).** #458 found that a freshly set-up database needs the
model-update step before any content. The step needs an Administrator's API token.

- The Product Owner made the token in the Admin, with the five scopes §7.4 names and a 7-day
  expiry, in a 0600 file on the workstation. Claude Code sent it on standard input. It was never
  printed, read or written on the host.
- Claude Code ran `scripts/model-update.mjs` and `seed/seed.json` from `49823ba` on the host, with
  the host's Node, against the application's loopback. The seed's SHA-256 equals the image's own.
- `--check` exited 3 with **10 changes pending**, the same 10 as on the rehearsal machine: eight
  reference terms, plus EmDash's Categories and Tags removed. The step applied all 10, and
  `--check` then answered "nothing to change".
- Through the proxy afterwards, 20 public pages answered 200, and the Admin answered 302 to its
  sign-in. `/about/organization` answered the site's 404, as a Basic Page with nothing published
  does. The Product Owner then deleted the token and its file.

## Criterion 4: inside and outside the private network

`node scripts/stack-check.ts --inside <the host on the private network>:443 --outside <the host's
public address>:443` ran from the workstation. It used no `--ca`, so the Ministry's certificate was
checked against Node 26.13.0's own CA certificates, its default. It ran from this branch at
`f9f6a5b`, whose stack-check files equal `93141ec`'s (this pull request's stack-check change), on
2026-12-04 08:11 ICT: **34 passed, 0 failed**, exit 0.

- **Inside:**
  - S1: the homepage answered 200.
  - S2: the Admin's sign-in page answered 200. Before the first Administrator existed, it had
    answered 302 to the setup, as expected (S9).
- **The certificate:** `CN=*.moph.go.th`, SAN `*.moph.go.th` and `moph.go.th`, issued by Sectigo
  Public Server Authentication CA DV R36. It is valid for the site's name (`openssl
  -verify_hostname`: OK).
- **Outside, P1 to P6** (the homepage, a picture's redirect, a body over the limit, and the
  setup's status, page and form): each got **no answer before any TLS handshake** (TIMEOUT). This
  host's proxy listens on no public address and its firewall drops the port. On the rehearsal
  machine, by contrast, the proxy refused after a handshake.
- **The host's own sign (§10):** the Deployment account's `ss -ltnH '( sport = :443 or sport = :80
  )'` on 2026-12-04 08:12 ICT showed 443 on the loopback and the private network's two addresses,
  and 80 on the loopback. Nothing was on the public address, and nothing on a wildcard address.

The first runs expected the rehearsal's refusal after the handshake, and P1 to P3 failed on it (S9).
The Product Owner chose to accept either sign, with the listener read named in the verdict (option A,
amended; comment 7382609343). This pull request makes that change in `scripts/stack-check/plan.ts`,
its tests, §10 and `CODING_STANDARDS.md`.

## Criterion 5: the rehearsal removed from the Windows computer

**The criterion asks for the rehearsal's test CA and passkeys to go before the production tests;
both went after them.** Before the tests, the Product Owner reported runbook §6 steps 1 and 2 done:

- step 1, `client.ps1 -Action RemoveRehearsal`, which removes the Internal Test CA and the
  rehearsal's hosts-file entries;
- step 2, the rehearsal's passkeys removed from Windows' list.

Step 1 has no read of its own, and Claude Code did not ask for one. On 2026-12-04 the Product Owner
ran `client.ps1 -Action Status` (from `016-production-ready`; it prints counts only). It showed the
rehearsal's hosts entries at 0, the control channel gone and the production entry there, but **the
Internal Test CA still trusted** (`test CA in Trusted Root: 1`).

- **The cause is not known.** `RemoveRehearsal` stops on any error, needs the administrator prompt,
  and removes the CA in the Windows CI self-test. Whether it ran on 2026-12-03, and how, was not
  recorded.
- **The production tests were not affected.** Every certificate they read was the Ministry's
  (W1 in Windows' chain, W3 in both browsers), so the test CA took no part in them. The
  rehearsal's passkey belongs to the rehearsal machine's database, which the Production host does
  not hold. So every sign-in that `auth/me` read as the Administrator used one of the Production
  account's two passkeys.
- **The guard it bypassed.** `AddProduction` refuses while the test CA is still trusted. Step 3 used
  a line Claude Code wrote instead (Deviations), so nothing stopped there.
- **Removed.** On 2026-12-04 the Product Owner ran `RemoveRehearsal` as administrator, in Windows
  PowerShell 5.1 with `016-production-ready`'s `client.ps1`, and `Status` then
  read `hosts entries: 0`, `test CA in Trusted Root: 0` and `production hosts-file entry: 1`. Runbook
  §6 step 1 now ends with that `Status` read.

**The rehearsal's passkey.** At the first production sign-in (2026-12-03 21:11 ICT), Windows'
"Choose a passkey" still listed the rehearsal's made-up account `po-rehearsal@songhealth.invalid`
beside the Administrator's (image P3, the Product Owner's capture). The Product Owner chose the
Administrator's. By W9, at the end of the checks, Windows' list held one entry for
`songhealth.moph.go.th`, the Production account's. When the rehearsal's passkey went was not
recorded.

Also read:

- `name-check.invalid`, one of the rehearsal's entries, no longer resolves (W1).
- `RemoveRehearsal` touches only its tagged lines and the test CA's subject. The tests' other
  changes to the computer are the hosts-file line (criterion 6) and the channel's firewall rule,
  now disabled (criterion 8, Deviations).

## Criterion 6: Chrome and Edge open the site and the Admin

Runbook §6 step 3 added the line `<the host on the private network> songhealth.moph.go.th #
songhealth-production` to the hosts file (Deviations: added with a line Claude Code wrote, of
`AddProduction`'s form). The checks then ran from the Product Owner's Windows 11 computer over
Tailscale, through the runbook's control channel. Each browser's remote address was read in the page
(`response.serverAddr()`), so each check below reached the Production host.

| Check | Chrome 158.0.8127.107 | Edge 158.0.4370.45 |
| --- | --- | --- |
| W3: `/` with the Ministry's certificate, no warning | PASS: 200, `*.moph.go.th`, Sectigo DV R36, TLS 1.3, valid to 2027-04-02 | PASS: the same |
| W4: the EmDash Admin | PASS: `/_emdash/admin` led to the setup, 200, the same certificate | PASS: the same |

**W1: FAIL of the script, not of the host.** `check-tls.ps1` ran over the channel. Windows built the
chain with no error, but the script's verdict was REFUSED, because its own name test compared the
wildcard's first name exactly. W3's browsers and `openssl -verify_hostname` accepted the name. This
pull request fixes the script (Deviations), and the Windows CI self-test checks a wildcard and
another name. The fixed script has not run against the Production host.

**Step 4a:** before the setup, the site, the setup's page and its status got no answer from outside
(three GETs; Deviations).

## Criterion 7: the Administrator and their two passkeys

- **W6, the setup (step 6):** the Product Owner filled the setup's Site and Account steps in Chrome.
  The setup ended on "Passkey created", after Windows Hello and the Product Owner's PIN. The Admin
  then listed one passkey, `deviceType` singleDevice and not backed up: the computer's own.
- **W7, Chrome:** the Administrator signed in with Windows Hello (`/_emdash/api/auth/me` 200, role
  50, Administrator). After a sign-out (401), they signed in again.
- **W8, Edge:** the same, with the passkey Chrome made.
- **Step 8, the phone:** the Product Owner added a passkey in Edge's Security Settings, made on the
  phone through Windows' QR code (the browser's cross-device sign-in).
  - EmDash 1.1.0's registration names no `authenticatorAttachment`, so a phone may answer
    (`@emdash-cms/auth`, timeout 60 s).
  - The account then listed **two passkeys**.
  - After a sign-out, a real sign-in with the phone gave `auth/me` 200, role 50. The second
    passkey's last use moved to that sign-in, and the first's did not.
- **The phone's access:** the phone never reached the site. In the cross-device sign-in only the
  computer's browser talks to the site. The phone was also an old, offline device of the private
  network. The Product Owner removed it on 2026-12-04, as comment 7382609343 said they would, and
  the workstation's `tailscale status` then listed no Android device (comment 7398282737).
- Steps 9 and 10, a second Administrator, were not run: there is one Administrator (P6).

## Criterion 8: the checklist, the session and the profile

| Check | Result |
| --- | --- |
| W1 | FAIL of the script: REFUSED on the wildcard (fixed here). Windows' chain trusted the Ministry's certificate, and W3 the name (criterion 6) |
| W3, W4 | PASS in Chrome and in Edge (criterion 6) |
| W6, W7, W8 | PASS (criterion 7) |
| W9 | PASS: Windows' list holds one passkey for the site, the Production account's, after the test profiles were deleted |
| Step 4a | PASS (criterion 6) |
| Step 8 | PASS (criterion 7) |

- **Signed out (step 11):** Claude Code signed both test browsers out with
  `POST /_emdash/api/auth/logout`. `auth/me` then answered 401 in each.
- **The profile deleted:** the Product Owner stopped only the test browsers' processes and removed
  the test profile's folder (`Test-Path` False).
- **The channel removed (step 12):** the account and its key are gone, the firewall rule is
  disabled, and OpenSSH Server is stopped. The account's profile was removed after a restart (`Test-Path` False).
- **Certified PASS** by the Product Owner on 2026-12-04, with W1 as above and criterion 5's order
  accepted as a recorded deviation (comment 7398282737).

## Criteria 9 and 10: #218's findings on this stack

- **Another `Host` (finding 1):**
  - H1, another name under the site's certificate: closed after the handshake with no HTTP answer.
  - H2, another name under its own name: closed during the handshake (EPROTO), with no HTTP answer.
  - H3, the site's name in capitals: answered 200.
- **`/_image` (finding 2):** I1 to I16 answered 403. R1 to R3, a thumbnail of the site's media,
  redirected to the file.
- **Also:** B1, a body over the limit, answered 413. B2, the Admin's largest upload with no
  `X-EmDash-Request`, answered 403 CSRF. D1 and D2, the development bypasses, answered 403.

The result is on #218 with the commit and the site file's SHA-256, at class level (#218 comment
7398274747).

## Criterion 11: the certificate's expiry

Read on the host by the Operator: **notAfter=Apr 2 23:59:59 2027 GMT**. The Operator handed it to
the host's monitoring (the Product Owner's answer, comment 7382609343).

## Criterion 12: nothing private in the evidence

- This record and the images' README were read before the commit, and the repository's leak check
  (`node scripts/migration.ts leak-check`) ran over both at the final commit. The images were read
  by eye.
- The hosts-file line appears above with a placeholder for the address.
- The images in [`admin-sign-in-evidence/`](../operations/admin-sign-in-evidence/README.md) show no
  address. The Administrator's display name (P4, P4b) and the account's email address (P3) are
  blanked. Each of the seven holds only its IHDR, IDAT and IEND chunks, so it keeps no metadata.
- Each comment on #466 was leak-checked and read back. Three were posted after a text search only
  and checked late (Deviations).

## The other notes this ticket received

- **#459:** does a planned stop end `songhealth-db.service` `failed` on Ubuntu? Not read here. The
  Product Owner gave it to #467, whose T022 stops and starts the stack (#467 comment 7398278357).
- **#458:**
  - the model-update step ran (criterion 3);
  - the check ran without `--ca` (criterion 4);
  - no other site shares the proxy, so the check had no `--other-site`;
  - the `Host` the application receives was not read, as the Product Owner accepted.
- **#465:**
  - the Release's folder is on the host with its `recovery/` documents, whose four SHA-256 equal
    `12bbece`'s;
  - the checkout and bundle of §7.12 come with an update, not with this install.

## Deviations

- **The wrong branch's runbook (Claude Code's).** S9 and S10 read the runbook and scripts on `main`
  (`49823ba`), not on `016-production-ready`, where #466's preparation had changed them. As a result:
  - Step 3 used a PowerShell line Claude Code wrote instead of `client.ps1 -Action AddProduction`.
    The line has `AddProduction`'s form and tag, so `RemoveProduction` will find it. But it lacks
    `AddProduction`'s refusal while the test CA is trusted, which would have caught criterion 5's
    leftover CA at step 3.
  - Step 4a was read with three GETs from outside instead of the plan's P4 to P6, so P6's POST was
    not sent before the setup. P4 to P6 pass in the final run.
  - The Product Owner's computer held `main`'s `client.ps1`, which has no `RemoveProduction`. On
    2026-12-04 the Product Owner ran `016-production-ready`'s, whose `Status` prints the production
    line only that version has. The DNS switch needs it.
  - Comment 7381539890 says `client.ps1` lacks the production action. That is wrong, and comment
    7398282737 corrects it.
- **Criterion 5's order.** The rehearsal's test CA and passkey went after the production tests, not
  before. The Product Owner accepted it as a recorded deviation with the certification (comment
  7398282737).
- **Root step 6 answered before the second preflight.** The Operator answered yes at step 6 by
  mistake.
  - The order guards against #462's missing access log. That log already existed, owned by Caddy's
    user, and Caddy validated and reloaded the file.
  - So the Product Owner kept the configuration, and S6 then read the installed file's SHA-256.
- **The Release's `recovery/` folder was copied late.** S8 copied the archive, its `.sha256` and
  `record.json`. The four `recovery/` documents followed on 2026-12-03 22:14, with equal SHA-256.
- **W3 and W4's first run was void.** Both browsers reached the current public site, because the
  hosts-file line was not yet in effect. This was found by their remote address, a server header and
  a cookie Songhealth never sets. The Product Owner ran step 3's line again. It stopped, because the
  hosts file held the line by then; when the line was added is not known. W1, W3 and W4 then ran
  against the Production host.
- **`check-tls.ps1` refused the Ministry's wildcard certificate.** The rehearsal's certificate named
  the site exactly, so the defect showed only here. This pull request fixes it.
- **The channel's firewall rule.** Port 22 answered only after the Product Owner set the rule to
  every profile, on the Tailscale interface and the workstation's address. The cause was not
  isolated, and runbook §2 records it.
- **The Product Owner's `client.ps1` was an old copy** (#456's first version). `main`'s was
  downloaded and its hash checked for `RemoveChannel`.
- **Three comments were leak-checked late.** 7380088449, 7380477125 and 7381539890 were posted
  after a text search only. The repository's leak check and read-back then passed on each.
- **Steal during the first start was not sampled.** Only the steal since boot was read.

## Not covered here

- The DNS switch, and the hosts-file line's removal at it (#470's hand-off).
- Windows Hello's PIN entry on the Production host was not captured. The Product Owner's captures
  show the Windows prompts before it (P1c, P3).
- #459's planned stop (#467).
