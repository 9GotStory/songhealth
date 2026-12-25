---
status: accepted
---

# The site publishes e-GP Announcements itself

The office publishes every procurement notice in the government procurement system (e-GP), as the
law requires, and until now posted it a second time on its website by hand, as a PDF. The second
copy was late and incomplete: 20 procurement Announcements on the site against 176 notices of the
office in e-GP since 2018, and nothing on the site said when a winner notice was cancelled.
`current/07` has a person press Publish on everything the site shows and builds no recurring
schedule, and `CLAUDE.md` asks for a demonstrated native gap before a Songhealth plugin. The
Product Owner decided this in the grill of 2026-12-22 to 2026-12-25, recorded in spec #680 and
its comment 8050119826.

**Decision.** An e-GP Announcement (`GLOSSARY.md`) is published and rewritten by the site itself.
A Songhealth plugin, the importer, reads the office's e-GP Notices from e-GP's RSS feed and writes
each as an Announcement of the type จัดซื้อจัดจ้าง, published at once: no person presses Publish.
Every run rewrites its title, details, date and type from the latest notice, so a staff edit of
those does not last, and one staff unpublished or deleted is back at the next run that reads its
notice. The one thing staff decide is whether an e-GP Announcement is Hidden. Procurement comes
from e-GP only: staff post no procurement Announcement by hand. The importer is the only code
that publishes without a person, and e-GP's is the only outside host the application reaches.

**Considered options.**

- Staff press Publish on each imported notice: the notice is already public on e-GP under the
  office's name, so the step adds a delay and a duty, and no judgement.
- Staff edits kept until a newer notice arrives: the site and e-GP would then disagree for as
  long as nobody noticed, with no way to tell an edit meant to last from a slip.
- The Government Spending API as the source: e-GP is where the law has the office publish, and
  a notice's page there is the original its Announcement links to. The API stays a reference.
- PDF Documents, one per notice, as staff posted them: e-GP serves a notice as text, a citizen
  reads it without a download, and the site would keep files it cannot rewrite.
- A second source beside e-GP, with staff still posting some procurement Announcements: two
  sources for one type, and duplicates of the same project.

**Consequences.**

- `current/07`'s rule that a person publishes has one exception, the e-GP Announcement, and its
  line against recurring schedules has one, the importer's weekly run.
- An e-GP Announcement cannot be corrected on the site: a wrong notice is corrected in e-GP, and
  the site follows at its next run. Until then staff can hide it.
- A notice's text names its signers and, where a person sells to the office, the winner. They
  are public on e-GP, and the site shows them as e-GP does. No real notice goes into the
  repository: the tests use made-up notices.
- The site depends on e-GP for new notices only. What it already holds stays when e-GP stops
  serving a notice or closes its feed.
