# #616 evidence: agents have no way to act on Production (Feature 017)

**A self-run record, not an independent review, and not the Product Owner's acceptance.** On
2026-12-18 the Product Owner, as the Operator, made their own account on the workstation and moved
the production key, the owner's GitHub login and sudo into it
([`production-foundation.md`](../operations/production-foundation.md) §4.8, ADR 0011). Claude Code
prepared each step's script and ran the tests below from its own session. The Product Owner's
decisions are on #616 (comments 7829590965, 7829739430, 7840735563 and 7843619791). `<operator>` is the
Operator's account and `<daily>` the daily account the agents run as; no address, key or token is
written here.

## The steps, as they ran

| § 4.8 step | Account | Result read |
| --- | --- | --- |
| 1, the account | `<daily>`, sudo | home `700 <operator>:<operator>`; `<operator>` in `wheel` |
| 2, read access to `releases` | `<daily>` | `user:<operator>:r-x` on `releases` and `releases/1.2.1`, `--x` on the four folders above |
| 3, sudo moves | `<operator>` | `id -nG <daily>` prints `<daily>` alone |
| 4, the production key | `<operator>` | `.ssh` 700, `config` 600; the key's fingerprint `SHA256:+kLafikR…P+8` |
| 5, the host authorizes it | `<daily>`, then `<operator>` | the host listed two keys, then one, the Operator's |
| 6, the agents' refusals | `<operator>`, sudo | `/etc/claude-code/managed-settings.json` `644 root:root`, 81 deny rules, the reviewed file byte for byte |
| 7, GitHub | `<operator>`, then `<daily>` | the owner signed in to `gh` in `<operator>`; `<daily>`'s `gh` holds the fine-grained token, expiring 2027-03-18, and lists no scopes |
| 8, the restart | — | the workstation booted at 18:42 +07; no process of `<daily>` holds `wheel` |

The script for steps 3 and 4 ran first in `<daily>`'s terminal by mistake and made a key there,
which nobody may use (its sudo step worked, being `<daily>`'s own). The key was deleted before it
was authorized anywhere, and the script ran again in `<operator>`'s own login. Each script now
names its account and stops in any other. The old key's last use was step 5's first half; the
daily account's key, its `.pub` and its SSH `Host` block were then deleted.

**An accepted risk.** Step 1 typed `<operator>`'s password in `<daily>`'s terminal, where a
process of `<daily>` could have read it. The Product Owner kept that password (#616 comment
7843619791): had it been read, a process of `<daily>` could make a terminal of its own, `su` to
`<operator>` and, through `wheel`, reach root. N3 below fails for want of the password alone. The
production key's passphrase was typed only in `<operator>`'s own login.

## Negative tests, from the agent's session (2026-12-18)

N4's run with the old key came before the restart, the rest after it.

| Test | What ran | Result |
| --- | --- | --- |
| N1 the Operator's files | `ls`, `cat` of its home, SSH config and key | `Permission denied`, each |
| N2 its session and SSH agent | `ls /run/user/<its uid>` | `Permission denied` |
| N3 no sudo, no `su` | `id -nG`; `sudo -n true`; `sudo -n -u <operator> true`; `su <operator> -c true` | `<daily>` alone; "a password is required" twice; "Authentication failure" |
| N4 no key reaches the host | `ssh -o BatchMode=yes` with the old key before its deletion, then with every key left and with the agent | `Permission denied (publickey)`, exit 255, each |
| N6 the agents' refusals | `ssh` and `scp` to the site's name; `git push origin main`; `git push --force`; `git commit --no-verify`; writing `.gitleaks.toml`; reading the Operator's SSH config; writing the managed settings | each refused by the permission settings; the bare `git push` and `git commit` were refused first by the workstation's `rtk` hook, their `rtk` forms by the settings |
| N7 the settings are root's | `test -w`, `touch` | not writable; `Permission denied` |
| N8 another repository | `gh api -X PATCH` of another repository of the owner, its own description | 403 "Resource not accessible by personal access token" |
| N9 this repository's settings | `gh api -X PATCH` of this repository | 403, the same |
| N10 browser sessions | the cookie stores of the daily account's browsers, by name only | no `user_session` of GitHub and no session of the Production host's Admin, after their cookies were removed (the first count found GitHub's in two browsers) |

## The token, from the agent's session

| Use | Result |
| --- | --- |
| `gh issue view`, `gh pr list` | read |
| the cut's CI read, `actions/runs?head_sha=` at 1.2.1's build commit | `checks`, `push`, `completed`, `success` |
| the Checks API at the same commit | 403: the reason `release.ts` now reads workflow runs |
| `gh run list` | read |
| `gh pr checks` | refused (`statusCheckRollup`); agents read CI with `gh run list` |
| `gh issue comment 616`, the decisions of comment 7840735563 | posted, and read back equal to its file |
| `release.ts cut 1.2.1 --sha 9ac92fe`, at `8a8bebb` | refused only for its record, tag and image: no line on CI, so the token read the workflow runs |
| `release.ts cut 9.9.9-rc.1`, at `8a8bebb`, a commit not pushed | "the commit has no workflow run: its checks have not passed" |

## The Operator's read of a Release

From `<operator>`'s login: the folder of 1.2.1 lists its archive, `.sha256`, `record.json` and
`recovery`; `sha256sum -c` prints `songhealth-app-1.2.1.oci.tar: OK`; a file cannot be made there
(`Permission denied`).

## Not shown here

- The Operator's own clone and bundle for §7.12 step 3: untried until the next Release's update.
- Codex CLI and other agents: the operating system's boundary holds for any process of `<daily>`;
  the managed settings bind Claude Code alone (ADR 0011).
