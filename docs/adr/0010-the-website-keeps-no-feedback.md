---
status: proposed
---

# The website keeps no Feedback

The office wants citizens to send Feedback (`GLOSSARY.md`) through the website. Each Feedback can
carry a name, a way to reach the sender and an account of what happened, and a complaint of
corruption has to protect whoever made it. The CMS holds only content that may be published
(`CLAUDE.md`, `current/10` §19), and `current/00` §3.16 asks for no more personal data than is
needed. The legacy site's form had received one submission in the export of 2026-12-03. The
Product Owner decided this in the grill of 2026-12-09, recorded in spec #512.

**Decision.** The website sends each Feedback by email to the office's complaints officer and
stores nothing of it: no details, no status, no address of the sender. The sender gets a
Reference number on the screen, which the email carries too, and follows the Feedback up with the
office. The email is sent by the application's own SMTP client, not through an EmDash email
provider, because registering a provider would also turn on EmDash's sign-in, recovery and
sign-up emails, and the Admin signs in with passkeys only.

**Considered options.**

- A public status page by Reference number, with a status staff change in the Admin: it needs a
  stored record, guards against editing it, and staff who keep it current; at one submission a
  year a stale status would look worse than none. It can be added later without undoing this.
- Keeping the whole Feedback in the CMS (as EmDash's public comments do), or in a separate store
  with its own access control: personal data in the database, every Recovery Set and its
  off-site copy, or a case-management system the engineering principles rule out.
- An EmDash email provider plugin: see the decision.

**Consequences.**

- The office's mailbox is the only record of a Feedback; the website cannot show or recover it.
- The website depends on outbound email: when sending fails, the sender keeps what they typed and
  is shown the office's telephone, and no Reference number is issued.
- Abuse limits live in the application's memory, so nothing about senders is stored either.
