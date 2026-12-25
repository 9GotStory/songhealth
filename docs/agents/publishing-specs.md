# Publishing a spec or a ticket

What `/to-spec` and `/to-tickets` check before they publish, moved out of
[issue-tracker.md](issue-tracker.md) so that every other read of that file stays short (#552 retro,
comment 7732053568).

## A spec written from a prototype

Publish it once these things hold, each checked and not recalled (#241 retro: three such gaps reached the Product Owner after the review, and one answer cost a second evidence run).

- Each layout sentence matches the prototype at the breakpoint it names, read again after any breakpoint moved: #239 said "under it below `lg`" where the prototype put the card beside the headline from 640 px.
- A sentence on where a part sits is read from the prototype's screenshot at that breakpoint, not from the builder's classes alone: #280 put a link "on the lead's baseline" from its row's alignment, where the link's own class set it at the heading's top (#281 retro).
- A sentence that sets parts on one line or beside each other is read at 320 px with the longest content the model holds, and the spec says where the second part goes when the line cannot hold both: Feature 009 left it unsaid twice, so #283's date line and #284's label reached the Product Owner after their reviews (#284 retro).
- A sentence that sets one part level with another ("level with the header's first row") is read at each breakpoint's narrowest width, 1,024 px for `lg`, with the longest title the model holds, and the spec says what holds when the first part wraps: #280's frame sat 4.25 rem under the field's top, level with the row of pills only while the breadcrumb took one line, and a long title wraps it in the 480 px text column, so the choice reached the Product Owner after #285's review (#285 retro).
- The spec's contrast readings cover every text on a surface (`scripts/measure-text-contrast.ts --all-text`), the words in a pill or badge too, over the least favourable background its content allows, such as a white picture under a gradient: #280 read the large card's title and summary over a One Page picture, and the built label read 4.15:1 over a white one, a decision in the middle of #284 (#284 retro).
- Each rule the spec states for every section, card or page ("each section opens with…") is read against each one the prototype shows, and the spec names the ones that differ: #239's "Section headings" gave every section an icon tile where the prototype's Leadership strip has a compact heading, and its "Leadership strip" left out the first person's coloured assignment, so both reached the Product Owner after #243's review (#243 retro).
- Each icon, colour and type size the spec takes from the prototype either follows CODING_STANDARDS "Public pages" and the tokens or is listed as a pending confirmation: #239's "an arrow" met the `chevron-right` rule, and its 52 px headline was outside its own token list.
- Each list of how a piece differs from one the site already has accounts for every part of that one, as kept, changed or left out: #280 listed the deep field's glows and rings under a heading and passed over the `surface-soft` glow, which the prototype's field does not have, so the choice reached the Product Owner after #281's review (#281 retro).
- A capability the spec gives the site for the first time (a client script, a new kind of token, a page that answers another way) is searched for in the rules and tests that state its absence, `grep -rn` over `CODING_STANDARDS.md`, `docs/design/DESIGN.md` and `tests/`, and the spec names each one its tickets change: #239's "one small inline script" met "Pages work without client JavaScript" in three documents and `public-shell.spec.ts` "the shell adds no client JavaScript", which failed in #246's full suite after its review (#246 retro).

## A spec for content the site writes by itself

Publish it once it holds a table of what the next run does, a row for each field of the entry and
for each thing the Admin lets staff do to it, and says which record gives each field where one
entry is written from several (#681 retro: #680 named four fields and three actions,
and three of the Product Owner's five decisions on its first ticket came out of two code reviews).

- **The fields:** every field the entry's collection has, those the run rewrites and those it
  leaves, each with what the next run does to a value staff changed.
- **The actions:** change the slug, unpublish, move to the trash, delete for good, and make an
  entry of their own at the address the run writes to.
- **The records:** where one entry is written from several records of one thing, such as a
  project's notices or the items a feed lists for one plan, each field of the entry names the
  record it comes from, and each number a run answers with says what it counts (#682 retro: its
  ticket said a plan listed as several items is one Announcement; which item gives the text, the
  link and the date, and whether the counts take a plan once, came out of two code reviews).
- **A switch or a status staff set on the entry:** a table of each of its values against each
  state the entry can be in when staff change it (published, unpublished by staff, in the trash,
  deleted for good), each cell with what happens at the save and at the next run, and what the
  edit form left open shows once the site has acted on that save (#683 retro: its ticket said
  "Unticked and saved, it is published again at once", which left out an entry staff had
  unpublished before they hid it, so that choice reached the Product Owner after two code
  reviews; the open form's state came out of the first green run).

## A ticket that builds a shared piece

**Publish a ticket that builds a shared piece** (`/to-tickets`), such as a heading the next tickets reuse, with the sections that show it first and the text that changes there, so its tests have a page to read and the scope is the Product Owner's (#241 retro: the ticket named neither, and the choice reached the Product Owner as a pending confirmation).
