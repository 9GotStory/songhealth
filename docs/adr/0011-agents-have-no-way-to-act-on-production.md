---
status: superseded by ADR 0012
---

# Agents have no way to act on Production

> **Superseded (2026-12-23; #648):** ADR 0012 ends the split between the Operator's account and
> the daily account: agents may act on Production with the Operator's approval of each change.
> This record stays as the decision of 2026-12-18 and as the way back to it.

AI agents (Claude Code, Codex CLI and any later one) do much of Songhealth's work. Until #616 an
agent's session ran as the workstation account that held the Production host's SSH key, the
owner's GitHub login and a sudo that the Product Owner typed in the same account's terminal. The
rule that the Operator (`GLOSSARY.md`) runs every production command rested on the agent following
an instruction. The Product Owner decided agent access by environment in the grill of 2026-11-30
(spec #506, D27 to D29, S2, S9; #506 comment 7273987180) and the details in #616 (comments
7829590965, 7829739430 and 7840735563).

**Decision.** Agents work fully on Development and on Staging (the rehearsal machine) and have no
way to act on Production, with no exception for an incident:

- **Development:** full access within the ticket, under `CLAUDE.md` and the quality gates.
- **Staging:** full access within the assigned work, destructive tests included.
- **Production:** none. An agent analyses, plans and prepares commands, checklists and the
  Release record, and reads what the Operator hands over. It never connects to the Production
  host, signs in to its Admin, or holds a credential for either. Reading the public site as any
  visitor does, with no credential and no change of state, is not acting on it: `stack-check
  --public` and the address probe after a Release stay an agent's (#616 comment 7840735563).

The boundary is the operating system's and the host's, not an instruction:

- The Operator works from an account of their own on the workstation, logged in through the
  workstation's own login screen. Its home is closed to every other account. It holds the
  production SSH key, the owner's GitHub login and the only sudo on the workstation. Its password
  and its key's passphrase are typed only in that login, never with `su` or `sudo` from the
  agents' account, whose processes could read a terminal there.
- The agents' account has no sudo, no production key and no owner login. Its GitHub access is one
  fine-grained token limited to this repository, with contents, pull requests, issues and
  workflows, read of Actions, no administration, and an expiry the monthly review checks.
- The Operator reads the Release's files from the agents' account through a read-only ACL, and
  compares the digest and checksum with the Release record before deploying (spec #506 S1). Access
  runs one way: the Operator's account reads the agents' files, never the reverse.
- Claude Code's managed settings (`/etc/claude-code/managed-settings.json`, root's) refuse SSH and
  copies to the Production host, a push to `main`, a force push, `--no-verify` and an edit of the
  secret scanner's exceptions. They are a defence layer for one agent, not the boundary: a deny
  rule matches the command Claude writes, not every way of running a program.

**Considered options.**

- A rule in `CLAUDE.md` alone, as before: no barrier for a mistaken, misled or other agent.
- A read-only account on the Production host with a forced command, for an agent to read status:
  conditional, built when central monitoring needs it (spec #506 S2, S3).
- Moving the agents to a new account instead of the Operator: the development runtime, its data
  and Feature 001's image belong to the existing account (UID 1000), so moving them is the larger
  and riskier change.
- An operating-system sandbox for agents, a terminal check in the tools, a hardware key: deferred
  (spec #506 S4, S8).

**Consequences.**

- Every update, rollback, restore, secret change and host read on Production is the Operator's,
  from the Operator's login; an agent prepares the commands and records the output handed over.
- Root work on the workstation (packages, system settings) moves to the Operator's login.
- GitHub as the owner (settings, tokens, billing) is reached from the Operator's login only; the
  browsers of the agents' account are signed out of it and of the Production host's Admin.
- `release.ts cut` reads a commit's workflow runs, since a fine-grained token cannot call the
  Checks API (#616), and `gh pr checks` cannot be used by agents; `gh run list` reads CI instead.
- The negative tests of #616 are run again in each monthly security review (spec #506 D16, D28).
